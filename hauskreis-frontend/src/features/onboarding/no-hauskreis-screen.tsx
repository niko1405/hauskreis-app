'use client';

/**
 * Der Einstieg, wenn zu diesem Konto (noch) kein Hauskreis gehört.
 *
 * Keine Fehlermeldung: Es ist kein Fehler, sondern der normale Anfang, und es
 * gibt zwei Wege heraus — beitreten oder gründen. **Beitreten steht zuerst**:
 * Die meisten kommen, weil jemand sie dazuholt. Dafür eine Karte mit zwei
 * Wegen: den Einladungslink einfügen, oder — wer keinen hat — der Leitung die
 * eigene Adresse geben, damit sie per Mail einlädt.
 *
 * Erreicht wird der Bildschirm auf drei Wegen: beim allerersten Öffnen ohne
 * Einladung, nach dem Verlassen, und wenn mehrere Einladungen offen sind — dann
 * entscheidet ein Mensch, welche gilt.
 *
 * **Gründen ist hier nur ein Eingang**, kein Formular: Es führt auf eine eigene
 * Seite (`/gruenden`), die Name und Beschreibung fragt und danach gleich beim
 * Einladen und der Anleitung weitermacht. In der Karte stand vorher nur das
 * Namensfeld — und hinter „Gründen" eine leere App.
 */
import { useState } from 'react';
import {
  ChevronRight,
  HousePlus,
  LinkIcon,
  LogOut,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from 'react-oidc-context';
import { Button, PRESSABLE } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { Field, TextInput } from '@/components/ui/field';
import Link from '@/components/ui/link';
import { useToast } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/states';
import {
  useAcceptInvitation,
  useDeleteOrphanedAccount,
  useInvitations,
  useResolveInviteLink,
} from '@/lib/api/hooks';
import type { Invitation } from '@/lib/api/types';
import { FullScreen } from '@/components/layout/full-screen';
import { LegalFooter } from '@/components/layout/legal-footer';
import { cn } from '@/lib/cn';
import { codeFromInput, usePendingJoin } from '@/lib/pending-join';

export function NoHauskreisScreen({ email }: { email?: string }) {
  const auth = useAuth();
  const invitations = useInvitations();

  return (
    <FullScreen>
      <div className="space-y-4">
        <header className="text-center">
          <h1 className="font-serif text-3xl leading-tight font-bold text-stone-900">
            Willkommen
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-500">
            Ein Hauskreis fehlt noch. Tritt einem bei — oder gründe einen
            eigenen.
          </p>
        </header>

        <PendingJoinCard />

        {invitations.isLoading && <Skeleton className="h-24 w-full" />}

        {(invitations.data ?? []).map((invitation) => (
          <InvitationCard key={invitation.personId} invitation={invitation} />
        ))}

        <JoinCard email={email} />

        <FoundCard />

        <Button
          variant="ghost"
          className="w-full"
          onClick={() => void auth.signoutRedirect()}
        >
          <LogOut size={14} />
          Abmelden
        </Button>

        <DeleteAccountButton />

        {/* Auch hier, aus demselben Grund wie auf der Anmeldeseite: Wer noch in
            keinem Hauskreis steht, sieht das Profil nicht. */}
        <LegalFooter className="pt-2" />
      </div>
    </FullScreen>
  );
}

/**
 * Der Weg zum Gründen — eine Zeile mit Pfeil, wie die Zeilenkarten im Profil.
 *
 * Kein Formular mehr: Gründen ist ein eigener Ablauf in drei Schritten, und
 * ein Namensfeld hier hätte ihn beim ersten Buchstaben schon begonnen.
 */
function FoundCard() {
  return (
    <Link
      href="/gruenden"
      className={cn(
        'flex items-center gap-3 rounded-card border border-line bg-card p-4 shadow-sm shadow-stone-200/40',
        'hover:border-line-strong focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
        PRESSABLE,
      )}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-terracotta-50 text-terracotta-500">
        <HousePlus size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-stone-800">
          Eigenen Hauskreis gründen
        </span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-stone-400">
          Du bist danach Admin und lädst die anderen ein.
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-stone-300" />
    </Link>
  );
}

/**
 * Der Ausgang für alle, die gar nicht erst ankommen wollen.
 *
 * „Konto löschen" im Profil hängt an einer Mitgliedschaft — wer sich
 * registriert und nirgends landet, braucht diesen Ausgang, sonst säße er auf
 * einem Konto, das er selbst nicht mehr loswird.
 *
 * Steht unter dem Abmelden und in Grau: Es ist der seltenere und der
 * endgültige Weg, und keiner von beiden gehört nach oben.
 */
function DeleteAccountButton() {
  const auth = useAuth();
  const remove = useDeleteOrphanedAccount();
  const confirm = useConfirm();
  const toast = useToast();

  return (
    <Button
      variant="ghost"
      className="w-full text-stone-400"
      loading={remove.isPending}
      onClick={async () => {
        const ok = await confirm({
          title: 'Konto löschen?',
          body: 'Weg sind dein Name, deine E-Mail-Adresse, dein Geburtstag und deine Anmeldung — danach kommst du hier nicht mehr herein.',
          confirmLabel: 'Endgültig löschen',
          tone: 'danger',
        });
        if (!ok) return;

        remove.mutate(undefined, {
          onSuccess: () => {
            toast.success('Dein Konto ist gelöscht.');
            // Kein `signoutRedirect`: Das Konto gibt es nicht mehr, und
            // Keycloak hat mit ihm die Sitzung weggeräumt. Ein Abmeldeversuch
            // liefe auf eine Fehlerseite zu. Das Token hier wegzuwerfen und
            // neu zu laden führt auf dem kürzesten Weg zur Anmeldung.
            void auth.removeUser().finally(() => window.location.assign('/'));
          },
        });
      }}
    >
      <Trash2 size={14} />
      Konto löschen
    </Button>
  );
}

/**
 * Einem Hauskreis beitreten — mit dem Link, oder über die eigene Adresse.
 *
 * **Eingefügt, nicht getippt.** Der Code im Link ist ein Geheimnis aus 22
 * Zeichen und nicht zum Abschreiben gedacht; das Feld nimmt deshalb den ganzen
 * Link genauso wie den Code allein (`codeFromInput`). Weiter geht es auf
 * `/beitreten` — derselbe Weg, als hätte man den Link angetippt: Name des
 * Hauskreises, Rückfrage bei einem Wechsel, Fehlerseite für einen
 * abgelaufenen Link. Der Code reist im `#`, wie im Link selbst.
 *
 * **Die Alternative steht in derselben Karte**, darunter: Wer keinen Link hat,
 * gibt der Leitung seine Adresse, und sie lädt per Mail ein. Zwei Karten wären
 * zwei Antworten auf dieselbe Frage — „wie komme ich in meinen Hauskreis".
 */
function JoinCard({ email }: { email?: string }) {
  const router = useRouter();
  const [input, setInput] = useState('');

  const code = codeFromInput(input);
  // Erst ab der Länge eines Codes: Wer ihn doch von Hand tippt, soll nicht
  // nach dem ersten Zeichen schon eine Fehlermeldung lesen.
  const unreadable = input.trim().length >= 16 && code === null;

  const submit = () => {
    if (code) router.push(`/beitreten#${code}`);
  };

  return (
    <Card className="space-y-3">
      <p className="flex items-center gap-2 text-sm font-bold text-stone-800">
        <UserPlus size={15} className="text-terracotta-500" />
        Einem Hauskreis beitreten
      </p>
      <Field
        label="Einladungslink oder Code"
        error={
          unreadable
            ? 'Das ist kein Einladungslink. Füg den ganzen Link ein oder den Teil nach dem #.'
            : undefined
        }
      >
        <TextInput
          value={input}
          placeholder="https://acts2.de/beitreten#…"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
        />
      </Field>
      <Button className="w-full" disabled={code === null} onClick={submit}>
        Weiter
      </Button>

      <div className="space-y-2 border-t border-line pt-3">
        <p className="text-xs leading-relaxed text-stone-500">
          Keinen Link? Gib der Leitung deines Hauskreises diese Adresse — dann
          kann sie dich per Mail einladen:
        </p>
        <p className="rounded-md bg-canvas px-3 py-2 text-center font-mono text-xs break-all text-stone-700">
          {email ?? 'die Adresse deines Kontos'}
        </p>
      </div>
    </Card>
  );
}

/**
 * Ein Einladungslink, der auf dem Weg hierher verloren ging.
 *
 * Der Normalfall braucht diese Karte nicht: Nach dem Anmelden führt der
 * OIDC-`state` zurück auf `/beitreten`. Aber wer die Bestätigungsmail in einem
 * anderen Tab öffnet, kommt über „Zurück zu Acts2" hier an — und dann steht
 * der Hauskreis, zu dem er wollte, wenigstens ganz oben.
 *
 * Nur mit gültigem Link: Ein abgelaufener wäre eine Einladung, die nirgends
 * hinführt.
 */
function PendingJoinCard() {
  const code = usePendingJoin();
  const target = useResolveInviteLink(code);
  const router = useRouter();

  if (!target.data) return null;

  return (
    <Card className="space-y-3 border-terracotta-400">
      <div>
        <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-terracotta-500 uppercase">
          <LinkIcon size={11} />
          Einladungslink
        </p>
        <p className="mt-0.5 font-serif text-xl font-bold text-stone-900">
          {target.data.hauskreis.name}
        </p>
      </div>
      <Button className="w-full" onClick={() => router.push('/beitreten')}>
        Beitreten
      </Button>
    </Card>
  );
}

/**
 * Hier gibt es keine Rückfrage: wer diesen Bildschirm sieht, hat nichts zu
 * verlieren. Die Rückfrage steht im Profil, wo man noch in einem Hauskreis ist.
 */
function InvitationCard({ invitation }: { invitation: Invitation }) {
  const accept = useAcceptInvitation();
  const toast = useToast();

  return (
    <Card className="space-y-3 border-terracotta-400">
      <div>
        <p className="text-[10px] font-bold tracking-widest text-terracotta-500 uppercase">
          Einladung
        </p>
        <p className="mt-0.5 font-serif text-xl font-bold text-stone-900">
          {invitation.hauskreis.name}
        </p>
      </div>
      <Button
        className="w-full"
        loading={accept.isPending}
        onClick={() =>
          accept.mutate(
            { personId: invitation.personId },
            {
              onSuccess: () =>
                toast.success(`Du bist bei „${invitation.hauskreis.name}".`),
            },
          )
        }
      >
        Annehmen
      </Button>
    </Card>
  );
}
