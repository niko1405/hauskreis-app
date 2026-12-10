/**
 * Das Gerüst der Bildschirme vor der App — Anmeldung, Bestätigung, ohne
 * Hauskreis, Gründen, Beitreten.
 *
 * **Mittig, solange Platz ist, und von oben, sobald nicht.** `m-auto` in einer
 * Spalte zentriert, wenn der Inhalt kürzer ist als der Bildschirm, und fällt auf
 * null, wenn er länger ist: Dann beginnt er oben, und das Dokument scrollt.
 *
 * **Mit den sicheren Rändern.** Die App reicht bis unter Notch und
 * Home-Balken (`viewport-fit=cover`). Ohne sie stand der Bildschirm ohne
 * Hauskreis auf dem iPhone oben unter der Statusleiste und unten unter dem
 * Home-Balken — kaum höher als der Bildschirm, und was darunter lag, war mit
 * dem Finger nicht zu erreichen. Oben `--safe-top` wie überall (`globals.css`),
 * unten der sichere Rand plus derselbe Abstand.
 */
import { cn } from '@/lib/cn';

export function FullScreen({
  children,
  className,
}: {
  children: React.ReactNode;
  /** Für die Spalte in der Mitte — etwa eine breitere als `max-w-sm`. */
  className?: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-shell px-6 pt-safe-6 pb-safe-6 print:min-h-0 print:bg-white print:px-0">
      <div className={cn('m-auto w-full max-w-sm', className)}>{children}</div>
    </div>
  );
}
