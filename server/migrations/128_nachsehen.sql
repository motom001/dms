-- „Zum Nachsehen“ (#1568): Was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von sich aus
-- übernommen hat – Post zugeordnet, Mappe angelegt, leere Felder gefüllt. Je Eintrag Bewertung („passt“/„falsch“) und
-- ob er rückgängig gemacht ist. Die Änderungen selbst stehen in der Historie der Mappen (und im Nachweis-Journal); hier
-- nur, was die Liste braucht. Mappe und Post ohne Fremdschlüssel: Liegt eine im Papierkorb, blendet die Liste den
-- Eintrag aus. In der Sicherung, nicht im Vollexport (dort steht alles in der Historie).
CREATE TABLE nachsehen (
  id            uuid PRIMARY KEY,
  haushalt_id   uuid NOT NULL REFERENCES haushalte(id),
  zeit          timestamptz NOT NULL DEFAULT now(),
  art           text NOT NULL CHECK (art IN ('zugeordnet', 'angelegt', 'ausgefuellt')),
  mappe         uuid NOT NULL,
  post          uuid,
  felder        jsonb NOT NULL DEFAULT '[]',
  grund         text NOT NULL DEFAULT '',
  aufgabe       uuid,
  bewertung     jsonb,
  rueckgaengig  jsonb
);
CREATE INDEX nachsehen_zeit ON nachsehen (haushalt_id, zeit DESC, id);
CREATE INDEX nachsehen_offen ON nachsehen (haushalt_id, zeit DESC) WHERE bewertung IS NULL AND rueckgaengig IS NULL;
