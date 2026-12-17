# Was Ablago verkraftet

Alle Messergebnisse im Verlauf – Lasttest und Oberfläche – stehen gesammelt unter [So prüft Ablago sich selbst](selbstpruefung.md#messergebnisse); hier die vollständigen Tabellen des Lasttests je Gerät.

Gemessen mit dem [Lasttest](lasttest.md) in drei Stufen: **klein** (Haushalt, 25 gleichzeitige Anfragen, 5.000 Mappen), **mittel** (Kleinbetrieb, 100 gleichzeitig mit Export nebenher, 50.000 Mappen) und **groß** (Last steigern bis zur Grenze, 200.000 Mappen). Die Spalten zeigen p95 – 95 % der Antworten waren schneller – und bei groß die Grenze in gleichzeitigen Anfragen, bei der 95 % der Antworten noch unter 3 s blieben.

Jede Stufe misst zusätzlich **mit Speichern** (gleiche Last, rund 10 % schreibende Anfragen) und es gibt die Stufe **extrem** (wie groß, mit 500.000 oder 1 Million Mappen). Die bisherigen Spalten messen genau wie vorher und bleiben mit den älteren Zeilen vergleichbar; die neuen Werte stehen in einer eigenen Tabelle darunter. Ältere Messungen haben dort keine Zeile.

Die Zeilen „GitHub-Rechner“ misst das Projekt jede Woche auf den Rechnern von GitHub (Workflow *Lasttest*); dort laufen Ablago, PostgreSQL und der Lasttest auf demselben Rechner. Die übrigen Zeilen sind Meldungen von Betreibern – gesammelt in der Kategorie [Messergebnisse](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results) und in [eigenen Meldungen](https://github.com/motom001/dms/issues?q=label%3Amessergebnis-lasttest), jede mit Version und Datum, denn neue Versionen können schneller oder langsamer sein.

Auf welchen Geräten das Projekt Ablago selbst prüft – und bis wann voraussichtlich –, zeigt das Installationshandbuch unter [Geprüfte Plattformen](https://help.ablago.app/installieren/aktuell/plattformen/).

| Gerät | CPU / Kerne | RAM | Speicher | Image | Ablago | klein p95 | mittel p95 | groß: Grenze | Stand |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | --- |
| GitHub-Rechner (ubuntu-latest) | 4 Kerne (x64) | 16 GB | SSD | ohne Container, PostgreSQL 17 daneben | 0.146.0 | 60 ms | 586 ms | 200 (136/s, p95 2,8 s) | 03.11.2026 |
| UGREEN DXP4800 Plus (Maintainer) | Intel Pentium Gold 8505, 6 Kerne (x64) | 15,4 GB | SSD | dms-komplett | 0.153.0 | 76 ms | 423 ms | 225 (157/s, p95 2,6 s) | 03.11.2026 |
| GitHub-Rechner (ubuntu-latest) | 4 Kerne (x64) | 16 GB | SSD | ohne Container, PostgreSQL 17 daneben | 0.139.0 | 95 ms | 2.384 ms | unter 25 (p95 3,2 s bei 25) | 02.11.2026, erster Lauf, vor dem Beschleunigen |

**Mit Speichern und extrem** – p95 der Durchgänge „+ Speichern“, in Klammern p95 nur der schreibenden Anfragen; bei extrem die Grenze, die Dauer des Anlegens der Lasttest-Daten und die Größe der Datenbank:

| Gerät | Ablago | klein + Speichern p95 | mittel + Speichern p95 | groß + Speichern p95 (bei Grenze) | extrem 500.000: Grenze | extrem 1 Mio.: Grenze | Stand |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| GitHub-Rechner (ubuntu-latest) | – | noch nicht gemessen | | | | | |

Du hast selbst gemessen? [Lasttest selbst durchführen](lasttest.md) beschreibt, wie es geht. Den Ergebnisblock stellst du in die Kategorie [Messergebnisse](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results) – am einfachsten mit dem Formular [Messergebnis Lasttest](https://github.com/motom001/dms/discussions/new?category=messergebnisse-load-test-results). Das Projekt trägt die Meldungen hier ein.

**Wie viel Arbeitsspeicher?** Entscheidend für die Wahl des Geräts ist, was der **ganze Container** braucht – im Ergebnis die Zeile *Arbeitsspeicher Container höchstens*, nicht nur *Ablago höchstens*. Auf dem NAS des Projekts (UGREEN DXP4800 Plus, `dms-komplett`, 200.000 Mappen) brauchte Ablago selbst höchstens rund 1 GB, die Docker-Oberfläche zeigte für den Container knapp 2 GB. Als Faustregel: Für einen Haushalt reicht ein Gerät mit **2 GB** frei für den Container, für einen Kleinbetrieb oder sehr viele Mappen plane **4 GB** ein. Ein Teil davon ist Dateizwischenspeicher, den das System bei Bedarf zurückgibt.

**Ein oder zwei Prozesse?** Beide Images nutzen von selbst zwei [Prozesse](technik.md#mehrere-prozesse), wenn der Container mindestens 4 Kerne und 8 GB darf. Auf dem NAS des Maintainers (UGREEN DXP4800 Plus, 6 Threads, 16 GB, Ablago 0.287.0, 15.11.2026) mit einem bzw. zwei Prozessen: klein p95 90 bzw. 66 ms (497 bzw. 697 Anfragen je Sekunde), mittel p95 408 bzw. 285 ms (426 bzw. 605 je Sekunde), Belastungsgrenze 250 bzw. 450 gleichzeitig, Arbeitsspeicher höchstens 1,8 GB bzw. knapp 3 GB zusammen. Ältere Zeilen in den Tabellen sind mit einem Prozess gemessen, sofern nichts anderes dabei steht.

**Arbeitsspeicher beim großen Export:** Die 1,8 GB mit einem Prozess kamen bei *mittel* vom Export nebenher (ZIP über 20.835 Mappen), nicht von der Last allein – bei *groß* ohne Export blieb es bei 1,1 GB. Ursache war Speicher außerhalb von Node.js, den das Aufbereiten der Zeilen je Zelle belegte. Das ist behoben: Im Test-Container sank die Spitze bei *mittel* von 1,1 GB auf 0,7 GB, ein Export kostet nur noch einen Bruchteil davon. Die Zusage bleibt **höchstens 1,5 GB je Prozess**; der Lasttest prüft sie jetzt in jeder Stufe. Neue Messungen vom NAS folgen in dieser Tabelle.

**So liest du die Tabelle:** Liegt *klein* unter 0,3 s, fühlt sich Ablago für einen Haushalt flüssig an. Liegt *mittel* unter 1 s, reicht das Gerät auch für einen kleinen Betrieb mit großen Exporten nebenher. Diese Werte sind das **Ziel** des Projekts. Die *Grenze* von groß ist kein Ziel für den Alltag – 100 gleichzeitige Anfragen sind schon 10–15 Personen, die im selben Moment klicken (siehe [Technik → Viele gleichzeitige Anfragen](technik.md#last)).

**Ziel und CI-Grenze:** Bei *klein* und *mittel* wird die wöchentliche Messung auf den Rechnern von GitHub rot, wenn sie die **CI-Grenze** verfehlt. Die CI-Grenze kam aus dem ersten Lauf dort plus 20 % und wird nur strenger, höchstens bis zum Ziel. Inzwischen hält auch *mittel* das Ziel (586 ms auf den Rechnern von GitHub, 423 ms auf dem NAS des Maintainers); damit ist die CI-Grenze jetzt **gleich dem Ziel**: 0,3 s für *klein*, 1 s für *mittel*. Messwerte von anderen Geräten helfen weiter – melde sie in der Kategorie [Messergebnisse](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results).
