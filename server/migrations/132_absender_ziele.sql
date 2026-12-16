-- Wohin die Post eines Absenders ging (#2013): je zugeordneter Post der eindeutig erkannte Absender und die Zielmappe.
-- Bisher stand das nur an der Post selbst (Erkennung und Feld „Bezug“) – beim „Übernehmen“ wird die Post aufgelöst, und
-- mit ihr fiel weg, wohin sie ging. Damit lernte die Erkennung im Alltag nichts: weder „Absender“ bei „Wohin gehört
-- das?“ (#1680) noch „frühere Post dieses Absenders“ bei den Zielvorschlägen.
-- post_id ohne Verweis: Die Post darf aufgelöst sein. Fällt der Absender oder die Zielmappe weg, fällt der Eintrag mit.
-- Nur Kennungen, keine Inhalte. Nicht im Vollexport (abgeleitet aus Zuordnungen, steht in deren Historie).
CREATE TABLE absender_ziele (
  haushalt_id uuid NOT NULL,
  absender_id uuid NOT NULL REFERENCES mappen(id) ON DELETE CASCADE,
  post_id     uuid NOT NULL,
  ziel_id     uuid NOT NULL REFERENCES mappen(id) ON DELETE CASCADE,
  zeit        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (haushalt_id, post_id, ziel_id)
);
CREATE INDEX absender_ziele_absender ON absender_ziele (haushalt_id, absender_id, zeit DESC);
