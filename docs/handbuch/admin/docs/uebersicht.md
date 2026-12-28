# Werkbank und Übersicht

Die **Werkbank** gibt es nur im [Verwaltungsmodus](verwalten.md#der-verwaltungsmodus): Benutzermenü → **Ablago verwalten**. Danach landest du in der **Übersicht** – sie zeigt die Meldungen deiner eigenen Bereiche. Führt dich ein Link in die Werkbank (z. B. aus einer E-Mail „Sicherung fehlgeschlagen“), landest du nach „Ablago verwalten“ genau dort. Die **Ablage** erreichst du im Modus jederzeit über **Ablage** oben, etwa um nachzusehen, was eine Mappe enthält. Ganz oben links steht **Du bist in der Verwaltung** mit dem Weg zurück in die Ablage – so ist auch beim ersten Mal klar, wo du bist. Darunter stehen die Bereiche, die du verwalten darfst, in Gruppen, geordnet nach dem, was du gerade tun willst – Benutzer verwalten, die Ablage aufbauen, Datenschutz, Post hereinholen, Daten sichern, Grundeinstellungen ändern oder einem Fehler nachgehen. Oben steht, was du nach der ersten Einrichtung am häufigsten brauchst: Benutzer, Mappentypen und Ansichten. Die **Pakete** installierst du meist einmal beim Einrichten; sie stehen darum am Ende von *Ablage aufbauen*. Welche Bereiche du siehst, hängt von der [Vorlage](#werkbank-anpassen) ab:

<!-- bereiche:gruppen -->
| Gruppe | Bereiche |
| --- | --- |
| **Benutzer und Sicherheit** | [Benutzer](benutzer.md), [Verschlüsselung](verschluesselung.md), [Aufbewahrung abgelaufen](archiv.md#nach-der-frist-aufbewahrung-abgelaufen) (nur mit Archivmodus), [Stempel](stempel.md) |
| **Ablage aufbauen** | [Mappentypen](mappentypen.md), [Ansichten](sichten.md), [Nummernkreise](nummernkreise.md), [Automatisierungen](automatisierungen.md), [Automatisierungsvorlagen](automatisierungsvorlagen.md), [Rundgänge](rundgaenge.md), [Tipps](tipps.md), [Pakete](pakete.md), [Demo-Daten](demodaten.md) |
| **Datenschutz** | [Datenschutz-Auskünfte](datenschutz.md#auskunft-erteilen), [Löschkonzept](loeschkonzept.md#aus-dem-dms-erzeugen), [Löschprotokoll](datenschutz.md#loschprotokoll) |
| **Post und Eingänge** | [Postfächer](postfaecher.md), [Eingangsordner](eingangsordner.md) (nur wenn der Ordner eingebunden ist), [WebDAV-Laufwerk](webdav.md), [Gleichbedeutende Wörter](suche.md#gleichbedeutende-worter) |
| **Daten sichern** | [Sicherung](sicherung.md), [Vollexport](export.md), [Papierkorb](papierkorb.md) |
| **Einstellungen** | [E-Mail und Adresse](installation.md#e-mail-und-adresse), [Grenzen und Warnungen](technik.md#last), [Sprache und Region](region.md), [Eigene Organisation](organisation.md), [Einstellungen → Benutzer](benutzerprofile.md), [Anmeldeschutz](anmeldeschutz.md), [Designs](designs.md), [Datenbank-Anbindung](installation.md#datenbank-anbindung) |
| **Wartung und Fehlersuche** | [Systemzustand](speicherplatz.md), [Protokoll](fehlersuche.md#protokoll), [Meldungen](fehlersuche.md#meldungen), [Wartung](wartungsmodus.md), [Benutzer-Aufgaben](aufgaben.md#werkbank-aufgaben) |
<!-- /bereiche:gruppen -->

Jede Einstellung hat genau einen Ort. Die Adressen der Bereiche (`/werkbank/sicherung` …) sind beim Umsortieren in Version 0.116 gleich geblieben; Lesezeichen und eine gespeicherte Auswahl unter *Werkbank anpassen* gelten weiter.

Beim Aufräumen der Werkbank sind einige Bereiche zusammengezogen: **Wiederherstellen** steht als Abschnitt unter *Sicherung*, **Technik** als *Version und Updates* und die langen Datenbankzugriffe unter *Systemzustand*, **Wartungsmodus** und **Wartungsoperationen** zusammen unter *Wartung*, **Suche** unter *Suche und Volltext*, und „Darf weg“ heißt jetzt **Aufbewahrung abgelaufen**. Was für alle Benutzer gilt (früher *Benutzerprofile* und Teile von *Benutzer* und *Anmeldeschutz*), steht unter *Einstellungen → Benutzer*, **Region** und **Sprachen** zusammen unter *Sprache und Region*, und „Aufgaben“ heißt jetzt **Benutzer-Aufgaben** unter *Wartung und Fehlersuche*. Alte Adressen wie `/werkbank/darfweg`, `/werkbank/technik` oder `/werkbank/wartungsmodus` führen an die neue Stelle. Das Suchfeld oben in der Leiste findet einen Bereich auch unter seinem alten Namen. **Suche und Volltext** steht als *Text aus PDF und Texterkennung* unter [Pakete → Von Ablago mitgeliefert](pakete.md#von-ablago-mitgeliefert), ebenso „Neue PDFs automatisch verkleinern“ (bei *PDF bearbeiten*); `/werkbank/texterkennung` führt dorthin.

Welche Bereiche dort stehen, legst du unter [Werkbank anpassen](#werkbank-anpassen) fest. Ganz unten in der Leiste stehen *Projekt unterstützen* und der Link zu diesem Handbuch. Am Handy gehst du in Schritten, siehe [Werkbank am Handy](#am-handy).

Neben den Bereichen steht, wie viel dort eingerichtet ist – etwa die Zahl der Mappentypen, Nummernkreise, installierten Pakete, aktiven Benutzer oder offenen Aufgaben. Die Zahlen stehen sofort da, wenn du die Werkbank öffnest, und ändern sich, sobald du im Bereich etwas anlegst oder löschst. Ist nichts eingerichtet, steht keine Zahl da.

## Einstellungen suchen { #einstellungen-suchen }

Die Werkbank hat zwei Suchfelder. Links in der Leiste steht die **Schnellsuche**: ein paar Buchstaben, ein Klick, und du bist im richtigen Bereich. Oben in der Kopfzeile steht die **ausführliche Suche**: Sie sucht auch in den Erklärungen und im Handbuch und zeigt eine Vorschau.

### Schnellsuche in der Leiste { #schnellsuche }

Die Schnellsuche findet nicht nur Bereiche, sondern auch **Abschnitte und Einstellungen** darin – in Benutzern, Paketen und Mappentypen ebenso wie bei Sicherung, E-Mail-Versand, Region, WebDAV-Laufwerk und Papierkorb. Jeder Treffer zeigt seinen **Pfad**, etwa *Benutzer › Jonas Becker › Vertretung › Abwesenheit*, darunter bei Einstellungen die **Art** (Schalter, Zahl, Auswahl …) und den **aktuellen Wert** („an, 22.12.2026 bis 06.01.2027“). Ein Abschnitt nennt die Einstellungen, die er enthält. Ein Klick springt dorthin und öffnet den Abschnitt.

- **Mehrere Wörter** müssen alle vorkommen – im Pfad, im Namen oder im Wert: *abwesend jonas* findet die Abwesenheit von Jonas.
- Der **Wortanfang** reicht, ab vier Buchstaben auch ein Teil eines Worts (*korb* findet den Papierkorb); andere Wortformen zählen mit (*abwesend* findet *Abwesenheit*). Groß und klein und Umlaute sind egal.
- **Wörter aus dem Alltag** aus dem [Glossar](https://help.ablago.app/benutzer/aktuell/begriffe/) zählen wie die Begriffe von Ablago: *Urlaub* findet die Abwesenheit, *Backup* die Sicherung.
- Ohne Treffer schlägt Ablago ein ähnliches Wort vor (**Meintest du Papierkorb?**); ein Klick sucht damit.
- **Tab** vervollständigt das letzte Wort (*abwes* → *Abwesenheit*); darunter steht, was Tab einsetzen würde.
- Die Liste aktualisiert sich nach einer kurzen Tipp-Pause. Zuoberst steht der genaueste Treffer, die Ebenen darüber folgen darunter.

### Ausführliche Suche in der Kopfzeile { #ausfuehrliche-suche }

Das Feld oben in der Mitte ist dasselbe wie in der Ablage; die Taste **/** springt hinein. Es sucht im **Pfad**, in der **Erklärung** und im **aktuellen Wert** einer Einstellung, dazu in Ansichten und Postfächern und im **Admin-Handbuch**, das deine Installation mitbringt. Mit eingeschaltetem [Entwicklermodus](https://help.ablago.app/benutzer/aktuell/profil/) kommt das Entwicklerhandbuch dazu.

Unter dem Feld öffnet sich ein Fenster:

- **Links die Treffer** in drei Gruppen: *Einstellungen*, *Einträge* (Benutzer, Pakete, Mappentypen, Ansichten, Postfächer) und *Handbuch*. Jede Gruppe zeigt zuerst fünf Treffer und ihre Anzahl; **Alle … zeigen** oder der Filter oben zeigt den Rest. Rechts in der Zeile steht der aktuelle Wert, ein ausgeschalteter Schalter ist gelb.
- **Rechts die Vorschau** des gewählten Treffers: die ganze Erklärung, der Wert, was daneben steht, und die passende Handbuchseite. Ändern kannst du hier nichts.
- **Hinspringen** (oder ein Klick auf den Treffer) öffnet die Seite und hebt die Einstellung kurz hervor. Treffer im Handbuch öffnen sich in einem neuen Tab.

Du kannst schreiben, wie du sprichst: *mails kommen nicht an* findet den E-Mail-Versand und die Handbuchseite dazu. Wörter wie „nicht“ oder „kommen“ lässt Ablago dabei weg und sagt unten im Fenster, wie es die Suche versteht (**Verstanden als: mails**). Das rechnet dein Browser, ohne KI und ohne Internet.

**In einem Bereich** wie *Pakete* sucht das Feld zuerst nur dort und zeigt das als **in: Pakete**. Gibt es anderswo mehr, steht darunter, wie viele Treffer außerhalb liegen; ein Klick sucht in der ganzen Werkbank. Das **×** am Bereich oder die Rücktaste im leeren Feld nimmt den Bereich ebenfalls weg.

Pfeiltasten wählen einen Treffer, **Enter** springt hin, **Esc** oder ein Klick daneben schließt das Fenster.

### Was die Suche nicht zeigt { #suche-geheimnisse }

Geheimnisse wie Passwörter findet und zeigt keine der beiden Suchen, nur ob eins **gesetzt** ist. Wer nur einzelne Bereiche verwaltet, findet nur deren Einstellungen und Einträge.

## So arbeitest du in der Werkbank

Bereiche, in denen du etwas anlegst und bearbeitest – egal ob viele oder wenige Einträge: Mappentypen, Ansichten, Nummernkreise, Automatisierungen, Pakete, Benutzer, Datenschutz-Auskünfte, Stempel, Aufgaben, Designs, Postfächer –, und Listen, die du durchsiehst – Papierkorb, Protokoll und Meldungen –, sind **dreiteilig**: Wählst du links einen Bereich, steht in der Mitte seine Liste und rechts das Formular des gewählten Eintrags; mit dem grünen Knopf oben in der Liste legst du einen an – er nennt, was entsteht (**+ Mappentyp**, **+ Ansicht**, **+ Benutzer** …).

### Suchen und filtern in der Mitte { #suchen-und-filtern }

Über den Listen in der Mitte steht dasselbe **Suchfeld wie in der Ablage**, darunter die Filter der Liste und die Zahl der Treffer – bei Mappentypen, Ansichten, Nummernkreisen, Datenschutz-Auskünften und Meldungen; Aufgaben und Protokoll nutzen das Suchfeld bei ihren Filtern. Gesucht wird beim Tippen, ohne Groß- und Kleinschreibung und mit Umlaut-Varianten: „kuendigen“ und „kundigen“ finden „kündigen“. Mehrere Wörter müssen alle vorkommen. Das **×** im Feld oder **Esc** leert es.

Unter jedem Treffer steht, **wo** Ablago das Wort gefunden hat – fett der Bereich, dahinter die Stelle mit dem hervorgehobenen Wort, z. B. „Feld „Kündigen bis“ · Hilfetext: … bis wann du **kündigen** musst …“. Mehr als zwei Fundstellen fasst „+ 3 weitere“ zusammen. Ein Treffer im Namen ist im Namen selbst hervorgehoben. Findet die Suche nichts, setzt **Suche und Filter zurücksetzen** alles zurück.

Wo Einträge aus [Paketen](pakete.md) kommen, gibt es den Filter **Paket**: *Alle*, *Eigene (ohne Paket)* oder ein Paket, z. B. nur *Haushalt*. Fest eingebaute Einträge wie die Mappentypen *Benutzer*, *Post* und *Rolle* stehen unter *Ablago (eingebaut)*, nicht bei den eigenen. Zur Wahl stehen die Pakete, die in der Liste vorkommen. Suche und Filter wirken zusammen; die Trefferzahl zeigt das Ergebnis.

Das **Suchfeld oben in der Kopfzeile** durchsucht hier die Werkbank selbst, siehe [Ausführliche Suche](#ausfuehrliche-suche). Der **Assistent** steht auch hier unten rechts, an derselben Stelle wie in der Ablage – am Handy ebenso, mit eigenem Streifen unten: Unter **Handbuch** sucht er in der Werkbank im **Admin-Handbuch** (in der Ablage im Benutzerhandbuch), ohne Internet im Handbuch, das deine Installation mitbringt; dazu **Tipps** und, mit einem Antwort-Paket, **Fragen** ([Benutzerhandbuch: Assistent](https://help.ablago.app/benutzer/aktuell/assistent/)).

Alle anderen Bereiche sind **zweiteilig**: links die Bereiche, rechts die ganze Seite. Kleine oder nur lesende Listen – etwa die langen Datenbankzugriffe, die gesperrten Adressen, die vorhandenen Exporte oder die letzten Zugriffe auf das WebDAV-Laufwerk – stehen dort als eigener Abschnitt mit fester Höhe, in dem du scrollst.

Jedes Formular endet mit derselben Leiste, die beim Scrollen unten sichtbar bleibt: rechts der Hauptknopf mit dem Gegenstand im Namen – etwa **Nummernkreis anlegen** oder **Postfach speichern** –, links daneben **Verwerfen**:

- **Neu anlegen:** **Entwurf verwerfen** schließt das Formular, ohne etwas anzulegen, und du bist zurück in der Liste.
- **Bearbeiten:** **Änderungen verwerfen** setzt alle Felder auf den gespeicherten Stand zurück. Beide Knöpfe gehen erst, wenn du etwas geändert hast; solange steht in der Leiste „Ungespeicherte Änderungen“.
- **Esc** im Formular wirkt wie Verwerfen. Hast du etwas geändert, fragt Ablago vorher nach.
- Klickst du mit ungespeicherten Änderungen einen anderen Eintrag oder Bereich an oder schließt den Tab, fragt Ablago nach, ob du die Änderungen verwerfen willst.

Knöpfe wie **Verbindung testen** oder **Jetzt prüfen** stehen darüber im Formular; links in der Leiste steht, wo es das gibt, **Löschen** bzw. **Entfernen**. Solange so ein Knopf arbeitet, zeigt er „Läuft …“; das Ergebnis steht direkt darunter, nicht oben auf der Seite.

Zum **Anlegen** steht in jeder Liste oben rechts ein grüner Knopf, der den Gegenstand nennt – in der Werkbank **+ Mappentyp**, **+ Nummernkreis**, **+ Vorlage** …, in der Ablage etwa **+ Vertrag**.

### Wenn ein Auftrag fertig ist { #auftrag-fertig }

Manches läuft länger im Hintergrund – **Jetzt sichern**, der [Vollexport](export.md), *Nummern nachträglich vergeben*, *Alle Dateien prüfen* … Du kannst die Seite verlassen und weiterarbeiten. Läuft ein Auftrag, den du selbst angestoßen hast, länger als etwa eine halbe Minute, sagt Ablago dir ruhig Bescheid, wenn er fertig ist:

- **Oben eine leise Zeile**, wo du gerade bist – in der Werkbank, in der Ablage und unter Mein Konto: „Fertig: Vollexport“ mit **Ansehen**. Sie verschwindet nach ein paar Sekunden von selbst. Ist der Auftrag **fehlgeschlagen**, ist die Zeile gelb, nennt den Grund und bleibt stehen, bis du sie schließt oder die Seite öffnest.
- **„fertig“ am Bereich** in der Leiste der Werkbank (bei einem Fehlschlag gelb „Fehler“), bis du den Bereich einmal öffnest.
- **Der Punkt im Tab**, solange die Zeile steht – wenn [Neues im Tab](https://help.ablago.app/benutzer/aktuell/profil/#im-tab) an ist.
- **Die Benachrichtigung des Browsers**, wenn du sie auf diesem Gerät eingeschaltet hast ([Mein Konto → Benachrichtigungen → Im Browser](https://help.ablago.app/benutzer/aktuell/profil/#browser-meldung)) und Ablago gerade im Hintergrund liegt. Sie sagt nur „Die Sicherung ist fertig“ oder „Dein Auftrag in der Werkbank ist fertig“ – ohne Titel, denn ein Auftrag kann eine Person nennen („Auskunft für …“), und die Meldung erscheint auch auf dem Sperrbildschirm.

Bist du gerade auf der Seite des Auftrags, siehst du das Ende dort und es kommt keine Meldung. Gemeldet wird nur in dem Tab, in dem du den Auftrag angestoßen hast, und nur solange er offen ist – ohne Push-Dienst Dritter und ohne E-Mail. Liegt der Tab im Hintergrund, fragt der Browser seltener nach; dann kann die Meldung bis zu einer Minute später kommen. Beendest du den Verwaltungsmodus, bevor der Auftrag fertig ist, entfällt die Meldung. Dass eine Sicherung **fehlgeschlagen** ist, erfährst du außerdem wie bisher [per E-Mail](sicherung.md#hinweise-bei-problemen).

## Werkbank am Handy { #am-handy }

Am Handy nutzt die Werkbank den Bildschirm für den Inhalt. Wie sie aussieht, richtet sich nach der **Breite**, nicht nach dem Gerät: Bis 767 Pixel – jedes Handy – bekommst du die Handy-Ansicht, ein **iPad hochkant** (ab 768 Pixel) und quer zeigt die volle Werkbank wie am Rechner. Drehst du das Gerät, wechselt die Ansicht mit. Am iPad hochkant (768 bis 820 Pixel) beginnt die Leiste mit den Bereichen eingeklappt, damit Liste und Seite Platz haben; mit der schmalen Lasche links klappst du sie auf, und so bleibt sie dann. Eine eigene Vorlage fürs Handy gibt es nicht: Deine [Vorlage](#werkbank-anpassen) gilt auf allen Geräten.

Du gehst in Schritten wie in den Einstellungen eines Handys:

1. **Bereiche** – auf der Übersicht oben über **Bereiche ›**. Unter dem Suchfeld stehen zuerst die Bereiche **für unterwegs**: Übersicht, Systemzustand, Sicherung, Postfächer, Wartung, Benutzer, Verschlüsselung (mit dem Notfallblatt) und Pakete – was du brauchst, wenn unterwegs etwas klemmt. Darunter stehen unter **Alle Bereiche** die übrigen, nach Gruppen: Tippe auf eine Gruppe, etwa *Ablage aufbauen*, und darunter erscheinen ihre Bereiche. Ganz unten stehen ausgeblendete Bereiche zum Aufklappen, *Werkbank anpassen*, *Projekt unterstützen* und der Link zu diesem Handbuch.
2. **Liste oder Seite** – ohne die Bereiche darüber, der Inhalt beginnt oben. Darüber steht nur der Weg zurück: **‹ Ablage aufbauen** führt zu den Bereichen mit dieser Gruppe, bei den Bereichen für unterwegs **‹ Bereiche**.
3. **Eintrag** – bei Sammlungen wie Mappentypen oder Benutzern; **‹ Zur Liste** führt zurück.

Am Handy ist **nichts gesperrt**: Jeder Bereich bleibt erreichbar, auch über die Schnellsuche und über die Lupe in der Kopfzeile. Dort tippst du auf einen Treffer, siehst erst seine Vorschau und springst dann hin. Mappentypen, Automatisierungen oder Pakete einstellen geht auch am Handy, am Rechner oder Tablet aber bequemer. Oben steht wie am Rechner die ruhige Zeile des [Verwaltungsmodus](verwalten.md#der-verwaltungsmodus).

### Was am Handy geht { #was-am-handy-geht }

Was du unterwegs bei einer Störung brauchst, ist am Handy **voll bedienbar** – alle Felder erreichbar, große Tippflächen, nichts breiter als der Bildschirm, das Ergebnis direkt beim Knopf:

| Handgriff | Wo |
|---|---|
| Nachsehen, ob alles läuft | **Übersicht**; der **Systemzustand** zeigt am Handy zuerst Auslastung und Speicherplatz, die Schwellen danach |
| Auf eine Meldung reagieren | **Übersicht**, z. B. nach „Sicherung fehlgeschlagen“ unter **Sicherung** erneut sichern |
| Sofort handeln | **Sicherung** → **Jetzt sichern**; **Postfächer** → **Jetzt abrufen**; **Wartung** → **Jetzt sofort sperren** bzw. **Wartung beenden**, am Handy gleich unter dem Stand |
| Benutzer | anlegen; **Zugang sperren** (etwa wenn ein Handy verloren ist) und **Überall abmelden** oben am Benutzer; **Passwort-Link erzeugen** unter *Anmeldung und Sicherheit* |
| Notfall | **Verschlüsselung** mit dem Notfallblatt; der Notfallzugang unter **Anmeldeschutz**; Verwaltung bestätigen |
| Pakete | aus dem Katalog **installieren** – Vorschau, Rechte bestätigen, fertig, mit den Vorgaben des Pakets |

**Genauso geschützt wie am Rechner:** Heikle Handlungen fragen am Handy dieselbe Rückfrage ab – der Fokus steht zuerst auf **Abbrechen** – und verlangen dieselbe frische Anmeldung wie am Rechner, z. B. wenn du den Anmeldeschutz lockerst. Mit einem Passkey (etwa Face ID) geht das mit einem Tippen; weniger geprüft wird am Handy nie.

Die Einleitung einer Seite steht am Handy in einer Zeile; **Mehr** zeigt den ganzen Text.

Seiten zum Aufbauen – Mappentypen, Ansichten, Nummernkreise, Automatisierungen und ihre Vorlagen, Rundgänge, Tipps, Stempel und Designs – gehen am Handy auch. Oben steht dann ruhig „Am Rechner oder Tablet bequemer.“; gesperrt oder umgeleitet wird nichts.

## Übersicht

Die Werkbank beginnt mit der **Übersicht**. Sie ist zweigeteilt wie die Startseite der Ablage: links die Bereiche, rechts breit die Übersicht selbst – am Handy die Übersicht allein, die Bereiche erreichst du dort über **Bereiche ›** oben. Ganz oben steht die Karte **[Was Ablago darf](was-ablago-darf.md)** mit deinen beiden Antworten und **Ändern …**. Darunter stehen die **Kacheln**: vorne **Zu tun für dich** mit der Zahl der offenen Hinweise darunter (und wie viele davon Warnungen sind, dieselbe Zahl wie an *Übersicht* in der Leiste) – ein Klick springt zu ihnen. Dann Warteschlange der Texterkennung, Papierkorb, Meldungen, Bestand (Mappen, Dokumente, Speicher, Benutzer und die **Aufgaben in der Ablage**, also die offenen Aufgaben der Benutzer) und Version. So siehst du zuerst, was du selbst tun sollst.

Darunter stehen unter **Hinweise** die **Meldungen**, jede genau einmal: ein, zwei Sätze, darunter ein Knopf mit der Handlung (etwa **E-Mail einrichten**) und daneben **Zur Kenntnis nehmen** (bei reinen Hinweisen **Ausblenden**) – **Nein, danke** nur, wo der Hinweis wirklich eine Frage stellt. **Das gilt auch für Bereiche, die in deiner Vorlage ausgeblendet sind.** Sie sind nach Schwere sortiert:

1. **Rot – kritisch:** Hier geht etwas nicht oder Daten sind in Gefahr. Das musst du erledigen.
2. **Gelb – Warnung:** Etwas fehlt oder ist riskant eingerichtet.
3. **Hinweis:** Eine Empfehlung oder etwas zum Nachholen.

Innerhalb einer Stufe stehen Meldungen mit Datum (z. B. eine fehlgeschlagene Sicherung) vorn, die neueste zuerst. Ist alles eingerichtet, steht dort „Alles eingerichtet“.

![Werkbank → Übersicht](bilder/werkbank-uebersicht.png)

Kommst du nach einer Handlung zur Übersicht zurück – oder holst du den Tab wieder nach vorn –, lädt sie ihre Hinweise selbst neu; Erledigtes ist dann weg. **Neu laden** oben rechts brauchst du dafür nicht mehr, es bleibt für Ungeduldige.

**Fehler in der Konfiguration** stehen gesammelt da: Ablago prüft bei jedem Laden der Übersicht, ob gespeicherte Ansichten, Nummernkreise, Stempel und Mappentypen noch stimmen und ob die Person für [Aufgaben ohne Empfänger](benutzerprofile.md#aufgaben-ohne-empfanger) sie noch bekommen kann. Gleiche Fehler sind **ein** Hinweis, z. B. „3 Ansichten mit Bedingungen ohne Wirkung“, mit den Namen als Links direkt zu der Stelle, an der du sie korrigierst. Sie zählen in der Kachel **Zu tun für dich** mit. Du siehst nur, was du verwalten darfst; Ansichten funktionieren für alle anderen weiter.

**Empfohlene Pakete** stehen als **ein** Hinweis: je fehlendem Paket eine Zeile mit einem Satz, wozu (Texterkennung: damit Scans durchsuchbar werden; Benachrichtigungen: tägliche Zusammenfassung, Post für dich), und **Installieren**; darunter **Alle empfohlenen installieren**: Das öffnet die [Paketliste](pakete.md#mehrere-pakete-auswaehlen) mit allen verfügbaren Paketen, die empfohlenen sind schon angehakt. Installierte Pakete verschwinden aus der Liste, sind alle da, verschwindet der Hinweis. Umstiegs-Hinweise wie „Texterkennung ist jetzt ein Paket“ erscheinen nur bei Installationen, die von einer älteren Version kommen, nicht nach einer Neueinrichtung.

Die Zahl hinter *Übersicht* in der Leiste nennt die roten und gelben Meldungen, die noch offen sind – ohne Hinweise und ohne bewusst akzeptierte.

### Warnungen bewusst akzeptieren { #bewusst-akzeptieren }

Manche Warnung nimmst du bewusst in Kauf, etwa „Der Sicherungsordner ist kein eigenes Volume“ in einer Testinstallation. Damit sie nicht für immer oben steht, wählst du an der Meldung **Zur Kenntnis nehmen** – bei einem reinen Hinweis heißt der Knopf **Ausblenden**. Das wirkt sofort; ein paar Sekunden lang steht oben **Rückgängig**, falls du dich verklickt hast. Eine Begründung ist freiwillig: **Begründung ergänzen** gleich danach oder später unten in der Liste.

- Die Meldung wandert in den eingeklappten Abschnitt **Bewusst akzeptiert (…)** ganz unten. Dort steht, wer sie wann akzeptiert hat und mit welcher Begründung; fehlt eine, steht dort **Begründung ergänzen**. Mit **Wieder einblenden** holst du sie zurück nach oben.
- Das [Protokoll](fehlersuche.md#protokoll) hält jedes Akzeptieren und Wiedereinblenden fest (Modul *werkbank*, mit der Kennung der Meldung aus der Tabelle unten).
- **Ändert sich die Lage, steht die Meldung wieder oben:** wenn sie schwerer wird (aus einem Hinweis wird gelb, aus gelb wird rot) oder wenn sie behoben war und dieselbe Ursache erneut auftritt.
- **Rote Meldungen lassen sich nicht akzeptieren.** Sie müssen erledigt werden.

Akzeptierte Meldungen gelten für alle, die diese Installation verwalten.

Zwei Hinweise schließt du stattdessen mit einem eigenen Knopf ab – sie kommen danach nicht wieder (beides nur mit „Gesamte Verwaltung“, im Protokoll mit deinem Namen):

- **„Gut, wenn noch jemand verwalten kann, falls du mal nicht da bist.“** Ablago empfiehlt nach der Einrichtung eine zweite Person mit Verwaltungsrecht, solange nur eine Person verwalten darf. **Person einladen** führt zu *Benutzer → Neu*; die Person bekommt einen Einladungslink, danach setzt du bei ihr den Haken **Darf Ablago verwalten** (siehe [Wer darf Ablago verwalten?](verwalten.md)). Willst du das nicht, wähle **Nein, danke** – dann bleibt der Hinweis dauerhaft weg.
- **„Der Notfallzugang wurde … benutzt“** steht rot oben, nachdem jemand mit dem Notfallcode vom Notfallblatt ein neues Passwort gesetzt hat ([Ich komme nicht mehr hinein](was-ist-passiert.md#kein-zugang)). Mit **Gelesen** verschwindet er.

### Alle Meldungen der Übersicht { #meldungen }

| Meldung | Schwere | Kennung im Protokoll |
| --- | --- | --- |
| Notfallzugang ist aktiv (RESCUE-Datei) | rot | `notfallzugang` |
| Der Notfallzugang wurde mit dem Notfallcode benutzt – bis „Gelesen“ | rot | `notfallzugang.benutzt` |
| Ist das dein Reverse-Proxy? Anfragen kommen mit der Gateway-Adresse des Docker-Netzes an ([Hinter einem Reverse-Proxy](anmeldeschutz.md#reverse-proxy)) | gelb | `proxy.unbestaetigt` |
| ABLAGO_TRUST_PROXY nennt ein ganzes Netz statt der Adresse deines Proxys: Anfragen kommen direkt vom Gateway, und das Netz deckt es ab ([Hinter einem Reverse-Proxy](anmeldeschutz.md#reverse-proxy)) | gelb | `proxy.netz` |
| Deine Ablago-Adresse beginnt mit `http://` und steht im Internet – Passwörter gehen dann unverschlüsselt hin ([HTTPS und Zertifikate](installation.md#https-und-zertifikate)) | Hinweis | `adresse.ohne-https` |
| PUID und PGID fehlen – Datenordner auf einem Ordner des NAS gehören jetzt der Vorgabe 1000:1000 ([Ohne Administratorrechte](aktualisieren.md#ohne-root)) | gelb | `kennung.puid` |
| Das Passwort ist abgeschaltet – jeder im Netzwerk kommt ohne Anmeldung hinein ([Wie du dich anmeldest](anmeldeschutz.md#schutzart)) | gelb | `anmeldung.ohne-passwort` |
| Speicherplatzlimit erreicht | rot | `speicherplatz.grenze` |
| Der Speicherplatz wird knapp | gelb | `speicherplatz.knapp` |
| Wieder genug Platz – Wartung beenden? | gelb | `speicherplatz.wartung-beenden` |
| Automatisierungen angehalten | rot | `automatisierung.angehalten` |
| Geplante Abläufe angehalten (die Person darf sie nicht mehr ausführen) | gelb | `ablaeufe.angehalten` |
| Automatisierungen mit fehlgeschlagenen Läufen | gelb | `automatisierung.fehlgeschlagen` |
| Erinnerungen beim Update übernommen | Hinweis | `automatisierung.umgezogen` |
| Paket „Benachrichtigungen“ installiert, aber keine Tägliche Zusammenfassung eingeschaltet (fehlt das Paket, steht es unter „Empfohlene Pakete“) | Hinweis | `automatisierung.ohne-benachrichtigungen` |
| Keine eingeschaltete Automatisierung „Post für dich“ (Paket älter als 1.3.0 oder ausgeschaltet) | Hinweis | `automatisierung.ohne-post-fuer-dich` |
| Adressen nehmen [Aufrufe von außen](automatisierungen.md#aufruf-von-aussen) an – mit **Alle abschalten** statt „Ausblenden“ | Hinweis | `automatisierung.aufrufe` |
| CPU oder Arbeitsspeicher seit 5 Minuten über 90 % | gelb | `auslastung` |
| Engpass (Wartezeit, Verbindungen, Arbeiter, Überlast) | gelb | `engpass` |
| Erweiterungen der Suche fehlen oder liegen falsch | gelb | `erweiterungen` |
| Wartungsmodus angekündigt oder aktiv; aktiv mit „Wartungsmodus: nichts geht rein oder raus“ ([was ruht](wartungsmodus.md#nichts-geht-rein-oder-raus)) | gelb | `wartung` |
| Noch kein Schlüssel für Passwörter | gelb | `tresor.fehlt` |
| Der Schlüssel für Passwörter fehlt | rot | `tresor.verloren` |
| Die Schlüsseldatei passt nicht | rot | `tresor.falsch` |
| Die Schlüsseldatei liegt nicht auf einem eigenen Volume | gelb | `tresor.volume` |
| Passwörter nicht lesbar oder unverschlüsselt | gelb | `tresor.betroffen` |
| Postfach: Anmeldung abgelaufen oder entzogen | rot | `postfach.abgelaufen` |
| Postfach noch nicht angemeldet | gelb | `postfach.anmelden` |
| Die letzte Sicherung ist fehlgeschlagen | rot | `sicherung.fehler` |
| Es gibt noch keine Sicherung | gelb | `sicherung.keine` |
| Die letzte Sicherung ist älter als 2 Tage | gelb | `sicherung.alt` |
| Das Notfallblatt fehlt, gehört zu einem früheren Schlüssel, hat noch keinen Notfallcode oder sein Notfallcode wurde benutzt (Knopf **Zum Notfallblatt** führt zur [Verschlüsselung](verschluesselung.md#notfallblatt)) | gelb | `sicherung.notfallblatt` |
| Die letzte Probe-Wiederherstellung ist fehlgeschlagen | rot | `sicherung.probe-fehler` |
| Probe-Wiederherstellung fehlt oder ist alt | Hinweis | `sicherung.probe` |
| Der Sicherungsordner ist kein eigenes Volume | gelb | `sicherung.volume` |
| Sicherungen auf derselben Platte wie die Dokumente | Hinweis | `sicherung.gleiche-platte` |
| Nach der Neueinrichtung: nächster Schritt Kopie außer Haus einrichten ([Erste Sicherung](sicherung.md#erste-sicherung); ersetzt dann den Hinweis „dieselbe Platte“) | Hinweis (gelb bei derselben Platte) | `sicherung.ausser-haus` |
| Die erste Sicherung nach der Einrichtung oder ihre Probe ist fehlgeschlagen – die Ursache steht unter Werkbank → Sicherung | rot | `sicherung.erste-fehler` |
| Sicherung außer Haus fehlgeschlagen | rot | `sicherung.extern-fehler` |
| Sicherung außer Haus mehr als 2 Tage im Rückstand | gelb | `sicherung.extern-alt` |
| „Lokal nur die neueste behalten“ wirkt gerade nicht | gelb | `sicherung.nur-neueste` |
| Der [Export-Ordner](export.md#export-ordner) liegt im Sicherungsordner | rot | `export.im-sicherungsordner` |
| Exporte beim Update aus dem Sicherungsordner verschoben | Hinweis (rot, wenn etwas liegen blieb) | `export.umzug` |
| dms-komplett: Die Datenbank liegt nur im Container (`/data/postgres` ohne Volume) und ginge beim nächsten Update verloren – [Daten retten](https://help.ablago.app/installieren/aktuell/komplett/#datenbank-retten) | rot | `datenbank.ohne-volume` |
| ABLAGO_DATABASE_URL weicht von der Datenbank-Anbindung ab | gelb | `anbindung.abweichend` |
| Datenbank-Anbindung geändert, Neustart nötig | gelb | `anbindung.neustart` |
| Ablago meldet sich noch mit MD5 an der Datenbank an – [auf SCRAM umstellen](installation.md#scram); auch im Systemzustand | gelb | `datenbank.md5` |
| ABLAGO_LASTTEST in einer echten Installation | gelb | `lasttest` |
| [Demo-Daten](demodaten.md) sind geladen (bis du sie entfernst) | Hinweis | `demodaten` |
| Paket braucht noch Einstellungen | gelb | `paket-einstellungen` |
| Bitte um ein Paket – ein Familienmitglied hat unter [Melden](fehlersuche.md#meldungen) oder in „Neue Post“ darum gebeten; **Paket ansehen** führt zum Installieren | Hinweis | `paket.bitte` |
| Pakete angehalten – je mit Grund in Worten ([Anhalten](pakete.md#anhalten)) | gelb | `pakete.angehalten` |
| Bei einem Paket häufen sich Fehler – je Paket, mit Art der Fehler in Worten ([Verlauf](pakete.md#fehler-gehaeuft)) | gelb | `paket-fehler` |
| Pakete nicht vollständig – Lösungen am Paket ([Beschädigtes Paket](pakete.md#beschaedigt)) | gelb | `pakete.beschaedigt` |
| Bisher dürfen nur diese Mappentypen an Dienste im Netz gehen – alle erlauben? (einmal, bei bestehenden Installationen mit „Auch Helfer, die Dienste im Netz nutzen“ und ihrer bisherigen Liste; „Ausblenden“) | Hinweis | `ki.typen` |
| Post automatisch zuordnen richtet sich jetzt nach „Was Ablago darf“ (einmal, bei bestehenden Installationen mit Mappentypen, deren Schalter aus war; „Ausnahmen ansehen“, „Ausblenden“) | Hinweis | `post.zuordnen` |
| Neu: Was Ablago darf – bitte einmal ansehen (einmal nach dem Update; „Ausblenden“) | Hinweis | `darf.neu` |
| Darf Ablago fehlende Pakete jetzt selbst laden? ([einmal](was-ablago-darf.md#fehlende-pakete), wenn „Alles erledigen“ schon vor dem Update gewählt war; „Einverstanden“) | Hinweis | `pakete.bei-bedarf` |
| Region Deutschland dazunehmen? ([je nach „Was Ablago darf“](was-ablago-darf.md#region-deutschland); „Installieren“, „Nein, danke“) | Hinweis | `region.angebot` |
| Region Deutschland ist jetzt dabei (Ablago hat es nach dem Update installiert; „Paket ansehen“, „Ausblenden“) | Hinweis | `region.installiert` |
| Aus der Einrichtung übersprungen (Adresse und E-Mail-Versand; Pakete stehen unter „Empfohlene Pakete“) | Hinweis | `einrichtung` |
| Gut, wenn noch jemand verwalten kann – nur eine Person darf verwalten | Hinweis | `verwaltung.zweite-person` |
| Neu seit Version … (nach jedem Update; „Ansehen“ öffnet [Was ist neu](aktualisieren.md#was-ist-neu), „Ausblenden“ gilt für alle in der Verwaltung) | Hinweis | `version.neu` |
| Umgebungsvariablen, die nicht mehr nötig sind (je mit Grund) | Hinweis | `variablen` |
| Der E-Mail-Versand ist nicht eingerichtet | gelb | `mail` |
| Empfohlene Pakete: Texterkennung, Benachrichtigungen – je Zeile **Installieren** | Hinweis (gelb, sobald Scans auf die Texterkennung warten) | `pakete.empfohlen` |
| Offene Meldungen: Fehler und Wünsche | gelb | `fehlermeldungen` |
| Eingangsordner: Dateien älter als die Grenze (Vorgabe 180 Tage) | gelb | `eingangsordner.alt` |
| Eingangsordner: alle Dateien zusammen über der Grenze (Vorgabe 2 GB) | gelb | `eingangsordner.groesse` |
| Eingangsordner: Dateien in `fehler/` | gelb | `eingangsordner.fehler` |
| Eingangsordner: mehr Dateien als die Grenze (Vorgabe 100) | gelb | `eingangsordner.anzahl` |
| Eingangsordner: Ordner gehört zu keinem Benutzer (Post ohne „An“) | gelb | `eingangsordner.ohne-person` |
| Eingangsordner: Personenordner ließ sich nach geänderter E-Mail-Adresse nicht umbenennen | gelb | `eingangsordner.umbenennen` |
| Texterkennung ist jetzt ein Paket (nur nach einem Update von einer älteren Version) | Hinweis (gelb, sobald Scans warten) | `texterkennung.paket` |
| Dokumente mit Fehler in der Texterkennung | gelb | `texterkennung.fehler` |
| Mindestens 3 Aufträge der Texterkennung in 24 Stunden wegen der [Zeitgrenze](texterkennung.md#zeitgrenze) abgebrochen | gelb | `texterkennung.zeitgrenze` |
| Ein Werkzeug zum Lesen von PDFs fehlt: kein Text aus PDFs, keine Seitenbilder ([Eingebaute Werkzeuge](fehlersuche.md#werkzeuge); Knopf **Ansehen und erneut prüfen**) | rot | `werkzeug.fehlt:poppler` |
| Ein Werkzeug zum Bearbeiten von PDFs fehlt: geschützte PDFs lassen sich nicht entsperren, Verkleinern wirkt schwächer ([Eingebaute Werkzeuge](fehlersuche.md#werkzeuge)) | gelb | `werkzeug.fehlt:qpdf` |
| Schriften für PDFs fehlen: PDFs ohne eingebettete Schriften zeigen in Seiten-, Vorschaubildern und Archivfassung keinen Text ([Eingebaute Werkzeuge](fehlersuche.md#werkzeuge)) | gelb | `schriften.fehlen` |
| Dateien zu Dokumenten fehlen im Ablageordner (z. B. `/data/files` ohne Volume) – Einzelheiten im Protokoll, Modul *Dokumente* | rot | `dateien.fehlen` |
| „Alle Dateien prüfen“ (von Hand oder [nach Zeitplan](archiv.md#alle-dateien-prufen-zeitplan)) hat Abweichungen gefunden | rot | `dateien.befund` |
| Niemand bekommt die Aufgaben ohne Empfänger | Hinweis | `aufgabenempfaenger` |
| Die Person für [Aufgaben ohne Empfänger](benutzerprofile.md#aufgaben-ohne-empfanger) kann sie nicht mehr bekommen | gelb | `konfiguration.aufgabenempfaenger` |
| [Ansichten](sichten.md#bedingungen) mit Bedingungen ohne Wirkung, z. B. auf ein gelöschtes Feld | gelb | `konfiguration.bedingungen` |
| Ansichten mit fehlerhaften Berechtigungen | gelb | `konfiguration.sichtrechte` |
| [Nummernkreise](nummernkreise.md) mit ungültigem Muster | gelb | `konfiguration.nummernkreise` |
| [Stempel](stempel.md) mit Fehlern, z. B. einem unbekannten Platzhalter | gelb | `konfiguration.stempel` |
| [Mappentypen](mappentypen.md) mit Fehlern, z. B. einem Verweis auf einen gelöschten Mappentyp | gelb | `konfiguration.typen` |
| Aufgaben bei Personen ohne Leserecht | gelb | `aufgaben.ohne-leserecht` |
| Aufgaben ohne Empfänger | Hinweis | `aufgaben.ohne-empfaenger` |
| Mappen, die nicht zur Definition passen | Hinweis | `mappen.unpassend` |

Bei Meldungen, die es je Postfach, Paket, Notfallzugang, benutztem Notfallcode, Ordner im Eingangsordner oder übersprungenem Schritt gibt, folgt im Protokoll hinter der Kennung ein Doppelpunkt und die Id, z. B. `postfach.anmelden:…`.

## Werkbank anpassen

Nicht jeder braucht jeden Bereich. Ein Haushalt fasst Nummernkreise, Postfächer oder das technische Protokoll vielleicht nie an. Unter **Werkbank anpassen** (ganz unten in der Leiste) legst du fest, welche Bereiche links stehen und in welcher Reihenfolge. Das gilt für alle, die verwalten. Jede Person sieht dabei nur die Bereiche, die sie verwalten darf – was du einblendest, öffnet niemandem einen Bereich, den er nicht verwalten darf (siehe [Verwaltungsrechte](verwalten.md#der-verwaltungsmodus)).

!!! info "Ausblenden schaltet nichts ab"
    Ein ausgeblendeter Bereich läuft weiter. Ein Postfach holt weiter Post ab, die Sicherung läuft weiter. Direkte Links, die Hilfe und die Knöpfe der Übersicht führen weiterhin hin. **Hinweise kommen immer durch:** Hat ein ausgeblendeter Bereich ein Problem, zum Beispiel „Sicherung zu alt“, steht es in der Übersicht, und der Bereich erscheint mit seinem Hinweis in der Leiste.

Oben wählst du die **Stufe für alle** aus der Liste – fünf, aufsteigend; jede enthält die vorige:

- **Einsteiger**: nur das Nötigste – Benutzer, Pakete, Demo-Daten, Sicherung und Papierkorb. Vorgabe bei rein privater Nutzung. Braucht ein anderer Bereich deine Hilfe, erscheint er von selbst.
- **Haushalt**: dazu, was ein Haushalt selbst einrichtet – Mappentypen, Ansichten, Automatisierungen, Post und Eingänge, Suche, die Einstellungen, Verschlüsselung, Systemzustand, Protokoll und Wartung.
- **Selbständig**: dazu Nummernkreise, Aufbewahrung abgelaufen und Datenschutz – für Selbständige und Vermieter. Vorgabe, wenn du Ablago zu Hause und beruflich nutzt.
- **Betrieb**: dazu Designs und Rundgänge – für Betriebe mit mehreren Leuten. Vorgabe, wenn du Ablago nur beruflich nutzt. Wer schon eigene Rundgänge geschrieben oder einen mitgelieferten ausgeschaltet hat, behält „Rundgänge“ auch in einer kleineren Stufe in der Leiste.
- **Alles**: jeder Bereich, auch Datenbank-Anbindung und Daten für Messungen. So bleibt es bei älteren Installationen bis du etwas anderes wählst.

Die Stufe wählst du im Einrichtungsassistenten im Schritt „Nutzung“ und später hier. Bestehende Installationen behalten ihre Vorlage (Haushalt, Betrieb oder Alles).

<!-- bereiche:stufen -->
| Bereich | Einsteiger | Haushalt | Selbständig | Betrieb | Alles |
| --- | :-: | :-: | :-: | :-: | :-: |
| Übersicht | ● | ● | ● | ● | ● |
| [Benutzer](benutzer.md) | ● | ● | ● | ● | ● |
| [Verschlüsselung](verschluesselung.md) |   | ● | ● | ● | ● |
| [Aufbewahrung abgelaufen](archiv.md#nach-der-frist-aufbewahrung-abgelaufen) |   |   | ● | ● | ● |
| [Stempel](stempel.md) |   | ● | ● | ● | ● |
| [Mappentypen](mappentypen.md) |   | ● | ● | ● | ● |
| [Ansichten](sichten.md) |   | ● | ● | ● | ● |
| [Nummernkreise](nummernkreise.md) |   |   | ● | ● | ● |
| [Automatisierungen](automatisierungen.md) |   | ● | ● | ● | ● |
| [Automatisierungsvorlagen](automatisierungsvorlagen.md) |   | ● | ● | ● | ● |
| [Rundgänge](rundgaenge.md) |   |   |   | ● | ● |
| [Tipps](tipps.md) |   | ● | ● | ● | ● |
| [Pakete](pakete.md) | ● | ● | ● | ● | ● |
| [Demo-Daten](demodaten.md) | ● | ● | ● | ● | ● |
| [Datenschutz-Auskünfte](datenschutz.md#auskunft-erteilen) |   |   | ● | ● | ● |
| [Löschkonzept](loeschkonzept.md#aus-dem-dms-erzeugen) |   |   | ● | ● | ● |
| [Löschprotokoll](datenschutz.md#loschprotokoll) |   |   | ● | ● | ● |
| [Postfächer](postfaecher.md) |   | ● | ● | ● | ● |
| [Eingangsordner](eingangsordner.md) |   | ● | ● | ● | ● |
| [WebDAV-Laufwerk](webdav.md) |   | ● | ● | ● | ● |
| [Gleichbedeutende Wörter](suche.md#gleichbedeutende-worter) |   | ● | ● | ● | ● |
| [Sicherung](sicherung.md) | ● | ● | ● | ● | ● |
| [Vollexport](export.md) |   | ● | ● | ● | ● |
| [Papierkorb](papierkorb.md) | ● | ● | ● | ● | ● |
| [E-Mail und Adresse](installation.md#e-mail-und-adresse) |   | ● | ● | ● | ● |
| [Grenzen und Warnungen](technik.md#last) |   | ● | ● | ● | ● |
| [Sprache und Region](region.md) |   | ● | ● | ● | ● |
| [Eigene Organisation](organisation.md) |   | ● | ● | ● | ● |
| [Einstellungen → Benutzer](benutzerprofile.md) |   | ● | ● | ● | ● |
| [Anmeldeschutz](anmeldeschutz.md) |   | ● | ● | ● | ● |
| [Designs](designs.md) |   |   |   | ● | ● |
| [Datenbank-Anbindung](installation.md#datenbank-anbindung) |   |   |   |   | ● |
| [Systemzustand](speicherplatz.md) |   | ● | ● | ● | ● |
| [Protokoll](fehlersuche.md#protokoll) |   | ● | ● | ● | ● |
| [Meldungen](fehlersuche.md#meldungen) |   | ● | ● | ● | ● |
| [Wartung](wartungsmodus.md) |   | ● | ● | ● | ● |
| [Benutzer-Aufgaben](aufgaben.md#werkbank-aufgaben) |   | ● | ● | ● | ● |
| **Anzahl** | **6** | **29** | **34** | **36** | **37** |
<!-- /bereiche:stufen -->

Auch die Datenschutz-Bereiche folgen nur der Stufe (ab Selbständig) und deinen Ein- und Ausblendungen – ob Ablago beruflich genutzt wird, spielt für die Leiste keine Rolle. Es entscheidet weiter, ob die eigene Organisation in Auskünften erscheint.

Darunter stehen die Gruppen mit ihren Bereichen. Je Bereich blendest du ihn mit dem Schalter **in der Leiste** ein oder aus, abweichend von der Stufe.

**Reihenfolge:** Am Griff ziehst du eine ganze Gruppe nach oben oder unten, zum Beispiel *Ablage aufbauen* vor *Benutzer und Sicherheit*. Innerhalb einer Gruppe sortierst du die Bereiche genauso, zum Beispiel *Beispiel-Ablage* vor *Pakete*. Ein Bereich bleibt dabei in seiner Gruppe – die Zusammensetzung der Gruppen ist fest, damit Hilfe und Handbuch zu jeder Werkbank passen. Ohne Maus geht es mit **Alt + Pfeil nach oben/unten** am Griff. **Ursprüngliche Reihenfolge** stellt die mitgelieferte wieder her. Nach einem Update erscheint ein neuer Bereich am Ende seiner Gruppe. Am Handy stehen die wichtigsten Bereiche weiter fest oben; die Gruppen darunter folgen deiner Reihenfolge.

Eine eigene Stufe je Person („Meine Leiste“) und „nur für mich“ gibt es nicht mehr. Was einzelne Personen für sich eingeblendet hatten, steht seit dem Update für alle in der Leiste, die den Bereich verwalten dürfen. Die Stufe ordnet nur die Leiste und ist kein Recht.

Ist ein ausgeblendeter Bereich eingerichtet, etwa ein Postfach oder die Anmeldung über einen Anbieter, steht dabei „eingerichtet, aber ausgeblendet“. Unten in der Leiste zeigt der Knopf **… ausgeblendete Bereiche anzeigen** sie vorübergehend alle, kursiv und ohne etwas einzustellen. **Ausgeblendete verbergen** räumt sie wieder weg.

![Werkbank → Werkbank anpassen](bilder/werkbank-anpassen.png)

### Welchen Bereich brauche ich wofür?

<!-- bereiche:wofuer -->
| Bereich | Wofür | Stufe |
| --- | --- | --- |
| [Benutzer](benutzer.md) | Benutzer und Rollen anlegen | ab Einsteiger |
| [Verschlüsselung](verschluesselung.md) | Den Schlüssel für Passwörter und Sicherungen | ab Haushalt |
| [Aufbewahrung abgelaufen](archiv.md#nach-der-frist-aufbewahrung-abgelaufen) | Mappen, deren Aufbewahrungsfrist abgelaufen ist, prüfen und löschen (nur mit Archivmodus) | ab Selbständig |
| [Stempel](stempel.md) | Vorlagen für Stempel und Wasserzeichen beim Weitergeben | ab Haushalt |
| [Mappentypen](mappentypen.md) | Eigene Arten von Mappen bauen | ab Haushalt |
| [Ansichten](sichten.md) | Die Sammlungen links in der Ablage ordnen | ab Haushalt |
| [Nummernkreise](nummernkreise.md) | Fortlaufende Nummern, z. B. für Rechnungen | ab Selbständig |
| [Automatisierungen](automatisierungen.md) | Abläufe nach dem Muster Wenn – Und – Dann einrichten: bei einem Ereignis oder Datum Felder setzen oder jemandem eine Aufgabe geben | ab Haushalt |
| [Automatisierungsvorlagen](automatisierungsvorlagen.md) | Vorlagen für Abläufe an einer Mappe: „Aufgabe vergeben“, „Erinnern“, Wiedervorlage – wann sie laufen, wer die Aufgabe bekommt und was beim Anwenden gefragt wird | ab Haushalt |
| [Rundgänge](rundgaenge.md) | Wenn du im Betrieb eigene Rundgänge schreiben oder Rundgänge ein- und ausschalten willst – kurze Führungen an der echten Oberfläche. | ab Betrieb |
| [Tipps](tipps.md) | Wenn du Tipps an deine Arbeitsweise anpassen, eigene schreiben oder einzelne ausschalten willst. | ab Haushalt |
| [Pakete](pakete.md) | Fertige Mappentypen und Ansichten installieren | ab Einsteiger |
| [Demo-Daten](demodaten.md) | Erfundene, stimmige Unterlagen zum Ausprobieren laden und wieder entfernen | ab Einsteiger |
| [Datenschutz-Auskünfte](datenschutz.md#auskunft-erteilen) | Auskunft nach Art. 15 DSGVO an Kunden, Mieter und Kontakte: anfragen, erzeugen, zustellen, Nachweis | ab Selbständig |
| [Löschkonzept](loeschkonzept.md#aus-dem-dms-erzeugen) | Löschkonzept erzeugen: Lücken schließen und festlegen, welche Mappentypen Personendaten enthalten | ab Selbständig |
| [Löschprotokoll](datenschutz.md#loschprotokoll) | Nachweis, was wann gelöscht wurde – ansehen, filtern, als PDF oder CSV ausgeben | ab Selbständig |
| [Postfächer](postfaecher.md) | Post aus einem E-Mail-Konto abholen | ab Haushalt |
| [Eingangsordner](eingangsordner.md) | Scans aus einem Ordner übernehmen | ab Haushalt |
| [WebDAV-Laufwerk](webdav.md) | Die Ablage im Explorer, Finder oder in der Dateien-App einbinden und Dateien hineinlegen | ab Haushalt |
| [Gleichbedeutende Wörter](suche.md#gleichbedeutende-worter) | Gruppen von Wörtern, die die Suche gleich behandelt (z. B. Kfz, Auto, PKW): eigene anlegen, die aus Paketen ansehen | ab Haushalt |
| [Sicherung](sicherung.md) | Sicherungen einrichten, prüfen und zurückspielen | ab Einsteiger |
| [Vollexport](export.md) | Alle Daten in offenen Formaten mitnehmen | ab Haushalt |
| [Papierkorb](papierkorb.md) | Gelöschte Mappen zurückholen | ab Einsteiger |
| [E-Mail und Adresse](installation.md#e-mail-und-adresse) | E-Mail-Versand und Adresse von Ablago | ab Haushalt |
| [Grenzen und Warnungen](technik.md#last) | Einstellen, ab wann Ablago warnt oder bremst: Speicherplatz, lange Datenbankzugriffe, Preise und Budget der KI | ab Haushalt |
| [Sprache und Region](region.md) | Land, Bundesland, Zeitzone und Formate – für Feiertage, „heute“, Uhrzeiten, Datum, Zahlen, Telefonnummern und den Wochenbeginn; dazu die erlaubten Sprachen | ab Haushalt |
| [Eigene Organisation](organisation.md) | Ob die Ablage auch beruflich genutzt wird, dazu Name, Anschrift und Verantwortliche des eigenen Betriebs – gepflegt an der Organisation in der Ablage | ab Haushalt |
| [Einstellungen → Benutzer](benutzerprofile.md) | Was für alle Benutzer gilt: was sie selbst dürfen, Profil, Aufgaben ohne Empfänger, eigener Export und die Anmeldeart | ab Haushalt |
| [Anmeldeschutz](anmeldeschutz.md) | Abmelden nach Ruhezeit, Zwei-Faktor vorschreiben, Anmeldung über einen Anbieter, gesperrte Adressen | ab Haushalt |
| [Designs](designs.md) | Logo, Farben und eigenes CSS | ab Betrieb |
| [Datenbank-Anbindung](installation.md#datenbank-anbindung) | Die Verbindung zur Datenbank | nur Alles |
| [Systemzustand](speicherplatz.md) | Sehen, wie es dem Server geht: Speicherplatz, PDFs verkleinern, Auslastung von CPU, Arbeitsspeicher, Netzwerk und Datenbank, Version und Updates | ab Haushalt |
| [Protokoll](fehlersuche.md#protokoll) | Das technische Protokoll lesen | ab Haushalt |
| [Meldungen](fehlersuche.md#meldungen) | Was Benutzer melden: Fehler, Bitten um ein Paket, Wünsche | ab Haushalt |
| [Wartung](wartungsmodus.md) | Benutzer vorübergehend aussperren (Wartungsmodus) und einmalige Pflegearbeiten | ab Haushalt |
| [Benutzer-Aufgaben](aufgaben.md#werkbank-aufgaben) | Die Aufgaben aller Benutzer im Blick behalten und weitergeben, wenn etwas liegen bleibt | ab Haushalt |
<!-- /bereiche:wofuer -->
