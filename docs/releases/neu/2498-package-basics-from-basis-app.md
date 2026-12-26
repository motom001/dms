art: patch

## Intern

- **Signatur, Download und Archiv der Paketverwaltung aus basis-app** (#2498): Die Signatur eines Katalogs prüft, Kataloge und Pakete lädt und Paketarchive liest jetzt der gemeinsame Code aus `@basis-app/packages`. Grenzen, Regeln und Meldungen bleiben gleich, veröffentlichte Pakete gehen unverändert weiter. Neu ist nur: Antwortet ein Server nicht oder lädt er zu lange, nennt die Meldung seine Adresse.
