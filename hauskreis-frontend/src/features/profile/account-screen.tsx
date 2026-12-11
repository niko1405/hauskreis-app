'use client';

/**
 * Das Konto: Anmeldename und E-Mail hier, Passwort dort.
 *
 * **Ein eigener Bildschirm, keine Karte im Profil**, das aus Einstellungen
 * besteht, die man umlegt. Kontosachen fasst man zweimal im Jahr an; sie gehören dahin, wo auch Datenschutz und Impressum
 * stehen, in die Liste unter „Rechtliches & Über die App".
 *
 * **Der Anmeldename steht hier und nicht unter „Deine Angaben"**: Er ist das
 * Gegenstück zur Adresse — mit beiden meldet man sich an, beide leben bei
 * Keycloak, und beide ändert man aus demselben Anlass. Deshalb stehen sie
 * untereinander, jeder mit seinem eigenen Knopf.
 *
 * Die Adresse ändern wir selbst, weil sie zwei Dinge gleichzeitig ist — die
 * Anmeldung bei Keycloak *und* das Feld, an dem eine Einladung hängt. Beides
 * muss zusammen umziehen, sonst zeigt die Anmeldung auf die eine und die App
 * auf die andere.
 *
 * Das Passwort dagegen bleibt bei Keycloak. Es durch dieses Backend zu
 * schicken hieße, Passwortregeln, Wiederherstellung und Zweitfaktor
 * nachzubauen — für einen Bildschirm, den man zweimal im Jahr öffnet.
 *
 * Der Weg dorthin führt nicht in die Keycloak-Account-Konsole, sondern über
 * `kc_action=UPDATE_PASSWORD`: dieselbe Seite, die man beim
 * Einstieg schon gesehen hat, im Theme der App, und danach wieder hier.
 *
 * Ganz unten steht das Löschen. Es teilt sich das Sheet mit „Hauskreis
 * verlassen", weil es dieselbe Nachfolgefrage stellt — und weil es der
 * Austritt *ist*, nur mit dem Konto obendrauf.
 */
import {
  AtSign,
  Check,
  ChevronRight,
  KeyRound,
  Mail,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useAuth } from 'react-oidc-context';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/app-shell';
import { Avatar } from '@/components/ui/avatar';
import { Card, SectionTitle } from '@/components/ui/card';
import { TextInput } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { useUnsavedGuard } from '@/components/ui/unsaved';
import { errorMessage } from '@/lib/api/errors';
import {
  useChangeEmail,
  useMe,
  usePerson,
  useUpdatePerson,
} from '@/lib/api/hooks';
import { CardSkeleton, ErrorState } from '@/components/ui/states';
import { accountActionArgs } from '@/lib/auth/oidc-config';
import { cn } from '@/lib/cn';
import { FADE } from '@/lib/motion';
import { useHauskreis } from '@/lib/hauskreis/hauskreis-context';
import type { Person } from '@/lib/api/types';
import { LeaveSheet, useDissolvesOnLeave } from './hauskreis-card';

export function AccountScreen() {
  const me = useMe();
  const person = usePerson(me.me?.id);
  const current = person.data?.data;

  if (!current) {
    return (
      <div>
        <PageHeader
          title="Konto"
          subtitle="Anmeldung, E-Mail und Löschen"
          back="/profil"
        />
        <div className="px-5">
          {person.error ? (
            <ErrorState
              error={person.error}
              onRetry={() => void person.refetch()}
            />
          ) : (
            <CardSkeleton />
          )}
        </div>
      </div>
    );
  }

  return <Loaded person={current} />;
}

function Loaded({
  /**
   * Die ganze Person und nicht drei einzelne Angaben: der Bildschirm fragt
   * Adresse, Anmeldename und Id ab, und eine Prop-Liste, die mit
   * jedem Feld wächst, ist der Anfang vom Ende.
   *
   * `email` darf darin `null` sein — das hieße „anonymisiert" und kann hier
   * nicht vorkommen: wer sein Konto gelöscht hat, kommt nicht mehr an diesen
   * Bildschirm. Der Typ trägt die Möglichkeit trotzdem, weil das Feld sie trägt.
   */
  person,
}: {
  person: Person;
}) {
  const dissolves = useDissolvesOnLeave();
  const [value, setValue] = useState(person.email ?? '');
  const [username, setUsername] = useState(person.username ?? '');
  const [deleting, setDeleting] = useState(false);
  const change = useChangeEmail();
  const update = useUpdatePerson(person.id);
  const toast = useToast();
  const auth = useAuth();
  const { hauskreis, hauskreisId } = useHauskreis();

  const email = person.email;
  const trimmed = value.trim();
  const trimmedUsername = username.trim();

  // Beide Felder einzeln benannt statt zweimal in einem `disabled=` gerechnet:
  // Der Wächter fragt „steht hier irgendwo etwas Ungespeichertes", die Knöpfe
  // fragen „gibt es für mich etwas zu tun" — dieselbe Bedingung, zwei Leser.
  // Leer heißt bei beiden „unverändert": wer noch nie angemeldet war, hat
  // keinen Anmeldenamen, und ein leerer String wäre für den Server ungültig.
  const usernameDirty =
    trimmedUsername !== '' && trimmedUsername !== person.username;
  const emailDirty = trimmed !== '' && trimmed !== email;

  useUnsavedGuard(usernameDirty || emailDirty);

  const saveUsername = () =>
    update.mutate(
      { username: trimmedUsername },
      {
        onSuccess: () => toast.success('Anmeldename geändert.'),
        // Der Server sagt genau, was an einem Namen nicht geht („3–30
        // Zeichen: Buchstaben, Ziffern, Punkt, Strich oder Unterstrich") —
        // dieser Satz ist besser als jeder, den wir hier zweitverwerten
        // könnten.
        onError: (error) => toast.error(errorMessage(error)),
      },
    );

  const saveEmail = () =>
    change.mutate(trimmed, {
      onSuccess: (result) => {
        setValue(result.email ?? '');
        toast.success(
          result.verificationEmailSent
            ? 'Geändert — die Bestätigung ist unterwegs.'
            : 'Geändert. (Keine Bestätigungsmail: Es ist ein Fehler aufgetreten.)',
        );
      },
    });

  return (
    <div>
      <PageHeader
        title="Konto"
        subtitle="Anmeldung, E-Mail und Löschen"
        back="/profil"
      />

      <div className="space-y-8 px-5 pb-6">
        {/* Wer man ist, bevor man etwas daran ändert — gebaut wie der Kopf
            des Profils, nur knapper: Bild, Name, und darunter genau die
            beiden Angaben, um die es auf dieser Seite geht. */}
        <Card className="flex items-center gap-4">
          <Avatar person={person} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-serif text-lg font-bold text-stone-900">
              {person.name}
            </p>
            {person.username && (
              <p className="truncate text-xs font-semibold text-terracotta-600">
                @{person.username}
              </p>
            )}
            {email && (
              <p className="truncate text-xs text-stone-400">{email}</p>
            )}
          </div>
        </Card>

        {/* Zuerst der Anmeldename, dann die Adresse: In dieser Reihenfolge
            stehen sie auch auf der Anmeldeseite, und man kann sich mit beidem
            anmelden. **Gespeichert wird je Feld, und der Knopf kommt erst mit
            einer Änderung** — wie bei „Über dich" im Profil. Zwei dauerhaft
            ausgegraute Knöpfe untereinander sahen aus wie ein Formular, das
            nicht geht. */}
        <section>
          <SectionTitle>Anmeldung</SectionTitle>
          <Card className="divide-y divide-line p-0">
            <AccountField
              icon={<AtSign size={17} />}
              label="Anmeldename"
              hint="Damit meldest du dich an — die E-Mail-Adresse geht genauso."
              dirty={usernameDirty}
              saving={update.isPending}
              saveLabel="Anmeldenamen speichern"
              onSave={saveUsername}
            >
              <TextInput
                value={username}
                autoCapitalize="none"
                autoComplete="username"
                placeholder={
                  person.username === null
                    ? 'Wird bei der ersten Anmeldung gesetzt'
                    : undefined
                }
                onChange={(event) => setUsername(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && usernameDirty) saveUsername();
                }}
                aria-label="Anmeldename"
              />
            </AccountField>

            <AccountField
              icon={<Mail size={17} />}
              label="E-Mail"
              hint="An die neue Adresse geht eine Bestätigung — anmelden kannst du dich sofort."
              dirty={emailDirty}
              saving={change.isPending}
              saveLabel="E-Mail speichern"
              onSave={saveEmail}
            >
              <TextInput
                type="email"
                value={value}
                autoComplete="email"
                onChange={(event) => setValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && emailDirty) saveEmail();
                }}
                aria-label="E-Mail"
              />
            </AccountField>
          </Card>
        </section>

        {/* Eine Zeile wie in den übrigen Listen und kein Knopf: Das Passwort
            ändert man auf der Seite von Keycloak, man geht also hinüber —
            dafür steht der Pfeil. */}
        <section>
          <SectionTitle>Sicherheit</SectionTitle>
          <Card className="p-0">
            <button
              type="button"
              onClick={() =>
                void auth.signinRedirect(
                  accountActionArgs('UPDATE_PASSWORD', '/konto'),
                )
              }
              className="group flex w-full items-center gap-3.5 rounded-card px-4 py-3.5 text-left transition-colors hover:bg-canvas/60 focus-visible:bg-canvas/60 focus-visible:outline-none"
            >
              <Tile className="border-line bg-canvas text-stone-500">
                <KeyRound size={17} />
              </Tile>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-stone-900">
                  Passwort ändern
                </span>
                <span className="mt-0.5 block text-xs text-stone-400">
                  Auf der Anmeldeseite, danach geht es hier weiter
                </span>
              </span>
              <ChevronRight
                size={16}
                className="shrink-0 text-stone-400 transition-colors group-hover:text-terracotta-500"
              />
            </button>
          </Card>
        </section>

        {/* Abgesetzt am Ende und in der Farbe der Gefahr, aber als Zeile und
            nicht als roter Knopf: Es ist nichts, wozu die Seite einlädt. Der
            Satz darunter benennt, was verschwindet und was bleibt, damit die
            Entscheidung im Sheet keine Überraschung mehr ist. */}
        {hauskreisId && (
          <section>
            <SectionTitle>Konto löschen</SectionTitle>
            <Card className="border-alert-line p-0">
              <button
                type="button"
                onClick={() => setDeleting(true)}
                className="group flex w-full items-center gap-3.5 rounded-t-card px-4 py-3.5 text-left transition-colors hover:bg-alert-bg/60 focus-visible:bg-alert-bg/60 focus-visible:outline-none"
              >
                <Tile className="border-alert-line bg-alert-bg text-alert">
                  <Trash2 size={17} />
                </Tile>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-alert">
                    Konto löschen
                  </span>
                  <span className="mt-0.5 block text-xs text-stone-400">
                    Mit Rückfrage — es passiert noch nichts
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-alert/70" />
              </button>
              <p className="border-t border-line px-4 py-3 text-[11px] leading-relaxed text-stone-400">
                Entfernt Name, Adresse und Anmeldung. Die vergangenen Abende
                bleiben stehen — dort stehst du danach als „Ehemaliges
                Mitglied".
                {dissolves === true && (
                  <>
                    {' '}
                    <strong className="font-bold text-alert">
                      Du bist die letzte Person hier — der Hauskreis wird damit
                      aufgelöst.
                    </strong>
                  </>
                )}
              </p>
            </Card>
          </section>
        )}

        {deleting && hauskreisId && (
          <LeaveSheet
            hauskreisId={hauskreisId}
            name={hauskreis?.name ?? 'diesen Hauskreis'}
            mode="delete"
            onClose={() => setDeleting(false)}
          />
        )}
      </div>
    </div>
  );
}

/** Die getönte Kachel vor einer Zeile — wie in den Listen des Profils. */
function Tile({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-xl border',
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Ein Feld der Anmeldung: Kachel und Name oben, darunter das Feld über die
 * volle Breite. Der Knopf zum Speichern kommt erst, wenn sich etwas geändert
 * hat — und fährt dann sanft herein, statt die Karte springen zu lassen.
 */
function AccountField({
  icon,
  label,
  hint,
  dirty,
  saving,
  saveLabel,
  onSave,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  dirty: boolean;
  saving: boolean;
  saveLabel: string;
  onSave: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex items-center gap-3.5">
        <Tile className="border-terracotta-500/25 bg-terracotta-500/10 text-terracotta-500">
          {icon}
        </Tile>
        <div className="min-w-0">
          <p className="font-bold text-stone-900">{label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-400">
            {hint}
          </p>
        </div>
      </div>
      {children}
      <AnimatePresence initial={false}>
        {dirty && (
          <motion.div
            key="save"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={FADE}
          >
            <Button className="w-full" loading={saving} onClick={onSave}>
              <Check size={15} />
              {saveLabel}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
