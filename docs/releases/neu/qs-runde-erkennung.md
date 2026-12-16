art: minor

## Verbessert

- **Skonto ist der Abzug** (#2011): „Zahlbar bis … mit 2 % Skonto (569,07 €)“ nennt den Zahlbetrag – „Aus Dokument ausfüllen“ schlägt jetzt die Differenz zum Gesamtbetrag vor (11,61 €), statt den Zahlbetrag als Skonto. Steht nur „3 % Skonto“ da, rechnet Ablago den Abzug vom Gesamtbetrag; mehr als 10 % gilt nicht als Skonto.
- **Kein Raten, wenn das Paket sagt, wo der Wert steht** (#2009): Hat ein Datums-, Zeitraum- oder Prozentfeld Erkennungswörter aus seinem Paket („arbeitsunfähig seit“, „mit einer Frist von“) und stehen sie nicht im Dokument, bleibt das Feld leer – statt des Datums des Schreibens oder des erstbesten Zeitraums („30 Tage nach Zugang fällig“ ist keine Kündigungsfrist). Das Datum des Schreibens bekommt dann ein anderes Datumsfeld ohne eigene Wörter, etwa „Ausgestellt am“.
- **Angekreuzt zählt** (#2009): Bei Auswahlfeldern zählt eine Option mit leerem Kästchen davor nicht mehr – „☐ Erstbescheinigung ☒ Folgebescheinigung“ ergibt Folgebescheinigung.
- **Nummern mit Leerzeichen** (#2010): Hinter den Erkennungswörtern eines Pakets liest Ablago Kennzeichen („AF-MW 714“), Registernummern („G 214/2010“) und Versicherungsnummern („99 220481 W 999“) ganz – passend zu Muster und Länge des Felds.
- **Prüfstand: Monatsdaten** (#2010): Felder mit Genauigkeit Monat („Nächste HU“) vergleicht der Prüfstand nach Jahr und Monat – Ablago speichert den Monatsletzten, der Demo-Satz oft den Ersten. Bisher zählten alle 13 HU-Termine als falsch.
