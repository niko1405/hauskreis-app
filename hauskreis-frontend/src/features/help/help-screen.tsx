'use client';

/**
 * „Hilfe" — was die App tut und warum sie es so tut.
 *
 * Das Baukasten-System, die Vorschlagslogik und das Themen-System sind ohne
 * Erklärung nicht zu erraten. Neun Leute sehen nur die
 * Oberfläche, und wer nicht versteht, warum ein Feld grau ist, hält es für
 * kaputt.
 *
 * **Gefiltert wird hier im Gerät**, nicht auf dem Server — anders als im
 * Archiv, das nach oben fragt. Der ganze Text liegt in `faq-content.ts` und ist
 * damit auch ohne Netz da, was für eine Hilfeseite das halbe Argument ist.
 *
 * `<details>` statt eigener Auf-und-Zu-Zustand: Tastatur, Vorlesesoftware und
 * die Suchfunktion des Browsers kommen damit umsonst. Bei aktiver Suche stehen
 * die Treffer offen — wer sucht, will lesen, nicht nochmal klicken.
 */
import {
  ChevronDown,
  ChevronRight,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/app-shell';
import { PRESSABLE } from '@/components/ui/button';
import { TextInput } from '@/components/ui/field';
import { Walkthrough } from '@/features/onboarding/walkthrough/walkthrough';
import { EmptyState } from '@/components/ui/states';
import { useMe } from '@/lib/api/hooks';
import { IDENTITY_PROVIDERS } from '@/lib/auth/oidc-config';
import { cn } from '@/lib/cn';
import {
  FAQ_CATEGORIES,
  FAQ_ENTRIES,
  FIRST_STEPS_ID,
  fitsIdentityProviders,
  type FaqCategory,
  type FaqEntry,
} from './faq-content';
import { useUnreadFirstSteps } from './use-unread-help';
import { useHauskreis } from '@/lib/hauskreis/hauskreis-context';
import { FaqAnswer } from './faq-answer';

/**
 * Vergleichsform: klein und ohne Akzente.
 *
 * Wer „vorschlage" tippt, meint „Vorschläge", und wer auf dem Telefon schreibt,
 * lässt Umlaute gern weg. `NFD` zerlegt „ä" in „a" und ein Zeichen aus dem
 * Bereich der Akzente; das zweite fällt hier weg. Für gut achtzig Einträge ist
 * das billig genug, um es bei jedem Tastendruck zu tun.
 */
function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function haystack(entry: FaqEntry): string {
  return normalize(
    [entry.question, entry.answer, ...(entry.keywords ?? [])].join(' '),
  );
}

export function HelpScreen() {
  const me = useMe();
  const { hauskreis } = useHauskreis();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FaqCategory | 'all'>('all');
  const deferred = useDeferredValue(search).trim();

  // Solange unklar ist, ob jemand Admin ist, gilt „nein". Andersherum blitzte
  // ein Bereich auf, der gleich wieder verschwindet.
  const isAdmin = me.isAdmin;

  // Und dasselbe für einen Baustein, den die Gruppe abgeschaltet hat: Antworten
  // über Gebetsbuddys sind dort keine Hilfe, sondern eine Beschreibung von
  // etwas, das es hier nicht gibt. Die leere Kategorie fällt gleich darunter
  // von selbst weg.
  const prayer = hauskreis?.features.prayerBuddies ?? true;
  const testimony = hauskreis?.features.testimony ?? true;

  const visible = useMemo(
    () =>
      FAQ_ENTRIES.filter(
        (entry) =>
          (isAdmin || !entry.adminOnly) &&
          (prayer || entry.category !== 'prayer') &&
          (testimony || entry.requiresFeature !== 'testimony') &&
          fitsIdentityProviders(entry, IDENTITY_PROVIDERS),
      ),
    [isAdmin, prayer, testimony],
  );

  // Eine Kategorie, von der nichts übrig ist, hat auch keine Pille verdient.
  const categories = useMemo(
    () =>
      FAQ_CATEGORIES.filter((item) =>
        visible.some((entry) => entry.category === item.id),
      ),
    [visible],
  );

  const results = useMemo(() => {
    const needle = normalize(deferred);
    return visible.filter(
      (entry) =>
        (category === 'all' || entry.category === category) &&
        (needle === '' || haystack(entry).includes(needle)),
    );
  }, [visible, category, deferred]);

  const searching = deferred !== '';

  // Bei aktiver Suche eine durchgehende Liste: Treffer über Kategorien hinweg
  // in Grüppchen zu zerlegen versteckt das Ergebnis, statt es zu zeigen.
  const groups = searching
    ? [{ id: 'results' as const, label: null, entries: results }]
    : categories
        .filter((item) => category === 'all' || item.id === category)
        .map((item) => ({
          id: item.id,
          label: item.label,
          entries: results.filter((entry) => entry.category === item.id),
        }))
        .filter((group) => group.entries.length > 0);

  // ── Der Wegweiser vom Punkt am Profil ───────────────────────────────────
  //
  // `guide` bleibt für diesen Besuch stehen, `unread` nicht: `markSeen()`
  // löscht den Merker sofort, und hinge das Aufklappen daran, fiele die Frage
  // im selben Wimpernschlag wieder zu, in dem sie aufging.
  const { unread: firstStepsUnread, markSeen } = useUnreadFirstSteps();
  const [guide, setGuide] = useState(false);
  const [replay, setReplay] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!firstStepsUnread) return;
    setGuide(true);
    markSeen();
  }, [firstStepsUnread, markSeen]);

  useEffect(() => {
    if (!guide) return;
    // Nach dem Render, in dem der Eintrag offen steht — vorher hat er die
    // Höhe einer Zeile und das Springen zielte auf die falsche Stelle.
    document
      .getElementById(`faq-${FIRST_STEPS_ID}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [guide]);

  return (
    <div>
      <PageHeader
        title="Hilfe"
        subtitle="Wie die App funktioniert"
        back="/profil"
      />

      <div className="space-y-4 px-5">
        {/* Dieselbe Einführung wie beim Ankommen, nur ohne Merker: Ansehen
            ändert hier nichts. */}
        <button
          type="button"
          onClick={() => setReplay(true)}
          className={cn(
            'flex w-full items-center gap-3 rounded-card border border-line bg-card p-4 text-left shadow-sm shadow-stone-200/40',
            'hover:border-line-strong focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
            PRESSABLE,
          )}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-terracotta-50 text-terracotta-500">
            <Sparkles size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-stone-800">
              Einführung ansehen
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-400">
              {isAdmin
                ? 'Das Wichtigste in ein paar Bildern — samt Verwaltung'
                : 'Das Wichtigste in ein paar Bildern'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-stone-300" />
        </button>
        {replay && (
          <Walkthrough
            isAdmin={isAdmin}
            onDone={(exit) => {
              setReplay(false);
              if (exit) router.push(exit);
            }}
          />
        )}

        <div className="relative">
          <Search
            size={15}
            className="absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-300"
          />
          <TextInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Wonach suchst du?"
            className="pl-9"
            aria-label="Hilfe durchsuchen"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <Pill
            active={category === 'all'}
            onClick={() => setCategory('all')}
            label="Alle"
          />
          {categories.map((item) => (
            <Pill
              key={item.id}
              active={category === item.id}
              onClick={() => setCategory(item.id)}
              label={item.label}
              icon={item.id === 'admin' ? <Shield size={11} /> : undefined}
            />
          ))}
        </div>

        {results.length === 0 ? (
          <EmptyState
            title="Dazu steht hier nichts"
            hint="Versuch es mit einem anderen Wort — oder schreib Niko, dann kommt die Antwort dazu."
          />
        ) : (
          <div className="space-y-6 pb-4">
            {groups.map((group) => (
              <section key={group.id}>
                {group.label && (
                  <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-stone-400 uppercase">
                    {group.label}
                  </h2>
                )}
                <div className="space-y-2">
                  {group.entries.map((entry) => (
                    <Entry
                      // Der Schlüssel trägt Suchbegriff und Wegweiser mit: Er
                      // baut den Eintrag neu auf, sobald sich einer der beiden
                      // ändert, und damit greift das `open` unten auch beim
                      // zweiten Wort. Ohne das bliebe `open` die
                      // Anfangsstellung eines längst montierten `<details>`.
                      key={`${entry.id}-${searching}-${guide}`}
                      entry={entry}
                      open={searching || (guide && entry.id === FIRST_STEPS_ID)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Pill({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors',
        active
          ? 'border-terracotta-500 bg-terracotta-500 text-white'
          : 'border-line bg-card text-stone-500 hover:border-line-strong',
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function Entry({ entry, open }: { entry: FaqEntry; open: boolean }) {
  return (
    <details
      // Der Anker, den der Wegweiser anspringt. Am `<details>` und nicht am
      // `<summary>`, damit `block: 'center'` den aufgeklappten Text mittig
      // stellt und nicht nur seine Überschrift.
      id={`faq-${entry.id}`}
      open={open}
      className="group rounded-card border border-line bg-card shadow-sm shadow-stone-200/40 open:border-line-strong"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-sm font-bold text-stone-800 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{entry.question}</span>
        <ChevronDown
          size={16}
          className="shrink-0 text-stone-400 transition-transform group-open:rotate-180"
        />
      </summary>
      <FaqAnswer
        text={entry.answer}
        className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-stone-500"
      />
    </details>
  );
}
