-- „Zum Nachsehen“: Dokumente, die Ablago von sich aus benannt hat (#2608). Auch `paket` (#2389) fehlte in der Prüfung,
-- diese Einträge gingen bisher verloren.
ALTER TABLE nachsehen DROP CONSTRAINT nachsehen_art_check;
ALTER TABLE nachsehen ADD CONSTRAINT nachsehen_art_check CHECK (art IN ('zugeordnet', 'angelegt', 'ausgefuellt', 'benannt', 'paket'));
