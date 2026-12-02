art: patch

## Behoben

- **Schnittstellenbeschreibung gültig** (#1841): In der OpenAPI-Beschreibung von `/api/v1` war der Pfadparameter `feld` bei „Zeilen einer Tabelle an einer Mappe“ nicht als Pflicht markiert. Werkzeuge wie Code-Generatoren oder Scanner lehnten die Beschreibung deshalb als ungültig ab. Gefunden hat das der neue Web-Scanner.

## Geändert

- **Web-Scanner vor jedem Release** (#1841): Bevor ein Release erscheint, prüft OWASP ZAP das frisch gebaute Image im laufenden Betrieb, angemeldet und mit Beispieldaten. Bleiben ernste Funde übrig, erscheint das Release nicht.
