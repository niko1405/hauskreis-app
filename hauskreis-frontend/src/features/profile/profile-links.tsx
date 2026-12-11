'use client';

/**
 * Die Wege aus dem Profil hinaus — zur Gruppe und in die Verwaltung.
 *
 * **Eine Liste in einer Karte, wie in den iOS-Einstellungen** — dieselbe Form
 * wie „Rechtliches & Über die App": Kachel mit Symbol, Titel, Untertitel,
 * Chevron, dazwischen ein Haarstrich. Zwei einzeln umrandete Karten mit
 * Kreisen in voller Farbe waren die lautesten Flächen der Seite, obwohl man
 * hier nur hinübergeht.
 *
 * Die Kacheln sind **getönt, nicht gefüllt**: die Gruppe in Terracotta, die
 * Verwaltung in Gold (`--color-special`) — sie ist für wenige da und soll sich
 * von der Gruppe unterscheiden, ohne lauter zu sein. Der Untertitel der Gruppe
 * sagt, wie viele ihr seid und wie sie heißt.
 */
import { ChevronRight, ShieldCheck, Users } from 'lucide-react';
import { WarmUp } from '@/components/layout/warm-up';
import { Card } from '@/components/ui/card';
import Link from '@/components/ui/link';
import { usePeople } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { useHauskreis } from '@/lib/hauskreis/hauskreis-context';

function LinkRow({
  href,
  tile,
  icon,
  title,
  subtitle,
  dot = false,
}: {
  href: string;
  /** Farben der Kachel. */
  tile: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  dot?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-canvas/60 focus-visible:bg-canvas/60 focus-visible:outline-none"
    >
      <span
        aria-hidden
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-xl border',
          tile,
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-bold text-stone-900">
          {title}
          {dot && (
            <>
              <span className="size-2 shrink-0 rounded-full bg-terracotta-500" />
              <span className="sr-only">(Neues)</span>
            </>
          )}
        </p>
        {subtitle && (
          <p className="mt-0.5 truncate text-xs text-stone-400">{subtitle}</p>
        )}
      </div>
      <ChevronRight
        size={16}
        className="shrink-0 text-stone-400 transition-colors group-hover:text-terracotta-500"
      />
    </Link>
  );
}

/** „Zur Gruppe" — darunter, wie viele ihr seid und wie ihr heißt. */
function GroupRow() {
  const people = usePeople();
  const name = useHauskreis().hauskreis?.name;

  const count = people.data?.length;
  const subtitle = [
    count !== undefined
      ? `${count} ${count === 1 ? 'Mitglied' : 'Mitglieder'}`
      : null,
    name,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      {/* Vorladen, solange die Zeile dasteht (`warm-up.tsx`). */}
      <WarmUp page="group" />
      <LinkRow
        href="/hauskreis"
        tile="border-terracotta-500/25 bg-terracotta-500/10 text-terracotta-500"
        icon={<Users size={19} />}
        title="Zur Gruppe"
        subtitle={subtitle || undefined}
      />
    </>
  );
}

/** Der Admin-Bereich — mit Punkt, bis man einmal drin war. */
function AdminRow({ unread }: { unread: boolean }) {
  return (
    <>
      {/* Sechs Abschnitte mit eigenen Daten: Vorgeladen erscheint die
          Verwaltung fertig statt Stück für Stück (`warm-up.tsx`). */}
      <WarmUp page="admin" />
      <LinkRow
        href="/admin"
        tile="border-special-line bg-special-bg text-special"
        icon={<ShieldCheck size={19} />}
        title="Admin-Bereich"
        subtitle="Hauskreis & Mitglieder verwalten"
        dot={unread}
      />
    </>
  );
}

/**
 * Beide Zeilen in einer Karte. Jede kann fehlen: die Gruppe, wenn die
 * Kopfleiste schon dorthin führt, die Verwaltung für alle außer Admins.
 */
export function HauskreisLinks({
  group,
  admin,
  adminUnread,
}: {
  group: boolean;
  admin: boolean;
  adminUnread: boolean;
}) {
  if (!group && !admin) return null;
  return (
    <Card className="divide-y divide-line overflow-hidden p-0">
      {group && <GroupRow />}
      {admin && <AdminRow unread={adminUnread} />}
    </Card>
  );
}
