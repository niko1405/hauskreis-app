'use client';

/**
 * Jemanden per Mail einladen — samt dem, was danach zu sagen ist.
 *
 * Zwei Orte laden per Mail ein: das Sheet in der Verwaltung und der zweite
 * Schritt beim Gründen (`founding-screen.tsx`). Was nach dem Abschicken
 * passiert, ist an beiden dasselbe und gehört deshalb an eine Stelle: Eine
 * Mail, die nicht rausging, ist dort wie hier kein grüner Haken.
 */
import { useToast } from '@/components/ui/toast';
import { ConflictError, errorMessage } from '@/lib/api/errors';
import { useInvitePerson } from '@/lib/api/hooks';
import type { InvitePersonInput } from '@/lib/api/types';

export function useEmailInvite() {
  const invite = useInvitePerson();
  const toast = useToast();

  const send = (
    input: InvitePersonInput,
    /** Nur, wenn die Person angelegt ist — mit oder ohne Mail. */
    onInvited?: (email: string) => void,
  ) => {
    invite.mutate(input, {
      onSuccess: (person) => {
        if (person.invitationEmailSent) {
          toast.success(`Einladung an ${person.email} verschickt.`);
        } else {
          // Kein grüner Haken für etwas, das nicht passiert ist. Das Konto
          // steht, die Person ist angelegt — nur die Mail ging nicht raus,
          // und ohne sie kommt niemand herein.
          toast.error(
            `${person.email} angelegt, aber die Einladungsmail ging nicht raus. Schick sie in der Verwaltung über den Knopf in der Zeile erneut.`,
          );
        }
        onInvited?.(person.email ?? input.email);
      },
      onError: (error) =>
        toast.error(
          error instanceof ConflictError
            ? 'Diese E-Mail-Adresse gibt es in Keycloak schon.'
            : errorMessage(error),
        ),
    });
  };

  return { send, isPending: invite.isPending };
}
