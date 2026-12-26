art: patch
tipp: keiner – dieselben Schritte und Fragen, nur die Gestaltung ist etwas ruhiger

## Verbessert

- **Einrichtungsassistent am Handy übersichtlicher** (#2563): Die Schrittleiste bricht Namen nicht mehr mitten im Wort um, die Seite nutzt die ganze Breite, und „Zurück“ und „Weiter“ sind gut zu treffen. Schritte, Fragen und Konfigurationsdateien bleiben, wie sie sind.

## Intern

- **Assistent aus der gemeinsamen Basis** (#2563): Rahmen, Schrittleiste, Zusammenfassung, Fortschritt und allgemeine Schritte kommen aus `@basis-app/ui`; Ablagos eigene Schritte bleiben hier. Eine Einrichtung, die vor dem Update begonnen wurde, geht mit ihren Antworten weiter.
