# Grundsätze der Bedienung { #grundsaetze }

Ablago bekommt laufend neue Funktionen und Einstellungen. Damit die Bedienbarkeit dabei nicht unter die Räder kommt, gelten diese Grundsätze für den Kern, für Pakete und für alle Clients. Wie die Grundsätze im Einzelnen aussehen, beschreibt der [Musterkatalog](musterkatalog.md). Gebaut werden sie mit den [Bausteinen](bausteine.md). Für wen sie gelten, steht unter [Für wen wir bauen](personas.md).

Prüfmaßstab Nr. 1 ist **Lena**: kein IT-Hintergrund, sie kennt Ordner und Banking-App, aber kein Dokumentenmanagement. Im kleinen Haushalt verwaltet sie Ablago oft selbst. Darum muss auch die Werkbank für sie verständlich sein.

## Die Grundsätze { #liste }

### 1 · Dreiteilung überall: von links nach rechts arbeiten { #dreiteilung }

- **Links:** wählen, wo ich bin (Navigation, Ansichten, Bereiche).
- **Mitte:** Überblick, die Liste dessen, was es dort gibt.
- **Rechts:** das Einzelne ansehen und bearbeiten. Hier ist man fertig.
- Wer Ablago benutzt, weiß immer: **links anfangen, nach rechts durcharbeiten, rechts fertig.**
- Das gilt in der Ablage, in der Werkbank und in Mein Konto. Ablage und Werkbank nutzen dieselbe Komponente (`Dreiteilung`).
- Am Handy werden die drei Bereiche zu Schritten nacheinander, mit Zurück.

**Drei Ebenen statt vier.** Links steht die Gruppe, in der Mitte stehen ihre Unterkategorien oder Einträge, rechts die Einstellung selbst. Steckt eine Liste *in* einer Gruppe, droht eine vierte Ebene (Gruppe → Postfächer → Postfach → Einstellung). Dann gilt:

- **Große Sammlungen**, die regelmäßig wachsen (Mappentypen, Ansichten, Benutzer), bekommen links einen eigenen Eintrag. Die Mitte ist die Liste, rechts steht das Einzelne.
- **Kleine Sammlungen** (Postfächer, Designs, Nummernkreise …) erscheinen in der Mitte als Abschnitt mit ihren Einträgen direkt darunter. Ein Klick öffnet rechts die Einstellungen des Eintrags.
- **Lange Einzelseiten** werden in der Mitte in ihre Unterkategorien geteilt; rechts steht nur das Gewählte.

### 2 · Die Werkbank nach Aufgaben gruppieren, nicht nach Technik { #nach-aufgaben }

Die Gruppen der Werkbank heißen nach dem, was man erledigen will (Ablage aufbauen, Benutzer und Sicherheit, Daten sichern …), nicht nach der Technik dahinter. Eine Gruppe hat höchstens sieben Einträge, und ein Thema steht in genau einem Eintrag (Musterkatalog [C2](musterkatalog.md#c2)).

### 3 · Jede Einstellung hat genau einen Ort { #ein-ort }

- Keine doppelten Eingabestellen. Von anderswo führen nur **Verweise** dorthin („einstellen unter …“).
- Persönliches gehört in Mein Konto, was für die ganze Ablage gilt, in die Werkbank. Gibt es beides (z. B. Uhrzeit der Zusammenfassung: Vorgabe in der Werkbank, eigene in Mein Konto), steht an beiden Stellen, was wo gilt.
- Ein Zustand wird an genau einer Stelle gezeigt und geändert (Musterkatalog [C9](musterkatalog.md#c9)).

### 4 · Einfach zuerst, alles Weitere auf Wunsch { #einfach-zuerst }

- Wer verwaltet, wählt, **welche Bereiche der Werkbank er sieht**. Die Stufen folgen den Personas: Einsteiger, Haushalt, Selbständig, Betrieb und Alles (`shared/src/werkbankansicht.ts`), passend zur Wahl im Einrichtungsassistenten.
- **Ausblenden heißt nicht abschalten.** Funktionen laufen weiter; Links, Hilfe und Suche führen hin.
- **Probleme kommen immer durch.** Warnungen ausgeblendeter Bereiche erscheinen trotzdem in der Übersicht, mit „anzeigen“.
- **Was benutzt wird, bleibt sichtbar** oder bekommt einen Hinweis (z. B. ein eingerichtetes Postfach).
- Das Handbuch sagt: „Wenn du … brauchst, blende … ein.“
- Fortgeschrittene Begriffe (API, Konsole, Debug) gehören nicht auf Lenas Weg.

### 5 · Ein Wort je Sache { #begriffe }

- Ein Wort je Sache, in Oberfläche, Handbuch, Hilfen und Meldungen gleich: Mappe, Mappentyp, Ansicht, Register, Dokument, Post, Aufgabe, Frist, Erinnerung, Werkbank, Ablage … Quelle ist das [Glossar](https://help.ablago.app/benutzer/aktuell/begriffe/) (`docs/glossar.yml`).
- Aufpassen bei ähnlichen Wörtern, z. B. „Zu erledigen“ (Aufgaben), „Eingangsordner“ (Post aus einem Ordner), „Postfächer“ (E-Mail) und „Neue Post“.
- Gleiche Begriffe zählen überall gleich (Musterkatalog [D5](musterkatalog.md#d5)).

### 6 · Für wen wir schreiben: die Personas { #personas }

- Bei jedem Thema zurück zu den [Personas](personas.md): Für wen? Geht es zu weit? Zurückdrehen? Fokus halten oder bewusst verschieben?
- Versteht Lena jedes Wort auf ihrem Weg ohne Erklärung? Neue Begriffe vor dem Release einstufen: Alltagswort, mit Erklärung oder Fachwort. Fachwörter auf ihrem Weg vermeiden oder immer erklären.
- Begriffe müssen für Lena **und** einen Betrieb passen.

### 7 · Einheitliche Muster { #muster }

- **Speichern:** ein Muster überall, die [Speicherleiste](bausteine-speicherleiste.md): Knopf unten, erst aktiv bei einer Änderung, Meldung danach. Oder bewusst „sofort wirksam“ bei Schaltern, aber nicht gemischt auf einer Seite (Musterkatalog [C5](musterkatalog.md#c5)).
- **Gefährliches:** Auf der Seite ist nichts rot. Der Knopf sieht aus wie ein Nebenknopf mit Symbol und fragt immer im eigenen Dialog von Ablago nach, nie im Browser-Fenster `confirm()`. Erst dort ist der Bestätigungsknopf rot gefüllt. Was passiert ist, steht in der Historie ([Leitsätze für Knöpfe](bausteine.md#leitsaetze)).
- **Zustand:** Warnungen links an der Navigation und in der Übersicht, gleiche Farben mit gleicher Bedeutung (gut, Hinweis, Warnung, Fehler).
- **Hilfe:** Jeder Abschnitt hat sein „?“ zur passenden Stelle im Handbuch. Überschriften in Oberfläche und Handbuch sind gleich.
- **Texte:** Du-Form, kurz, Fachwörter nur mit Erklärung, Zahlen und Daten im Format der Sprache ([Texte und Sprachen](texte.md)).
- **Leere Zustände** erklären den nächsten Schritt.
- **Symbole:** einfarbig über die Komponente `<Symbol>` (Lucide) statt bunter Emoji. Sie passen sich Hell, Dunkel und Designs an. Der Test `web/test/symbole.test.ts` sperrt neue Emoji in der Oberfläche.

### 8 · Am Handy { #handy }

- **Nichts ist breiter als der Bildschirm.** Leisten mit vielen Einträgen wischen in sich seitlich; Kacheln stehen einspaltig. Die Rauchtests prüfen auch in Handybreite.
- **Aufklappmenüs bleiben im Bild**, am rechten Rand des Knopfes ausgerichtet oder als Blatt von unten.
- **Feste Leisten verdecken nichts.** Die Speicherleiste ist am Handy einzeilig und erscheint nur bei ungespeicherten Änderungen.
- **Erfassen und Ordnen trennen:** Unterwegs zählt schnelles Festhalten (ein Tipp zur Kamera, Serie, weitere Seiten). Zuordnen geht später.
- **Keine stillen Vorbelegungen mit falschem Inhalt** (z. B. Absender = wer hochgeladen hat). Lieber leer lassen und als „fehlt“ zeigen.
- Tippflächen mindestens 44 × 44 px ([Am Handy](bausteine.md#handy)).

### 9 · Barrierefreiheit { #barrierefreiheit }

Tastatur, sichtbarer Fokus, Beschriftungen für Screenreader und ausreichende Kontraste gehören in die [Bausteine](bausteine.md#regeln). Wer sie benutzt, bekommt sie mit; wer daran vorbeibaut, verliert sie.

### 10 · Sprachprofile: dieselbe Sprache, andere Worte { #sprachprofile }

*Geplant.* Gebaut ist heute die Sie-Fassung des Deutschen (`de-formal`, [Texte und Sprachen](texte.md)).

- Neben Deutsch und Englisch soll es innerhalb einer Sprache **Profile je Zielgruppe** geben: „Privat“ für Familien und „Betrieb“ für Firmen.
- Ein Profil ist **keine eigene Übersetzung**, sondern Grundtext plus eine kleine Ersetzungsliste (etwa 20 bis 40 Begriffe), z. B. Haushalt / Betrieb, du / Sie, „Name des Haushalts“ / „Name des Betriebs“, Beispiele wie Waschmaschine / Firmenwagen.
- Es wird **einmal je Installation** gewählt, im Einrichtungsassistenten, später in der Werkbank änderbar, nicht je Person.
- Quelle ist das Glossar: je Begriff eine Spalte je Profil.
- Texte möglichst **neutral formulieren** („Mappe anlegen“, „Speichern“), damit der Unterschied klein bleibt.

### 11 · Verwalten in Bereichen { #verwalten }

Verwalten ist ein Recht an einer Person, aufgeteilt nach den Bereichen der Werkbank ([Wer darf Ablago verwalten?](https://help.ablago.app/admin/aktuell/verwalten/)). Für neue Werkbank-Seiten heißt das:

- Bereiche so schneiden, dass sie eine sinnvolle Einheit für ein Recht sind.
- Der Server prüft dasselbe wie die Oberfläche, auf jeder Route, mit Test. Eine Seite auszublenden ist kein Schutz.
- Was auf Umwegen an alle Daten führt, trägt das Zeichen „Gibt Zugriff auf alle Daten“.
- Schnittstelle und Konsole halten dieselben Regeln ein.

### 12 · Tipps und Rundgänge in jedem Client mitdenken { #tipps-und-rundgaenge }

Ablago kann viel. Menschen sollen es **nebenbei und in Ruhe kennenlernen**, ohne Handbuch und ohne Unterbrechung. Deshalb prüft **jeder Client** (Weboberfläche, Handy-Apps, Office-Add-ins, Homey, Home Assistant …) beim Entwurf und bei jeder größeren Änderung, ob und wie er Tipps und Rundgänge anbietet. Wo es nicht sinnvoll ist (z. B. reine Zähler in Homey), steht kurz im Issue, warum nicht. Technik: [Rundgänge und Tipps](entdecken.md).

- **Ruhe geht vor:** Höchstens ein Tipp gleichzeitig und höchstens einer am Tag. Leise dargestellt (normale Textfarbe, kein Symbol, kein Rahmen, keine Bewegung). **Der Satz selbst ist der Link**, es gibt keinen zusätzlichen Knopf. Ausblenden mit ×, ganz abschalten in Mein Konto bzw. in den Einstellungen des Clients. Nichts springt von selbst auf. Rundgänge aus Paketen werden **angeboten**, nie gestartet. Einzige Ausnahme ist der erste Rundgang beim ersten Besuch, und auch der lässt sich mit „Später“ und „Überspringen“ jederzeit abbrechen.
- **Selbst stöbern:** An einem festen Ort im Hilfe-Menü heißt es **„Ablago entdecken“**, mit „Neu seit deinem letzten Besuch“, den Rundgängen und allen Tipps, auch den ausgeblendeten.
- **Nur, was die Person nutzen kann:** Tipps und Schritte richten sich nach Rechten, installierten Paketen und eingeschalteten Funktionen. Jonas bekommt keine Werkbank-Tipps.
- **Alltagssprache statt Release-Notiz:** „Wusstest du schon? Du kannst …“ bzw. „Neu: …“, höchstens zwei Sätze, Begriffe aus dem Glossar, Du-Form.
- **Kurz:** Ein Rundgang zeigt die wichtigsten Stellen, nicht alles. Höchstens acht Schritte.
- **Daten statt Code:** Tipps und Rundgänge sind beschreibende Dateien (YAML) mit **festen Ankerpunkten** statt HTML-IDs. Nachschärfen ist ein kleiner Patch. Pakete liefern beides mit.
- **Neue Funktionen:** Jede sichtbare neue Funktion bringt ihren Tipp im selben Pull Request mit. Bestehende Tipps und Rundgänge, die durch eine Änderung falsch würden, zieht derselbe Pull Request mit oder streicht sie.
- **Zusammenfassen:** Bei jeder Durchsicht ([Prüfliste](#pruefliste), Punkt 15) werden Tipps und Rundgänge, die thematisch zusammengehören, zusammengefasst, damit aus vielen kleinen Tipps keine lange Liste wird.
- **Keine Telemetrie:** Was jemand gesehen oder ausgeblendet hat, bleibt in der eigenen Ablago bzw. auf dem Gerät.
- **Barrierefrei:** Tastatur, Screenreader, sichtbarer Fokus; „Bewegung reduzieren“ wird beachtet.
- **In Clients:** Tipps und Rundgänge kommen aus Ablago über die Schnittstelle, gefiltert nach der Person. Ein Client zeigt sie in seiner eigenen, ruhigen Form, z. B. die App als leise Zeile auf dem Startbildschirm und als Rundgang beim ersten Start. Eigene Texte nur für das, was es nur im Client gibt (z. B. Teilen-Ziel, Scannen).

### 13 · Clients: Gewohnheiten der Plattform achten { #plattform }

- **Die Persona ist auch Nutzerin ihrer Plattform.** Bei jedem Client prüfen wir zusätzlich: Was ist sie dort gewohnt, womit kommt sie klar, was schreckt sie ab?
- **Gleich in Sprache und Bedeutung, wie die Plattform in der Bedienung.** Begriffe, Inhalte, Logo, Bedeutung der Farben und Ruhe sind überall gleich. Navigation, Gesten, Zurück, Bedienelemente, Systemsymbole, Einstellungen, Teilen und Anmeldung folgen der jeweiligen Plattform (Apple HIG, Material Design, Homey, Home Assistant, Fluent).
- **Kein Bedienkonzept einer Plattform auf eine andere übertragen**, nur weil eine gemeinsame Codebasis es leicht machen würde. Gemeinsamer Code ja, gemeinsame Bedienung nur, wo beide Plattformen es so erwarten.
- Prüffrage: Fühlt sich der Client auf seiner Plattform zu Hause an?

### 14 · Ein Erscheinungsbild je Client: Muster wiederholen, nicht neu erfinden { #gleiches-gleich }

- **Was einmal gelöst ist, sieht überall im Client gleich aus und verhält sich gleich:** Suchfeld (gleiche Symbole, gleicher Ort, gleiches Leeren), Listenzeilen, Feldkarten, Verweisfelder, Abschnitte mit Anzahl, Hauptknopf unten, Bestätigungen, leere Zustände.
- **Kein Bildschirm bekommt eine eigene Spielart**, nur weil er später entstanden ist.
- **Grundlage ist der [Musterkatalog](musterkatalog.md)**, für Clients je Plattform ergänzt. Ein neues Muster kommt erst, wenn kein vorhandenes passt, und dann für alle Stellen.
- Prüffrage: Gibt es für dieselbe Sache zwei Darstellungen im selben Client?

## Prüfliste für eine Durchsicht { #pruefliste }

Eine Durchsicht der Bedienbarkeit gibt es auf Zuruf, nicht nach festem Takt. Vor Version 1.0 gibt es eine vollständige ([#476](https://github.com/motom001/dms/issues/476)). Geprüft wird **aufgabenbasiert statt Seite für Seite**: eine feste Liste typischer Aufgaben (E-Mail-Versand einrichten, eine Person einladen und ihr Rechte geben, eine gesperrte Adresse freigeben, Sicherung planen und eine Probe-Wiederherstellung machen, Postfach anbinden, Mappentyp mit Pflichtfeld und Nummernkreis anlegen, Ansicht nur für eine Rolle sichtbar machen, Vollexport erstellen, „Speicher knapp – was tun?“), jeweils mit Weg und Anzahl der Klicks.

1. **Wege:** Wie kommt man als verwaltende Person an jede Einstellung? Ist der Weg noch sinnvoll und kurz?
2. **Zusammenhang:** Stehen Optionen, die zusammengehören, noch zusammen?
3. **Handbuch → Code:** Gibt es alles, was das Handbuch beschreibt, noch genau so?
4. **Code → Handbuch:** Ist alles, was es in der Oberfläche gibt, im Handbuch beschrieben?
5. **Begriffe:** Ein Wort je Sache, überall gleich ([Grundsatz 5](#begriffe)).
6. **Vorgaben:** Hat jede neue Einstellung einen vernünftigen Standardwert, sodass ein Haushalt sie nie anfassen muss?
7. **Zustand sichtbar:** Erscheinen Probleme (Sicherung zu alt, Speicher knapp, Fehler im Postfach) einheitlich links in der Navigation und in der Übersicht?
8. **Leere Zustände:** Sagt jede leere Liste, was zu tun ist?
9. **Fehlermeldungen:** verständlich, mit nächstem Schritt, ohne Technikjargon.
10. **Handy:** Funktioniert jeder Weg auch am Handy?
11. **Hilfe-Symbole:** Führen sie zur inhaltlich richtigen Stelle?
12. **Bildschirmfotos im Handbuch:** Zeigen sie noch die aktuelle Oberfläche?
13. **Umfang der Werkbank:** Wie viele Einträge stehen links? Wird es unübersichtlich, wird umgruppiert.
14. **Begriffe aus Lenas Sicht:** Versteht sie jedes Wort auf ihrem Weg ohne Erklärung?
15. **Tipps und Rundgänge:** Zeigen sie noch auf die richtige Stelle und passen sie zu den Rechten? Bietet jeder Client sie an, wo es sinnvoll ist? Lassen sich Tipps oder Rundgänge, die thematisch zusammengehören, zusammenfassen ([Grundsatz 12](#tipps-und-rundgaenge))?
16. **Gleiches gleich:** Gibt es im selben Client für dieselbe Sache zwei Darstellungen ([Grundsatz 14](#gleiches-gleich))?

### Was schon automatisch geprüft wird { #automatisch }

- Jede Hilfe-Stelle der Oberfläche zeigt auf eine vorhandene Seite und einen vorhandenen Anker im Handbuch (`shared/src/hilfe.ts`, Prüfung `docs/handbuch/werkzeuge/hilfe-pruefen.ts`).
- Die Handbücher bauen mit `--strict`, also ohne tote Links untereinander.
- Weiche Zeitangaben („kommt später“ u. a.) listet `docs/handbuch/werkzeuge/zeitangaben.py` auf.
- Knöpfe, Felder und Farben prüfen Typprüfung, ESLint und Rauchtests ([Leitsätze für Knöpfe](bausteine.md#leitsaetze)).
- Nicht automatisch: ob das Handbuch etwas beschreibt, das es nicht mehr gibt (Punkt 3), und ob neue Einstellungen beschrieben sind (Punkt 4).
