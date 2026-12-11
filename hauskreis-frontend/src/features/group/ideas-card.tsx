'use client';

/**
 * „Ideen & Aktionen" — was ihr euch mal vorgenommen habt.
 *
 * Eine Liste mit Haken und sonst nichts. Kein Zustimmen, keine Kommentare: Ein
 * Kommentarfaden wäre ein zweiter Chat neben WhatsApp, und gegen den ist diese
 * App gebaut (CLAUDE.md §6.12). Was zu besprechen ist, wird am Abend besprochen —
 * hier steht nur, dass es ansteht.
 *
 * Anlegen, abhaken und **ändern** darf jede:r. Löschen nur, wer sie
 * aufgeschrieben hat — oder ein Admin. Der Unterschied ist keine Förmlichkeit:
 * Abhaken und Umformulieren sagen etwas über die Welt („haben wir gemacht",
 * „so war es gemeint"), Löschen etwas über die Liste („das wollten wir nie").
 *
 * **Die Knöpfe liegen hinter einem Wisch nach links** (`SwipeActions`), wie an
 * den anderen Listen. Ein dauerhafter Papierkorb am Rand einer Liste, durch
 * die man scrollt, träfe der Daumen zuverlässiger als den Text.
 *
 * **Eine Liste und kein Stapel Kästen**: eine Karte, Trennlinien, vorn die
 * Nummer und rechts, wer es aufgeschrieben hat. **Die Nummer ist der Haken** —
 * ein Tipp darauf hakt ab, und an ihrer Stelle steht dann ✓. Ein Kästchen
 * daneben wäre dieselbe Frage zweimal gestellt. Am Rechner wird sie beim
 * Überfahren zum Haken; auf dem Telefon sagt es das (i) am Titel.
 */
import { Check, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, IconButton, PRESSABLE } from '@/components/ui/button';
import { Card, SectionTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm';
import { Field, TextArea, TextInput } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { SwipeActions } from '@/components/ui/swipe-actions';
import { cn } from '@/lib/cn';
import { shortName } from '@/lib/person';
import {
  useCreateIdea,
  useDeleteIdea,
  useIdeas,
  useMe,
  useUpdateIdea,
} from '@/lib/api/hooks';
import type { GroupIdea } from '@/lib/api/types';

export function IdeasCard() {
  const ideas = useIdeas();
  // Die Idee bleibt beim Schließen stehen, damit das Sheet mit seinem Titel
  // hinausfährt und nicht mittendrin zu „Neue Idee" wird.
  const [sheet, setSheet] = useState<{ open: boolean; idea: GroupIdea | null }>(
    { open: false, idea: null },
  );
  const add = () => setSheet({ open: true, idea: null });

  // Die Reihenfolge kommt vom Server: offene oben, die neueste zuerst, darunter
  // das zuletzt Abgehakte. Erledigtes bleibt stehen, aber rückt weg — es ist
  // Gedächtnis und nicht Aufgabe.
  const all = ideas.data ?? [];
  const done = all.filter((idea) => idea.doneAt !== null).length;

  // Die Nummer zählt nur die offenen: Sie ist die Reihenfolge dessen, was
  // noch ansteht. Erledigtes trägt stattdessen den Haken.
  let position = 0;
  const rows = all.map((idea) => ({
    idea,
    number: idea.doneAt === null ? ++position : null,
  }));

  return (
    <section>
      <SectionTitle
        count={all.length > 0 ? `${done}/${all.length}` : undefined}
        info="Ein Tipp auf die Nummer hakt eine Idee ab, ein zweiter öffnet sie wieder. Wisch eine Zeile nach links, um sie zu ändern oder zu löschen."
        action={
          <IconButton
            label="Idee hinzufügen"
            onClick={add}
            className="border border-line bg-card text-terracotta-500 shadow-sm hover:bg-terracotta-500/10 hover:text-terracotta-600"
          >
            <Plus size={17} />
          </IconButton>
        }
      >
        Ideen &amp; Aktionen
      </SectionTitle>

      {ideas.isLoading ? (
        <Card className="space-y-3">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </Card>
      ) : all.length === 0 ? (
        <EmptyState
          icon={<Lightbulb size={22} />}
          title="Noch keine Ideen"
          hint="Was wolltet ihr schon immer mal zusammen machen?"
          action={
            <Button variant="secondary" size="sm" onClick={add}>
              <Plus size={14} /> Erste Idee aufschreiben
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-line">
            {rows.map(({ idea, number }) => (
              <li key={idea.id}>
                <Row
                  idea={idea}
                  number={number}
                  onEdit={() => setSheet({ open: true, idea })}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <IdeaSheet
        open={sheet.open}
        idea={sheet.idea}
        onClose={() => setSheet((current) => ({ ...current, open: false }))}
      />
    </section>
  );
}

/**
 * Titel und Notiz — anlegen und ändern im selben Sheet.
 *
 * Inline in der Karte schöbe das Formular die Liste weg, und auf dem Telefon
 * läge das Feld hinter der Tastatur. Ein Sheet steht unten fest,
 * trägt seine Knöpfe außerhalb des Scrollbereichs und sieht aus wie jedes
 * andere Formular der App.
 *
 * **Ein Sheet für beide Wege**: Anlegen und Ändern fragen dasselbe, und zwei
 * Formulare wären zwei Meinungen darüber, was eine Idee ausmacht.
 */
function IdeaSheet({
  open,
  idea,
  onClose,
}: {
  open: boolean;
  /** Gesetzt heißt: ändern statt anlegen. */
  idea: GroupIdea | null;
  onClose: () => void;
}) {
  const create = useCreateIdea();
  const update = useUpdateIdea();
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');

  // Bei jedem Öffnen frisch: Ein angefangener Titel von vorhin gehört nicht
  // in die Idee, die man jetzt ändern will.
  //
  // An der Id und nicht am Objekt: Lädt die Liste im Hintergrund neu, kommt
  // dieselbe Idee als neues Objekt — und das überschriebe, was man gerade
  // tippt.
  const ideaId = idea?.id;
  useEffect(() => {
    if (!open) return;
    setTitle(idea?.title ?? '');
    setNote(idea?.note ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ideaId]);

  const pending = create.isPending || update.isPending;

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const values = {
      title: trimmed,
      note: note.trim() === '' ? null : note.trim(),
    };

    if (idea) {
      update.mutate({ idea, input: values }, { onSuccess: onClose });
    } else {
      create.mutate(values, { onSuccess: onClose });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={idea ? 'Idee bearbeiten' : 'Neue Idee'}
      subtitle={idea ? undefined : 'Was ihr als Gruppe einmal machen wollt.'}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Abbrechen
          </Button>
          <Button
            className="flex-1"
            disabled={title.trim() === ''}
            loading={pending}
            onClick={submit}
          >
            {idea ? 'Speichern' : 'Hinzufügen'}
          </Button>
        </div>
      }
    >
      {/* Ohne `autoFocus`, wie bei der Notiz zur Antwort: Die Tastatur
          schöbe das Sheet sonst hoch, bevor es angekommen ist. */}
      <div className="space-y-4">
        <Field label="Titel">
          <TextInput
            value={title}
            placeholder="Grillabend im Schlosspark"
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit();
            }}
          />
        </Field>
        <Field label="Notiz (optional)">
          <TextArea
            value={note}
            rows={3}
            placeholder="Wann, wo, wer kümmert sich?"
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </div>
    </Sheet>
  );
}

function Row({
  idea,
  number,
  onEdit,
}: {
  idea: GroupIdea;
  /** Platz unter den offenen; `null` bei einer erledigten. */
  number: number | null;
  onEdit: () => void;
}) {
  const update = useUpdateIdea();
  const remove = useDeleteIdea();
  const confirm = useConfirm();
  const { me, isAdmin } = useMe();

  const done = idea.doneAt !== null;
  // Dieselbe Regel wie im Server. Sie steht hier ein zweites Mal, weil der
  // Papierkorb sonst dastünde und mit 403 antwortete — eine Einladung ins Leere.
  const mayDelete = isAdmin || idea.createdBy?.id === me?.id;

  const deleteIdea = async () => {
    const ok = await confirm({
      title: `„${idea.title}" löschen?`,
      body: 'Ist sie erledigt, hak sie lieber ab — dann bleibt sie als Erinnerung stehen.',
      confirmLabel: 'Löschen',
      tone: 'danger',
    });
    if (ok) remove.mutate(idea.id);
  };

  const label = done ? `${idea.title} wieder öffnen` : `${idea.title} abhaken`;

  return (
    <SwipeActions
      actions={[
        {
          icon: <Pencil size={14} />,
          label: `${idea.title} bearbeiten`,
          onClick: onEdit,
        },
        ...(mayDelete
          ? [
              {
                icon: <Trash2 size={14} />,
                label: `${idea.title} löschen`,
                tone: 'danger' as const,
                disabled: remove.isPending,
                onClick: () => void deleteIdea(),
              },
            ]
          : []),
      ]}
    >
      {/* Die Fläche bleibt, denn beim Wischen liegen die Knöpfe darunter. */}
      <div className="flex items-center gap-2 bg-card py-2.5 pr-4 pl-2">
        {/* Die Nummer ist der Haken. 40 Pixel Fläche, damit der Daumen sie
            trifft, auch wenn nur zwei Ziffern darin stehen. */}
        <button
          type="button"
          aria-label={label}
          aria-pressed={done}
          title={done ? 'Wieder öffnen' : 'Abhaken'}
          disabled={update.isPending}
          onClick={() => update.mutate({ idea, input: { done: !done } })}
          className={cn(
            'group/check flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
            PRESSABLE,
            'hover:bg-terracotta-500/10 focus-visible:ring-2 focus-visible:ring-terracotta-500 focus-visible:outline-none',
            done ? 'text-stone-400' : 'text-terracotta-500',
          )}
        >
          {done ? (
            <Check size={16} strokeWidth={2.5} />
          ) : (
            <>
              <span className="font-mono text-xs font-semibold tabular-nums group-hover/check:hidden">
                {String(number ?? 0).padStart(2, '0')}
              </span>
              <Check
                size={16}
                strokeWidth={2.5}
                className="hidden group-hover/check:block"
              />
            </>
          )}
        </button>

        <div className="min-w-0 flex-1 py-0.5">
          <p
            className={cn(
              'text-[15px] leading-snug font-bold break-words',
              done ? 'text-stone-400 line-through' : 'text-stone-800',
            )}
          >
            {idea.title}
          </p>
          {idea.note && (
            <p
              className={cn(
                'mt-0.5 text-[13px] leading-relaxed whitespace-pre-line',
                done ? 'text-stone-400' : 'text-stone-500',
              )}
            >
              {idea.note}
            </p>
          )}
        </div>

        {/* „Ehemaliges Mitglied" steht hier bewusst nicht: Wer sein Konto
            löscht, verliert die Zuschreibung an der Idee ganz (`SetNull`).
            Eine Idee ohne Urheber ist immer noch eine Idee — dann steht
            rechts eben nichts. Wer abgehakt hat, steht im `title`. */}
        {idea.createdBy && (
          <span
            className="shrink-0 text-xs text-stone-400"
            title={
              done && idea.doneBy
                ? `von ${idea.createdBy.name} · erledigt von ${idea.doneBy.name}`
                : `von ${idea.createdBy.name}`
            }
          >
            {shortName(idea.createdBy.name)}
          </span>
        )}
      </div>
    </SwipeActions>
  );
}
