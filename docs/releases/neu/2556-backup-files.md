art: patch
tipp: keiner – nichts Neues zu bedienen, die Sicherung schreibt nur ein gemeinsamer Teil

## Verbessert

- **„Prüfen“ liest die ganze Sicherung** (#2556): Unter „Werkbank → Sicherung“ vergleicht Ablago nicht mehr nur die Prüfsumme, sondern entschlüsselt die Sicherung dabei auch einmal bis zum Ende. So weißt du, dass sie sich mit deinem Schlüssel öffnen lässt. Bei großen Sicherungen dauert das etwas länger.

## Intern

- **Sicherungen mit dem gemeinsamen Teil aus basis-app** (#2556): Schreiben, Prüfen, Aufbewahrung und die ZIP zum Herunterladen kommen jetzt aus `@basis-app/server`. Dateien, Endung und Inhalt bleiben gleich, und Sicherungen älterer Versionen lassen sich wie bisher einspielen. Das Wiederherstellen selbst ist unverändert.
