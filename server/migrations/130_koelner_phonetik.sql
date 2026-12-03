-- „Klingt ähnlich“ (#510): Lautschlüssel nach der Kölner Phonetik für das Wörterverzeichnis, damit die Suche nach
-- „Meier“ auch „Mayer“, „Maier“ und „Meyer“ findet. Selbst gebaut (ohne fuzzystrmatch), damit es auch mit externer
-- PostgreSQL ohne Superuser läuft. Muss dasselbe liefern wie koelnerPhonetik in shared/src/suche.ts (Test).
CREATE FUNCTION dms_koelner(wort text) RETURNS text LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE STRICT AS $f$
DECLARE
  w text := regexp_replace(wort, '[^a-z]', '', 'g');
  n integer := length(w);
  roh text := '';
  aus text := '';
  c text; vor text; nach text; z text;
  i integer;
BEGIN
  FOR i IN 1..n LOOP
    c := substr(w, i, 1);
    vor := CASE WHEN i > 1 THEN substr(w, i - 1, 1) ELSE '' END;
    nach := CASE WHEN i < n THEN substr(w, i + 1, 1) ELSE '' END;
    roh := roh || CASE
      WHEN c IN ('a', 'e', 'i', 'j', 'o', 'u', 'y') THEN '0'
      WHEN c = 'b' THEN '1'
      WHEN c = 'p' THEN CASE WHEN nach = 'h' THEN '3' ELSE '1' END
      WHEN c IN ('d', 't') THEN CASE WHEN nach IN ('c', 's', 'z') THEN '8' ELSE '2' END
      WHEN c IN ('f', 'v', 'w') THEN '3'
      WHEN c IN ('g', 'k', 'q') THEN '4'
      WHEN c = 'c' AND i = 1 THEN CASE WHEN nach IN ('a', 'h', 'k', 'l', 'o', 'q', 'r', 'u', 'x') THEN '4' ELSE '8' END
      WHEN c = 'c' THEN CASE WHEN nach IN ('a', 'h', 'k', 'o', 'q', 'u', 'x') AND vor NOT IN ('s', 'z') THEN '4' ELSE '8' END
      WHEN c = 'x' THEN CASE WHEN vor IN ('c', 'k', 'q') THEN '8' ELSE '48' END
      WHEN c = 'l' THEN '5'
      WHEN c IN ('m', 'n') THEN '6'
      WHEN c = 'r' THEN '7'
      WHEN c IN ('s', 'z') THEN '8'
      ELSE ''
    END;
  END LOOP;
  FOR i IN 1..length(roh) LOOP
    z := substr(roh, i, 1);
    IF z <> right(aus, 1) OR aus = '' THEN aus := aus || z; END IF;
  END LOOP;
  RETURN left(aus, 1) || replace(substr(aus, 2), '0', '');
END $f$;

CREATE INDEX suchwoerter_laut ON suchwoerter (haushalt_id, dms_koelner(wort));
