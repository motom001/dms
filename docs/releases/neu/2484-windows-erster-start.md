art: minor
tipp: keiner – betrifft nur den Start unter Windows und zeigt sich dort von selbst

## Verbessert

- **Windows: Du siehst, was beim Start passiert** (#2484): Nach der Installation und beim Klick auf das Ablago-Symbol öffnet sich sofort der Browser. Die Seite zeigt, wie weit Ablago ist, und geht danach von selbst weiter. Startet Ablago bei der Anmeldung an Windows, bleibt der Browser zu, bis du es öffnest.
- **Windows: Übersicht ohne unpassende Hinweise** (#2484): Nutzt nur dein Windows-Benutzer Ablago, erinnert die Werkbank nicht mehr an E-Mail-Versand, Adresse, eine zweite Person und die Variable `ABLAGO_DATABASE_URL`.

## Behoben

- **Windows: Einrichtung beginnt bei Schritt 1** (#2484): Bisher landete der erste Start gleich beim letzten Schritt, mit einer Rückfrage zum Verwaltungsmodus davor. Jetzt wählst du Sprache, Name der Ablage, Nutzung und Pakete wie auf dem NAS; „Code“, „Datenbank“ und „Dein Konto“ entfallen.
- **Bestand zählt nur deine Mappen** (#2484): Rollen und Benutzer, die Ablago selbst als Mappen führt, zählen in der Übersicht nicht mehr mit.
- **Konto ohne E-Mail-Adresse** (#2484): In der Mappe des Benutzers bleibt das Feld leer, statt eine Adresse wie „konto-…@konto.invalid“ zu zeigen.
- **Windows: Start bei belegtem Port der Datenbank** (#2484): Weicht die mitgelieferte Datenbank auf einen anderen Port aus, findet Ablago sie wieder.
