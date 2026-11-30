art: patch

## Sicherheit

- **Prüfmuster rechnen nie lange** (#1315): Ein Prüfmuster an einem Textfeld oder für einen Code auf dem Dokument darf keine Rückverweise (`\1`) und keine Vorausschau oder Rückschau (`(?=…)`) mehr enthalten. Ablago lehnt solche Muster im Editor, in Mappentypen-Dateien und in Paketen ab; ein vorhandenes Muster dieser Art läuft nicht mehr. Für alle übrigen Muster wertet der Server bei zu viel Zurückgehen in linearer Zeit aus, auch bei mehreren Wiederholungen hintereinander.
- **Anmeldeschutz zählt nie unter null**: Nimmt Ablago einen Versuch zurück, der nicht mehr gezählt war, bleibt der Zähler bei 0.
