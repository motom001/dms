art: minor

## Neu

- **Schlüssel „Betriebszustand“ für Home Assistant und Monitoring** (#1822): Wer in der Werkbank etwas verwaltet, legt unter *Mein Konto → Schnittstellen* einen Schlüssel an, der nur eines darf: abrufen, welche Version von Ablago und welche Pakete installiert sind, wie es um die Sicherung steht und welche Warnungen die Übersicht der Werkbank zeigt, als Codes ohne Text (`GET /api/v1/betrieb/zustand`). Er sieht nur die Bereiche, die die Person gerade verwaltet, ändert nichts und lässt sich nur mit frischer Anmeldung anlegen. Ablago baut dafür keine Verbindung nach außen auf: Ob es neue Versionen gibt, fragt Home Assistant selbst nach. Damit zeigt die Home-Assistant-Integration das Gerät *Ablago · System*.
