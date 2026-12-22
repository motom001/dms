art: minor

## Neu

- **Dokumente je Sprache sehen** (#2346): Unter Werkbank → Pakete → Text aus PDF und Texterkennung → Erkannte Sprachen zeigt ein Klick auf die Sprache, welche Dokumente gemeint sind. So siehst du, ob sich eine vorgeschlagene Zusatzsprache lohnt.

- **Schlechten Text vom Scanner liest Ablago neu** (#2335): Steht im PDF nur fehlerhafter Text des Scanners („lhre“ statt „Ihre“), liest das Paket Texterkennung diese Seiten selbst neu, und der bessere Text bleibt. Was schon in Neue Post liegt, prüft Ablago einmal im Hintergrund. PDFs aus Programmen bleiben unberührt.

- **Standardbriefe sicher erkennen** (#2331): Pakete können verbreitete Briefe wie den Rentenbescheid genau beschreiben. Passt die Beschreibung, ist der Vorschlag *sicher*, auch beim ersten Brief ohne passende Mappe, und Datum, Betrag und Nummer sind ausgefüllt. Die Beschreibungen kommen mit den nächsten Paket-Updates.

## Behoben

- **„Neu starten“ liest Scans wirklich neu** (#2345): Lief Ablago mit mehreren Prozessen, ging der Wunsch „neu lesen“ oft verloren, und der Text aus dem Scanner blieb stehen. Dasselbe galt für „Neu erzeugen“ am Dokument und nach einem Neustart von Ablago.
- **Deutsche Briefe gelten nicht mehr als Portugiesisch oder Polnisch** (#2346): Einzelne Buchstaben, die ein Scanner aus Lochung, Falz und Rand liest, zählen nicht mehr als Wörter. Ablago prüft die erkannten Fremdsprachen deiner Dokumente nach dem Update einmal selbst; die Suche nimmt danach die richtigen Wortstämme.
