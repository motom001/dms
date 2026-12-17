art: minor

## Neu

- **Behandlungsfall vorschlagen** (#1902): Eine Rechnung von einer Praxis bekommt unter *Gehört zu* den offenen Behandlungsfall bei dieser Praxis vorgeschlagen – nur die Fälle der Person, die als „Patient: …“ oder im Anschriftfeld steht, abgeschlossene nur, wenn das Rechnungsdatum in ihren Zeitraum fällt (Altakten). Eine bekannte Therapienummer im Brief geht vor. Es bleibt ein Vorschlag mit niedriger Sicherheit, den du bestätigst. Der Patient zählt nie als Rechnungssteller.

## Für Entwickler

- **Gehört zu für Entwickler** (#1902): Neues Modul `server/src/erkennung/gehoert-zu.ts`: Verweisfelder auf Mappentypen mit einer Auswahl `status` (mit einer Option wie „abgeschlossen“) bekommen eine Mappe vorgeschlagen, die auf den erkannten Aussteller („von“) zeigt. Beginn und Ende aus `datumsPaare`, sonst aus den Datumsfeldern. `personenZone` und `ohnePatientenzeilen` in `shared/src/erkennung/anschrift.ts`.
