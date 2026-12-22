-- Beiblätter in der Volltextsuche (#2231): AGB, Widerrufsbelehrung oder Datenschutzhinweise zählen schwächer als der Brief.
--
-- beiblaetter: die Seiten (ab 1) des Volltexts, die Beiblätter sind; leer = keine. Ablago erkennt sie beim Schreiben des
-- Volltexts (shared/src/erkennung/beiblatt.ts) am Seitenvorschub. Ältere Volltexte haben noch keinen; sie bekommen ihn mit
-- „Volltext neu erzeugen“.
--
-- Im Suchindex tragen Wörter von Beiblättern das Gewicht C, alle übrigen wie bisher D. Die Suche stellt Treffer im Brief
-- voran und wertet C schwächer (SUCHINDEX_BRIEF, GEWICHTE in server/src/repo/pg/spalten.ts). So bleibt der Suchindex aller
-- Dokumente ohne Beiblatt, wie er ist: kein Neuaufbau, und ADD COLUMN ohne Vorgabe schreibt die Tabelle nicht um.
ALTER TABLE dokumente ADD COLUMN beiblaetter integer[];

CREATE OR REPLACE FUNCTION dms_suchindex() RETURNS trigger LANGUAGE plpgsql AS $f$
DECLARE
  brief text;
  beiblatt text;
BEGIN
  IF NEW.volltext IS NULL OR coalesce(cardinality(NEW.beiblaetter), 0) = 0 THEN
    NEW.suchindex := dms_suchindex_text(NEW.volltext, NEW.sprache, NEW.weitere_sprachen, NEW.seitensprachen);
    RETURN NEW;
  END IF;
  -- Zweimal derselbe Text, je die andere Hälfte durch gleich viele Leerzeichen ersetzt: So stimmen die Zeichenstellen der
  -- Seitensprachen (#579) in beiden.
  SELECT string_agg(CASE WHEN s.nr = ANY(NEW.beiblaetter) THEN repeat(' ', length(s.t)) ELSE s.t END, E'\f' ORDER BY s.nr),
         string_agg(CASE WHEN s.nr = ANY(NEW.beiblaetter) THEN s.t ELSE repeat(' ', length(s.t)) END, E'\f' ORDER BY s.nr)
    INTO brief, beiblatt
    FROM unnest(string_to_array(NEW.volltext, E'\f')) WITH ORDINALITY AS s(t, nr);
  NEW.suchindex := dms_suchindex_text(brief, NEW.sprache, NEW.weitere_sprachen, NEW.seitensprachen)
    || setweight(dms_suchindex_text(beiblatt, NEW.sprache, NEW.weitere_sprachen, NEW.seitensprachen), 'C');
  RETURN NEW;
END $f$;
DROP TRIGGER dokumente_suchindex ON dokumente;
CREATE TRIGGER dokumente_suchindex BEFORE INSERT OR UPDATE OF volltext, sprache, weitere_sprachen, seitensprachen, beiblaetter, suchindex ON dokumente
  FOR EACH ROW EXECUTE FUNCTION dms_suchindex();
