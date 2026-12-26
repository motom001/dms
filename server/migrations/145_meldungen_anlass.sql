-- Melden an einer Stelle (#2494): Fehler, Bitten um ein Paket und Wünsche stehen zusammen in `fehlermeldungen`.
--
-- `anlass`: fehler, paket oder wunsch. `paket`: der Verweis auf ein Paket des Katalogs ({id, name, typName?}) – die
-- Kennung zählt, der Name ist nur der Stand von damals. `ausgang`: was aus der Bitte wurde (da = installiert, nicht =
-- „Jetzt nicht“), `antwort`: der freiwillige Satz dazu.
ALTER TABLE fehlermeldungen
  ADD COLUMN anlass  text NOT NULL DEFAULT 'fehler' CHECK (anlass IN ('fehler', 'paket', 'wunsch')),
  ADD COLUMN paket   jsonb,
  ADD COLUMN ausgang text CHECK (ausgang IN ('da', 'nicht')),
  ADD COLUMN antwort text;

-- Offene Bitten standen bisher als Liste in der Einstellung `paket_bitten` (#1920, #2403); wer inzwischen gelöscht ist,
-- bittet nicht mehr.
INSERT INTO fehlermeldungen (id, haushalt_id, benutzer_id, erstellt, text, anlass, paket)
  SELECT gen_random_uuid(), e.haushalt_id, b.id, (x ->> 'am')::timestamptz, '', 'paket',
         jsonb_strip_nulls(jsonb_build_object('id', x ->> 'paket', 'name', x ->> 'paketName', 'typName', x ->> 'typName'))
    FROM einstellungen e
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(e.wert) = 'array' THEN e.wert ELSE '[]'::jsonb END) AS x
    JOIN benutzer b ON b.id::text = x -> 'von' ->> 'id'
   WHERE e.schluessel = 'paket_bitten' AND x ->> 'paket' IS NOT NULL;
DELETE FROM einstellungen WHERE schluessel = 'paket_bitten';
