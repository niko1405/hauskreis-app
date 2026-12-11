'use client';

/**
 * Was die Einführung erzählt — und wem.
 *
 * **Das Wichtigste, nicht alles.** Jede Seite beantwortet eine Frage, die man
 * in der ersten Woche hat: Wann ist der nächste Abend, was muss ich tun, wo
 * stehen die Lieder, für wen bete ich. Was darüber hinausgeht, steht in der
 * Hilfe — dorthin führt auch der Weg zurück in diese Einführung.
 *
 * **Admins bekommen vier Seiten mehr**, vor der letzten: Die Verwaltung ist
 * der Ort, den nur sie haben, und das, was man dort einstellt, verändert die
 * App für alle. Die letzte Seite bleibt für alle dieselbe — das eigene Profil,
 * denn das betrifft jede:n.
 *
 * **Was die Gruppe abgeschaltet hat, kommt nicht vor** (`features`): Wer keine
 * Gebetsbuddys hat, liest auch nicht davon, und das Testimony fehlt in den
 * Aufzählungen, wie überall sonst in der App.
 */
import { useEffect, useState } from 'react';
import {
  IntroInstallVideo,
  preloadInstallPoster,
} from '@/features/help/install-video';
import { useMe, useMeetingSchedule } from '@/lib/api/hooks';
import { usePlatform, type Platform } from '@/lib/platform';
import { isStandalone } from '@/lib/push/web-push';
import { useHauskreis } from '@/lib/hauskreis/hauskreis-context';
import {
  GiftsArt,
  MeetingArt,
  MembersArt,
  PrayerArt,
  ProfileArt,
  RolesArt,
  ScheduleArt,
  SongsArt,
  SwitchesArt,
  WelcomeArt,
} from './illustrations';

/** Der Verlauf hinter dem Bild — die Kopfverläufe der App, dazu einer für Admins. */
export type Backdrop = 'home' | 'archive' | 'profile' | 'prayer' | 'admin';

export type Slide = {
  key: string;
  backdrop: Backdrop;
  /** Nur Admins sehen diese Seite — oben steht dann, warum. */
  forAdmins?: boolean;
  /** Das Bild lässt sich bedienen (das Video) und ist kein reiner Schmuck. */
  interactive?: boolean;
  title: string;
  text: string;
  art: React.ReactNode;
};

/** Wie man installiert, in einem Satz — je Telefon, am Rechner für beide. */
const INSTALL_TEXT: Record<Platform, string> = {
  ios: 'Öffne Acts2 in Safari, tippe auf „Teilen" und dann auf „Zum Home-Bildschirm". Danach startet sie wie jede andere App — und erst dann kommen Benachrichtigungen an.',
  android:
    'Öffne Acts2 in Chrome, tippe oben rechts auf das Menü und dann auf „App installieren". Danach startet sie wie jede andere App, mit Benachrichtigungen.',
  other:
    'Am schnellsten bist du mit der App auf dem Handy. Das Video zeigt, wie sie auf iPhone und Android auf den Home-Bildschirm kommt — ganz ohne App Store.',
};

/** Was die Gruppe eingestellt hat, solange es noch nicht geladen ist. */
const FALLBACK_SCHEDULE = {
  weekday: 2,
  startTime: '18:00',
  intervalWeeks: 1,
  praiseEvenings: true,
};

export function useSlides(isAdmin: boolean): Slide[] {
  const { me } = useMe();
  const { hauskreis } = useHauskreis();
  // Zusammengeführt statt `??`: Ein Stand aus dem Cache von vor einem neuen
  // Feld (der ETag schickt 304, der alte Körper bleibt) hätte es sonst nicht.
  const schedule = {
    ...FALLBACK_SCHEDULE,
    ...useMeetingSchedule().data?.data,
  };

  const features = hauskreis?.features;
  const testimony = features?.testimony ?? true;
  const prayerBuddies = features?.prayerBuddies ?? true;
  const name = hauskreis?.name;
  const platform = usePlatform();

  const members: Slide[] = [
    {
      key: 'willkommen',
      backdrop: 'home',
      title: name ? `Willkommen bei „${name}"` : 'Willkommen im Hauskreis',
      text: 'Hier steht, was euren Hauskreis zusammenhält: wann ihr euch trefft, wer was übernimmt, was ihr singt und wofür ihr betet. In einer Minute weißt du, wo was steht.',
      art: <WelcomeArt />,
    },
    {
      key: 'termine',
      backdrop: 'archive',
      title: 'Sag zu, ab oder „weiß nicht"',
      text: 'Unter „Termine" steht jeder Abend mit Ort, Uhrzeit und wer was macht. Antworten kannst du direkt am Termin, gern mit einem Satz dazu. Bist du länger weg, trag es im Profil als Abwesenheit ein — dann sagt die App für dich ab.',
      art: <MeetingArt weekday={schedule.weekday} time={schedule.startTime} />,
    },
    {
      key: 'aufgaben',
      backdrop: 'profile',
      title: 'Jede:r ist mal dran',
      text: `Gastgeber, Thema, Musik${testimony ? ', Testimony' : ''} oder Snacks: Wer an einem Abend was macht, steht am Termin — und deins auf „Heute" unter „Deine Rollen". Die App schlägt vor, wer gerade am wenigsten zu tun hat, und erinnert dich rechtzeitig.`,
      art: <RolesArt me={me} />,
    },
    {
      key: 'lieder',
      backdrop: 'home',
      title: 'Lieder und Themen',
      text: 'Schlag Lieder für einen Abend vor und stimm für die der anderen — das Musik-Team macht daraus die Setlist. Wer spielt, hinterlegt sich Text und Akkorde. Themen ziehen sich über mehrere Abende, und was war, steht im Archiv.',
      art: <SongsArt />,
    },
    ...(prayerBuddies
      ? [
          {
            key: 'gebet',
            backdrop: 'prayer',
            title: 'Füreinander beten',
            text: 'Reihum bekommst du für ein paar Wochen Gebetsbuddys — unter „Gebet" steht, für wen du betest und wer für dich. Was dich gerade bewegt, teilst du am Abend als Gebetsanliegen.',
            art: <PrayerArt me={me} />,
          } satisfies Slide,
        ]
      : []),
  ];

  const admins: Slide[] = isAdmin
    ? [
        {
          key: 'admin-mitglieder',
          backdrop: 'admin',
          forAdmins: true,
          title: 'Du leitest den Hauskreis',
          text: 'Dafür hast du die Verwaltung — im Profil, am Rechner in der Seitenspalte. Dort lädst du per Link oder Mail ein, machst andere zu Admins und nimmst jemanden aus der Gruppe.',
          art: <MembersArt me={me} />,
        },
        {
          key: 'admin-rhythmus',
          backdrop: 'admin',
          forAdmins: true,
          title: 'Wann ihr euch trefft',
          text: `Stell Wochentag, Uhrzeit und Abstand ein und leg die ersten Abende gleich darunter an — danach hält die App selbst sieben im Voraus bereit${schedule.praiseEvenings ? ', den letzten im Monat als Lobpreisabend' : ''}. Führt ihr euren Kalender lieber selbst, schaltest du das ab.`,
          art: (
            <ScheduleArt
              weekday={schedule.weekday}
              time={schedule.startTime}
              intervalWeeks={schedule.intervalWeeks}
              praiseEvenings={schedule.praiseEvenings}
            />
          ),
        },
        {
          key: 'admin-bausteine',
          backdrop: 'admin',
          forAdmins: true,
          title: 'Was ihr benutzt',
          text: `Nicht jeder Hauskreis will alles. Gebetsbuddys, den Actionstep der Woche${testimony ? ', das Testimony' : ''} und die Lobpreisabende schaltest du ab, wenn ihr sie nicht braucht — und Snacks nimmst du dazu, wenn bei euch jemand mitbringt.`,
          art: <SwitchesArt testimony={testimony} />,
        },
        {
          key: 'admin-geburtstage',
          backdrop: 'admin',
          forAdmins: true,
          title: 'Geburtstage und Gastgeber',
          text: 'Auf Wunsch teilt die App reihum ein, wer welches Geschenk besorgt. Und du legst fest, wie oft welche Wohnung als Gastgeber vorgeschlagen wird. In der Verwaltung gilt alles erst, wenn du unten auf „Speichern" drückst.',
          art: <GiftsArt />,
        },
      ]
    : [];

  // Steht die App schon auf dem Home-Bildschirm, gibt es nichts zu zeigen.
  // Einmal beim Öffnen gelesen: Installiert wird nicht mitten in der Einführung.
  const [installed] = useState(isStandalone);
  useEffect(() => {
    if (!installed && platform) preloadInstallPoster(platform);
  }, [installed, platform]);

  // Vor dem Profil, weil dessen Seite auf den Home-Bildschirm verweist: Erst
  // dort kommen auf dem iPhone Benachrichtigungen an.
  const install: Slide[] = installed
    ? []
    : [
        {
          key: 'installieren',
          backdrop: 'home',
          interactive: true,
          title: 'Hol dir die App aufs Handy',
          text: INSTALL_TEXT[platform ?? 'other'],
          art: <IntroInstallVideo />,
        },
      ];

  const last: Slide = {
    key: 'profil',
    backdrop: 'profile',
    title: 'Zum Schluss: dein Profil',
    text: 'Trag deinen Geburtstag ein, ob du ein Instrument spielst und ob ihr euch bei dir treffen könnt. Und schalte die Benachrichtigungen an — auf dem iPhone, sobald die App auf dem Home-Bildschirm liegt.',
    art: <ProfileArt me={me} />,
  };

  return [...members, ...admins, ...install, last];
}
