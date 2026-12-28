-- „Neue Post“ zeigt den Betreff (#2588): Die mitgelieferte Trefferliste der Post nannte nur Datum, Stand, Kanal und „Von“.
-- Umgestellt wird sie nur, wenn niemand sie geändert hat; eigene Spalten des Administrators bleiben.
UPDATE mappentypen t
   SET trefferlisten = (
     SELECT jsonb_agg(
       CASE WHEN l -> 'standard' = 'true'::jsonb AND l -> 'spalten' = '["datum", "stand", "kanal", "von"]'::jsonb
         THEN l || '{"spalten": ["betreff", "von", "datum", "stand", "kanal"]}'::jsonb ELSE l END ORDER BY i)
     FROM jsonb_array_elements(t.trefferlisten) WITH ORDINALITY AS e(l, i))
 WHERE t.system = 'post' AND jsonb_typeof(t.trefferlisten) = 'array' AND jsonb_array_length(t.trefferlisten) > 0;
