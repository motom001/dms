-- Werkbank: „Daten sichern → Einstellungen“ aufgelöst (#1603, „jede Einstellung steht bei dem, was sie einstellt“).
--
-- Die Aufbewahrung im Papierkorb steht jetzt im Papierkorb, „Was Benutzer selbst dürfen“ unter Benutzer. Den Bereich
-- „daten“ gibt es nicht mehr; alte Links leiten auf den Papierkorb um (`UMGEZOGEN`).
--
-- 1. Verwaltungsrecht: Wer „daten“ verwalten durfte, darf jetzt den Papierkorb – sonst verlöre er die Aufbewahrung durch
--    das Update. „Was Benutzer selbst dürfen“ gehört zu Benutzer; dieses Recht gibt die Migration bewusst nicht dazu (es
--    schließt die Verwaltung der Konten ein).
-- 2. Leiste: Die Leiste liest „daten“ wie umgezogene Bereiche als „papierkorb“. Ein ausgeblendetes „daten“ würde damit
--    den Papierkorb ausblenden – darum fällt es aus „aus“ (und aus „ein“) heraus.
--
-- Beim Update laufen alle offenen Migrationen in einer Transaktion: ausstehende Lesestand-Trigger (077) früherer
-- Migrationen erst auslösen (wie 094/098/101/120/131); das Ändern der Einstellungen unten löst den Trigger wieder aus.
SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand IMMEDIATE;

UPDATE benutzer SET verwaltung = array_append(verwaltung, 'papierkorb')
  WHERE 'daten' = ANY (verwaltung) AND NOT 'papierkorb' = ANY (verwaltung);
UPDATE benutzer SET verwaltung = array_remove(verwaltung, 'daten')
  WHERE 'daten' = ANY (verwaltung);

UPDATE einstellungen SET wert = jsonb_set(wert, '{aus}', (wert -> 'aus') - 'daten')
  WHERE (schluessel = 'werkbank_ansicht' OR schluessel LIKE 'werkbank\_ansicht:%')
    AND jsonb_typeof(wert -> 'aus') = 'array' AND (wert -> 'aus') ? 'daten';
UPDATE einstellungen SET wert = jsonb_set(wert, '{ein}', (wert -> 'ein') - 'daten')
  WHERE (schluessel = 'werkbank_ansicht' OR schluessel LIKE 'werkbank\_ansicht:%')
    AND jsonb_typeof(wert -> 'ein') = 'array' AND (wert -> 'ein') ? 'daten';

SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand DEFERRED;
