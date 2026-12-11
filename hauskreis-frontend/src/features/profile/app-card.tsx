'use client';

/**
 * Die App über sich selbst: was neu ist, wie sie funktioniert, und wer sie
 * gebaut hat.
 *
 * Vier Zeilen, die nirgends sonst hingehören — dazu das **Konto** ganz oben.
 * „Was ist neu" trägt denselben Punkt wie das Profil-Symbol in der Leiste,
 * damit der Weg dorthin nicht in der Karte endet, ohne zu sagen, warum man
 * hier ist.
 *
 * **„Hilfe" trägt beim allerersten Start einen eigenen Punkt** — nicht weil
 * dort etwas neu wäre, sondern weil dort steht, was jetzt zu tun ist
 * ([[use-unread-help]]). Deshalb sagt in dem Fall auch der Untertitel etwas
 * anderes: Ein Punkt ohne Grund ist eine Frage, keine Antwort.
 *
 * **Ganz unten steht „Unterstützen"**, unter „Feedback & Kontakt" (gebaut von
 * Niko) und nicht davor:
 * Das ist die Reihenfolge, in der man es liest — erst wer, dann warum. Dass
 * hinter der App ein Server, eine Datenbank und ein Keycloak laufen, die
 * monatlich etwas kosten, steht dort.
 */
import {
  ArrowUpRight,
  ChevronRight,
  FileText,
  Heart,
  HelpCircle,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCog,
} from 'lucide-react';
import Link from '@/components/ui/link';
import { Badge } from '@/components/ui/badge';
import { Card, SectionTitle } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { useUnreadFirstSteps } from '@/features/help/use-unread-help';
import { useUnreadRelease } from '@/features/releases/use-unread-release';

/** Eine Zeile, die auf einen anderen Bildschirm führt. */
function LinkRow({
  href,
  icon,
  title,
  hint,
  dot = false,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  hint: string;
  dot?: boolean;
}) {
  // Eine Mail-Adresse ist kein Bildschirm der App: Der Router hat dort nichts
  // zu tun, und ungespeichert geht dabei auch nichts verloren.
  const Row = href.startsWith('mailto:') ? 'a' : Link;
  return (
    <Row
      href={href}
      className="flex items-center justify-between gap-3 transition-colors hover:text-terracotta-500"
    >
      <span className="shrink-0 text-stone-400">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-bold text-stone-800">
          {title}
          {dot && (
            <>
              <span className="size-2 shrink-0 rounded-full bg-terracotta-500" />
              <span className="sr-only">(Neues)</span>
            </>
          )}
        </p>
        <p className="text-[11px] text-stone-400">{hint}</p>
      </div>
      <ChevronRight size={16} className="shrink-0 text-stone-400" />
    </Row>
  );
}

export function AppCard() {
  const { unread, version } = useUnreadRelease();
  const firstSteps = useUnreadFirstSteps();

  return (
    <section>
      <SectionTitle>Rechtliches &amp; Über die App</SectionTitle>
      {/* `overflow-hidden`: Die letzte Zeile geht bis an den Rand und trägt
          eine eigene Kante — die runden Ecken der Karte schneiden sie zu. */}
      <Card className="space-y-4 overflow-hidden">
        {/* Das Konto steht als **erste** Zeile: Von allem hier ist es die
            einzige, hinter der etwas zu tun ist — Datenschutz, Impressum und
            „Was ist neu" liest man. */}
        <LinkRow
          href="/konto"
          icon={<UserCog size={16} />}
          title="Konto"
          hint="Anmeldename, E-Mail, Passwort und Konto löschen"
        />

        {/* Rechtliches steht **oben** und nicht als Nachtrag unter „Gebaut von
            Niko". Wer es sucht, sucht es zuerst — und wer es nicht sucht,
            überliest zwei Zeilen. */}
        <div className="border-t border-line pt-4">
          <LinkRow
            href="/datenschutz"
            icon={<ShieldCheck size={16} />}
            title="Datenschutzerklärung"
            hint="Alles über die Datenverarbeitung in der App"
          />
        </div>

        <div className="border-t border-line pt-4">
          <LinkRow
            href="/impressum"
            icon={<FileText size={16} />}
            title="Impressum"
            hint="Wer diese App betreibt"
          />
        </div>

        <div className="border-t border-line pt-4">
          <LinkRow
            href="/neu"
            icon={<Sparkles size={16} />}
            title="Was ist neu"
            hint={
              version
                ? `Version ${version}${unread ? ' · noch nicht angesehen' : ''}`
                : 'Alle Änderungen'
            }
            dot={unread}
          />
        </div>

        <div className="border-t border-line pt-4">
          <LinkRow
            href="/hilfe"
            icon={<HelpCircle size={16} />}
            title="Hilfe"
            hint={
              firstSteps.unread
                ? 'Neu hier? Fang mit „Was sind erste Schritte?“ an'
                : 'Du hast Fragen zur Nutzung? — hier findest du Antworten'
            }
            dot={firstSteps.unread}
          />
        </div>

        {/* Eine Zeile wie die übrigen und kein Absatz mit Mail-Adresse
            darunter — als einziger Block ohne Symbol und Chevron brach er die
            Liste. Das Symbol in Terracotta: Hier schreibt man jemandem. */}
        <div className="border-t border-line pt-4">
          <LinkRow
            href="mailto:niko.vix@icloud.com"
            icon={<Mail size={16} className="text-terracotta-500" />}
            title="Feedback & Kontakt"
            hint="Gebaut von Niko · Wenn etwas fehlt, schreib mir einfach"
          />
        </div>

        <Support />
      </Card>
    </section>
  );
}

/**
 * Freiwillig etwas beitragen.
 *
 * **Der Fuß der Karte, über die volle Breite**: links die Kante der App,
 * dahinter ein Hauch Terracotta, der nach rechts ausläuft, vorn das Herz in
 * einer getönten Kachel. Die Zeilen darüber führen woandershin, diese hier
 * bittet um etwas — und steht deshalb anders da, ohne lauter zu sein als sie.
 *
 * **Die Zeile hängt an einer Konstante, nicht an einem `disabled`-Attribut.**
 * Solange hier `null` steht, gibt es nichts zu drücken, und eine Pille „Bald"
 * sagt, warum — ein ausgegrauter Knopf ohne Grund wäre kein Hinweis, sondern
 * ein Fehler. Steht eine Adresse da, wird dieselbe Zeile ein Link mit Pfeil.
 * So ist das Freischalten später eine Zeile und kein Umbau, und es gibt keinen
 * Zwischenzustand, in dem ein Link ins Leere zeigt.
 */
const PAYPAL_URL: string | null = null;

function Support() {
  const content = (
    <>
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-terracotta-500/30 bg-terracotta-500/10 text-terracotta-500"
      >
        <Heart size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-sm font-bold text-stone-800">
            App unterstützen
          </span>
          {PAYPAL_URL === null && <Badge variant="terracotta">Bald</Badge>}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">
          Freiwilliger Beitrag für laufende Serverkosten
        </span>
      </span>
      {PAYPAL_URL !== null && (
        <ArrowUpRight size={16} className="shrink-0 text-stone-400" />
      )}
    </>
  );

  const row =
    '-mx-5 -mb-5 flex items-center gap-3 border-t border-line border-l-[3px] border-l-terracotta-500 bg-linear-to-r from-terracotta-500/10 via-terracotta-500/[0.04] to-transparent py-4 pr-5 pl-[17px]';

  return PAYPAL_URL === null ? (
    <div className={row}>{content}</div>
  ) : (
    <a
      href={PAYPAL_URL}
      target="_blank"
      rel="noreferrer"
      className={cn(row, 'transition-colors hover:from-terracotta-500/15')}
    >
      {content}
    </a>
  );
}
