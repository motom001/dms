-- Externe Dienste (#2205): Fehler nachvollziehbar machen. Bei einem Fehler die Meldung (gekürzt, ohne E-Mail-Adressen
-- und URLs), wobei er geschah (dokument:<id>, mappe:<id> oder postfach:<id>) und die Kennung der Zeile im Protokoll.
-- Die Monatssummen bleiben, wie sie sind: Meldungen gibt es nur in den Rohdaten (35 Tage).
--
-- Beim Update laufen alle offenen Migrationen in einer Transaktion: ausstehende Lesestand-Trigger (077) früherer
-- Migrationen erst auslösen (wie 134).
SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand IMMEDIATE;
ALTER TABLE extern_aufrufe ADD COLUMN IF NOT EXISTS meldung text;
ALTER TABLE extern_aufrufe ADD COLUMN IF NOT EXISTS bezug text;
ALTER TABLE extern_aufrufe ADD COLUMN IF NOT EXISTS kennung text;
CREATE INDEX IF NOT EXISTS extern_aufrufe_fehler_idx ON extern_aufrufe (zeit DESC) WHERE ergebnis <> 'ok';

SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand DEFERRED;
