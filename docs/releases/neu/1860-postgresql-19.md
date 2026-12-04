art: patch

## Verbessert

- **PostgreSQL 19 geprüft** (#1860): Wer die Datenbank selbst betreibt, kann PostgreSQL 19 nutzen – die automatischen Tests laufen jetzt auch damit, der Hinweis „noch nicht geprüft“ im Protokoll entfällt. Vorlagen, App im TrueNAS-Katalog und dms-komplett bleiben bei PostgreSQL 18; an bestehenden Installationen ändert sich nichts.
