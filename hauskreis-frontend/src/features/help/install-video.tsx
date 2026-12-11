'use client';

/**
 * Die Videos zum Installieren — „Acts2 aufs Handy holen".
 *
 * **Drei Fassungen**: eine für beide Systeme (eine Minute) und je eine nur für
 * iPhone und Android (eine halbe). In der Hilfe läuft die, die zum Telefon
 * passt (`usePlatform`), und ein leiser Knopf darunter holt die andere — für
 * die Frage „wie geht das eigentlich bei meiner Frau?". Am Rechner gibt es
 * kein eigenes Telefon, also die Fassung für beide.
 *
 * **Auf dem Blatt zum Weiterschicken steht ein Link** auf die Fassung für
 * beide (`GuideVideoLink`): Wer es bekommt, hat die App noch nicht, und ein
 * PDF spielt kein Video ab. Die Adresse ist deshalb fest und vollständig, wie
 * die der App darüber — gelesen wird sie außerhalb der App, oft auf Papier.
 *
 * **Geladen wird erst beim Abspielen** (`preload="none"`, davor ein
 * Standbild). Die Dateien liegen in `public/videos/`, nicht im Precache und
 * am Service Worker vorbei (`next.config.mjs`, `sw.ts`).
 */
import { Play } from 'lucide-react';
import { useState } from 'react';
import { PRESSABLE } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { usePlatform } from '@/lib/platform';

type Version = 'all' | 'ios' | 'android';

const VIDEOS: Record<
  Version,
  { src: string; poster: string; label: string; length: string }
> = {
  all: {
    src: '/videos/installieren.mp4',
    poster: '/videos/installieren.jpg',
    label: 'iPhone und Android',
    length: '1 Min.',
  },
  ios: {
    src: '/videos/installieren-iphone.mp4',
    poster: '/videos/installieren-iphone.jpg',
    label: 'iPhone',
    length: '35 Sek.',
  },
  android: {
    src: '/videos/installieren-android.mp4',
    poster: '/videos/installieren-android.jpg',
    label: 'Android',
    length: '30 Sek.',
  },
};

/** Die Fassung für beide, wie sie auf dem Blatt steht. */
const GUIDE_VIDEO_URL = 'https://acts2.de/videos/installieren.mp4';

/** Das Video in der Hilfe — passend zum Telefon, in der Hand. */
export function InstallVideo({ className }: { className?: string }) {
  const platform = usePlatform();
  const [switched, setSwitched] = useState(false);

  // Bis klar ist, welches Telefon es ist, steht nur der Platz da — sonst
  // blitzte kurz das Standbild der anderen Fassung auf.
  if (platform === null) {
    return (
      <div
        className={cn('aspect-video w-full rounded-xl bg-shell', className)}
      />
    );
  }

  const own: Version = platform === 'other' ? 'all' : platform;
  const phone = own !== 'all';
  const other: Version = own === 'ios' ? 'android' : 'ios';
  const shown = phone && switched ? other : own;
  const video = VIDEOS[shown];

  return (
    <figure className={className}>
      {/* Neu aufgebaut, wenn die Fassung wechselt: Ein `<video>`, dem nur
          `src` getauscht wird, spielt auf iOS mitunter das alte weiter.

          Ohne `<track>`: Die Videos haben keine Tonspur — alles, was sie
          sagen, steht als Text im Bild, und der Eintrag darüber sagt es noch
          einmal. Untertitel hätten nichts zu untertiteln. */}
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        key={video.src}
        src={video.src}
        poster={video.poster}
        controls
        playsInline
        preload="none"
        aria-label={`Video: Acts2 installieren — ${video.label}`}
        className="aspect-video w-full rounded-xl border border-line bg-shell object-contain"
      />
      <figcaption className="mt-2 flex items-center justify-between gap-3 text-xs">
        <span className="text-stone-400">
          {video.label} · {video.length}
        </span>
        {phone && (
          <button
            type="button"
            onClick={() => setSwitched((value) => !value)}
            className={cn('font-semibold text-terracotta-600', PRESSABLE)}
          >
            Für {VIDEOS[shown === 'ios' ? 'android' : 'ios'].label} ansehen
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/**
 * Der Link auf dem Blatt zum Weiterschicken — mit der Adresse als Text, damit
 * sie auch auf Papier noch zu lesen ist.
 */
export function GuideVideoLink() {
  return (
    <a
      href={GUIDE_VIDEO_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'mt-3 flex items-center gap-3 rounded-xl border border-line bg-shell p-3 hover:border-line-strong',
        PRESSABLE,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-terracotta-500 text-white print:border print:border-stone-400 print:bg-transparent print:text-stone-700">
        <Play size={14} fill="currentColor" className="ml-0.5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-stone-800">
          Video: So geht&apos;s ({VIDEOS.all.length})
        </span>
        <span className="block text-xs break-all text-terracotta-600">
          {GUIDE_VIDEO_URL.replace('https://', '')}
        </span>
      </span>
    </a>
  );
}
