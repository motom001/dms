-- Werkbank: nur noch eine Leiste für alle, die verwalten (#1957).
--
-- Bis #1957 konnte jede Person mit Verwaltungsrecht unter „Werkbank anpassen“ eine eigene Stufe („Meine Leiste“) und
-- eigene Einblendungen („nur für mich“) wählen – gespeichert unter `werkbank_ansicht:<id>`. Das entfällt: Die Leiste gilt
-- für alle, und welche Bereiche jemand sieht, entscheidet ohnehin das Verwaltungsrecht (#818).
--
-- Damit niemandem ein Bereich aus der Leiste verschwindet, werden die eigenen Einblendungen aller Personen einmalig in
-- die Einstellung der Installation übernommen (auch die des früheren Expertenmodus, #987, falls noch gespeichert) und
-- dort nicht mehr ausgeblendet. Eine eigene Stufe fällt weg. Ohne Einstellung der Installation (noch nie angepasst =
-- alles sichtbar) ist nichts zu übernehmen. Danach werden die Einträge je Person gelöscht.
--
-- Beim Update laufen alle offenen Migrationen in einer Transaktion: ausstehende Lesestand-Trigger (077) früherer
-- Migrationen erst auslösen (wie 094/098/101/120); das Ändern der Einstellungen unten löst den Trigger wieder aus.
SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand IMMEDIATE;

WITH eigene AS (
  SELECT haushalt_id, k FROM einstellungen,
    jsonb_array_elements_text(CASE WHEN jsonb_typeof(wert -> 'ein') = 'array' THEN wert -> 'ein' ELSE '[]'::jsonb END) AS e(k)
  WHERE schluessel LIKE 'werkbank\_ansicht:%'
  UNION
  SELECT haushalt_id, k FROM einstellungen,
    unnest(ARRAY['automatisierungen', 'ablaufvorlagen', 'rundgaenge', 'tipps', 'texterkennung', 'woerter']) AS x(k)
  WHERE schluessel LIKE 'werkbank\_ansicht:%' AND wert -> 'experte' = 'true'::jsonb
),
je_ablage AS (
  SELECT haushalt_id, jsonb_agg(DISTINCT k) AS ein FROM eigene GROUP BY haushalt_id
)
UPDATE einstellungen e SET wert = e.wert
    || jsonb_build_object(
      'ein', (SELECT COALESCE(jsonb_agg(DISTINCT v), '[]'::jsonb) FROM jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(e.wert -> 'ein') = 'array' THEN e.wert -> 'ein' ELSE '[]'::jsonb END || g.ein) AS a(v)),
      'aus', (SELECT COALESCE(jsonb_agg(v), '[]'::jsonb) FROM jsonb_array_elements_text(
        CASE WHEN jsonb_typeof(e.wert -> 'aus') = 'array' THEN e.wert -> 'aus' ELSE '[]'::jsonb END) AS a(v)
        WHERE NOT g.ein ? v))
  FROM je_ablage g
  WHERE e.haushalt_id = g.haushalt_id AND e.schluessel = 'werkbank_ansicht';

DELETE FROM einstellungen WHERE schluessel LIKE 'werkbank\_ansicht:%';

SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand DEFERRED;
