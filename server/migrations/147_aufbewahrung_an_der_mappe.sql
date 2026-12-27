-- Frist an der Mappe (#2594): Jede Mappe trägt ihre Aufbewahrung selbst, statt sie bei jedem Blick aus dem Mappentyp zu
-- rechnen. Form wie `Aufbewahrung` in shared/src/model/angaben.ts: {jahre, stichtag, leererStichtag?, bis, aufgehoben?};
-- `bis` null = die Frist läuft noch nicht. NULL = die Mappe hatte nie eine Frist.
ALTER TABLE mappen ADD COLUMN aufbewahrung jsonb;

-- Vorhandene Mappen bekommen die Frist, die nach der heutigen Einstellung ihres Typs gilt – auch im Papierkorb.
CREATE FUNCTION pg_temp.frist(archiv jsonb, werte jsonb, erstellt timestamptz, zone text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT CASE WHEN jsonb_typeof(archiv) = 'object' THEN archiv || jsonb_build_object('bis',
    CASE
      WHEN werte ->> (archiv ->> 'stichtag') ~ '^\d{4}-\d{2}-\d{2}'
        THEN (left(werte ->> (archiv ->> 'stichtag'), 4)::int + (archiv ->> 'jahre')::int)::text || '-12-31'
      WHEN archiv ->> 'stichtag' IS NOT NULL AND archiv ->> 'leererStichtag' = 'laeuftNicht' THEN NULL
      ELSE (extract(year FROM erstellt AT TIME ZONE zone)::int + (archiv ->> 'jahre')::int)::text || '-12-31'
    END) END
$$;
CREATE TEMP TABLE frist_zone ON COMMIT DROP AS
  SELECT h.id AS haushalt_id, coalesce(z.name, 'Europe/Berlin') AS zone
    FROM haushalte h
    LEFT JOIN einstellungen e ON e.haushalt_id = h.id AND e.schluessel = 'region'
    LEFT JOIN pg_timezone_names z ON z.name = e.wert ->> 'zeitzone';
UPDATE mappen m SET aufbewahrung = pg_temp.frist(t.archiv, m.werte, m.erstellt, z.zone)
  FROM mappentypen t, frist_zone z
 WHERE t.id = m.typ_id AND z.haushalt_id = m.haushalt_id AND jsonb_typeof(t.archiv) = 'object';
UPDATE papierkorb p
   SET mappe = p.mappe || jsonb_build_object('aufbewahrung', pg_temp.frist(t.archiv, p.mappe -> 'werte', (p.mappe ->> 'erstellt')::timestamptz, z.zone))
  FROM mappentypen t, frist_zone z
 WHERE t.id = p.typ_id AND z.haushalt_id = p.haushalt_id AND jsonb_typeof(t.archiv) = 'object';
DROP FUNCTION pg_temp.frist(jsonb, jsonb, timestamptz, text);

-- Löschprotokoll: Frist an der Mappe beim Löschen, dazu Einträge über aufgehobene Fristen und Änderungen am Archivmodus.
-- Die gehören zum Mappentyp (`art` typ) oder zu einer Mappe; sie überstehen das Aufräumen nach der eingestellten Dauer.
ALTER TABLE loeschprotokoll
  ALTER COLUMN mappe_id DROP NOT NULL,
  DROP CONSTRAINT loeschprotokoll_art_check,
  ADD CONSTRAINT loeschprotokoll_art_check CHECK (art IN ('mappe', 'dokument', 'typ')),
  DROP CONSTRAINT loeschprotokoll_schritt_check,
  ADD CONSTRAINT loeschprotokoll_schritt_check CHECK (schritt IN ('papierkorb', 'endgueltig', 'wiederhergestellt', 'frist', 'archiv')),
  ADD COLUMN frist text,
  ADD COLUMN archiv jsonb;
