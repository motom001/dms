# So prüft Ablago sich selbst

Ablago verwaltet Dokumente, die man nicht verlieren will. Deshalb prüft das Projekt jede Änderung, bevor sie in eine Version kommt, und misst regelmäßig, ob Ablago schnell und bedienbar bleibt. Diese Seite zeigt, welche Prüfungen es gibt, wann sie laufen, was sie messen und wo du die Ergebnisse findest. Die Namen der Werkzeuge stehen nur in Klammern, für alle, die nachschauen wollen.

## Auf einen Blick

| Prüfung | Was sie sicherstellt | Wann |
| --- | --- | --- |
| [Tests](#tests) | Jede Funktion tut, was sie soll – auch an Tagen wie dem 29. Februar oder mit kaputten PDFs. | bei jeder Änderung; Sonderfälle wöchentlich |
| [Rauchtests](#rauchtests) | Ablago lässt sich im Browser von der Einrichtung bis zur Sicherung bedienen – am Rechner und am Handy. | bei jeder Änderung und vor jeder Version |
| [Barrierefreiheit](#barrierefreiheit) | Ablago ist mit Tastatur und Screenreader bedienbar, Kontraste stimmen, am Handy ist jede Tippfläche groß genug. | in den Rauchtests |
| [Feste Bausteine](#feste-bausteine) | Knöpfe, Felder und Dialoge sehen überall gleich aus und verhalten sich gleich. | bei jeder Änderung |
| [Leistung](#leistung) | Ablago bleibt schnell – auf dem Server (Lasttest) und im Browser (Oberfläche messen). | wöchentlich und vor größeren Versionen |
| [Sicherheit](#sicherheit) | Keine bekannten Lücken in Ablago und in dem, was es mitbringt. | bei jeder Änderung und wöchentlich |
| [Update und `:stabil`](#update-und-stabil) | Ein Update von der bisherigen Version klappt, und `:stabil` bekommt nur, was sich bewährt hat. | bei jeder Version und wöchentlich |
| [Menschen](#usability-tests-und-abnahme) | Neue Abläufe sind für Einsteiger verständlich. | auf Zuruf |

Die Pflicht-Prüfungen müssen grün sein, bevor eine Änderung übernommen wird. Was wöchentlich läuft, meldet Funde in der Zusammenfassung des Laufs; das Projekt macht daraus ein Issue – Sicherheitslücken erst mit dem Fix.

## Tests

- **Bei jeder Änderung** laufen über 400 Testdateien für Server, Oberfläche und die gemeinsamen Teile (Node.js-Testrunner) – gegen eine echte Datenbank (PostgreSQL) und gegen die Ablage im Speicher. Dazu prüft die CI feste Regeln, etwa: alle Texte auf Deutsch und Englisch, jede Begrenzung an einer Stelle, keine wachsenden Ausnahmelisten (Workflow *Prüfen und Image bauen*).
- **Wöchentlich** kommen Sonderfälle dazu:
    - **Kaputte PDFs:** Ablago bekommt Tausende absichtlich beschädigte PDF-Dateien und darf dabei weder abstürzen noch hängen bleiben (Fuzz-Tests, Workflow *Fuzz-Tests*).
    - **Seltsame Texte und E-Rechnungen:** Die Dokument-Erkennung bekommt Tausende zufällig veränderte Texte, E-Rechnungen und Antworten von Paketen und darf weder Fehler werfen noch hängen bleiben oder auffällig langsam werden (Workflow *Fuzz-Tests*).
    - **Verstellte Uhr:** Alle Server-Tests laufen noch einmal an Tagen, an denen Kalenderrechnungen gern brechen – Monatsende, 29. Februar, Jahreswechsel, Beginn und Ende der Sommerzeit (Workflow *Tests mit verstellter Uhr*).
    - **Testabdeckung:** Ein Bericht zeigt, wo im Server noch Tests fehlen (Workflow *Testabdeckung*). Er macht nichts rot, sondern zeigt, wo nachzulegen ist.

## Rauchtests

Ein Rauchtest bedient Ablago wie ein Mensch: Ein echter Browser (Chromium) öffnet Ablago, klickt, tippt und prüft, was zu sehen ist. Zuerst geht er den Einrichtungsassistenten durch, danach rund 40 Bereiche – Ablage, Neue Post, Suche, Werkbank, Pakete, Sicherung und Export, Rundgänge und Tipps, die Werkbank am Handy und mehr (`web/rauchtest/bereiche/`). Ein zweiter Durchgang läuft mit zwei Prozessen, wie auf einem größeren Gerät.

- **Wann:** bei jeder Änderung und beim Bau jedes Images, bevor es veröffentlicht wird (Workflow *Prüfen und Image bauen*).
- **Was ein roter Rauchtest bedeutet:** Ein Ablauf, den Menschen täglich nutzen, geht nicht mehr – oder ein Knopf, eine Meldung oder ein Fenster sieht nicht aus wie vereinbart. Die Änderung wird dann nicht übernommen, bis er wieder grün ist. Zu jedem Fehler legt der Lauf ein Bildschirmfoto ab.
- Außerdem achtet jeder Rauchtest darauf, dass der Server keine unerwarteten Fehler meldet und der Browser keine Fehler in der Konsole zeigt.

## Barrierefreiheit

- **Prüfung nach WCAG 2.2, Stufe A und AA:** In den Rauchtests prüft ein Werkzeug (axe) die wichtigsten Seiten und Dialoge, jeweils im hellen und im dunklen Design – Kontraste, Beschriftungen, Rollen für Screenreader, Überschriften. Ein Verstoß macht den Rauchtest rot.
- **Tippflächen am Handy:** Auf einem Bildschirm von 390 Pixel Breite muss jede Tippfläche mindestens 44 × 44 Pixel groß sein und darf nichts über den Rand ragen.
- **Tastatur:** Neue Dialoge und Abläufe prüft ein Rauchtest auch nur mit der Tastatur – Fokus an der richtigen Stelle, Esc schließt.

## Feste Bausteine

Die Oberfläche entsteht aus einer festen Sammlung von Bausteinen – Knopf, Feld, Rückfrage, Schrittleiste und so weiter –, beschrieben im Entwicklerhandbuch unter [Gestaltung und Bausteine](https://help.ablago.app/entwickler/aktuell/bausteine/). Seiten bauen nichts Eigenes nach. Ein Wächter in den Rauchtests meldet Knöpfe und Links, die gegen die gemeinsamen Regeln verstoßen – etwa einen Link ohne Ziel oder einen Anlegen-Knopf ohne „+“. So sieht ein „Löschen“ überall gleich aus und fragt überall gleich nach.

## Leistung

Leistung misst das Projekt an zwei Stellen, beide wöchentlich und von Hand vor größeren Versionen:

- **Lasttest (Server):** Viele gleichzeitige Anfragen gegen eine Ablage mit 5.000, 50.000 und 200.000 Mappen. Für einen Haushalt soll die Antwort in 95 % der Fälle unter 0,3 s liegen, für einen kleinen Betrieb mit großem Export nebenher unter 1 s. Wird der wöchentliche Lauf deutlich langsamer als bei der ersten Messung (mehr als 20 %), wird er rot; ob die Ziele erreicht sind, steht im Bericht (Workflow *Lasttest*). Du kannst den [Lasttest selbst durchführen](lasttest.md) – auf deinem eigenen Gerät.
- **Oberfläche messen (Browser):** Die häufigsten Abläufe – Startseite, Suche, Mappe öffnen, Neue Post zuordnen, Werkbank – werden im Browser bedient und je Schritt gemessen: wie lange bis zum Ergebnis, wie schnell die Seite auf Eingaben reagiert, und das auch mit vierfach gebremstem Prozessor (wie ein älteres Handy). Ziel: bedienbar unter 1 s, Reaktion auf Eingaben unter 0,2 s. Wird ein Ablauf um mehr als 20 % und mindestens 100 ms langsamer, wird der Lauf rot (Workflow *Oberfläche messen*).

### Messergebnisse im Verlauf { #messergebnisse }

Hier stehen die Ergebnisse an einem Ort, die neuesten oben. Die vollständigen Tabellen je Gerät stehen unter [Was Ablago verkraftet](verkraftet.md) (Lasttest) und in den Berichten unter [`docs/messungen/`](https://github.com/motom001/dms/tree/main/docs/messungen) (Oberfläche). Werte von verschiedenen Geräten sind nur bedingt vergleichbar.

| Datum | Ablago | Was | Gerät | Ergebnis |
| --- | --- | --- | --- | --- |
| 18.11.2026 | 0.297.1 | Oberfläche | Container, 2 Kerne (kein NAS) | Startseite 507 ms, Mappe mit 60 Dokumenten 1.148 ms, Neue Post zuordnen (100 Seiten) 384 ms bis bedienbar (Median) |
| 15.11.2026 | 0.290.2 | Oberfläche | Container, 2 Kerne (kein NAS) | Startseite 527 ms, Mappe mit 60 Dokumenten 1.220 ms, Neue Post zuordnen (100 Seiten) 2.921 ms bis bedienbar (Median) |
| 15.11.2026 | 0.287.0 | Lasttest, ein und zwei Prozesse | UGREEN DXP4800 Plus (NAS) | klein p95 90 bzw. 66 ms, mittel p95 408 bzw. 285 ms, Grenze 250 bzw. 450 gleichzeitig |
| 03.11.2026 | 0.153.0 | Lasttest | UGREEN DXP4800 Plus (NAS) | klein p95 76 ms, mittel p95 423 ms, Grenze 225 gleichzeitig |
| 03.11.2026 | 0.146.0 | Lasttest | GitHub-Rechner, 4 Kerne | klein p95 60 ms, mittel p95 586 ms, Grenze 200 gleichzeitig |
| 02.11.2026 | 0.139.0 | Lasttest | GitHub-Rechner, 4 Kerne | klein p95 95 ms, mittel p95 2.384 ms (vor dem Beschleunigen) |

Die wöchentlichen Läufe auf den Rechnern von GitHub zeigen ihr Ergebnis in der Zusammenfassung des jeweiligen Laufs unter [Actions](https://github.com/motom001/dms/actions). Neue Messungen trägt das Projekt hier und in den verlinkten Tabellen ein. Eigene Messungen sind willkommen: in der Kategorie [Messergebnisse](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results).

## Sicherheit

- **Bei jeder Änderung:** eine Analyse des Quelltexts auf typische Sicherheitsfehler (CodeQL), eine Prüfung neuer Abhängigkeiten (Workflow *Abhängigkeiten*) und beim Bau jedes Images ein Abgleich mit bekannten Sicherheitslücken (Trivy).
- **Wöchentlich:** Die Images, die Betreiber wirklich bekommen (`:stabil` und `:latest`), werden mit einer zweiten, unabhängigen Datenbank abgeglichen (Grype), dazu die wichtigsten Bestandteile direkt mit der amerikanischen Schwachstellen-Datenbank (NVD) – auch zwischen zwei Versionen (Workflow *Sicherheitsabgleich*). Eine Bewertung der Projektpflege (OpenSSF Scorecard) läuft ebenfalls wöchentlich.
- **Lücken** meldest du vertraulich, wie in der [Sicherheitsrichtlinie](https://github.com/motom001/dms/security/policy) beschrieben. Sie werden zuerst behoben und erst mit dem Fix öffentlich.

## Update und `:stabil`

- Jedes neue Image wird beim Bau als **Update von der bisherigen Version** gestartet: Die Datenbank wird umgestellt, die Ablage muss danach vollständig da sein.
- **`:stabil`** rückt nur auf eine Version vor, die mindestens sieben Tage alt ist, gegen die kein schwerer Fehler spricht, deren Update getestet ist und die der Maintainer freigegeben oder weitere sieben Tage lang nicht abgelehnt hat (Workflow *:stabil befördern*). Wie du zwischen `:stabil` und `:latest` wählst, steht unter [Aktualisieren und Sichern](aktualisieren.md).
- Wird `main` rot, legt die CI sofort ein Issue an (Workflow *main ist rot*).

## Usability-Tests und Abnahme { #usability-tests-und-abnahme }

Maschinen prüfen, ob etwas funktioniert – nicht, ob man es versteht. Deshalb:

- **Ab und zu beobachtet das Projekt Testpersonen**, vor allem Einsteiger ohne Erfahrung mit Dokumentenverwaltung. Was ihnen schwerfällt, wird zu einem öffentlichen Issue. Namen und Aufzeichnungen der Testpersonen werden nicht veröffentlicht.
- **Größere Änderungen an der Oberfläche prüft vor dem Übernehmen eine zweite Person** gegen die Personas – Ablauf, Wortlaut, Handy und Tastatur.
- Maßstab sind die [Personas](https://help.ablago.app/personas/) des Projekts – allen voran eine Familie, die zum ersten Mal ihre Papiere ordnet.

## Wo du die Ergebnisse findest

- **Jede Prüfung einer Änderung:** im Pull Request unter „Checks“ auf [GitHub](https://github.com/motom001/dms/pulls).
- **Wöchentliche Läufe:** unter [Actions](https://github.com/motom001/dms/actions), mit Zusammenfassung je Lauf.
- **Messergebnisse:** [oben im Verlauf](#messergebnisse), mit Verweisen auf die vollständigen Tabellen.
- **Funde:** als öffentliche [Issues](https://github.com/motom001/dms/issues).
