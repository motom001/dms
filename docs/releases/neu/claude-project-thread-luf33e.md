art: patch

## Sicherheit

- **Prüfmuster rechnen nie lange** (#1315): Ein Prüfmuster an einem Textfeld oder für einen Code auf dem Dokument darf keine Rückverweise (`\1`) und keine Vorausschau oder Rückschau (`(?=…)`) mehr enthalten. Ablago lehnt solche Muster im Editor, in Mappentypen-Dateien und in Paketen ab; ein vorhandenes Muster dieser Art läuft nicht mehr. Für alle übrigen Muster wertet der Server bei zu viel Zurückgehen in linearer Zeit aus, auch bei mehreren Wiederholungen hintereinander.
- **Anmeldeschutz zählt nie unter null**: Nimmt Ablago einen Versuch zurück, der nicht mehr gezählt war, bleibt der Zähler bei 0.
- **Anmeldeschutz lockern nur mit frischer Anmeldung**: Wer im Anmeldeschutz mehr Fehlversuche erlaubt, kürzer sperrt, eine Ausnahme hinzufügt oder die Meldungen abschaltet, bestätigt vorher das Passwort. Verschärfen und Entsperren gehen wie bisher ohne.
- **Dienste im Netz: „Alle Bereiche erlauben“ nur mit frischer Anmeldung**, wie das Freigeben von Zielen nach außen.
- **Kopien in eine andere Mappe gelten als Mitnehmen**: Zusammenfügen und Leistungen, die ein Dokument in eine andere Mappe legen, verlangen an der Quelle das Recht E. Hat der Mappentyp der Quelle einen Pflicht-Stempel, geht die Kopie nur in eine Mappe vom selben Typ.
- **Aufträge im Hintergrund mit den Rechten von jetzt**: Ein Auftrag läuft mit dem Verwaltungsrecht nur, wenn die Person es beim Ausführen noch hat; ist ihr Konto nicht mehr aktiv, schlägt er fehl.
