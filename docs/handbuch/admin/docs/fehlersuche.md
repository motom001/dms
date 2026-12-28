# Fehlersuche und Support

Alles dazu steht in der Werkbank unter **Wartung und Fehlersuche**. Die Gruppe enthält Systemzustand, Protokoll, Meldungen, Wartungsmodus und Wartungsoperationen. Diese Seite beschreibt die Werkzeuge zur Fehlersuche und die *Technik* (Version und Updates), die unter **Einstellungen** steht; [Systemzustand](speicherplatz.md), [Wartungsmodus](wartungsmodus.md) und [Wartungsoperationen](texterkennung.md#wartungsoperationen) haben eigene Seiten. Sicherung, Wiederherstellen und Vollexport stehen unter **Daten sichern**.

*Protokoll* und *Meldungen* stehen ab der Stufe **Haushalt** in der Leiste. *Technik* steht in jeder Stufe.

--8<-- "ausgeblendet-schritt.md"

<a id="gemeldete-fehler"></a>

## Meldungen

Benutzer melden sich über **Melden** in ihrem Menü bzw. unter *Mein Konto*. Sie wählen zuerst, worum es geht:

| Anlass | Was bei dir ankommt | Wie es endet |
| --- | --- | --- |
| **Fehler** („Etwas klappt nicht“) | Beschreibung, Screenshots, technische Angaben | **Als erledigt markieren** |
| **Bitte um ein Paket** („Ich brauche ein Paket“) | wofür, und das Paket, wenn eines gewählt ist | von selbst, sobald das Paket installiert ist, oder mit **Jetzt nicht** |
| **Wunsch** („Ich wünsche mir etwas“) | nur der Text | **Als erledigt markieren** |

Ein Fehler kommt mit eigener Beschreibung, bis zu zwei Screenshots und technischen Angaben (Version, Browser, Bildschirmgröße, Sprache, Zeitzone, die letzten 25 besuchten Seiten, die letzten 10 Fehler im Browser und fehlgeschlagenen Anfragen). Passwörter, Inhalte von Mappen und Cookies gehen nicht mit. Die Meldung bleibt in deinem Ablago – sie geht nie an das Projekt. Wer daraus ein GitHub-Issue machen will, tut das selbst.

Hier steht auch, wenn jemand unter *Mein Konto → Meine Geräte* mit **Das war ich nicht – melden** einen fremden Verbindungsversuch gemeldet hat. Abgelehnt ist er dann schon; mit eingerichtetem E-Mail-Versand bekommen alle, die verwalten dürfen, zusätzlich eine Mail.

Lässt sich eine Seite nicht anzeigen, weil die Oberfläche beim Zeichnen auf einen Fehler stößt, erscheint statt einer leeren Seite „Hier ist etwas schiefgegangen“ mit **Neu laden** und **Fehler melden**. Wer angemeldet ist, kommt damit zu **Melden**; ohne Anmeldung (etwa im Einrichtungsassistenten) kopiert der Knopf die technischen Angaben in die Zwischenablage, die Meldung selbst steht unter „Technische Angaben“.

![Werkbank → Meldungen](bilder/werkbank-fehlermeldung.png)

Unter **Werkbank → Meldungen** stehen die Meldungen, neueste zuerst; der Zähler in der Leiste und in der Übersicht nennt die offenen. Das Suchfeld über der Liste sucht im Text der Meldungen und nach der Person, die gemeldet hat; darunter wählst du **Alle**, **Fehler**, **Pakete** oder **Wünsche**, und der Haken **Erledigte zeigen** nimmt die erledigten dazu (sie tragen das Zeichen *erledigt*). In der Meldung siehst du Beschreibung, Screenshots und Angaben und kannst sie **als erledigt markieren** (und wieder öffnen) oder **löschen** – endgültig, samt Text, Bildern und Angaben. Wer gemeldet hat, sieht unter *Mein Konto → Melden → Meine Meldungen* nur den Stand: **offen** oder **erledigt am …**; eine gelöschte Meldung erscheint dort als *erledigt*, nur mit Datum. Löschst du die Person (nur bei Einladungen, die nie angenommen wurden), sind auch diese Reste weg; Meldungen, die du noch nicht gelöscht hast, bleiben ohne Melder stehen. Mehr Rückmeldung gibt es bei Fehlern und Wünschen bewusst nicht – keine Antworten, kein „gelesen“; Fragen klärst du auf deinem Weg.

### Bitten um ein Paket { #paket-bitten }

Bitten mehrere um dasselbe Paket, ist das **ein** Eintrag; darin steht, wer es möchte und wofür. Auch die Bitten aus *Neue Post* und von anderen Stellen, an denen Ablago ein Paket anbietet, stehen hier.

- **Paket ansehen** führt zur [Vorschau](pakete.md). Installierst du es, sind alle Bitten darum erledigt; bei allen, die gefragt haben, steht *Paket ist da*. Von selbst installiert Ablago auf eine Bitte hin nichts.
- **Jetzt nicht** schließt die Bitten, ohne zu installieren. Wenn du magst, schreibst du einen Satz dazu, etwa „Erst nach dem Umzug“. Er steht bei allen, die gefragt haben, unter *Meine Meldungen*. Eine Benachrichtigung bekommen sie nicht.

Wer nur die Pakete verwalten darf, sieht hier nur diese Bitten, keine Fehler und Wünsche.

??? info "Woher die Vorschläge kommen"
    Schreibt jemand in eigenen Worten, wofür das Paket sein soll, schlägt Ablago ein passendes vor. Dafür vergleicht dein Ablago den Text mit dem Paketkatalog, den es ohnehin geladen hat; der Text geht nicht nach draußen. Mit **Ablago schlägt fehlende Pakete vor** ([Texterkennung](texterkennung.md)) oder *Was Ablago darf: nichts von sich aus* schaltest du die Vorschläge ab. Bitten lässt sich dann trotzdem.

## Protokoll

**Werkbank → Protokoll** zeigt, was in Ablago passiert – die letzten 24 Stunden, höchstens 10.000 Einträge, die neuesten oben. Nach einem Neustart beginnt die Liste leer; dauerhaft steht alles in den Container-Logs.

![Protokoll](bilder/werkbank-protokoll.png)

Jeder Eintrag gehört zu einem **Modul**, etwa *Benutzerkonten und Anmeldung* (`konto`) für Anmeldungen und gesperrte Konten oder *Sicherung* (`sicherung`). Welche Module es gibt, steht unter [Technik → Module](technik.md#module).

Filtern lässt sich nach Stufe, Modul, Benutzer und Text; das Modul suchst du im Feld, Module ohne Einträge stehen darin unten. **Nur Sicherheit** zeigt, was Anmeldung und Verwaltungsrechte betrifft: Sperren, Passkeys, Zwei-Faktor-Anmeldung, Schutzart, vergebene Rechte und den [Verwaltungsmodus](verwalten.md#spur). Diese Einträge tragen das Etikett **Sicherheit**.

**Live** aktualisiert die Liste alle zwei Sekunden. Ein Klick auf einen Eintrag zeigt alle Daten dazu, auch Benutzer und Anfrage-Kennung.

Läuft Ablago mit [mehreren Prozessen](technik.md#mehrere-prozesse) (`ABLAGO_PROZESSE`), hat jeder Prozess sein eigenes Protokoll. Die Werkbank holt die Einträge aller Prozesse und mischt sie nach Zeit; jeder Eintrag nennt dann seinen Prozess (*Prozess 1*, *Prozess 2*). Die Zahl „gespeichert“ zählt alle zusammen. Ausgaben und Fehler des Paket-Läufers und des Codes von Paketen stehen im Modul *Pakete* (`pakete`).

### Debug-Modus

Schaltet für **24 Stunden** zusätzliche, ausführliche Meldungen ein – etwa jede einzelne Datenbankabfrage –, mit mehreren Prozessen in allen. Es gibt zwei Wege:

- **Schalter in der Werkbank** unter **Werkbank → Protokoll**: gilt sofort für alle Prozesse, auch für einen, der zwischendurch neu startet. **Ausschalten** beendet ihn sofort.
- **`ABLAGO_LOG_LEVEL=debug`** in der Compose-Datei (siehe [Installation](installation.md#einstellungen)): Ablago schreibt dann schon ab der ersten Zeile des Starts ausführlich, in allen Prozessen – gut, wenn ein Fehler beim Start auftritt. Nach 24 Stunden schaltet Ablago von selbst zurück auf die normale Stufe und schreibt einen Hinweis ins Protokoll, dass du die Variable wieder entfernen solltest. Entfernst du sie und setzt sie später erneut, beginnen die 24 Stunden von vorn.

Ob der Debug-Modus läuft, woher er kommt (Variable oder Werkbank) und bis wann, steht unter **Werkbank → Protokoll** über den Einträgen und im [Systemzustand](speicherplatz.md) unter **Einstellungen**, mit Datum und Uhrzeit. Ein langer Debug-Modus füllt das Protokoll schnell und kostet Rechenzeit; deshalb endet er immer von selbst.

### Container-Logs

Jede Meldung steht als lesbare Zeile in den Logs des Containers:

```text
2026-10-28T09:12:33.120Z INFO  [ablage] Mappe angelegt benutzer=lena@example.org typ=Rechnung titel="R-17 vom 01.10.2026"
```

```sh
docker logs <app-container>
```

## Datenbank

Lange Datenbankzugriffe und Anfragen, die **Auslastung des Servers** und was gerade in der Datenbank läuft stehen unter **Werkbank → Einstellungen → Datenbank-Anbindung**, unter der Verbindung – siehe [Lange Datenbankzugriffe](installation.md#lange-datenbankzugriffe). Wirkt Ablago langsam, schau dort zuerst nach – und unter **Wartung und Fehlersuche → [Systemzustand](speicherplatz.md#auslastung)**, wie ausgelastet CPU, Arbeitsspeicher und Netzwerk sind.

Unter **Anfragen** steht jede lange Anfrage als Ganzes; aufgeklappt zeigt sie die **Aufteilung**: Warten vor dem Handler, Datenbank (mit Anzahl der Zugriffe), Rechte, Aufbereitung und JSON. Einzelheiten zur selben Zeit stehen im [Protokoll](#protokoll) (Modul *datenbank*).

**Auslastung des Servers:** Ablago arbeitet Anfragen auf einem Faden ab. Rechnet eine Anfrage lange, warten alle anderen so lange. Die Werte zeigen, wie lange in der letzten Minute üblicherweise, in 99 % der Fälle und höchstens gewartet wurde. Unter 50 ms ist unauffällig; ab 100 ms (99 %) erscheint ein Hinweis.

## Zeitmessung (Entwicklermodus)

Wirkt eine Seite langsam, schalte unter **Mein Konto** den **Entwicklermodus** ein. Dann zeigt Ablago unten rechts bei jedem Seitenaufruf je Anfrage, wo die Zeit geblieben ist, oben die Summe über alle Anfragen der Seite. Er gilt nur für dein Konto.

| Abschnitt | Was es ist |
|---|---|
| Warten (Browser) | Die Anfrage wartet im Browser. Er schickt höchstens etwa 6 Anfragen gleichzeitig an einen Server, die übrigen warten. |
| Leitung | Hin- und Rückweg ohne die Zeit im Server – eine Näherung. Sie enthält auch das Warten, bevor der Server die Anfrage überhaupt annimmt; ist er beschäftigt, zeigt das die **Auslastung** unter Werkbank → Datenbank-Anbindung. |
| Warten (Server) | Vom Eingang im Server bis zur Bearbeitung, z. B. Körper der Anfrage lesen. |
| Rechte | Berechtigungen auswerten (Zugriff bilden, Lesefilter, Rechte je Mappe), ohne die Datenbankzugriffe darin. |
| Datenbank | Anzahl und Dauer der Datenbankzugriffe. |
| Aufbereitung | Die übrige Zeit im Server. |
| JSON | Die Antwort im Server in Text umwandeln. |
| Übertragung, Auswerten, Darstellung | Antwort senden, im Browser lesen und zeichnen. |
| Externe Dienste | Worauf der Server in dieser Anfrage gewartet hat: Dienst im Netz (mit Paket), Postfach, Versand, Anmeldeanbieter oder das Netz eines Pakets – je Aufruf die Zeit bis zur ersten Antwort, die Gesamtdauer, die Größe und ob es ein Fehler oder eine Zeitüberschreitung war. Die Zeit ist ein Teil von *Aufbereitung*. Bei „Frag deine Ablage“ steht sie als eigene Zeile, sobald die Antwort fertig ist. |

Die Werte kommen vom Server im Header `Server-Timing` (`vor`, `app`, `db`, `rechte`, `json`, `gesamt`, bei externen Diensten `extern` mit Summe und Anzahl und je Aufruf `extern-1` …) und aus der Zeitmessung des Browsers. Was in der letzten Stunde bzw. den letzten 24 Stunden auf externe Dienste entfiel, zeigt [Systemzustand → Externe Dienste](speicherplatz.md#externe-dienste). Bei den Zahlen der Ansichten (`/api/sichten`) steht dort zusätzlich `zs`: `treffer`, wenn sie aus dem Zwischenspeicher kamen, `neu`, wenn sie gezählt wurden – gezählt wird nach jeder Änderung im Haushalt, sonst spätestens nach 5 Minuten (Ansichten mit Datumsbezug) bzw. 30 Minuten und um Mitternacht.

### Liegt es am Zwischenspeicher? { #zwischenspeicher }

Damit Ablago auch bei vielen Mappen und vielen gleichzeitigen Änderungen flüssig bleibt, merkt es sich teure Ergebnisse: die Zahlen je Mappentyp und Ansicht, die Zahl der Treffer einer Liste und die Termine in *Zu erledigen* und auf der Startseite. Der Grundsatz dabei: **Nachhinken ja, falsch nie.**

- Was du selbst änderst, siehst du sofort – auch wenn Ablago mit [mehreren Prozessen](technik.md#mehrere-prozesse) läuft.
- Ändert jemand anderes etwas, können die Zahlen der Ablage, die Zahl der Treffer einer Liste und die Termine bei dir bis zu drei Sekunden später nachziehen. Die Mappen in der Liste selbst sind immer aktuell.
- Ein Stern (Favorit), eine Notiz, die Historie und „gesehen“ rechnen die Zahlen je Mappentyp und Ansicht nicht neu.
- Die Termine wiederkehrender Fristen rechnet Ablago bei jedem Abruf aus Datum und Rhythmus des Mappentyps; ein Vorfilter in der Datenbank sucht nur die Mappen heraus, die im Zeitraum einen Termin haben können. Es gibt keinen nächtlichen Lauf, von dem die Termine abhängen.

Zeigt Ablago eine Zahl oder einen Termin, die dauerhaft nicht stimmen, setze im Container die Variable `ABLAGO_ZWISCHENSPEICHER=aus` und starte neu. Dann rechnet Ablago alles bei jeder Anfrage frisch – langsamer, aber ohne Zwischenspeicher. **Werkbank → Wartung und Fehlersuche → Systemzustand** zeigt dann einen Hinweis, ebenso der Lasttest-Bericht. Stimmt es jetzt, lag es am Zwischenspeicher: Bitte als [Issue](https://github.com/motom001/dms/issues/new?template=fehler.yml) melden, mit dem, was du getan hast und was zu sehen war. Danach die Variable wieder entfernen.

## Technik

**Werkbank → Wartung und Fehlersuche → Systemzustand → Version und Updates** zeigt im Abschnitt **Installiert** (unter *Neuere Versionen*), was installiert ist: Version und Stand von Ablago, Laufzeit (Node.js, Betriebssystem), Datenbank, Bibliotheken, [eingebaute Werkzeuge](#werkzeuge) und Oberfläche.

![Technik und Versionen](bilder/werkbank-technik.png)

- **Für den Support:** Übersicht kopieren und in ein [GitHub-Issue](https://github.com/motom001/dms/issues/new?template=wunsch.yml) einfügen. Passwörter und Zugangsdaten stehen nicht darin.
- **Neuere Versionen:** Ein Knopfdruck fragt nach, ob es neuere Versionen gibt – bei GitHub für Ablago, bei endoflife.date für Node.js, PostgreSQL und Alpine, bei npm für die Bibliotheken. Ohne Knopfdruck fragt Ablago nirgends nach. Bei Ablago selbst steht unter *Aktuell* die neueste stabile Version mit Datum – die, auf die `:stabil` zeigt (siehe [Welches Image-Tag?](aktualisieren.md#image-tag)); „neuer“ heißt es erst bei einer neuen stabilen Version. Läuft schon ein neuerer Stand, nennt der Hinweis, was danach kommt: bei einem Release (`:latest` oder eine höhere feste Nummer) neuere Releases, bei `:main` weitere Änderungen auf `main`.

Wie die Bausteine zusammenhängen, beschreibt [Technik](technik.md).

### Eingebaute Werkzeuge { #werkzeuge }

Einige Arbeiten erledigt Ablago mit Programmen, die das offizielle Image mitbringt. Sie heißen hier **eingebaute Werkzeuge**:

| Werkzeug | Programme | wofür | fehlt es |
| --- | --- | --- | --- |
| PDF lesen (Poppler) | `pdftotext`, `pdftoppm` | Text aus PDFs für die Suche (Textebene), Seiten- und Vorschaubilder, Schwärzen, Bilder beim [Verkleinern](speicherplatz.md#grosse-pdfs-verkleinern) | PDFs bekommen keinen Volltext, Seitenbilder und Vorschaubilder fehlen |
| PDF bearbeiten (qpdf) | `qpdf` | geschützte PDFs erkennen und [entsperren](https://help.ablago.app/benutzer/aktuell/dokumente/#passwortgeschuetzte-pdfs), Aufbau der PDFs beim Verkleinern | geschützte PDFs lassen sich nicht entsperren, verkleinerte PDFs werden etwas weniger klein |
| Ersatzschriften (Liberation, DejaVu) | Schriften im Image | Text von PDFs, die ihre Schriften nicht einbetten (oft Helvetica oder Arial in Rechnungen), in Seiten- und Vorschaubildern und in der [Archivfassung](https://help.ablago.app/benutzer/aktuell/dokumente/#archivfassung-pdfa) | solche PDFs erscheinen dort ohne Text; Original und Suche sind nicht betroffen. Auch eine Archivfassung entsteht dann nicht – die bisherige bleibt, der Grund steht am Dokument |

Sind alle da, gibt es nichts zu tun: Sie stehen dann nur als Zeile unter **Installiert** („vorhanden“). **Fehlt eins**, steht oben auf **Text aus PDF und Texterkennung** (unter *Pakete → Von Ablago mitgeliefert*) und im **Systemzustand** ein Hinweis, der sagt, was deshalb nicht geht – z. B. „Ein Werkzeug zum Lesen von PDFs fehlt. Ablago kann deshalb keinen Text aus PDFs lesen und keine Seitenbilder zeigen.“ –, mit **Erneut prüfen** und **Mehr dazu** (diese Stelle). Ablago prüft beim Start; **Erneut prüfen** prüft sofort noch einmal, etwa nachdem du das Image gewechselt hast. Bei den Schriften rendert Ablago dazu ein kleines PDF mit nicht eingebetteter Helvetica und Arial; meldet das Rendern eines Dokuments, dass eine Schrift fehlt, gilt das ebenso.

Außerdem steht jedes fehlende Werkzeug als Meldung auf der Startseite der Werkbank, der [Übersicht](uebersicht.md#meldungen) – je Werkzeug genau einmal, mit Folge und Abhilfe: rot, wenn das Werkzeug zum Lesen von PDFs fehlt (`werkzeug.fehlt:poppler`), sonst gelb (`werkzeug.fehlt:qpdf`, `schriften.fehlen`). Der Knopf **Ansehen und erneut prüfen** führt zum Hinweis im Systemzustand mit **Erneut prüfen**. Die Meldung sehen alle, die den Bereich *Systemzustand* verwalten. Ist alles da, steht dort nichts.

**Abhilfe:** Mit dem offiziellen Image (`ghcr.io/motom001/dms` bzw. `dms-komplett`) fehlt nichts. Fehlen kann ein Werkzeug praktisch nur bei einem eigenen, unvollständigen Image oder einer Installation ohne Container. Dann gehören die Programme dazu: unter Alpine `apk add poppler-utils qpdf fontconfig font-liberation font-dejavu`, unter Debian und Ubuntu `apt install poppler-utils qpdf fonts-liberation fonts-dejavu-core`. Danach Ablago neu starten oder **Erneut prüfen** drücken.

**Schmale Zeichen im Original:** Manche PDFs geben für ihre nicht eingebetteten Schriften eigene Zeichenbreiten vor, etwa eine „1“, die halb so breit ist wie die anderen Ziffern. Mit der Ersatzschrift würde die breitere „1“ dann den folgenden Punkt überdecken („0107.2012“ statt „01.07.2012“). Ablago zeichnet solche Zeichen deshalb für Seiten- und Vorschaubilder und die Archivfassung in der Breite des Originals; das Original und die Textebene bleiben unverändert. Archivfassungen und Vorschaubilder, die vorher entstanden sind, erzeugt Ablago nach dem Update einmalig im Hintergrund neu; die Historie nennt als Grund „zu breite Ersatzschriften“.

## Startseite: „Ablago konnte nicht starten“ { #start-datenbank }

Scheitert der Start, nennt die Seite unter der Adresse von Ablago den Grund in Klartext und darunter, was du tun kannst. Die genaue Meldung steht im [Container-Log](#container-logs). Danach beendet sich der Container nach etwa 5 Minuten, und Docker startet ihn neu (`restart: unless-stopped`) – ein vorübergehendes Problem löst sich so von selbst.

Kam der Fehler mit einem Update, zeigt die Datei `aktualisierungen.log` im Ordner der Sicherungen, von welcher auf welche Version es ging und bei welchem Schritt es stehen blieb ([Verlauf der Updates](aktualisieren.md#verlauf)).

| Grund auf der Seite | Was du tun kannst |
| --- | --- |
| Die Datenbank ist nicht erreichbar oder nimmt keine Verbindung an. | Mit eigenem Datenbank-Container: prüfen, ob er läuft, ihn neu starten, danach den Container von Ablago. Bei dms-komplett: den Container neu starten. |
| Die Datenbank ist blockiert: Eine Sperre hat zu lange gedauert. | Läuft eine zweite Ablago an derselben Datenbank, z. B. ein alter Container? Beenden, dann neu starten. |
| Die Datenbank kann nicht mehr schreiben: Der Speicher ist voll. | Platz schaffen auf dem Speicher der Datenbank (alte Sicherungen oder Exporte), dann neu starten. |
| Die Datenbank nimmt keine weiteren Verbindungen an. | Andere Programme an derselben Datenbank beenden oder in PostgreSQL `max_connections` erhöhen, dann neu starten. |
| Die Datenbank kann nicht in ihren Ordner schreiben (nur dms-komplett). | Rechte des Datenbank-Ordners auf dem NAS prüfen oder ein benanntes Volume nehmen, siehe [Der Container startet nicht](https://help.ablago.app/installieren/aktuell/komplett/#container-startet-nicht). |
| Ablago kann nicht in einen seiner Ordner schreiben. | Seit Ablago ohne Administratorrechte läuft, muss sein Benutzer in `/data` schreiben dürfen. Ablago läuft schon als Besitzer der Ordner; gehören sie verschiedenen Benutzern, ist ein Ordner schreibgeschützt eingebunden oder darf root im Container nichts ändern (`root_squash`), geht es nicht von selbst. Die Startseite und das Container-Log nennen, wem welcher Ordner gehört, und die Abhilfe als fertige Zeilen (`PUID`/`PGID` oder `chown` auf dem NAS), siehe [Ohne Administratorrechte](aktualisieren.md#ohne-root). |
| Die Datenbank stammt von einer anderen Hauptversion von PostgreSQL (nur dms-komplett). | Image auf die Version zurückstellen, mit der die Datenbank angelegt wurde; Umstieg über Sicherung und Wiederherstellung. |
| Die Datenbank ließ sich nicht anlegen bzw. wurde beendet (nur dms-komplett). | Meist ist der Speicher voll oder der Container hat zu wenig Arbeitsspeicher. Platz schaffen und neu starten; die Zeilen im Container-Log nennen den Grund. |
| Die Datenbank stammt von einer neueren Version von Ablago. | Ein Neustart hilft nicht. Weiter mit der neueren Version über ihre Nummer, oder [Schritt für Schritt zurück](aktualisieren.md#zurueck). |

## Typische Probleme

??? question "Nach dem Update startet der Container nicht."
    Im Container-Log steht der Grund, meist eine Migration oder eine fehlende Datenbankverbindung. Die Migrationen laufen in einer Transaktion – die Datenbank ist dabei unverändert geblieben. Notfalls auf die vorherige Version zurück (Image-Tag) und ein Issue mit dem Log anlegen.

??? question "dms-komplett startet nicht, im Protokoll steht „kann nicht in /data/postgres/daten schreiben“."
    Der Container richtet die Rechte des Datenbank-Ordners beim Start selbst, auch bei `000` auf dem NAS. Klappt das nicht (Netzwerkfreigabe, ACLs), bricht er mit dieser Meldung ab. Was zu tun ist, steht unter [Der Container startet nicht](https://help.ablago.app/installieren/aktuell/komplett/#container-startet-nicht) im Installationshandbuch – dort auch, warum `stop_grace_period: 60s` in der Compose-Datei nicht fehlen darf.

??? question "Rote Meldung: „Die Datenbank liegt nur im Container …“"
    Bei dms-komplett fehlt in der Compose-Datei die Zeile für `/data/postgres`. Erst die Daten retten (`docker compose stop`, nicht `down`, dann `docker cp`), dann die Zeile eintragen – Schritt für Schritt unter [Datenbank aus dem Container retten](https://help.ablago.app/installieren/aktuell/komplett/#datenbank-retten).

??? question "Nach dem Update ist die Seite leer oder zeigt längst behobene Fehler."
    Dann läuft im Browser noch die Oberfläche der alten Version gegen den neuen Server. Ablago erkennt das auf allen Seiten – auch beim Anmelden und im Einrichtungsassistenten – und zeigt oben „Eine neue Version ist da“ mit **Seite neu laden**; der Einrichtungsassistent lädt sich selbst neu (eingegebene Passwörter musst du dann noch einmal eingeben). Fehlt eine Datei der Oberfläche, antwortet Ablago mit „nicht gefunden“ (404). Hilft das nicht, lade die Seite ohne Zwischenspeicher neu (meist Strg+Umschalt+R bzw. Cmd+Umschalt+R).

??? question "E-Mails kommen nicht an."
    Unter **Werkbank → E-Mail und Adresse** zuerst **Verbindung prüfen**, dann **Testmail senden** – darunter steht die Meldung des Mailservers. Typisch: falsches Passwort (bei vielen Anbietern braucht es ein App-Passwort), Verbindungsart passt nicht zum Port (STARTTLS ↔ 587, SSL/TLS ↔ 465), Port vom Netz gesperrt. Im Protokoll (Modul `mail`) steht jeder Versand mit Fehler. Auch im Spam-Ordner nachsehen.

??? question "Ablago ist zäh, während jemand exportiert oder viele PDFs bearbeitet."
    Schwere Arbeiten laufen in eigenen [Arbeitern](speicherplatz.md#arbeiter-fur-pdf-und-exporte); andere Benutzer sollten davon kaum etwas merken. Unter **Werkbank → Systemzustand → Auslastung** siehst du, ob die Arbeiter beschäftigt sind, wie viele Aufträge warten und wie hoch die **Wartezeit des Servers** ist. Ist die CPU des Containers dauerhaft am Anschlag, fehlen Kerne – gib dem Container mehr (`cpus:`) oder setze `ABLAGO_ARBEITER` niedriger, damit Anfragen und Datenbank mehr Rechenzeit bekommen. Steht im Protokoll „Hohe Wartezeit des Servers“, obwohl die Arbeiter nichts tun, rechnet etwas im Hauptfaden: Bitte als Issue melden, mit dem Protokolleintrag.

??? question "Eine PDF-Bearbeitung oder ein Export bricht mit „dauerte länger als 10 Minuten“ oder „mehr Arbeitsspeicher als erlaubt“ ab."
    Ein Auftrag im Arbeiter darf höchstens 10 Minuten dauern und 1,5 GB Arbeitsspeicher belegen – damit ein einzelnes riesiges PDF Ablago nicht lahmlegt. Exportiere weniger Mappen auf einmal oder teile ein großes PDF vorher („Seiten“). Läuft der Arbeiter an der Grenze des Containers (`mem_limit`), hilft mehr Arbeitsspeicher für den Container.

??? question "Links in E-Mails zeigen auf localhost."
    Unter **Werkbank → E-Mail und Adresse** die Adresse eintragen, unter der Benutzer Ablago aufrufen.

??? question "Anmeldung klappt hinter dem Proxy nicht."
    Ist die Adresse von Ablago (Werkbank → E-Mail und Adresse) eine `https://`-Adresse, wird das Sitzungs-Cookie nur über HTTPS gesetzt. Rufe Ablago dann auch über HTTPS auf. Steht `ABLAGO_TRUST_PROXY` auf `false` oder auf einer Liste, die den Proxy nicht enthält, glaubt Ablago dem Proxy nicht, dass die Verbindung HTTPS ist – dann die Variable entfernen. Siehe [Hinter einem Reverse-Proxy](installation.md#hinter-einem-reverse-proxy).

??? question "Im Protokoll und bei den Sitzungen steht immer dieselbe IP-Adresse."
    Das ist die Adresse des Reverse-Proxys: Ablago glaubt seinen Angaben nicht. Unter **Technik** nachsehen, was bei `ABLAGO_TRUST_PROXY` steht. Hat der Proxy eine öffentliche Adresse, kann `ABLAGO_TRUST_PROXY` auf diese Adresse oder auf `true` gesetzt werden – mehr unter [Was der Proxy Ablago mitteilt](installation.md#was-der-proxy-dem-dms-mitteilt).

??? question "Hochladen großer Dateien bricht ab."
    Den Reverse-Proxy größere Anfragen erlauben, z. B. bei nginx `client_max_body_size 260m;`. Ablago nimmt Dokumente bis 100 MB, Pakete bis 128 MB und Sammeldateien bis 256 MB an; die Grenze im Proxy sollte etwas darüber liegen. Alle Grenzen: [Technik → Grenzen](technik.md#grenzen).

??? question "Die Oberfläche ist nach einer Design-Änderung unbedienbar."
    `?design=standard` an die Adresse hängen, siehe [Designs](designs.md#eigenes-css).

??? question "Ein Benutzer meldet einen Fehler, den ich nicht nachvollziehen kann."
    [Als dieser Benutzer anmelden](benutzer.md#fehler-nachstellen) und es dort nachstellen.
