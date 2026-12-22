art: minor

## Neu

- **Archivnummer schlägt den Ablageort vor** (#2283): Am Ablageort steht, welche Nummern dort liegen – ein ganzer Nummernkreis oder ein Bereich wie A-000100 bis A-000180. Hat ein Dokument eine Nummer daraus, trägt Ablago den Ort beim Übernehmen als Vorschlag ein; ohne Archivnummer hilft, wo Papier vom selben Absender zuletzt lag. Bereiche dürfen sich nicht überschneiden. Braucht das Paket Basis ab 1.15.0.
- **Aufkleber für weitere Nummernkreise** (#2283): Kreise, die kein Feld nutzt, drucken jetzt auch Aufkleber. Reicht ein Bogen über das Ende eines Ablageorts hinaus, sagt Ablago es vorher und legt auf Wunsch den nächsten Ort an.
- **Trennblätter aus Ablago drucken** (dms-registry #151): Pakete können Blätter zum Ausdrucken mitbringen, die den gespeicherten Barcode tragen. Den Anfang macht das Paket Trennblatt ab 1.4.0, mit dem Knopf „Trennblätter drucken“ neben den Barcodes.
- **Ausprobieren mit Seitenbildern** (#1275): Beim Ausprobieren sehen Pakete jetzt auch die Seiten und die Textebene der Probedatei. So zeigen Trennblatt ab 1.4.0 und PDF/A ab 1.6.0, was sie mit einer Datei täten.

## Behoben

- **Ausprobieren ohne offene Änderungen** (#1275): Ohne Entwurf im Formular rechnete das Ausprobieren mit leeren statt mit den gespeicherten Einstellungen und meldete teils fehlende Pflichtfelder.
