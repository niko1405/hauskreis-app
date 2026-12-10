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
 * 2. **Einladen** — per Link oder per Mail. Der Hauskreis steht da schon, und
 *    das sagt der Schritt ganz oben: Wer hier abbricht, hat trotzdem einen.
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
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  FileText,
  HousePlus,
  Link2,
  Mail,
  Send,
  Shield,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from 'react-oidc-context';
import { FullScreen } from '@/components/layout/full-screen';
import { GroupAvatar } from '@/components/layout/group-avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { InfoTip } from '@/components/ui/info-tip';
import { Segmented } from '@/components/ui/segmented';
import { InviteLinkPanel } from '@/features/admin/invite-link-panel';
import { useEmailInvite } from '@/features/admin/use-email-invite';
import { GuideArticle, PrintGuideButton } from '@/features/help/guide-screen';
import { useCreateHauskreis, useMe } from '@/lib/api/hooks';
import { useSessionRestore } from '@/lib/auth/use-session-restore';
import { cn } from '@/lib/cn';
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

function InviteStep({ onNext }: { onNext: () => void }) {
  const [mode, setMode] = useState<'link' | 'email'>('link');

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

        <Card className="space-y-5">
          {/* Dieselbe Wahl wie im Einladen-Sheet der Verwaltung: der Link
              zuerst, er ist der übliche Weg. */}
          <Segmented
            equal
            size="lg"
            look="raised"
            shape="soft"
            surface="inset"
            labels="always"
            label="Wie einladen"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'link', label: 'Per Link', icon: <Link2 size={16} /> },
              { value: 'email', label: 'Per E-Mail', icon: <Mail size={16} /> },
            ]}
          />
          <div key={mode} className="animate-panel-in">
            {mode === 'link' ? <InviteLinkPanel /> : <EmailInvite />}
          </div>
        </Card>
      </section>

      <LaterHint>
        Einladen geht jederzeit auch später — in der Verwaltung unter
        „Mitglieder".
      </LaterHint>

      <Button size="lg" className="mt-6 w-full" onClick={onNext}>
        Weiter
      </Button>
    </>
  );
}

/**
 * „Er steht." Bevor es ums Einladen geht, sagt der Schritt, was schon passiert
 * ist — wer hier aufhört, hat trotzdem einen Hauskreis, und das soll man
 * sehen und nicht erst glauben.
 *
 * Der Haken springt herein, ein Ring läuft von ihm weg; darunter die Gruppe,
 * wie sie ab jetzt heißt — mit Bild, Name und Beschreibung, so wie sie die
 * anderen gleich sehen.
 */
function CreatedHero() {
  const { hauskreis } = useHauskreis();

  return (
    <div className="text-center">
      <div className="relative mx-auto mb-4 size-16">
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full bg-success/25"
          initial={{ scale: 0.6, opacity: 0.8 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 1.1, ease: 'easeOut', delay: 0.15 }}
        />
        <motion.span
          className="relative flex size-16 items-center justify-center rounded-full bg-success text-white shadow-[0_10px_24px_-10px_var(--color-success)]"
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 14, stiffness: 260 }}
        >
          <Check size={30} strokeWidth={3} />
        </motion.span>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
      >
        <p className="text-xs font-bold tracking-widest text-success uppercase">
          Gegründet
        </p>
        <Card className="mt-3 flex items-center gap-3 p-4 text-left">
          <GroupAvatar size="lg" />
          <div className="min-w-0">
            <p className="truncate font-serif text-xl font-bold text-stone-900">
              {hauskreis?.name}
            </p>
            <p className="line-clamp-2 text-xs leading-relaxed text-stone-500">
              {hauskreis?.description ?? 'Du bist Admin — und bisher allein.'}
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}

/**
 * Per Mail einladen — knapper als in der Verwaltung: Wer gerade gegründet
 * hat, hat noch niemanden, der „schon einmal dabei" gewesen sein könnte.
 * Wer eingeladen ist, steht darunter; das Feld leert sich für die nächste
 * Adresse.
 */
function EmailInvite() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const [invited, setInvited] = useState<string[]>([]);
  const invite = useEmailInvite();

  const address = email.trim();

  const submit = () => {
    if (address === '') return;
    invite.send({ email: address, role }, (sent) => {
      setInvited((list) => [...list, sent]);
      setEmail('');
    });
  };

  return (
    <div className="space-y-4">
      <Field
        label="E-Mail"
        info="Mehr braucht es nicht: Name und Nutzername wählt die Person beim Aktivieren ihres Kontos selbst."
      >
        <TextInput
          type="email"
          autoComplete="off"
          value={email}
          placeholder="anna@example.org"
          onChange={(event) => setEmail(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
        />
      </Field>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-500">
          Rolle
          <InfoTip label="Rolle">
            Admins dürfen einladen, entfernen, Rechte vergeben und alles in der
            Verwaltung einstellen. Ändern lässt es sich jederzeit.
          </InfoTip>
        </p>
        <Segmented
          fill
          size="sm"
          label="Rolle"
          value={role}
          onChange={setRole}
          options={[
            { value: 'member', label: 'Mitglied' },
            { value: 'admin', label: 'Admin' },
          ]}
        />
      </div>

      <Button
        className="w-full"
        disabled={address === ''}
        loading={invite.isPending}
        onClick={submit}
      >
        <Send size={14} />
        Einladen
      </Button>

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
