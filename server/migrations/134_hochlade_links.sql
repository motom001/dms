-- Hochlade-Links (#2004): „Dokumente anfordern“ unter Neue Post. Wer den Link hat, lädt ohne Konto Dateien hoch; sie
-- landen als Neue Post bei der gewählten Person („an“).
--
-- Gespeichert ist nur der Hash des Schlüssels (SHA-256 über 256 Bit Zufall) und das Passwort mit scrypt. „dateien“
-- zählt die hochgeladenen Dateien; das Hochzählen prüft Ablauf, Widerruf und Höchstzahl in derselben Anweisung
-- (atomar, auch mit mehreren Prozessen). Wird die anlegende oder die empfangende Person gelöscht, ist der Link weg.
-- Teil der Sicherung (wie jede Tabelle), nicht des Vollexports (Hashes; was hochkam, steht in der Historie der Post).
--
-- Beim Update laufen alle offenen Migrationen in einer Transaktion: ausstehende Lesestand-Trigger (077) früherer
-- Migrationen erst auslösen (wie 107) – hier ändert sich keine dieser Tabellen, es schadet aber nicht.
SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand IMMEDIATE;

CREATE TABLE hochlade_links (
  id            uuid PRIMARY KEY,
  haushalt_id   uuid NOT NULL REFERENCES haushalte(id),
  titel         text NOT NULL,
  text          text NOT NULL DEFAULT '',
  an            uuid NOT NULL REFERENCES benutzer(id) ON DELETE CASCADE,
  schluessel    text NOT NULL UNIQUE,
  passwort      text,
  erstellt      timestamptz NOT NULL DEFAULT date_trunc('milliseconds', now()),
  erstellt_von  uuid NOT NULL REFERENCES benutzer(id) ON DELETE CASCADE,
  ablauf        timestamptz NOT NULL,
  max_dateien   integer NOT NULL CHECK (max_dateien BETWEEN 1 AND 50),
  dateien       integer NOT NULL DEFAULT 0 CHECK (dateien >= 0),
  zuletzt       timestamptz,
  widerrufen    timestamptz
);
CREATE INDEX hochlade_links_von_idx ON hochlade_links (haushalt_id, erstellt_von, erstellt);

SET CONSTRAINTS mappentypen_lesestand, pakete_lesestand, einstellungen_lesestand DEFERRED;
