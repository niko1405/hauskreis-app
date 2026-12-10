-- Der Walkthrough beim Beitreten: wann eine Person ihn hinter sich hat.
--
-- `NULL` heißt, beim nächsten Öffnen kommt er zuerst. Wer schon angekommen
-- ist, kennt die App und bekommt ihn nicht nachgereicht — er gilt für die,
-- die ab jetzt dazukommen. Eingeladene, die noch nie da waren, sehen ihn bei
-- ihrer ersten Anmeldung.

ALTER TABLE "person" ADD COLUMN "introduced_at" TIMESTAMP(3);

UPDATE "person" SET "introduced_at" = "accepted_at" WHERE "accepted_at" IS NOT NULL;
