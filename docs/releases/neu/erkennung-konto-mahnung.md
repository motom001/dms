art: minor

## Neu

- **Konto bei Lastschrift und Überweisung** (#1904, #1731): Ablago findet das eigene Konto auch, wenn der Brief die IBAN nur gekürzt nennt („DE12 #### #### #### ##34 56“, auch mit `*`, `X` oder `•` und über einen Zeilenumbruch) – wenn genau ein Konto passt. Gehört eine Rechnung zu einem Vertrag (etwa über die Mandatsreferenz), schlägt Ablago das Konto vor, von dem der Vertrag abbucht (mit dem Paket Rechnungen und Bestellungen ab 1.9.0).
- **Steuernummer und Gläubiger-Id** (dms-registry #325): Mit dem Paket Basis ab 1.14.0 erkennt Ablago den Absender auch an diesen Nummern.
- **Mahnungen** (#1901): Steht „1. Mahnung“, „Zahlungserinnerung“ oder „Inkasso“ als Überschrift im Brief, schlägt Ablago die Mahnstufe vor (mit dem Paket Rechnungen und Bestellungen ab 1.9.1). Gibt es die gemahnte Rechnung desselben Ausstellers schon, bietet Ablago an, die Mahnung dorthin zu legen – auch ohne Rechnungsnummer, über den Betrag. Für Pakete neu: `erkennung.ueberschrift` an Auswahlfeldern (Entwicklerhandbuch, Pakete).
- **GiroCode** (#1900): Hat ein Paket wie *Barcodes* den QR-Code „per Bank-App einscannen“ gelesen, nimmt Ablago daraus den Betrag und „Bezahlt per: Überweisung“ (exakt), erkennt den Aussteller an der IBAN im Code und die Rechnungsnummer aus dem Verwendungszweck, wenn sonst keine dasteht.
- **Datum auf Knick** (#1898): Steht hinter „Rechnungsdatum“ oder „Datum“ ein schlecht gelesenes Datum wie „14.0e.202s“, schlägt Ablago es trotzdem vor (als unsicher, zum Prüfen).
- **Pakete: `vorbelegen` bei mehreren Zielen**: Die Paketprüfung verlangt das Quellfeld nicht mehr in jedem Zieltyp, sondern wie beim Anlegen eines Mappentyps in mindestens einem (etwa Rechnung → Vertrag oder Bestellung).
