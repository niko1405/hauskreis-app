'use client';

/**
 * Die Einführung — ein paar Seiten, bevor die App zum ersten Mal aufgeht.
 *
 * **Wer sie sieht.** Jede:r, der neu in einen Hauskreis kommt, auch wer ihn
 * gerade gegründet hat: Sie hängt an der Mitgliedschaft (`introducedAt`) und
 * nicht am Gerät. Wer am Telefon beitritt und später am Rechner aufmacht, sieht
 * sie nicht noch einmal; wer in einen anderen Hauskreis wechselt, schon — dort
 * ist er neu. Mitglieder von vor dieser Einführung hat die Migration als
 * eingeführt markiert. `IntroGate` in `AuthGate` entscheidet, ob sie kommt.
 *
 * **Überspringen geht immer**, oben rechts auf jeder Seite außer der letzten,
 * und zählt wie Durchlesen: Wer weiß, wie es geht, soll nicht durch zehn
 * Seiten tippen. Zurück kommt man über die Hilfe („Einführung ansehen"), dort
 * ohne dass etwas gespeichert wird.
 *
 * **Geblättert wird per Knopf, Wisch, Punkt oder Pfeiltaste.** Der Wisch hängt
 * an `onPan` und nicht an `drag`: Gezogen wird nur das Bild ein Stück mit dem
 * Finger, der Text bleibt stehen, und die Schwelle ist dieselbe wie überall
 * (`pulledLeft`/`pulledRight` aus `swipe.ts`).
 *
 * **Der Text springt nicht.** Alle Texte liegen übereinander in derselben
 * Zelle, nur einer sichtbar — die Zelle ist so hoch wie der längste, und die
 * Knöpfe darunter bleiben beim Blättern stehen. Die Bilder dagegen werden je
 * Seite neu eingehängt: Sie spielen ihre kleine Szene, wenn man ankommt.
 *
 * **Am Rechner ist es eine Karte in Telefongröße** mitten im Fenster — die
 * Bilder sind für diese Breite gebaut, und auf 1400 Pixeln verlören sie sich.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  type PanInfo,
} from 'motion/react';
import { ArrowLeft, ArrowRight, Shield } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { lockOverlay } from '@/components/ui/overlay-lock';
import { pulledLeft, pulledRight } from '@/components/ui/swipe';
import { cn } from '@/lib/cn';
import { SPRING } from '@/lib/motion';
import { useSlides, type Backdrop } from './slides';

/** Literal ausgeschrieben, damit Tailwind die Klassen findet. */
const BACKDROPS: Record<Backdrop, string> = {
  home: 'bg-[image:var(--header-home)]',
  archive: 'bg-[image:var(--header-archive)]',
  profile: 'bg-[image:var(--header-profile)]',
  prayer: 'bg-[image:var(--header-prayer)]',
  admin: 'bg-[image:var(--intro-admin)]',
};

/**
 * `direction` 0 heißt: die erste Seite beim Öffnen — sie blendet nur ein,
 * statt von der Seite hereinzufahren.
 */
const ART = {
  enter: (direction: number) => ({ x: direction * 90, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({ x: direction * -90, opacity: 0 }),
};

/** Wie lange das Ausblenden am Ende dauert, bevor die App kommt. */
const LEAVE_MS = 280;

/**
 * Wohin es nach der letzten Seite geht: `undefined` ist dort, wo man war,
 * `/profil` ist „Profil einrichten".
 */
export type WalkthroughExit = '/profil' | undefined;

export function Walkthrough({
  isAdmin,
  onDone,
}: {
  isAdmin: boolean;
  /** `skipped`: über „Überspringen" beendet, nicht über die letzte Seite. */
  onDone: (exit: WalkthroughExit, skipped: boolean) => void;
}) {
  const slides = useSlides(isAdmin);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [leaving, setLeaving] = useState<{
    exit: WalkthroughExit;
    skipped: boolean;
  } | null>(null);
  const pull = useMotionValue(0);
  const dialog = useRef<HTMLDivElement>(null);

  const count = slides.length;
  // Kommt eine Seite weg (die Gruppe schaltet Gebetsbuddys ab, während man
  // liest), bleibt der Zeiger trotzdem in der Liste.
  const current = Math.min(index, count - 1);
  const slide = slides[current];
  const last = current === count - 1;

  const go = useCallback(
    (target: number) => {
      const next = Math.max(0, Math.min(count - 1, target));
      if (next === current) return;
      setDirection(next > current ? 1 : -1);
      setIndex(next);
    },
    [count, current],
  );

  const leave = useCallback(
    (exit: WalkthroughExit, skipped: boolean) => {
      if (!leaving) setLeaving({ exit, skipped });
    },
    [leaving],
  );

  useEffect(() => lockOverlay(), []);

  useEffect(() => {
    dialog.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') go(current + 1);
      if (event.key === 'ArrowLeft') go(current - 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, current]);

  function onPan(_: PointerEvent, info: PanInfo) {
    // Ein Stück mit dem Finger, gebremst — und am Rand noch etwas zäher.
    const edge =
      (current === 0 && info.offset.x > 0) || (last && info.offset.x < 0);
    pull.set(info.offset.x * (edge ? 0.12 : 0.35));
  }

  function onPanEnd(_: PointerEvent, info: PanInfo) {
    animate(pull, 0, SPRING);
    // Nur waagerechte Züge zählen: Wer schräg nach unten wischt, meint nichts.
    if (Math.abs(info.offset.x) < Math.abs(info.offset.y)) return;
    if (pulledLeft(info)) go(current + 1);
    else if (pulledRight(info)) go(current - 1);
  }

  // Kommt nicht vor — die Profil-Seite steht immer am Ende —, aber der
  // Index sagt es dem Compiler nicht.
  if (!slide) return null;

  const backdrops = [...new Set(slides.map((each) => each.backdrop))];

  return createPortal(
    <motion.div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Einführung"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex bg-shell outline-none md:items-center md:justify-center md:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: leaving ? 0 : 1, scale: leaving ? 1.02 : 1 }}
      transition={{ duration: leaving ? LEAVE_MS / 1000 : 0.35 }}
      onAnimationComplete={() => {
        if (leaving) onDone(leaving.exit, leaving.skipped);
      }}
    >
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-shell md:h-[min(780px,calc(100dvh-3rem))] md:max-w-[430px] md:rounded-[36px] md:border md:border-line md:shadow-2xl md:shadow-black/25">
        <motion.div
          className="relative flex min-h-0 flex-1 touch-pan-y flex-col select-none"
          onPan={onPan}
          onPanEnd={onPanEnd}
        >
          {/* ── Bühne ─────────────────────────────────────────────────── */}
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {backdrops.map((backdrop) => (
              <div
                key={backdrop}
                aria-hidden
                className={cn(
                  'absolute inset-0 transition-opacity duration-500 ease-ios',
                  BACKDROPS[backdrop],
                  backdrop === slide.backdrop ? 'opacity-100' : 'opacity-0',
                )}
              />
            ))}

            {/* Zwei weiche Lichter, die beim Blättern ein Stück wandern — der
                Hintergrund bewegt sich langsamer als das Bild davor. */}
            <motion.span
              aria-hidden
              className="absolute -top-16 -left-20 size-64 rounded-full bg-white/25 blur-3xl"
              animate={{ x: current * -14, y: current * 4 }}
              transition={{ type: 'spring', damping: 30, stiffness: 60 }}
            />
            <motion.span
              aria-hidden
              className="absolute -right-24 bottom-4 size-72 rounded-full bg-white/15 blur-3xl"
              animate={{ x: current * -26 }}
              transition={{ type: 'spring', damping: 30, stiffness: 60 }}
            />

            <div className="pt-safe-4 relative z-10 flex h-14 shrink-0 items-start justify-between px-4 box-content">
              <AnimatePresence>
                {slide.forAdmins && (
                  <motion.span
                    key="admin"
                    className="mt-1 flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                  >
                    <Shield size={13} /> Für dich als Admin
                  </motion.span>
                )}
              </AnimatePresence>
              <button
                type="button"
                onClick={() => leave(undefined, true)}
                className={cn(
                  'mt-1 ml-auto rounded-full bg-black/20 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-opacity hover:bg-black/30',
                  'focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none',
                  last && 'pointer-events-none opacity-0',
                )}
                tabIndex={last ? -1 : 0}
                aria-hidden={last}
              >
                Überspringen
              </button>
            </div>

            <motion.div className="relative min-h-0 flex-1" style={{ x: pull }}>
              {/* **Ohne `initial={false}`**: Das gälte nicht nur für diesen
                  Rahmen, sondern über den Kontext für jedes motion-Element
                  darin — die kleine Szene der ersten Seite stünde beim Öffnen
                  schon fertig da und spielte erst nach einem Zurückblättern.
                  Den Rahmen hält stattdessen `direction` 0 ruhig. */}
              <AnimatePresence custom={direction}>
                <motion.div
                  key={slide.key}
                  custom={direction}
                  variants={ART}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{
                    x: { type: 'spring', damping: 30, stiffness: 260 },
                    opacity: { duration: 0.25 },
                  }}
                  className="absolute inset-0 flex items-center justify-center pb-10"
                  // Das Video bedient man — die übrigen Bilder sind Schmuck.
                  aria-hidden={!slide.interactive}
                >
                  <div className="[@media(max-height:740px)]:scale-[0.86] [@media(max-height:660px)]:scale-[0.74]">
                    {slide.art}
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* ── Text ──────────────────────────────────────────────────── */}
          <div className="relative z-10 -mt-8 shrink-0 rounded-t-[32px] bg-shell px-6 pt-5">
            <div className="flex justify-center gap-1.5" role="tablist">
              {slides.map((each, position) => (
                <button
                  key={each.key}
                  type="button"
                  role="tab"
                  aria-selected={position === current}
                  aria-label={`Seite ${position + 1} von ${count}`}
                  onClick={() => go(position)}
                  className="flex h-6 items-center"
                >
                  <span
                    className={cn(
                      'block h-1.5 rounded-full transition-all duration-300 ease-ios',
                      position === current
                        ? 'w-6 bg-terracotta-500'
                        : 'w-1.5 bg-stone-300',
                    )}
                  />
                </button>
              ))}
            </div>

            <div className="mt-3 grid" aria-live="polite">
              {slides.map((each, position) => {
                const active = position === current;
                return (
                  <motion.div
                    key={each.key}
                    className={cn(
                      'col-start-1 row-start-1',
                      !active && 'pointer-events-none',
                    )}
                    aria-hidden={!active}
                    initial={false}
                    animate={{
                      opacity: active ? 1 : 0,
                      x: active ? 0 : position < current ? -24 : 24,
                    }}
                    transition={{
                      opacity: {
                        duration: active ? 0.3 : 0.15,
                        delay: active ? 0.08 : 0,
                      },
                      x: { type: 'spring', damping: 30, stiffness: 260 },
                    }}
                  >
                    <h2 className="font-serif text-[28px] leading-[1.1] font-bold text-balance text-stone-900">
                      {each.title}
                    </h2>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-pretty text-stone-600">
                      {each.text}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* ── Knöpfe ──────────────────────────────────────────────────── */}
        <div className="pb-safe-6 shrink-0 bg-shell px-6 pt-5">
          {last ? (
            <div className="flex gap-2.5">
              {/* Ohne Symbol und ohne Umbruch: Zweizeilig wäre der Knopf
                  höher als „Weiter" davor, und der Text darüber spränge. */}
              <Button
                variant="secondary"
                size="lg"
                className="flex-1 whitespace-nowrap"
                onClick={() => leave('/profil', false)}
              >
                Profil einrichten
              </Button>
              <Button
                size="lg"
                className="flex-1 whitespace-nowrap"
                onClick={() => leave(undefined, false)}
              >
                Los geht&apos;s
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <IconButton
                label="Zurück"
                onClick={() => go(current - 1)}
                className={cn(
                  'size-[50px] shrink-0 border border-line bg-card text-stone-700 transition-opacity',
                  current === 0 && 'pointer-events-none opacity-0',
                )}
                tabIndex={current === 0 ? -1 : 0}
                aria-hidden={current === 0}
              >
                <ArrowLeft size={18} />
              </IconButton>
              <Button
                size="lg"
                className="flex-1"
                onClick={() => go(current + 1)}
              >
                Weiter <ArrowRight size={16} />
              </Button>
            </div>
          )}
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}
