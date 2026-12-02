-- Schlüssel-Stufe „Betriebszustand“ (#1822): darf nur GET /api/v1/betrieb/zustand aufrufen (Version, Pakete,
-- Sicherung und Warnungen als Codes). Anlegen nur, wer verwaltet, und mit frischer Anmeldung (prüft der Server).
ALTER TABLE api_schluessel DROP CONSTRAINT IF EXISTS api_schluessel_recht_check;
ALTER TABLE api_schluessel ADD CONSTRAINT api_schluessel_recht_check CHECK (recht IN ('lesen', 'schreiben', 'zaehler', 'betrieb'));
