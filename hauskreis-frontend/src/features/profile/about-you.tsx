'use client';

/**
 * „Über dich" — ein Satz zum Ausfüllen statt zweier Formularfelder.
 *
 * **Ein Lückentext in einer Sprechblase**: „Ich bin ___ und habe am ___
 * Geburtstag." Name und Geburtstag sind keine Einstellungen, sondern das, was
 * man der Gruppe von sich sagt. **Die Blase zeigt mit der Spitze nach oben auf
 * „Über dich"** — das Gesicht steht schon in der Karte darüber, ein zweites
 * daneben wäre eines zu viel.
 *
 * **Gesetzt wie ein Satz, nicht wie ein Formular**: Instrument Serif, die
 * festen Wörter gedämpft, die Lücken kursiv und dunkel auf einer feinen
 * Terracotta-Linie — wie mit dem Füller eingetragen. Eine leere Lücke trägt
 * eine gepunktete Linie und sagt, was hineingehört. Kein Stift: Die Lücken
 * selbst sind die Knöpfe — das sagt das (i) neben der Überschrift.
 *
 * **Jede Lücke öffnet, was zu ihr passt.** Der Name ein Sheet mit genau einem
 * Feld — ein Feld im Fließtext bräche beim Tippen die Zeile um und läge auf
 * dem Telefon hinter der Tastatur. Der Geburtstag gleich den Kalender des
 * Systems, ohne Sheet davor: Ein Datum wählt man, man tippt es nicht. Über
 * der Lücke liegt dafür ein unsichtbares `<input type="date">` — ein Tipp
 * darauf öffnet auf dem Telefon den Kalender von selbst, am Rechner hilft
 * `showPicker()` nach. Gespeichert wird beim nativen `change`, nicht bei
 * `input`: Das Rad unter iOS meldet jeden Zwischenstand, `change` erst die
 * Wahl.
 *
 * Der Anmeldename gehört zur Anmeldung und nicht hierher — er steht unter
 * „Konto", direkt über der E-Mail.
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, TextInput } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { SpeechBubble } from '@/components/ui/speech-bubble';
import { useToast } from '@/components/ui/toast';
import { useUnsavedGuard } from '@/components/ui/unsaved';
import { useUpdatePerson } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { formatDayFull, today } from '@/lib/date';
import type { Person } from '@/lib/api/types';

/** Die Linie unter einer Lücke — gefüllt fein und warm, leer gepunktet. */
const GAP =
  'mx-0.5 box-decoration-clone rounded-sm px-1 italic underline underline-offset-[5px] transition-colors';
const GAP_FILLED =
  'text-stone-900 decoration-terracotta-500/60 decoration-[1.5px] hover:bg-terracotta-500/[0.07] hover:decoration-terracotta-500';
const GAP_EMPTY =
  'text-stone-400 decoration-stone-300 decoration-dotted decoration-2 hover:bg-stone-500/[0.06] hover:text-stone-500';

export function AboutYou({ person }: { person: Person }) {
  const [editingName, setEditingName] = useState(false);

  return (
    <>
      <SpeechBubble
        tail="top"
        surface="card"
        className="relative overflow-hidden rounded-[22px] bg-linear-to-br from-transparent from-40% to-terracotta-500/[0.09] px-5 py-4 shadow-sm shadow-stone-200/40"
      >
        {/* Eine Person, wie mit dem Bleistift skizziert, unten rechts vom Rand
            angeschnitten — ein Wasserzeichen und kein Bild: Wer gemeint ist,
            zeigt die Karte darüber. Blass genug, dass es hinter dem Text
            verschwindet. */}
        <SketchedPerson className="pointer-events-none absolute -right-3 -bottom-5 size-24 text-terracotta-500/[0.11]" />
        <p className="relative font-serif text-[21px] leading-[1.7] text-pretty text-stone-500">
          Ich bin{' '}
          <button
            type="button"
            onClick={() => setEditingName(true)}
            aria-label={`Name ändern: ${person.name}`}
            className={cn(
              GAP,
              GAP_FILLED,
              'focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
            )}
          >
            {person.name}
          </button>{' '}
          und habe am <BirthdayGap person={person} /> Geburtstag.
        </p>
      </SpeechBubble>

      {editingName && (
        <NameSheet person={person} onClose={() => setEditingName(false)} />
      )}
    </>
  );
}

/**
 * Kopf und Schultern, als hätte jemand sie mit dem Bleistift skizziert: Der
 * Kopf schließt sich nicht ganz und läuft ein Stück über den Anfang hinaus,
 * die Schultern bekommen einen zweiten, kürzeren Strich daneben. Keine
 * gerade Linie und kein Kreis — gerade das unterscheidet es vom Symbol.
 */
function SketchedPerson({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* Der Kopf sitzt dicht über den Schultern — mit dem Abstand eines
          Halses, nicht mehr: Höher gesetzt schwebte er. */}
      <g transform="translate(0 7)">
        {/* Kopf: ein krummer Kreis, der über seinen Anfang hinausläuft. */}
        <path
          strokeWidth={1.7}
          d="M42 21.5c5.5-5 17-4 21.2 4.6 4.6 9.4-.4 21.6-11.6 22.6-10.2.9-17-6.4-16.6-15.4.3-6.8 4.4-11.6 10.6-13.4 2.4-.7 4.6-.8 6.4-.4"
        />
        {/* Ein zweiter, dünnerer Strich am Kopf — die Hand setzt nach. */}
        <path strokeWidth={1} d="M37.5 28.5c1.2-4.8 4.6-8.2 9.4-9.6" />
      </g>
      {/* Schultern. */}
      <path
        strokeWidth={1.7}
        d="M19.5 89c.6-16.4 12.4-29.6 30-30.2 17.8-.6 30.4 11.6 31.4 29.4"
      />
      <path strokeWidth={1} d="M24.5 84.5c2.4-11.6 11.4-20.4 24.4-21.6" />
    </svg>
  );
}

/**
 * Die Geburtstags-Lücke mit dem Kalender darunter. Der Text ist nur zu sehen,
 * getippt wird auf das unsichtbare Feld darüber.
 */
function BirthdayGap({ person }: { person: Person }) {
  const update = useUpdatePerson(person.id);
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const birthdate = person.birthdate;

  // Nativ und nicht über Reacts `onChange`: Das hört auf `input`, und das Rad
  // unter iOS meldet damit jeden Tag, über den es dreht.
  const saveRef = useRef<(value: string) => void>(() => {});
  saveRef.current = (value: string) => {
    // Leeren lässt sich ein Geburtstag nicht — der Server kennt keinen Weg
    // zurück, und „Löschen" im Kalender hieße hier „unverändert".
    if (value === '' || value === birthdate) return;
    update.mutate(
      { birthdate: value },
      { onSuccess: () => toast.success('Geburtstag gespeichert.') },
    );
  };
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    const onChange = () => saveRef.current(element.value);
    element.addEventListener('change', onChange);
    return () => element.removeEventListener('change', onChange);
  }, []);

  // Was gerade gespeichert wird, steht schon da — sonst spränge die Lücke
  // erst mit der Antwort um.
  const pending = update.isPending ? update.variables?.birthdate : undefined;
  const shown = pending ?? birthdate;

  return (
    <span className="relative inline-block">
      <span
        aria-hidden
        className={cn(
          GAP,
          shown ? GAP_FILLED : GAP_EMPTY,
          update.isPending && 'opacity-60',
        )}
      >
        {shown ? formatDayFull(shown) : 'welchem Tag?'}
      </span>
      <input
        ref={input}
        type="date"
        defaultValue={birthdate ?? ''}
        key={birthdate ?? ''}
        max={today()}
        min="1900-01-01"
        aria-label={
          birthdate
            ? `Geburtstag ändern: ${formatDayFull(birthdate)}`
            : 'Geburtstag eintragen'
        }
        onClick={(event) => {
          // Am Rechner öffnet ein Klick aufs Feld nicht den Kalender, sondern
          // markiert nur Tag, Monat oder Jahr. Auf dem Telefon ist er ohnehin
          // schon offen; dort wirft `showPicker` höchstens, und das ist egal.
          try {
            event.currentTarget.showPicker();
          } catch {
            // Ältere Browser kennen es nicht — dann eben ohne.
          }
        }}
        className="absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0"
      />
    </span>
  );
}

function NameSheet({
  person,
  onClose,
}: {
  person: Person;
  onClose: () => void;
}) {
  const [name, setName] = useState(person.name);
  const update = useUpdatePerson(person.id);
  const toast = useToast();

  const trimmed = name.trim();
  const dirty = trimmed !== person.name;
  useUnsavedGuard(dirty);

  const save = () => {
    if (!dirty) {
      onClose();
      return;
    }
    update.mutate(
      { name: trimmed },
      {
        onSuccess: () => {
          toast.success('Gespeichert.');
          onClose();
        },
      },
    );
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Dein Name"
      subtitle="So stehst du auf Karten und in Listen"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            className="flex-1"
            disabled={trimmed === ''}
            loading={update.isPending}
            onClick={save}
          >
            Speichern
          </Button>
        </div>
      }
    >
      <Field label="Anzeigename">
        <TextInput
          value={name}
          autoComplete="name"
          enterKeyHint="done"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && trimmed !== '') save();
          }}
        />
      </Field>
    </Sheet>
  );
}
