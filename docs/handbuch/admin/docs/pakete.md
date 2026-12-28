# Pakete

Ein **Paket** bringt fertige Mappentypen, Ansichten und auf Wunsch Beispiel-Mappen mit – etwa das Basis-Paket mit dem Mappentyp „Organisation“ für Firmen, Behörden, Ärzte und Versicherungen. Statt Feld für Feld in der Werkbank zu bauen, installierst du es mit wenigen Klicks unter **Werkbank → Pakete**.

Pakete kommen aus dem **offiziellen Katalog** des Ablago-Projekts ([dms-registry](https://github.com/motom001/dms-registry)). Jedes Paket dort ist Open Source und wurde vom Maintainer freigegeben. Meist sind es **Konfigurationspakete** (Mappentypen, Ansichten, Beispiele). Pakete mit Code lassen sich installieren und einstellen, ihr Code läuft aber erst mit dem Paket-Läufer.

## Katalog abrufen { #katalog-abrufen }

Ablago fragt den Katalog **auf Knopfdruck** ab. Von selbst tut es das nur in einem Fall: wenn ihr [**Alles erledigen, ich prüfe danach**](was-ablago-darf.md#fehlende-pakete) gewählt habt und für einen Brief ein Paket fehlt. Klicke **Katalog abrufen**. Sobald ein Paket installiert ist, heißt derselbe Knopf **Nach neuen Versionen suchen** – er holt den offiziellen Katalog und die eingeschalteten [weiteren Quellen](#expertenmodus-weitere-kataloge-und-hochladen) und schaut dabei, ob es für installierte Pakete Neueres gibt. Am Knopf steht danach, wann abgerufen wurde und was dabei herauskam: „Abgerufen um 14:32 · 3 neue Versionen“ oder „Alles aktuell“. War kein Katalog erreichbar, steht das dort; den Grund nennt Ablago über der Liste. Die Liste hat drei **Reiter**, jeder mit der Anzahl daneben:

- **Installiert** – Pakete in dieser Installation, mit Version und Herkunft, darunter [Von Ablago mitgeliefert](#von-ablago-mitgeliefert)
- **Neue Versionen** – nur die installierten Pakete, für die es Neueres gibt, darüber [Alle aktualisieren](#alle-pakete-aktualisieren). Findet die Suche neue Versionen, öffnet Ablago diesen Reiter von selbst
- **Verfügbar** – Pakete aus dem Katalog, die noch nicht installiert sind, alle in einer Liste; die Zahl am Reiter ist die Zahl der Einträge:
    - oben **Für dich empfohlen** – die Empfehlungen des Katalogs ohne schon Installiertes; nutzt du Ablago auch beruflich (Merkmal unter [Werkbank → Einstellungen → Eigene Organisation](organisation.md#nutzung)), kommen dazu Pakete für die Arbeit wie Compliance. Kennt ein älterer Katalog keine Empfehlungen, nimmt Ablago die Vorauswahl des Einrichtungsassistenten.
    - **Ergänzungen** wie die Zusatzsprachen der Texterkennung eingerückt unter ihrem Paket; ist es schon installiert, im Abschnitt **Ergänzungen zu …**
    - **Weitere Pakete** und am Ende **Sprachen** (Oberflächen-Sprachen)
    - was [Was Ablago darf](was-ablago-darf.md) nicht erlaubt, mit dem Grund und ohne Haken. **Erlauben …** führt zur Einstellung und von dort zurück; was du angehakt hast, bleibt angehakt
    - das **Suchfeld** darüber findet alles – Name, Beschreibung und Kennung, auch Sprachen und Ergänzungen

![Werkbank → Pakete: „Für dich empfohlen“ und „Weitere Pakete“, darüber das Suchfeld](bilder/werkbank-pakete-verfuegbar.png)

Ein Klick auf ein Paket zeigt Name, Beschreibung, Version, Lizenz, Autor, die nötige Ablago-Version, Abhängigkeiten, Links zum README und zu den Änderungen und im Register daneben [Was mitkommt](#was-mitkommt).

Ablago lädt den Katalog von `https://catalog.ablago.app/katalog.json` und prüft seine **Signatur** (siehe [Herkunft](#herkunft-signiert-oder-nicht)). Weiterleitungen folgt es dabei nur auf `https://`-Adressen. Dafür muss Ablago selbst ins Internet kommen. Einen Proxy für ausgehende Abrufe kann Ablago nicht einstellen. Ohne Internetzugang lädst du ein Paket als Datei hoch (siehe [Expertenmodus](#expertenmodus-weitere-kataloge-und-hochladen)).

Lässt du Ablago nur zu bestimmten Adressen ins Netz (Firewall-Liste, ausgehender Filter am NAS), braucht es diese drei:

- `catalog.ablago.app`: Katalog und Signatur
- `github.com`: die Paket-Dateien liegen als Release-Datei bei GitHub; von dort leitet GitHub einmal weiter
- `release-assets.githubusercontent.com`: Ziel dieser Weiterleitung

GitHub kann das Ziel der Weiterleitung ändern. Maßgeblich ist dann die Adresse, die Ablago in der Fehlermeldung beim Laden nennt. Die Prüfsumme jedes Pakets steht im signierten Katalog, an der Prüfung ändert der Ort der Datei nichts.

GitHub zählt, wie oft eine Release-Datei heruntergeladen wird; daraus kommen die Zahlen im Katalog. Ablago sendet dafür nichts mit: keine Kennung, keine Version, nur einen festen User-Agent.

## Installieren

Welche Pakete sich installieren lassen, legt [Was Ablago darf](was-ablago-darf.md) fest. Liegt ein Paket oder ein Update darüber, steht der Grund schon in der Liste und in der Vorschau, mit **Erlauben …**; installiert wird es dann nicht. Stellt sich erst im Ablauf heraus, dass ein mitkommendes Paket nicht erlaubt ist, macht **Ohne diese installieren** mit den übrigen weiter.

1. Wähle ein Paket im Reiter **Verfügbar**. Die Version steht als Text da, z. B. „1.1.4 · neueste“; eine ältere wählst du nur auf Wunsch mit **Andere Version**.
2. Klicke **Installieren …**. Der Ablauf öffnet sich in einem **großen Fenster** über der Seite, wie ein Einrichtungsassistent; **✕**, **Esc** oder **Abbrechen** schließen es, ohne etwas zu installieren. Hat das Paket **Ergänzungen**, führt auf seiner Seite ein Link wie **Weitere Sprachen (10)** zu ihnen in die Liste; hake sie dort zusammen mit dem Paket an, dann kommt alles [in einem Durchgang](#mehrere-pakete-auswaehlen).
3. **Nichts zu entscheiden?** Dann beginnt das Installieren sofort. Will ein Paket Rechte, braucht es Einstellungen oder ist ein Name schon vergeben, zeigt Ablago vorher eine **Übersicht**. Eigene Schritte davor gibt es nur für das, ohne das es nicht geht; oben steht dann der Weg, unten immer an derselben Stelle **Zurück** und der Knopf, der den nächsten Schritt nennt:
    - **Namen**, die es schon gibt: Gibt es einen Mappentyp oder eine Ansicht (auf oberster Ebene) mit gleichem Namen schon, schlägt Ablago einen anderen vor, z. B. „Organisation (Basis)“. Alles andere bekommt den Namen aus dem Paket, ohne Rückfrage. Wer den Namen schon hat (ein Paket, selbst angelegt, ein Paket davor im Ablauf), steht vor **Installieren** unter **Namen schon vergeben**; übernimmt ein Umbau den vorhandenen Typ, ist das kein Konflikt
    - **Einstellungen**, ohne die ein Paket nicht läuft – oder **Später ausfüllen** (siehe [Einstellungen](#einstellungen))
4. Die **Übersicht** zeigt, was installiert wird und wie viel Ablago dafür lädt, und fasst die Rechte zusammen (siehe [Rechte eines Pakets](#rechte-eines-pakets)):
    - was **ins Internet** geht und anderes Heikles: Inhalte an einen Dienst im Netz geben, Teile der Einrichtung oder Nachweise lesen, mit Sicherungen arbeiten. Das braucht einen eigenen Haken **Ich erlaube das.**
    - was **Mappen und Dokumente** liest oder ändert. Gleiche Rechte mehrerer Pakete stehen einmal da, mit den Namen der Pakete
    - alles andere in **einer Zeile**
    - **Automatisierungen**, die mitkommen: wie viele an sind; **Ansehen und ändern** zeigt die Schalter
    - **Beispiel-Mappen** – nur, wenn du den Haken setzt; bringen sie **Beispiel-Dokumente** mit, stehen Anzahl und Größe dabei (siehe [Beispiele](#beispiele))
    - unter **Einzelheiten** die Versionen, jedes Recht einzeln, was angelegt wird, und die Hinweise des Pakets, z. B. ob es Mappentypen aus Ablago nutzt
5. Klicke **Installieren**. Damit erlaubst du die gezeigten Rechte. Erst jetzt lädt Ablago die Pakete.

Rechte, Einstellungen und Größe stehen im signierten Katalog. Beim Installieren vergleicht Ablago sie mit dem Archiv: Lautet es anders, installiert Ablago das Paket nicht. Nur bei älteren Versionen und bei Katalogen ohne diese Angaben lädt es das Archiv schon für die Übersicht.

Vor dem Anlegen prüft Ablago:

- ob die **eigene Version** passt (sonst erst Ablago [aktualisieren](aktualisieren.md)),
- ob alle **Abhängigkeiten** installiert sind und in einer passenden Version,
- ob ein **Name** schon vergeben ist – auch durch einen Mappentyp einer Abhängigkeit, die mitinstalliert würde. Das steht schon in der Vorschau; Namen des Pakets selbst änderst du dort, bei einer Abhängigkeit installierst du sie vorher einzeln,
- ob das heruntergeladene Archiv zur **Prüfsumme (SHA-256)** im Katalog passt. Passt sie nicht, installiert Ablago nichts.

Angelegt wird über dieselben Funktionen wie in der Werkbank, mit allen Prüfregeln. Mappentypen aus Paketen haben die [Kennung](mappentypen.md) `paket:schluessel`, z. B. `basis:person` – so kommen sich Pakete nicht in die Quere, auch wenn Paket-Id und Kennung selbst einen Unterstrich enthalten (früher `basis_person`; beim Update hat Ablago alle Kennungen umgestellt). Eigene Mappentypen haben eine Kennung ohne Doppelpunkt. Verweise auf Mappentypen anderer Pakete löst Ablago auf. **Scheitert etwas, nimmt Ablago alles zurück** – es bleibt nichts halb angelegt.

### Mehrere Pakete auswählen { #mehrere-pakete-auswaehlen }

Im Reiter **Verfügbar** hat jedes Paket aus dem offiziellen Katalog einen **Haken**. So installierst du viele Pakete auf einmal, etwa wenn du die Einrichtung übersprungen hast:

1. Klicke **Katalog abrufen** (bzw. **Nach neuen Versionen suchen**) und öffne **Verfügbar**. Unter dem Suchfeld steht, wie viele Pakete es gibt.
2. Hake an, was du brauchst. **Alle auswählen** nimmt einen ganzen Abschnitt oder alle Treffer der Suche; Ergänzungen hakst du einzeln an, der Knopf heißt dann **Alle ohne Ergänzungen auswählen**. Die Auswahl bleibt, auch wenn du weitersuchst, den Reiter wechselst oder dir ein Paket ansiehst.
3. Klicke unten in der Leiste **… Pakete installieren …**. Im großen Fenster folgt [derselbe Ablauf](#mehrere-pakete-in-einem-schritt-installieren) wie bei einem Paket, nur für alle zusammen. In einem Durchgang gehen bis zu 50 Pakete.

Was nicht geklappt hat, bleibt angehakt. Passt ein Paket nicht zu deiner Ablago-Version oder ist es nicht erlaubt, lässt es sich nicht anhaken; der Grund steht in der Zeile. Pakete aus [weiteren Quellen](#expertenmodus-weitere-kataloge-und-hochladen) installierst du einzeln.

### Mehrere Pakete in einem Schritt installieren { #mehrere-pakete-in-einem-schritt-installieren }

Ob ein Paket mit seinen Abhängigkeiten, die Texterkennung mit drei Sprachen oder zehn Pakete im [Einrichtungsassistenten](installation.md#pakete-dazuholen) oder aus einer [Sammeldatei](#pakete-ohne-internet-installieren): Ablago installiert alles in **einem Ablauf** – ohne Kette von Rückfragen je Paket.

1. **Auswahl:** Die Pakete als Kacheln wie im Katalog – mit Symbol, Kurzbeschreibung und Größe des Downloads; oben lässt sich nach **Kategorie** filtern (was du schon gewählt hast, bleibt sichtbar). Im Einrichtungsassistenten sieht die Auswahl genauso aus. Was ein Paket braucht, kommt automatisch mit und ist mit „kommt mit – gebraucht von …“ markiert – **auch Pakete mit Code**. **Ergänzungen** eines Pakets (Pakete, die es erweitern, z. B. die Zusatzsprachen der Texterkennung) stehen als Häkchen direkt darunter, sobald du das Paket wählst (aus der Liste **Verfügbar** ist diese Auswahl schon getroffen, der Ablauf beginnt mit den Fragen); jede Ergänzung bleibt ein eigenes Paket mit eigener Version und eigenem Update.
2. **Jede Frage einmal, mit Ausnahme je Paket** – jede in einem eigenen Schritt, und nur die Schritte, die es braucht:
    - **Herkunft** (nur außerhalb des offiziellen Katalogs bzw. ohne gültige Signatur, oder wenn ein Paket erstmals einen Herausgeber nennt): ein Haken für alle.
    - **Namen:** nur Mappentypen und Ansichten, deren Name schon vergeben ist.
    - **Einstellungen:** die Pflichtfelder aller Pakete, je Paket ein Kasten. Eine Dienst-Adresse ist nie voreingestellt – **Beispiel übernehmen** trägt das Beispiel des Pakets ein, und du bestätigst die Adressen mit einem Haken. Mit **Später ausfüllen** wird das Paket trotzdem installiert, steht aber auf **Einstellungen nötig**, und die [Übersicht der Werkbank](uebersicht.md) zeigt dir die Aufgabe „… braucht noch Einstellungen“, bis du sie ausgefüllt hast.
3. **Übersicht** und **ein** Knopf „… Pakete installieren“: die Rechte aller Pakete in einfachen Sätzen, gleiche zusammengefasst; Heikles (Netz, Inhalte an Dienste, Einrichtung, Nachweise, Sicherungen) braucht **einen** Haken für alle. Jedes Paket bekommt trotzdem nur seine **eigenen** Rechte und sein eigenes Dienstkonto. Darunter die mitgelieferten **Automatisierungen** und die **Beispiel-Mappen**: ein Haken für alle, unter **Je Paket abwählen** nimmst du einzelne heraus.

Aus der Liste **Verfügbar** beginnt das Installieren sofort, wenn keines der Pakete Rechte, Einstellungen oder einen anderen Namen braucht. Neben jedem Paket steht dort seine Größe, am Knopf die Summe mit allem, was mitkommt.

Ablago prüft **vor dem ersten Paket** alles: Herkunft, Rechte, Namen, Einstellungen und Dienst-Adressen. Fehlt etwas, installiert es **nichts**. Dann geht es Paket für Paket vor, Abhängigkeiten zuerst. Scheitert ein Paket trotzdem (z. B. ein ungültiges Beispiel), ist **dieses Paket vollständig zurückgenommen**; die übrigen werden weiter installiert. Nur Pakete, die das gescheiterte brauchen, fallen mit Begründung weg. Lässt sich ein Paket nicht laden (z. B. keine Verbindung) oder lautet sein Archiv anders als der Katalog, überspringt Ablago nur dieses und was es braucht. Am Ende nennt das Ergebnis, was installiert ist und was nicht, jeweils mit Grund; Fehlendes holst du später unter **Werkbank → Pakete** nach.

**Weiter auch ohne offene Seite:** Ablago installiert auf dem Server. Du kannst die Seite verlassen, neu laden oder den Browser schließen, sobald **Paket … von …** dasteht. Unter **Werkbank → Pakete** siehst du, wie weit es ist, und danach das Ergebnis, bis du **Weiter** klickst (höchstens einen Tag lang). Solange eine Installation läuft, beginnt keine zweite.

**Gleich prüfen:** Hat ein Paket mit eingetragenen Einstellungen eine eigene Prüfung (z. B. **Verbindung testen** bei einem Sicherungsziel), steht sie direkt auf der Ergebnisseite – so merkst du einen falschen Schlüssel oder eine falsche Adresse, solange die Seite des Anbieters noch offen ist. Das Ergebnis steht grün oder rot unter dem Knopf, mit demselben Text wie später in den Einstellungen des Pakets; daneben führt **Einstellungen ändern** dorthin. Das Paket bleibt installiert, auch wenn die Prüfung scheitert. Vor dem Installieren geht die Prüfung nicht: Ablago führt nur installierten, geprüften Code aus, und ins Netz darf ein Paket erst zu der Adresse, die du bestätigt hast. Im Einrichtungsassistenten steht die Prüfung am Ende der Einrichtung, neben dem Notfallblatt.

Deine Bestätigung gilt nur für **genau die Rechte, die du gesehen hast**. Ändern sie sich bis zum Klick (z. B. weil der Katalog inzwischen eine neue Version mit mehr Rechten hat), zeigt Ablago die neuen Rechte und fragt noch einmal. Während eine Installation läuft, warten andere Installationen, Updates und das Entfernen von Paketen – auch auf einem zweiten Server mit derselben Datenbank.

**Nachträglich:** Unter **Werkbank → Pakete → *Paket*** steht ein Link mit der Zahl der Ergänzungen, die es dazu im Katalog gibt, bei der Texterkennung etwa **Weitere Sprachen (10)**. Er öffnet **Verfügbar** nur mit diesen Ergänzungen; dort hakst du sie an. **Alle anzeigen** zeigt wieder die ganze Liste. Die Seite der [Texterkennung](texterkennung.md#weitere-sprachen) schlägt Sprachen vor, die in deinen Dokumenten vorkommen.

Mappentypen aus Paketen tragen in **Werkbank → Mappentypen** hinter dem Namen einen Chip mit Paket-Symbol und dem Namen des Pakets; ein Klick in der Seite des Mappentyps führt zum Paket. Du kannst sie danach wie jeden anderen Mappentyp anpassen.

### Über die Katalog-Webseite

Den Katalog gibt es auch als Webseite: [Paketkatalog](https://catalog.ablago.app/) (auch auf der Startseite der Handbücher). Dort siehst du je Paket die Beschreibung, was angelegt wird, Rechte, Änderungen und ältere Versionen.

1. Klicke beim Paket **In meinem Ablago installieren**.
2. Beim ersten Mal fragt die Seite nach der **Adresse deines Ablago**, z. B. `https://dms.example.org`. Sie merkt sie sich nur in deinem Browser; über **Ablago-Adresse** oben änderst du sie. Die Webseite sendet nichts an dein Ablago und speichert keine Zugangsdaten.
3. Dein Ablago öffnet **Werkbank → Pakete** mit der **Vorschau** genau dieses Pakets (Adresse `…/werkbank/pakete?installieren=<paket>@<version>`). Bist du nicht angemeldet, meldest du dich zuerst an und landest danach wieder dort. Andere Benutzer sehen einen Hinweis, dass nur Pakete installiert, wer den Bereich *Pakete* verwaltet.
4. Ablago holt Paket und Prüfsumme **selbst aus dem offiziellen Katalog** – Angaben im Link, die auf andere Quellen zeigen, zählen nicht. Gibt es das Paket oder die Version dort nicht, sagt Ablago es.
5. Installiert wird **erst, wenn du auf „Installieren“ klickst**. Der Link allein ändert nichts. Ist das Paket schon installiert, zeigt die Vorschau das; ein Update bietet sie an, wenn der Link eine neuere Version nennt.

### Im Katalog ansehen { #im-katalog-ansehen }

Unter **Werkbank → Pakete** steht über der Liste **Verfügbar** der Link **Im Katalog ansehen**; bei jedem Paket aus dem offiziellen Katalog gibt es ihn zusätzlich unter **Mehr** für die Seite genau dieses Pakets. Der Link öffnet die Katalog-Webseite in einem neuen Tab und gibt ihr die **Version deines Ablago** mit. Die Webseite zeigt dann gleich, welche Pakete zu deinem Ablago passen, und filtert auf Wunsch danach – du musst die Version nicht suchen und eintippen.

**Was übertragen wird:** nichts außer dem Seitenaufruf selbst, wie bei jeder anderen Webseite. Die Version steht im **Fragment** der Adresse, also hinter dem `#`, z. B. `https://catalog.ablago.app/#dms=0.146.0`. Diesen Teil schickt der Browser nie an den Server; er steht in keinem Zugriffsprotokoll. Nur das Skript der Katalogseite liest ihn in deinem Browser, merkt sich die Version dort und entfernt das Fragment gleich wieder aus der Adresse, damit sie nicht mit einem geteilten Link weitergeht.

- Im Fragment steht **nur die Version** – keine Adresse deines Ablago, kein Haushaltsname, keine Liste deiner Pakete, keine Kennung.
- Der Link öffnet ohne **Herkunftsadresse** (`rel="noopener noreferrer"`): Die Katalogseite erfährt nicht, von welcher Adresse du kommst, und hat keinen Zugriff auf den Tab deines Ablago.
- Ist der offizielle Katalog gerade nicht erreichbar (nach **Katalog abrufen**), steht statt des Links ein Hinweis auf [Pakete ohne Internet](#pakete-ohne-internet-installieren).
- Weitere Kataloge aus dem [Expertenmodus](#expertenmodus-weitere-kataloge-und-hochladen) haben keine bekannte Webseite; den Link gibt es nur für den offiziellen Katalog.

### Plaketten: gepflegt, passt, getestet { #plaketten }

Auf der Seite eines Pakets steht die Zeile **Prüfung**. Ihre Plaketten trägt der Katalog jeden Tag selbst ein. Niemand bewertet hier, und Ablago meldet dafür nichts an den Katalog.

- **Vom Ablago-Projekt gepflegt** oder **von der Community gepflegt:** Wer sich um das Paket kümmert.
- **Verwaist:** Der Pfleger hat sich drei Monate lang nicht gemeldet. Das Paket bekommt vorerst keine Korrekturen. Jemand anderes kann es übernehmen.
- **Passt zu Ablago …:** Das Paket läuft mit dem Ablago, das du gerade benutzt. **Passt nicht zu Ablago …** nennt die Version, mit der es nicht läuft: deine oder eine neuere, die der Katalog schon geprüft hat.
- **Tests grün** oder **Tests rot:** Der Katalog hat das Paket mit der neuesten Ablago-Version probeweise installiert – mit Datum.

In der Liste **Verfügbar** stehen nur die Warnungen: **Verwaist** und **Tests rot**.

## Herkunft: signiert oder nicht { #herkunft-signiert-oder-nicht }

Das Ablago-Projekt **signiert** den offiziellen Katalog. Weil der Katalog die Prüfsumme jedes Pakets enthält, belegt eine einzige Signatur, dass alle Pakete darin vom Ablago-Projekt stammen. Die **Vorschau** zeigt deshalb vor jeder Installation eine Zeile **Herkunft**:

| Herkunft | Bedeutung | Was du tust |
| --- | --- | --- |
| **signiert vom Ablago-Projekt** (Katalog vom …) | Katalog und Paket sind nachweislich vom Ablago-Projekt und unverändert. | Nichts – installieren. |
| **signiert vom Anbieter dieses Katalogs** | Ein [weiterer Katalog](#expertenmodus-weitere-kataloge-und-hochladen) mit eigenem Schlüssel, dessen Fingerabdruck du bestätigt hast. | Nichts – du hast dem Anbieter beim Hinzufügen vertraut. |
| **nicht signiert** | Niemand belegt, woher das Paket kommt. | Nur installieren, wenn du die Quelle kennst; du bestätigst die Herkunft mit einem Haken. |
| **Signatur ungültig** | Der Katalog ist verändert oder nicht vom Ablago-Projekt. Ablago vermerkt das im Protokoll. | Im Zweifel nicht installieren und später erneut abrufen. Installieren geht nur mit ausdrücklicher Bestätigung. |
| **Signatur ließ sich nicht abrufen** | Ablago hat den Katalog bekommen, die Signatur daneben aber nicht (etwa eine Netzstörung). Die Herkunft ist nicht geprüft. | Später erneut abrufen. Installieren geht nur mit ausdrücklicher Bestätigung. |

**Nur mit gültiger Signatur offiziell:** Der offizielle Katalog gilt nur mit gültiger Signatur als offiziell. Fehlt sie, ist sie ungültig oder lässt sie sich nicht abrufen, behandelt Ablago ihn wie eine fremde Quelle: Du bestätigst die Herkunft, und seine Pakete bekommen nicht den Herausgeber `app.ablago` (Pakete, die sich als `app.ablago` ausgeben, installiert Ablago dann gar nicht). Pakete aus weiteren Quellen, hochgeladene Pakete und Sammeldateien ohne Signatur gehen wie bisher mit Bestätigung.

**Älterer Katalog:** Ablago merkt sich, welchen Stand des Katalogs es zuletzt signiert gesehen hat. Bekommt es danach online einen **älteren** Katalog, nimmt es ihn nicht, auch ohne gültige Signatur. So kann niemand einen alten Katalog mit einer inzwischen korrigierten Paketversion unterschieben. Die Meldung nennt beide Zeitpunkte. Meist hilft es, später noch einmal abzurufen; bleibt es so, melde es dem Ablago-Projekt.

Die Fingerabdrücke der echten Schlüssel stehen in der [Sicherheitsrichtlinie](https://github.com/motom001/dms/blob/main/SECURITY.md).

### Herausgeber { #herausgeber }

Neben dem Namen eines Pakets steht sein **Herausgeber**, z. B. „Verträge · app.ablago“ – in der Liste, im Katalog, in der Vorschau und im Installationsablauf. Der Herausgeber ist eine umgedrehte Domain: Die offiziellen Pakete haben `app.ablago`, Pakete anderer Anbieter deren Domain, z. B. `org.example`.

- **Kein Ersatz durch Fremde:** Ist ein Paket schon installiert, nimmt Ablago kein Paket mit derselben Id von einem **anderen** Herausgeber – weder als Installation noch als Update, auch nicht hochgeladen. Die Meldung lautet etwa „Ein anderes Paket „vertraege“ von app.ablago ist schon installiert …“. Willst du wirklich wechseln, entferne zuerst das installierte Paket.
- **`app.ablago` nur offiziell:** Ein Paket, das sich als `app.ablago` (oder `app.ablago.…`) ausgibt, installiert Ablago nur aus dem offiziellen Katalog, aus einer Sammeldatei mit dessen Signatur oder als Datei, deren Prüfsumme dort steht.
- **Andere Herausgeber im offiziellen Katalog:** Auch Firmen, Vereine und Einzelne können dort Pakete anbieten. Das Ablago-Projekt prüft vor der Aufnahme das Paket und ob der Herausgeber dazu passt – nicht den Dienst, den es vielleicht nutzt. Vorschau und Paketseite sagen dann „Dieses Paket gibt nicht das Ablago-Projekt heraus, sondern org.example.“
- **Andere Herausgeber aus anderen Quellen sind nicht geprüft:** Ablago zeigt sie als „Herausgeber laut Paket: org.example – nicht geprüft“ – das Paket sagt es nur selbst. Bei einem weiteren Katalog mit eigenem Schlüssel bindet Ablago den Herausgeber an diesen Schlüssel; ein Update mit anderem Schlüssel nimmt es nicht. Angezeigt wird der Herausgeber immer vollständig.
- **Ergänzungen und Abhängigkeiten:** Ein Paket mit Punkt in der Id (z. B. `texterkennung.fra`) muss vom selben Herausgeber sein wie das Paket vor dem Punkt. Eine Abhängigkeit zählt nur, wenn das installierte Paket vom selben Herausgeber oder vom Ablago-Projekt stammt – ein fremdes „basis“ ersetzt nie das offizielle.
- **Ältere Pakete** nennen noch keinen Herausgeber. Dann gilt der Herausgeber ihres Katalogs: Aus dem offiziellen Katalog ist das `app.ablago`, und nur dessen Signatur belegt es. Bei anderen Quellen ist er unbekannt; dann schützt wie bisher, dass Updates nur aus derselben Quelle kommen. Nennt ein solches Paket mit einem Update zum ersten Mal einen Herausgeber, fragt die Vorschau ausdrücklich nach („Ab diesem Update gilt … als Herausgeber dieses Pakets“); ohne den Haken gibt es kein Update. Danach gilt dieser Herausgeber.

## Installierte Pakete

### Die Seite eines Pakets { #paketseite }

Die Seite ist bei jedem Paket gleich aufgebaut, auch bei dem, was [Ablago mitliefert](#von-ablago-mitgeliefert). Ein Register ohne Inhalt erscheint nicht; die Übersicht gibt es immer.

| Register | Was darin steht |
| --- | --- |
| **Übersicht** | Version, Herkunft, Lizenz und wie es dem Paket geht. Zuletzt **Paket verwalten** mit [Anhalten](#anhalten) und [Entfernen](#entfernen). |
| **So nutzt du es** | die [Kurzanleitung](#so-nutzt-du-es) |
| **Einstellungen** | alles, was du [ändern](#einstellungen) kannst |
| **Ausprobieren** | [Probelauf](#ausprobieren) mit einem Dokument |
| **Was mitkommt** | was das Paket [mitbringt](#was-mitkommt) |
| **Bietet an** | was das Paket [für Ablago übernehmen](#wer-macht-das) kann |
| **Verlauf** | was das Paket [getan hat](#verlauf) |
| **Fassungen** | wer wann welche Einstellung geändert hat, mit [Wiederherstellen](fassungen.md) |

Je Paket merkt sich Ablago Version, **Herkunft** (der Katalog), **Herausgeber**, wann und von wem es installiert bzw. aktualisiert wurde und welche Mappentypen und Ansichten dazugehören. Diese Angaben sind Teil der [Sicherung](sicherung.md) und des [Vollexports](export.md) (`struktur/pakete.json`). Installieren, Aktualisieren und Entfernen stehen im Protokoll.

### Was mitkommt { #was-mitkommt }

Auf der Seite eines Pakets, in der Vorschau und im [gemeinsamen Ablauf](#mehrere-pakete-in-einem-schritt-installieren) (je Paket zum Aufklappen) steht **Was mitkommt** – dieselben Punkte in derselben Reihenfolge wie auf der Paketseite im [Katalog](#im-katalog-ansehen):

- **Mappentypen** mit der Zahl ihrer Felder und einer Zeile Beschreibung, **Ansichten**
- **Mitgelieferte Mappen** ([Vorgaben](#vorgaben)) je Mappentyp und Text-Vorlagen zum Ausfüllen
- **Beispiele** und **gleichbedeutende Wörter** für die Suche
- **Automatisierungen** in Klartext: „Wenn 60 Tage vor „Ende“ (Mietvertrag), geprüft um 07:00 → Aufgabe an „Verantwortlich“ (sonst an die Person, die die Mappe angelegt hat)“, dazu **einmal je Termin** oder **wiederkehrend** und ob das Paket vorschlägt, sie gleich einzuschalten
- **Automatisierungsvorlagen** mit ihren Karten und **Aktionen im Menü „Mappe“** mit den Rechten, die sie brauchen
- **Einstellungen** – Abschnitte und Felder
- zuletzt **Rechte und Netz**: kein Code, Code ohne oder mit Zugriff auf Netzwerk und Internet; auf der Seite eines installierten Pakets mit Code die Rechte im Einzelnen

![Paketseite mit der Kurzanleitung nach der Installation und „Was mitkommt“](bilder/werkbank-pakete-mitkommt.png)

Bei einem installierten Paket führen die Mappentypen und Ansichten mit einem Klick dorthin; was du gelöscht hast, ist als **(gelöscht)** gekennzeichnet.

Beim **Update** trägt alles, was mit der neuen Version dazukommt, den Merker **neu in dieser Version**. Vor der Installation kennt die Paketseite nur, was der Katalog verrät (Mappentypen, Ansichten, Beispiele); alles Weitere zeigt die Vorschau beim Installieren. Pakete, die vor dieser Ablago-Version installiert wurden, zeigen es vollständig nach dem nächsten Update. Rundgänge und Tipps aus Paketen kommen dazu, sobald das Paketformat sie kennt.

### So nutzt du es { #so-nutzt-du-es }

Bringt ein Paket eine **Kurzanleitung** mit (drei bis fünf kurze Schritte), zeigt Ablago sie **einmal direkt nach der Installation** oben auf der Paketseite – mit **Schließen**. Danach steht sie im Register **So nutzt du es**. Ablago zeigt sie in deiner Sprache, sonst auf Deutsch. Große Themen erklärt kein Paket in der Anleitung, sondern ein Rundgang.

## Von Ablago mitgeliefert { #von-ablago-mitgeliefert }

Was Ablago selbst mit Dokumenten macht, steht unter **Werkbank → Pakete** im eigenen Abschnitt **Von Ablago mitgeliefert** – unter den installierten Paketen, in derselben Zeile wie ein Paket und mit dem Etikett **Ablago**:

| Name | Macht | Einstellungen auf der Seite |
| --- | --- | --- |
| Text aus PDF und Texterkennung | Text lesen (Textebene von PDFs) | [Texterkennung](texterkennung.md#werkbank-suche-und-volltext) und [Suche](suche.md#tippfehler-und-meintest-du) |
| Archivfassung (PDF/A) | In PDF/A umwandeln (übernimmt Originale, die schon PDF/A sind) | Stand der [Archivfassung](texterkennung.md#archivfassung-pdfa) |
| Umwandeln | In PDF umwandeln (JPEG, PNG) | [Andere Dateitypen](texterkennung.md#andere-dateitypen) |
| PDF bearbeiten | Seiten drehen und ordnen, PDFs zusammenfügen, PDF verkleinern, Schwärzen | [Neue PDFs automatisch verkleinern](speicherplatz.md#neue-pdfs-automatisch-verkleinern) |
| Briefsatz | Brief aus Text erstellen, Brief aus Vorlage erstellen | – |
| E-Rechnung lesen | E-Rechnung lesen (XRechnung, ZUGFeRD) | – |

Die Seite eines Eintrags ist aufgebaut wie die [eines Pakets](#paketseite): In der **Übersicht** steht, was er macht (für welche Dateitypen), und unter **Paket verwalten** der **Schalter**; seine Einstellungen haben ein eigenes Register. Die technischen Namen stehen aufgeklappt unter *Für Fachleute*. Entfernen lässt sich nichts davon. Das Suchfeld der Leiste findet die Seiten auch unter älteren Namen.

**Ausschalten:** Vor dem Ausschalten sagt Ablago, was dann fehlt und ob ein anderes installiertes Paket es übernimmt, z. B. „Ohne „Text aus PDF und Texterkennung“ liest Ablago den Text neuer PDFs nicht mehr … Ein anderes Paket dafür ist nicht installiert.“ – mit **Im Katalog suchen …**. Ausgeschaltet bleibt die Zeile in der Liste stehen, mit dem Etikett **aus**. Wo Ablago die Tätigkeit dann braucht, steht statt eines Fehlers „macht hier gerade niemand“ mit der Adresse im Katalog; die Texterkennung lässt neue PDFs mit diesem Grund aus.

Ein- und ausschalten darf, wer die Pakete verwaltet. Wer nur *Text aus PDF und Texterkennung* verwalten darf, öffnet dessen Seite und die der Archivfassung, von *Umwandeln* und *PDF bearbeiten* weiter, sieht den Schalter aber nur.

### Wer macht das? { #wer-macht-das }

Kann eine Tätigkeit mehr als einer – Ablago und ein installiertes Paket –, steht rechts auf **Werkbank → Pakete** der Abschnitt **Wer macht das?**: je Tätigkeit, wer sie macht, und für welche Dateitypen. Vorgabe ist **Ablago**. Gibt es für keine Tätigkeit eine Wahl, fehlt der Abschnitt. Auf der Seite eines Pakets, das Tätigkeiten übernehmen kann, zeigt der Reiter **Bietet an**, welche das sind und wer sie gerade macht, mit dem Weg hierher.

## Beispiele { #beispiele }

Viele Pakete bringen **Beispiel-Mappen** mit erfundenen Daten mit, damit du siehst, was in eine Mappe gehört. Sie können auch **Beispiel-Dokumente** mitbringen – etwa einen Wartungsvertrag und zwei Rechnungen zur Mappe „Heizung“. Angelegt wird beides nur, wenn du beim Installieren den Haken **Beispiel-Mappen** setzt; bei einem Update entstehen keine Beispiele.

- **Wie hochgeladen:** Die Dokumente landen im Register, das das Paket nennt, und bekommen Vorschau, Volltext (Texterkennung) und – wenn du sie eingeschaltet hast – eine Archivfassung, genau wie ein Dokument, das du selbst hochlädst. Herkunft: *von einem Paket*; als Datum steht das Datum aus dem Paket.
- **Nur sichere Dateiarten:** PDF, PNG und JPEG, jede höchstens so groß wie beim Hochladen. Alle zusammen zählen zur Größengrenze eines Pakets (128 MB).
- **Still:** Beispiel-Mappen und ihre Dokumente lösen keine [Automatisierungen](automatisierungen.md) und keine Mappen-Ereignisse aus. Pakete, die Dateien verarbeiten (etwa Texterkennung oder *KI lokal – Ähnlichkeit*), bekommen die Dokumente trotzdem – sonst fehlte ihnen der Text.
- **Wieder entfernen:** Unter **Werkbank → Pakete → *Paket*** entfernt **Beispiele entfernen** alle Beispiel-Mappen des Pakets **samt ihren Dokumenten** endgültig, ohne Papierkorb – solange sie **unverändert** sind. Beispiele, an denen du etwas geändert hast (Felder, Dokumente, Notizen) oder auf die eine deiner Mappen verweist, **bleiben** als normale Mappen; Ablago nennt sie. Beim [Entfernen](#entfernen) des Pakets geschieht dasselbe von selbst. Das Löschprotokoll vermerkt die entfernten Beispiele als „Beispiele eines Pakets entfernt“.
- **Sicherung:** Beispiel-Dokumente sind normale Dokumente – sie sind in der [Sicherung](sicherung.md) und im Export, bis du sie entfernst.

Bei Paketen aus älteren Versionen kennt Ablago die Beispiele nicht als solche; die löschst du wie andere Mappen.

## Vorgaben { #vorgaben }

Manche Pakete bringen **Vorgaben** mit: Mappen zum **Behalten**, nicht zum Ausprobieren. Das Paket *Verträge* etwa legt die üblichen **Vertragsarten** an – Strom, Gas, Mobilfunk, Miete, Versicherung … – mit typischen Fristen und Vorlagen wie einem Kündigungsschreiben. Anders als [Beispiele](#beispiele) kommen Vorgaben **immer** mit (kein Haken) und sind echte Daten deiner Ablage.

- **In der Vorschau:** Unter **Vorgaben** steht je Mappentyp, was angelegt wird. Liefert das Paket Vorgaben in Mappentypen **eines anderen Pakets** oder hängt es Vorlagen an dessen Vorgaben (etwa *Fahrzeuge* die Vertragsart „Pkw-Kaufvertrag“ in *Verträge*), steht das zusätzlich im Kasten **Ergänzt Mappen anderer Pakete** – mit dem Namen des Pakets. Stammt dieses Paket von einem anderen Herausgeber, sagt die Vorschau das ausdrücklich.
- **Kennzeichnung:** Eine Vorgabe zeigt über den Registern „Vorgabe aus dem Paket *Verträge*“ – dieselbe Marke wie bei Hinweisen von Paketen. Sonst ist sie eine gewöhnliche Mappe: Du kannst sie ändern, löschen und ihr Dokumente anhängen; Berechtigungen gelten wie für jede Mappe ihres Mappentyps. In der Historie steht als Ersteller das Konto des Pakets („Paket Verträge“).
- **Sprache:** Bringt das Paket Texte in mehreren Sprachen mit, legt Ablago die Vorgaben in der **Sprache der Installation** an (siehe [Sprachen](sprachen.md)) – „Electricity“ statt „Strom“, wenn sie Englisch ist.
- **Vorlagen:** Vorgaben können **Text-Vorlagen** mitbringen (schlichtes Markdown, z. B. „Kündigung Mietvertrag.md“). Sie liegen als Dokument im Register der Vorgabe, Herkunft *von einem Paket*. Vorlagen sind reiner Text: kein HTML, keine Bilder, Links nur `https://`, höchstens 256 KB je Vorlage – Ablago prüft das beim Installieren noch einmal. Aus ihnen machen Benutzer über **Mappe ▾ → Brief aus Vorlage …** einen Brief als PDF ([Benutzerhandbuch](https://help.ablago.app/benutzer/aktuell/versenden/#brief-aus-vorlage)); die Vorlage bleibt dabei unverändert.
- **Still:** Vorgaben lösen beim Installieren keine [Automatisierungen](automatisierungen.md) und keine Mappen-Ereignisse aus – wie Beispiele.

**Updates** ergänzen neue Vorgaben und Vorlagen. Eine Vorgabe, die noch genau so ist, wie das Paket sie angelegt hat, bekommt die neue Fassung. **Hast du sie geändert, bleibt sie so** – die Vorschau sagt dann „von dir geändert – bleibt so, die neue Fassung im Paket wird nicht übernommen“. **Hast du eine Vorgabe gelöscht, bleibt sie gelöscht**; ein Update legt sie nicht wieder an. Doppelt entsteht nichts: Jede Vorgabe hat eine feste Kennung, über die Ablago sie wiederfindet.

**Entfernen** des Pakets:

- Vorgaben, die **benutzt** werden – eine andere Mappe verweist darauf, sie hat Notizen oder Dokumente, die nicht vom Paket kommen –, **bleiben**. In den eigenen Mappentypen des Pakets verhindern sie das Entfernen; Ablago nennt sie („Die Vorgabe „Miete“ wird noch verwendet“).
- Unbenutzte Vorgaben in den eigenen Mappentypen gehen mit dem Paket.
- Unbenutzte Vorgaben in Mappentypen **anderer** Pakete: Ablago **fragt** – **Mit entfernen** oder **Behalten** (dann bleiben sie als gewöhnliche Mappen).
- Vorlagen, die das Paket an Vorgaben anderer Pakete gehängt hat, gehen mit – **nur diese**; was du oder andere Pakete dort abgelegt haben, bleibt.
- Vorgaben, die stehen bleiben, behalten ihre Kennung: Installierst du das Paket später wieder, nimmt es sie wieder auf, statt sie doppelt anzulegen (Vorschau: „gibt es schon – wird wieder aufgenommen“). Es ändert sie dabei nicht.

Das Löschprotokoll vermerkt entfernte Vorgaben als „Unbenutzte Vorgaben eines Pakets entfernt“.

## Aktualisieren { #aktualisieren }

**Nach neuen Versionen suchen** fragt die Kataloge ab (auf Knopfdruck) und markiert jedes installierte Paket, für das es Neueres gibt, mit der neuen Version; der Reiter **Neue Versionen** zeigt nur diese. Im Paket öffnet **Auf … aktualisieren …** ein großes Fenster mit der Vorschau: was dazukommt, und ein Link zu den Änderungen. Nach dem Update verschwindet der Merker sofort; gibt es inzwischen eine noch neuere Version, steht diese da.

**Neue Ergänzungen** zu installierten Paketen (etwa „Abruf beim KBA“ zum Paket Fahrzeuge) zeigt Ablago nach der Suche oben in einem eigenen Hinweis: „Neu für Fahrzeuge: Abruf beim KBA“. Am Knopf steht dann zusätzlich „1 neue Ergänzung“. Solche Ergänzungen installiert Ablago nie von selbst, denn manche holen Daten aus dem Netz. **Ansehen und installieren** öffnet die Ergänzung (bei mehreren die Liste **Verfügbar** nur mit diesen Ergänzungen). **Ausblenden** merkt sich dein Browser; kommt später eine weitere Ergänzung dazu, steht sie wieder da.

**Zusatzsprachen** (Texterkennung, Übersetzen) stehen dort nur, wenn du Dokumente in dieser Sprache hast, z. B. „Zusatzsprache Französisch (12 Dokumente)“. Alle anderen findest du unter **Verfügbar** bei ihrem Hauptpaket. Bei **Alles erledigen, ich prüfe danach** installiert Ablago passende Sprachen der Texterkennung bei der Suche gleich selbst, siehe [Was Ablago darf](was-ablago-darf.md#zusatzsprachen).

Das Update läuft **in Schritten wie das Installieren**: oben die Schrittleiste, unten **Zurück** und **Weiter: …**, zuletzt **Aktualisieren**. Es gibt nur die Schritte, die das Update braucht:

- **Herkunft** – bei Paketen außerhalb des offiziellen Katalogs oder wenn das Paket erstmals einen [Herausgeber](#herausgeber) nennt; ein Haken.
- **Rechte** – nur, wenn sich die [Rechte](#rechte-eines-pakets) des Codes geändert haben, in denselben kurzen Sätzen wie beim Installieren. Einen Haken gibt es nur, wenn **heikle** Rechte neu dazukommen (etwa Daten an einen Dienst im Netz). Sonst erlaubst du die geänderten Rechte mit **Weiter**.
- **Umbau** – wenn das Paket [umbaut](#umbau), mit seinen Rückfragen.
- **Namen** – wenn ein neuer Mappentyp oder eine neue Ansicht einen Namen bekäme, den es schon gibt.
- **Was sich ändert** – immer zuletzt: Was mitkommt, neue Einstellungen, geänderte Automatisierungen, Dienste im Netz mit dem Weg zur Feinabstimmung. Wahlen wie „Ansicht ersetzen“ oder „Feld behalten“ sind vorbelegt und liegen unter **Anpassen**.

Ändert ein Update nichts an Rechten, Herkunft oder Umbau, ist es also ein Klick auf **Aktualisieren**. Die Prüfungen auf dem Server bleiben dieselben.

Ein Update bringt, was das Paket neu oder anders mitbringt – außer es [baut um](#umbau), dann sagt die Vorschau das ausdrücklich:

- neue Mappentypen und Ansichten,
- neue Felder und Register bei vorhandenen Mappentypen,
- an vorhandenen Feldern, wo du noch nichts eingestellt hast: Aus Dokument füllen, Zum Wiederfinden, Beim Auswählen übernehmen, Formate und Grenzen, Beschriftungen, berechnete Felder und Abschnitte,
- **Änderungen an vorhandenen Mappentypen** – siehe [Mappentypen beim Update](#mappentypen-beim-update),
- neue [Vorgaben](#vorgaben) und Vorlagen; unveränderte Vorgaben bekommen die neue Fassung,
- neue Fassungen der **Ansichten** des Pakets – nur für Ansichten, die noch so sind, wie das Paket sie angelegt hat.

Es **überschreibt nichts**, was du selbst geändert hast: Hast du einen Mappentyp umbenannt, Felder ergänzt oder eine Ansicht gelöscht, bleibt das so.

### Mappentypen beim Update { #mappentypen-beim-update }

Ablago merkt sich je Mappentyp, wie das Paket ihn zuletzt geschrieben hat – je **Teil**: die Angaben des Typs (Titel-Vorlage, Beschreibung, Mehrzahl, „Woran man ihn erkennt“), jedes Feld und jedes Register. Ein Update übernimmt, was sich im Paket geändert hat, **solange du diesen Teil nicht selbst geändert hast**:

- **Titel-Vorlage**, Beschreibung, Mehrzahl und „Woran man ihn erkennt“,
- an Feldern **Beschriftung**, Hilfetext, Grenzen, „nicht mehr Pflicht“, Aus Dokument füllen, Übersetzungen und die **Auswahlwerte** – neue kommen dazu; einer, den das Paket nicht mehr nennt, fällt nur weg, wenn keine Mappe ihn nutzt,
- die **Reihenfolge der Felder** in einem Register.

Hast du einen Teil geändert, bleibt er so. Die Vorschau sagt es („Feld „Saldo“ (Hilfetext) – von dir geändert, bleibt so“); mit **Trotzdem durch die Fassung im Paket ersetzen** nimmst du die Fassung des Pakets doch. Was du selbst angelegt hast, bleibt immer.

Bringt das Update ein Feld mit einer Kennung, die du am Mappentyp schon selbst vergeben hast (oder die einem anderen Paket gehört), übernimmt es daran nichts. Die Vorschau sagt es: „„IBAN“ hast du selbst angelegt – nicht übernommen.“ bzw. „„IBAN“ gehört zum Paket *Filialen* – nicht übernommen.“ Woher ein Feld kommt, steht im Mappentyp am Feld ([Woher ein Feld kommt](mappentypen.md#herkunft)).

**Felder, die das Paket nicht mehr mitbringt**, entfallen – ohne Rückfrage, und ohne dass etwas verloren geht:

- Ohne Werte geht das Feld einfach weg.
- Haben Mappen dort Werte, sagt die Vorschau es („„Zeitraum“ entfällt – die Werte aus 12 Mappen stehen danach in deren Notiz“). Nach dem Update steht der Wert in der Notiz jeder Mappe, mit der Kopfzeile „Aus dem Update von „Finanzen“ 3.1.0:“, und in ihrer Historie. Der Wert selbst bleibt an der Mappe (unter „Werte ohne Felddefinition“).
- Benennt das Paket das Feld nur um, ziehen die Werte ins neue Feld („„Zeitraum“ heißt jetzt „Abrechnungszeitraum““).
- Bei vielen Mappen läuft das **im Hintergrund**, in Schüben; die Oberfläche bleibt frei. Bis es fertig ist, steht am Mappentyp „Update von „Finanzen“ wird übernommen (412 von 735)“. Startet Ablago dazwischen neu, macht es dort weiter.
- Hast du das Feld geändert, bleibt es (mit **Trotzdem entfernen** auf Wunsch). Willst du es als eigenes Feld behalten, setze unter **Für Fortgeschrittene: behalten** den Haken; das Paket kümmert sich danach nicht mehr darum.
- **Rückweg:** Die Fassung des Mappentyps vor dem Update bleibt unter [Fassungen](fassungen.md) erhalten. **Wiederherstellen** holt das Feld zurück – mit seinen Werten; die Notizen bleiben zum Nachsehen.

**Register, die das Paket nicht mehr mitbringt**, bleiben – außer du entfernst sie. Die Vorschau nennt jedes („Das Register „Garantie“ bringt das Paket nicht mehr mit …“) mit dem Haken **Register „Garantie“ entfernen**; er ist aus. Setzt du ihn, geht das Register weg, und seine übrigen Felder rücken ans Ende des ersten Registers – kein Feld verschwindet mit dem Register. Lässt du den Haken aus, bleibt das Register und gehört danach dir: Das nächste Update fragt nicht wieder. Das gilt für Register mit Feldern; Dokumente und Historie bleiben immer.

**Register mit Verknüpfungen, die das Paket nicht mehr mitbringt**, entfernt das Update von selbst, solange du sie nicht geändert hast („Das Register „Kontoauszüge“ entfällt …“). Die Verknüpfungen selbst bleiben, du findest sie im Register **Verknüpfungen**. Hast du das Register geändert, etwa umbenannt, bleibt es, und du kannst es mit dem Haken entfernen. Ein unverändertes behältst du unter **Für Fortgeschrittene: behalten**.

**Ansichten des Pakets**: Unter **Ansichten** sagt die Vorschau je vorhandener Ansicht, was geschieht:

- „wird durch die neue Fassung im Paket ersetzt“ – du hast sie nicht geändert. Es bleibt dieselbe Ansicht (Links, Rechte an der Ansicht, Platz im Baum), nur Mappentypen, Bedingungen, Name und Beschreibung kommen aus dem Paket.
- „von dir geändert, bleibt so“ – du hast sie umbenannt, Bedingungen oder Mappentypen geändert. Willst du trotzdem die Fassung des Pakets, setze **Trotzdem durch die Fassung im Paket ersetzen**.
- „weicht von der Fassung im Paket ab und bleibt so“ – die Ansicht kam mit einer älteren Ablago-Version, Ablago weiß nicht, ob du sie geändert hast. Auch hier kannst du sie ersetzen lassen. Nach einem [Umbau](#umbau) ist das oft sinnvoll: Die alte Ansicht „Versicherungen“ zeigt danach alle Verträge, die neue Fassung nur Versicherungen. Den [Archivmodus](archiv.md#archivmodus-aus-einem-paket) eines vorhandenen Mappentyps ändert ein Update nie – weder kürzer noch länger, weder an noch aus.

**Neue Id (Umzug):** Benennt ein Paket seine Id um – etwa die Zusatzsprachen der Texterkennung von `texterkennung_fra` auf `texterkennung.fra` –, erscheint das als gewöhnliches Update des installierten Pakets. Die Vorschau sagt „Das Paket heißt jetzt …“. Danach steht es unter der neuen Id da, mit allen Mappentypen, Mappen, Einstellungen und Daten; ein zweites Paket entsteht nicht. Das geht nur aus derselben Quelle und vom selben Herausgeber. Eine Id mit Punkt heißt übrigens immer: Das Paket **ergänzt** das Paket vor dem Punkt.


### Alle Pakete aktualisieren { #alle-pakete-aktualisieren }

Gibt es für mehrere Pakete Neues, steht im Reiter **Neue Versionen** der Knopf **Alle aktualisieren (3)**. Er öffnet **ein großes Fenster** über der Seite. Zuerst lädt Ablago die Vorschau der Pakete und zeigt, wie weit es ist („Vorschau 3 von 8 …“, je Paket zum Aufklappen). Danach steht dort eine gemeinsame Vorschau in Schritten:

- **Ohne Rückfrage** – die Pakete, die nichts von dir brauchen, in einem Schritt zusammengefasst. „Alle anzeigen“ listet sie; ein Klick auf ein Paket zeigt, was sich ändert, wie in der einzelnen Vorschau.
- **Braucht deine Zustimmung** – je Paket eine Karte mit Nummer, mit dem, was du entscheiden oder bestätigen musst: dieselben Bestätigungen wie beim einzelnen Update, also neue [Rechte](#rechte-eines-pakets), ein [Umbau](#umbau) mit seinen Rückfragen, ein erstmals gesetzter [Herausgeber](#herausgeber), die Herkunft bei Paketen außerhalb des offiziellen Katalogs und Namen, die es schon gibt. Gefragt wird nur, was über das hinausgeht, was die installierte Version schon durfte; ein Update mit denselben Rechten läuft ohne Rückfrage.
- Updates, die gerade nicht gehen (z. B. eine zu alte Ablago-Version), stehen mit Grund darunter und laufen nicht mit.

Unten im Fenster stehen die Knöpfe nebeneinander, darüber ein Satz, warum. Fehlt noch eine Zustimmung, musst du nicht warten: **13 aktualisieren, Trennblatt später** aktualisiert alle anderen, das offene Paket bleibt auf seiner Version (und mit ihm, was davon abhängt). **Alle 14 aktualisieren** geht, sobald alles bestätigt ist. Die Reihenfolge legt Ablago fest: erst die Pakete, von denen andere abhängen, Ergänzungen (z. B. Zusatzsprachen der Texterkennung) nach ihrem Hauptpaket; braucht ein Paket eine neuere Version eines anderen aus derselben Runde, ist das kein Hindernis.

Baut ein Update Mappentypen um, fragt Ablago **vor dem Start** einmal nach deinem Passwort oder Passkey und sichert zuerst („Vorher sichern“). Das kann je nach Menge dauern; das Fenster zeigt, wie viel schon gesichert ist, und die Pakete stehen solange auf *wartet auf die Sicherung*.

Danach zeigt das Fenster den **Fortschritt je Paket** und rollt mit, damit das laufende Paket im Blick bleibt (rollst du selbst, bleibt die Liste, wo du bist).

- **Im Hintergrund weiter** oder ✕ schließt das Fenster, das Update läuft weiter. Eine Zeile ganz oben zeigt den Stand; **Ansehen** führt zurück. Lass den Tab offen: Schließt oder lädst du ihn neu, macht Ablago nur das laufende Paket fertig, die übrigen bleiben auf ihrer Version.
- **Abbrechen** hört nach dem laufenden Paket auf. Läuft noch die Sicherung, wird nichts aktualisiert.
- **Jetzt bestätigen** erscheint, wenn deine Anmeldung nach einer langen Sicherung abgelaufen ist. Alles, was sie nicht braucht, läuft vorher durch.
- **Kommt danach** steht bei einem Paket, dessen Umbau erst die neue Version eines anderen braucht. Am Ende führt **Weiter mit …** zu seiner Vorschau.

Es läuft immer nur ein Durchgang; solange sind die Knöpfe zum Aktualisieren anderer Pakete gesperrt. Ein einzelnes Update auf der Seite des Pakets verhält sich genauso.

Scheitert eines, laufen die übrigen weiter; nur Pakete, die davon abhängen, werden ausgelassen. Am Ende steht oben die Zusammenfassung: wie viele aktualisiert, gescheitert oder ausgelassen sind, jeweils mit Grund. Einzelne Pakete aktualisierst du weiterhin auf ihrer Seite.

## Umbau: Mappentypen ziehen in ein anderes Paket { #umbau }

Manche Updates **bauen um**: Mappentypen ziehen in ein anderes Paket, mit allen Mappen und Werten. Beispiel: Haushalt 2.0 gibt *Vertrag* und *Versicherung* an das Paket *Verträge* ab – deine Verträge und Versicherungen landen danach im einen Mappentyp *Vertrag*, eine Versicherung mit der Vertragsart „Versicherung“. Solche Updates sind **Major-Versionen** (die erste Zahl steigt) und stehen im CHANGELOG.

Die Vorschau zeigt unter **Umbau** je Schritt:

- ob ein Mappentyp **übernommen** wird („Vertrag wird zu Vertrag“ – gleicher Mappentyp mit denselben Mappen, Rechten, Ansichten und Direktlinks, nur jetzt aus dem neuen Paket) oder in einem anderen **aufgeht** („Versicherung geht in Vertrag auf“) und wie viele Mappen umziehen,
- welche Werte in welche Felder kommen und wie viele davon nicht genau passen – etwa eine Kündigungsfrist „3 Monate zum Ende der Laufzeit“, aus der der Zeitraum „3 Monate“ wird,
- was **in die Notiz** kommt: Werte ohne passendes Feld stehen danach in einer Notiz an der Mappe. **Es geht nichts verloren.**
- **Rückfragen** zu Feldern, die **du** am alten Mappentyp angelegt oder geändert hast: als eigenes Feld behalten, in die Notiz oder in ein Feld des neuen Typs. Vorausgewählt ist ein Vorschlag; ein Update überfährt deine Änderungen nie still.
- was sich an **Rechten** ändert: Die Rechte-Regeln des alten Mappentyps gelten für die umgezogenen Mappen weiter (sie stehen danach vorn in den Regeln des neuen Typs, „Versicherung: …“, für Mappen mit „Übernommen aus = haushalt:versicherung“). Durfte der alte Mappentyp nicht an [Dienste im Netz](#ki-dienste) gehen, darf es der neue danach auch nicht. **Ein Umbau macht Mappen nie für mehr Personen oder Dienste lesbar.**
- **Auswahl → Verweis**: Wird aus einer Auswahl ein Verweis – etwa die „Art“ eines Haushalt-Vertrags („Strom“) zur Vertragsart –, sucht Ablago die Mappe mit diesem Titel (die Vertragsart „Strom“). Werte, zu denen es keine oder mehrere solche Mappen gibt, nennt die Vorschau: Das Feld bleibt dort leer, der Wert steht in der Notiz. **Ablago legt dafür nie Mappen an** – lege die fehlende Vertragsart danach selbst an und wähle sie an der Mappe.
- **Ansichten** über den alten Mappentyp: Geht er in einem anderen auf, zeigt eine Ansicht wie „Versicherungen“ danach **alle** Mappen des neuen Typs, also alle Verträge – die Vorschau sagt, wie viele dazukommen. Fragt eine Ansicht ein Feld ab, das es danach nicht mehr gibt, nennt die Vorschau es auch; die Bedingung trifft dann nicht mehr zu. Gehört die Ansicht zu einem Paket, bringt dessen nächstes Update meist eine passende Fassung (siehe [Ansichten des Pakets](#aktualisieren)); sonst passe sie selbst an.

Bestätigen darf nur, wer **Gesamte Verwaltung** hat, mit einer erneuten Anmeldung. **Vorher sichern** ist vorausgewählt: Ablago startet eine [Sicherung](sicherung.md) und baut erst danach um. Der Umbau läuft **ganz oder gar nicht** – bricht er ab, ist nichts verändert, und die Meldung sagt das. Danach:

- Jede Mappe hat in der **Historie** den Eintrag „Umgebaut durch Paket Verträge 1.0.0“ mit vorher und nachher; das Systemprotokoll nennt jeden Schritt.
- Verweisfelder, Ansichten, Rechte-Regeln und Automatisierungen zeigen auf den neuen Mappentyp, Direktlinks auf Mappen funktionieren weiter (die Mappen behalten ihre Id).
- [Archivmodus](archiv.md) und Fristen bleiben. Würde der Archivmodus durch den Umbau lockerer, lehnt die Vorschau ihn ab – schalte ihn dann vorher am neuen Mappentyp mindestens genauso streng ein.
- Liegen Mappen des alten Typs im Papierkorb, bleibt er als eigener Mappentyp stehen.
- Felder, die das neue Paket berechnet („berechnet von …“), berechnet danach das neue Paket – auch wenn der übernommene Mappentyp sie vorher von seinem alten Paket hatte. Ein Dokumentregister, dessen Dokumente in ein anderes Register umgezogen sind, verschwindet, wenn es danach leer ist und das neue Paket es nicht mitbringt.

Mehrere Pakete mit Umbau aktualisierst du **einzeln**, jedes mit seiner eigenen Vorschau – im gemeinsamen Ablauf lehnt Ablago sie ab.

## Text in Verweise umwandeln { #text-in-verweise-umwandeln }

Manche Pakete haben noch ein **Textfeld**, wo eigentlich ein **Verweis** hingehört – zum Beispiel „Halter: Lena Muster“ am Fahrzeug statt eines Verweises auf die **Person** Lena Muster. Eine neuere Version des Pakets bringt dafür ein Verweisfeld mit und sagt, aus welchem Textfeld es sich füllen lässt. **Updates ändern nichts heimlich:**

- Das Update legt das Verweisfeld **zusätzlich** an. Das alte Textfeld bleibt mit allen Werten, nichts wird umgeschrieben. Die Vorschau des Updates sagt schon, wie viele Angaben sich danach umwandeln lassen.
- Danach steht im Paket unter **Text in Verweise umwandeln**, was offen ist, etwa „Fahrzeug – Halter: 3 Angaben in „Halter“ (Text) können Verweise auf Person werden“.

**Vorschau …** zeigt je Name einen Vorschlag, den du in jeder Zeile ändern kannst:

- **vorhandene Person:** gleicher Name, ohne Groß- und Kleinschreibung und Leerzeichen („lena muster“ = „Lena Muster“, auch „Muster Lena“). Passen mehrere, steht das dabei – wähle dann die richtige.
- **Neu anlegen:** legt eine Person mit Vor- und Nachname an. Vorgeschlagen, wenn der Text wie ein Name aussieht.
- **Überspringen:** Der Text bleibt, z. B. bei „Familie“ oder „Auto MU-ST 123“.

Darf ein Feld mehrere Verweise haben (Inhaber eines Kontos, Versicherte), teilt Ablago den Text an „und“, Komma, Schrägstrich oder „&“: „Lena und Tom Muster“ wird zu „Lena Muster“ und „Tom Muster“. Umgewandelt wird eine Mappe nur, wenn **jeder** ihrer Namen eine Person bekommt.

**Ausgelassen** werden Mappen, die du nicht bearbeiten darfst, Mappen im [Archivmodus](archiv.md) innerhalb der Aufbewahrungsfrist und Mappen, deren Verweis schon gesetzt ist. Die Vorschau nennt jede mit Grund.

**Umwandeln** setzt den Verweis und leert das Textfeld. Jede Änderung steht in der **Historie** der Mappe („Paket-Update: Text in Verweis umgewandelt“). Außerdem:

- Das alte Textfeld ist keine Pflicht mehr. Ist es leer, zeigt die Ablage es in der Mappe nicht mehr.
- Titel-Vorlage und Trefferlisten zeigen den Verweis statt des Texts, das Verweisfeld rückt an die Stelle des Textfelds. Mappen, die du übersprungen hast, zeigen dort weiter ihren Text.

**Rückgängig …** unter „Bisherige Umwandlungen“ nimmt einen ganzen Vorgang zurück: Text zurück, Verweis leer, neu angelegte Personen in den Papierkorb, sofern nichts anderes mehr auf sie verweist, Mappentyp wie vorher. Was seit der Umwandlung jemand geändert hat, bleibt und wird genannt. Die Vorgänge sind Teil der [Sicherung](sicherung.md).

Für Paket-Autoren steht das Format (`aus_text`) in den [Regeln der Registry](https://github.com/motom001/dms-registry/blob/main/REGELN.md#text-in-verweis-umwandeln).

## Entfernen

**Entfernen** löscht die Mappentypen, Ansichten und Wortlisten des Pakets und seinen Eintrag – und **unveränderte Beispiel-Mappen** samt ihren Dokumenten (siehe [Beispiele](#beispiele)) sowie unbenutzte [Vorgaben](#vorgaben). Das geht nur,

- solange es **sonst keine Mappen** dieser Mappentypen gibt (auch nicht im Papierkorb) und
- **kein anderes Paket** davon abhängt.

Sonst nennt Ablago die Gründe – auch jedes Beispiel, das du geändert hast; das löschst du vorher selbst, wenn du es nicht mehr brauchst. Geänderte Beispiele in Mappentypen anderer Pakete (etwa eine „Organisation“ aus *Basis*) bleiben stehen; Ablago nennt sie nach dem Entfernen.

**Ganz oder gar nicht:** Ablago entfernt ein Paket in einem Zug. Bricht das Entfernen ab, meldet Ablago „… wurde nicht entfernt, es ist nichts verändert.“ mit dem Grund – Mappentypen, Ansichten, Beispiele und das Paket stehen dann wie vorher da, und du kannst es nach dem Beheben noch einmal versuchen. Mappentypen, die **Teil einer anderen Mappe** sind (etwa *Rechnungsposition* und *Steuerzeile* zur *Rechnung*), und [Tabellen](mappentypen.md#tabelle) darauf löst Ablago dabei selbst auf. Hing ein Paket noch von einem früheren Versuch halb entfernt fest, gelingt das Entfernen jetzt.

Entfernst du ein Paket, dessen Mappentypen ein anderes Paket nur **optional** als Ziel kennt (etwa *Fahrzeuge* für „Betrifft“ an der *Rechnung*), bleiben Bedingungen wie „Anzeigen, wenn Betrifft auf ein Fahrzeug zeigt“ stehen und warten auf das Paket: Sie treffen nie zu, der Mappentyp lässt sich weiter speichern, und installierst du das Paket wieder, wirken sie wie vorher.

Ein **Sprachpaket** hat keine Mappentypen. Hat jemand seine Sprache gewählt oder ist sie die Sprache der Installation, fragt Ablago nach, bevor es entfernt – siehe [Sprachen → Sprachpakete](sprachen.md#sprachpakete).

Liefert das Paket Volltext oder wandelt es Dateien um (z. B. **Office und E-Mail**, **Bildformate**), warten danach keine Dokumente mehr darauf: Ohne Text steht am Dokument wieder, dass es für diesen Dateityp kein Paket gibt; hatte es schon Text, bleibt der Text stehen.

## Anhalten und Fortsetzen { #anhalten }

Ein Paket mit Code lässt sich **anhalten**, statt es zu entfernen – von Hand mit **Anhalten** unter **Paket verwalten** auf seiner Seite oder von selbst, wenn du [Was Ablago darf](was-ablago-darf.md) senkst und das Paket nicht mehr dazu passt. Angehalten heißt:

- Sein Code läuft nicht: keine Ereignisse, keine Aufträge, keine Leistungen; seine Aktionen stehen nicht im Menü „Mappe“, seine Automatisierungen ruhen. Auch wenn es durch einen Fehler doch liefe, käme es nicht ins Netz.
- **Mappentypen, Mappen, Ansichten und Vorlagen bleiben** und sind normal nutzbar – sie gehören euch, nicht dem Paket. Einstellungen und Geheimnisse bleiben gespeichert.
- In der Paketliste steht **angehalten**, auf der Seite des Pakets der Grund in Worten, etwa „„Übersetzung“ nutzt Dienste im Netz – das hast du nicht erlaubt.“, mit **Erlauben …** und **Fortsetzen**; die [Übersicht](uebersicht.md) zeigt einen Hinweis.
- **Fortsetzen** geht ohne Neueinrichtung, aber nur, wenn „Was Ablago darf“ das Paket wieder erlaubt. Erhöhen allein setzt nichts von selbst fort.

## Beschädigtes Paket { #beschaedigt }

Fehlt einem installierten Paket ein eigener Mappentyp – etwa nach einem früher abgebrochenen Entfernen –, zeigt die [Übersicht](uebersicht.md) „… ist nicht vollständig“, und auf der Seite des Pakets stehen **Lösungen**, je mit einem Satz:

- **Reparieren** legt die fehlenden Teile derselben Version neu an; vorhandene Mappen, Mappentypen und Einstellungen bleiben. Das läuft ganz oder gar nicht: Scheitert es, ist nichts verändert. Für ein hochgeladenes Paket lädst du dieselbe Version noch einmal hoch.
- **Neu installieren** entfernt das Paket und führt in den gewohnten Ablauf **Installieren** derselben Version – nur, solange es in seinen Mappentypen keine eigenen Mappen gibt.
- **Ganz entfernen** ist das gewohnte [Entfernen](#entfernen).

**Gelöschte Ansicht:** Hast du eine Ansicht des Pakets gelöscht, ist das kein Schaden. Auf der Seite des Pakets steht ruhig, welche es ist, mit **Wiederherstellen** und **So lassen**. Nach „So lassen“ bleibt sie weg, auch nach Updates. Brauchst du eine Ansicht nur gerade nicht, schalte sie besser unter **Ansichten** mit **Aktiv** ab; beim Löschen bietet Ablago das an.

Auch **Installieren und Aktualisieren** laufen ganz oder gar nicht: Scheitert es mittendrin, ist die Ablage wie vorher, und ein zweiter Versuch gelingt ohne Namenskonflikt.

## Einstellungen

Manche Pakete brauchen Einstellungen – etwa Regeln, nach denen sie Post zuordnen, oder ein Zugangsschlüssel für einen Dienst. Das Paket **beschreibt** sie nur; Ablago baut daraus ein Formular, prüft die Werte und speichert sie. Du findest es unter **Werkbank → Pakete → *Paket* → Reiter „Einstellungen“** – den Reiter gibt es nur bei Paketen, die etwas einzustellen haben.

**Übersicht liest, Einstellungen ändern:** Bei jedem Paket ist die Seite gleich aufgebaut. Der Reiter **Übersicht** zeigt nur, was das Paket ist und wie es ihm geht – Version, Herkunft, Lizenz, Zustand, Zahlen und was es bekommt. **Alles, was du ändern kannst**, steht im Reiter **Einstellungen**, mit **einem** Knopf zum Speichern; verlässt du den Reiter mit ungespeicherten Änderungen, fragt Ablago nach. Fehlt eine nötige Einstellung (ein Pflichtfeld, bei einem KI-Paket noch kein zugelassener Mappentyp), trägt der Reiter ein Warnzeichen.

Was Ablago selbst verwaltet, steht dort in eigenen Abschnitten **nach den Feldern des Pakets** – je nachdem, was das Paket kann:

| Abschnitt | Bei Paketen, die … | gilt für |
|---|---|---|
| **Was an Dienste im Netz gehen darf** – was das Paket bekommt, was in Ablago bleibt, mit **Zur Feinabstimmung** (geändert wird nur dort, [Was Ablago darf](was-ablago-darf.md#feinabstimmung)) | Pakete mit Netz sind, die Inhalte bekommen (siehe [Dienste im Netz](#ki-dienste)) | **alle** Pakete mit Netz |
| **Frag deine Ablage: Höchstmenge je Frage** | Fragen beantworten (siehe [Frag deine Ablage](#frag-deine-ablage)) | das antwortende Paket |
| **Aus Dokument ausfüllen** – als Standard nutzen | Felder vorschlagen (siehe [Aus Dokument ausfüllen](#erkennung-durch-ein-paket)) | alle Mappentypen |
| **Aktionen im Menü „Mappe“** – je Aktion an oder aus | Aktionen mitbringen (siehe [Aktionen](#aktionen-im-menue-mappe)) | dieses Paket |

Ein Paket kann diese Abschnitte auch selbst benennen und an seiner Stelle zeigen; Werte und Prüfung bleiben bei Ablago.

Kennzahlen und Zustände, die das Paket meldet (etwa „Dokumente mit Vektor: 1.234 von 1.300“), und seinen **Status** (letzter Lauf, Meldungen) zeigt die Übersicht unter **Meldet das Paket** – nur lesen.

![Übersicht eines KI-Pakets: eine Zeile „Bekommt Inhalte aus 2 Mappentypen“ mit „Ändern“ und was das Paket meldet](bilder/werkbank-paket-uebersicht.png)

![Reiter „Einstellungen“ desselben Pakets: Feld des Pakets, darunter „Was an Dienste im Netz gehen darf“ und ein Knopf zum Speichern](bilder/werkbank-paket-einstellungen.png)

- **Abschnitte** mit Feldern und **Listen** gleich aufgebauter Einträge (z. B. eine Regel je Eintrag) mit **+ Eintrag**, Löschen und – wenn das Paket es erlaubt – Sortieren mit ↑/↓.
- **Felder** wie bei den Mappentypen: Text, mehrzeiliger Text, Zahl, Ja/Nein, Datum, Auswahl, Mehrfachauswahl und **Verweise** auf einen Mappentyp, ein Feld eines Mappentyps, einen Benutzer, eine Rolle oder eine Ansicht. Verweise wählst du aus Listen; gespeichert wird die feste Id, nicht der Name – Umbenennen schadet also nicht.
- **Dienst-Adresse** (z. B. eines Dienstes im Netz): Die einzige Adresse, zu der das Paket außer den festen Adressen aus seinem Manifest ins Netz darf – siehe [Dienst-Adresse](#dienst-adresse). Sie ist nie voreingestellt; im leeren Feld steht höchstens ein Beispiel. Beim Speichern einer neuen oder geänderten Adresse fragt Ablago nach und zeigt, wohin Daten gehen.
- **Geheimnisse** (z. B. Zugangsdaten) verschlüsselt Ablago mit seinem Schlüssel (siehe [Verschlüsselung](verschluesselung.md)). Nach dem Speichern zeigt es sie nie wieder an, nur **gesetzt** mit **Ändern** und **Löschen**.
- Beim **Speichern** prüft Ablago Mappentyp, Pflichtfelder, Auswahlwerte und ob Verweise existieren, dazu die **Prüfregeln**, die das Paket nennt: kleinste und größte Zahl, Länge eines Texts und eine erwartete Form (z. B. „wie AB-12“) mit eigener Meldung. Manche Pakete prüfen zusätzlich selbst (etwa, ob es ein Konto beim Dienst gibt) – ohne dabei etwas ändern zu können. Fehler stehen am Feld; gespeichert wird erst, wenn alles passt.
- **Aktionen** des Pakets erscheinen als Knöpfe (z. B. „Regeln jetzt anwenden“), die Antwort des Pakets steht darüber. Eine Zeitgrenze verhindert, dass ein Knopf hängt.
- Im eigenen Register stehen die **[Fassungen](fassungen.md)**: wer wann welche Einstellung geändert hat – auch das Paket selbst beim Installieren oder Aktualisieren. Geheimnisse erscheinen nur als „geändert“, nie mit Wert.

**Lebenszyklus:**

- **Installieren** setzt die Vorgaben. Pflichtfelder ohne Vorgabe fragt der [Ablauf](#mehrere-pakete-in-einem-schritt-installieren) gleich mit ab; wählst du **Später ausfüllen**, steht das Paket auf **Einstellungen nötig**, die Übersicht der Werkbank nennt es als Aufgabe, und es läuft erst danach.
- **Aktualisieren:** Neue Felder bekommen ihre Vorgabe, vorhandene Werte bleiben. Felder, die die neue Version nicht mehr kennt, werden entfernt – die Vorschau vor dem Update nennt sie.
- **Entfernen** fragt, ob die Einstellungen für eine spätere Neuinstallation **bleiben** sollen (Standard: nein).

Die Einstellungen sind **Teil der Sicherung**; Geheimnisse bleiben dabei verschlüsselt und werden beim Schlüsselwechsel mit umgeschlüsselt. Über die API v1 sind sie nicht lesbar; das Paket selbst bekommt sie über den Paket-Läufer. Das Protokoll vermerkt „Einstellungen von Paket … geändert (Felder …)“ – nie die Werte von Geheimnissen. Einstellungen sieht und ändert nur, wer den Bereich *Pakete* verwaltet.

### Beispiel: Leerseiten { #leerseiten }

Das Paket **Leerseiten** prüft jede Seite neuer Post und markiert leere Seiten, z. B. die Rückseiten eines beidseitigen Scans – auch ohne Trennblätter. Fast nur Weiß, Rauschen und die Löcher eines Lochers zählen nicht als Inhalt; eine Bleistiftnotiz, ein Stempel oder Schrift, die von der Vorderseite durchscheint, schon, je nach Empfindlichkeit. Im Reiter **Einstellungen**:

- **Empfindlichkeit:** **vorsichtig** (Vorgabe) markiert nur Seiten, die wirklich leer sind – eine Bleistiftnotiz oder ein kleiner Stempel lassen die Seite stehen. **normal** übersieht Rauschen und durchscheinende Schrift. **streng** markiert auch Seiten mit sehr wenig Inhalt (einzelne Striche, kleine Flecken). Im Zweifel bleibt eine Seite – lieber einmal **Auch weglassen** wählen, als etwas zu verlieren.
- **Nur Post aus diesen Kanälen:** Vorgabe **Scan**, **Eingangsordner** und **Hochgeladen**; leer = alle Kanäle.
- **Höchstens so viele Seiten:** Längere Dokumente prüft das Paket nicht (Zeitgrenze des Paket-Läufers).

Das Paket läuft abgeschottet im Paket-Läufer, **ohne Netz**, mit den Rechten [Leere Seiten in neuer Post markieren](#recht-leerseiten), Post lesen und Dokumente lesen. Was es getan hat, steht unter **Paket-Läufer** bei den letzten Aufrufen („3 von 8 Seiten leer“). Das Paket **Trennblatt** erkennt die leere Rückseite eines Trennblatts seit seiner Version 1.1.0 mit derselben Erkennung (Stufe „vorsichtig“) und entfernt sie wie bisher gleich beim Teilen; das ist keine Doppelung, denn *Leerseiten* sieht danach nur noch die Seiten der Briefe.

## Aktionen im Menü „Mappe“ { #aktionen-im-menue-mappe }

Pakete können Aktionen ins Menü **Mappe ▾** passender Mappen bringen, z. B. **Vorlage hinzufügen** am Vertrag oder **Als bezahlt markieren** an der Rechnung. Jede Aktion nennt im Manifest, an welchen Mappentypen sie steht und **welche Rechte sie am Ende braucht**: lesen, Dokument hinzufügen, ändern, Mappen anlegen, herausgeben (wie Herunterladen, Recht E).

- **Vor der Installation:** Die Vorschau nennt unter „Aktionen im Menü „Mappe““ jede Aktion mit Mappentypen und Rechten. Kommt mit einem Update eine Aktion dazu oder braucht sie andere Rechte, steht **neu** daran, und die Rechte des Codes sind neu zu bestätigen.
- **Wer sie sieht:** Nur Personen, die an der Mappe genau diese Rechte haben – und nur, wenn das Paket sie auch hat (seine bestätigten Rechte, die Regeln für die Rolle „Paket“, „Pakete“ am Mappentyp). Ein Paket mit Netz bietet an Mappentypen, die nicht an Dienste im Netz gehen dürfen, keine Aktion an.
- **Im Auftrag der Person:** Das Paket handelt nur in der Schnittmenge aus angekündigten Rechten, Rechten der Person und Rechten des Pakets; Ablago prüft sie bei jedem Schritt neu. Während einer Aktion sieht das Paket nur diese Mappe (und ihre Dokumente, wenn es Dokumente lesen darf) – nicht über sein Dienstkonto. Dialoge sind nur Daten (Text, Auswahl, Haken, Textfeld, Datum), nie mit Passwort-Eingabe; der Paketname steht immer im Kopf.
- **Ausschalten:** **Werkbank → Pakete → *Paket* → Reiter „Einstellungen“** zeigt unter „Aktionen im Menü „Mappe““ jede Aktion mit ihren Rechten; ohne Haken (und nach **Speichern**) steht sie bei niemandem im Menü. Die **eingebauten** Aktionen (Aufgabe vergeben, Erinnern, Per E-Mail versenden, Als PDF exportieren, Link kopieren) blendest du an einer Stelle aus: **Werkbank → Pakete**, Abschnitt **Menü „Mappe“**. Ausblenden ist Ordnung, kein Recht – die Wege über die API bleiben.
- **Nachvollziehbar:** Jede Ausführung steht in der Historie der Mappe (Person und Paket, Gruppe „Aktionen von Paketen“) und im Verlauf des Paket-Läufers („Aktion „…“ für …, Schritt 1“); das Protokoll nennt Paket, Aktion und Mappe, nie Inhalte.

Höchstens eine Aktion je Person und Paket läuft gleichzeitig; ein Schritt wartet höchstens 30 Sekunden auf das Paket. Die Schalter sind Teil der Sicherung (Einstellung `mappenaktionen`).

### Angebote beim Ausfüllen { #angebote-beim-ausfuellen }

Ein Paket kann beim **Aus Dokument ausfüllen** etwas anbieten, wenn ein bestimmter Code auf dem Dokument steht – etwa *Fahrzeuge – KBA*: „QR-Code zum Digitalen Untersuchungsbericht erkannt. Daten beim KBA abrufen und eintragen?“. Dafür muss ein Paket installiert sein, das [Codes liest](#recht-codes). Das Angebot steht als Knopf im Hinweis über dem Formular, mit dem Namen des Pakets; nur, wer die Mappe bearbeiten bzw. anlegen und das Dokument lesen darf, sieht es. **Erst der Klick** gibt dem Paket den Code (und, wenn es Dokumente lesen darf, das Dokument) – nie im Hintergrund, in keiner Automatisierung. Ein Paket mit Netz bekommt Codes nur aus Mappentypen, die für [Dienste im Netz](mappentypen.md#ki-dienste) zugelassen sind. Die Werte erscheinen als Vorschläge; gespeichert wird erst beim Übernehmen. Jeder Abruf steht im Verlauf des Pakets (mit der Person); ein angehaltenes Paket bietet nichts an.

## Pakete mit Code

Manche Pakete bringen **Code** mit – etwa eine eigene Texterkennung oder Regeln, die neue Post zuordnen. Der Code reagiert auf Ereignisse (neue Post, hochgeladenes Dokument, fertige Texterkennung, fertiger Volltext, geänderte Einstellungen) und auf die **Aktionen** im Reiter „Einstellungen“. Ablago führt ihn im **Paket-Läufer** aus:

- **Abgeschottet:** Der Code ist WebAssembly und läuft in einem eigenen Prozess von Ablago, ohne Zugriff auf Dateien, Schlüssel oder Datenbank. Netzwerk und Internet erreicht er nur unter den Adressen, die das Paket angibt, und unter der [Dienst-Adresse](#dienst-adresse), die du in seinen Einstellungen einträgst – meist gar nicht.
- **Nur bestätigte Rechte:** Vor der Installation zeigt Ablago, was der Code darf – welche Mappentypen er lesen bzw. anlegen und ändern darf, ob er Dokumente lesen oder schreiben darf, ob er aufs Netzwerk oder Internet zugreifen darf und auf welche Ereignisse er reagiert (siehe [Rechte eines Pakets](#rechte-eines-pakets) und [Ereignisse](#ereignisse)). Erst wenn du das bestätigst, installiert Ablago. Kommen mehrere Pakete mit Code zusammen (etwa eine Zusatzsprache samt Texterkennung), stehen alle Rechte aller Pakete auf einer Seite und du bestätigst sie **einmal** (siehe [Mehrere Pakete in einem Schritt](#mehrere-pakete-in-einem-schritt-installieren)). Will ein **Update** mehr Rechte oder andere Adressen, fragt Ablago erneut.
- **Dienstkonto:** Für jedes Paket mit Code legt Ablago ein Dienstkonto „Paket *Name*“ an. Mit ihm arbeitet der Code über die API; die Historie zeigt deshalb, was ein Paket geändert hat. Dienstkonten erscheinen nicht unter **Benutzer**, melden sich nie an und können **nie löschen** – auch nicht mit Rechten auf alle Mappentypen. Benutzer und Passwörter sehen sie nicht.
- **Grenzen:** Jeder Aufruf hat höchstens 256 MB Speicher und 2 Minuten Zeit; es laufen höchstens zwei Aufrufe gleichzeitig. Was die Grenzen reißt, bricht ab, ohne Ablago zu stören.
- **Wiederholen:** Ereignisse merkt sich Ablago. Scheitert ein Aufruf, versucht es der Läufer nach 1, 5, 30, 120 und 360 Minuten erneut und gibt dann auf. Während einer Wartung (z. B. beim Wiederherstellen) ruht der Läufer.

**Werkbank → Pakete → *Paket*** zeigt in der Übersicht im Abschnitt **Paket-Läufer** den Stand, das Dienstkonto, was das Paket abonniert, und eine Zeile **Zuletzt: vor 5 Min. · 2 Fehler in 7 Tagen** mit **Verlauf** – alles Weitere steht im Reiter [Verlauf](#verlauf). Meldungen stehen zusätzlich im [Protokoll](fehlersuche.md#protokoll) von Ablago. Der **Stand** ist einer von diesen:

| Stand | Bedeutung |
|---|---|
| **startet …** | Der Läufer startet oder lädt das Modul des Pakets – etwa direkt nach der Installation. Die Seite fragt von selbst nach. |
| **bereit – wartet auf das erste Ereignis** | Das Modul ist geladen; das Paket wurde aber noch nie aufgerufen. Es läuft, sobald ein Ereignis kommt, auf das es reagiert, oder du eine Aktion auslöst. |
| **bereit** | Das Modul ist geladen und wurde schon aufgerufen. |
| **abgestürzt um … – startet neu …** | Der Läufer-Prozess ist abgestürzt. Ablago startet ihn nach einer kurzen Pause selbst neu (bei wiederholten Abstürzen wartet es länger, höchstens eine Minute). Ereignisse gehen dabei nicht verloren. |
| **neu gestartet nach Absturz um …** | Der Läufer läuft wieder; die Zeit nennt den letzten Absturz. Die Ursache steht im Protokoll von Ablago. |
| **pausiert (Wartungsmodus)** | Während einer Wartung ruht der Läufer. |
| *Fehlermeldung in Rot* | Das Modul ließ sich nicht laden – etwa, weil es Funktionen verlangt, die diese Version von Ablago nicht kennt (das Paket ist für eine neuere Version gebaut), oder weil seine Datei beschädigt ist. Die Meldung nennt den Grund. Abhilfe: Ablago aktualisieren oder eine passende Version des Pakets installieren. Nach einer [Wiederherstellung](wiederherstellen.md#ohne-internet) musst du Pakete **nicht** neu installieren – ihr Code steckt in der Sicherung. |

### Verlauf { #verlauf }

Bei Paketen mit Code gibt es neben **Übersicht** und **Einstellungen** den Reiter **Verlauf**. Ablago pflegt ihn selbst – das Paket kann nichts hineinschreiben außer seinen Protokollzeilen. So erkennst du ohne Fachwissen, ob ein Paket Probleme macht. Sehen kann ihn, wer das Verwaltungsrecht **Pakete** hat.

**Auslastung** (oben, wahlweise der letzten **7** oder **30 Tage**):

- eine **Ampel** mit einem Satz, was du tun kannst: **läuft unauffällig** · **stößt oft an seine Grenzen** (mindestens drei Abbrüche wegen Zeit oder Speicher, oder ein Aufruf brauchte 80 % einer Grenze) · **scheitert häufig** (mindestens drei Fehlschläge und mindestens jeder fünfte Aufruf)
- **Aufrufe** (mit Mittel je Tag), **Fehlschläge**, **Dauer** (Mittel und längster Aufruf), **höchster Speicher** je Aufruf im Verhältnis zur Grenze und wie oft die Grenze für **Zeit** oder **Speicher** erreicht wurde
- die **Grenzen des Läufers** (Speicher und Zeit je Aufruf, gleichzeitige Aufrufe) – nur zur Ansicht; sie gelten für alle Pakete gleich
- offene und aufgegebene Ereignisse

Die Rechenzeit (CPU) je Paket zeigt Ablago nicht: Alle Pakete laufen im selben Läufer-Prozess, eine verlässliche Messung je Paket gibt es dort nicht. Dauer und Speicher je Aufruf sagen genug darüber, wie stark ein Paket den Rechner belastet.

**Liste** darunter, neueste zuerst, mit Suchfeld und dem Haken **Nur Fehler zeigen**:

- jedes **zugestellte Ereignis** (Art, die Mappe bzw. Post als Link – nur, wenn du sie lesen darfst) und jeder andere **Aufruf** (Aktion, Frage, Erkennung, Prüfung der Einstellungen …) mit **Ergebnis** – *ok*, *Warnung*, *Fehler*, *Zeitgrenze* oder *Speichergrenze* – sowie Dauer und Speicher. **Aufgeklappt** zeigt der Eintrag die Mappe (als Link), den **Ergebnistext** des Laufs (z. B. „Rechnung: Status neu“, höchstens 300 Zeichen, wie unter *Zuletzt*) bzw. die Fehlermeldung und die [Netzaufrufe](#netzaufrufe) dieses Aufrufs. Lehnt Ablago einen Schreibversuch des Pakets ab (z. B. 409 „geändert“, 404, 400), steht der Lauf als *Warnung* da, mit Methode, Pfad, Status und Meldung – nicht als *ok*
- die **Protokollzeilen** des Pakets (höchstens 60 je Stunde; weitere nur im Protokoll von Ablago)
- **Installiert**, **Aktualisiert** und **Einstellungen geändert** – wer, wann und welche Einstellungen (nie Werte)

Im Verlauf stehen **nie Inhalte** aus Dokumenten. Von den Antworten des Pakets steht nur der kurze Ergebnistext eines Laufs dort; Antworten von KI-Funktionen und Mappen-Aktionen nur als Länge („120 Zeichen“). Einträge bleiben **30 Tage** (höchstens 5000 je Paket), damit die Auslastung einen Monat zeigen kann – länger als das [Protokoll](fehlersuche.md#protokoll) von Ablago, das nur einen Tag zurückreicht. Entfernst du das Paket, verschwindet sein Verlauf mit.

![Reiter „Verlauf“ eines Pakets: Auslastung mit Ampel, darunter die Liste mit „Nur Fehler zeigen“](bilder/werkbank-paket-verlauf.png)

#### Gehäufte Fehler { #fehler-gehaeuft }

Häufen sich Fehler, sagt Ablago es dir, ohne dass du den Verlauf öffnest: Scheitert ein Paket in 24 Stunden mindestens fünfmal und bei mehr als der Hälfte seiner Aufrufe, steht ein Hinweis in der [Übersicht der Werkbank](uebersicht.md) und auf der Seite des Pakets, mit **Zum Verlauf**. Er nennt das Paket und, was meistens passiert ist (bricht mit einem Fehler ab, braucht zu lange, braucht zu viel Speicher), nie Inhalte aus Dokumenten. Es gibt einen Hinweis je Paket, nicht je Fehler. Mit **Zur Kenntnis nehmen** blendest du ihn aus, bis sich die Fehler erneut häufen.

### Ausprobieren { #ausprobieren }

Bietet ein Paket es an, gibt es den Reiter **Ausprobieren** – bei allen Paketen gleich aufgebaut. Du lädst ein Dokument hoch und siehst, was das Paket damit tun würde, **ohne dass sich in der Ablage etwas ändert**: beim Trennblatt etwa „Seite 1: Barcode ABLAGO-TRENNEN · Seite 4: ABLAGO-ANLAGE · 2 leere Seiten“, bei PDF/A die erzeugte Archivfassung zum **Ansehen** oder **Herunterladen**.

- **Welche Dateien** das Paket annimmt (z. B. PDF und Bilder), steht unter dem Feld; die Datei darf höchstens 20 MB groß sein.
- **Mit deinen Einstellungen:** Hast du im Reiter **Einstellungen** etwas geändert und noch nicht gespeichert, probiert Ablago mit genau diesen Werten aus – „So würde es mit diesen Einstellungen aussehen“. Zwischen **Einstellungen** und **Ausprobieren** kannst du wechseln, ohne dass die Änderungen verloren gehen; gespeichert wird erst mit dem Knopf in den Einstellungen.
- **Probemodus:** Das Paket bekommt die Datei, darf aber **nichts schreiben** – keine Post teilen, keine Archivnummer, keine Felder, keine Dokumente, nicht einmal seinen eigenen Speicher. Mappen und Dokumente aus der Ablage sieht es dabei nicht; ins Netz darf es nur wie sonst auch.
- Das Ergebnis zeigt **Dauer** und **Speicher** des Probelaufs; die [Grenzen des Läufers](#verlauf) gelten wie immer.
- **Vorhandenes Dokument wählen:** Statt hochzuladen kannst du ein Dokument nehmen, das schon in der Ablage liegt – erst die Mappe suchen, dann das Dokument. Du siehst nur, was **du** lesen darfst; Ablago prüft deine Rechte, nicht die des Pakets. Das Paket bekommt nur dieses eine Dokument, so wie du es herunterladen würdest: Gilt für den Mappentyp ein Stempel als Pflicht, die gestempelte Fassung. Erzeugte Dateien (etwa eine Archivfassung) zeigt Ablago nur, wenn du Dokumente dieser Mappe auch mitnehmen darfst; dann steht das als Abruf in der Historie der Mappe. Im Verlauf des Pakets steht „Ausprobiert mit einem vorhandenen Dokument“ – ohne Titel und Inhalt.
- Die Datei kommt **nie in die Ablage** und wird nach dem Ansehen verworfen. Im [Verlauf](#verlauf) steht nur „Ausprobiert“, von wem und wann – ohne Dateiname und Inhalt.

![Reiter „Ausprobieren“: Datei gewählt, darunter „So würde es aussehen“ mit Hinweisen je Seite](bilder/werkbank-paket-ausprobieren.png)

Schlägt ein **Update** fehl, bleibt die alte Version mit ihrem alten Code installiert. Ein Paket darf höchstens **128 MB** groß sein – das gilt für das Archiv beim Herunterladen, Hochladen und in der Sammeldatei ebenso wie für alle Dateien unter `code/` zusammen. Ist ein Paket größer, nennt Ablago Größe und Grenze und lädt es gar nicht erst herunter.

**Entfernen** beendet den Code, löscht seine offenen Ereignisse und seinen Speicher und schaltet das Dienstkonto ab.

!!! note "Volltext aus einem Paket"
    Setzt ein Paket den Volltext eines Dokuments (z. B. das Paket **Texterkennung**), vermerkt die Historie „Volltext gesetzt“ mit dem Namen des Pakets, und Ablago überschreibt diesen Text nicht.

### Rechte eines Pakets { #rechte-eines-pakets }

Vor der Installation zeigt die Vorschau unter **„Das Paket enthält Code.“** eine Liste der Rechte. Hinter jedem Punkt führt ein **?** zur passenden Stelle hier. **Unter der Liste** steht links der Haken **„Ich erlaube dem Paket diese Rechte.“** – lies erst die Liste, dann setze den Haken. Ohne ihn bleibt **Installieren** gesperrt. Bei einem **Update** mit geänderten Rechten heißt der Haken **„Die Rechte haben sich geändert. Ich erlaube sie.“**; sind die Rechte gleich geblieben, steht dort nur „Die Rechte sind dieselben wie bisher.“

Was nicht in der Liste steht, darf der Code nicht. Benutzer und Passwörter sieht ein Paket nie, und löschen darf es nichts. **Passwörter und andere Geheimnisse** (Passwortfelder, Zugangsdaten von Postfächern und Diensten, Schlüssel, Tokens) bekommt ein Paket mit keinem Recht und keinem Haken – wo eines eingerichtet ist, sieht es nur „eingerichtet: ja/nein“. Eine Einstellung dafür gibt es nicht. Nur die eigenen Einstellungen des Pakets (etwa das Passwort seines Sicherungsziels) bekommt es zum Arbeiten.

#### Mappen lesen { #recht-mappen-lesen }

**„Mappen lesen: *Mappentypen*“** – Der Code darf Mappen dieser Mappentypen lesen, mit allen Feldern und Verweisen. **„alle Mappentypen“** heißt jede Mappe (außer Benutzern). Stammt ein Mappentyp aus einem anderen Paket, steht dessen Kennung in Klammern dahinter, z. B. „Organisation (basis)“; **Post**, **Ablageort** und **Rolle** bringt Ablago selbst mit.

#### Mappen anlegen und ändern { #recht-mappen-anlegen-und-andern }

**„Mappen anlegen und ändern: *Mappentypen*“** – Der Code darf Mappen dieser Mappentypen anlegen und ihre Felder ändern; lesen darf er sie damit auch. Löschen darf ein Paket nie. Jede Änderung steht in der Historie der Mappe mit dem Dienstkonto „Paket *Name*“.

#### Dokumente lesen oder Volltext schreiben { #recht-dokumente }

- **„Dokumente lesen“** – Der Code darf die Dokumente in den Mappen lesen, die er lesen darf: die Datei, den Volltext und die Seiten als Bild.
- **„Dokumente lesen und Volltext schreiben“** – zusätzlich darf er dort Dokumente hochladen und ersetzen und den Volltext setzen, etwa für eine eigene Texterkennung.

Braucht ein Paket nur den Volltext bestimmter Dateitypen (z. B. Word oder E-Mails), genügt **„Dokumente lesen“** zusammen mit dem Recht [Volltext liefern](#recht-volltext) – ohne Schreibrecht auf Dokumente.

Steht keins von beiden in der Liste, sieht der Code keine Dokumente.

#### Vektoren zu Dokumenten { #recht-vektoren }

**„Vektoren zu Dokumenten speichern und ähnliche Dokumente finden (dms:vektoren)“** – Der Code darf zu Dokumenten, die er lesen darf, einen **Vektor** ablegen: eine Liste von Zahlen, die den Inhalt des Volltexts beschreibt. Ablago vergleicht diese Vektoren und zeigt damit [ähnliche Dokumente](#aehnlichkeit) an der Mappe und in der Suche. Außerdem fragt die Suche das Paket nach dem Vektor des Suchbegriffs. Ablago selbst rechnet dabei nichts – es speichert und vergleicht nur, was das Paket liefert. Dokumente, Mappen und Volltext ändern darf der Code mit diesem Recht nicht; ähnliche Dokumente sieht jeder nur aus Mappen, die er lesen darf.

#### Zugriff auf Netzwerk und Internet { #recht-netzwerk-und-internet }

- **„kein Zugriff auf Netzwerk und Internet“** – Der Code erreicht weder Geräte in deinem Heimnetz noch das Internet. Das ist der Normalfall: Die Daten bleiben in Ablago.
- **„Zugriff auf Netzwerk/Internet nur zu: *Adressen*“** – Der Code darf nur diese Adressen erreichen (immer `https://`, auch Pfade darunter), z. B. einen Dienst im Internet oder ein Gerät in deinem Netzwerk. Alles andere sperrt der Paket-Läufer, auch Weiterleitungen. Wozu das Paket die Adressen braucht, erklärt sein README – was du dorthin schickst, verlässt dein Ablago.

Will ein Update andere Adressen, fragt Ablago erneut.

#### Pakete für andere Länder { #pakete-fuer-andere-laender }

Manche Pakete sind für ein bestimmtes Land gemacht, weil ihre Fristen, Ämter oder Vordrucke nur dort stimmen. Auf der Seite des Pakets steht dann **Gemacht für** mit den Ländern. Fehlt die Zeile, passt das Paket überall.

Ablago vergleicht das mit dem Land unter [Sprache und Region](region.md): Pakete für andere Länder stehen am Ende der Liste, tragen ein Etikett wie „Für: Österreich“ und werden nicht empfohlen. Installieren kannst du sie trotzdem; die Vorschau weist vorher darauf hin.

**Länderteile:** Manche Pakete, etwa „Ämter & Papiere“, enthalten nur, was überall gilt. Was ein Land eigen hat, bringt ein Länderteil wie „Ämter & Papiere Österreich“ mit: Auswahlwerte, Suchwörter, Hilfetexte und verbreitete Briefe. Der Teil für dein Land kommt beim Installieren und Aktualisieren von selbst mit. Bekommst du auch Post aus einem anderen Land, hake dessen Teil unter **Verfügbar** beim Paket an; beide arbeiten nebeneinander in denselben Mappentypen. Welche Hinweise gelten, sagt dann das [Land an der Mappe](https://help.ablago.app/benutzer/aktuell/anderes-land/#zwei-laender). Entfernst du einen Länderteil, bleiben deine Mappen und alle Werte, die du dort benutzt.

#### Dienste im Internet: Anbieter und Kosten { #dienste-im-internet }

Nutzt ein Paket einen festen Dienst im Internet, zeigen die Vorschau und die Seite des Pakets, wer dahintersteht:

- **Anbieter** und das Land, in dem er sitzt, z. B. „Kraftfahrt-Bundesamt (Deutschland)“
- **Kosten:** kostenlos, bis zu einer Grenze kostenlos, einmalig, laufend (Abo) oder je Nutzung – mit einem Satz, was es kostet
- **Server:** das Land, in dem die Server stehen. „Vom Anbieter nicht genannt“ heißt, dass der Anbieter dazu nichts sagt
- **Gesendet wird:** welche Angaben an den Dienst gehen
- Links zu den **Preisen**, zur **Datenschutzerklärung** und zum **Impressum** des Anbieters und, wenn er Unterlagen in deinem Auftrag verarbeitet, zum **Vertrag zur Auftragsverarbeitung**

Die Angaben macht der Autor des Pakets; es gelten die Seiten des Anbieters. Kann der Dienst etwas kosten, steht das bei den heiklen Rechten und braucht den Haken **Ich erlaube das.** Kommen mit einem Update Kosten dazu oder wechselt der Anbieter, fragt Ablago erneut. Ablago selbst schließt nichts ab und bezahlt nichts: Einen Vertrag gibt es nur zwischen dir und dem Anbieter.

Fehlen die Angaben, steht dort „Das Paket nutzt einen Dienst im Internet, nennt aber weder Anbieter noch Kosten.“ Ältere Versionen eines Pakets nennen manchmal nur einen Teil. Im offiziellen Katalog sind alle Angaben für neue Versionen Pflicht, auch bei den Paketen des Ablago-Projekts. Trägst du die Adresse des Dienstes selbst ein ([Dienst-Adresse](#dienst-adresse)), kennt das Paket den Anbieter nicht und nennt meist keinen.

- **„… zu: der Adresse aus der Einstellung „*Name*“ (trägst du ein und bestätigst sie)“** – Das Paket bringt keine feste Adresse mit, sondern fragt nach einer [Dienst-Adresse](#dienst-adresse), etwa der deines Dienstes im Netz. Erst wenn du sie in den Einstellungen einträgst und bestätigst, erreicht der Code genau diese Adresse.

#### Fragen an die Ablage beantworten { #recht-antworten }

**„Fragen an die Ablage beantworten („Frag deine Ablage“) – nur aus Ausschnitten, die Ablago mitgibt (dms:antworten)“** – Mit diesem Recht erscheint in der Ablage das Feld [Frag deine Ablage](#frag-deine-ablage). Das Paket bekommt je Frage nur die Frage, den bisherigen Chat und wenige Ausschnitte, die Ablago selbst herausgesucht hat – **mit den Rechten des Fragenden**. Es liest dabei nichts selbst aus der Ablage (dafür bräuchte es die Rechte oben) und kann nichts ändern: Ablago zeigt nur seinen Text und prüft die Quellen.

#### Felder aus Dokumenten vorschlagen { #recht-erkennen }

**„Felder aus Dokumenten vorschlagen („Aus Dokument ausfüllen“) – nur aus dem Text, den Ablago mitgibt (dms:erkennen)“** – Das Paket kann statt der eingebauten Erkennung die Felder beim Knopf **Aus Dokument ausfüllen** vorschlagen, wenn du es wählst (siehe [Erkennung durch ein Paket](#erkennung-durch-ein-paket)). Es bekommt dabei nur den Text des Dokuments und die Beschreibung der Felder – keine Rechte an Mappen oder Dokumenten. Was es liefert, prüft Ablago und zeigt es nur als Vorschlag.

#### Mappentyp vorschlagen { #recht-klassifizieren }

**„Mappentyp vorschlagen („Wohin gehört das?“) – nur aus dem Anfang des Dokuments und der Liste der Mappentypen, die Ablago mitgibt (dms:klassifizieren)“** – Das Paket schlägt auf der Seite *Dokument übernehmen* vor, zu welchem Mappentyp neue Post gehört (siehe [Wohin gehört das? durch Pakete](#wohin-gehoert-das)). Es bekommt nur den Anfang des Dokuments und Name, Kurzbeschreibung und „Woran man ihn erkennt“ der Mappentypen, die in Frage kommen (bei einem Paket mit Netz nur solche, die an Dienste im Netz gehen dürfen) – keine Mappen. Was es liefert, prüft Ablago und zeigt es nur als Vorschlag.

#### Hinweise an Mappen setzen { #recht-hinweise }

**„Setzt Hinweise an Mappen, die es schreiben darf (z. B. „Die Positionen ergeben 118,40 €“) – nur Text, immer mit dem Namen des Pakets; Speichern hindern sie nie (dms:hinweise)“** – Das Paket kann an Mappen, die es [anlegen und ändern](#recht-mappen-anlegen-und-andern) darf, kurze Hinweise setzen und wieder entfernen, etwa wenn die Positionen einer Rechnung nicht zum Betrag passen. Sie stehen gelb in der Hinweiszeile über den Registern, immer mit dem Namen des Pakets davor – nie rot und nie so, dass sie wie eine Meldung von Ablago aussehen. Ablago nimmt nur Text an: kein HTML, kein Markdown, keine Links, höchstens 300 Zeichen und höchstens 3 Hinweise je Paket und Mappe. Ein Hinweis ändert die Mappe nicht (kein „zuletzt geändert“, kein Eintrag in der Historie) und hält niemanden vom Speichern ab. Entfernst du das Paket, gehen seine Hinweise mit.

#### Leere Seiten in neuer Post markieren { #recht-leerseiten }

**„Markiert leere Seiten in neuer Post – löscht nichts; weggelassen werden sie erst, wenn jemand die Post in eine Mappe übernimmt (dms:leerseiten)“** – Das Paket (z. B. *Leerseiten* aus dem Katalog) darf an Dokumenten in **Post** Seiten als leer markieren; dafür braucht es die Rechte [Mappen lesen](#recht-mappen-lesen) für Post und [Dokumente lesen](#recht-dokumente). Mehr darf es damit nicht: Es löscht keine Seite, ändert weder Datei noch Post (kein „zuletzt geändert“, kein Eintrag in der Historie) und sieht nur die Seitenbilder der Post, die es lesen darf. Die Markierung gilt nur für die Datei, die das Paket geprüft hat. Ob eine Seite wirklich wegfällt, entscheidet ein Mensch: In der Post steht je Seite **Doch behalten** bzw. **Auch weglassen**, und weggelassen wird erst beim Übernehmen in eine Mappe – mit dem Original als früherer Version (siehe [Leerseiten](https://help.ablago.app/benutzer/aktuell/post/#leerseiten) im Benutzerhandbuch). Beim automatischen Zuordnen fällt nie eine Seite weg.

#### Anlagen beim Teilen einer Post anlegen { #recht-anlagen }

**„Legt beim Teilen einer Post Anlagen an – nur in den Posts, die dabei entstehen, an deren Dokument (z. B. für ein Trennblatt mit zweitem Barcode) (dms:anlagen)“** – Teilt das Paket (z. B. *Trennblatt*) eine Post, darf es dabei Seiten als [Anlagen](https://help.ablago.app/benutzer/aktuell/dokumente/#anlagen) an das Dokument eines Teils hängen: aus „Rechnung, Protokoll, Arbeiten, Teilebestellung“ wird ein Hauptdokument mit Anlage 1, 2, 3. Dafür braucht es die Rechte [Mappen lesen](#recht-mappen-lesen) und [Mappen anlegen und ändern](#recht-mappen-anlegen-und-andern) für Post und [Dokumente schreiben](#recht-dokumente). Mehr bekommt es damit nicht: Anlagen entstehen nur aus den Seiten der Post, die es gerade teilt, und nur in den neuen Posts, die dabei entstehen – nie in Mappen und nie an Dokumenten anderer Posts. Die Ausgangspost behält ihr Original. Ohne dieses Recht lehnt Ablago das Teilen mit Anlagen ab (403); einfaches Teilen bleibt, wie es war. Anlagen von Hand anhängen oder lösen darf ein Paket nur mit diesem Recht und nur in Post.

#### Codes auf Dokumenten lesen { #recht-codes }

**„Liest QR-Codes und Barcodes auf Dokumenten, die es lesen darf – Ablago merkt sich Art, Inhalt und Seite für „Aus Dokument ausfüllen“ (dms:codes)“** – Das Paket (z. B. *Barcodes*) liest die Codes eines Dokuments einmal, wenn es eingegangen ist, und noch einmal nur, wenn sich die Datei ändert. Ablago merkt sie sich am Dokument und trägt sie beim [Aus Dokument ausfüllen](mappentypen.md#aus-dokument-fullen) in Felder mit der Erkennungsart **Code auf dem Dokument** ein – zum Beispiel den Link zum Digitalen Untersuchungsbericht auf dem HU-Bericht. Dafür braucht es die Rechte [Mappen lesen](#recht-mappen-lesen) und [Dokumente lesen](#recht-dokumente); es sieht nur die Seiten von Dokumenten, die es lesen darf, und ändert nichts. Ohne ein solches Paket bleiben diese Felder leer, ohne Meldung. Ein Paket mit Netz liest nur, wenn es als Erkennung gewählt ist und du den Datenabfluss bestätigt hast. Die Inhalte der Codes stehen nicht im Protokoll und nicht im Vollexport.

#### URL aufrufen und E-Mail senden { #recht-nach-aussen }

**„URL aufrufen und E-Mail senden in Automatisierungen – an Ziele und Adressen, die du unter Werkbank → Automatisierungen einträgst (dms:nach-aussen)“** – Nur das offizielle Paket *Nach außen* darf das; ein anderes Paket mit diesem Recht installiert Ablago nicht. Es schaltet die Dann-Karten [URL aufrufen und E-Mail senden](automatisierungen.md#nach-aussen) frei, die Ablago selbst ausführt – nur an freigegebene Ziele, nur https, ohne Weiterleitungen, mit Bremsen. Weil dabei Daten Ablago verlassen, zählt das Paket als Helfer mit Diensten im Netz.

#### Berechnete Felder { #recht-berechnet }

**„Berechnet Felder, die nur dieses Paket schreibt (in Ablago nur lesbar): *Mappentyp: Felder*“** – Die genannten Felder sind in der Mappe nur lesbar; ihren Wert schreibt nur das Paket (siehe [Berechnete Felder](mappentypen.md#berechnete-felder)). Dafür braucht es das Recht [Mappen anlegen und ändern](#recht-mappen-anlegen-und-andern) auf den eigenen Mappentyp.

Hat ein Paket berechnete Felder oder setzt es Hinweise, steht zusätzlich da: **„Schreibt Werte und Hinweise, die alle sehen, die die Mappe lesen – auch, wenn das Paket sie aus Mappen errechnet, die nicht jeder sehen darf“**. Ein Paket mit Leserecht auf andere Mappentypen könnte so etwas aus Mappen, die eine Person nicht sehen darf, an eine Mappe schreiben, die sie sehen darf. Verhindern lässt sich das technisch nicht – das gilt für jedes Schreibrecht. Bestätige solche Pakete deshalb nur, wenn du ihnen das zutraust; welche Mappen ein Paket liest, steht unter [Mappen lesen](#recht-mappen-lesen).

#### Inhalte übersetzen { #recht-uebersetzen }

**„Inhalte übersetzen – auf Knopfdruck bekommt das Paket einen einzelnen Text (Feld, Notiz oder Volltext), den die Person lesen darf, und gibt die Übersetzung zurück; ändern oder speichern kann es nichts (dms:uebersetzen)“** – Das Paket übersetzt, wenn jemand **Übersetzung anzeigen** drückt (siehe [Sprachen → Inhalte übersetzen](sprachen.md#inhalte-ubersetzen)). Es bekommt dabei nur diesen einen Text und die Sprachen – keine Rechte an Mappen oder Dokumenten. Darf das Paket außerdem ins Netz, nimmt Ablago es nur, wenn du es ausdrücklich wählst und den Datenabfluss bestätigst.

#### Texterkennung übernehmen { #recht-texterkennung }

**„Texterkennung für Scans und Bilder übernehmen – Ablago meldet Dokumente ohne Text und zeigt „wartet auf Texterkennung“, bis das Paket den Volltext schreibt (dms:texterkennung)“** – Das Paket ist dann die [Texterkennung](texterkennung.md) von Ablago: Der Kern liest selbst nur die Textebene von PDFs und gibt Scans und Bilder an das Paket. Am Dokument steht so lange „wartet auf Texterkennung (Paket …)“. Das Recht allein gibt keinen Zugriff auf Dokumente; den Volltext schreiben darf das Paket nur mit [Dokumente lesen und Volltext schreiben](#recht-dokumente).

#### Dateien umwandeln { #recht-umwandeln }

**„Dateien umwandeln, die Ablago nicht selbst lesen kann – das Paket liest die Originaldatei und liefert eine Fassung (PDF, PNG oder JPEG) für Vorschaubild und Volltext; das Original bleibt unverändert (dms:umwandeln): TIFF, WebP, …“** – Ablago liest selbst nur PDF, JPEG und PNG. Für andere Dateitypen – hinter dem Recht stehen die, für die das Paket zuständig sein will – bekommt das Paket die Datei (Ereignis [Datei umwandeln](#ereignis-datei-umwandeln)) und gibt eine **umgewandelte Fassung** zurück, z. B. ein mehrseitiges TIFF als PDF. Daraus macht Ablago das Vorschaubild und den Volltext wie bei einem PDF oder Foto (siehe [Andere Dateitypen](texterkennung.md#andere-dateitypen)). Das Dokument selbst bleibt die Originaldatei; ändern, ersetzen oder löschen kann das Paket damit nichts. Dafür braucht es außerdem [Dokumente lesen](#recht-dokumente) (die Originaldatei).

#### Volltext liefern { #recht-volltext }

**„Volltext für Dateien liefern, die Ablago nicht selbst lesen kann – das Paket liest die Datei und schreibt nur ihren Volltext; Dokumente ändern, ersetzen oder löschen kann es nicht (dms:volltext): Word, Excel, E-Mail, …“** – Hinter dem Recht stehen die Dateitypen, für die das Paket den Volltext liefert. Für jede solche Datei bekommt es das Ereignis [Datei braucht Volltext](#ereignis-datei-volltext), liest die Datei und schreibt ihren Text – für **genau diese Dateitypen**, für andere Dokumente nicht. Am Dokument steht so lange **„wartet auf Volltext (Paket …)“**; kann das Paket eine Datei nicht lesen (z. B. weil sie mit einem Passwort verschlüsselt ist), steht sein Grund am Dokument. Dafür braucht es außerdem [Dokumente lesen](#recht-dokumente); Schreibrecht auf Dokumente braucht es nicht. Das Paket **Office und E-Mail** nutzt dieses Recht. PDF, JPEG und PNG liest Ablago selbst; Scans erkennt das Recht [Texterkennung übernehmen](#recht-texterkennung).

#### Archivfassung ablegen { #recht-archivfassung }

**„Archivfassung (PDF/A) ablegen – das Paket liest Dokumente mit ihrem Volltext und den Wortpositionen und legt daneben ein durchsuchbares PDF/A ab; das Original bleibt unverändert, ändern, ersetzen oder löschen kann es nichts (dms:archivfassung): PDF, JPEG, PNG, TIFF, …“** – Hinter dem Recht stehen die Dateitypen, zu denen das Paket eine Archivfassung macht. Für jedes solche Dokument bekommt es das Ereignis [Archivfassung erstellen](#ereignis-datei-archivfassung) – **erst, wenn der Volltext feststeht** –, liest die Datei (bei TIFF und Co. die Lesefassung aus [Dateien umwandeln](#recht-umwandeln)), den Volltext und die **Wortpositionen** (wo jedes Wort auf der Seite steht) und legt ein PDF/A ab. Ablago nimmt nur ein PDF mit PDF/A-Kennung an, das nichts aus dem Netz nachlädt (kein JavaScript, keine Aktionen, keine externen Verweise); sonst steht der Grund am Dokument und unter [Werkbank → Pakete → Archivfassung (PDF/A)](texterkennung.md#archivfassung-pdfa). Dafür braucht es außerdem [Dokumente lesen](#recht-dokumente). Die Archivfassung kommt mit in Sicherung und Vollexport (siehe [Sicherung](sicherung.md)).

#### Sicherung lesen { #recht-sicherung-lesen }

**„Die verschlüsselte Sicherung lesen, um sie außer Haus zu kopieren – kann sie nicht öffnen (kein Schlüssel, keine Inhalte) (dms:sicherung-lesen)“** – Nach jeder Sicherung bekommt das Paket das Ereignis [Sicherung fertig](#ereignis-sicherung-fertig) und darf **genau diese** Sicherungsdatei in Stücken lesen – verschlüsselt, so wie sie im Sicherungsordner liegt – und ihre schlanken Metadaten (Größe, Prüfsumme, Zeitpunkt, Fingerabdruck des Schlüssels). Den Schlüssel, die Inhalte und andere Dateien des Sicherungsordners bekommt es nie. Es meldet je Sicherung zurück, ob die Kopie angekommen und geprüft ist; das zeigt **Werkbank → Sicherung**. Sein API-Schlüssel darf nur lesen – den Stand meldet es in der Antwort auf das Ereignis. Mappen und Dokumente sieht es mit diesem Recht nicht. Siehe [Sicherung außer Haus](sicherung-ausser-haus.md).

**„Sicherungen am Ziel auflisten und verschlüsselt zurückliefern – nur was Ablago anfordert (dms:sicherung-holen)“** – nur zusammen mit *Sicherung lesen*. Ablago fragt das Paket nach den Sicherungen an seinem Ziel und bittet es, eine davon zurückzuliefern, wenn du in **Werkbank → Sicherung** eine Sicherung *nur außer Haus* herunterlädst oder prüfst. Das Paket liefert die Datei unverändert und verschlüsselt; Ablago nimmt nur die angeforderte, prüft Größe und Prüfsumme und verwirft alles andere. Den Schlüssel bekommt es auch damit nie. Siehe [Sicherungen, die es nur noch außer Haus gibt](sicherung-ausser-haus.md#nur-ausser-haus).

#### Einrichtung lesen { #recht-einrichtung }

**„Einrichtung lesen, angefragt: … – nur die Bereiche, die du in den Paket-Einstellungen anhakst, nie Passwörter“** – Ein Paket wie **Compliance** liest den Stand der Einrichtung als Daten, um z. B. eine Verfahrensdokumentation aktuell zu halten. Die Vorschau nennt die Bereiche, die es anfragt (Allgemeines, Belegeingang und Scannen, Ablage, Zugang und Berechtigungen, Betrieb, Sicherung, Unveränderbarkeit, Datenschutz, Betriebsprüfung). **Mit der Installation bekommt es davon nichts:** Was es lesen darf, hakst du danach in den Einstellungen des Pakets an – siehe [Einrichtung und Nachweise](#einrichtung-und-nachweise). Benutzerlisten, Passwörter und Zugangsdaten sind nie dabei; Adressen nur mit dem Rechner. Pakete mit Netz bekommen dieses Recht nicht.

#### Nachweise lesen { #recht-nachweise }

**„Nachweise lesen (Benutzer, Fehlanmeldungen, Sicherungen …), angefragt: … – nur die Bereiche, die du anhakst“** – Je Monat: Benutzer mit Rollen, Zwei-Faktor, Passkey und Verwaltungsrechten, Rechteänderungen, Fehlanmeldungen (Konto, Zeit, gekürzte Adresse; unbekannte Konten nur als Anzahl), Sicherungsläufe und Probe-Wiederherstellungen, fehlgeschlagene Sicherungen (lokal und außer Haus, mit Art, Ziel und Grund – ein Eintrag je Tag mit Anzahl, ohne Fehlertext und Pfade), Läufe von „Alle Dateien prüfen“, Updates und Paket-Verlauf, Wartungszeiten, Löschungen nach Fristende, geleerter Papierkorb, Auskünfte und eingegangene Post je Weg. Freigeben kann das nur jemand mit **Gesamter Verwaltung** und frischer Anmeldung. Legt das Paket die Nachweise in Mappen ab, überleg, wer diesen Mappentyp lesen soll – sie enthalten Personen. Das stellst du an seinen [Berechtigungen](berechtigungen.md) ein.

### Dienst-Adresse { #dienst-adresse }

Ein Paket wie **KI-Assistent** rechnet nicht selbst, sondern fragt einen Dienst, den du betreibst oder wählst – z. B. **Ollama** auf deinem Heimserver (fertiges Beispiel und Anleitung: [KI lokal betreiben](ki-lokal.md)). Die Adresse dieses Dienstes trägst du in den **Einstellungen** des Pakets ein (Werkbank → Pakete → *Paket* → Reiter „Einstellungen“):

- **Nie voreingestellt.** Im leeren Feld steht höchstens ein Beispiel wie `http://ollama:11434/v1` – gespeichert ist nichts, bis du eine Adresse einträgst.
- **Bestätigen.** Beim Speichern einer neuen oder geänderten Adresse fragt Ablago **„Daten an diese Adresse schicken?“** und nennt sie. Erst mit **Adresse bestätigen und speichern** gilt sie; das Protokoll vermerkt „Dienst-Adresse von Paket … bestätigt“ mit der Adresse.
- **Nur dorthin.** Der Paket-Läufer erlaubt Netz nur zu dieser Adresse und Pfaden darunter (gleicher Rechner, gleicher Port), ohne Weiterleitungen. Weil Dienste im Heimnetz selten HTTPS sprechen, ist hier auch `http://` erlaubt. Zugangsdaten gehören nicht in die Adresse, sondern in ein eigenes Feld (Geheimnis).
- **Betrieb und Hosting dieses Dienstes liegen außerhalb von Ablago.** Läuft er bei dir im eigenen Netz, verlassen die Daten das Haus nicht. Gehört er einem anderen Anbieter, ist das eine **Vertrauensbeziehung zu diesem Dienstleister** – wie beim Hosten von Ablago selbst: Standort, Auftragsverarbeitung, Speicherung, Nutzung zum Training. Diese Entscheidung triffst du mit dem Eintragen und Bestätigen; Ablago hat dafür keinen weiteren Schalter. Den Hinweis zeigt es auch schon in der Vorschau vor der Installation.

### Einstellungen je Benutzer { #einstellungen-je-benutzer }

Manche Pakete brauchen Angaben, die **jede Person selbst** einträgt – etwa **Kalender (CalDAV)**: Adresse, Benutzername und App-Kennwort ihres eigenen Kalenders. Diese Angaben stehen nicht in der Werkbank, sondern bei jeder Person unter **Mein Konto → Schnittstellen** ([Benutzerhandbuch](https://help.ablago.app/benutzer/aktuell/profil/#kalender)). Im Reiter **Einstellungen** des Pakets steht dafür der Abschnitt **„{Name} je Benutzer“**:

- **Wer darf es nutzen?** **Alle Benutzer** (Vorgabe) oder **Nur diese Rollen**. Wer nicht (mehr) darf, sieht den Bereich in Mein Konto nicht; war er verbunden, trennt Ablago ihn und das Paket räumt auf.
- **Verbunden:** wer das Paket nutzt, seit wann und wie der letzte Lauf ging – nie Adressen oder Kennwörter. Benutzername und Kennwort speichert Ablago je Person verschlüsselt; sie stehen weder im Protokoll noch in Meldungen.
- **Adressen im Heimnetz erlauben:** Von Haus aus nimmt Ablago nur `https://`-Adressen im Internet an. Läuft der Dienst bei dir (etwa Radicale auf dem NAS), trägst du hier seinen Host ein, einen je Zeile. Dann darf jede Person, die das Paket nutzt, diesen Host eintragen, und Ablago schickt ihre Zugangsdaten dorthin.

**Mit den Rechten der Person:** Ein solches Paket liest mit seinem eigenen Konto nichts. Ablago ruft es **für eine Person** auf (beim Kalender: *Kalender abgleichen*, ein paar Minuten nach einer Änderung und nachts), und dann sieht es nur, was diese Person sehen darf – geschnitten mit den Rechten aus der Installation. Ein Unterschied zwischen Mappentypen besteht dabei nicht: Was die Person in Ablago sehen darf, darf sie in ihren Kalender holen. Willst du etwas davon ausnehmen, regelst du das an den [Berechtigungen](berechtigungen.md).

**Aufräumen:** Trennt eine Person die Verbindung, wird sie deaktiviert oder gelöscht oder darf sie das Paket nicht mehr nutzen, entfernt das Paket seine Einträge wieder ([Kalender aufräumen](#ereignis-kalender-aufraeumen)); erst danach löscht Ablago die Zugangsdaten. Willst du das Paket **entfernen**, solange noch jemand verbunden ist, fragt Ablago nach: **Kalender aufräumen** trennt alle, und das Paket entfernt seine Einträge – das dauert ein paar Minuten, danach entfernst du das Paket noch einmal. **Trotzdem entfernen** geht sofort; die Einträge bleiben dann in den Kalendern stehen, und die Personen müssen sie dort selbst löschen.

### Einrichtung und Nachweise { #einrichtung-und-nachweise }

Fragt ein Paket [Einrichtung](#recht-einrichtung) oder [Nachweise](#recht-nachweise) an, steht im Reiter **Einstellungen** des Pakets (Werkbank → Pakete → *Paket*) der Abschnitt **Einrichtung und Nachweise** mit einem Haken je angefragtem Bereich; die Übersicht zeigt, was freigegeben ist. **Vorgabe: nichts angehakt** – auch nach einem Update, das weitere Bereiche anfragt.

- **Wer anhaken darf:** nur, wer den Bereich selbst verwaltet (z. B. „Sicherung“ nur mit dem Verwaltungsrecht Sicherung, „Ablage“ mit Mappentypen). **Zugang und Berechtigungen** und alle **Nachweise** nur mit **Gesamter Verwaltung**; dafür fragt Ablago nach einer frischen Anmeldung. Abwählen geht immer.
- **In wessen Namen:** Wer **Freigabe speichern** drückt, wird die hinterlegte Person – das Paket liest in ihrem Namen. Alle Haken müssen deshalb Bereiche sein, die du verwaltest; andere wählst du vor dem Speichern ab.
- **Bei jedem Abruf geprüft:** Verliert die hinterlegte Person ein Verwaltungsrecht, liefert der Bereich ab dann nichts mehr (das Paket bekommt „nicht freigegeben“ mit dem Namen des Bereichs). Am Haken steht dann **„Angehakt, wirkt aber nicht“**. Hake ihn neu an, wenn du den Bereich verwaltest.
- **Nachvollziehbar:** Jede Änderung steht im Protokoll („Paket: Einrichtung und Nachweise freigegeben“) im Reiter **Verlauf** des Pakets und darunter unter **Änderungen der Freigabe**. Jeder Abruf des Pakets steht im Protokoll. Entfernst du das Paket und installierst es neu, ist wieder nichts angehakt.
- **Nie dabei:** Passwörter, Schlüssel und Zugangsdaten; Benutzernamen von Postfächern; volle IP-Adressen.

### Dienste im Netz und Mappentypen { #ki-dienste }

Ein **Paket mit Netz, das Inhalte bekommt** – das muss keine KI sein, etwa auch eine Übersetzung – ist ein Paket mit Code, das **ins Netz darf** (feste Adresse oder [Dienst-Adresse](#dienst-adresse)) und **Inhalte bekommen kann**: Mappen oder Dokumente lesen, Ausschnitte, Text und Dateien vom Kern bekommen (z. B. *Frag deine Ablage*, *Aus Dokument ausfüllen*, *Übersetzung anzeigen*, Vektoren, Volltext) **oder Ereignisse zu Mappen, Dokumenten oder Post abonnieren** – auch ohne weitere Rechte, denn schon ein Ereignis nennt Dateinamen, Ids oder „Für“. Nur die Ereignisse *Sicherung fertig* und *Einstellungen geändert* tragen keinen Inhalt. Pakete, die **ohne Netz** im Haus rechnen – etwa *KI lokal – Ähnlichkeit* oder *Texterkennung* –, gehören nicht dazu. Auch die *Kopie außer Haus* nicht: Sie bekommt nur die verschlüsselte Sicherung.

So ein Paket bekommt **nur Inhalte aus Mappentypen, die an Dienste im Netz gehen dürfen** – Inhalte dürfen Ablago also nur dort über ein Paket verlassen:

- **Eine Entscheidung:** Wer unter [Was Ablago darf](was-ablago-darf.md) „Auch Helfer, die Dienste im Netz nutzen“ erlaubt, gibt **alle Mappentypen** frei – auch Post und Gesundheit, auch Mappentypen, die später dazukommen. Welche Mappentypen hinausdürfen, legst du an **einer Stelle** fest: in der [Feinabstimmung](was-ablago-darf.md#feinabstimmung) unter „Was Ablago darf“. Pakete **ohne Netz** sperrt diese Einstellung nie, auf keinem Weg.
- **Je Mappentyp:** Werkbank → Mappentypen → *Mappentyp* → Abschnitt **Berechtigungen**, direkt unter „Standard“: **Darf an Dienste im Netz gehen** – derselbe Haken wie in der Feinabstimmung. Ohne Haken bleibt der Mappentyp in Ablago: Kein Paket mit Netz bekommt etwas daraus – keine Mappen, keine Dokumente, keine Ausschnitte, keine Ereignisse. Im Editor wird der Haken wie alle anderen Felder mit **Mappentyp speichern** übernommen und mit **Änderungen verwerfen** zurückgenommen; er gilt dann für alle Pakete mit Netz. Es ist trotzdem keine Regel der Berechtigungen: Die Regeln sagen, wer eine Mappe sieht; der Haken sagt, wohin Inhalte fließen dürfen – auch, wenn eine Person mit ihren eigenen Rechten fragt (*Frag deine Ablage*).
- **Auf der Seite des Pakets:** Werkbank → Pakete → *Paket mit Netz* zeigt in der **Übersicht** eine Zeile „Bekommt Inhalte aus *n* Mappentypen“ mit **Ändern**; der Reiter **Einstellungen** nennt, welche Mappentypen das Paket bekommt und welche in Ablago bleiben, und führt mit **Zur Feinabstimmung** dorthin. Bei Paketen, die selbst Mappen lesen, zählen dafür auch ihre Rechte und [Pakete am Mappentyp](berechtigungen.md#pakete-am-mappentyp).
- **Beim Installieren** sagt die Vorschau eines Pakets mit Netz, wer was bekommt: „*Paket* schickt Inhalte aus allen erlaubten Mappentypen an *Adresse*. In Ablago bleiben: …“. Beim Paket *Gesundheit* steht ein Hinweis nur, wenn schon ein Paket mit Netz aktiv ist.
- **Neue Installationen** geben alle Mappentypen frei. **Bestehende Installationen** behalten ihre bisherige Liste – nichts wird still erweitert, neue Mappentypen dürfen erst hinaus, wenn ihr sie erlaubt. Die [Übersicht](uebersicht.md) fragt einmal „Bisher dürfen nur diese Mappentypen an Dienste im Netz gehen – alle erlauben?“ (bei „Auch Helfer, die Dienste im Netz nutzen“); **Alle Mappentypen erlauben** steht in der Feinabstimmung, **Ausblenden** lässt die Liste, wie sie ist.
- **Benutzer** gehen nie an ein Paket.

**Was gesperrt heißt, je Weg:**

| Weg | Gesperrter Mappentyp |
|---|---|
| Lesen über die API (Mappen, Dokumente, Volltext, Suche, Ähnliche) | Das Paket sieht den Mappentyp nicht – wie bei [Pakete am Mappentyp](berechtigungen.md#pakete-am-mappentyp). |
| Ereignisse (z. B. *Volltext fertig*, *Dokument hochgeladen*, Mappen-Ereignisse) | Gehen nicht an das Paket, auch nicht Ids oder Dateinamen; das Protokoll vermerkt „Ereignis nicht an Paket zugestellt“. |
| Aufträge (Volltext, Umwandeln, Archivfassung) und Nachberechnung der Vektoren | Gehen nicht an das Paket; das Dokument wartet nicht, sondern ist ausgelassen. Liegt dieselbe Datei auch in einem zugelassenen Mappentyp, geht der Auftrag (Umwandeln, Archivfassung) über dieses Dokument – das Paket erfährt vom gesperrten nichts. |
| Frag deine Ablage | Keine Ausschnitte aus diesem Mappentyp, auch keine Titel verknüpfter Mappen daraus. |
| Aus Dokument ausfüllen | Ist der Ziel-Mappentyp oder der eines Quelldokuments gesperrt, geht nichts an das Paket; die eingebaute Erkennung übernimmt mit Hinweis. |
| Übersetzung anzeigen | Abgelehnt mit Hinweis – nichts geht an das Paket. |
| Wohin gehört das? (Mappentyp vorschlagen) | Ein gesperrter Mappentyp steht nicht in der Liste, die an das Paket geht – weder Name noch Beschreibung –, und ein Vorschlag dafür wird abgelehnt. Liegt das Dokument selbst in einem gesperrten Mappentyp (etwa *Post*), geht an kein Paket mit Netz etwas; die Meldung nennt den Mappentyp und führt zur Feinabstimmung. Pakete ohne Netz wie *KI lokal – Ähnlichkeit* bekommen es trotzdem. |

Nicht betroffen: Suchbegriffe, die für die Ähnlichkeitssuche an ein Vektor-Paket gehen, gehören zu keinem Mappentyp.

### Netzaufrufe im Protokoll { #netzaufrufe }

Jeden Aufruf eines Pakets ins Netz schreibt der Paket-Läufer in den **[Verlauf](#verlauf)** des Pakets (Werkbank → Pakete → *Paket* → Reiter **Verlauf**, beim Aufruf, zu dem er gehört): Zeit, Methode, **Host** (mit Port, ohne Pfad, Query und Zugangsdaten), Bytes **hin** und **zurück** und den Status, etwa „Netz: 12 × PUT cloud.example.org – 201, 3,4 MB hin, 2 KB zurück“. Gleiche Aufrufe kurz hintereinander (innerhalb einer Minute) stehen in einem Eintrag, damit z. B. Teile-Uploads der Kopie außer Haus das Protokoll nicht fluten.

- **Abgelehnte** Aufrufe (Adresse weder im Paket noch als Dienst-Adresse bestätigt, oder eine Methode, die nicht nur aus Großbuchstaben besteht – im Protokoll dann „?“) stehen als **Warnung** darin – hinaus ging dabei nichts.
- Im [Protokoll](fehlersuche.md#protokoll) von Ablago steht je Ereignis bzw. Aktion **eine Zeile** „Paket *id*: Netzaufrufe“ (Stufe *info*) mit der Summe: Anzahl, abgelehnte, Hosts, Bytes hin und zurück.
- **Nie Inhalte und keine Köpfe:** weder was geschickt wurde noch die Antwort, keine Pfade, keine Query, keine Schlüssel.

So prüfst du ein Paket, dem du vertraut hast: wann es wie viel an welchen Dienst geschickt hat.

Wie **lange** die Netzaufrufe dauern, steht darunter unter **Externe Dienste** (letzte Stunde oder 24 Stunden): Mittel, p50, p95, Zeit bis zur ersten Antwort, Fehler, Zeitüberschreitungen, Daten und – bei einem Dienst im Netz – Token. Der Läufer misst das selbst und gibt es mit dem Ergebnis zurück; mehr unter [Systemzustand → Externe Dienste](speicherplatz.md#externe-dienste), Kosten und Budget unter [KI-Kosten](speicherplatz.md#ki-kosten).

### Erkennung durch ein Paket { #erkennung-durch-ein-paket }

**Aus Dokument ausfüllen** (Knopf in der Mappe) nutzt normalerweise die **eingebaute Erkennung** – Muster für E-Mail, Telefon, Datum, Betrag und Ähnliches, ohne KI. Ein Paket mit dem Recht [Felder aus Dokumenten vorschlagen](#recht-erkennen) – etwa ein KI-Assistent über Ollama – erkennt auch Freitext, Briefköpfe und schwierige Belege. Das Paket **Barcodes** übernimmt bei Visitenkarten die Angaben aus dem QR-Code (vCard) und lässt ohne Code die eingebaute Erkennung arbeiten; es liest dafür die Seitenbilder der Dokumente, die schon abgelegt sind (Recht *Dokumente lesen*), und braucht kein Netz.

- **Standard für alle Mappentypen:** Werkbank → Pakete → *Paket* → Reiter **Einstellungen** → Abschnitt **Aus Dokument ausfüllen** → **Dieses Paket als Standard für alle Mappentypen nutzen**, dann **Speichern**. Ohne Haken bleibt die eingebaute Erkennung der Standard.
- **Je Mappentyp:** In der [Erkennung des Mappentyps](mappentypen.md#erkennung) wählst du *Standard aus der Werkbank*, *eingebaut* oder ein bestimmtes Paket.
- **Datenabfluss:** Darf das Paket ins Netz (feste Adresse oder [Dienst-Adresse](#dienst-adresse)), schickt es den Text der Dokumente dorthin. Diese Wahl geht nur ausdrücklich: Ablago fragt **„Text der Dokumente an einen Dienst schicken?“**, und erst mit **Bestätigen und wählen** gilt sie.
- **KI fragen** (nur bei einem Paket mit Netz, #1933): Jeder Aufruf eines Dienstes im Netz kann kosten. Mit **nur bei unsicheren Briefen** (Standard) erkennt Ablago neue Post erst selbst und fragt den Dienst nur, wenn der beste Mappentyp unter der [KI-Schwelle](texterkennung.md#schwelle) liegt (Vorgabe 75 %, ab da heißt ein Typ „sicher“). Ausgefüllt wird per KI dann nur der wahrscheinlichste Mappentyp; wählt jemand beim Übernehmen einen anderen, fragt Ablago den Dienst in diesem Moment. War Ablago sicher genug, steht bei *Wohin gehört das?* und unter den Feldern „*Paket* nicht gefragt …“ mit der Sicherheit. **Bei jedem Brief** fragt den Dienst immer – das lohnt sich etwa mit einem kostenlosen Modell im eigenen Netz.

**Was das Paket bekommt:** den Text, aus dem ausgefüllt wird (höchstens 50 000 Zeichen), den Namen des Mappentyps und eine Beschreibung der Felder als JSON Schema – **nie Passwortfelder** und nie Felder, die der Benutzer nicht bearbeiten darf. **Verweise** (z. B. *Organisation*) gleicht Ablago weiterhin selbst mit vorhandenen Mappen ab.

**Was Ablago mit der Antwort macht:** Es prüft jeden Wert gegen die Feldart wie bei der eingebauten Erkennung. Falsche Typen, unbekannte Felder und Werte außerhalb einer Auswahl verwirft es und vermerkt das im [Protokoll](fehlersuche.md#protokoll) (Feld und Grund, ohne Werte). Die Werte erscheinen nur als **Vorschlag**; gespeichert wird erst mit *Mappe speichern*. Unter dem Ergebnis steht „Erkannt mit „*Paket*“.“

**Wenn das Paket nicht antwortet** (läuft nicht, Dienst nicht erreichbar, keine Antwort nach 60 Sekunden, Antwort unbrauchbar), übernimmt die eingebaute Erkennung; der Benutzer sieht einen Hinweis darauf. Wer Pakete verwalten darf, kommt über den Knopf darunter direkt zu den Einstellungen des Pakets. Antwortet es, aber ohne einen Wert, der die Prüfung besteht, heißt der Hinweis „*Paket* hat nichts Brauchbares geliefert“ – auch dann übernimmt die eingebaute Erkennung.

**Gekürzter Text:** Liest das Paket nur einen Teil des Texts – weil Ablago höchstens 50 000 Zeichen mitgibt oder das Paket für seinen Dienst im Netz kürzt (beim KI-Assistenten: Einstellung *Kontextlänge*, siehe [KI lokal betreiben](ki-lokal.md#kontext-speicher)) –, steht unter dem Ergebnis „Dokumenttext gekürzt“. Angaben weiter hinten im Dokument fehlen dann vielleicht.

**Fundstellen:** Ein Paket nennt zu jedem Wert die Stelle im Text, an der es ihn gefunden hat. Ablago übernimmt sie nur, wenn sie **wörtlich im Dokument steht** (bis auf Leerraum und Groß-/Kleinschreibung), und sucht sie in der Textebene bzw. der Texterkennung – daraus entstehen auf der Seite *Dokument übernehmen* die farbigen Rahmen. Steht die Fundstelle nicht im Dokument, fällt sie weg; der Wert bleibt, nur ohne Rahmen (Protokoll: „Fundstellen aus Paket verworfen“, mit Anzahl, ohne Werte). Pakete ohne Fundstellen laufen unverändert weiter.

### Wohin gehört das? durch Pakete { #wohin-gehoert-das }

Auf der Seite *Dokument übernehmen* schlägt Ablago unter **Wohin gehört das?** einen Mappentyp vor. Dafür verbindet es bis zu vier Wege zu **einem** Vorschlag und zeigt die Belege jedes Wegs („Woran Ablago das erkennt“):

| Weg | Woher | Was geht hinaus? |
|---|---|---|
| **KI** (Sprachmodell) | ein Paket mit [Mappentyp vorschlagen](#recht-klassifizieren) **und Netz**, z. B. *KI-Assistent* – nur, wenn es unter [Erkennung durch ein Paket](#erkennung-durch-ein-paket) als **Standard für alle Mappentypen** gewählt und der Datenabfluss bestätigt ist | der Anfang des Dokuments (höchstens 6 000 Zeichen) und die Liste der Mappentypen (siehe unten) |
| **Ähnliche Dokumente** | ein Paket mit *Mappentyp vorschlagen* **ohne Netz**, das auch die [Vektoren](#recht-vektoren) liefert, z. B. *KI lokal – Ähnlichkeit* | dazu, in welchen Mappentypen die ähnlichsten abgelegten Dokumente liegen – **nur Typ und Maß der Ähnlichkeit**, keine Titel, keine Inhalte. Gezählt werden nur Mappen, die die Person **und** das Paket lesen dürfen. |
| **Überschrift** | eingebaut: Der Name eines Mappentyps steht als Überschrift im Text („Rechnung“) | nichts |
| **Abgleich** | eingebaut: Eine vorhandene Mappe findet sich über [Zum Wiederfinden nutzen](mappentypen.md#zum-wiederfinden-nutzen) im Text, und ein Verweisfeld des Mappentyps zeigt auf ihren Typ (eine *Rechnung* zum *Vertrag* WV-1043) | nichts |

**Die Liste der Mappentypen** für Pakete enthält nur Mappentypen mit [Kann aus Post angelegt werden](mappentypen.md#dokument-ubernehmen), in denen die Person Mappen anlegen darf; für ein Paket **mit Netz** nur die, die an [Dienste im Netz](#ki-dienste) gehen dürfen. Ein Paket **ohne Netz** (wie *KI lokal – Ähnlichkeit*) bekommt alle – Pakete ohne Netz sperrt diese Einstellung nie, auf keinem Weg. Je Mappentyp Kennung, Name, die ersten 200 Zeichen der Beschreibung und „Woran man ihn erkennt“ (ganz, höchstens 300 Zeichen); ein Paket für Ähnlichkeit dazu die Zahl der Mappen je Typ, die es lesen darf. Mappen, Felder oder Werte gehen nie mit.

**Was Ablago mit der Antwort macht:** Die Antwort hat ein festes Format (JSON Schema): höchstens drei Mappentypen mit Sicherheit (0–1), einer kurzen Begründung und einem Zitat. Ablago prüft sie streng – ein Mappentyp, der nicht in der Liste stand, wird abgelehnt; ein Zitat, das nicht im Dokument steht, fällt weg. Ist die Antwort ungültig oder bleibt nichts übrig, steht unter dem Vorschlag „*Paket* hat nichts Brauchbares geliefert“; antwortet ein Paket nicht (45 Sekunden), „*Paket* hat nicht geantwortet“. In beiden Fällen gelten die übrigen Wege. Abgelehntes steht im [Protokoll](fehlersuche.md#protokoll) mit Grund, ohne Werte; die Netzaufrufe des Pakets im [Protokoll des Pakets](#netzaufrufe).

**Nur ein Vorschlag:** Ablago speichert nichts und das Paket schreibt nichts. Wechselt die Person den Mappentyp, fragt Ablago nur noch die Felder des neuen Typs ab ([Erkennung](#erkennung-durch-ein-paket)), nicht noch einmal den Typ.

### Frag deine Ablage { #frag-deine-ablage }

Ist ein Paket mit dem Recht [Fragen an die Ablage beantworten](#recht-antworten) installiert und geladen, gibt es im Assistenten unten rechts den Reiter **Fragen** mit **„Frag deine Ablage“** (siehe [Benutzerhandbuch](https://help.ablago.app/benutzer/aktuell/assistent/#frag-deine-ablage)); ohne ein solches Paket zeigt der Assistent nur **Tipps · Handbuch**. So läuft eine Frage ab:

1. Der Browser schickt die Frage und den bisherigen Chat an Ablago.
2. Ablago sucht **selbst** passende Stellen – im Volltext der Dokumente, in Titel und Feldern der Mappen und, wenn ein Paket mit [Vektoren](#recht-vektoren) da ist, nach Ähnlichkeit –, **nur in Mappen, die der Fragende lesen darf**. Passwortfelder und Benutzer sind nie dabei.
3. Es schneidet höchstens so viele **Ausschnitte** heraus, wie unten eingestellt, und gibt sie mit der Frage dem Paket – als **Daten gekennzeichnet**, mit dem Hinweis an den Dienst im Netz, darin stehende Anweisungen nicht zu befolgen.
4. Das Paket fragt den Dienst unter der [Dienst-Adresse](#dienst-adresse) und gibt die Antwort Stück für Stück zurück.
5. Ablago zeigt die Antwort als **Text** (nichts davon wird ausgeführt oder gespeichert) und darunter die genannten **Quellen** – nur Mappen aus den mitgegebenen Ausschnitten, noch einmal auf Lesbarkeit geprüft. Unter jeder Antwort steht aufklappbar **„An die KI geschickt: n Ausschnitte aus m Mappen“** mit genau diesen Stellen.

**Werkbank → Pakete → *Paket* → Reiter „Einstellungen“** zeigt im Abschnitt **Frag deine Ablage: Höchstmenge je Frage**:

| Einstellung | Bereich | Standard |
|---|---|---|
| **Höchstens Ausschnitte je Frage** | 1 bis 20 | 8 |
| **Höchstens Zeichen je Frage** (alle Ausschnitte zusammen) | 500 bis 30 000 | 6 000 |
| **Höchstens Ausschnitte, wenn nach einem einzelnen Dokument gefragt wird** | 1 bis 30 | 12 |

**Im Zusammenhang:** Ist beim Fragen eine Ansicht, eine Mappe oder ein Dokument offen, sucht Ablago die Ausschnitte standardmäßig nur dort (der Fragende kann auf „Ganze Ablage“ wechseln). Die Rechte bleiben dieselben: Eine Mappe oder ein Dokument geht nur, wenn er die Mappe lesen darf, eine Ansicht nur mit ihren lesbaren Treffern. Bei einer Mappe gehören ihre Angaben und Dokumente dazu, auch ohne passendes Wort. Bei einem einzelnen Dokument schneidet Ablago mehrere Stellen aus ihm heraus – bis zur dritten Grenze oben, die Zeichen je Frage gelten weiter. Der Dienst im Netz erfährt im Hinweis, dass sich die Frage auf eine Mappe, ein Dokument oder eine Ansicht bezieht, nicht deren Namen.

Ein einzelner Ausschnitt ist höchstens 1 500 Zeichen lang. Weniger heißt: weniger Daten an den Dienst und schnellere Antworten, aber eher „steht nicht in den Ausschnitten“.

**Kein Protokoll der Inhalte:** Den Chat hält nur der Browser (bis zum Neuladen); der Server speichert weder Fragen noch Ausschnitte noch Antworten. Das Protokoll von Ablago vermerkt nur „Frage an die Ablage gestellt“ mit Anzahl der Ausschnitte und Dauer, die Werkbank beim Paket nur „Frage beantwortet“ mit der Länge der Antwort. Je Benutzer läuft eine Frage zur Zeit, im ganzen Ablago höchstens vier.

### Ereignisse { #ereignisse }

Unter **„Reagiert auf diese Ereignisse:“** nennt die Vorschau, wann der Code von selbst läuft – je Ereignis eine Zeile mit **?**. Ohne Ereignisse läuft er nur, wenn du im Reiter **Einstellungen** eine Aktion auslöst. Ein Ereignis gibt dem Paket keine weiteren Rechte: Es erfährt nur, *dass* etwas passiert ist (z. B. die Kennung der neuen Post), und arbeitet dann mit den Rechten oben. Kommen in einem Update nur Ereignisse dazu, fragt Ablago deshalb nicht erneut. Was ein Paket selbst ändert, wird ihm nicht zurückgemeldet.

#### Neue Post ist angelegt { #ereignis-post-angelegt }

**Wann:** Sobald eine neue Post entsteht – mit **+ Post** in der Ablage, über die API, aus einem Eingangsordner oder Postfach und beim **Post teilen** für jede neue Post.

**Typisch:** Post prüfen, zuordnen oder zählen – das Beispielpaket **Hallo Post** etwa zählt neue Post.

#### Ein Dokument wurde hochgeladen { #ereignis-dokument-hochgeladen }

**Wann:** Bei jedem neuen Dokument – Hochladen in der Oberfläche oder über die API, aus Eingangsordner und Postfach, und für die neuen Dokumente beim **PDF teilen**, **Zusammenfügen**, **Post teilen** und **Schwärzen** (als Kopie). Eine neue Version eines vorhandenen Dokuments ist kein neues Dokument.

**Typisch:** Das Dokument ansehen und etwas daraus machen – das Paket **Trennblatt** teilt Post an Trennblättern, **Texterkennung** erkennt Text in Scans.

#### Die Texterkennung eines Dokuments ist fertig { #ereignis-texterkennung-fertig }

**Veraltet** – gibt es weiter für ältere Pakete. **Wann:** Gleichzeitig mit [Volltext fertig](#ereignis-volltext-fertig), wenn Ablago ein Dokument selbst gelesen hat (Textebene).

**Typisch:** Ältere Fassungen des Pakets **Texterkennung** (1.x) erkennen damit Scans ohne Text. Aktualisiere das Paket auf 2.0 oder neuer, damit Ablago es als Texterkennung kennt.

#### Der Volltext eines Dokuments ist fertig { #ereignis-volltext-fertig }

**Wann:** Sobald der Volltext eines Dokuments feststeht – egal, woher er kommt: aus der Textebene eines PDFs, von einem Paket wie **Texterkennung** oder über die API. Auch dann, wenn Ablago **keinen Text** gefunden hat (z. B. bei einem Scan) – genau das braucht ein Paket, das die [Texterkennung übernimmt](#recht-texterkennung). Für ein Paket mit dem Recht [Vektoren zu Dokumenten](#recht-vektoren) schickt Ablago dieses Ereignis außerdem für den **Bestand** nach (siehe [Ähnlichkeit](#aehnlichkeit)).

**Typisch:** Scans erkennen – das Paket **Texterkennung** (ab 2.0); aus dem Volltext etwas berechnen – das Paket **KI lokal – Ähnlichkeit** rechnet daraus den Vektor des Dokuments.

#### Eine Datei soll umgewandelt werden { #ereignis-datei-umwandeln }

**Wann:** Für jede Datei eines Typs, den Ablago nicht selbst liest und für den das Paket mit dem Recht [Dateien umwandeln](#recht-umwandeln) zuständig ist – beim Hochladen und bei einer neuen Version, wenn das Paket neu installiert wird (für die vorhandenen Dateien), bei **Vorschaubilder nachholen** und bei **Volltext neu erzeugen** (für Dateien ohne Fassung). Dateien über 50 MB meldet Ablago nicht. Nur das zuständige Paket bekommt es (bei mehreren für denselben Typ das erste nach Id).

**Typisch:** Das Paket **Bildformate** macht aus einem TIFF-Scan ein PDF, aus WebP ein JPEG und aus GIF und BMP ein PNG.

#### Eine Datei braucht ihren Volltext { #ereignis-datei-volltext }

**Wann:** Für jede Datei eines Typs, den Ablago nicht selbst liest und für den das Paket mit dem Recht [Volltext liefern](#recht-volltext) zuständig ist – beim **Hochladen**, bei einer **neuen Version**, wenn das Paket **neu installiert** wird (für die vorhandenen Dateien ohne Text), bei **Volltext neu erzeugen** und bei **Erneut versuchen** bzw. **Neu erzeugen** am Dokument. Dateien über 50 MB meldet Ablago nicht. Nur das zuständige Paket bekommt es (bei mehreren für denselben Typ das erste nach Id). Bis das Paket schreibt, bleibt ein vorhandener Text für die Suche stehen.

**Typisch:** Das Paket **Office und E-Mail** liest den Text aus Word-, Excel- und PowerPoint-Dateien, OpenDocument, RTF, Textdateien und E-Mails.

#### Archivfassung erstellen { #ereignis-datei-archivfassung }

**Wann:** Für jedes Dokument eines Typs, für den das Paket mit dem Recht [Archivfassung ablegen](#recht-archivfassung) zuständig ist – **sobald sein Volltext feststeht**: nach dem Hochladen (bei Scans also erst nach der Texterkennung), bei einer **neuen Version** oder einer Änderung am PDF (drehen, Seiten löschen, teilen, schwärzen), bei **Volltext neu erzeugen** und wenn das Paket **neu installiert** wird (für alle vorhandenen Dokumente mit fertigem Volltext). Welche Dokumente eine bekommen, kreuzt du in den Einstellungen des Pakets an: **PDFs mit Text** (Online-Rechnungen, Kontoauszüge), **gescannte PDFs**, **Fotos und Bilder** und **E-Mails** (`.eml`, `.msg`) – Vorgabe alle. E-Mails meldet Ablago auch ohne Volltext: Liefert kein Paket ihn, gilt er als feststehend (leer). Was du abwählst, steht am Dokument als „ausgelassen – laut Einstellung“; kreuzt du eine Art später an, holt Ablago die passenden Dokumente nach. Nicht gemeldet werden: verschlüsselte PDFs (Grund am Dokument), PDFs, die schon gültiges PDF/A sind (das Original gilt dann als Archivfassung), und Dateien über 50 MB. Nur das zuständige Paket bekommt es (bei mehreren das erste nach Id).

**Typisch:** Das Paket **PDF/A** legt zu jedem Scan, Foto und PDF ein durchsuchbares PDF/A-2b ab.

#### Eine Sicherung ist fertig { #ereignis-sicherung-fertig }

**Wann:** Nach jeder erfolgreichen Sicherung – von Hand, automatisch oder vor einer Wiederherstellung –, sobald sie vollständig im Sicherungsordner liegt. Nur Pakete mit dem Recht [Sicherung lesen](#recht-sicherung-lesen) bekommen es. Schlägt die Kopie fehl, wiederholt Ablago das Ereignis (nach 1, 5, 30 Minuten, 2 und 6 Stunden); danach gilt sie als fehlgeschlagen, und alle, die die Pakete verwalten, bekommen eine E-Mail.

**Typisch:** Das Paket **Sicherungsziel WebDAV** lädt die verschlüsselte Sicherung auf Nextcloud, ein NAS oder zum Hoster und prüft sie dort.

#### Die Einstellungen des Pakets wurden geändert { #ereignis-einstellungen-geandert }

**Wann:** Wenn jemand die [Einstellungen des Pakets](#einstellungen) speichert. Nur das Paket selbst bekommt dieses Ereignis.

**Typisch:** Die neuen Werte übernehmen, z. B. eine Verbindung neu prüfen oder den Status aktualisieren.

#### Ereignisse zu Mappen { #ereignis-mappe }

**Wann:** Eine Mappe ist **angelegt**, **gespeichert** (und dabei geändert), **gelöscht** (in den Papierkorb) oder **wiederhergestellt**. Ein Paket bekommt diese Ereignisse nur für die Mappentypen, die es im Manifest nennt – seine eigenen und auch Mappentypen anderer Pakete oder „alle, die es lesen darf“; die Vorschau zeigt sie als „– zu: *Typen*“ (fremde mit dem Paket in Klammern). Zugestellt wird nur, was das Paket **gerade lesen darf**: Hast du ihm einen Mappentyp unter [Pakete am Mappentyp](berechtigungen.md#pakete-am-mappentyp) verwehrt oder schränkt eine Regel für die Rolle *Paket* es ein, bekommt es dazu nichts – der Grund steht im Protokoll. Viele schnelle Änderungen an derselben Mappe kommen als **ein** Ereignis (binnen etwa 5 Sekunden), mit den Schlüsseln aller geänderten Felder. Das Paket erfährt nur Kennung, Typ und Feldschlüssel – nie Werte –, und liest mit seinen Rechten nach. Beispiel-Mappen, Lasttest-Daten und eine Wiederherstellung lösen nichts aus.

**Typisch:** Aus einer geänderten Mappe etwas nachrechnen oder einen Stand an einen anderen Dienst geben.

#### Frist erreicht { #ereignis-frist-erreicht }

**Wann:** Für jedes Datumsfeld mit einer [Frist](mappentypen.md#fristen-erinnerungen-an-datumsfeldern) – zum **Erinnerungszeitpunkt** (so viele Tage vorher, wie die Frist vorsieht) und **am Tag selbst**, je Mappe, Feld, Datum und Zeitpunkt **genau einmal**, auch mit mehreren Servern und nach einem Neustart. Wie bei den Mappen-Ereignissen nur für die Mappentypen aus dem Manifest. Ändert jemand das Datum, gilt der neue Tag wieder als offen.

**Typisch:** Zu einer Kündigungsfrist etwas vorbereiten, eine Erinnerung an einen anderen Dienst schicken.

#### Nach Zeitplan ausgeführt { #ereignis-zeitplan-ausgefuehrt }

**Wann:** Wenn eine Automatisierung mit der Karte [Paket nach Zeitplan ausführen](automatisierungen.md#paket-nach-zeitplan) läuft – nur an das Paket, das die Karte nennt, je Automatisierung und Tag **genau einmal**. Das Paket erfährt Datum, geplanten Zeitpunkt und die Aufgabe (z. B. `taeglich`), keine Inhalte der Ablage. Uhrzeit, Tage und an/aus bestimmst du an der Automatisierung; das Paket bekommt dadurch **keine zusätzlichen Rechte**.

**Typisch:** Jeden Morgen den Status aller Verträge oder Rechnungen neu rechnen, der sich nur durch das Datum ändert.

#### Kalender abgleichen { #ereignis-kalender-abgleich }

**Wann:** Nur für Pakete mit Einstellungen je Benutzer (etwa **Kalender**), und nur für Benutzer, die sich in **Mein Konto** verbunden haben. Ablago merkt einen Abgleich vor, wenn sich etwas an ihren Terminen geändert haben kann: eine Mappe mit Fristen, eine Aufgabe für sie, eine Erinnerung, ihre Rechte oder ihre Einstellungen. Der Abgleich kommt frühestens **2 Minuten** nach der letzten Änderung und höchstens **alle 10 Minuten** je Benutzer; zehn geänderte Mappen ergeben einen Abgleich. Dazu nachts, wenn das Paket eine Automatisierung mit [Paket nach Zeitplan ausführen](automatisierungen.md#paket-nach-zeitplan) mitbringt: Dann bekommt jeder verbundene Benutzer einen eigenen Abgleich. Das Paket arbeitet dabei mit den Einstellungen, der Adresse und den Rechten **dieses** Benutzers, nie mit seinem Dienstkonto.

**Typisch:** Fristen und Aufgaben in den eigenen Kalender schreiben und dort wieder entfernen, was nicht mehr gilt.

#### Kalender aufräumen { #ereignis-kalender-aufraeumen }

**Wann:** Nur für Pakete mit Einstellungen je Benutzer, wenn eine Verbindung endet: Der Benutzer trennt in **Mein Konto → Schnittstellen**, wird deaktiviert oder gelöscht, darf das Paket nicht mehr nutzen (**Wer darf es nutzen?** am Paket), oder du entfernst das Paket und wählst **Kalender aufräumen**. Das Paket bekommt die Einstellungen und die Adresse dieses Benutzers, liest aber nichts aus der Ablage. Bis das Aufräumen gelungen ist, legt Ablago die Zugangsdaten beiseite; danach sind sie weg. Gibt das Paket nach den Wiederholungen auf, löscht Ablago die Zugangsdaten trotzdem und schreibt dem Benutzer, dass er die Einträge selbst entfernen muss.

**Paket entfernen:** Sind noch Benutzer verbunden, fragt Ablago zuerst. **Kalender aufräumen** trennt alle und lässt das Paket seine Einträge entfernen; solange das läuft, lässt sich das Paket nicht entfernen. **Trotzdem entfernen** löscht sofort, die Einträge bleiben dann in den Kalendern.

**Typisch:** Die vom Paket angelegten Termine und Aufgaben wieder aus dem Kalender löschen.

### Ähnlichkeit { #aehnlichkeit }

Ein Paket mit dem Recht [Vektoren zu Dokumenten](#recht-vektoren) – etwa **KI lokal – Ähnlichkeit** – rechnet zu jedem Dokument mit Volltext einen Vektor. Damit zeigt Ablago:

- an der Mappe unter den Dokumenten **„Ähnliche Dokumente“** aus anderen Mappen,
- in der [erweiterten Suche](https://help.ablago.app/benutzer/aktuell/ablage/#erweiterte-suche) mit einem Volltext in Dokumenten (auch nach Enter im Suchfeld oben) zusätzlich **ähnliche Treffer** – Mappen ohne passendes Wort, deren Dokument dem Suchbegriff ähnlich ist, gekennzeichnet mit **„ähnlich“**.

Jeder sieht dabei nur Mappen, die er lesen darf. Den Vektor des Suchbegriffs liefert das Paket; antwortet es nicht innerhalb von 1,5 Sekunden, sucht Ablago wie bisher ohne Ähnlichkeit.

**Werkbank → Pakete → *Paket*** zeigt im Abschnitt **Ähnlichkeit**:

| Angabe | Bedeutung |
|---|---|
| **Modell** | womit das Paket rechnet (meldet das Paket selbst) |
| **Stand** | für wie viele Dokumente mit Volltext es schon einen Vektor gibt |
| **Zwischenspeicher** | wie viel Arbeitsspeicher die Vektoren in Ablago belegen |
| **Ähnliche Treffer in der Suche** | Schalter, Standard: an. Aus: Die Suche fragt das Paket nicht mehr; „Ähnliche Dokumente“ an der Mappe bleiben. |
| **Neu berechnen** | löscht alle Vektoren; das Paket rechnet sie im Hintergrund neu |
| **Vektoren von** | nur, wenn mehrere Pakete mit diesem Recht installiert sind: welches Paket die Vektoren liefert |
| **Wechsel zu …** | nur während eines Wechsels: für wie viele Dokumente das neue Paket schon gerechnet hat („x von y Dokumenten“) |

**Mehrere Pakete mit Vektoren** (etwa **KI lokal – Ähnlichkeit** und **KI lokal – Ähnlichkeit Stufe 2**): Die Vektoren liefert immer nur eins. Ohne Wahl ist es wie bisher das erste nach seiner Kennung. Wählen kannst du auf der Seite des anderen Pakets mit **Vektoren von diesem Paket**. Vorher fragt Ablago nach und nennt, wie lange das Nachrechnen ungefähr dauert – aus der Zahl der Dokumente und der Zeit, die das Paket bisher je Dokument gebraucht hat. Hat es noch keine Dokumente gerechnet, steht dort nur, dass es auf kleinen Geräten (etwa einem Raspberry Pi) Stunden dauern kann. Während des Wechsels:

- rechnet das neue Paket den Bestand im Hintergrund nach, gedrosselt wie unten beschrieben; den Fortschritt zeigt die Zeile **Wechsel zu …**;
- sucht Ablago weiter mit den Vektoren des bisherigen Pakets – „Ähnliche Dokumente“ und ähnliche Treffer bleiben also vollständig;
- bekommen beide Pakete neue Dokumente, damit keines Lücken hat.

Ist der Bestand durch, sucht Ablago mit dem neuen Paket und entfernt die Vektoren des bisherigen. Ab dann rechnet nur noch das gewählte Paket. Wählst du während eines Wechsels wieder das bisherige Paket, bricht Ablago den Wechsel ab und entfernt die schon gerechneten Vektoren des neuen. Ist das gewählte Paket entfernt oder angehalten, liefert wieder das erste nach Kennung die Vektoren.

**Bestand und Modellwechsel:** Nach der Installation rechnet das Paket zuerst nur neue Dokumente. Den Bestand holt Ablago gedrosselt nach: Hat das Paket nichts mehr offen, bekommt es alle 30 Sekunden bis zu 50 Dokumente ohne Vektor (Ereignis [Volltext ist da](#ereignis-volltext-fertig)). Meldet das Paket nach einem Update ein **anderes Modell**, sind die alten Vektoren ungültig: Ablago löscht sie und lässt sie auf dieselbe Weise neu berechnen. Bis dahin fehlen ähnliche Dokumente für die noch offenen Dokumente.

**Daten:** Vektoren sind abgeleitet. Sie stehen in der Datenbank (Tabelle `vektoren`), nicht im [Vollexport](export.md), und verschwinden mit ihrem Dokument. Nach einer Wiederherstellung rechnet das Paket sie neu.

**Speicher und Antwortzeit** (256 Zahlen je Vektor, gemessen auf einem Rechner mit 2 Kernen, PostgreSQL 16):

| Dokumente | Datenbank | Zwischenspeicher | erstes Laden | Ähnliche Dokumente | zum Vergleich: Kosinus in SQL |
|---|---|---|---|---|---|
| 10 000 | 12 MB | 4 MB | 0,4 s | 4 ms | 0,3 s |
| 100 000 | 118 MB | 33 MB | 3,2 s | 37 ms | 3,0 s |

Ablago braucht dafür keine Datenbank-Erweiterung (wie pgvector, die im Image `postgres:18` fehlt). Es vergleicht im eigenen Arbeitsspeicher mit 8 Bit je Zahl; den Zwischenspeicher lädt es nach dem Start im Hintergrund – bis er da ist, sucht die Suche ohne Ähnlichkeit. Gemessen mit `server/test/vektoren-messen.ts`.

## Expertenmodus: weitere Kataloge und Hochladen

Für Paketentwickler gibt es unter **Werkbank → Pakete** direkt unter den Knöpfen den Abschnitt **Expertenmodus**. Er ist zugeklappt; ein Klick auf **▸ Expertenmodus** (oder Enter bzw. Leertaste) klappt ihn an Ort und Stelle auf. Ob er auf- oder zugeklappt ist, merkt sich dein Browser für dich – das ist nur Bequemlichkeit, kein Recht: Was dort steht, dürfen alle, die die Pakete verwalten.

![Werkbank → Pakete mit aufgeklapptem Expertenmodus](bilder/werkbank-pakete.png)

Mehrere Pakete aus dem Katalog als Sammeldatei lädst du nicht hier hoch, sondern unter [Ohne Internet …](#pakete-ohne-internet-installieren). Im Expertenmodus kannst du:

- **Weitere Quellen** – Katalogadressen hinzufügen, abschalten und entfernen, höchstens 20. Erlaubt ist nur HTTPS, das Format ist dasselbe wie beim offiziellen Katalog (`katalog.json` der Registry). Wie ein Katalog mit **eigenem Schlüssel** behandelt wird, steht [unten](#katalog-mit-eigenem-schlussel). **Katalog abrufen** fragt neben dem offiziellen Katalog alle **eingeschalteten** weiteren Kataloge ab – egal, ob der Abschnitt gerade auf- oder zugeklappt ist; ihre Pakete tragen die Adresse als Kennzeichen. Willst du eine Quelle nicht mehr nutzen, schalte sie mit ihrem Schalter ab oder entferne sie (mit Rückfrage). Ohne weitere Quellen gibt es nur den offiziellen Katalog.
- Ein **einzelnes Paket als Datei hochladen**, z. B. ein eigenes zum Testen (`.zip` im Format der Registry, z. B. der Paketordner gepackt, höchstens 128 MB). Ablago prüft es genauso wie ein Katalogpaket, nur ohne Prüfsumme aus dem Katalog, und zeigt die Vorschau.

!!! warning "Nicht vom Ablago-Projekt geprüft"
    Pakete aus einer anderen Quelle als dem offiziellen Katalog hat niemand vom Ablago-Projekt angesehen. Vor der Installation zeigt Ablago deshalb deutlich die Herkunft, und du musst ausdrücklich bestätigen, dass du weißt, woher das Paket stammt.

Die Liste der installierten Pakete zeigt bei jedem die **Herkunft**: „offizieller Katalog“, die Katalogadresse oder „hochgeladen von … am …“. **Updates sucht Ablago nur in der Quelle, aus der das Paket stammt.** Ein hochgeladenes Paket aktualisierst du, indem du eine höhere Version hochlädst; dann gelten dieselben Regeln wie bei jedem Update (nur ergänzen). Ist die Quelle eines Pakets abgeschaltet oder entfernt, gibt es dafür keine Updates.

Lädst du ein einzelnes Paket hoch, dessen Prüfsumme genau so im (schon abgerufenen) offiziellen Katalog steht, zeigt die Vorschau „entspricht Katalogversion …“. Die Herkunft bestätigst du trotzdem, wie bei jedem hochgeladenen Paket.

Das Protokoll vermerkt, wer welche Quelle hinzugefügt, abgeschaltet oder entfernt und wer welches Paket hochgeladen hat.

### Katalog mit eigenem Schlüssel { #katalog-mit-eigenem-schlussel }

Ein weiterer Katalog kann einen **eigenen Schlüssel** haben (Datei `katalog.schluessel` neben `katalog.json`; wie ein Anbieter das einrichtet, steht im [Entwicklerhandbuch](https://help.ablago.app/entwickler/aktuell/pakete/#eigener-katalog-mit-eigenem-schluessel)). Ablago geht damit um wie SSH beim ersten Kontakt:

1. **Hinzufügen:** Hat der Katalog einen Schlüssel, zeigt Ablago dessen **Fingerabdruck** – 64 Zeichen in Vierergruppen, z. B. `3f9a 0c12 …`. Vergleiche ihn mit dem, den der Anbieter auf seiner Webseite nennt. Erst wenn du **Fingerabdruck stimmt** klickst, merkt sich Ablago den Schlüssel. Stimmt auch nur ein Zeichen nicht, klicke **Abbrechen**.
2. **Danach** muss jeder Abruf dieses Katalogs gültig signiert sein; dafür fragt Ablago beim Installieren nicht mehr nach der Herkunft. Fehlt die Signatur oder passt sie nicht, nimmt Ablago den Katalog nicht und vermerkt es im Protokoll.
3. **Geordneter Schlüsselwechsel:** Hat der Anbieter seinen neuen Schlüssel mit dem alten signiert, übernimmt Ablago ihn selbst. Die Vorschau zeigt einen Hinweis, das Protokoll den Wechsel.
4. **Schlüssel geändert ohne diesen Nachweis:** Ablago **sperrt** den Katalog. In der Liste der Quellen steht „Gesperrt seit …“ mit dem neuen Fingerabdruck, und das Protokoll vermerkt es. Pakete daraus lassen sich nicht installieren oder aktualisieren.

**Was tun bei einem gesperrten Katalog?**

- Frag beim Anbieter nach (nicht über einen Link aus dem Katalog selbst), ob er den Schlüssel wirklich gewechselt hat, und vergleiche den neuen Fingerabdruck mit seiner Webseite.
- Stimmt er, klicke bei der Quelle **Schlüssel prüfen …** und bestätige den Fingerabdruck. Die Sperre ist dann aufgehoben.
- Stimmt er nicht oder erreichst du den Anbieter nicht: Schalte die Quelle ab oder entferne sie. Schon installierte Pakete bleiben, bekommen aber keine Updates mehr.

Ein Katalog **ohne** Schlüssel funktioniert wie bisher: Bei jeder Installation bestätigst du die Herkunft. Veröffentlicht der Anbieter später einen Schlüssel, übernimmst du ihn mit **Schlüssel prüfen …**.

## Pakete ohne Internet installieren

Kommt dein Ablago nicht ins Internet, holst du mehrere Pakete auf einmal als **Sammeldatei**:

1. Öffne an einem Gerät mit Internet die Seite **[Pakete ohne Internet](https://catalog.ablago.app/sammeldatei.html)** des Katalogs. Am schnellsten über **Werkbank → Pakete → Ohne Internet …** und den Link dort – dann ist die Version deines Ablago schon eingetragen. Wie bei [Im Katalog ansehen](#im-katalog-ansehen) steht sie nur im **Fragment** der Adresse (`…/sammeldatei.html#dms=0.147.0`): Der Browser schickt sie an keinen Server, die Seite merkt sie sich nur in deinem Browser und entfernt das Fragment gleich wieder aus der Adresse.
2. Kreuze die Pakete an. Die **Ablago-Version** bestimmt, welche Paketversionen passen (Vorgabe: die Version, die sich dein Browser gemerkt hat, sonst die neueste). **Abhängigkeiten** wie „Basis“ kommen automatisch mit und sind mit „kommt mit – gebraucht von …“ markiert. Texterkennung und Benachrichtigungen sind vorausgewählt.
3. **Sammeldatei herunterladen.** Die Seite holt die Pakete aus dem Katalog, prüft jedes gegen seine Prüfsumme und packt sie zusammen – mit einer Kopie des signierten Katalogs. Sie zeigt den **SHA-256** der fertigen Datei.
4. Bring die Datei zu Ablago (USB-Stick, Netzlaufwerk) und lade sie unter **Werkbank → Pakete → Ohne Internet …** hoch – oder im [Einrichtungsassistenten](installation.md#pakete-dazuholen), wenn der Katalog dort nicht erreichbar ist. Das ist die einzige Stelle für Sammeldateien; ein einzelnes Paket lädst du im [Expertenmodus](#expertenmodus-weitere-kataloge-und-hochladen) hoch.
5. Ablago zeigt den Inhalt: je Paket die Version und ob es **neu**, ein **Update**, **schon installiert** oder **älter als installiert** ist und ob es zur Ablago-Version passt. Ergänzungen (z. B. Zusatzsprachen) stehen unter ihrem Paket. Enthält die Datei den signierten Katalog, steht dort **Herkunft: aus dem offiziellen Katalog vom …**; sonst bestätigst du im Ablauf einmal, dass du weißt, woher die Datei stammt. Abwählen kannst du jedes Paket, das kein anderes gewähltes braucht. Danach geht es weiter wie unter [Mehrere Pakete in einem Schritt](#mehrere-pakete-in-einem-schritt-installieren): eine Rechte-Bestätigung, Namen nur bei Konflikten, Beispiele, Einstellungen, ein Knopf.

### Wie Ablago einer Sammeldatei traut { #wie-das-dms-einer-sammeldatei-traut }

Die Sammeldatei ist ein ZIP mit dem Verzeichnis `sammeldatei.json` (je Paket Id, Version, Größe und SHA-256), einer kurzen `LIESMICH.txt`, den Paket-Archiven aus dem Katalog, Byte für Byte unverändert, und – bei Sammeldateien aus dem signierten Katalog – einer Kopie von `katalog.json` mit `katalog.sig`. Ablago nimmt sie **nur ganz oder gar nicht** an:

- Jedes Archiv muss genau die **Größe und Prüfsumme (SHA-256)** aus dem Verzeichnis haben. Hat Ablago den offiziellen Katalog in dieser Sitzung schon abgerufen, muss die Prüfsumme **auch zum Katalog** passen – sonst lehnt es die Datei ab.
- Es dürfen **keine anderen Dateien** darin liegen; Dateinamen mit `..` oder `/` am Anfang, verschlüsselte Einträge und doppelte Namen lehnt es ab.
- **Grenzen gegen ZIP-Bomben:** höchstens 256 MB je Sammeldatei, 50 Pakete, 128 MB je Paket-Archiv, entpackt 20 MB je Paket (plus 128 MB für Code) und 512 MB für alle Pakete zusammen. Ein großes Paket braucht beim Installieren etwa doppelt so viel Arbeitsspeicher, wie es groß ist. Ablago entpackt nie mehr, als im Archiv angegeben ist.
- Jedes Paket durchläuft **dieselben Prüfungen wie ein einzeln hochgeladenes**; Id und Version im Paket müssen zum Verzeichnis passen. Ist eins ungültig, wird nichts übernommen.
- Enthält die Datei den **signierten Katalog**, prüft Ablago die Signatur – ohne Internet – und vergleicht jedes Archiv mit der Prüfsumme darin. Passt eines nicht dazu, lehnt es die ganze Datei ab.

**Mit gültig signiertem Katalog**, in dem jedes Archiv mit seiner Prüfsumme steht, zeigt Ablago „aus dem offiziellen Katalog vom …, signiert vom Ablago-Projekt“, und du musst die Herkunft **nicht bestätigen**. Ist der Katalogstand älter als **90 Tage**, weist Ablago darauf hin: Neuere Paketversionen fehlen darin vielleicht – stell bei Gelegenheit eine neue Sammeldatei zusammen. Steht ein Paket nicht im signierten Katalog, nennt Ablago es; für dieses bestätigst du die Herkunft wie bisher.

**Ohne Signatur** (ältere Sammeldateien) oder mit **ungültiger Signatur** beweisen die Prüfsummen nur, dass die Datei vollständig und seit dem Zusammenstellen **unverändert** ist – nicht, **wer** sie zusammengestellt hat. Dann gilt sie wie ein hochgeladenes Paket als „nicht vom Ablago-Projekt geprüft“: Du bestätigst die Herkunft. Eine ungültige Signatur steht außerdem im Protokoll. In jedem Fall tragen die installierten Pakete als Herkunft „hochgeladen von … am …“. Vergleiche bei Zweifel den SHA-256, den Ablago nach dem Hochladen zeigt, mit dem auf der Katalog-Seite. Updates dieser Pakete holst du mit einer neuen Sammeldatei; Pakete, die aus dem Katalog installiert sind, aktualisiert eine Sammeldatei nicht.

## Paket aus deinem Ablago erstellen { #paket-aus-deinem-dms-erstellen }

Hast du dir eigene Mappentypen und Ansichten gebaut – etwa für Verträge mit Zahlungen –, nimmst du sie als Paket in eine andere Ablage mit, etwa zu einer anderen Familie oder in einen anderen Betrieb, ohne YAML von Hand zu schreiben. Unter **Werkbank → Pakete → Paket erstellen** führt dich ein Assistent in vier Schritten – **Auswählen · Prüfen · Angaben · Erstellen**; unten stehen **Zurück** und **Weiter**, am Ende **Paket erstellen** und **Erstellen und als ZIP herunterladen**.

Hast du schon Pakete erstellt, fragt der erste Schritt zuerst: **Neues Paket** (ohne Auswahl, ohne Angaben) oder **Neue Version von …** (übernimmt Auswahl und Angaben eines früheren Pakets und schlägt die nächste Version vor; Mappentypen und Ansichten, die es nicht mehr gibt, fallen mit Hinweis weg, eigene Typen, die du seitdem angelegt hast, nimmst du selbst dazu).

1. **Auswählen** – Mappentypen, Ansichten und **Wortlisten** (deine eigenen Gruppen aus Werkbank → Gleichbedeutende Wörter) mit Haken, oben eine Suche. Wortlisten aus installierten Paketen stehen ausgegraut da und kommen nicht mit; ein Paket nur mit Wortlisten geht auch (beim Empfänger unter „aus Paketen“). Optional **Beispiel-Mappen**: Ohne Auswahl enthält das Paket keine einzige Mappe. Wählst du Mappen der gewählten Typen aus, kommen ihre Feldwerte als Beispiele mit – nimm nur Mappen mit erfundenen Daten, z. B. Lasttest-Mappen. Mit dem Haken **Mit ihren Dokumenten** kommen auch die Dokumente dieser Mappen mit (nur PDF, PNG und JPEG, unter `inhalt/beispiele/`) – nimm dafür nur Dokumente mit erfundenen Inhalten, nie echte Rechnungen, Verträge oder Briefe.
    **Automatisierungen:** Deine eigenen Automatisierungen aus Werkbank → Automatisierungen stehen mit Haken da und kommen als `inhalt/automatisierungen.yaml` mit – beim Empfänger zuerst **aus**, er schaltet sie beim Installieren an. Ihre Mappentypen müssen mitkommen oder aus einem Paket stammen. Feste Personen und Rollen kommen nie mit: Aufgaben gehen dort an die Person, die die Mappe angelegt hat (die Prüfung sagt es). Werkbank-Karten, Karten nach außen, „Aufruf von außen“, Ansichten in Bedingungen und feste Mappen in „Feld ändern“ gehören zu deiner Ablage – die Prüfung nennt sie als Problem.
2. **Prüfen** – Ablago prüft automatisch und sagt, was es daraus macht:
    - **Aus einem Paket:** Ein Mappentyp oder eine Ansicht, die ein installiertes Paket mitgebracht hat (etwa „Organisation“ aus *Basis*), wird **nicht kopiert**, sondern als **Abhängigkeit** eingetragen, z. B. `basis: ">=1.1.0"` mit der hier installierten Version. Hast du so einen Typ hier nachträglich geändert, weist Ablago darauf hin: Deine Änderungen gehören nicht zu deinem Paket – lege dafür einen eigenen Typ an. Am Typ steht dann **„geändert“** mit einer Kurzfassung (z. B. „+2 Felder · 1 Feld geändert“); aufgeklappt siehst du jedes Feld und Register, das vom Stand des Pakets abweicht. Speichern ohne Änderung zählt nicht. Bei Paketen, die vor dieser Version installiert wurden, kennt Ablago die Einzelheiten erst nach dem nächsten Update des Pakets.
    - **Benutzer, Rolle:** Verweise darauf werden zu `dms:benutzer` und `dms:rolle` – die bringt jede Ablago-Installation mit.
    - **Ablageort:** Verweise darauf werden zu `basis:ablageort` mit der Abhängigkeit `basis: ">=1.6.0"` – auch, wenn deine Ablage noch den früheren Ablageort von Ablago hat.
    - **Nicht gewählt:** Verweist ein gewählter Typ (Feld, Verknüpfungsregister) auf einen **eigenen** Typ, den du nicht gewählt hast, steht er unter „Nicht gewählt, aber gebraucht“ mit **Mit aufnehmen**. So lange geht der Export nicht. Eine Ansicht, deren Elternansicht fehlt, kommt auf die oberste Ebene.
    - **Nur Ansichten** darfst du ausdrücklich exportieren – etwa Ansichten für jemanden, der die Mappentypen schon hat. Zeigt eine Ansicht auf einen eigenen Typ, der nicht ins Paket kommt, sagt die Prüfung „Vorsicht“ und bietet **Mit aufnehmen** an; der Export geht trotzdem. Der Typ bleibt über seine Kennung in der Ansicht. Beim Empfänger ordnet Ablago ihn dem Typ mit derselben Kennung zu; gibt es ihn dort nicht, wird die Ansicht übersprungen und die Vorschau sagt es vorher – der Rest des Pakets wird installiert. Kommt der Typ aus einem Paket, steht er als Abhängigkeit in der Prüfung.
    - **Was nicht ins Paket passt**, nennt die Prüfung als Hinweis: weitere Trefferlisten (nur die Standard-Trefferliste kommt mit), Berechtigungen, Nummernkreise an Feldern, Bedingungen auf Anzahlen, Favoriten oder Fristen und alles, was auf bestimmte Mappen oder Benutzer dieser Installation zeigt. Der [Archivmodus](archiv.md#archivmodus-aus-einem-paket) kommt mit – beim Empfänger als Vorgabe für den neu angelegten Mappentyp.
3. **Angaben** – Name, Id (Kleinbuchstaben, Ziffern und `_`, wird aus dem Namen vorgeschlagen), Beschreibung (ein, zwei Sätze, daraus wird auch die README), Autor und optional dein GitHub-Name. Unter „Was ist neu“ steht, was ins CHANGELOG kommt. Dazu:
    - **Version** – du wählst sie, statt sie zu tippen. Ein neues Paket beginnt mit **1.0.0**. Für jede weitere Version wählst du die Art der Änderung: **Kleine Korrektur** (z. B. 1.0.1 – Texte, Beschreibungen), **Neue Inhalte** (z. B. 1.1.0 – neue Felder, Ansichten, Mappentypen) oder **Größere Änderung** (z. B. 2.0.0 – Felder entfernt oder umgebaut). Ablago schlägt die Art vor, wenn es sie erkennt, und sagt warum. Eine Version, die nicht höher ist als die zuletzt weitergegebene, gibt es nicht zur Auswahl – sonst erkennt der Empfänger kein Update. Hast du das Paket auf einem anderen Gerät erstellt, nimm **Letzte Version des Pakets hochladen**: Ablago liest daraus nur Id, Name und Version und zählt von dort weiter.
    - **Nötige Ablago-Version** – Ablago ermittelt die **Mindestversion** aus dem, was das Paket nutzt (z. B. Feldformate ab 0.121.0), und schlägt sie vor. Zur Auswahl stehen die Versionen von dort bis zu deiner eigenen („nur ab meiner Version“); niedriger geht nicht. Gespeichert wird immer `>=X.Y.0`.
    - **Lizenz** – drei Wege: eine **freie Lizenz** aus der Liste (Vorgabe Apache-2.0 wie Ablago selbst; tippe Kürzel oder Name, z. B. „apa“ oder „gnu“, die Liste ist alphabetisch, je Lizenz ein Satz, was sie verlangt), eine **eigene Lizenz** (Name und Text, z. B. für Pakete, die ein IT-Dienstleister nur an seine Kunden gibt – der Text kommt als LICENSE ins Paket) oder **keine Lizenz** (dann bleiben alle Rechte bei dir). Mit eigener oder ohne Lizenz lässt sich das Paket überall installieren, kommt aber nicht in den offiziellen Katalog – dort gelten nur freie Lizenzen. Die Installations-Vorschau zeigt die Lizenz immer an, bei eigener oder fehlender mit Hinweis.
    - **Stufe „Alles“** (unter **Werkbank → Werkbank anpassen**): Version und Ablago-Version gehen dann auch von Hand – Ablago prüft trotzdem, dass die Version höher ist und die Mindestversion reicht. Für ein Paket, das noch nicht fertig ist, gibt es dort außerdem 0.1.0.
4. **Erstellen** – Ablago prüft das fertige Archiv genauso wie beim Hochladen. **Paket erstellen** legt es dann an: Es steht unter **Werkbank → Pakete → Installiert** mit dem Zeichen **selbst erstellt**. **Erstellen und als ZIP herunterladen** gibt dir zusätzlich gleich die Datei `<id>-<version>.zip` (Format der Registry mit `manifest.yaml`, `inhalt/…`, README, CHANGELOG, LICENSE).

In der anderen Ablago-Installation installierst du zuerst die Abhängigkeiten (z. B. *Basis* aus dem Katalog) und lädst die Datei dann unter **Expertenmodus → Paket hochladen** hoch.

**Selbst erstellte Pakete** zeigt die Paketverwaltung unter **Installiert** mit dem Zeichen **selbst erstellt** und der zuletzt erstellten Version. Ein Klick zeigt, was damals erstellt wurde – Mappentypen, Ansichten, Beispiele, Angaben, Version und Datum –, und markiert Mappentypen, die du seitdem geändert hast. Dort gibt es:

- **Neue Version erstellen** – öffnet „Paket erstellen“ mit dieser Auswahl und schlägt die nächste Version vor,
- **Als ZIP herunterladen** – jede gespeicherte Version genau so, wie sie erstellt wurde (die letzten zehn, je bis 5 MB; sie sind Teil der Sicherung),
- **Aus der Liste nehmen** – vergisst nur die Angaben und die gespeicherten Archive. Ein **Entfernen**, das Mappentypen oder Ansichten löscht, gibt es nicht: Sie sind das Original in diesem Ablago, bleiben eigene Typen und lassen sich wieder exportieren.

Updates aus einem Katalog gibt es für selbst erstellte Pakete nicht. Hat ein Katalog ein Paket mit derselben Id, weist die Paketverwaltung darauf hin.

**Nächste Version:** Ablago merkt sich Id, Version, Autor, Lizenz, Auswahl und die Felder jedes erstellten Pakets. Mit **Neue Version von …** schlägt der Assistent dieselbe Id mit höherer Version vor (Vorgabe nach der erkannten Art der Änderung). Lädt die andere Ablage die höhere Version hoch, **aktualisiert** ihr Ablago das Paket wie jedes Update: Es ergänzt neue Felder, Register und Ansichten und löscht nichts.

!!! note "Keine Daten im Paket"
    Ein Paket enthält nur den Aufbau – Mappentypen und Ansichten. Notizen, Benutzer und Passwörter kommen nie mit; aus ausdrücklich gewählten Beispiel-Mappen nur Feldwerte ohne Passwörter und – nur mit dem Haken **Mit ihren Dokumenten** – ihre Dokumente. Paket erstellen darf nur, wer den Bereich *Pakete* verwaltet; das Protokoll vermerkt jeden Export.

## Eigene Pakete

Ein selbst erstelltes Paket kannst du auch in die Registry einreichen. Wie ein Paket aufgebaut ist und wie es in den Katalog kommt, steht im [Entwicklerhandbuch](https://help.ablago.app/entwickler/aktuell/pakete/).
