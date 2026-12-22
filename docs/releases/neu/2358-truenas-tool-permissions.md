art: patch

## Behoben

- **Texterkennung und Trennblatt laufen in der TrueNAS-App** (#2358): Dort scheiterten sie und andere Dokumentwerkzeuge mit „Permission denied“, weil der gemeinsame Arbeitsordner mit den knappen Rechten der App die falsche Gruppe vererbte. Nach dem Update genügt es, die Texterkennung am Dokument neu zu starten.
