import { PRESSABLE } from './button';
import { InfoTip } from './info-tip';
import { cn } from '@/lib/cn';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-card border border-line bg-card p-5 shadow-sm shadow-stone-200/40',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** Dieselbe Optik, aber anklickbar — mit den Zuständen, die dazugehören. */
export function CardButton({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        'w-full rounded-card border border-line bg-card p-5 text-left shadow-sm shadow-stone-200/40',
        PRESSABLE,
        'hover:border-line-strong',
        'focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas focus-visible:outline-none',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Die Überschrift über einer Karte.
 *
 * **Mittig und nicht an der Grundlinie ausgerichtet**: Rechts steht mal ein
 * Satz („2 von 4 besetzt"), mal ein runder Knopf — und ein Knopf ohne Text hat
 * keine Grundlinie, an der er sich ausrichten könnte; er stünde über der Zeile.
 */
export function SectionTitle({
  children,
  action,
  info,
  count,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  /** Was man über die ganze Karte wissen kann — hinter einem (i) (`InfoTip`). */
  info?: React.ReactNode;
  /**
   * Wie viele es sind, als kleine Pille hinter dem Titel („7", „1/4").
   * Eine Zahl in Klammern im Titel selbst las sich wie ein Teil des Namens.
   */
  count?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 px-1">
      <div className="flex min-w-0 items-center gap-1.5">
        <h2 className="text-xs font-bold tracking-wider text-stone-400 uppercase">
          {children}
        </h2>
        {count !== undefined && (
          <span className="rounded-full border border-line bg-card px-2 py-px text-[11px] font-semibold text-stone-500 tabular-nums">
            {count}
          </span>
        )}
        {info && (
          <InfoTip label={typeof children === 'string' ? children : undefined}>
            {info}
          </InfoTip>
        )}
      </div>
      {action}
    </div>
  );
}
