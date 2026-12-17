-- Meine Geräte (#1921, #1922): Schlüssel-Stufe „Post einliefern“ (nur Mail-Dateien als Post anlegen und den Stand der
-- selbst eingelieferten Post lesen) und Schlüssel, die zu einem verbundenen Gerät gehören (geraet = Kennung aus
-- shared/src/geraete.ts, sonst NULL). Je Gerät nur die grobe Herkunft (heimnetz/aussen): die der Kopplung und die der
-- letzten Anfrage, keine Adresse. Beim Trennen fällt alles mit dem Schlüssel weg.
ALTER TABLE api_schluessel DROP CONSTRAINT IF EXISTS api_schluessel_recht_check;
ALTER TABLE api_schluessel ADD CONSTRAINT api_schluessel_recht_check
  CHECK (recht IN ('lesen', 'schreiben', 'zaehler', 'betrieb', 'einliefern'));
ALTER TABLE api_schluessel ADD COLUMN geraet text;
ALTER TABLE api_schluessel ADD COLUMN herkunft_erst text CHECK (herkunft_erst IN ('heimnetz', 'aussen'));
ALTER TABLE api_schluessel ADD COLUMN herkunft_zuletzt text CHECK (herkunft_zuletzt IN ('heimnetz', 'aussen'));
