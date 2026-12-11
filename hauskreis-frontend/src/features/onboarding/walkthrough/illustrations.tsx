'use client';

/**
 * Die Bilder der Einführung — aus den Bausteinen der App, nicht gemalt.
 *
 * **Warum keine Grafiken.** Eine Zeichnung zeigt, wie sich jemand die App
 * vorstellt; eine Terminkarte mit Datums-Kästchen, Antwort-Schalter und
 * Sprechblase zeigt, wie sie aussieht. Wer danach den ersten Termin öffnet,
 * erkennt wieder, was er gerade gesehen hat. Und sie gehen von selbst mit:
 * dunkler Modus, Schrift, Farben.
 *
 * **Echt, wo es nichts kostet.** Das Gruppenbild ist das eigene, im Profil
 * steht der eigene Name, und das Datum ist der nächste Wochentag, an dem sich
 * die Gruppe trifft. Alles andere ist ein Beispiel.
 *
 * **Bewegt wird nur, was etwas erklärt**: eine Antwort, die umspringt; eine
 * Rolle, die besetzt wird; Stimmen, die mehr werden. Jedes Bild spielt einmal,
 * wenn seine Seite kommt — es wird beim Blättern neu eingehängt. Dauerhaft
 * bewegt sich nur wenig und langsam (ein Kreis, ein Herz, eine Glocke), und
 * „Weniger Bewegung" am Gerät nimmt das über `MotionConfig` ganz weg.
 */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  BookOpen,
  Cake,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Gift,
  Guitar,
  HandHeart,
  Heart,
  HelpCircle,
  House,
  Link2,
  ListMusic,
  Mic,
  Music,
  Shield,
  UserPlus,
  X,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { SpeechBubble } from '@/components/ui/speech-bubble';
import { DateBox } from '@/components/domain/date-box';
import { GroupAvatar } from '@/components/layout/group-avatar';
import type { PersonRef } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import { addDays, parseDay, today, type CalendarDay } from '@/lib/date';

// ── Bausteine ───────────────────────────────────────────────────────────────

const SPRING_IN = { type: 'spring', damping: 22, stiffness: 240 } as const;

/** Etwas, das hereinkommt: von unten, mit einem Hauch Größe. */
function Pop({
  delay = 0,
  className,
  children,
}: {
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...SPRING_IN, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Eine Karte, die über dem Verlauf schwebt. */
function Panel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-[22px] border border-line bg-card p-3.5 text-left shadow-[0_22px_44px_-20px_rgba(0,0,0,0.5)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Ein Gesicht ohne Menschen dahinter — die Farben der Avatare, ein
 * Buchstabe. Literal ausgeschrieben, weil Tailwind nur Klassen findet, die
 * irgendwo vollständig im Quelltext stehen.
 */
const FACES = [
  'bg-avatar-1-bg text-avatar-1-fg',
  'bg-avatar-2-bg text-avatar-2-fg',
  'bg-avatar-3-bg text-avatar-3-fg',
  'bg-avatar-4-bg text-avatar-4-fg',
  'bg-avatar-5-bg text-avatar-5-fg',
  'bg-avatar-6-bg text-avatar-6-fg',
  'bg-avatar-7-bg text-avatar-7-fg',
] as const;

function Face({
  letter,
  tone,
  className,
}: {
  letter: string;
  tone: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-2 ring-card',
        FACES[tone % FACES.length],
        className,
      )}
    >
      {letter}
    </span>
  );
}

/** Ein Symbol in einer getönten Kachel — wie vor den Rollen am Termin. */
function Tile({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-lg bg-terracotta-50 text-terracotta-500',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Nach einer Weile umspringen — einmal, wenn das Bild hereinkommt. */
function useAfter(ms: number): boolean {
  const [done, setDone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDone(true), ms);
    return () => window.clearTimeout(timer);
  }, [ms]);

  return done;
}

/**
 * Der nächste Tag, an dem sich die Gruppe trifft — für das Datums-Kästchen.
 *
 * `weekday` zählt wie `Date.getDay()` (0 = Sonntag), so wie es im
 * Termin-Rhythmus gespeichert ist. Heute zählt mit: Wer an einem Dienstag
 * beitritt, sieht den heutigen Abend.
 */
export function nextMeetingDay(weekday: number): CalendarDay {
  let day = today();
  for (let step = 0; step < 7; step += 1) {
    if (parseDay(day).getDay() === weekday) return day;
    day = addDays(day, 1);
  }
  return day;
}

// ── 1. Willkommen ───────────────────────────────────────────────────────────

const ORBIT = [
  { key: 'termine', icon: CalendarDays },
  { key: 'musik', icon: Music },
  { key: 'thema', icon: BookOpen },
  { key: 'gebet', icon: HandHeart },
  { key: 'gastgeber', icon: House },
  { key: 'geburtstag', icon: Cake },
];
const ORBIT_RADIUS = 112;

/**
 * Die Gruppe in der Mitte, und um sie herum, was die App für sie ordnet.
 * Der Kreis dreht sich langsam; die Symbole bleiben dabei aufrecht.
 */
export function WelcomeArt() {
  return (
    <div className="relative size-[264px]">
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-full border border-white/40"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.32, 0.72, 0, 1] }}
      />
      <motion.span
        aria-hidden
        className="absolute inset-[52px] rounded-full border border-white/30 bg-white/10"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.1, ease: [0.32, 0.72, 0, 1] }}
      />

      <motion.div
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: 70, repeat: Infinity, ease: 'linear' }}
      >
        {ORBIT.map(({ key, icon: Icon }, index) => {
          const angle = (index / ORBIT.length) * 360 - 90;
          return (
            <span
              key={key}
              className="absolute top-1/2 left-1/2"
              style={{
                transform: `rotate(${angle}deg) translateX(${ORBIT_RADIUS}px) rotate(${-angle}deg)`,
              }}
            >
              <motion.span
                className="absolute -top-[22px] -left-[22px] block"
                animate={{ rotate: -360 }}
                transition={{ duration: 70, repeat: Infinity, ease: 'linear' }}
              >
                <Pop delay={0.35 + index * 0.08}>
                  <span className="flex size-11 items-center justify-center rounded-full bg-card text-terracotta-500 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]">
                    <Icon size={19} />
                  </span>
                </Pop>
              </motion.span>
            </span>
          );
        })}
      </motion.div>

      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', damping: 14, stiffness: 200, delay: 0.1 }}
      >
        <span className="rounded-full bg-card p-1.5 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.55)]">
          <GroupAvatar size="xl" />
        </span>
      </motion.div>
    </div>
  );
}

// ── 2. Termine ──────────────────────────────────────────────────────────────

const ANSWERS = [
  { key: 'no', label: 'Absagen', icon: X },
  { key: 'maybe', label: 'Weiß nicht', icon: HelpCircle },
  { key: 'yes', label: 'Zusagen', icon: Check },
] as const;

/**
 * Eine Terminkarte, und die Antwort darauf springt von „weiß nicht" auf
 * „zusagen" — darunter der Satz dazu, als Sprechblase wie in der
 * Zusagenliste.
 */
export function MeetingArt({
  weekday,
  time,
}: {
  weekday: number;
  time: string;
}) {
  const answered = useAfter(1100);
  const day = nextMeetingDay(weekday);

  return (
    <div className="w-[292px]">
      <Pop>
        <Panel>
          <div className="flex gap-3">
            <DateBox day={day} />
            <div className="min-w-0 pt-1">
              <p className="font-serif text-lg leading-tight font-bold text-stone-900">
                Hauskreis-Abend
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-stone-500">
                <Clock size={11} className="text-terracotta-500" />
                {time} Uhr
                <span className="text-stone-300">·</span>
                <House size={11} className="text-terracotta-500" />
                Bei Lena
              </p>
              <div className="mt-2 flex gap-1">
                {[
                  { key: 'thema', icon: BookOpen },
                  { key: 'musik', icon: Music },
                  { key: 'testimony', icon: Mic },
                ].map(({ key, icon: Icon }) => (
                  <span
                    key={key}
                    className="flex h-5 items-center rounded-full border border-line bg-canvas px-1.5 text-stone-500"
                  >
                    <Icon size={10} />
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="relative mt-3.5 grid grid-cols-3 rounded-full border border-line bg-canvas p-1">
            <motion.span
              aria-hidden
              className={cn(
                'absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full border transition-colors duration-300',
                answered
                  ? 'border-success-line bg-success-bg'
                  : 'border-line-strong bg-card',
              )}
              initial={false}
              animate={{ x: answered ? '200%' : '100%' }}
              transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            />
            {ANSWERS.map(({ key, label, icon: Icon }) => {
              const chosen = answered ? key === 'yes' : key === 'maybe';
              return (
                <span
                  key={key}
                  className={cn(
                    'relative z-10 flex items-center justify-center gap-1 py-1.5 text-[10px] font-semibold transition-colors duration-300',
                    chosen
                      ? key === 'yes'
                        ? 'text-success'
                        : 'text-stone-800'
                      : 'text-stone-400',
                  )}
                >
                  <Icon size={11} strokeWidth={2.5} />
                  {label}
                </span>
              );
            })}
          </div>
        </Panel>
      </Pop>

      <Pop delay={1.7} className="mt-3 ml-auto w-fit max-w-[220px]">
        <SpeechBubble tail="top" size="sm" surface="card">
          <span className="text-xs text-stone-700">
            Komme 20 Minuten später
          </span>
        </SpeechBubble>
      </Pop>
    </div>
  );
}

// ── 3. Aufgaben ─────────────────────────────────────────────────────────────

/**
 * Die Zuständigkeiten eines Abends. Zwei sind besetzt, die dritte wird es —
 * mit dem eigenen Gesicht, und oben kommt die Nachricht, die dazugehört.
 */
export function RolesArt({ me }: { me: PersonRef | undefined }) {
  const filled = useAfter(1400);

  const rows = [
    { icon: House, label: 'Gastgeber', face: { letter: 'L', tone: 1 } },
    { icon: BookOpen, label: 'Thema', face: { letter: 'J', tone: 3 } },
    { icon: Music, label: 'Musik', face: null },
  ];

  return (
    <div className="relative w-[288px]">
      <Pop delay={1.6} className="absolute -top-12 right-0 left-0 z-10">
        <div className="mx-auto flex w-fit items-center gap-2 rounded-2xl border border-line bg-card/95 py-2 pr-3.5 pl-2 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)] backdrop-blur">
          <Tile className="size-6 rounded-full">
            <Bell size={12} />
          </Tile>
          <span className="text-[11px] font-semibold text-stone-800">
            Du bist dran mit der Musik
          </span>
        </div>
      </Pop>

      <Pop>
        <Panel className="space-y-2.5">
          <div className="flex items-baseline justify-between px-0.5">
            <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
              Zuständigkeiten
            </p>
            <p
              className={cn(
                'text-[10px] font-semibold transition-colors duration-300',
                filled ? 'text-success' : 'text-stone-400',
              )}
            >
              {filled ? '3 von 3 besetzt' : '2 von 3 besetzt'}
            </p>
          </div>

          {rows.map(({ icon: Icon, label, face }, index) => (
            <Pop key={label} delay={0.2 + index * 0.12}>
              <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-canvas px-2.5 py-2">
                <Tile>
                  <Icon size={14} />
                </Tile>
                <span className="flex-1 text-xs font-semibold text-stone-700">
                  {label}
                </span>
                {face ? (
                  <Face letter={face.letter} tone={face.tone} />
                ) : (
                  <span className="relative size-7">
                    <motion.span
                      aria-hidden
                      className="absolute inset-0 rounded-full border-2 border-dashed border-line-strong"
                      animate={{ opacity: filled ? 0 : 1 }}
                    />
                    <motion.span
                      className="absolute inset-0"
                      initial={{ scale: 0.3, opacity: 0 }}
                      animate={
                        filled
                          ? { scale: 1, opacity: 1 }
                          : { scale: 0.3, opacity: 0 }
                      }
                      transition={{
                        type: 'spring',
                        damping: 13,
                        stiffness: 260,
                      }}
                    >
                      {me ? (
                        <Avatar person={me} size="sm" zoomable={false} />
                      ) : (
                        <Face letter="D" tone={5} />
                      )}
                    </motion.span>
                  </span>
                )}
              </div>
            </Pop>
          ))}
        </Panel>
      </Pop>

      <Pop
        delay={0.7}
        className="absolute -right-3 -bottom-9 rounded-2xl border border-line bg-card px-3 py-2 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)]"
      >
        <p className="text-[9px] font-bold tracking-wider text-stone-400 uppercase">
          Vorschläge
        </p>
        <div className="mt-1 flex items-center gap-1.5">
          {[1, 2, 3].map((rank) => (
            <span
              key={rank}
              className={cn(
                'text-xs font-bold',
                rank === 1 ? 'text-terracotta-500' : 'text-stone-300',
              )}
            >
              {rank}
            </span>
          ))}
          <span className="text-[10px] text-stone-400">
            seltener als üblich
          </span>
        </div>
      </Pop>
    </div>
  );
}

// ── 4. Lieder & Themen ──────────────────────────────────────────────────────

/**
 * Setlist oben, darunter ein Vorschlag, dessen Stimmen mehr werden; dahinter
 * schräg die Einheit eines Themas.
 */
export function SongsArt() {
  const [votes, setVotes] = useState(2);

  useEffect(() => {
    let count = 2;
    let timer = 0;
    const tick = () => {
      count += 1;
      setVotes(count);
      if (count < 5) timer = window.setTimeout(tick, 320);
    };
    timer = window.setTimeout(tick, 1100);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="relative w-[284px]">
      <Pop
        delay={0.5}
        className="absolute -top-[76px] -right-4 w-[180px] rotate-[5deg]"
      >
        <Panel className="p-3">
          <p className="flex items-center gap-1 text-[9px] font-bold tracking-wider text-stone-400 uppercase">
            <BookOpen size={10} /> Thema · Teil 2
          </p>
          <p className="mt-1 font-serif text-sm leading-tight font-bold text-stone-800">
            Was Petrus tat
          </p>
          <div className="mt-2 border-l-2 border-terracotta-400 pl-2 text-[10px] leading-snug text-stone-500">
            Mut, wenn es darauf ankommt …
          </div>
        </Panel>
      </Pop>

      <Pop className="relative">
        <Panel className="overflow-hidden p-0">
          <div className="bg-gradient-to-b from-terracotta-50 to-transparent px-3.5 pt-3 pb-1">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-terracotta-600">
              <ListMusic size={13} /> Setlist
            </p>
          </div>
          <ol className="space-y-1 px-3.5 pb-2">
            {['Way Maker', '10.000 Gründe'].map((title, index) => (
              <Pop key={title} delay={0.25 + index * 0.1}>
                <li className="flex items-center gap-2.5 py-1">
                  <span className="w-3 text-center text-xs font-bold text-terracotta-500">
                    {index + 1}
                  </span>
                  <span className="text-xs font-semibold text-stone-800">
                    {title}
                  </span>
                </li>
              </Pop>
            ))}
          </ol>

          <div className="border-t border-line px-3.5 py-2.5">
            <p className="text-[9px] font-bold tracking-wider text-stone-400 uppercase">
              Vorschläge · 1
            </p>
            <div className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-line bg-canvas px-2.5 py-1.5">
              <span className="size-3.5 rounded-full border-2 border-line-strong" />
              <span className="flex-1 text-xs font-semibold text-stone-700">
                Großer Gott, wir loben dich
              </span>
              <motion.span
                key={votes}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', damping: 12, stiffness: 300 }}
                className="flex items-center gap-1 text-[11px] font-bold text-terracotta-500"
              >
                <Heart size={11} className="fill-current" />
                {votes}
              </motion.span>
            </div>
          </div>
        </Panel>
      </Pop>

      <Pop
        delay={1.9}
        className="absolute -bottom-8 -left-3 flex items-center gap-2 rounded-full border border-line bg-card py-1.5 pr-3 pl-1.5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)]"
      >
        <Tile className="size-6 rounded-full">
          <Guitar size={12} />
        </Tile>
        <span className="font-mono text-[11px] font-bold text-stone-700">
          G&nbsp;&nbsp;D&nbsp;&nbsp;Em&nbsp;&nbsp;C
        </span>
      </Pop>
    </div>
  );
}

// ── 5. Gebet ────────────────────────────────────────────────────────────────

/** Zwei Gesichter, ein Bogen dazwischen, ein Herz, das schlägt. */
export function PrayerArt({ me }: { me: PersonRef | undefined }) {
  return (
    <div className="w-[284px]">
      <div className="relative mx-auto h-[120px] w-[250px]">
        <svg
          aria-hidden
          viewBox="0 0 250 120"
          className="absolute inset-0 h-full w-full"
        >
          <motion.path
            d="M 44 74 C 80 10, 170 10, 206 74"
            fill="none"
            stroke="white"
            strokeOpacity={0.75}
            strokeWidth={2.5}
            strokeDasharray="5 7"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, delay: 0.5, ease: 'easeInOut' }}
          />
        </svg>

        <motion.div
          className="absolute top-[46px] left-0"
          initial={{ x: -30, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ ...SPRING_IN, delay: 0.1 }}
        >
          <span className="block rounded-full bg-card p-1 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)]">
            {me ? (
              <Avatar person={me} size="lg" zoomable={false} />
            ) : (
              <Face letter="D" tone={0} className="size-14 text-base" />
            )}
          </span>
        </motion.div>

        <motion.div
          className="absolute top-[46px] right-0"
          initial={{ x: 30, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ ...SPRING_IN, delay: 0.2 }}
        >
          <span className="block rounded-full bg-card p-1 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)]">
            <Face letter="M" tone={1} className="size-14 text-base ring-0" />
          </span>
        </motion.div>

        <motion.span
          className="absolute top-[2px] left-1/2 -ml-5 flex size-10 items-center justify-center rounded-full bg-card text-alert shadow-[0_12px_26px_-10px_rgba(0,0,0,0.5)]"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 1.2, 1], opacity: 1 }}
          transition={{ duration: 0.6, delay: 1.2 }}
        >
          <motion.span
            animate={{ scale: [1, 1.18, 1] }}
            transition={{
              duration: 1.4,
              repeat: Infinity,
              delay: 2,
              ease: 'easeInOut',
            }}
          >
            <Heart size={18} className="fill-current" />
          </motion.span>
        </motion.span>
      </div>

      <Pop delay={1.6} className="mt-4">
        <div className="flex items-start gap-2">
          <Face letter="M" tone={1} />
          <SpeechBubble surface="card" size="sm">
            <span className="block text-xs leading-snug text-stone-700">
              Betet ihr für mein Vorstellungsgespräch am Freitag?
            </span>
          </SpeechBubble>
        </div>
      </Pop>
    </div>
  );
}

// ── 6. Profil ───────────────────────────────────────────────────────────────

const PROFILE_ROWS = [
  { icon: Cake, label: 'Geburtstag' },
  { icon: Guitar, label: 'Instrument' },
  { icon: House, label: 'Zuhause' },
  { icon: Bell, label: 'Benachrichtigungen' },
];

/** Das eigene Profil, und was darin zu tun ist — ein Haken nach dem anderen. */
export function ProfileArt({ me }: { me: PersonRef | undefined }) {
  return (
    <div className="relative w-[280px]">
      <motion.span
        className="absolute -top-5 -right-2 z-10 flex size-11 items-center justify-center rounded-full bg-card text-terracotta-500 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.5)]"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', damping: 12, stiffness: 240, delay: 1.9 }}
      >
        <motion.span
          className="block origin-top"
          animate={{ rotate: [0, 16, -13, 9, -5, 0] }}
          transition={{
            duration: 1.1,
            delay: 2.3,
            repeat: Infinity,
            repeatDelay: 2.2,
          }}
        >
          <Bell size={19} />
        </motion.span>
        <span className="absolute top-2 right-2.5 size-2 rounded-full bg-alert ring-2 ring-card" />
      </motion.span>

      <Pop>
        <Panel className="space-y-1">
          <div className="flex items-center gap-3 px-1 pb-2">
            {me ? (
              <Avatar person={me} size="md" zoomable={false} />
            ) : (
              <Face letter="D" tone={0} className="size-10" />
            )}
            <div className="min-w-0">
              <p className="truncate font-serif text-base font-bold text-stone-900">
                {me?.name ?? 'Du'}
              </p>
              <p className="text-[10px] text-stone-400">Dein Profil</p>
            </div>
          </div>

          {PROFILE_ROWS.map(({ icon: Icon, label }, index) => (
            <Pop key={label} delay={0.2 + index * 0.08}>
              <div className="flex items-center gap-2.5 rounded-xl px-1 py-1.5">
                <Tile>
                  <Icon size={14} />
                </Tile>
                <span className="flex-1 text-xs font-semibold text-stone-700">
                  {label}
                </span>
                <span className="relative size-5 rounded-full border-2 border-line-strong">
                  <motion.span
                    className="absolute -inset-0.5 flex items-center justify-center rounded-full bg-success text-card"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{
                      type: 'spring',
                      damping: 12,
                      stiffness: 300,
                      delay: 0.85 + index * 0.3,
                    }}
                  >
                    <Check size={11} strokeWidth={3.5} />
                  </motion.span>
                </span>
              </div>
            </Pop>
          ))}
        </Panel>
      </Pop>
    </div>
  );
}

// ── Admin: Mitglieder ───────────────────────────────────────────────────────

/** Die Mitgliederliste, eine Einladung darin, und der Link, der weitergeht. */
export function MembersArt({ me }: { me: PersonRef | undefined }) {
  const copied = useAfter(1900);

  return (
    <div className="relative w-[288px]">
      <motion.span
        className="absolute -top-6 -left-3 z-10 flex size-12 items-center justify-center rounded-2xl bg-terracotta-500 text-white shadow-[0_14px_30px_-10px_var(--color-terracotta-500)]"
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: -8 }}
        transition={{ type: 'spring', damping: 12, stiffness: 220, delay: 0.3 }}
      >
        <Shield size={22} />
      </motion.span>

      <Pop>
        <Panel className="space-y-2 pt-5">
          <p className="px-1 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
            Mitglieder
          </p>
          <div className="flex items-center gap-2.5 px-1">
            {me ? (
              <Avatar person={me} size="sm" zoomable={false} />
            ) : (
              <Face letter="D" tone={0} className="size-8" />
            )}
            <span className="flex-1 truncate text-xs font-semibold text-stone-800">
              {me?.name ?? 'Du'}
            </span>
            <span className="rounded-full bg-terracotta-50 px-2 py-0.5 text-[10px] font-bold text-terracotta-600">
              Admin
            </span>
          </div>
          <Pop delay={0.6}>
            <div className="flex items-center gap-2.5 px-1">
              <Face letter="A" tone={3} className="size-8" />
              <span className="flex-1 text-xs font-semibold text-stone-800">
                anna@…
              </span>
              <span className="flex items-center gap-1 rounded-full bg-warn-bg px-2 py-0.5 text-[10px] font-bold text-warn">
                <Clock size={9} /> Eingeladen
              </span>
            </div>
          </Pop>
          <Pop delay={0.8}>
            <div className="flex items-center justify-center gap-1.5 rounded-full bg-terracotta-500 py-2 text-[11px] font-semibold text-white">
              <UserPlus size={13} /> Jemanden einladen
            </div>
          </Pop>
        </Panel>
      </Pop>

      <Pop
        delay={1.3}
        className="absolute -right-3 -bottom-10 flex items-center gap-2 rounded-full border border-line bg-card py-1.5 pr-2 pl-3 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)]"
      >
        <Link2 size={13} className="text-terracotta-500" />
        <span className="font-mono text-[10px] text-stone-600">
          acts2.de/beitreten#…
        </span>
        <span
          className={cn(
            'flex size-6 items-center justify-center rounded-full transition-colors duration-300',
            copied
              ? 'bg-success-bg text-success'
              : 'bg-terracotta-50 text-terracotta-500',
          )}
        >
          {copied ? <Check size={12} strokeWidth={3} /> : <Copy size={11} />}
        </span>
      </Pop>
    </div>
  );
}

// ── Admin: Termin-Rhythmus ──────────────────────────────────────────────────

const WEEK = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/**
 * Der Wochentag der Gruppe, darunter die Abende, die die App daraus anlegt —
 * sieben, einer nach dem anderen. Der letzte vor einem Monatswechsel trägt
 * die Note: Er wird der Lobpreisabend, so wie es der Terminplaner rechnet.
 */
export function ScheduleArt({
  weekday,
  time,
  intervalWeeks,
  praiseEvenings,
}: {
  weekday: number;
  time: string;
  intervalWeeks: number;
  praiseEvenings: boolean;
}) {
  const picked = useAfter(650);
  const first = nextMeetingDay(weekday);
  const step = Number.isFinite(intervalWeeks) ? Math.max(1, intervalWeeks) : 1;
  const days = Array.from({ length: 7 }, (_, index) =>
    addDays(first, index * 7 * step),
  );
  // Montag zuerst, wie im Kalender; `getDay()` zählt ab Sonntag.
  const column = (weekday + 6) % 7;

  return (
    <div className="w-[300px]">
      <Pop>
        <Panel className="p-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">
              Termin-Rhythmus
            </p>
            <span className="flex items-center gap-1 rounded-full bg-terracotta-50 px-2 py-0.5 text-[11px] font-bold text-terracotta-600">
              <Clock size={11} /> {time}
            </span>
          </div>
          {/* Ohne Abstand zwischen den Spalten: So ist ein Schritt der Pille
              genau ihre eigene Breite, und `x` in Prozent trifft. */}
          <div className="relative mt-2.5 grid grid-cols-7 rounded-xl bg-canvas p-1">
            <motion.span
              aria-hidden
              className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/7)] rounded-lg bg-terracotta-500 shadow-sm"
              initial={{ x: '0%' }}
              animate={{ x: picked ? `${column * 100}%` : '0%' }}
              transition={{ type: 'spring', damping: 22, stiffness: 200 }}
            />
            {WEEK.map((label, index) => (
              <span
                key={label}
                className={cn(
                  'relative z-10 py-1.5 text-center text-[10px] font-bold transition-colors duration-300',
                  (picked ? index === column : index === 0)
                    ? 'text-white'
                    : 'text-stone-400',
                )}
              >
                {label}
              </span>
            ))}
          </div>
        </Panel>
      </Pop>

      <div className="mt-3 flex justify-between">
        {days.map((day, index) => {
          const next = days[index + 1];
          const praise =
            praiseEvenings &&
            next !== undefined &&
            parseDay(next).getMonth() !== parseDay(day).getMonth();
          const date = parseDay(day);

          return (
            <Pop key={day} delay={1 + index * 0.12}>
              <span
                className={cn(
                  'relative flex w-[38px] flex-col items-center rounded-xl border bg-card py-1.5 leading-none shadow-[0_10px_20px_-12px_rgba(0,0,0,0.5)]',
                  praise ? 'border-terracotta-400' : 'border-line',
                )}
              >
                <span className="text-[8px] font-bold tracking-wider text-terracotta-500 uppercase">
                  {WEEK[column]}
                </span>
                <span className="mt-1 font-serif text-sm font-bold text-stone-800">
                  {String(date.getDate()).padStart(2, '0')}
                </span>
                {praise && (
                  <span className="absolute -top-2 -right-2 flex size-4 items-center justify-center rounded-full bg-terracotta-500 text-white">
                    <Music size={9} />
                  </span>
                )}
              </span>
            </Pop>
          );
        })}
      </div>
    </div>
  );
}

// ── Admin: Bausteine ────────────────────────────────────────────────────────

/** Ein gezeichneter Schalter — so wie `switch.tsx`, nur ohne Knopf darin. */
function MiniSwitch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors duration-300',
        on ? 'bg-terracotta-500' : 'bg-stone-200',
      )}
    >
      <span
        className={cn(
          'absolute left-[3px] size-4 rounded-full bg-white shadow-sm shadow-black/20 transition-transform duration-300',
          on && 'translate-x-4',
        )}
      />
    </span>
  );
}

/**
 * Was die Gruppe benutzt, als Schalter. Einer legt sich um, damit man sieht,
 * dass es Schalter sind.
 */
export function SwitchesArt({ testimony }: { testimony: boolean }) {
  const flipped = useAfter(1500);

  const rows = [
    { icon: HandHeart, label: 'Gebetsbuddys', on: true },
    { icon: CalendarDays, label: 'Actionstep der Woche', on: true },
    ...(testimony ? [{ icon: Mic, label: 'Testimony', on: true }] : []),
    { icon: Music, label: 'Lobpreisabende', on: true },
    { icon: Cake, label: 'Snacks vorbelegen', on: false },
  ];

  return (
    <div className="w-[284px]">
      <Pop>
        <Panel className="space-y-0.5 p-2.5">
          {rows.map(({ icon: Icon, label, on }, index) => (
            <Pop key={label} delay={0.15 + index * 0.08}>
              <div className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5">
                <Tile>
                  <Icon size={14} />
                </Tile>
                <span className="flex-1 text-xs font-semibold text-stone-700">
                  {label}
                </span>
                <MiniSwitch on={on || (index === rows.length - 1 && flipped)} />
              </div>
            </Pop>
          ))}
        </Panel>
      </Pop>
    </div>
  );
}

// ── Admin: Geburtstage und Orte ─────────────────────────────────────────────

/**
 * Die Geschenke-Reihe — wer gefeiert hat, besorgt für den Nächsten — und
 * darunter die Gewichtung der Wohnungen als gestapelter Balken, wie in der
 * Verwaltung.
 */
export function GiftsArt() {
  const chain = [
    { letter: 'A', tone: 0 },
    { letter: 'B', tone: 3 },
    { letter: 'C', tone: 1 },
    { letter: 'D', tone: 5 },
  ];
  const weights = [
    { share: 0.38, className: 'bg-chart-1' },
    { share: 0.3, className: 'bg-chart-2' },
    { share: 0.22, className: 'bg-chart-3' },
    { share: 0.1, className: 'bg-chart-4' },
  ];

  return (
    <div className="w-[292px] space-y-3">
      <Pop>
        <Panel className="p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
            <Gift size={11} /> Geschenke
          </p>
          <div className="mt-2.5 flex items-center justify-between">
            {chain.map((face, index) => (
              <div key={face.letter} className="flex items-center">
                <Pop delay={0.2 + index * 0.15}>
                  <Face
                    letter={face.letter}
                    tone={face.tone}
                    className="size-9 text-xs"
                  />
                </Pop>
                {index < chain.length - 1 && (
                  <motion.span
                    className="mx-1.5 block h-0.5 w-7 origin-left rounded-full bg-terracotta-400"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: 0.35 + index * 0.15, duration: 0.3 }}
                  />
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-stone-400">
            Wer gefeiert hat, besorgt für den Nächsten
          </p>
        </Panel>
      </Pop>

      <Pop delay={0.9}>
        <Panel className="p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-stone-400 uppercase">
            <House size={11} /> Gewichtung
          </p>
          <div className="mt-2.5 flex h-3 gap-0.5 overflow-hidden rounded-full">
            {weights.map((weight, index) => (
              <motion.span
                key={weight.className}
                className={cn(
                  'h-full origin-left rounded-full',
                  weight.className,
                )}
                style={{ width: `${weight.share * 100}%` }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  delay: 1.1 + index * 0.12,
                  duration: 0.45,
                  ease: [0.32, 0.72, 0, 1],
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            {['Nie', 'Selten', 'Normal', 'Oft'].map((label) => (
              <span
                key={label}
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                  label === 'Oft'
                    ? 'bg-terracotta-500 text-white'
                    : 'bg-canvas text-stone-500',
                )}
              >
                {label}
              </span>
            ))}
          </div>
        </Panel>
      </Pop>
    </div>
  );
}
