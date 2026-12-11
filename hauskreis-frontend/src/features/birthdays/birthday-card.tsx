'use client';

/**
 * Ein Geburtstag als Karte — dieselbe an drei Orten.
 *
 * Im Register „Geburtstage", in der Terminliste zwischen den Abenden und als
 * eigene Rolle. Dieselbe Karte, weil es dieselbe Frage ist: **wer hat wann
 * Geburtstag, wer besorgt das Geschenk, und steht schon fest was.**
 *
 * **Was das Geburtstagskind sieht, entscheidet nicht diese Datei.** `gift`,
 * `priceCents` und `giftDecided` kommen für die eigene Runde gar nicht erst
 * vom Server (`isOwn`). Hier steht deshalb kein `if (!isOwn)` um die
 * Geschenk-Zeile, sondern nur die Prüfung, ob überhaupt etwas da ist — die
 * Überraschung hängt nicht an einer Zeile Anzeigelogik.
 */
import { Cake, Gift, Lock } from 'lucide-react';
import Link from '@/components/ui/link';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PRESSABLE } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SpeechBubble } from '@/components/ui/speech-bubble';
import { formatDayFull, formatDayMonth } from '@/lib/date';
import { firstName } from '@/lib/person';
import { useBirthdays } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import type { BirthdayOccasion } from '@/lib/api/types';

export function BirthdayCard({
  occasion,
  mirrored = false,
  className,
}: {
  occasion: BirthdayOccasion;
  /** Gesicht rechts, Zipfel nach rechts — in der Liste im Wechsel, wie ein Gespräch. */
  mirrored?: boolean;
  className?: string;
}) {
  const today = occasion.daysUntil === 0;

  // Das Gesicht steht vor der Karte, und die Karte ist eine Sprechblase:
  // Ein Geburtstag ist ein Mensch, und was darin steht, ist das, was man über
  // ihn wissen will. Am Tag selbst wird die Blase warm statt neutral — eine
  // eigene Randfarbe passte nicht zum Zipfel, der aus derselben Fläche ist.
  return (
    <Link
      href={`/geburtstag?id=${occasion.id}`}
      className={cn(
        'group flex items-start gap-3',
        mirrored && 'flex-row-reverse',
        PRESSABLE,
        className,
      )}
    >
      <Avatar
        person={occasion.person}
        size="md"
        zoomable={false}
        className="mt-0.5"
      />

      <SpeechBubble
        surface={today ? 'warm' : 'card'}
        tail={mirrored ? 'right' : 'left'}
        className={cn(
          'rounded-[20px] px-4 py-3 shadow-sm shadow-stone-200/40 transition-colors group-hover:border-line-strong',
          mirrored ? 'rounded-tr-none' : 'rounded-tl-none',
        )}
      >
        {/* Oben wer und wann, rechts daneben wie lange noch — klein, denn
            das Datum darunter sagt es schon; „in 2 Mon." ist die Einordnung,
            nicht die Auskunft. */}
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 truncate font-bold text-stone-900">
            {occasion.person.name}
            {occasion.age !== null && (
              <span className="ml-1.5 text-sm font-normal text-stone-400">
                wird {occasion.age}
              </span>
            )}
          </p>
          {today ? (
            <Badge variant="terracotta">heute</Badge>
          ) : (
            <span className="shrink-0 pt-0.5 text-[11px] font-semibold text-stone-400 tabular-nums">
              {countdownShort(occasion.daysUntil)}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-stone-400">
          {formatDayMonth(occasion.occursOn)}
        </p>

        <GiftPill occasion={occasion} />
      </SpeechBubble>
    </Link>
  );
}

/**
 * Wer das Geschenk besorgt und was es wird — **eine** Pille unter dem Namen
 * statt zweier Zeilen über die volle Breite mit Trennstrich darüber. Vorn das
 * Geschenk und der Vorname, hinter einem feinen Strich das Geschenk selbst
 * oder „noch nichts ausgesucht".
 *
 * Für den eigenen Geburtstag steht dort nur, wer besorgt — nicht einmal
 * „noch offen": Auch das wäre schon eine Auskunft über etwas, das eine
 * Überraschung sein soll.
 */
function GiftPill({ occasion }: { occasion: BirthdayOccasion }) {
  const who = occasion.responsible;

  // Hat die Gruppe Geschenke ausgeschaltet, gibt es weder jemanden, der
  // besorgt, noch etwas, das ausgesucht wäre — „Niemand eingeteilt" an jeder
  // Karte wäre dieselbe Absage immer wieder. Die Abfrage liegt an beiden
  // Orten der Karte ohnehin im Cache; solange sie lädt, gilt „an".
  const giftsEnabled = useBirthdays().data?.config.enabled ?? true;
  if (!giftsEnabled) return null;

  return (
    <div className="mt-2.5 inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-shell py-1 pr-3 pl-2 text-[11px]">
      <Gift size={12} className="shrink-0 text-terracotta-500" />
      {who ? (
        <span className="flex shrink-0 items-center gap-1 font-bold text-stone-700">
          {firstName(who.name)}
          {/* Das Schloss steht nur dabei, wenn es etwas bedeutet: Ab hier
              ändert sich nichts mehr, auch nicht, wenn jemand seinen
              Geburtstag nachträgt. */}
          {occasion.frozen && (
            <Lock size={9} className="text-stone-400" aria-label="steht fest" />
          )}
        </span>
      ) : (
        <span className="shrink-0 text-stone-400">Niemand eingeteilt</span>
      )}

      {!occasion.isOwn && (
        <>
          <span aria-hidden className="h-3 w-px shrink-0 bg-line-strong" />
          {occasion.gift ? (
            <span className="truncate font-semibold text-stone-600">
              {occasion.gift.text}
            </span>
          ) : (
            <span className="truncate text-stone-400">
              Noch nichts ausgesucht
            </span>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Die knappe Fassung von `countdown` für die Ecke einer Karte: „in 5 T.",
 * „in 3 Wo.", „in 2 Mon.". Ausgeschrieben passte sie nicht neben einen
 * langen Namen.
 */
export function countdownShort(days: number): string {
  if (days === 0) return 'heute';
  if (days === 1) return 'morgen';
  if (days < 0) return 'vorbei';
  if (days < 14) return `in ${days} T.`;
  if (days < 31) return `in ${Math.round(days / 7)} Wo.`;
  return `in ${Math.round(days / 30)} Mon.`;
}

/**
 * „heute", „morgen", „in 5 Tagen", „in 3 Wochen", „in 4 Monaten".
 *
 * Der Ton aus CLAUDE.md §9 — und die Einheit wächst mit dem Abstand. „in 89
 * Tagen" ist eine Zahl, die niemand in einen Kalender übersetzt; drei Monate
 * sind eine Auskunft. Umgekehrt wäre „in einer Woche" für neun Tage zu
 * ungenau, deshalb bleiben die ersten beiden Wochen bei Tagen.
 */
export function countdown(days: number): string {
  if (days === 0) return 'heute';
  if (days === 1) return 'morgen';
  if (days < 0) return 'vorbei';
  if (days < 14) return `in ${days} Tagen`;

  if (days < 31) {
    const weeks = Math.round(days / 7);
    return weeks === 1 ? 'in einer Woche' : `in ${weeks} Wochen`;
  }

  const months = Math.round(days / 30);
  return months === 1 ? 'in einem Monat' : `in ${months} Monaten`;
}

/**
 * Die eigene Aufgabe — **kein** zweiter Aufguss von `BirthdayCard`.
 *
 * Unter „Kommende" steht der Geburtstag und daneben, wer sich kümmert; hier
 * steht die Aufgabe und daneben, um wen es geht. Dieselbe Karte an beiden
 * Orten hieße, dass man zweimal dasselbe liest und beim zweiten Mal nicht
 * merkt, dass es einen betrifft.
 *
 * Die Zeitspanne steht als Abzeichen rechts, weil sie hier die eigentliche
 * Nachricht ist: „in drei Monaten" heißt Ruhe, „in zwei Wochen" heißt losgehen.
 */
export function MyDutyCard({ occasion }: { occasion: BirthdayOccasion }) {
  return (
    <Link
      href={`/geburtstag?id=${occasion.id}`}
      className={cn('block', PRESSABLE)}
    >
      <Card
        className={cn(
          'border-terracotta-200 transition-colors hover:border-terracotta-400',
          occasion.daysUntil === 0 &&
            'border-terracotta-400 bg-terracotta-50/50',
        )}
      >
        <div className="flex items-center gap-3">
          <Avatar person={occasion.person} size="md" zoomable={false} />

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-stone-800">
              Du schenkst{' '}
              <span className="text-terracotta-700">
                {occasion.person.name}
              </span>{' '}
              etwas
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-stone-400">
              <Cake size={11} />
              {formatDayFull(occasion.occursOn)}
              {occasion.age !== null && ` · wird ${occasion.age}`}
            </p>
          </div>

          <Badge variant="terracotta">{countdown(occasion.daysUntil)}</Badge>
        </div>

        {/* Ob die Aufgabe schon erledigt ist. Für den eigenen Geburtstag steht
            hier nichts — aber der Fall kommt nicht vor: Für sich selbst ist
            niemand zuständig. */}
        <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 text-[11px]">
          <Gift size={11} className="shrink-0 text-stone-300" />
          {occasion.gift ? (
            <span className="truncate text-stone-500">
              Ausgesucht:{' '}
              <span className="font-semibold text-stone-700">
                {occasion.gift.text}
              </span>
            </span>
          ) : (
            <span className="text-stone-400">
              Noch nichts ausgesucht — hier stehen die Vorschläge
            </span>
          )}
        </div>
      </Card>
    </Link>
  );
}
