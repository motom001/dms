-- Profilbilder (#431): je Person höchstens ein kleines Bild (PNG, JPEG oder WebP, ohne Metadaten). Nicht versioniert:
-- Austauschen ersetzt, Entfernen löscht endgültig; fällt die Person weg, fällt das Bild mit. Die Kennung des Stands
-- (stand) macht die Adresse des Bilds bei jedem Wechsel neu, damit der Browser kein altes aus dem Zwischenspeicher zeigt.
CREATE TABLE profilbilder (
  benutzer_id uuid PRIMARY KEY REFERENCES benutzer(id) ON DELETE CASCADE,
  bild        bytea NOT NULL,
  art         text NOT NULL CHECK (art IN ('image/png', 'image/jpeg', 'image/webp')),
  quelle      text NOT NULL CHECK (quelle IN ('eigen', 'anbieter', 'verwaltung')),
  stand       text NOT NULL,
  geaendert   timestamptz NOT NULL DEFAULT now()
);
