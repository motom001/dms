-- Lange Datenbankzugriffe (#2316): womit die Anfrage angemeldet war – Sitzung einer Person („person“) oder
-- API-Schlüssel („schluessel“); leer ohne Anmeldung, außerhalb einer Anfrage und bei Einträgen von vorher.
ALTER TABLE langlaeufer ADD COLUMN IF NOT EXISTS zugang text NOT NULL DEFAULT '';
