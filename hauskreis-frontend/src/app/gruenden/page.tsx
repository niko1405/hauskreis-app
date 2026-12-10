/**
 * `/gruenden` — einen Hauskreis gründen, einladen, die Anleitung mitnehmen.
 *
 * Neben `app/(app)/` und nicht darin, wie `/beitreten`: Dort sitzt `AuthGate`,
 * und der zeigte ohne Hauskreis den Einstieg und mit Hauskreis die Einführung
 * — beides an der Stelle dieser Schritte.
 *
 * In Suspense, weil der Schritt in der Adresse steht (`useSearchParams`) —
 * beim statischen Export verlangt Next dafür eine Hülle.
 */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FoundingScreen } from '@/features/onboarding/founding-screen';

export const metadata: Metadata = {
  title: 'Hauskreis gründen · Acts2',
};

export default function GruendenPage() {
  return (
    <Suspense>
      <FoundingScreen />
    </Suspense>
  );
}
