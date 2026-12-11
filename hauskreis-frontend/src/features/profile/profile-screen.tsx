'use client';

/**
 * „Profil" — die eigenen Angaben, Abwesenheiten, Benachrichtigungen, Abmelden.
 *
 * `canHost` ist die wichtigste Einstellung hier: sie steuert, ob man in den
 * Host-Vorschlägen überhaupt auftaucht (CLAUDE.md §5).
 */
import {
  CalendarCheck,
  ChevronRight,
  Guitar,
  Home,
  LogOut,
  Mic,
  Shield,
} from 'lucide-react';
import { HauskreisCard } from './hauskreis-card';
import { useAuth } from 'react-oidc-context';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Badge } from '@/components/ui/badge';
import Link from '@/components/ui/link';
import { Button } from '@/components/ui/button';
import { Card, SectionTitle } from '@/components/ui/card';
import { SwitchRow } from '@/components/ui/switch';
import {
  CardSkeleton,
  ConflictBanner,
  ErrorState,
} from '@/components/ui/states';
import { useMe, usePerson, useUpdatePerson } from '@/lib/api/hooks';
import { useHeaderPreference } from '@/lib/header-preference';
import { useHauskreis } from '@/lib/hauskreis/hauskreis-context';
import { AboutYou } from './about-you';
import { AbsencesCard } from './absences-card';
import { AppCard } from './app-card';
import { AppearanceCard } from './appearance-card';
import { HomeCard } from './home-card';
import { PhotoPicker } from './photo-picker';
import { HauskreisLinks } from './profile-links';
import { NotificationsCard } from './notifications-card';
import { useUnreadAdmin } from '@/features/admin/use-unread-admin';
import type { UpdatePersonInput } from '@/lib/api/types';

/** Die vier Angaben, die als Schalter im Profil stehen und sofort gelten. */
type Flag =
  'playsInstrument' | 'canHost' | 'autoAttend' | 'testimonyToldBefore';

export function ProfileScreen() {
  const me = useMe();

  if (me.isLoading) {
    return (
      <div className="px-5 pt-6">
        <CardSkeleton />
      </div>
    );
  }
  if (!me.me) {
    return (
      <div className="px-5 pt-6">
        <ErrorState error={me.error} onRetry={() => void me.refetch()} />
      </div>
    );
  }

  return <Loaded personId={me.me.id} />;
}

function Loaded({ personId }: { personId: string }) {
  const me = useMe();
  const auth = useAuth();
  const hauskreis = useHauskreis();
  const person = usePerson(personId);
  const update = useUpdatePerson(personId);
  const header = useHeaderPreference();
  const { unread: adminUnread } = useUnreadAdmin();

  const current = person.data?.data;

  if (person.isLoading || !current) {
    return (
      <div className="px-5 pt-6">
        <CardSkeleton />
      </div>
    );
  }

  /**
   * Was ein Schalter gerade zeigt: während er schreibt den neuen Stand, sonst
   * den des Servers. Ohne das bliebe er bis zur Antwort in der alten Lage
   * stehen und spränge erst dann um — bei schlechtem Netz eine Sekunde, in
   * der er kaputt aussieht.
   */
  const flag = (key: Flag): boolean => {
    const pending = update.isPending ? update.variables?.[key] : undefined;
    return pending ?? current[key];
  };

  // Einer nach dem anderen: Jeder Schreibvorgang trägt den ETag des vorigen,
  // und ein zweiter, der vor der Antwort losgeht, wäre ein Konflikt mit sich
  // selbst. Abgeblendet wird dabei nichts — der Moment ist zu kurz, als dass
  // ein grauer Schalter etwas anderes wäre als ein Flackern.
  const toggle = (key: Flag) => (next: boolean) => {
    if (update.isPending) return;
    const input: UpdatePersonInput = {};
    input[key] = next;
    update.mutate(input);
  };

  return (
    <div>
      <ScreenHeader
        screen="profile"
        title="Profil"
        subtitle={hauskreis.hauskreis?.name}
      />

      <div className="space-y-6 px-5">
        {update.conflict && (
          <ConflictBanner onResolve={update.resolveConflict} />
        )}

        {/* Eine Visitenkarte: links Bild, Name und Adresse, rechts die
            Abzeichen untereinander. Unter dem Namen standen sie zu dritt im
            selben Block und drückten alles zusammen; rechts haben Name und
            Adresse die Breite für sich. */}
        <Card className="rounded-[24px] p-4">
          <div className="flex items-center gap-4">
            <PhotoPicker person={current} />
            {/* Für Admins steht rechts das Abzeichen, sonst führt die Zeile
                ins Konto — der Pfeil sagt, dass sie das tut. Das Bild bleibt
                ein eigener Knopf daneben, ein Knopf im Link wäre kaputt. */}
            {me.isAdmin ? (
              <>
                <NameAndMail name={current.name} email={current.email} />
                <Badge variant="terracotta" className="shrink-0">
                  <Shield size={11} />
                  Admin
                </Badge>
              </>
            ) : (
              <Link
                href="/konto"
                aria-label="Konto öffnen"
                className="-my-2 flex min-w-0 flex-1 items-center gap-2 py-2"
              >
                <NameAndMail name={current.name} email={current.email} />
                <ChevronRight
                  size={18}
                  className="shrink-0 text-stone-300"
                  aria-hidden
                />
              </Link>
            )}
          </div>
        </Card>

        {/* Die Gruppe nur ohne Kopfleiste: Ist sie an, führt der hervorgehobene
            Knopf dort zur Gruppe, und zwei Wege zum selben Ziel auf einem
            Bildschirm sind einer zu viel. Die Verwaltung nur für Admins. Am
            Rechner stehen beide in der Seitenspalte, samt Punkt. */}
        {(!header.shown || me.isAdmin) && (
          <section className="md:hidden">
            <SectionTitle>Euer Hauskreis</SectionTitle>
            <HauskreisLinks
              group={!header.shown}
              admin={me.isAdmin}
              adminUnread={adminUnread}
            />
          </section>
        )}

        {/* „Deine Angaben" waren eine Karte: zwei Felder, vier Haken und ein
            Speichern-Knopf für alles. Es sind aber zwei Sorten — wer du bist,
            und wofür die App dich vorschlägt. Das Erste sagt man der Gruppe,
            als Satz zum Ausfüllen (`about-you.tsx`); das Zweite legt man um,
            und es gilt. */}
        <section>
          <SectionTitle info="Tippe auf eine Lücke, um sie zu ändern. Dein Geburtstag steht im Kalender der Gruppe und zählt für die Geschenke-Reihe.">
            Über dich
          </SectionTitle>
          <AboutYou person={current} />
        </section>

        {/* Unter jedem Schalter steht, was er **gerade** bewirkt — nicht eine
            Erklärung beider Fälle. Ein Satz, der mit dem Schalter wechselt,
            beantwortet die Frage, mit der man herkommt: „Was passiert, wenn ich das
            umlege?" */}
        <section>
          <SectionTitle>Was du übernimmst</SectionTitle>
          <Card className="divide-y divide-line py-1">
            <SwitchRow
              className="py-3.5"
              icon={<Guitar size={17} />}
              label="Ich spiele ein Instrument"
              description={
                flag('playsInstrument')
                  ? 'Du stehst bei der Musik zur Wahl.'
                  : 'Bei der Musik schlägt dich die App nicht vor.'
              }
              checked={flag('playsInstrument')}
              onChange={toggle('playsInstrument')}
            />

            {/* Die Warnung vor der Verwechslung mit einer Abwesenheit steht
                nur im ausgeschalteten Fall — dann, wenn sie gilt. */}
            <SwitchRow
              className="py-3.5"
              icon={<Home size={17} />}
              label="Ich kann gerade hosten"
              description={
                flag('canHost')
                  ? 'Du stehst bei den Gastgebern zur Wahl.'
                  : 'Bei den Gastgebern schlägt dich die App nicht vor. Für einzelne Abende reicht eine Abwesenheit.'
              }
              checked={flag('canHost')}
              onChange={toggle('canHost')}
            />

            <SwitchRow
              className="py-3.5"
              icon={<CalendarCheck size={17} />}
              label="Ich bin grundsätzlich dabei"
              description={
                flag('autoAttend')
                  ? 'Neue Abende sagst du gleich zu — Abwesenheiten und Absagen gelten trotzdem.'
                  : 'Neue Abende stehen bei dir auf „weiß noch nicht“.'
              }
              checked={flag('autoAttend')}
              onChange={toggle('autoAttend')}
            />

            {/* Steht als Letztes, weil man es genau einmal anfasst: Ein
                Testimony erzählt man einmal, und wer es hier erzählt hat, ist
                ohnehin raus — dieser Schalter ist für alles davor. Hat die
                Gruppe das Testimony abgeschaltet, fehlt er: Er beantwortete
                eine Frage, die niemand mehr stellt. Gespeichert bleibt er. */}
            {(hauskreis.hauskreis?.features.testimony ?? true) && (
              <SwitchRow
                className="py-3.5"
                icon={<Mic size={17} />}
                label="Mein Testimony habe ich schon erzählt"
                description={
                  flag('testimonyToldBefore')
                    ? 'Die App schlägt dich fürs Testimony nicht mehr vor.'
                    : 'Du stehst bei Testimony zur Wahl.'
                }
                checked={flag('testimonyToldBefore')}
                onChange={toggle('testimonyToldBefore')}
              />
            )}
          </Card>
        </section>

        <HomeCard personId={personId} locationId={current.locationId} />

        <AbsencesCard personId={personId} />

        <NotificationsCard />

        <AppearanceCard />

        <AppCard />

        <HauskreisCard />

        {/* Abmelden beendet eine Sitzung, „Hauskreis verlassen" eine
            Mitgliedschaft. Deshalb steht das eine unter dem anderen und nicht
            daneben. */}
        <Button
          variant="ghost"
          className="w-full"
          onClick={() => void auth.signoutRedirect()}
        >
          <LogOut size={14} />
          Abmelden
        </Button>
      </div>
    </div>
  );
}

function NameAndMail({ name, email }: { name: string; email: string | null }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate font-serif text-xl leading-tight font-bold text-stone-900">
        {name}
      </p>
      <p className="mt-0.5 truncate text-xs text-stone-400">{email}</p>
    </div>
  );
}
