'use client';

/**
 * Ob vor der App die Einführung kommt — die letzte Tür in `AuthGate`.
 *
 * **Die App liegt schon darunter.** Sie wird gleich mit eingehängt, nur
 * unerreichbar (`inert`): Während man liest, lädt „Heute" seine Daten, und am
 * Ende blendet die Einführung über einer fertigen Seite aus statt über einer
 * leeren. Die Hülle bleibt danach stehen (`display: contents`) — wechselte sie
 * von einem `div` zu einem Fragment, hängte React die ganze App noch einmal
 * neu ein.
 *
 * **Fertig ist fertig, auch beim Überspringen**, und es gilt sofort: Der Merker
 * wird im Cache gesetzt, bevor der Server antwortet (`useFinishIntroduction`).
 * Wer überspringt, erfährt einmal, wo die Einführung später steht.
 */
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { useFinishIntroduction, useMe } from '@/lib/api/hooks';
import { Walkthrough } from './walkthrough';

export function IntroGate({ children }: { children: React.ReactNode }) {
  const { me, isAdmin } = useMe();
  const finish = useFinishIntroduction();
  const router = useRouter();
  const toast = useToast();

  const introducing = me?.introducedAt === null;

  return (
    <>
      <div inert={introducing} className="contents">
        {children}
      </div>
      {introducing && (
        <Walkthrough
          isAdmin={isAdmin}
          onDone={(exit, skipped) => {
            finish.mutate();
            if (exit) router.push(exit);
            if (skipped) {
              toast.show(
                'Die Einführung findest du jederzeit wieder in der Hilfe.',
              );
            }
          }}
        />
      )}
    </>
  );
}
