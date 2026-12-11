/**
 * Auf welchem Telefon die App gerade läuft — für die Stellen, die je System
 * etwas anderes zeigen (das Video zum Installieren in der Hilfe).
 *
 * **Am User-Agent, mit einer Ausnahme.** Ein iPad meldet sich seit iPadOS 13
 * als Mac; zu erkennen ist es nur daran, dass ein „Mac" Touch kann. Es gehört
 * zu `ios`: Installiert wird dort genauso über Safari.
 *
 * `other` ist alles ohne Telefon-System — der Rechner, aber auch alles, was
 * sich nicht zuordnen lässt. Wer dort landet, bekommt die Fassung für beide.
 */
import { useSyncExternalStore } from 'react';

export type Platform = 'ios' | 'android' | 'other';

export function platformOf(
  nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>,
): Platform {
  const agent = nav.userAgent;
  if (/iphone|ipad|ipod/i.test(agent)) return 'ios';
  if (/macintosh/i.test(agent) && nav.maxTouchPoints > 1) return 'ios';
  if (/android/i.test(agent)) return 'android';
  return 'other';
}

const subscribe = () => () => {};

/**
 * Das System, sobald die Seite im Browser steht — vorher `null`.
 *
 * Die Seiten werden zur Bauzeit gerendert, und dort gibt es kein Telefon.
 * `useSyncExternalStore` rendert beim Hydrieren mit `null` und gleich danach
 * mit dem echten Wert, ohne dass React über verschiedenes HTML stolpert.
 */
export function usePlatform(): Platform | null {
  return useSyncExternalStore(
    subscribe,
    () => platformOf(navigator),
    () => null,
  );
}
