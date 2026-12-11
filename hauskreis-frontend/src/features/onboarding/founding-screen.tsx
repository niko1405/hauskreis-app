'use client';

/**
 * Einen Hauskreis gründen — `/gruenden`, in drei Schritten.
 *
 * **Warum eine eigene Seite und kein Feld auf dem Einstieg.** Nach dem Gründen
 * stand man vor einer App ohne Termine und ohne Menschen, und ein Sheet auf
 * „Heute" schickte einen von dort in die Verwaltung und zur Anleitung. Die
 * beiden Dinge, die ein frischer Hauskreis braucht — die anderen, und eine
 * Erklärung für sie —, gehören in den Moment des Gründens und nicht danach.
 *
 * 1. **Gründen** — Name und Beschreibung, dieselben Felder wie später auf dem
 *    Gruppen-Bildschirm.
 * 2. **Einladen** — ein Link zum Teilen, darunter leise die Mail. Der
 *    Hauskreis steht da schon, und das sagt der Schritt ganz oben: Wer hier
 *    abbricht, hat trotzdem einen.
 * 3. **Anleitung** — das Blatt zum Weiterschicken, gleich zum Speichern.
 *
 * Beide späteren Schritte lassen sich überspringen, und beide sagen, wo es sie
 * später gibt: in der Verwaltung. Erst danach geht es in die App — und dort
 * zuerst durch die Einführung (`walkthrough.tsx`), die Admins mehr erzählt.
 *
 * **Neben `app/(app)/` und nicht darin**, wie `/beitreten`: Dort sitzt
 * `AuthGate`, und der zeigt ohne Hauskreis den Einstieg und mit Hauskreis die
 * Einführung — beides an der Stelle, an der hier die Schritte stehen.
 *
 * **Der Schritt steht in der Adresse** (`?schritt=einladen`), geschrieben mit
 * `replaceState` wie die Register im Archiv: Wer nach dem Gründen neu lädt,
 * landet wieder beim Einladen und nicht vor einem Formular, das „du bist schon
 * in einem Hauskreis" antwortet. „Zurück" führt aus dem Ablauf hinaus, nicht
 * durch seine Schritte — der erste ist nach dem Gründen nicht mehr zu haben.
 */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  HousePlus,
  Link2,
  Mail,
  Send,
  Share2,
  Shield,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from 'react-oidc-context';
import { FullScreen } from '@/components/layout/full-screen';
import { Button, IconButton, PRESSABLE } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { ErrorState, Skeleton } from '@/components/ui/states';
import { useInviteLinkSharing } from '@/features/admin/invite-link-panel';
import { useEmailInvite } from '@/features/admin/use-email-invite';
import { GroupIdentity } from '@/features/group/group-identity';
import { GuideArticle, PrintGuideButton } from '@/features/help/guide-screen';
import {
  useCreateHauskreis,
  useInviteLink,
  useMe,
  useReplaceInviteLink,
} from '@/lib/api/hooks';
import type { InviteLink } from '@/lib/api/types';
import { useSessionRestore } from '@/lib/auth/use-session-restore';
import { cn } from '@/lib/cn';
import { formatTimestamp } from '@/lib/date';
import { useHauskreis } from '@/lib/hauskreis/hauskreis-context';
import { SPRING_POP } from '@/lib/motion';

const STEPS = [
  { key: 'gruenden', label: 'Gründen' },
  { key: 'einladen', label: 'Einladen' },
  { key: 'anleitung', label: 'Anleitung' },
] as const;

type Step = (typeof STEPS)[number]['key'];

function stepOf(value: string | null): Step {
  return STEPS.find((step) => step.key === value)?.key ?? 'gruenden';
}

function addressOf(step: Step): string {
  return step === 'gruenden' ? '/gruenden' : `/gruenden?schritt=${step}`;
}

export function FoundingScreen() {
  const auth = useAuth();
  const restore = useSessionRestore();
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const { hauskreis } = useHauskreis();

  const [step, setStep] = useState<Step>(() => stepOf(params.get('schritt')));

  /**
   * In dieser Sitzung gegründet. Zwischen der Antwort des Servers und dem
   * frischen `/me` liegt ein Augenblick, in dem man scheinbar noch keinen
   * Hauskreis hat — ohne diesen Merker schickte die Prüfung unten einen genau
   * dann zurück auf den Einstieg.
   */
  const [created, setCreated] = useState(false);

  const go = (next: Step) => {
    setStep(next);
    window.history.replaceState(null, '', addressOf(next));
    window.scrollTo({ top: 0 });
  };

  const starting =
    auth.isLoading || Boolean(auth.activeNavigator) || restore !== 'settled';

  /**
   * Wohin, wenn man hier nichts zu suchen hat: zurück auf `/`, wo `AuthGate`
   * entscheidet — Anmeldung, Bestätigung, Einstieg oder App.
   *
   * - **nicht angemeldet**, oder eine Tür steht noch zu (Adresse, Zustimmung);
   * - **Gründen**, obwohl man schon in einem Hauskreis ist — der Server sagte
   *   dazu ohnehin `409`;
   * - **Einladen oder Anleitung** ohne Hauskreis oder ohne Admin-Recht.
   */
  const away = (() => {
    if (starting || me.isLoading) return false;
    if (!auth.isAuthenticated) return true;
    if (me.error && !me.notInvited) return true;
    if (step === 'gruenden') return Boolean(me.me) && !created;
    if (!me.me) return !created;
    return !me.isAdmin;
  })();

  useEffect(() => {
    if (away) router.replace('/');
  }, [away, router]);

  const ready =
    !starting &&
    !me.isLoading &&
    !away &&
    (step === 'gruenden' || (me.me !== undefined && hauskreis !== undefined));

  if (!ready) {
    return (
      <FullScreen>
        <p className="text-center text-sm text-stone-400">Einen Moment …</p>
      </FullScreen>
    );
  }

  const index = STEPS.findIndex((item) => item.key === step);

  return (
    <FullScreen className="max-w-md">
      <div className="mb-8 flex items-center gap-3 print:hidden">
        {/* Zurück gibt es vor dem Gründen und von der Anleitung zum Einladen
            — nicht vom Einladen zum Gründen: Der Hauskreis steht ja schon. */}
        <div className="w-9 shrink-0">
          {step === 'gruenden' && (
            <IconButton label="Zurück" onClick={() => router.replace('/')}>
              <ArrowLeft size={18} />
            </IconButton>
          )}
          {step === 'anleitung' && (
            <IconButton label="Zurück" onClick={() => go('einladen')}>
              <ArrowLeft size={18} />
            </IconButton>
          )}
        </div>
        <StepIndicator current={index} />
        <div className="w-9 shrink-0" />
      </div>

      <div key={step} className="animate-panel-in">
        {step === 'gruenden' && (
          <NameStep
            onCreated={() => {
              setCreated(true);
              go('einladen');
            }}
          />
        )}
        {step === 'einladen' && <InviteStep onNext={() => go('anleitung')} />}
        {step === 'anleitung' && (
          <GuideStep onDone={() => router.replace('/')} />
        )}
      </div>
    </FullScreen>
  );
}

/**
 * Wo man im Ablauf steht — drei Punkte mit Namen, verbunden durch eine Linie,
 * die sich füllt. Erledigtes trägt einen Haken.
 */
function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex flex-1 items-start justify-center">
      {STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;

        return (
          <li
            key={step.key}
            className="flex flex-1 flex-col items-center gap-1.5"
            aria-current={active ? 'step' : undefined}
          >
            <div className="relative flex w-full items-center justify-center">
              {/* Die Linie zum Vorgänger: links von jedem Punkt außer dem
                  ersten, gefüllt, sobald dieser Punkt erreicht ist. */}
              {index > 0 && (
                <span
                  aria-hidden
                  className="absolute top-1/2 right-1/2 left-[-50%] h-0.5 -translate-y-1/2 overflow-hidden rounded-full bg-line-strong"
                >
                  <motion.span
                    className="block h-full w-full origin-left bg-terracotta-500"
                    initial={false}
                    animate={{ scaleX: index <= current ? 1 : 0 }}
                    transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
                  />
                </span>
              )}
              <span
                className={cn(
                  'relative z-10 flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-300',
                  done && 'border-terracotta-500 bg-terracotta-500 text-white',
                  active &&
                    'border-terracotta-500 bg-card text-terracotta-600 shadow-[0_0_0_4px_var(--color-terracotta-50)]',
                  !done &&
                    !active &&
                    'border-line-strong bg-card text-stone-400',
                )}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {done ? (
                    <motion.span
                      key="done"
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING_POP}
                    >
                      <Check size={14} strokeWidth={3} />
                    </motion.span>
                  ) : (
                    <motion.span key="number">{index + 1}</motion.span>
                  )}
                </AnimatePresence>
              </span>
            </div>
            <span
              className={cn(
                'text-[11px] font-semibold',
                active ? 'text-stone-800' : 'text-stone-400',
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Der Kopf eines Schritts: Symbol, Titel, ein Satz. */
function StepHeader({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <header className="mb-6 text-center">
      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-terracotta-50 text-terracotta-500">
        {icon}
      </div>
      <h1 className="font-serif text-3xl leading-tight font-bold text-stone-900">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-stone-500">{children}</p>
    </header>
  );
}

// ── 1. Gründen ──────────────────────────────────────────────────────────────

function NameStep({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const create = useCreateHauskreis();

  const trimmed = name.trim();

  const submit = () => {
    if (trimmed === '') return;

    create.mutate(
      {
        name: trimmed,
        ...(description.trim() !== '' && { description: description.trim() }),
      },
      { onSuccess: onCreated },
    );
  };

  return (
    <>
      <StepHeader icon={<HousePlus size={26} />} title="Euer Hauskreis">
        Wie heißt ihr, und wer seid ihr? Beides steht später auf dem
        Gruppen-Bildschirm und lässt sich jederzeit ändern.
      </StepHeader>

      <Card className="space-y-4">
        <Field label="Name">
          <TextInput
            value={name}
            maxLength={100}
            placeholder="z. B. Hauskreis Süd"
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && submit()}
          />
        </Field>
        <Field
          label="Beschreibung"
          hint="Optional — wer ihr seid, wann und wo ihr euch trefft."
        >
          <TextArea
            value={description}
            maxLength={2000}
            rows={4}
            placeholder="Wir sind eine Gruppe von ..."
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
      </Card>

      <p className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-stone-500">
        <Shield size={14} className="mt-px shrink-0 text-terracotta-500" />
        Du bist danach Admin: Du lädst die anderen ein und stellst ein, wann ihr
        euch trefft.
      </p>

      <Button
        size="lg"
        className="mt-6 w-full"
        disabled={trimmed === ''}
        loading={create.isPending}
        onClick={submit}
      >
        <HousePlus size={16} />
        Hauskreis gründen
      </Button>
    </>
  );
}

// ── 2. Einladen ─────────────────────────────────────────────────────────────

/**
 * Einladen, so knapp wie möglich: **ein** Knopf, der zählt.
 *
 * Hier stand vorher dasselbe Sheet wie in der Verwaltung — „Per Link | Per
 * E-Mail", die Laufzeit in drei Stufen, Erstellen, Teilen, Kopieren,
 * Erneuern, Abschalten und darunter „Weiter". Für jemanden, der gerade
 * gegründet hat, ist das eine Wand aus Knöpfen. Übrig bleibt der übliche Weg:
 * ein Link mit der Vorgabe von sieben Tagen und ein Knopf, der ihn teilt. Die
 * Mail ist der leise zweite Weg darunter, und alles Feinere — Laufzeit,
 * Erneuern, Rollen — steht in der Verwaltung.
 *
 * Unten steht „Überspringen", solange noch niemand eingeladen ist, und
 * „Weiter", sobald es so weit ist: Bis dahin ist der Link die Hauptsache.
 */
function InviteStep({ onNext }: { onNext: () => void }) {
  const state = useInviteLink();
  const [invited, setInvited] = useState<string[]>([]);

  const link = state.data?.link ?? null;
  const linkActive = link !== null && new Date(link.expiresAt) > new Date();
  const started = linkActive || invited.length > 0;

  return (
    <>
      <CreatedHero />

      <section className="mt-8">
        <h2 className="mb-1 text-center font-serif text-2xl font-bold text-stone-900">
          Jetzt die anderen
        </h2>
        <p className="mb-4 text-center text-sm leading-relaxed text-stone-500">
          Am einfachsten mit einem Link in eure WhatsApp-Gruppe — wer ihn
          öffnet, ist dabei.
        </p>

        <Card className="space-y-4">
          {state.isLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : state.error ? (
            <ErrorState
              error={state.error}
              onRetry={() => void state.refetch()}
            />
          ) : linkActive ? (
            <SharedLink link={link} />
          ) : (
            <CreateLink />
          )}

          <div
            aria-hidden
            className="flex items-center gap-3 text-[11px] font-semibold tracking-wider text-stone-400 uppercase"
          >
            <span className="h-px flex-1 bg-line" />
            oder
            <span className="h-px flex-1 bg-line" />
          </div>

          <EmailInvite
            invited={invited}
            onInvited={(email) => setInvited((list) => [...list, email])}
          />
        </Card>
      </section>

      <LaterHint>
        Einladen geht jederzeit auch später — in der Verwaltung unter
        „Mitglieder".
      </LaterHint>

      <Button
        size="lg"
        variant={started ? 'primary' : 'outline'}
        className="mt-6 w-full"
        onClick={onNext}
      >
        {started ? 'Weiter' : 'Überspringen'}
      </Button>
    </>
  );
}

/** Noch kein Link: ein Knopf und ein Satz, was er tut. */
function CreateLink() {
  const replace = useReplaceInviteLink();

  return (
    <div>
      <Button
        size="lg"
        className="w-full shadow-[0_10px_24px_-12px_var(--color-terracotta-500)]"
        loading={replace.isPending}
        onClick={() => replace.mutate(7)}
      >
        <Link2 size={17} />
        Einladungslink erstellen
      </Button>
      <p className="mt-2 text-center text-[11px] leading-relaxed text-stone-400">
        Gilt sieben Tage. Wer ihn öffnet, ist als Mitglied dabei.
      </p>
    </div>
  );
}

/**
 * Der Link steht: die Adresse in einer Zeile und **ein** Knopf, der sie
 * weitergibt. Auf dem Telefon ist das „Teilen" (Kopieren steckt als Symbol
 * in der Zeile), am Rechner gleich „Kopieren".
 */
function SharedLink({ link }: { link: InviteLink }) {
  const { url, canShare, share, copy } = useInviteLinkSharing(link);

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-shell py-1 pr-1 pl-3">
          <Link2
            size={14}
            aria-hidden
            className="shrink-0 text-terracotta-500"
          />
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-stone-700 select-all">
            {url}
          </span>
          {canShare && (
            <IconButton label="Link kopieren" onClick={() => void copy()}>
              <Copy size={15} />
            </IconButton>
          )}
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-stone-400">
          Gilt bis {formatTimestamp(link.expiresAt)}
          {link.joinCount > 0 && ` · ${link.joinCount}× benutzt`}
        </p>
      </div>

      {canShare ? (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void share()}
        >
          <Share2 size={15} />
          Link teilen
        </Button>
      ) : (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void copy()}
        >
          <Copy size={15} />
          Link kopieren
        </Button>
      )}
    </div>
  );
}

/**
 * Per Mail einladen — zugeklappt eine Zeile, aufgeklappt ein Feld mit
 * Senden-Knopf daneben. Eingeladen wird als Mitglied: Wer gerade gegründet
 * hat, wählt hier keine Rollen; Admin-Rechte vergibt er in der Verwaltung.
 * Wer eingeladen ist, steht darunter; das Feld leert sich für die nächste
 * Adresse.
 */
function EmailInvite({
  invited,
  onInvited,
}: {
  invited: string[];
  onInvited: (email: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const invite = useEmailInvite();
  const field = useRef<HTMLInputElement>(null);

  const address = email.trim();

  const submit = () => {
    if (address === '') return;
    invite.send({ email: address, role: 'member' }, (sent) => {
      onInvited(sent);
      setEmail('');
    });
  };

  // Aufklappen und tippen in einem Tipp: iOS öffnet die Tastatur nur, wenn
  // der Fokus noch in der Geste gesetzt wird — also das Feld synchron
  // zeichnen und gleich fokussieren, wie die Suche im Archiv.
  const expand = () => {
    flushSync(() => setOpen(true));
    field.current?.focus();
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={expand}
        className={cn(
          'mx-auto flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold text-stone-600 hover:bg-stone-100',
          PRESSABLE,
        )}
      >
        <Mail size={15} className="text-terracotta-500" />
        Per E-Mail einladen
      </button>
    );
  }

  return (
    <div className="animate-panel-in space-y-3">
      <div className="flex gap-2">
        <TextInput
          ref={field}
          type="email"
          autoComplete="off"
          enterKeyHint="send"
          value={email}
          placeholder="E-Mail-Adresse"
          aria-label="E-Mail-Adresse"
          onChange={(event) => setEmail(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
        />
        <Button
          aria-label="Einladung senden"
          className="shrink-0"
          disabled={address === ''}
          loading={invite.isPending}
          onClick={submit}
        >
          <Send size={15} />
        </Button>
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-stone-400">
        Die Person bekommt eine Mail und kommt als Mitglied dazu.
      </p>

      {invited.length > 0 && (
        <ul className="space-y-1.5 border-t border-line pt-3">
          {invited.map((sent) => (
            <motion.li
              key={sent}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 text-xs text-stone-600"
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-success-bg text-success">
                <Check size={12} strokeWidth={3} />
              </span>
              <span className="truncate">{sent}</span>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * „Er steht." Bevor es ums Einladen geht, sagt der Schritt, was schon passiert
 * ist — wer hier aufhört, hat trotzdem einen Hauskreis, und das soll man
 * sehen und nicht erst glauben.
 *
 * Darunter steht die Gruppe so, wie sie auf ihrem eigenen Bildschirm steht
 * (`GroupIdentity`) — Bild, Name, Beschreibung —, denn so sehen sie die
 * anderen gleich. Das Bild lässt sich hier schon setzen: Man ist ohnehin
 * gerade bei ihr. „Gegründet" springt als Pille herein, statt als großer
 * Haken: Die Hauptsache dieses Kopfs ist die Gruppe, nicht der Vorgang.
 */
function CreatedHero() {
  const { hauskreis } = useHauskreis();

  return (
    <div className="text-center">
      <motion.p
        className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-[11px] font-bold tracking-widest text-success uppercase ring-1 ring-success/30"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', damping: 14, stiffness: 260 }}
      >
        <Check size={13} strokeWidth={3} />
        Gegründet
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
      >
        {hauskreis ? (
          <GroupIdentity
            hauskreis={hauskreis}
            empty={
              <p className="-mt-2 text-sm text-stone-500">
                Du bist Admin — und bisher allein.
              </p>
            }
          />
        ) : (
          // Der Augenblick, bevor die Liste der Hauskreise nachgeladen ist:
          // eine Fläche in der Größe des Bilds, damit darunter nichts springt.
          <div className="mx-auto size-32 animate-pulse rounded-full bg-stone-100" />
        )}
      </motion.div>
    </div>
  );
}

// ── 3. Anleitung ────────────────────────────────────────────────────────────

/**
 * Das Blatt zum Weiterschicken, gleich hier — samt Druckknopf.
 *
 * Es steht selbst da und nicht hinter einem Link auf `/anleitung`: Die Seite
 * liegt hinter `AuthGate`, und der zeigte einem frischen Hauskreis zuerst die
 * Einführung. Gedruckt wird nur das Blatt; alles drumherum trägt
 * `print:hidden`, und die Vorschau klappt auf Papier ganz auf.
 */
function GuideStep({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="print:hidden">
        <StepHeader
          icon={<FileText size={26} />}
          title="Eine Anleitung für alle"
        >
          Wie man sich anmeldet, die App auf den Startbildschirm legt und sein
          Profil einrichtet — auf einem Blatt. Speicher es als PDF und schick es
          in eure Gruppe, zusammen mit dem Link.
        </StepHeader>
      </div>

      <div
        className={cn(
          'relative overflow-hidden rounded-card border border-line bg-card p-5 shadow-sm shadow-stone-200/40',
          'print:max-h-none print:overflow-visible print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none',
          !open && 'max-h-80',
        )}
      >
        <GuideArticle />
        {!open && (
          <div className="absolute inset-x-0 bottom-0 flex h-28 items-end justify-center bg-gradient-to-t from-card via-card/90 to-transparent pb-4 print:hidden">
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              Ganz lesen
            </Button>
          </div>
        )}
      </div>

      <div className="print:hidden">
        <PrintGuideButton className="mt-4 w-full" />

        <LaterHint>
          Die Anleitung findest du jederzeit wieder in der Verwaltung unter „Für
          deine Gruppe".
        </LaterHint>

        <Button size="lg" className="mt-6 w-full" onClick={onDone}>
          Zur App
        </Button>
      </div>
    </>
  );
}

/** „Geht auch später" — leise, damit niemand meint, er müsse jetzt. */
function LaterHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-4 px-2 text-center text-xs leading-relaxed text-stone-400">
      {children}
    </p>
  );
}
