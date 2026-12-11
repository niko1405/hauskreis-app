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
import { useEffect, useRef, useState } from 'react';
import { PRESSABLE } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { usePlatform, type Platform } from '@/lib/platform';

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

  const own = ownVersion(platform);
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

/** Die Fassung, die zu diesem Gerät passt. */
export function ownVersion(platform: Platform): Version {
  return platform === 'other' ? 'all' : platform;
}

/**
 * Das Standbild schon holen, bevor die Seite mit dem Video kommt — die
 * Einführung ruft das beim Öffnen. 30 KB, und das Bild steht beim Ankommen
 * sofort da, statt zeilenweise hereinzulaufen.
 */
export function preloadInstallPoster(platform: Platform) {
  const image = new Image();
  image.decoding = 'async';
  image.src = VIDEOS[ownVersion(platform)].poster;
}

/**
 * Das Video in der Einführung — als Bild der Seite, nicht als Abschnitt.
 *
 * **Erst ein Standbild mit Play-Knopf, kein Autoplay.** Die Fassungen wiegen
 * 7 bis 16 MB, und wer die Einführung im Mobilfunk durchblättert, soll sie
 * nicht nebenbei laden. Das Standbild ist der erste Frame des Videos: Beim
 * Druck auf Play wechselt nichts, es fängt nur an zu laufen. `play()` steht
 * im Klick selbst — iOS spielt nur ab, was eine Geste ausgelöst hat.
 *
 * **Ziehen auf dem Video blättert nicht.** Die Einführung blättert per Wisch
 * (`onPan` an einem Vorfahren, ein nativer Listener); wer in der Zeitleiste
 * spult, meint die Zeitleiste. Deshalb hält das Video sein `pointerdown`
 * selbst an — nativ, denn Reacts Ereignisse kämen erst nach dem Vorfahren.
 */
export function IntroInstallVideo() {
  const platform = usePlatform();
  const [switched, setSwitched] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [posterReady, setPosterReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const stop = (event: PointerEvent) => event.stopPropagation();
    video.addEventListener('pointerdown', stop);
    return () => video.removeEventListener('pointerdown', stop);
  }, [platform, switched, playing]);

  const frame =
    'w-[min(340px,calc(100vw-2.5rem))] rounded-[22px] border border-line bg-card p-2 shadow-[0_22px_44px_-20px_rgba(0,0,0,0.5)]';

  if (platform === null) {
    return (
      <div className={frame}>
        <div className="aspect-video w-full rounded-[14px] bg-shell" />
      </div>
    );
  }

  const own = ownVersion(platform);
  const phone = own !== 'all';
  const shown: Version =
    phone && switched ? (own === 'ios' ? 'android' : 'ios') : own;
  const video = VIDEOS[shown];

  function start() {
    setPlaying(true);
    // Synchron im Klick, sonst lehnt iOS ab.
    void videoRef.current?.play().catch(() => {});
  }

  return (
    <figure className="flex flex-col items-center">
      <div className={frame}>
        <div className="relative aspect-video w-full overflow-hidden rounded-[14px] bg-shell">
          {/* Das Standbild als eigenes Bild und nicht nur als `poster`: So
              lässt es sich einblenden, sobald es dekodiert ist, statt
              zeilenweise aufzubauen. Beim Abspielen geht es weg. */}
          {!playing && (
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={video.poster}
              alt=""
              decoding="async"
              onLoad={() => setPosterReady(true)}
              className={cn(
                'absolute inset-0 size-full object-contain transition-opacity duration-300 ease-ios',
                posterReady ? 'opacity-100' : 'opacity-0',
              )}
            />
          )}
          {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            key={video.src}
            ref={videoRef}
            src={video.src}
            poster={video.poster}
            controls={playing}
            playsInline
            preload="none"
            aria-label={`Video: Acts2 installieren — ${video.label}`}
            className={cn(
              'absolute inset-0 size-full object-contain',
              !playing && 'invisible',
            )}
          />
          {!playing && (
            <button
              type="button"
              onClick={start}
              aria-label={`Video abspielen: ${video.label}, ${video.length}`}
              className="group absolute inset-0 flex items-center justify-center focus-visible:outline-none"
            >
              <span
                className={cn(
                  'flex size-14 items-center justify-center rounded-full bg-terracotta-500 text-white shadow-[0_12px_28px_-8px_var(--color-terracotta-500)] transition-transform group-active:scale-95',
                  'group-focus-visible:ring-2 group-focus-visible:ring-white group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-terracotta-500',
                )}
              >
                <Play size={22} fill="currentColor" className="ml-0.5" />
              </span>
              <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                {video.label} · {video.length}
              </span>
            </button>
          )}
        </div>
      </div>
      {phone && (
        <button
          type="button"
          onClick={() => {
            setSwitched((value) => !value);
            setPlaying(false);
            setPosterReady(false);
          }}
          className={cn(
            'mt-3 rounded-full bg-black/20 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/30',
            PRESSABLE,
          )}
        >
          Für {VIDEOS[shown === 'ios' ? 'android' : 'ios'].label} ansehen
        </button>
      )}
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
