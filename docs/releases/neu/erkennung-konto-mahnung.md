art: minor

## Neu

- **Konto bei Lastschrift und Überweisung** (#1904, #1731): Ablago findet das eigene Konto auch, wenn der Brief die IBAN nur gekürzt nennt („DE12 #### #### #### ##34 56“, auch mit `*`, `X` oder `•` und über einen Zeilenumbruch) – wenn genau ein Konto passt. Gehört eine Rechnung zu einem Vertrag (etwa über die Mandatsreferenz), schlägt Ablago das Konto vor, von dem der Vertrag abbucht (mit dem Paket Rechnungen und Bestellungen ab 1.9.0).
- **Steuernummer und Gläubiger-Id** (dms-registry #325): Mit dem Paket Basis ab 1.14.0 erkennt Ablago den Absender auch an diesen Nummern.
- **Mahnungen** (#1901): Steht „1. Mahnung“, „Zahlungserinnerung“ oder „Inkasso“ als Überschrift im Brief, schlägt Ablago die Mahnstufe vor (mit dem Paket Rechnungen und Bestellungen ab 1.9.1). Gibt es die gemahnte Rechnung desselben Ausstellers schon, bietet Ablago an, die Mahnung dorthin zu legen – auch ohne Rechnungsnummer, über den Betrag. Für Pakete neu: `erkennung.ueberschrift` an Auswahlfeldern (Entwicklerhandbuch, Pakete).
