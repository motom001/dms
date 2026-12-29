art: patch
tipp: keiner – nichts zu bedienen

## Intern

- **Wiederherstellen aus der gemeinsamen Basis** (#2701): Ablago spielt Sicherungen mit `@basis-app/server` und `@basis-app/postgres` ein. Ablauf, Meldungen und Sicherungsdateien bleiben gleich, ältere Sicherungen lassen sich weiter einspielen. Scheitert der letzte Schritt, gelten Datenbank und Schlüsseldatei wieder wie vorher.
