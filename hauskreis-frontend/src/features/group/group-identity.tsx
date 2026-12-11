'use client';

/**
 * Wer ihr seid: Bild, Name und Beschreibung — die Titelseite der Gruppe.
 *
 * Sie steht zweimal: auf dem Gruppen-Bildschirm und beim Gründen über
 * „Jetzt die anderen". Ein Baustein und nicht zwei, weil das zweite ein
 * Versprechen ist: So sehen euch die anderen gleich.
 *
 * **Die Beschreibung trägt die Kante der App** — terracotta links heißt
 * „hier steht, was jemand der Gruppe sagt", wie die Infos am Termin und die
 * Zusammenfassung auf „Heute". Darüber steht „Über uns", denn hier spricht
 * die Gruppe selbst; im Formular heißt dasselbe Feld „Über euch".
 */
import { Pencil } from 'lucide-react';
import { Card, CardButton } from '@/components/ui/card';
import type { Hauskreis } from '@/lib/api/types';
import { GroupPhotoPicker } from './group-photo-picker';

export function GroupIdentity({
  hauskreis,
  onEdit,
  empty,
}: {
  hauskreis: Hauskreis;
  /**
   * Ohne Beschreibung wird die Fläche zur Einladung, eine zu schreiben. Ohne
   * `onEdit` steht stattdessen `empty` da — beim Gründen gibt es kein Sheet,
   * und dort ist eine fehlende Beschreibung auch keine offene Frage.
   */
  onEdit?: () => void;
  empty?: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      {/* Bild und Name mittig übereinander statt nebeneinander: Das ist
          kein Listeneintrag, sondern die Titelseite der Gruppe. */}
      <header className="flex flex-col items-center gap-4 text-center">
        <GroupPhotoPicker hasPhoto={hauskreis.photoUpdatedAt !== null} />
        <h1 className="w-full font-serif text-3xl leading-tight font-bold break-words text-stone-900">
          {hauskreis.name}
        </h1>
      </header>

      {hauskreis.description ? (
        <Card className="relative text-left">
          {/* Ein Strich und kein `border-l`: Ein Rand folgte der runden Ecke
              und bog sich oben und unten zur Klammer. */}
          <span
            aria-hidden
            className="absolute inset-y-4 left-0 w-[3px] rounded-r-full bg-terracotta-500"
          />
          <p className="text-[10px] font-bold tracking-widest text-terracotta-500 uppercase">
            Über uns
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-line text-stone-800">
            {hauskreis.description}
          </p>
        </Card>
      ) : onEdit ? (
        <CardButton
          onClick={onEdit}
          className="flex items-center gap-3 border-dashed border-line-strong bg-transparent shadow-none"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-terracotta-500/10 text-terracotta-500">
            <Pencil size={15} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-stone-800">
              Erzählt, wer ihr seid
            </span>
            <span className="block text-xs text-stone-500">
              Ein Satz über euch — oder euer Motto
            </span>
          </span>
        </CardButton>
      ) : (
        empty
      )}
    </div>
  );
}
