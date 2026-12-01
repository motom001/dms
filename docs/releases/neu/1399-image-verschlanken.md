art: patch

## Verbessert

- **Schlankeres Image** (#1399): Ablagos Source-Maps kommen ohne eingebetteten Quelltext, und aus den Abhängigkeiten fällt weg, was zur Laufzeit nie geladen wird (Browser-Bündel von pdf-lib, Typdeklarationen, Source-Maps). Fehlermeldungen im Protokoll nennen weiter Datei und Zeile. Ein Update lädt dadurch weniger herunter.
