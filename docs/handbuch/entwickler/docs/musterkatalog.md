# Musterkatalog { #musterkatalog }

!!! info "Zieht um nach dms-grundlagen"
    Diese Seite gilt für alle Versionen und alle Clients und zieht deshalb in das Repository [dms-grundlagen](https://github.com/motom001/dms-grundlagen/blob/main/grundsaetze/musterkatalog.md) um. Änderungen bitte nur noch dort. Bis die Hilfeseite die Grundlagen selbst zeigt, steht der Text hier weiter.

So sieht es überall gleich aus. Der Musterkatalog ist der Maßstab für alle, die Oberflächen bauen, im Kern wie in Clients. Er setzt die [Grundsätze der Bedienung](grundsaetze.md) um; gebaut werden die Muster mit den [Bausteinen](bausteine.md), und die Musterseite (`/muster` im Testbau) zeigt sie. Jedes Muster hat eine feste Nummer, damit Issues, Pull Requests und Code darauf verweisen können. Unter einem Muster stehen die **Bausteine dazu**; jede Bausteinseite nennt umgekehrt ihre passenden Muster ([Aufbau jeder Bausteinseite](bausteine.md#schema)).

Ein **neues Muster** oder eine Änderung schlägt man in einem Issue vor; der Maintainer entscheidet. Gilt ein Muster noch nicht überall, ist das ein Issue gegen die Stelle, die abweicht, nicht gegen den Katalog.

## A · Auswahl und Eingabe { #a }

### A1 · Mappen, Personen, Organisationen auswählen = wie ein Verweisfeld { #a1 }

Siehe [#602](https://github.com/motom001/dms/issues/602), [#1288](https://github.com/motom001/dms/issues/1288).

- Eine gemeinsame Komponente: Suche beim Tippen, Vorschläge unter dem Feld, Mappentyp je Treffer, gewählte Einträge als [Etiketten](bausteine-etikett.md) mit „✕“, kein eigener Knopf „Suchen“. Passt die Suche nicht im Namen, steht das passende Feld am Treffer.
- **Anlegen:** Neu anlegen steht als **letzter Eintrag der Vorschlagsliste** („+ Neuen Vertrag anlegen …“), immer, auch bei Treffern. Ohne Treffer steht darüber „Kein Vertrag „xyz“ gefunden“, und das Getippte ist vorbelegt. Keine grünen Knöpfe unter Verweisfeldern.
- **Gesetzter Verweis:** Name als Link zur Mappe, dahinter ein kleiner Knopf **✕**. Kein „Ändern“ – ändern heißt entfernen und neu wählen. In Clients: Wert in Akzentfarbe mit dem Symbol des Mappentyps und „›“; antippen öffnet die Mappe.
- Die Verweisart („Bezug“, „Zugehörigkeit“) zeigt nur die Werkbank, nicht die Ablage.
- Hinweis und Fehler hängen per `aria-describedby` auch am Suchfeld einer Mehrfachauswahl.
- Vorbild: Verweisfelder in der Mappe (`MappenWahl`), Mappentypen in der Erweiterten Suche.

**Bausteine dazu:** [Etikett](bausteine-etikett.md#wofuer), [Mehrfachauswahl](bausteine-mehrfachauswahl.md#wofuer).

### A2 · Mehrfachauswahl { #a2 }

Die Auswahl steht unter dem Eingabefeld, damit Felder auf einer Höhe bleiben; Ausschließen ebenso ([Mehrfachauswahl](bausteine-mehrfachauswahl.md)).

**Bausteine dazu:** [Wahlhaken](bausteine-wahlhaken.md#wofuer), [Mehrfachauswahl](bausteine-mehrfachauswahl.md#wofuer).

### A3 · Positiv formulieren { #a3 }

Statt eines verneinten Schalters mit langer Erklärung ankreuzen, **was** passieren soll; je Möglichkeit ein kurzer Hilfetext, bei Dateien die Endungen ([#660](https://github.com/motom001/dms/issues/660)).

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer).

### A4 · Was jemand eingibt, bleibt so { #a4 }

Eigene Werte werden nicht umformatiert (Abrufcode „198405“ bleibt „198405“); erzeugte Werte dürfen gegliedert sein. Ist die Schreibweise egal, steht das dabei ([#666](https://github.com/motom001/dms/issues/666)).

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer), [Eingaben mit Einheit](bausteine-einheit.md#wofuer).

### A5 · Zahlen- und Auswahlfelder prüfen sofort { #a5 }

Grenzen (min/max) und „nur Ziffern“ greifen beim Tippen; sie dürfen Vorschläge haben. Versionen und Lizenzen sind eine Auswahl statt Freitext ([#657](https://github.com/motom001/dms/issues/657), [#651](https://github.com/motom001/dms/issues/651)).

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer), [Eingaben mit Einheit](bausteine-einheit.md#wofuer).

### A6 · Pflicht nur, wenn wirklich nötig { #a6 }

Freiwilliges heißt „(optional)“, kein Sternchen für Pflicht. Ein Haken, der ein Feld zur Pflicht macht, ist anfangs aus ([#666](https://github.com/motom001/dms/issues/666)).

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer).

### A7 · Schalter oder Haken { #a7 }

Siehe [Schalter](bausteine-schalter.md), [Feld](bausteine-feld.md).

- **Schalter = etwas Dauerhaftes, das an oder aus ist:** eine Funktion, ein Dienst, eine Automatisierung. Er bleibt so, bis jemand ihn wieder umstellt. Beschriftung ohne Verb („WebDAV-Laufwerk“, „Automatische Sicherung“), Zustand als Wort daneben („An“, „Aus“). Er wirkt mit der Speicherleiste ([C5](#c5)) oder, wo die Seite keine hat, sofort.
- **Haken = eine Option oder Auswahl** für diesen einen Vorgang oder als Eigenschaft eines Eintrags: „Dokument in dieser Mappe ablegen“, „nur lesend“, „auch beruflich genutzt“, Bestätigungen („Ich habe … gesichert“). Ein Haken wirkt erst mit dem Speichern bzw. dem Hauptknopf des Vorgangs.
- **Prüffrage:** Schaltet man damit etwas ein, das danach weiterläuft? → Schalter. Wählt man aus, wie *dieser* Vorgang bzw. *dieser* Eintrag sein soll? → Haken. Zwei bis vier gleichrangige Wahlen → Umschalter ([C17](#c17)). Haken immer positiv formulieren ([A3](#a3)).
- Ein Zustand steht an genau einer Stelle ([C9](#c9)): Wo oben ein Schalter steht, wiederholt „Stand“ ihn nicht.

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer), [Schalter](bausteine-schalter.md#wofuer), [Wahlhaken](bausteine-wahlhaken.md#wofuer).

### A8 · Datumsfeld mit Kalender und Kalenderwoche { #a8 }

Siehe [Datum](bausteine-datum.md), [#1496](https://github.com/motom001/dms/issues/1496).

- Ein Mausklick ins Feld öffnet den Kalender, ohne den Fokus zu nehmen; wer weitertippt, tippt ins Feld. Mit der Tastatur öffnet nichts von selbst, nur Alt + Pfeil runter oder der Knopf im Feld.
- Vor jeder Woche steht die Kalenderwoche nach ISO 8601 („Ende KW 50“ schnell eintragen).
- Am Handy öffnet Tippen ins Feld die Auswahl des Systems; der Kalender mit Kalenderwochen kommt über den Knopf, als Blatt von unten.
- Der Kalender klappt auf wie jedes Menü ([C18](#c18)).

**Bausteine dazu:** [Datum](bausteine-datum.md#wofuer).

## B · Hinweise, Ergebnisse, Rückfragen { #b }

### B1 · Hinweis-Kästen { #b1 }

Satz oben, Liste und Knöpfe darunter, links bündig. Nie Text links und Liste oder Knöpfe weit rechts ([#662](https://github.com/motom001/dms/issues/662), [#665](https://github.com/motom001/dms/issues/665)).

### B2 · Das Ergebnis erscheint dort, wo geklickt wurde { #b2 }

An der Stelle des auslösenden Knopfs, nichts springt; darunter die nächsten Schritte, Hauptknopf zuerst. Auch bei gescrollter Seite sichtbar, nie oben auf der Seite außer Sicht. Kein versehentliches zweites Auslösen („Neu erstellen“ statt eines weiter aktiven Knopfs). Ein Knopf oder Link führt genau zu dem, was er nennt ([Knopf](bausteine-knopf.md), [#986](https://github.com/motom001/dms/issues/986)).

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer).

### B3 · Meldungen sagen, warum und was zu tun ist { #b3 }

Eine gesperrte Aktion erklärt sich mit ⓘ am gestrichelten Knopf, die Erklärung kommt auf Klick ([Leitsätze für Knöpfe](bausteine.md#leitsaetze), Satz 6). Lücken nennen ihren Grund und springen zur Stelle. Erfolg sagt eindeutig, was passiert ist („per E-Mail gesendet“ oder „nicht gesendet“). Warnungen entlasten erst und sagen dann, was zu tun ist.

**Bausteine dazu:** [Speicherleiste](bausteine-speicherleiste.md#wofuer), [Rückfrage](bausteine-rueckfrage.md#wofuer).

### B4 · Rückfragen im eigenen Dialog { #b4 }

Nie im Browser-Fenster `confirm()`. **Rot erst hier:** Bei gefährlichen Aktionen ist der Bestätigungsknopf der Rückfrage rot gefüllt, der Fokus startet auf „Abbrechen“. Auf der Seite davor ist nichts rot ([C14](#c14)).

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer), [Fassungen](bausteine-fassungen.md#wofuer), [Menü](bausteine-menue.md#wofuer), [Rückfrage](bausteine-rueckfrage.md#wofuer).

### B5 · Ein Fehler stoppt nicht still alles Weitere { #b5 }

Was übersprungen wurde, steht da ([#646](https://github.com/motom001/dms/issues/646), [#711](https://github.com/motom001/dms/issues/711)).

### B6 · Ruhige Fehlermeldungen { #b6 }

Kein Rot für Lösbares. Die Ursache steht in Alltagssprache, und es gibt immer einen Ausweg (Kamera: „Etwas mehr Licht hilft“ + „Selbst auslösen“). Rot nur für echte Fehler und Sicherheit. **Abgrenzung:** Ein falscher Eintrag im Feld und eine gescheiterte Handlung am Knopf sind Fehler: rot mit Symbol und einem Satz, wie es richtig wird. B6 meint Hinweise im Ablauf (Kamera, Zustand, „noch nichts da“): dafür kein Rot.

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer).

### B7 · Meldungen nach Schwere, Akzeptieren wird protokolliert { #b7 }

Reihenfolge rot → gelb → Hinweis. Nur Gelbes und Hinweise lassen sich mit freiwilliger Begründung **zur Kenntnis nehmen**, Rotes nie. Akzeptiertes steht eingeklappt unten („Bewusst akzeptiert (n)“), mit Eintrag im Protokoll, und kommt wieder nach oben, wenn die Meldung schwerer wird oder erneut auftritt ([#816](https://github.com/motom001/dms/issues/816)).

**Bausteine dazu:** [Zahl](bausteine-zahl.md#wofuer).

### B8 · Hinweis in der Übersicht { #b8 }

Alle Hinweise in der Übersicht der Werkbank folgen einem Aufbau ([Muster: Hinweis in der Übersicht](bausteine.md#hinweis-uebersicht), [#1511](https://github.com/motom001/dms/issues/1511)).

**Bausteine dazu:** [Kachel](bausteine-kachel.md#wofuer).

## C · Aufbau der Seiten { #c }

### C1 · Dreiteilung links · Mitte · rechts { #c1 }

Für alles, was wächst: Liste in der Mitte, oben „+ …“, rechts das Einzelne bzw. der Assistent. Kleine Einstellungen kommen ohne Mitte aus. **Jede Sammlung zum Anlegen und Bearbeiten bekommt die Mitte**, auch wenn sie anfangs klein ist (Vorbild: Stempel) ([Grundsatz 1](grundsaetze.md#dreiteilung)).

**Bausteine dazu:** [Suche](bausteine-suche.md#wofuer), [Bereiche](bausteine-bereiche.md#wofuer).

### C2 · Ein Thema je Werkbank-Eintrag { #c2 }

Verschiedene Themen auf einer Seite trennen. Umgekehrt **ein Thema nicht auf mehrere Einträge verteilen**. Gruppen haben höchstens sieben Einträge ([#354](https://github.com/motom001/dms/issues/354)). Einstellungen, die vom **Ort** abhängen (Land, Bundesland, Zeitzone, Feiertage), stehen gesammelt unter Einstellungen → Region.

### C3 · Assistenten Schritt für Schritt mit Zurück { #c3 }

Im selben Erscheinungsbild wie die übrige Oberfläche ([Schrittleiste](bausteine-schrittleiste.md)).

- **Ohne einzelne Speichern-Knöpfe:** „Weiter“ übernimmt die sichtbaren Vorschläge (gekennzeichnet „vorgeschlagen – wird mit ‚Weiter‘ übernommen“). Leere optionale Felder bleiben leer, keine versteckten Vorgaben. Zurück und Weiter stehen immer unten. Angelegt wird erst nach der Zusammenfassung mit „Jetzt einrichten“.

**Bausteine dazu:** [Schrittleiste](bausteine-schrittleiste.md#wofuer).

### C4 · Formularzeilen { #c4 }

Beschriftung und Feld bleiben zusammen, nichts zerreißt bei schmalen Fenstern.

- **Aufbau je Feld:** Beschriftung · Eingabe · Fehler · Hinweis. Der Fehler steht direkt unter der Eingabe. Ein Haken steht in der Eingabezeile, seine Beschreibung in der Hinweiszeile; das „?“ gehört an die Beschriftung.
- **Jedes Eingabeelement steht im Feldrahmen** ([Feld](bausteine-feld.md)). Keine Seite baut Beschriftung, Hinweis, Fehler oder `aria` selbst. Zustände: leer, gefüllt, Hinweis, optional, Fehler, gesperrt mit Grund im Hinweis, nur lesen (gestrichelt), Auswahl, mehrzeilig, Haken, Gruppe, Hover, Fokus – alle auf der Musterseite.

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer), [Eingaben mit Einheit](bausteine-einheit.md#wofuer), [Datum](bausteine-datum.md#wofuer).

### C5 · Speichern über die Speicherleiste { #c5 }

Hauptknopf und „Verwerfen“, nicht gemischt mit Sofort-Schaltern auf einer Seite. **Eine Leiste für Ablage und Werkbank:** Hauptknopf blau („<Gegenstand> speichern“ bzw. „anlegen“), „Verwerfen“ als Knopf mit Rand (nicht rot, ohne Rückfrage beim Klick), ohne Änderung blass. Links ein fester Platz für „… löschen“ als Gefahr-Knopf in normaler Größe, auf einer Linie mit den anderen. Siehe [Speicherleiste](bausteine-speicherleiste.md).

**Bausteine dazu:** [Speicherleiste](bausteine-speicherleiste.md#wofuer), [Schalter](bausteine-schalter.md#wofuer), [Bereiche](bausteine-bereiche.md#wofuer).

### C6 · „+ …“ nur, wo man etwas anlegt { #c6 }

Ein Anlege-Knopf steht nur über einer Liste, in der man wirklich etwas anlegt, nicht auf Seiten, die nur Einstellungen zeigen ([#649](https://github.com/motom001/dms/issues/649)).

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer), [Mehrfachauswahl](bausteine-mehrfachauswahl.md#wofuer).

### C7 · Hilfe „?“ in der Überschrift { #c7 }

Sie führt ins Handbuch, an die passende Stelle ([#601](https://github.com/motom001/dms/issues/601)).

**Bausteine dazu:** [Feld](bausteine-feld.md#wofuer).

### C8 · Ein Link führt woanders hin, ein Knopf tut etwas { #c8 }

Handlungen wie „Ausschalten“, „Kopieren“, „Löschen“ sind Knöpfe, gleich gestaltet und nebeneinander; ein Link wechselt nur die Seite ([#706](https://github.com/motom001/dms/issues/706), Leitsatz 7 der [Knöpfe](bausteine.md#leitsaetze)).

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer), [Kachel](bausteine-kachel.md#wofuer), [Tabelle](bausteine-tabelle.md#wofuer), [Aufklapper](bausteine-aufklapper.md#wofuer).

### C9 · Ein Zustand wird an genau einer Stelle gezeigt und geändert { #c9 }

Beispiel: An und aus einer Automatisierung stehen nicht als Haken unten beim Anlegen und als Knopf oben danach. Verwandt: jede Einstellung hat genau einen Ort ([Grundsatz 3](grundsaetze.md#ein-ort)).

**Bausteine dazu:** [Schalter](bausteine-schalter.md#wofuer).

### C10 · Gleiches gleich: Muster wiederholen, nicht neu erfinden { #c10 }

Innerhalb eines Clients gibt es **eine** Ausführung je Element: Suchfeld, Listenzeile, Feldkarte, Verweisfeld ([A1](#a1)), Abschnitt mit Anzahl ([C11](#c11)), Hauptknopf ([C12](#c12)). Das Suchfeld ist überall dasselbe; zurück geht es über die Navigation, nicht über einen eigenen Knopf im Suchfeld ([Grundsatz 13](grundsaetze.md#gleiches-gleich)).

**Bausteine dazu:** [Reiter](bausteine-reiter.md#wofuer), [Platzhalter](bausteine-platzhalter.md#wofuer).

### C11 · Verknüpfungen als Abschnitte mit Anzahl { #c11 }

Verknüpfungsregister erscheinen als Abschnitte mit Überschrift und Anzahl; bei mehr als zwei Einträgen „Alle n anzeigen“.

**Bausteine dazu:** [Reiter](bausteine-reiter.md#wofuer), [Tabelle](bausteine-tabelle.md#wofuer).

### C12 · Hauptknopf unten { #c12 }

Auch wenn die Plattform oben rechts erlaubt; oben rechts wird er leicht übersehen. Gilt für Clients und für Assistenten und Dialoge der Oberfläche; in Formularen der Oberfläche ist es die Speicherleiste ([C5](#c5)).

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer), [Speicherleiste](bausteine-speicherleiste.md#wofuer), [Schrittleiste](bausteine-schrittleiste.md#wofuer).

### C13 · Sonderfälle als eingeklappte Gruppe oben { #c13 }

Kopfzeile mit Anzahl und Zusammensetzung („Systemkonten (5) · 4 Pakete · 1 Automatisierung“). Auffälligkeiten sind auch eingeklappt als Kennzeichen sichtbar; auf oder zu wird je Person gemerkt. Siehe [#817](https://github.com/motom001/dms/issues/817).

**Bausteine dazu:** [Bereiche](bausteine-bereiche.md#wofuer), [Aufklapper](bausteine-aufklapper.md#wofuer).

### C14 · Knopfarten: fest, überall gleich { #c14 }

Siehe [Knopf](bausteine-knopf.md).

- **Anlegen** grün, nur für „+ …“. Die Beschriftung beginnt mit „+“ und **nennt den Gegenstand** („+ Vertrag“, „+ Mappentyp“, „+ Benutzer“; kein bloßes „+ Neu“, [#1296](https://github.com/motom001/dms/issues/1296)).
- **Haupt** blau gefüllt, höchstens einer je Bereich.
- **Neben** mit Rand.
- **Gefahr** auf der Seite wie Neben mit Symbol, bei Hover und Fokus werden Schrift und Rand rot. Löscht, sperrt oder meldet ab und **fragt immer** im eigenen Dialog nach; erst dort ist der Bestätigungsknopf rot gefüllt ([B4](#b4)).
- **Link** nur für Wege ([C8](#c8)).
- Größen normal und klein. Keine freien Klassen, auch keine Farbklassen über `className`.
- Die **Leitsätze für Farbe und Zustände** (Blau ist die Hauptaktion, Grün heißt „etwas Neues anfangen“, Verwerfen mit Rand, auf der Seite nichts rot, Rot gefüllt nur in der Rückfrage, zwei Arten von „geht nicht“, ein Rand heißt Knopf, ruhige Zahlen in der Navigation) stehen mit Begründung unter [Leitsätze für Knöpfe](bausteine.md#leitsaetze).
- **Nach einer eigenen Änderung steht bis zur neuen Zahl der Platzhalter, nie die alte Zahl** ([Zahl](bausteine-zahl.md#bedeutung), #1878).
- **Gestrichelt heißt „für dich gesperrt“**, wie „nur lesen“ am Feld ([C4](#c4)). Einzige Ausnahme: Flächen zum Hineinziehen von Dateien („Datei hierher ziehen“) dürfen gestrichelt sein, weil man das von überall so kennt.
- **0 wird in der Navigation immer gezeigt** (leise grau), damit man sieht, dass wirklich nichts mehr da ist. Einträge, die es gerade nicht gibt (Papierkorb ausgeschaltet), bleiben weg.
- Zustände überall gleich: Hover und Fokus sichtbar für **alle** Arten, hell und dunkel; „läuft“ bleibt an seinem Platz; Ergebnis und Fehler direkt am Knopf ([B2](#b2)), auch Fehler eines asynchronen Klicks. Ein Knopf nur mit Symbol hat eine Beschriftung für Screenreader.

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer), [Speicherleiste](bausteine-speicherleiste.md#wofuer), [Etikett](bausteine-etikett.md#wofuer), [Zahl](bausteine-zahl.md#wofuer), [PaketChip](bausteine-paketchip.md#wofuer), [Menü](bausteine-menue.md#wofuer), [Schrittleiste](bausteine-schrittleiste.md#wofuer), [Rückfrage](bausteine-rueckfrage.md#wofuer).

### C15 · Editor rechts: Sprungleiste + Bereiche { #c15 }

Siehe [Bereiche](bausteine-bereiche.md).

- **Aufbau:** Oben die Sprungleiste mit allen Bereichen und „Alle aufklappen / Alle zuklappen“, darunter die Bereiche zum Auf- und Zuklappen, zugeklappt mit Kurzinfo. Erst **ab drei Bereichen**; kleinere Editoren zeigen ihre Bereiche fest offen, ohne Leiste und ohne Klappen.
- **Reihenfolge und Namen:** *Grunddaten* zuerst, dann in der Reihenfolge, in der man den Eintrag einrichtet; Ausprobieren, Stand und Verlauf ans Ende. Namen kurz und je Editor gleich.
- **Offen oder zu:** Neu ist alles offen. Bestehende Einträge öffnen wie zuletzt auf diesem Gerät, sonst zugeklappt. Ein Anker in der Adresse öffnet seinen Bereich. Editoren ohne Speichern (nur Ansehen und Sofortaktionen) starten offen.
- **Ein Speichern je Editor** ([C5](#c5)) unten in der Speicherleiste. Sofortaktionen (Testen, Abrufen, Zurücksetzen, Sperren) bleiben sofort und stehen in ihrem Bereich.
- **Fehler öffnen ihren Bereich:** Der Bereich bekommt einen roten Rahmen und „Fehler“, der Sprung wird rot mit „!“. Rot im Rahmen eines Bereichs heißt nur „Fehler“, es gibt keine rot gefärbte Gefahrenzone.
- **Überschriften:** Der Bereich trägt die Überschrift; darin keine zweite Überschrift mit demselben Wort und kein weiterer Kasten.
- **Tastatur:** Ein Sprung öffnet den Bereich, rollt hin und setzt den Fokus auf dessen Kopf. „Alle aufklappen“ gibt es nur einmal je Editor; aufklappbare Einträge innerhalb eines Bereichs heißen anders („Alle Einträge aufklappen“).
- **Am Handy:** Sprünge mindestens 44 px hoch, die Leiste bricht um und rollt mit ([D6](#d6)).
- **Kopfzeile über dem Titel:** nur die Art in der Einzahl („Nummernkreis“, „Postfach“, „Benutzer“ …). Verweise auf Bereiche sind Sprünge, kein „oben unter …“.

**Bausteine dazu:** [Bereiche](bausteine-bereiche.md#wofuer), [Aufklapper](bausteine-aufklapper.md#wofuer).

### C16 · Liste in der Mitte: Suchfeld oben, Filter darunter { #c16 }

Ein Suchfeld für alle Listen (Lupe, „×“ und Esc leeren, Suche beim Tippen, Umlaut-Varianten). Darunter die Filter der Liste, darunter die Zahl („12 Treffer“, ohne Suche „30 Mappentypen“). Jeder Treffer zeigt hervorgehoben, wo er gefunden wurde („+ 3 weitere“). Ohne Treffer ein Satz und „Suche und Filter zurücksetzen“. Am Handy bleibt die Suche beim Rollen oben. Siehe [Suche](bausteine-suche.md).

**Bausteine dazu:** [Suche](bausteine-suche.md#wofuer).

### C17 · Umschalter für zwei bis vier gleichrangige Wahlen { #c17 }

Genau eine Wahl ist an; er ändert, **wie** etwas arbeitet (Startseite „Fragen · Suchen“). Für Inhalte darunter gibt es Reiter, nicht den Umschalter. Kurze Wahlen (ein Wort), unauffällig neben dem Feld; die gewählte ist nicht nur an der Farbe erkennbar. Tastatur wie Optionsfelder (Pfeiltasten, Tab nur auf die gewählte Wahl); am Handy je Wahl 44 × 44 px. Siehe [Umschalter](bausteine-umschalter.md).

**Bausteine dazu:** [Reiter](bausteine-reiter.md#wofuer), [Umschalter](bausteine-umschalter.md#wofuer).

### C18 · Lage von Menüs: unten, wenn Platz ist, sonst oben, nie über dem Assistenten { #c18 }

Menüs liegen fest im Fenster und erzeugen keine Rollleiste der Seite. Sie öffnen nach unten, wenn dort genug Platz ist (der Platz des Assistenten unten rechts zählt nicht mit), sonst nach oben. Gilt für alle aufklappenden Elemente (Menüs „⋯“, „Mappe ▾“, Kalender aus [A8](#a8)). Siehe [Menü](bausteine-menue.md), [#1488](https://github.com/motom001/dms/issues/1488).

**Bausteine dazu:** [Datum](bausteine-datum.md#wofuer), [Menü](bausteine-menue.md#wofuer), [Mehrfachauswahl](bausteine-mehrfachauswahl.md#wofuer).

## D · Texte und Darstellung { #d }

### D1 · Einzahl und Mehrzahl { #d1 }

Es heißt „1 Mappe“ und „2 Mappen“. Mappentypen haben dafür ein Feld „Mehrzahl“: Listen zeigen „12 Verträge“, bei einer Mappe „1 Vertrag“; ohne Mehrzahl bleibt „12 × Vertrag“. Post hat bewusst keine Mehrzahl ([#1446](https://github.com/motom001/dms/issues/1446)).

**Bausteine dazu:** [Zahl](bausteine-zahl.md#wofuer), [Eingaben mit Einheit](bausteine-einheit.md#wofuer), [Suche](bausteine-suche.md#wofuer).

### D2 · Keine internen Kürzel { #d2 }

Keine Modulnamen wie „konto“ in der Oberfläche, sondern verständliche Namen aus der Sprachdatei ([#682](https://github.com/motom001/dms/issues/682)).

**Bausteine dazu:** [Platzhalter](bausteine-platzhalter.md#wofuer).

### D3 · Sätze, die stimmen { #d3 }

Keine Platzhalter-Sätze („Das wird angelegt …“), die nicht zum Inhalt passen ([#643](https://github.com/motom001/dms/issues/643)).

**Bausteine dazu:** [Kachel](bausteine-kachel.md#wofuer), [Fassungen](bausteine-fassungen.md#wofuer), [Rückfrage](bausteine-rueckfrage.md#wofuer).

### D4 · Zustand zeigen, ohne Daten zu ändern { #d4 }

Z. B. deaktivierte Benutzer durchgestrichen statt umbenannt ([#663](https://github.com/motom001/dms/issues/663)).

**Bausteine dazu:** [Etikett](bausteine-etikett.md#wofuer).

### D5 · Begriffe aus dem Glossar { #d5 }

Du-Form, Fachwörter nur mit Erklärung, Daten und Zahlen im Format der Sprache; einfarbige Symbole (Lucide über `<Symbol>`), gleiche Farben mit gleicher Bedeutung.

- Lucide ist auch der Symbolsatz der Clients.
- **Wegangaben so, wie man klickt:** „Mein Konto → Sicherheit → …“.
- **Zielgruppe in Texten:** „zu Hause und kleine Betriebe“, nicht nur Haushalt. Begriffe müssen für Lena **und** einen Betrieb passen (z. B. „Aufbewahrung abgelaufen“ statt „Darf weg“).
- **Ein Wort, eine Zahl:** Gleiche Begriffe zählen überall gleich.

**Bausteine dazu:** [Platzhalter](bausteine-platzhalter.md#wofuer).

### D6 · Am Handy { #d6 }

Nichts ist breiter als der Bildschirm, Menüs bleiben im Bild, Tippziele mindestens 44 × 44 px; Ziehen und Ablegen immer mit einer Alternative für Tastatur und Finger. Die Tippfläche gehört in die Bausteine (`pointer: coarse`), nicht in Einzelregeln je Seite ([Am Handy](bausteine.md#handy)).

**Bausteine dazu:** [Knopf](bausteine-knopf.md#wofuer), [Tabelle](bausteine-tabelle.md#wofuer), [Umschalter](bausteine-umschalter.md#wofuer), [Menü](bausteine-menue.md#wofuer), [Wahlhaken](bausteine-wahlhaken.md#wofuer).

## E · Verhalten { #e }

### E1 · Bearbeiten geht vor Automatisierung { #e1 }

Nichts im Hintergrund blockiert die Arbeit; höchstens ein Hinweis.

### E2 · Updates ändern nichts heimlich { #e2 }

Unterschiede werden gezeigt. Beim Rückbau fester Erinnerungen bleibt das Verhalten gleich. Fällt etwas aus der Schnittstelle weg, steht es ausdrücklich im Änderungsprotokoll, und die Clients ziehen vorher nach.

**Bausteine dazu:** [PaketChip](bausteine-paketchip.md#wofuer), [Fassungen](bausteine-fassungen.md#wofuer).

### E3 · Sichtbarkeit schafft Vertrauen { #e3 }

Was automatisch passiert, hat einen Verlauf ([#675](https://github.com/motom001/dms/issues/675), [#707](https://github.com/motom001/dms/issues/707)).

**Bausteine dazu:** [PaketChip](bausteine-paketchip.md#wofuer), [Fassungen](bausteine-fassungen.md#wofuer).

### E4 · Wege nach draußen sind benannt { #e4 }

Wo etwas das Gerät verlässt, sagen Oberfläche bzw. Handbuch in einem Satz, **was** hinausgeht, **wohin** und **wer** es eingeschaltet hat. Alle Wege stehen zusätzlich in einer Übersicht ([Wege nach draußen](nach-draussen.md#wege-nach-draussen)).

### E5 · Aufgaben verhalten sich gleich, egal woher sie kommen { #e5 }

Ob eine Aufgabe eingebaut entsteht, aus einer Automatisierung oder aus einem Paket: Sie geht bei Abwesenheit oder Deaktivierung an die **Vertretung**, sie **erledigt sich selbst**, wenn ihr Anlass wegfällt (Datum geändert oder geleert, Post zugeordnet, Abwesenheit beendet), und ihre **Art** bleibt erkennbar (Frist, Erinnerung, Post für dich, Zugewiesen, Vertretung), in Zu erledigen, Kalender und Zähler.

- **Eine Aufgabe kommt, wenn sie zu tun ist:** keine Vorschau „demnächst“, die Vorlaufzeiten zurückrechnet. Nach vorn schaut man im Kalender auf die Termine selbst.

### E6 · „Was darf raus“ und „welcher Weg“ getrennt { #e6 }

Ob Titel oder Inhalte außerhalb der App erscheinen (Mitteilungen, Kalender, Widget), ist **eine** Einstellung an **einem** Ort mit **einer** Begründung. Die Wege selbst haben nur Ein/Aus und Ziel. Verwandt: [C9](#c9), [E4](#e4).

### E7 · Eine Mitteilung führt direkt zur Sache { #e7 }

Eine Mitteilung zu einer Sache öffnet genau diese Sache, eine Sammel-Mitteilung die Liste. Zurück führt in den Bereich, zu dem die Sache gehört (Mitteilung „Frist“ → Mappe mit Kasten „Deine Aufgabe“, Zurück = „Zu erledigen“). Gilt auch für Links in E-Mails und in der Zusammenfassung.

### E8 · Weitergeben zählt erst, wenn es abgeschlossen ist { #e8 }

Ein Eintrag in der Historie entsteht erst nach „gesendet“, nicht beim Öffnen des Teilen-Blatts ([#827](https://github.com/motom001/dms/issues/827)).

## F · Marke { #f }

### F1 · Name, Logo und Farben überall gleich { #f1 }

Auf der Startseite (`dms-website`), der Katalog-Webseite, im Handbuch, in der Oberfläche und in den Clients. Der Name ist **Ablago**. Logo und Farben kommen nur aus dem Ordner `marke/` von [dms-website](https://github.com/motom001/dms-website) ([Clients](clients.md#gleich-in-allen-clients)). Die Handbücher haben eine gemeinsame Markenfarbe und unterscheiden sich über Abstufungen.

### F2 · Nichts von Dritten laden { #f2 }

Startseite, Handbücher, Katalog-Webseite, Oberfläche und Clients binden keine Schriften, Skripte oder Bilder fremder Dienste ein; Links nach draußen sind erlaubt ([Was jeder Beitrag einhält](index.md#was-jeder-beitrag-einhalt)).
