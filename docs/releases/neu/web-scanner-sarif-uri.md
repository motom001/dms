art: minor

## Sicherheit

- **Eingebaute Hilfe mit strenger Content-Security-Policy** (#1841): Die Handbücher unter `/hilfe` erlaubten bisher Inhalte aus beliebigen Quellen, nur das Einbetten war geregelt. Jetzt laden sie nur noch, was Ablago selbst ausliefert, wie die übrige Oberfläche. Gefunden hat das der neue Web-Scanner.

## Neu

- **Archivfassungen neu erstellen** (#1165): Unter Werkbank → Wartung → Wartungsoperationen erstellt das Paket für die Archivfassung vorhandene Archivfassungen neu – alle, nur vor einem Tag oder nur mit einer bestimmten Paketversion erstellte. Etwa nach einem Update des Pakets PDF/A. Die Texterkennung läuft dabei nicht noch einmal, die bisherige Archivfassung bleibt bis zum Ersatz, und die Historie nennt den Grund.

- **Überlastschutz je IP-Bereich** (#1205): Anfragen ohne Anmeldung belegen je IP-Bereich höchstens 10 % der gleichzeitigen Plätze, ein Viertel bleibt immer für angemeldete Personen frei. Eine einzelne fremde Adresse kann deine Familie so nicht mehr aus Ablago aussperren. Hinter einem Reverse-Proxy braucht es dafür `TRUST_PROXY` wie bei der Anmeldesperre.

- **Lasttest mit Anfragen ohne Anmeldung** (#1206): Jede Stufe des Lasttests misst zusätzlich „+ ohne Anmeldung“. Nebenher kommen viele Anfragen ohne Anmeldung aus einem und aus vielen IP-Bereichen, und der Bericht zeigt, ob die angemeldeten Personen dabei arbeitsfähig bleiben.

- **E-Mails unter „Original“ lesen** (#1322): Eine abgelegte E-Mail (`.eml`) zeigt Ablago unter „Original“ jetzt zum Lesen – mit Betreff, Von, An, Cc, Datum, Text und der Liste der Anhänge, auch beim Übernehmen aus „Neue Post“. Ablago zeigt nur den Text, ohne Bilder, Schriften oder Skripte aus dem Internet. „Original herunterladen“ bleibt darunter.

- **Weggefallene Register beim Paket-Update entfernen** (#1719): Bringt ein Paket ein Register nicht mehr mit, bietet die Update-Vorschau an, es zu entfernen. Der Haken ist aus; ohne Haken bleibt alles wie bisher. Felder, die sonst nirgends stehen, wandern ins erste verbleibende Register.

- **„Hilfe online öffnen“ in der Einrichtungsdatei** (#1783): Wer mehrere Ablagos gleich einrichtet, kann den Schalter jetzt in der Konfigurationsdatei setzen (`optionales.hilfe-online: true`). Die Zusammenfassung des Assistenten zeigt ihn unter „Optionales“, „Jetzt einrichten“ schaltet ihn ein. „Als Datei speichern“ schreibt ihn nur mit, wenn er an ist, mit einem Kommentar zur IP-Adresse. Vorgabe bleibt aus.

- **Warum liegt das in Neue Post?** (#1879): Bleibt viel Post liegen, etwa beim Aufarbeiten alter Akten, zeigt ein neuer Abschnitt unter Pakete → „Text aus PDF und Texterkennung“, woran es hängt: kein Text, kein sicherer Mappentyp, ein passender Mappentyp nur in einem noch nicht installierten Paket aus dem Katalog, eine Vertrags- oder Versicherungsnummer ohne Mappe, ein unbekannter Absender oder Pflichtfelder, die nicht im Dokument stehen. Ablago liest dabei nur und ändert nichts. Den Bericht kann man kopieren oder speichern und weitergeben: ohne Titel, Namen, Nummern oder Beträge. Jede Post steht darin mit laufender Nummer und ihrer zufälligen Kennung, damit man über einen bestimmten Brief reden und ihn unter Ablage wiederfinden kann.

- **Mails aus Outlook ins Fenster ziehen** (#1884): Ziehst du eine Mail aus Outlook (`.msg`) oder einem anderen Mailprogramm (`.eml`) in „Neue Post“, wird sie eine Post wie aus dem Postfach: Betreff, Absender, Datum und Text stehen an der Post, jeder Anhang wird ein eigenes Dokument, und die Mail selbst hängt als Original-E-Mail dahinter. Mehrere Mails werden je eine eigene Post.
- **Outlook-Mails unter „Original“ lesen** (#1884): Auch eine `.msg` zeigt Ablago unter „Original“ jetzt zum Lesen, wie eine `.eml`.

- **Auskunft für Benutzer** (#471): Fragt jemand mit Konto in Ablago – auch ein deaktivierter Benutzer – nach seinen Daten (Art. 15 DSGVO), stellt „Auskunft erstellen …“ am Benutzer unter Werkbank → Benutzer sein Konto zusammen: Profil, Anmeldungen, Passkeys und API-Schlüssel (nur Name und Zeitpunkte), Aufgaben, Favoriten, die Mappe des Benutzers und seine Tätigkeiten mit Art und Nummer der Mappe. Nie enthalten sind Passwort, Schlüssel und Codes und Inhalte fremder Mappen. Die ZIP liegt wie jede Auskunft unter Werkbank → Datenschutz-Auskünfte zum Herunterladen und Zustellen; der Nachweis steht in der Historie des Benutzers.

- **Gleich klingende Namen finden** (#510): Findet die Suche nichts, sucht sie jetzt auch mit gleich klingenden Wörtern weiter – „Meier“ findet „Mayer“, „Maier“ und „Meyer“ (Kölner Phonetik, von Ablago selbst gerechnet). Diese Treffer kommen nach den ähnlich geschriebenen. Die Datenbank bekommt dafür einen Index; die Migration läuft bei großen Ablagen einige Sekunden.

- **Auskunftsanfragen aus einer Mappe melden** (#669): Neue Dann-Karte *Auskunftsanfrage melden*. Eine Mappe meldet eine Anfrage nach Art. 15 DSGVO an Werkbank → Datenschutz-Auskünfte – mit der Person aus einem Verweisfeld, dem Eingang und dem Kanal. Die Antwortfrist (Eingang + 1 Monat) liegt als Aufgabe bei den Administratoren; *Anfrage zurückziehen* erledigt sie wieder, solange es noch keine Auskunft gibt.
- **Zustand einer Auskunft geändert** (#669): Neue Wenn-Karte. Erstellt, zugestellt, abgerufen, erledigt … kommt an die meldende Mappe zurück (Platzhalter `{auskunft_zustand}`), nie Inhalte der Auskunft.

## Geändert

- **Web-Scanner vor jedem Release** (#1841): Bevor ein Release erscheint, prüft OWASP ZAP das frisch gebaute Image im laufenden Betrieb, angemeldet und mit Beispieldaten. Bleiben ernste Funde übrig, erscheint das Release nicht.

## Behoben

- **Post aus reinen HTML-Mails ohne Text** (#1322): Kam eine Mail nur als HTML mit eingebetteten Bildern oder Anhängen, blieb der Text der Post leer. Jetzt steht er da.

- **Textbereinigung robuster** (#1322): Sehr lange Zeilen in Mails und im Volltext werden jetzt gleichmäßig schnell bereinigt.

- **Neue Register beim Paket-Update an der richtigen Stelle** (#1719): Brachte ein Update ein neues Register mit, hing Ablago es bisher hinten an – bei Fahrzeuge 2.9.0 etwa „Technische Daten“ hinter „Historie“. Jetzt kommt es hinter das Register, das im Paket davor steht. Eine selbst umgestellte Reihenfolge bleibt.

- **Kein grüner Balken nach dem Neustart in der Einrichtung** (#1747): Nach „Übernehmen und weiter“ bei der Datenbank startet Ablago planmäßig neu. Danach erschien oben „Ablago ist wieder erreichbar“, als wäre etwas schiefgegangen. Nach diesem geplanten Neustart bleibt der Balken jetzt weg; nach einer echten Unterbrechung erscheint er wie bisher.

- **„Zum Nachsehen“ räumt beim endgültigen Löschen auf** (#1784): Wird eine Mappe oder Post endgültig gelöscht, gehen ihre Einträge unter „Zum Nachsehen“ mit, samt der übernommenen Werte. Im Papierkorb bleiben sie, damit Wiederherstellen alles zurückbringt.
- **„Zum Nachsehen“ zeigt allen ihre Einträge** (#1784): Wer nur einen Teil der Ablage sehen darf, bekam bei vielen neueren fremden Einträgen eine leere Liste. Die Grenze von 200 Einträgen gilt jetzt nach dem Rechtefilter. „Passt“ und „Rückgängig“ aus der Aufgabe „Automatisch zugeordnet – bitte prüfen“ finden ihren Eintrag auch, wenn er älter ist.

- **Lasttest-Seite zeigt Zahlen in Warnungen** (#1875): Unter „Neueste Warnungen und Fehler“ steht die zuletzt gemeldete Meldung mit ihren Zahlen statt „#“.

- **Erkennung bei sehr langen Texten** (#1839): Ablago findet Angaben auch in sehr langen Texten und sehr langen Zeilen schnell; vorher konnte die Erkennung bei solchen Dokumenten spürbar dauern.

- **Schnittstellenbeschreibung gültig** (#1841): In der OpenAPI-Beschreibung von `/api/v1` war der Pfadparameter `feld` bei „Zeilen einer Tabelle an einer Mappe“ nicht als Pflicht markiert. Werkzeuge wie Code-Generatoren oder Scanner lehnten die Beschreibung deshalb als ungültig ab. Gefunden hat das der neue Web-Scanner.

## Verbessert

- Große Ablage mit vielen Speichernden: Listen zählen ihre Treffer nicht mehr bei jedem Aufruf neu, und die Termine sucht Ablago einmal für alle statt für jede Person. Änderungen anderer erscheinen in der Trefferzahl bis zu drei Sekunden später, eigene sofort (#1133).

- **PostgreSQL 19 geprüft** (#1860): Wer die Datenbank selbst betreibt, kann PostgreSQL 19 nutzen – die automatischen Tests laufen jetzt auch damit, der Hinweis „noch nicht geprüft“ im Protokoll entfällt. Vorlagen, App im TrueNAS-Katalog und dms-komplett bleiben bei PostgreSQL 18; an bestehenden Installationen ändert sich nichts.

- **Überlastschutz zählt nur geprüfte Anmeldungen** (#1870): Die Plätze für angemeldete Personen nutzen nur Sitzungen und Schlüssel, die Ablago geprüft hat, unbekannte prüft es gleich beim Eingang. Anfragen ohne geprüfte Anmeldung müssen ihren Inhalt innerhalb von 60 Sekunden senden.

- Während „Warum liegt das in Neue Post?“ oder ein anderer Auftrag im Hintergrund läuft, zeigt die Seitenleiste wieder Zahlen statt dauerhaft drei Punkte. Das Lesen gemerkter Codes zählt nicht mehr als Änderung, darum muss Ablago die Zahlen dabei auch nicht ständig neu zählen (#1878).

- Nach dem eigenen Speichern, Ablegen oder Löschen stehen in der Seitenleiste bei den betroffenen Zahlen kurz drei Punkte, bis die neue Zahl da ist – nie mehr die alte Zahl. Die Antwort kommt dabei schneller, weil Ablago im Hintergrund neu zählt (#1878).

## Für Entwickler

- **Fuzz-Tests der Dokument-Erkennung** (#1839): Zufällig veränderte Texte, E-Rechnungen und Antworten von Paketen gehen in die Erkennung, kurz in jeder CI und lang montags vor dem Release (Workflow *Fuzz-Tests*, vorher *Tests mit kaputten PDFs*).

- **Web-Scanner: Fundorte für Code Scanning** (#1841): Code Scanning lehnte den Bericht ab, weil ZAP Adressen (`http://…`) als Fundort nennt. Das Release v0.350.0 ist daran gescheitert; sein Inhalt kommt mit dieser Version. Die Images `dms:0.350.0` und `dms-komplett:0.350.0` liegen zwar auf ghcr.io, gehören aber zu keinem Release; `:latest` und `:stabil` haben sie nie erreicht. Bitte diese Version nehmen. Fundorte stehen jetzt als Pfad unter `web-scanner/`.
