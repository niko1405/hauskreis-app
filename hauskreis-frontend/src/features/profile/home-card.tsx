'use client';

/**
 * „Wo du wohnst" — die Adresse statt einer Auswahlliste.
 *
 * Man trägt seine eigene Anschrift ein, und die App macht daraus die Wohnung —
 * mit dem eigenen Namen dran. Eine Auswahl aus allen Orten ergäbe keinen Sinn:
 * man kann nicht in der Wohnung von jemand anderem gastgeben.
 *
 * **Eine Karte zum Lesen, zwei Zeilen.** Oben der Briefkasten mit der Adresse
 * (Straße groß, Postleitzahl und Ort darunter) und „Ändern ›", das ein Sheet
 * öffnet — Formularfelder in der Karte waren der Normalfall für einen
 * Bildschirm, den man meistens nur liest. Unten die Plätze im Wohnzimmer als
 * Regler mit − und +: eine Zahl, die man um eins verschiebt, tippt man nicht.
 * Der Regler schreibt gebündelt, kurz nach dem letzten Tipp.
 *
 * Die Rückfrage vor dem Zusammenziehen ist der Kern des Sheets: gleiche
 * Anschrift ist ein starkes Indiz für eine Wohngemeinschaft, aber ein
 * Tippfehler sieht genauso aus. Und ein stiller Zusammenzug halbierte still
 * das Host-Gewicht beider. Davor kommt eine zweite, schlichtere: **„Stimmt die
 * Adresse?"**, mit einem Knopf nach Google Maps. Nach ihr findet die Gruppe
 * hin.
 */
import {
  ChevronRight,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  Sofa,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, PRESSABLE } from '@/components/ui/button';
import { Card, SectionTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { Field, TextInput } from '@/components/ui/field';
import { InfoTip } from '@/components/ui/info-tip';
import { Sheet } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useUnsavedGuard } from '@/components/ui/unsaved';
import {
  useClearHome,
  useLocation,
  useResolveAddress,
  useSetHome,
} from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { residentNames } from '@/lib/location';
import { mapsUrl } from '@/lib/meeting';
import type { Location } from '@/lib/api/types';

/** Ab hier heißt „+" „keine Grenze" — eine Wohnung für über 30 gibt es kaum. */
const MAX_CAPACITY = 30;
/** Wohin „−" aus „keine Grenze" springt: eine übliche Größe, nicht 30. */
const FROM_UNLIMITED = 12;
/** Wie lange der Regler nach dem letzten Tipp wartet, bevor er schreibt. */
const CAPACITY_DEBOUNCE_MS = 700;

export function HomeCard({
  personId,
  locationId,
}: {
  personId: string;
  locationId: string | null;
}) {
  const home = useLocation(locationId ?? undefined);
  const [editing, setEditing] = useState(false);

  if (locationId !== null && home.isLoading) {
    return <Skeleton className="h-40 w-full" />;
  }

  const current = home.data?.data;

  /** Alle außer mir — „Wohngemeinschaft mit dir selbst" wäre albern. */
  const flatmates = (current?.residents ?? []).filter(
    (resident) => resident.id !== personId,
  );

  // „Marienstraße 35, 76137 Karlsruhe" — groß die Straße, darunter der Ort.
  // Ohne Komma bleibt alles in der großen Zeile.
  const [street, ...rest] = (current?.address ?? '').split(',');
  const place = rest.join(',').trim();

  return (
    <section>
      <SectionTitle
        info={
          <>
            Deine Wohnung heißt dann „Bei dir“ und taucht in den
            Host-Vorschlägen auf. Kommen an einem Abend mehr Leute, als ins
            Wohnzimmer passen, wird sie für diesen Abend übersprungen.
            {flatmates.length > 0 &&
              ' Deine Mitbewohner:innen sehen dieselbe Zahl und können sie ändern.'}
          </>
        }
      >
        Wo du wohnst
      </SectionTitle>

      {current ? (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center gap-4 p-4">
            <span
              aria-hidden
              className="flex size-[72px] shrink-0 items-center justify-center rounded-2xl border border-line bg-shell"
            >
              <Mailbox className="size-12" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold tracking-[0.14em] text-terracotta-500 uppercase">
                  Anschrift
                </p>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className={cn(
                    'flex shrink-0 items-center gap-0.5 rounded-md text-xs font-semibold text-stone-400 transition-colors hover:text-terracotta-500',
                    'focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
                    PRESSABLE,
                  )}
                >
                  Ändern
                  <ChevronRight size={13} />
                </button>
              </div>

              <p className="mt-0.5 truncate text-lg leading-tight font-bold text-stone-900">
                {(street ?? '').trim()}
              </p>
              {place && (
                <p className="mt-0.5 truncate text-sm text-stone-400">
                  {place}
                </p>
              )}
              {flatmates.length > 0 && (
                <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-stone-500">
                  <Users size={12} className="shrink-0" />
                  Mit {residentNames({ ...current, residents: flatmates })}
                </p>
              )}
            </div>
          </div>

          {current.address && (
            <CapacityRow location={current} address={current.address} />
          )}
        </Card>
      ) : (
        // Leer ist es **eine** Fläche, die selbst der Knopf ist — wie „Ort
        // oder Gastgeber festlegen" am Termin. Kachel, Titel, Erklärung und
        // ein zweiter Knopf daneben sagten viermal dasselbe.
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(
            'flex w-full items-center gap-3.5 rounded-card border border-dashed border-line-strong px-4 py-3.5 text-left transition-colors hover:border-terracotta-500/50 hover:bg-terracotta-500/[0.03]',
            'focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
            PRESSABLE,
          )}
        >
          <Mailbox className="size-9 shrink-0 opacity-70" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-stone-700">
              Adresse eintragen
            </span>
            <span className="mt-0.5 block text-xs text-stone-400">
              Dann kann die Gruppe bei dir zu Gast sein
            </span>
          </span>
          <Plus size={18} className="shrink-0 text-terracotta-500" />
        </button>
      )}

      {editing && (
        <AddressSheet
          personId={personId}
          current={current}
          onClose={() => setEditing(false)}
        />
      )}
    </section>
  );
}

/**
 * Wie viele ins Wohnzimmer passen — ein Regler, der kurz nach dem letzten
 * Tipp schreibt.
 *
 * Geschrieben wird über dieselbe Adresse mit `joinExisting`: Wer schon dort
 * wohnt, zieht nicht ein zweites Mal ein, und der Server fragt sonst nach,
 * sobald Mitbewohner:innen dastehen. Über `MAX_CAPACITY` hinaus heißt es
 * „keine Grenze" (`null`).
 */
function CapacityRow({
  location,
  address,
}: {
  location: Location;
  /** Die Adresse, unter der geschrieben wird — ohne sie gibt es keinen Regler. */
  address: string;
}) {
  const setHome = useSetHome();
  const [value, setValue] = useState<number | null>(location.capacity);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Was der Server sagt, gilt — außer, es wartet gerade eine eigene Änderung.
  useEffect(() => {
    if (timer.current === null) setValue(location.capacity);
  }, [location.capacity]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const change = (next: number | null) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      if (next === location.capacity) return;
      setHome.mutate({
        address,
        capacity: next,
        joinExisting: true,
      });
    }, CAPACITY_DEBOUNCE_MS);
  };

  const minus = () =>
    change(value === null ? FROM_UNLIMITED : Math.max(1, value - 1));
  const plus = () => {
    if (value !== null) change(value >= MAX_CAPACITY ? null : value + 1);
  };

  return (
    <div className="flex items-center gap-3 border-t border-line px-4 py-3">
      {/* Eine neutrale Kachel: Ohne stand das Symbol verloren da, getönt
          war die Zeile so laut wie der Briefkasten darüber. */}
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-shell text-stone-500"
      >
        <Sofa size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-stone-900">Anzahl Gäste</p>
        <p className="mt-0.5 text-xs text-stone-400">
          {value === null
            ? 'Keine Grenze'
            : `Bis zu ${value} ${value === 1 ? 'Person' : 'Leute'}`}
        </p>
      </div>

      <div
        role="group"
        aria-label="Kappa"
        className="flex shrink-0 items-center rounded-xl border border-line bg-shell p-1"
      >
        <StepButton
          label="Einen Platz weniger"
          disabled={value === 1}
          onClick={minus}
        >
          <Minus size={14} />
        </StepButton>
        <span
          aria-live="polite"
          className="w-8 text-center text-sm font-bold text-stone-900 tabular-nums"
        >
          {value ?? '∞'}
        </span>
        <StepButton
          label="Einen Platz mehr"
          disabled={value === null}
          onClick={plus}
        >
          <Plus size={14} />
        </StepButton>
      </div>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex size-8 items-center justify-center rounded-lg text-stone-700 transition-colors hover:bg-card disabled:opacity-30 disabled:hover:bg-transparent',
        'focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
        PRESSABLE,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Die Adresse ändern — mit den beiden Rückfragen und dem Weg hinaus („Ich
 * bringe keine Wohnung mit") abgesetzt am Ende.
 */
function AddressSheet({
  personId,
  current,
  onClose,
}: {
  personId: string;
  current: Location | undefined;
  onClose: () => void;
}) {
  const resolve = useResolveAddress();
  const setHome = useSetHome();
  const clearHome = useClearHome();
  const toast = useToast();
  const confirm = useConfirm();

  const [address, setAddress] = useState(current?.address ?? '');
  /** Die Wohnung, in der schon jemand wohnt — Auslöser für die Rückfrage. */
  const [sharedWith, setSharedWith] = useState<Location | null>(null);

  const trimmed = address.trim();
  const dirty = trimmed !== (current?.address ?? '');
  useUnsavedGuard(dirty);

  const submit = (joinExisting: boolean) => {
    setHome.mutate(
      {
        address: trimmed,
        // Die Plätze ziehen mit um — sie stehen am Regler, nicht hier.
        capacity: current?.capacity ?? null,
        joinExisting,
      },
      {
        onSuccess: (location) => {
          setSharedWith(null);
          toast.success(
            `Gespeichert — deine Wohnung heißt jetzt ${location.name}.`,
          );
          onClose();
        },
      },
    );
  };

  const save = async () => {
    // **Erst fragen, ob die Adresse stimmt** — mit dem Weg, es nachzusehen.
    // Nach ihr findet die Gruppe hin, und ein Zahlendreher fällt erst auf,
    // wenn alle vor der falschen Tür stehen.
    const ok = await confirm({
      title: 'Stimmt die Adresse?',
      // Inline-Elemente: `confirm.tsx` setzt den Text in ein `<p>`.
      body: (
        <>
          <strong className="block text-stone-800">{trimmed}</strong>
          <span className="mt-1 block">
            Schau kurz nach, ob die Stecknadel richtig sitzt — so findet die
            Gruppe hin.
          </span>
          <a
            href={mapsUrl({
              name: trimmed,
              address: trimmed,
              latitude: null,
              longitude: null,
            })}
            target="_blank"
            rel="noreferrer"
            className={cn(
              'mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-canvas py-2.5 text-sm font-semibold text-stone-700 transition-colors',
              'hover:border-line-strong focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
              PRESSABLE,
            )}
          >
            <MapPin size={15} className="text-terracotta-500" />
            In Maps prüfen
            <ExternalLink size={13} className="text-stone-400" />
          </a>
        </>
      ),
      cancelLabel: 'Ändern',
      confirmLabel: 'Passt, speichern',
    });
    if (!ok) return;

    // Dann nachsehen, wer dort wohnt: die Frage „wohnt ihr zusammen?" lässt
    // sich nur mit Namen stellen, und die stehen nur in dieser Antwort.
    resolve.mutate(trimmed, {
      onSuccess: (result) => {
        const others = (result.location?.residents ?? []).filter(
          (resident) => resident.id !== personId,
        );

        if (result.location && others.length > 0) {
          setSharedWith(result.location);
          return;
        }

        submit(false);
      },
    });
  };

  const removeHome = async () => {
    const ok = await confirm({
      title: 'Wohnung entfernen?',
      body: 'Ohne Adresse tauchst du nicht mehr in den Host-Vorschlägen auf. Eintragen kannst du sie jederzeit wieder.',
      confirmLabel: 'Entfernen',
      tone: 'danger',
    });
    if (!ok) return;

    clearHome.mutate(undefined, {
      onSuccess: () => {
        toast.success('Du hostest jetzt nicht mehr.');
        onClose();
      },
    });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={current ? 'Adresse ändern' : 'Adresse eintragen'}
      subtitle="Danach findet die Gruppe zu dir"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            className="flex-1"
            disabled={!dirty || trimmed === '' || sharedWith !== null}
            loading={resolve.isPending || (setHome.isPending && !sharedWith)}
            onClick={() => void save()}
          >
            Speichern
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field
          label="Adresse"
          hint="Straße und Hausnummer, Postleitzahl und Ort"
        >
          <TextInput
            value={address}
            autoComplete="street-address"
            onChange={(event) => {
              setAddress(event.target.value);
              setSharedWith(null);
            }}
            placeholder="Marienstraße 35, 76137 Karlsruhe"
          />
        </Field>

        {sharedWith && (
          <div className="rounded-xl border border-terracotta-200 bg-terracotta-50/60 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-terracotta-700">
              Dort wohnt schon jemand
              <InfoTip label="Zusammenwohnen">
                Dann teilt ihr euch eine Wohnung — und damit auch, wie oft ihr
                als Gastgeber:innen dran seid.
              </InfoTip>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Unter dieser Anschrift wohnt{' '}
              <strong>{residentNames(sharedWith)}</strong>. Wohnt ihr zusammen?
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="flex-1"
                onClick={() => setSharedWith(null)}
              >
                Nein, Tippfehler
              </Button>
              <Button
                size="sm"
                className="flex-1"
                loading={setHome.isPending}
                onClick={() => submit(true)}
              >
                Ja, wir wohnen zusammen
              </Button>
            </div>
          </div>
        )}

        {/* Abgesetzt und leise: Das ist der Weg hinaus, nicht die Sache, für
            die man hier ist. */}
        {current && (
          <div className="border-t border-line pt-3">
            <button
              type="button"
              onClick={() => void removeHome()}
              disabled={clearHome.isPending}
              className="text-xs font-semibold text-alert underline-offset-2 hover:underline disabled:opacity-50"
            >
              Ich bringe keine Wohnung mit
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/**
 * Ein Briefkasten am Pfosten, die Fahne oben — gezeichnet statt als Symbol,
 * weil ihn keine Symbolsammlung so hat, wie er hier stehen soll. Kasten und
 * Fahne in Terracotta, der Pfosten neutral.
 */
function Mailbox({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* Pfosten */}
      <rect
        x="29"
        y="38"
        width="6"
        height="20"
        rx="1.5"
        className="fill-stone-400"
      />
      {/* Kasten: vorne die runde Klappe, dahinter der Körper */}
      <path
        d="M22 14h20a10 10 0 0 1 10 10v14H12V24a10 10 0 0 1 10-10Z"
        strokeWidth="2.5"
        className="fill-terracotta-500/10 stroke-terracotta-500"
      />
      <path
        d="M22 14a10 10 0 0 1 10 10v14"
        strokeWidth="2"
        className="stroke-terracotta-500/70"
      />
      {/* Fahne */}
      <path d="M45 33V12" strokeWidth="2.5" className="stroke-stone-400" />
      <path d="M45 12h8v6h-8" className="fill-terracotta-500" />
    </svg>
  );
}
