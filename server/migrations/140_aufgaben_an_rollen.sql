-- Aufgaben für eine Rolle (#2244): entweder ein Benutzer oder eine Rolle (ihre Rollen-Mappe) als Empfänger, nie beides.
-- Wer zur Rolle gehört, zählt beim Lesen; hier steht keine Liste von Personen. `vorher_rolle_id`: übernommen aus dieser Rolle.
ALTER TABLE aufgaben ADD COLUMN empfaenger_rolle_id uuid REFERENCES mappen(id) ON DELETE SET NULL;
ALTER TABLE aufgaben ADD COLUMN vorher_rolle_id uuid REFERENCES mappen(id) ON DELETE SET NULL;
ALTER TABLE aufgaben ADD CONSTRAINT aufgaben_ein_empfaenger CHECK (empfaenger_id IS NULL OR empfaenger_rolle_id IS NULL);
CREATE INDEX aufgaben_offen_rolle_idx ON aufgaben (empfaenger_rolle_id, mappe_id) WHERE erledigt IS NULL AND empfaenger_rolle_id IS NOT NULL;
-- Für ON DELETE SET NULL beim Löschen einer Mappe (jede Mappe könnte eine Rolle sein).
CREATE INDEX aufgaben_rolle_idx ON aufgaben (empfaenger_rolle_id) WHERE empfaenger_rolle_id IS NOT NULL;
CREATE INDEX aufgaben_vorher_rolle_idx ON aufgaben (vorher_rolle_id) WHERE vorher_rolle_id IS NOT NULL;

-- Je Mappe, Feld, Datum und Empfänger (Benutzer oder Rolle) höchstens eine Frist.
DROP INDEX IF EXISTS aufgaben_frist_idx;
CREATE UNIQUE INDEX aufgaben_frist_idx
  ON aufgaben (mappe_id, feld_key, datum, coalesce(empfaenger_id, empfaenger_rolle_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE art = 'frist';

-- Fälle ohne Leserecht (#798) bei Aufgaben für eine Rolle: ein Fall je Rolle, ohne Benutzer.
-- Ohne Fremdschlüssel wie Aufgabe und Mappe: Vergangene Fälle bleiben stehen, auch wenn es die Rolle nicht mehr gibt.
ALTER TABLE aufgaben_ohne_leserecht ALTER COLUMN benutzer_id DROP NOT NULL;
ALTER TABLE aufgaben_ohne_leserecht ADD COLUMN rolle_id uuid;
ALTER TABLE aufgaben_ohne_leserecht ADD CONSTRAINT aufgaben_ohne_leserecht_wer CHECK (num_nonnulls(benutzer_id, rolle_id) = 1);
DROP INDEX IF EXISTS aufgaben_ohne_leserecht_offen_idx;
CREATE UNIQUE INDEX aufgaben_ohne_leserecht_offen_idx ON aufgaben_ohne_leserecht (aufgabe_id, coalesce(benutzer_id, rolle_id)) WHERE ende IS NULL;
