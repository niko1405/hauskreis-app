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
 * **Gesucht wird in einem eigenen Modus, wie im Archiv**: In Ruhe steht neben
 * dem Titel eine Lupe. Ein Tipp holt das Feld nach oben und öffnet die
 * Tastatur im selben Tipp, Kopf und Einführung klappen ein, die Kategorien
 * bleiben stehen und kleben mit dem Feld oben; „Abbrechen" leert den Begriff.
 * Ohne Suche kleben die Kategorien beim Scrollen allein oben.
 *
 * `<details>` statt eigener Auf-und-Zu-Zustand: Tastatur, Vorlesesoftware und
 * die Suchfunktion des Browsers kommen damit umsonst. Bei aktiver Suche stehen
 * die Treffer offen — wer sucht, will lesen, nicht nochmal klicken.
 */
import {
  ChevronDown,
  ChevronRight,
  Search,
  SearchX,
  Shield,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/app-shell';
import { IconButton, PRESSABLE } from '@/components/ui/button';
import { TextInput } from '@/components/ui/field';
import { Walkthrough } from '@/features/onboarding/walkthrough/walkthrough';
import { EmptyState } from '@/components/ui/states';
import { useMe } from '@/lib/api/hooks';
import { IDENTITY_PROVIDERS } from '@/lib/auth/oidc-config';
import { cn } from '@/lib/cn';
import { FADE, SPRING_GENTLE } from '@/lib/motion';
import { useBlurOnTouchMove } from '@/lib/use-blur-on-touch-move';
import { usePinned } from '@/lib/use-pinned';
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
import { InstallVideo } from './install-video';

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
  const term = useDeferredValue(search).trim();

  // Der Suchmodus. Er endet nur über „Abbrechen" und nicht beim Verlassen
  // des Felds — schon das Scrollen durch die Treffer schließt die Tastatur,
  // und dann spränge der Kopf mitten in der Liste zurück.
  const [searching, setSearching] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  // Die Kategorien kleben beim Scrollen oben; erst dann tragen sie Fläche.
  const bar = useRef<HTMLDivElement>(null);
  const pinned = usePinned(bar);

  // Scrollen durch die Treffer schließt die Tastatur — warum, steht beim Hook.
  useBlurOnTouchMove(searching);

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
    const needle = normalize(term);
    return visible.filter(
      (entry) =>
        (category === 'all' || entry.category === category) &&
        (needle === '' || haystack(entry).includes(needle)),
    );
  }, [visible, category, term]);

  const hasTerm = term !== '';

  // Mit Begriff eine durchgehende Liste: Treffer über Kategorien hinweg in
  // Grüppchen zu zerlegen versteckt das Ergebnis, statt es zu zeigen.
  const groups = hasTerm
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

  /**
   * In den Suchmodus — **mit der Tastatur im selben Tipp**, wie im Archiv.
   *
   * iOS öffnet sie nur, wenn der Fokus noch in der Geste gesetzt wird. Also
   * synchron: `flushSync` zeichnet das Feld, und es steht dann schon oben — es
   * ist das erste Element der Seite, und gescrollt wird vorher nach ganz oben.
   */
  const enterSearch = () => {
    flushSync(() => setSearching(true));
    window.scrollTo({ top: 0 });
    field.current?.focus({ preventScroll: true });
  };

  // Abbrechen heißt auch: Der Begriff ist weg.
  const leaveSearch = () => {
    setSearch('');
    setSearching(false);
    field.current?.blur();
    window.scrollTo({ top: 0 });
  };

  const onSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') leaveSearch();
    if (event.key === 'Enter') event.currentTarget.blur();
  };

  return (
    <div>
      {/* Feld, Kopf und Kategorien sind ein Block — wie im Archiv. Im
          Suchmodus klebt er oben, das Feld steht **vor** dem Kopf. Ohne
          Suchmodus ist er `contents`, und die Kategorien kleben allein, an der
          ganzen Seite. */}
      <div
        className={cn(searching ? 'sticky top-0 z-30 bg-canvas' : 'contents')}
      >
        <AnimatePresence initial={false}>
          {searching && (
            <motion.div
              key="search"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={FADE}
              className="flex items-center px-5 pt-safe-4 pb-3"
            >
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-300"
                />
                <TextInput
                  ref={field}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={onSearchKey}
                  enterKeyHint="search"
                  autoComplete="off"
                  placeholder="Wonach suchst du?"
                  className="pl-9"
                  aria-label="Hilfe durchsuchen"
                />
              </div>
              <button
                type="button"
                onClick={leaveSearch}
                className={cn(
                  'pl-3 text-sm font-semibold whitespace-nowrap text-terracotta-600',
                  PRESSABLE,
                )}
              >
                Abbrechen
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Höhe statt Verschiebung, wie im Archiv: Ein `transform` am
            Seiteninhalt würde zum Bezugsrahmen der `fixed`-Sheets darin. */}
        <motion.div
          initial={false}
          animate={
            searching
              ? { height: 0, opacity: 0 }
              : { height: 'auto', opacity: 1 }
          }
          transition={SPRING_GENTLE}
          inert={searching}
          aria-hidden={searching}
          className="overflow-hidden"
        >
          <PageHeader
            title="Hilfe"
            subtitle="Wie die App funktioniert"
            back="/profil"
            action={
              <IconButton
                label="Hilfe durchsuchen"
                onClick={enterSearch}
                className="border border-line bg-card"
              >
                <Search size={18} />
              </IconButton>
            }
          />

          {/* Dieselbe Einführung wie beim Ankommen, nur ohne Merker:
              Ansehen ändert hier nichts. */}
          <div className="px-5 pb-4">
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
          </div>
        </motion.div>

        {/* Die Kategorien. **Beim Runterscrollen kleben sie oben**, mit
            demselben Kniff wie die Kapsel im Archiv: Den sicheren Rand tragen
            sie immer (`pt-safe-4`), `-mt-safe-4` hebt ihn im Fluss auf. In
            Ruhe ist der Rand durchsichtig und lässt Tipps durch. */}
        <div
          ref={bar}
          className={cn(
            'px-5',
            searching
              ? 'pb-3'
              : cn(
                  'pointer-events-none sticky top-0 z-30 -mt-safe-4 pt-safe-4 pb-3 transition-[background-color,box-shadow] duration-200',
                  pinned
                    ? 'bg-canvas shadow-[0_1px_0_var(--color-line)]'
                    : 'bg-transparent',
                ),
          )}
        >
          <div className="no-scrollbar pointer-events-auto -mx-5 flex gap-2 overflow-x-auto px-5">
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
        </div>
      </div>

      {replay && (
        <Walkthrough
          isAdmin={isAdmin}
          onDone={(exit) => {
            setReplay(false);
            if (exit) router.push(exit);
          }}
        />
      )}

      <div className="px-5 pt-1">
        {results.length === 0 ? (
          <EmptyState
            icon={<SearchX size={22} />}
            title="Nichts gefunden"
            hint={`Zu „${term}" steht hier nichts. Versuch es mit einem anderen Wort — oder schreib Niko, dann kommt die Antwort dazu.`}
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
                      key={`${entry.id}-${hasTerm}-${guide}`}
                      entry={entry}
                      open={hasTerm || (guide && entry.id === FIRST_STEPS_ID)}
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
      <div className="space-y-4 px-5 pb-5">
        <FaqAnswer
          text={entry.answer}
          className="text-sm leading-relaxed text-stone-500"
        />
        {/* Das Video zum Telefon, das gerade in der Hand ist. */}
        {entry.attachment === 'install-video' && <InstallVideo />}
      </div>
    </details>
  );
}
