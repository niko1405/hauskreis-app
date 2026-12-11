'use client';

/**
 * Das Register „Geburtstage" im Termin-Bildschirm.
 *
 * Drei Abschnitte, und die Reihenfolge ist die Antwort auf „warum bin ich
 * hier": erst die **eigene Aufgabe** (habe ich etwas zu besorgen?), dann
 * **wer als nächstes dran ist**, zuletzt die **Liste aller** — die ist ein
 * Nachschlagewerk und keine Nachricht.
 *
 * Darüber, nur wenn es etwas gibt: **„Noch offen"** — Anteile an Geschenken,
 * die man noch nicht abgehakt hat (`open-payments.tsx`). Auch für vergangene
 * Geburtstage; dort stünde der Preis sonst nirgends mehr.
 *
 * **Vergangene Geburtstage gibt es nicht.** Wer gestern gefeiert hat, steht
 * ganz unten in „Kommende", nämlich mit seinem Geburtstag in einem Jahr. Das
 * ist keine Vereinfachung, sondern die Bauart des Datenmodells: Je Person gibt
 * es genau eine offene Runde, und das ist die nächste. Was war, steht nur noch
 * in den eigenen früheren Zuständigkeiten.
 */
import { Cake, ChevronDown, ChevronRight, Info } from 'lucide-react';
import Link from '@/components/ui/link';
import { useState } from 'react';
import { Card, SectionTitle } from '@/components/ui/card';
import { CardSkeleton, EmptyState, ErrorState } from '@/components/ui/states';
import { Avatar } from '@/components/ui/avatar';
import { useBirthdays, useMe } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { formatDayMonth } from '@/lib/date';
import { BirthdayCard, MyDutyCard } from './birthday-card';
import { OpenPayments } from './open-payments';

export function BirthdaysScreen() {
  const birthdays = useBirthdays();
  const { me, isAdmin } = useMe();
  const myId = me?.id;
  const [showPast, setShowPast] = useState(false);

  if (birthdays.isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (birthdays.error) {
    return (
      <div>
        <ErrorState error={birthdays.error} />
      </div>
    );
  }

  const data = birthdays.data;
  if (!data) return null;

  const withBirthdate = data.members.filter((member) => member.birthdate);
  const without = data.members.filter((member) => !member.birthdate);

  return (
    <div className="space-y-6 pb-4">
      {data.openPayments.length > 0 && (
        <section>
          <SectionTitle>Noch offen</SectionTitle>
          <OpenPayments items={data.openPayments} />
        </section>
      )}

      {data.config.enabled && (data.myNext || data.myPast.length > 0) && (
        <section>
          <SectionTitle>Deine Aufgabe</SectionTitle>

          {data.myNext ? (
            <MyDutyCard occasion={data.myNext} />
          ) : (
            <Card>
              <p className="text-[11px] leading-relaxed text-stone-400">
                Gerade besorgst du für niemanden ein Geschenk. Das wechselt mit
                jedem Geburtstag, der vorbeigeht.
              </p>
            </Card>
          )}

          {data.myPast.length > 0 && (
            <details
              className="group mt-2"
              open={showPast}
              onToggle={(event) => setShowPast(event.currentTarget.open)}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg border border-line bg-card px-4 py-2.5 text-[11px] font-semibold text-stone-500 [&::-webkit-details-marker]:hidden">
                Früher warst du dran ({data.myPast.length})
                <ChevronDown
                  size={14}
                  className="text-stone-400 transition-transform group-open:rotate-180"
                />
              </summary>

              <ul className="mt-2 space-y-1.5">
                {data.myPast.map((occasion) => (
                  <li
                    key={occasion.id}
                    className="flex items-center gap-2.5 rounded-md border border-line px-3 py-2"
                  >
                    <Avatar person={occasion.person} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-stone-700">
                      {occasion.person.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-stone-400">
                      {formatDayMonth(occasion.occursOn)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <section>
        <SectionTitle>Kommende</SectionTitle>

        {data.upcoming.length === 0 ? (
          <EmptyState
            icon={<Cake size={22} />}
            title="Noch keine Geburtstage"
            hint="Sobald jemand seinen Geburtstag im Profil einträgt, steht er hier."
          />
        ) : (
          <div className="space-y-2">
            {/* Im Wechsel links und rechts, wie ein Gespräch. */}
            {data.upcoming.map((occasion, index) => (
              <BirthdayCard
                key={occasion.id}
                occasion={occasion}
                mirrored={index % 2 === 1}
              />
            ))}
          </div>
        )}
      </section>

      {/* Eine Liste in einer Karte, wie im Profil: eine Zeile je Person, das
          Datum rechts als kleines Etikett. Wer keinen Geburtstag eingetragen
          hat, steht darunter in einem eigenen Teil — mit dem Grund, denn ohne
          Datum gibt es keinen Platz in der Reihe: Die Person bekommt nichts
          und besorgt nichts, bis sie ihn nachträgt. Die eigene Zeile führt
          dann gleich ins Profil. */}
      <section>
        <SectionTitle count={data.members.length}>Alle Mitglieder</SectionTitle>
        <Card className="overflow-hidden p-0">
          {withBirthdate.length > 0 && (
            <ul className="divide-y divide-line">
              {withBirthdate.map((member) => (
                <li
                  key={member.person.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <Avatar person={member.person} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-stone-800">
                    {member.person.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-stone-600 tabular-nums">
                    <Cake size={11} className="text-terracotta-500" />
                    {formatDayMonth(member.birthdate!)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {without.length > 0 && (
            <div
              className={cn(
                'bg-canvas/50',
                withBirthdate.length > 0 && 'border-t border-line',
              )}
            >
              <p className="px-4 pt-3 pb-1 text-[11px] font-bold tracking-wider text-stone-400 uppercase">
                Noch ohne Geburtstag
              </p>
              <ul className="divide-y divide-line">
                {without.map((member) => {
                  const mine = member.person.id === myId;
                  return (
                    <li
                      key={member.person.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <Avatar person={member.person} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-600">
                        {mine ? 'Du' : member.person.name}
                      </span>
                      {mine ? (
                        <Link
                          href="/profil"
                          className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-terracotta-600 hover:text-terracotta-700"
                        >
                          Eintragen
                          <ChevronRight size={13} />
                        </Link>
                      ) : (
                        <span className="shrink-0 rounded-full border border-dashed border-line-strong px-2.5 py-1 text-[11px] text-stone-400">
                          fehlt noch
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>
      </section>

      {/* Ganz unten und als Hinweis, nicht als Karte: Es ist eine Auskunft
          darüber, warum oben keine Aufgabe steht — nichts, womit man hier
          etwas tut. Admins führt sie dorthin, wo man es ändert. */}
      {!data.config.enabled && (
        <div className="flex items-start gap-3 rounded-xl border border-line border-l-[3px] border-l-terracotta-500 bg-card py-3 pr-4 pl-3.5">
          <Info size={16} className="mt-px shrink-0 text-terracotta-500" />
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-stone-600">
            <strong className="font-bold text-stone-800">
              Geschenke sind aus.
            </strong>{' '}
            Niemand ist fürs Besorgen eingeteilt — die Geburtstage stehen
            trotzdem hier und im Kalender.
            {isAdmin && (
              <>
                {' '}
                <Link
                  href="/admin"
                  className="font-bold whitespace-nowrap text-terracotta-600 hover:underline"
                >
                  Einstellen ›
                </Link>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
