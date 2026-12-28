# Sprache und Region

**Werkbank → Einstellungen → Sprache und Region** legt an einer Stelle fest, wo deine Ablage zu Hause ist und in welchen Sprachen sie spricht. Die Seite hat zwei Abschnitte: **Region**, beschrieben auf dieser Seite, und **[Sprachen](sprachen.md)**, sichtbar ab der Stufe *Haushalt*.

Nach der Region richten sich:

- die **Feiertage** im Kalender und bei der [Täglichen Zusammenfassung](aufgaben.md#tagliche-zusammenfassung),
- „**heute**“ – bei Fristen, Vorlaufzeiten, Filtern wie „angelegt heute“, Nummernkreisen mit Jahr und Aufbewahrungsfristen,
- alle **Uhrzeiten**: Tägliche Zusammenfassung, Automatisierungen mit „Datum erreicht“ und Zeitplänen, Sicherungen, Datumsangaben in E-Mails, Auskünften, Stempeln und Exporten – und das Datum neuer Post aus dem Postfach (eine Mail um 00:30 gehört zu diesem Tag, nicht zum Vortag).

## Einstellungen

- **Land** – jedes Land ist wählbar, Vorgabe ist Deutschland. Tippe den Namen in deiner Sprache, auf Englisch oder in der Landessprache. Danach richten sich Regionen und Feiertage und welche [Pakete](pakete.md#pakete-fuer-andere-laender) Ablago empfiehlt. Wechselst du das Land, wählst du die Region neu. Die Standard-Ländervorwahl wechselt mit, wenn du keine eigene eingetragen hast. Sprache, Zeitzone und die übrigen Formate bleiben, wie sie sind.
- **Pakete für dein Land** – darunter steht nach dem Speichern, was für das Land noch fehlt, etwa „Region Österreich“, und welche Teile für ein anderes Land gemacht sind. Ein Klick führt zum Paket. In Deutschland steht dort meist nichts.
- **Bundesland**, in anderen Ländern **Region** – für die gesetzlichen Feiertage. Die deutschen berechnet Ablago selbst: die bundesweiten und die landesweiten des gewählten Landes, Ostern und die davon abhängigen Tage nach der Gaußschen Osterformel. Feiertage, die nur in einzelnen Gemeinden gelten – etwa Mariä Himmelfahrt in Teilen Bayerns oder das Augsburger Friedensfest –, und einmalige Feiertage fehlen. *Keins – ohne Feiertage* schaltet sie ab.
- **Zeitzone** – Vorgabe *Europe/Berlin*. Zur Auswahl stehen die gängigen Zeitzonen Europas und einige weitere.

Unter den Einstellungen siehst du die **Feiertage des laufenden Jahres**, wie sie gespeichert sind.

**Feiertage aus einem Paket**: Ist ein Regionspaket für das Land installiert (etwa „Region Deutschland“), nimmt Ablago dessen Feiertage und dessen Liste der Bundesländer; unter der Vorschau steht dann *Die Feiertage kommen aus dem Paket „…“*. Sonst steht dort, dass Ablago sie selbst berechnet.

**Andere Länder als Deutschland** bekommen Regionen und Feiertage nur aus einem Regionspaket. Gibt es für dein Land keines, sagt Ablago das unter dem Land und berücksichtigt keine Feiertage; alles andere funktioniert wie sonst. Hat ein Land in seinem Paket keine Regionen, gelten die Feiertage im ganzen Land.

**Region Deutschland**: Dein Bundesland bleibt beim Installieren erhalten – du musst nichts neu einstellen. „Region Deutschland“ liegt Ablago bei; ob Ablago es anbietet oder selbst installiert, richtet sich nach [Was Ablago darf](was-ablago-darf.md#region-deutschland).

## Formate

Unter **Formate** stellst du ein, wie Ablago Daten zeigt. *Wie die Sprache* richtet sich nach der Sprache der Oberfläche; eine eigene Wahl gilt für alle. **Gespeicherte Werte ändern sich dabei nicht** – nur, wie sie erscheinen.

- **Datum** – für Daten in Ziffern: TT.MM.JJJJ, JJJJ-MM-TT, TT/MM/JJJJ oder MM/TT/JJJJ. Ausgeschriebene Daten („24. November 2026“) bleiben in der Sprache.
- **Uhrzeit** – 24 oder 12 Stunden.
- **Zahlen** – Tausender- und Dezimalzeichen (1.234,56 · 1,234.56 · 1 234,56 · 1’234.56); **Währung** vor oder hinter dem Betrag.
- **Standardwährung** – für neue Betragsfelder ohne eigene Währung (Vorgabe EUR).
- **Telefonnummern** – *kanonisch* „+49 (351) 1234567“, *DIN 5008 international* „+49 351 1234567“ oder *DIN 5008 national* „0351 1234567“ (Vorgabe). Nummern aus einem anderen Land stehen immer international da. Eine Durchwahl mit Bindestrich bleibt eine Durchwahl: „0351 12345-67“. Eine Eingabe, die Ablago nicht als Nummer erkennt, steht da, wie sie eingegeben ist, mit dem Hinweis *nicht als Telefonnummer erkannt*. Gilt für Textfelder mit Format *Telefon*; der Link zum Anrufen wählt die Nummer mit Ländervorwahl.
- **Standard-Ländervorwahl** – für Nummern ohne Ländervorwahl, z. B. 49.
- **Wochenbeginn** – Montag, Sonntag oder Samstag: Damit beginnen die Wochen in der Kalenderauswahl und in *Zu erledigen → Monat und Jahr*. Die Kalenderwoche zählt weiter nach ISO (ab Montag).
- **Arbeitstage** – frei wählbar (Mo–Fr, Mo–Sa, Mo–So oder einzelne Tage). Die übrigen Tage sind im Kalender grau.

Die **Vorschau** zeigt Beispielwerte schon vor dem Speichern.

**Suche nach Telefonnummern:** Eine Nummer findest du in jeder Schreibweise – „0351 1234567“ findet auch „(0351) 123 45 67“ und „+49 351 1234567“, eine Rufnummer ohne Vorwahl („1234567“) jede Nummer, die sie enthält.

## Gut zu wissen

- Eine neue Installation steht auf *Deutschland · ohne Bundesland · Europe/Berlin*. Der Einrichtungsassistent fragt im [ersten Schritt](installation.md#sprache) nach dem Land und unter „Optionales“ nach dem Bundesland.
- Mit mehreren Servern gilt eine Änderung sofort an dem Server, an dem du speicherst, und an den anderen spätestens nach einer Minute.
- Die Einstellung steht in der Datenbank und ist damit in jeder [Sicherung](sicherung.md). Der [Vollexport](export.md) legt sie als `struktur/region.json` ab, die [Schnittstelle](api.md) liefert sie lesend unter `GET /api/v1/region`.
- Datum, Zahlen und Beträge folgen den Formaten in Feldern, Titeln, Listen, E-Mails und Uhrzeiten der Oberfläche. Einzelne Stellen (etwa Tagesüberschriften im Kalender) zeigen ausgeschriebene Daten weiter in der Sprache.
- Wechselst du die Zeitzone, rechnet Ablago ab dann in der neuen. Schon angelegte Fristen behalten ihr Datum; Uhrzeiten, die schon vergangen sind, holt Ablago nicht nach.
