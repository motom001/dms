-- Herkunft eines Benutzers: Wer sich über einen Anbieter (OpenID Connect) anmeldet, wird an dessen fester Kennung erkannt
-- (Aussteller und `sub`), nicht mehr an der E-Mail-Adresse. NULL = lokaler Benutzer.
-- anbieter_frei_bis: Die Verwaltung erlaubt, das Konto bei der nächsten Anmeldung über den Anbieter ohne Passwort zu verknüpfen.
ALTER TABLE benutzer ADD COLUMN anbieter_aussteller text;
ALTER TABLE benutzer ADD COLUMN anbieter_kennung text;
ALTER TABLE benutzer ADD COLUMN anbieter_seit timestamptz;
ALTER TABLE benutzer ADD COLUMN anbieter_frei_bis timestamptz;
ALTER TABLE benutzer ADD CONSTRAINT benutzer_anbieter_ganz CHECK (num_nonnulls(anbieter_aussteller, anbieter_kennung, anbieter_seit) IN (0, 3));
CREATE UNIQUE INDEX benutzer_anbieter_uq ON benutzer (haushalt_id, anbieter_aussteller, anbieter_kennung) WHERE anbieter_kennung IS NOT NULL;
