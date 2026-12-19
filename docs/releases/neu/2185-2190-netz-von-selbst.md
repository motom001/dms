art: minor

## Neu

- **Dienste im Netz von selbst** (#2185): Steht „Was Ablago darf“ auf „Auch Helfer, die Dienste im Netz nutzen“ und „Alles erledigen, ich prüfe danach“, holt Ablago Daten, die ein Paket zu einem Code auf dem Dokument anbietet, nach dem Zuordnen oder Anlegen einmal selbst – etwa beim KBA den Prüfbericht zum QR-Code einer Hauptuntersuchung. Die Werte kommen in leere Felder und ersetzen nur, was Ablago eben selbst gelesen hat; fehlt für einen Verweis die Mappe (etwa die Prüfstelle), legt Ablago sie an. Alles steht unter „Zum Nachsehen“ mit Rückgängig, jeder Abruf unter Externe Dienste. Ausgenommene Mappentypen bleiben außen vor, bei „Erkennen und vorlegen“ bleibt es beim Knopf.
- **Verweise über den Namen** (dms-registry #366): Liefert ein Paket für einen Verweis einen Namen, findet Ablago auch eine Organisation, deren Name nur ein Teil davon ist („Prüfstelle Musterstadt“ in „Prüfstelle Musterstadt GmbH“) – passt genau eine.

## Behoben

- **Ein nie angefasster Haken zählt als leer** (#2190): Ja/Nein-Felder unterscheiden jetzt „nie gesetzt“ von „nein“. Erkennung, „Alles erledigen“ und Pakete füllen einen unberührten Haken wie jedes leere Feld, etwa „Prüfplakette zugeteilt“ beim KBA-Abruf. Gespeichertes „Nein“ bleibt, wie es ist.
