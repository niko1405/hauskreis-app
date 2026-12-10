import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PersonService, displayNameFrom } from '../person/person.service';
import { PhotoService } from '../person/photo.service';
import { GroupFeaturesService } from './group-features.service';
import { InviteLinkService } from './invite-link.service';
import { PrayerBuddyGeneratorService } from '../prayer-buddy/prayer-buddy-generator.service';
import { BirthdayPlannerService } from '../birthday/birthday-planner.service';
import {
  RoleReleaseService,
  type LeftoverRoles,
} from '../meeting/role-release.service';
import { MeetingCancellationService } from '../meeting/meeting-cancellation.service';
import { NotificationService } from '../notification/notification.service';
import { appPath } from '../notification/app-paths';
import { NotificationType, PersonRole } from '../../generated/prisma/enums';
import { Prisma } from '../../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/auth.types';
import type {
  CreateHauskreisDto,
  JoinViaLinkDto,
  LeaveHauskreisDto,
} from './dto/hauskreis.dto';

/**
 * Der Fall, auf den das Frontend eigens reagiert: Wer über einen Link beitreten
 * will und noch woanders dabei ist, hat den Wechsel nicht bestätigt.
 *
 * Wie `EMAIL_NOT_VERIFIED` ein fester Wert neben einer Meldung, die sich ändern
 * darf.
 */
export const SWITCH_NOT_CONFIRMED = 'SWITCH_NOT_CONFIRMED';

/**
 * Beitreten, gründen, verlassen — alles, was die **Zugehörigkeit** eines
 * Menschen zu einem Hauskreis ändert.
 *
 * Die Regel dahinter ist eine einzige: **ein Mensch, ein Hauskreis.** Ein
 * Wechsel ist deshalb ein Umzug und kein Nebeneinander — erst gehen, dann
 * ankommen. Das hält `Person.keycloakUserId @unique` als Regel aufrecht statt
 * als Hindernis und erspart es, Name, Geburtstag und Wohnung je Mitgliedschaft
 * doppelt zu pflegen.
 */
@Injectable()
export class MembershipService {
  private readonly logger = new Logger(MembershipService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly people: PersonService,
    private readonly prayerBuddies: PrayerBuddyGeneratorService,
    private readonly birthdays: BirthdayPlannerService,
    private readonly roleRelease: RoleReleaseService,
    private readonly cancellations: MeetingCancellationService,
    private readonly notifications: NotificationService,
    private readonly photos: PhotoService,
    private readonly features: GroupFeaturesService,
    private readonly inviteLinks: InviteLinkService,
  ) {}

  /**
   * Gründet einen Hauskreis und macht die gründende Person zum Admin — eine
   * leere Gruppe könnte niemand betreten, also auch niemand einladen.
   */
  async create(user: AuthenticatedUser, dto: CreateHauskreisDto) {
    const existing = await this.prisma.person.findUnique({
      where: { keycloakUserId: user.keycloakUserId },
      select: { active: true, hauskreis: { select: { name: true } } },
    });

    if (existing?.active) {
      throw new ConflictException(
        `Du bist noch bei „${existing.hauskreis.name}" dabei. Verlasse den Hauskreis zuerst.`,
      );
    }

    if (!user.email) {
      throw new BadRequestException(
        'Ohne E-Mail-Adresse im Konto lässt sich kein Hauskreis anlegen',
      );
    }

    const angelegt = await this.prisma.$transaction(async (tx) => {
      const hauskreis = await tx.hauskreis.create({
        data: {
          name: dto.name,
          // Ein leeres Feld ist keine Beschreibung — sonst stünde auf dem
          // Gruppen-Bildschirm ein Absatz aus Leerzeichen statt gar keinem.
          description: dto.description?.trim() || null,
        },
      });

      await tx.person.create({
        data: {
          hauskreisId: hauskreis.id,
          keycloakUserId: user.keycloakUserId,
          name: user.name ?? user.email!,
          email: user.email!,
          role: PersonRole.ADMIN,
          acceptedAt: new Date(),
        },
      });

      return hauskreis;
    });

    // Frisch angelegt heißt: noch keine Konfigurationszeile, also die Vorgaben.
    // Trotzdem gefragt statt hier hingeschrieben — zwei Orte für dieselbe
    // Vorgabe wären zwei Gelegenheiten, sie auseinanderlaufen zu lassen.
    return { ...angelegt, features: await this.features.of(angelegt.id) };
  }

  /**
   * Verlässt den Hauskreis.
   *
   * Die Zeile bleibt stehen (`active = false`), damit vergangene Abende weiter
   * zeigen, wer gehostet hat — nur die `keycloakUserId` wird frei, sonst käme
   * man nirgends mehr an.
   *
   * Wer als **einzige Admin-Person** geht, muss eine Nachfolge benennen. Das
   * zu verbieten wäre die bequemere Lösung und eine Sackgasse: dann säße jemand
   * für immer in einem Hauskreis fest, den er verlassen will. Ist er die letzte
   * Person überhaupt, wird der Hauskreis mit gelöscht — eine leere Gruppe, die
   * niemand betreten kann, ist kein sinnvoller Zustand.
   */
  async leave(
    hauskreisId: string,
    personId: string,
    dto: LeaveHauskreisDto,
    /**
     * Wer den Austritt angestoßen hat.
     *
     * `null` heißt: die Person selbst. Steht hier eine Id, hat eine
     * Admin-Person jemanden entfernt (`PersonService.remove`) — dann stimmt
     * „hat den Hauskreis verlassen" nicht, und die Nachricht darüber geht an
     * alle **außer** die, die es gerade getan hat.
     */
    removedByPersonId: string | null = null,
  ): Promise<{ hauskreisDeleted: boolean; successorPersonId: string | null }> {
    const me = await this.prisma.person.findFirst({
      where: { id: personId, hauskreisId, active: true },
      select: { id: true, name: true, role: true, locationId: true },
    });

    if (!me) {
      throw new NotFoundException('Du gehörst nicht zu diesem Hauskreis');
    }

    const others = await this.prisma.person.findMany({
      where: { hauskreisId, active: true, id: { not: personId } },
      select: { id: true, name: true, role: true, acceptedAt: true },
    });

    // **Da war** heißt: schon einmal angemeldet. `active` allein reicht nicht,
    // denn dazu zählen auch offene Einladungen und eingesäte Zeilen — Menschen,
    // die diesen Hauskreis noch nie gesehen haben. Wer als Letzter geht, ließe
    // sonst eine Gruppe zurück, deren Verwaltung an jemanden fällt, der sich
    // nie angemeldet hat.
    if (others.every((person) => person.acceptedAt === null)) {
      await this.deleteEmptyHauskreis(hauskreisId, others.length);
      return { hauskreisDeleted: true, successorPersonId: null };
    }

    const successorPersonId = this.chooseSuccessor(me.role, others, dto);

    await this.prisma.$transaction(async (tx) => {
      if (successorPersonId) {
        await tx.person.update({
          where: { id: successorPersonId },
          data: { role: PersonRole.ADMIN },
        });
      }

      await tx.person.update({
        where: { id: personId },
        data: {
          active: false,
          keycloakUserId: null,
          // Wie die Keycloak-Id: das Konto behält seinen Namen, die Zeile hält
          // ihn nicht länger besetzt. `username` ist global eindeutig — bliebe
          // er stehen, könnte derselbe Mensch in einem anderen Hauskreis nicht
          // mehr unter seinem Namen ankommen.
          username: null,
          // Die Wohnung gehört nicht mehr in die Rotation dieser Gruppe.
          locationId: null,
        },
      });
    });

    // Das Bild danach und außerhalb der Transaktion: eine Datei lässt sich
    // nicht zurückrollen, und ein Austritt darf nicht daran scheitern, dass
    // ein Verzeichnis klemmt. Die Zeile bleibt fürs Archiv stehen, das Gesicht
    // nicht — sie zeigt, wer damals gehostet hat, und dafür reicht der Name.
    await this.photos.remove(personId);

    await this.people.syncHomes(me.locationId);

    // Erst freiräumen, dann neu bewerten: `reconcile` zählt Absagen gegen die
    // Zahl der aktiven Menschen, und beides hat sich gerade geändert.
    const leftover = await this.roleRelease.releaseEverythingUpcoming(
      hauskreisId,
      personId,
    );

    for (const meetingId of leftover.meetingIds) {
      await this.cancellations.reconcile(meetingId);
    }

    // Ohne das stünde die gegangene Person in bis zu fünf geplanten Runden —
    // und wer mit ihr gepaart war, bliebe für zwei Wochen allein.
    await this.prayerBuddies.replanAfterMembershipChange(hauskreisId);

    // Die Geburtstags-Reihe genauso — mit einem Schritt davor, den es bei den
    // Gebetsbuddys nicht gibt: Wer für den Geburtstag der gegangenen Person
    // zuständig war, muss es erfahren, **bevor** die Runde mit ihr
    // verschwindet. Danach steht nirgends mehr, dass es diese Zuständigkeit
    // gab. Wer stattdessen jemand anderen bekommt, hört das aus dem
    // gewöhnlichen Lauf; wer niemanden mehr bekommt, aus dieser Nachricht.
    await this.replanBirthdays(hauskreisId, personId);

    await this.announceDeparture(
      me,
      others.filter((person) => person.id !== removedByPersonId),
      successorPersonId,
      leftover,
      removedByPersonId !== null,
    );

    return { hauskreisDeleted: false, successorPersonId };
  }

  /**
   * Konto löschen — der Austritt plus alles, was danach noch auf die Person
   * zeigt.
   *
   * **Anonymisieren statt löschen.** Die Fremdschlüssel stehen bewusst
   * zweigeteilt: `SetNull` für die Zuschreibung (Gastgeber, Themen-Owner, wer
   * ein Lied eingetragen hat), `Cascade` für die Mitgliedschaft (wer welche
   * Einheit gehalten hat, Anwesenheiten, Actionstep-Haken). Ein `person.delete`
   * nähme **beides** mit — der Abend verlöre seinen Gastgeber *und* die Einheit
   * ihre Gehalten-von-Zeile. Das Archiv wäre danach nicht anonym, sondern
   * löchrig. Die Zeile bleibt also, ohne die Person darin.
   *
   * Der Austritt selbst wird nicht nachgebaut, sondern aufgerufen: Nachfolge,
   * Rollenfreigabe, Gebetsbuddys und die Nachricht an die anderen sind dort
   * schon richtig, und zwei Fassungen davon liefen mit der Zeit auseinander.
   */
  async deleteAccount(
    hauskreisId: string,
    personId: string,
    dto: LeaveHauskreisDto,
  ): Promise<{ hauskreisDeleted: boolean }> {
    // Vor dem Austritt merken: der gibt die Keycloak-Id gleich frei, und danach
    // wüsste niemand mehr, welches Konto gemeint war.
    const before = await this.prisma.person.findFirst({
      where: { id: personId, hauskreisId, active: true },
      select: { keycloakUserId: true, email: true },
    });

    if (!before) {
      throw new NotFoundException('Du gehörst nicht zu diesem Hauskreis');
    }

    const { hauskreisDeleted } = await this.leave(hauskreisId, personId, dto);

    // War es die letzte Person, ist der ganze Hauskreis samt Zeile weg — dann
    // gibt es nichts mehr zu anonymisieren, nur noch das Konto wegzuräumen.
    if (!hauskreisDeleted) {
      await this.prisma.person.update({
        where: { id: personId },
        data: {
          name: 'Ehemaliges Mitglied',
          email: null,
          birthdate: null,
          anonymizedAt: new Date(),
          version: { increment: 1 },
        },
      });

      // Was rein persönlich ist und keinen Archivwert hat. Es hängt an
      // `Cascade`, aber das feuert nur beim Löschen der Zeile — und die bleibt
      // hier gerade stehen.
      //
      // Die **Gebetsanliegen** gehören dazu und sind der heikelste Posten der
      // Liste: „bitte betet für meine Mutter" ist nichts, was unter
      // „Ehemaliges Mitglied" stehen bleiben darf. Anders als „wer hat
      // gehostet" trägt es keine Geschichte, die dem Archiv fehlen würde.
      await this.prisma.$transaction([
        this.prisma.pushSubscription.deleteMany({ where: { personId } }),
        this.prisma.notificationPreference.deleteMany({ where: { personId } }),
        this.prisma.notificationLog.deleteMany({ where: { personId } }),
        this.prisma.absencePeriod.deleteMany({ where: { personId } }),
        this.prisma.meetingPrayerRequest.deleteMany({ where: { personId } }),
        // Geschenk-Vorschläge **für** diese Person und ihre Zustimmungen zu
        // fremden. Beides ist persönlich und ohne Archivwert: Was jemandem
        // geschenkt wurde, der nicht mehr da ist, muss niemand mehr wissen —
        // anders als „wer hat gehostet".
        //
        // Die Vorschläge, die sie **gemacht** hat, bleiben stehen: Sie gehören
        // dem, für den sie gedacht waren, und dessen Geburtstag kommt wieder.
        // `proposedBy` steht danach auf `null` („SetNull"), der Vorschlag
        // selbst bleibt brauchbar.
        this.prisma.giftIdea.deleteMany({ where: { forPersonId: personId } }),
        this.prisma.giftIdeaVote.deleteMany({ where: { personId } }),
        // Notizen, die nur sie sehen konnte — sie gehören danach niemandem,
        // und lesen könnte sie auch niemand mehr. Geteilte bleiben stehen; um
        // deren Kreis kümmern sich dann die anderen (Notausgang).
        this.prisma.note.deleteMany({
          where: {
            createdByPersonId: personId,
            forEveryone: false,
            members: { none: {} },
          },
        }),
        this.prisma.noteMember.deleteMany({ where: { personId } }),
      ]);
    }

    // Zuletzt, außerhalb jeder Transaktion — und **ohne** daran zu scheitern.
    //
    // Bis hierher sind Name, Adresse und Geburtstag weg; das ist der Teil, um
    // den es geht, und er ist nicht zurückzunehmen. Läuft Keycloak gerade
    // nicht, wäre ein Fehler jetzt die schlechteste aller Antworten: die
    // Löschung ist passiert, ein zweiter Versuch fände die Zeile nicht mehr,
    // und die Person stünde vor einer Fehlermeldung für etwas, das geklappt
    // hat. Zurück bleibt ein Konto, mit dem sich niemand mehr irgendwo
    // anmelden kann — das räumt ein Mensch weg, kein Neuversuch.
    //
    // Das Nachzählen steckt in `discardInvitationAccount`: wer die App noch in
    // einem anderen Hauskreis benutzt, verliert seinen Zugang nicht.
    try {
      await this.people.discardInvitationAccount(before.email);
    } catch (error) {
      this.logger.error(
        `Konto ${personId} anonymisiert, aber das Keycloak-Konto blieb stehen`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    return { hauskreisDeleted };
  }

  /**
   * Sagt den Verbleibenden Bescheid.
   *
   * Ohne diese Nachricht passierte ein Austritt lautlos, und die anderen merkten
   * es daran, dass jemand nicht mehr auftaucht. In einer Gruppe von neun Leuten
   * ist das genau die Nachricht, die man nicht aus einer Tabelle ablesen will.
   *
   * Was dadurch **offen** bleibt, steht mit drin. Ein Abend ohne Gastgeber ist
   * die eigentliche Folge des Austritts, und wer sie erst beim Durchblättern des
   * Plans entdeckt, entdeckt sie zu spät.
   *
   * Die Nachfolge bekommt denselben Text mit einem Satz mehr. Ein eigener
   * Schalter dafür wäre ein zehnter Eintrag in den Einstellungen für einen Fall,
   * den man ein- oder zweimal im Jahr erlebt.
   */
  private async announceDeparture(
    leaver: { id: string; name: string },
    others: { id: string }[],
    successorPersonId: string | null,
    leftover: LeftoverRoles,
    /**
     * Ob jemand entfernt wurde, statt selbst zu gehen. Nur der erste Satz
     * ändert sich: „ist nicht mehr dabei" stimmt in beiden Fällen, „hat den
     * Hauskreis verlassen" nur im einen. Wer es getan hat, steht nicht dabei —
     * das ist eine Sache zwischen den beiden und keine Bekanntmachung.
     */
    removed = false,
  ): Promise<void> {
    const open = describeOpenRoles(leftover);

    await Promise.all(
      others.map((person) =>
        this.notifications.notify({
          personId: person.id,
          type: NotificationType.MEMBER_LEFT,
          // Die Person, um die es geht — nicht die Empfängerin. Ohne das hielte
          // `hasBeenSent` den zweiten Austritt für eine Dublette des ersten.
          relatedPersonId: leaver.id,
          payload: {
            title: `${leaver.name} ist nicht mehr dabei`,
            body: [
              removed
                ? `${leaver.name} gehört nicht mehr zum Hauskreis.`
                : `${leaver.name} hat den Hauskreis verlassen.`,
              open,
              person.id === successorPersonId
                ? 'Du übernimmst ab jetzt die Verwaltung.'
                : undefined,
            ]
              .filter(Boolean)
              .join(' '),
            url: appPath.meetings(),
          },
        }),
      ),
    );
  }

  /**
   * Räumt einen Hauskreis weg, in dem niemand mehr ist.
   *
   * Die Zeilen nimmt der Fremdschlüssel mit (`onDelete: Cascade`). Die
   * Keycloak-Konten offener Einladungen nicht — die räumt sonst
   * `PersonService.remove` weg, wenn eine Einladung zurückgezogen wird, und
   * ohne das hier bliebe je Einladung ein Konto stehen, das sich anmelden kann
   * und nirgends dazugehört.
   */
  private async deleteEmptyHauskreis(
    hauskreisId: string,
    pendingCount: number,
  ): Promise<void> {
    const pending = await this.prisma.person.findMany({
      where: { hauskreisId, acceptedAt: null },
      select: { email: true },
    });

    await this.prisma.hauskreis.delete({ where: { id: hauskreisId } });

    for (const person of pending) {
      await this.people.discardInvitationAccount(person.email);
    }

    this.logger.log(
      `Hauskreis ${hauskreisId} deleted: last member left` +
        (pendingCount > 0
          ? `, ${pendingCount} open invitation(s) dropped`
          : ''),
    );
  }

  /**
   * Wer übernimmt. `null` heißt: es braucht niemanden — entweder ist die
   * gehende Person kein Admin, oder es bleibt noch einer übrig.
   *
   * Der Kreis der Kandidat:innen ist absichtlich **weiter** als die Frage
   * darüber, ob der Hauskreis überhaupt bleibt: wer seine Nachfolge einlädt
   * und dann geht, soll das können, auch wenn sie sich noch nicht angemeldet
   * hat. Nur ganz allein zurücklassen darf man niemanden.
   */
  private chooseSuccessor(
    myRole: PersonRole,
    others: { id: string; name: string; role: PersonRole }[],
    dto: LeaveHauskreisDto,
  ): string | null {
    const someoneElseIsAdmin = others.some(
      (person) => person.role === PersonRole.ADMIN,
    );

    if (myRole !== PersonRole.ADMIN || someoneElseIsAdmin) {
      return null;
    }

    if (!dto.successorPersonId) {
      throw new BadRequestException(
        'Du bist die einzige Person mit Admin-Rechten. Bestimme jemanden, der übernimmt.',
      );
    }

    const successor = others.find(
      (person) => person.id === dto.successorPersonId,
    );

    if (!successor) {
      throw new BadRequestException(
        'Die gewählte Nachfolge gehört nicht zu diesem Hauskreis',
      );
    }

    return successor.id;
  }

  /**
   * Offene Einladungen: Zeilen mit der eigenen Adresse, die noch niemandem
   * gehören. Sie entstehen beim Einladen und nehmen der bestehenden
   * Mitgliedschaft nichts weg — bis man sie annimmt.
   */
  async invitations(user: AuthenticatedUser) {
    if (!user.email) return [];

    const rows = await this.prisma.person.findMany({
      where: { email: user.email, keycloakUserId: null, active: true },
      select: {
        id: true,
        role: true,
        createdAt: true,
        hauskreis: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return rows.map((row) => ({
      personId: row.id,
      role: row.role,
      invitedAt: row.createdAt,
      hauskreis: row.hauskreis,
    }));
  }

  /**
   * Nimmt eine Einladung an — und verlässt dabei den bisherigen Hauskreis.
   *
   * Ausdrücklich ein eigener Schritt und kein Nebeneffekt des Anmeldens: dass
   * eine Einladung die bestehende Mitgliedschaft beendet, ist genau die
   * Überraschung, vor der man gefragt werden will.
   *
   * **Die Gebetsbuddys werden hier neu geplant.** Eine offene Einladung steht
   * in keiner Gruppe (`ANGEKOMMEN`) — ein Name, dem niemand schreiben kann,
   * ließe sein Gegenüber zwei Wochen allein beten. Wer annimmt, kommt genau
   * hier dazu.
   *
   * Für den *alten* Hauskreis erledigt das weiterhin `leave`.
   */
  async acceptInvitation(
    user: AuthenticatedUser,
    invitationPersonId: string,
    dto: LeaveHauskreisDto,
  ) {
    const invitation = await this.prisma.person.findFirst({
      where: {
        id: invitationPersonId,
        email: user.email,
        keycloakUserId: null,
        active: true,
      },
      select: { id: true, hauskreisId: true },
    });

    if (!invitation) {
      throw new NotFoundException('Diese Einladung gibt es nicht (mehr)');
    }

    const current = await this.prisma.person.findUnique({
      where: { keycloakUserId: user.keycloakUserId },
      select: { id: true, hauskreisId: true, active: true },
    });

    // Zuerst gehen, dann ankommen: `keycloakUserId` ist global eindeutig, die
    // Reihenfolge ist also keine Geschmacksfrage.
    if (current?.active) {
      await this.leave(current.hauskreisId, current.id, dto);
    }

    const person = await this.prisma.person.update({
      where: { id: invitation.id },
      data: { keycloakUserId: user.keycloakUserId, acceptedAt: new Date() },
    });

    // Wie bei der ersten Anmeldung: Rotationen, Geburtstage, ausgefallene
    // Abende und die Nachricht an die anderen — an einem Ort für alle Wege
    // hinein. Scheitern lässt es das Ankommen nicht.
    await this.people.welcome(invitation.hauskreisId, person.id);

    return person;
  }

  /**
   * Beitreten über den Einladungslink — immer als Mitglied.
   *
   * **Erst prüfen, dann gehen, dann ankommen.** Was im neuen Hauskreis schief
   * gehen kann (eine Adresse, die dort schon einem anderen Konto gehört), wird
   * geklärt, *bevor* der alte verlassen ist. Andersherum stünde am Ende jemand
   * ohne jeden Hauskreis da, der in keinen von beiden wollte.
   *
   * **Die Rückfrage gehört dem Server.** Wer noch woanders dabei ist, kommt nur
   * mit `switchConfirmed` weiter, sonst `409`. Ein Aufruf, der vergessen hat zu
   * fragen, soll niemanden aus seinem Hauskreis holen können.
   *
   * Eine **offene Einladung** an dieselbe Adresse wird übernommen statt
   * verdoppelt — samt ihrer Rolle: Wer per Mail als Admin eingeladen wurde und
   * dann den Link nimmt, war trotzdem als Admin gemeint. Die Regel „über den
   * Link nur Mitglied" gilt dem, was der Link selbst vergibt.
   */
  async joinViaLink(user: AuthenticatedUser, dto: JoinViaLinkDto) {
    const { hauskreis } = await this.inviteLinks.resolve(dto.code);

    const current = await this.prisma.person.findUnique({
      where: { keycloakUserId: user.keycloakUserId },
      select: {
        id: true,
        hauskreisId: true,
        active: true,
        hauskreis: { select: { name: true } },
      },
    });

    // Schon dabei: Ein zweiter Klick auf denselben Link ist kein Fehler.
    if (current?.active && current.hauskreisId === hauskreis.id) {
      return this.prisma.person.findUniqueOrThrow({
        where: { id: current.id },
      });
    }

    if (current?.active && !dto.switchConfirmed) {
      throw new ConflictException({
        message: `Du bist noch bei „${current.hauskreis.name}" dabei. Wenn du „${hauskreis.name}" beitrittst, verlässt du ihn.`,
        code: SWITCH_NOT_CONFIRMED,
      });
    }

    const existing = await this.joinTarget(hauskreis.id, user);

    // Zuerst gehen, dann ankommen: `keycloakUserId` ist global eindeutig.
    // Nachfolge und Auflösen einer leeren Gruppe regelt `leave` wie immer.
    if (current?.active) {
      await this.leave(current.hauskreisId, current.id, {
        successorPersonId: dto.successorPersonId,
      });
    }

    const arrival = {
      keycloakUserId: user.keycloakUserId,
      acceptedAt: new Date(),
      active: true,
      // Wie beim ersten Anmelden: der Name aus dem Konto, nicht ein
      // Platzhalter, den jemand anders hinterlassen hat.
      username: user.username ?? null,
      name: displayNameFrom(user) ?? 'Neues Mitglied',
    };

    let person;

    try {
      person = await this.prisma.$transaction(async (tx) => {
        const joined = existing
          ? await tx.person.update({
              where: { id: existing.id },
              data: {
                ...arrival,
                // Eine verlassene Zeile kommt als Mitglied zurück. Eine
                // offene Einladung behält, was der Admin für sie gewählt hat.
                ...(existing.active ? {} : { role: PersonRole.MEMBER }),
                version: { increment: 1 },
              },
            })
          : await tx.person.create({
              data: {
                ...arrival,
                hauskreisId: hauskreis.id,
                email: user.email ?? null,
                role: PersonRole.MEMBER,
              },
            });

        // `updateMany`, weil der Link in derselben Sekunde abgeschaltet worden
        // sein kann — dann gibt es nichts mehr zu zählen, aber auch nichts zu
        // bereuen: Gegolten hat er, als jemand ihn benutzte.
        await tx.hauskreisInviteLink.updateMany({
          where: { hauskreisId: hauskreis.id },
          data: { joinCount: { increment: 1 } },
        });

        return joined;
      });
    } catch (error) {
      // Zwei Klicks kurz hintereinander: Der erste hat die Zeile schon
      // angelegt, der zweite stößt an `keycloak_user_id`. Für den, der
      // geklickt hat, ist das derselbe Ausgang.
      if (isUniqueViolation(error)) {
        const already = await this.prisma.person.findFirst({
          where: {
            keycloakUserId: user.keycloakUserId,
            hauskreisId: hauskreis.id,
            active: true,
          },
        });
        if (already) return already;
      }
      throw error;
    }

    await this.people.welcome(hauskreis.id, person.id);

    return person;
  }

  /**
   * Welche Zeile im Ziel-Hauskreis die eigene wird — `null` heißt: eine neue.
   *
   * Gesucht wird über die Adresse, und das ist hier keine Verknüpfung, sondern
   * eine Rücksicht: `@@unique([hauskreisId, email])` ließe eine zweite Zeile
   * mit derselben Adresse gar nicht zu. Gefunden werden kann
   *
   * - eine **offene Einladung** — die wird übernommen;
   * - eine **verlassene** Zeile — die wird geweckt, wie beim Einladen, damit
   *   die Geschichte an der Person bleibt, die sie gemacht hat;
   * - eine Zeile, die einem **anderen Konto** gehört — dann geht es nicht.
   *
   * Anonymisierte Zeilen haben keine Adresse mehr und tauchen hier nie auf.
   */
  private async joinTarget(
    hauskreisId: string,
    user: AuthenticatedUser,
  ): Promise<{ id: string; active: boolean } | null> {
    if (!user.email) return null;

    const byEmail = await this.prisma.person.findFirst({
      where: { hauskreisId, email: user.email },
      select: { id: true, active: true, keycloakUserId: true },
    });

    if (!byEmail) return null;

    if (byEmail.active && byEmail.keycloakUserId !== null) {
      throw new ConflictException(
        'Zu deiner E-Mail-Adresse gibt es in diesem Hauskreis schon ein anderes Konto.',
      );
    }

    return { id: byEmail.id, active: byEmail.active };
  }

  /**
   * Zieht die Geburtstage nach, nachdem jemand gegangen ist.
   *
   * Die Reihenfolge ist der ganze Inhalt: Erst sagen, dass eine Zuständigkeit
   * wegfällt, dann neu verteilen. Andersherum wäre die Runde des Gegangenen
   * schon gelöscht (`onDelete: Cascade`), und mit ihr die Auskunft, wer für sie
   * zuständig war.
   *
   * Fehler werden geschluckt: Ein Austritt darf nicht daran scheitern, dass
   * eine Nachricht nicht rausging. Der nächtliche Lauf baut nach.
   */
  private async replanBirthdays(
    hauskreisId: string,
    departedPersonId: string,
  ): Promise<void> {
    try {
      await this.birthdays.announceDeparture(hauskreisId, departedPersonId);
      await this.birthdays.plan(hauskreisId);
    } catch (error) {
      this.logger.error(
        `Austritt aus Hauskreis ${hauskreisId}, aber die Geburtstage ließen sich nicht nachziehen`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}

/** `P2002` — eine eindeutige Spalte war schon belegt. */
function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * „Ein Abend braucht jetzt einen neuen Gastgeber." — oder gar nichts, wenn
 * nichts offen blieb.
 *
 * Genannt wird, **was** offen ist, nicht wie viel. „Drei Abende brauchen einen
 * Gastgeber" liest sich wie eine Rechnung; für die Zahl gibt es die
 * Planungstabelle, und die ist einen Tipp entfernt.
 */
function describeOpenRoles(leftover: LeftoverRoles): string | undefined {
  const open = [
    leftover.host > 0 && 'einen Gastgeber',
    leftover.song > 0 && 'jemanden für die Musik',
    leftover.topic > 0 && 'jemanden fürs Thema',
    leftover.testimony > 0 && 'jemanden fürs Testimony',
  ].filter((entry): entry is string => typeof entry === 'string');

  if (open.length === 0) {
    return undefined;
  }

  const list =
    open.length === 1
      ? open[0]
      : `${open.slice(0, -1).join(', ')} und ${open[open.length - 1]}`;

  return `Der Plan braucht jetzt ${list}.`;
}
