-- Inhalte aus Paketen abschalten (#2314): Gruppen gleichbedeutender Wörter und Ansichten bekommen einen Schalter.
--
-- - synonyme.aktiv: Eine abgeschaltete Gruppe steht weiter in der Werkbank, wirkt aber nicht in der Suche. Ein Update des
--   Pakets schreibt seine Gruppen neu und übernimmt den Schalter (suche.dienst.ts, `setzePaketSynonyme`).
-- - sichten.aus: Eine abgeschaltete Ansicht samt Unteransichten fehlt in der Ablage, bleibt aber in der Werkbank.
--
-- Beim Update laufen alle offenen Migrationen in einer Transaktion: ausstehende Lesestand-Trigger (077) früherer
-- Migrationen erst auslösen (wie 135).
SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand IMMEDIATE;
ALTER TABLE synonyme ADD COLUMN IF NOT EXISTS aktiv boolean NOT NULL DEFAULT true;
ALTER TABLE sichten ADD COLUMN IF NOT EXISTS aus boolean NOT NULL DEFAULT false;
SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand DEFERRED;
