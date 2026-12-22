-- Art des Briefs am Gedächtnis je Absender (#2013): der Mappentyp, nach dem der Text der Post aussah – nicht, wohin sie
-- ging. Derselbe Absender schickt Rechnungen, Verträge und Bescheide; „Wohin gehört das?“ vergleicht einen Brief deshalb
-- nur mit früheren Briefen derselben Art. NULL: Der Text sprach für keinen Typ, oder der Eintrag ist von früher.
-- Nur eine Kennung ohne Verweis: Gibt es den Mappentyp nicht mehr, passt einfach nichts mehr dazu.
ALTER TABLE absender_ziele ADD COLUMN briefart uuid;
