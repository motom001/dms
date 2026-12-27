# Demo-Daten

Unter **Werkbank → Ablage aufbauen → Demo-Daten** lädst du stimmige, erfundene Unterlagen, mit denen du Ablago ausprobieren kannst, bevor du eigene ablegst. Der Bereich steht schon in der Stufe **Einsteiger** in der Leiste.

![Werkbank → Demo-Daten](bilder/werkbank-demodaten.png)

## Erst ansehen, dann abrufen { #abrufen }

Beim Öffnen sagt die Seite, was dich erwartet: Alle Familien, Firmen und Adressen sind erfunden, rund 550 Dokumente von sieben Personas, veröffentlicht auf GitHub im Projekt [dms-grundlagen](https://github.com/motom001/dms-grundlagen). Das Verzeichnis ist kleiner als 1 MB, eine Persona hat je nach Umfang etwa 2 bis 10 MB, und du kannst alles jederzeit [wieder entfernen](#wieder-entfernen). Wie die Unterlagen aussehen, zeigt die Hilfe unter [Demo-Daten](https://help.ablago.app/demodaten/ausprobieren/).

Ins Internet geht Ablago erst, wenn du auf **Verfügbare Demo-Daten abrufen** klickst. Von selbst ruft es das Verzeichnis beim Öffnen nur ab, wenn du unter [**Was Ablago darf**](was-ablago-darf.md) Pakete mit Zugriff aufs Internet erlaubst und Ablago alles von selbst erledigen darf.

## Personas und Lebensläufe

Die Demo-Daten erzählen vom Alltag erfundener Menschen, zum Beispiel Lena mit ihrer Familie in einer Mietwohnung, Petra, die sich um ihre Mutter kümmert, oder die Tischlerei Brandt. Jede **Persona** hat eine Karte mit einem Satz, wer das ist, und der Zahl der Dokumente. Aufgeklappt zeigt sie ihre **Lebensläufe**, etwa „Handyvertrag“ oder „Waschmaschine“: ein Stück Geschichte mit den Briefen, Rechnungen und E-Mails, die dazu gehören.

Du wählst eine oder mehrere Personas oder nur einzelne Lebensläufe. Eine ganze Persona schließt ihre Lebensläufe ein.

## Was beim Laden passiert

- **Pakete kommen mit.** Bevor du lädst, steht da, welche Pakete Ablago dafür installiert, mit allem, was sie brauchen. Eine eigene Wahl gibt es nicht, wie beim [Installieren von Paketen](pakete.md). Es gilt die Grenze aus **Was darf Ablago?**: Was darüber liegt, nennt die Seite, und die Mappen dazu fehlen dann.
- **Mappen.** Ablago legt die Mappen an, die der Lebenslauf nennt: Personen, Organisationen, Verträge, Versicherungen und so weiter. Gibt es eine Organisation mit demselben Namen schon, nimmt Ablago die vorhandene.
- **Dokumente.** Die Briefe, Rechnungen und E-Mails liegen danach fertig in ihren Mappen. In eine Mappe, die es vorher schon gab, legt Ablago nichts Erfundenes; solche Unterlagen kommen in **Neue Post**.
- **Neue Post.** Je Persona oder Lebenslauf bleiben die neuesten paar Unterlagen in **Neue Post**, dazu ein Werbebrief. Öffnest du eine, steht die richtige Mappe schon als Vorschlag da („die Lösung aus den Demo-Daten“). So übst du das Zuordnen, wie später mit deiner eigenen Post.
- **Still.** Die Demo-Daten lösen keine Automatisierungen und keine Benachrichtigungen aus.
- **Geprüft.** Ablago holt die ZIP-Datei aus dem neuesten Release und prüft ihre Prüfsumme. Stimmt sie nicht, legt Ablago nichts an.

Solange Demo-Daten da sind, erinnern die [Übersicht](uebersicht.md) und ein Hinweis über **Neue Post** daran, mit einem Knopf zu dieser Seite.

## Ohne Internet

**Ohne Internet: ZIP-Datei hochladen** steht von Anfang an auf der Seite, auch bevor du etwas abrufst oder wenn Ablago das Verzeichnis nicht erreicht. Du lädst die ZIP-Datei einer Persona oder eines Lebenslaufs auf einem anderen Gerät herunter (Link auf der Seite) und wählst sie dort aus. **Prüfen** zeigt, welche Pakete mitkommen, **Demo-Daten laden** legt alles an. Pakete lassen sich ohne Internet nur installieren, wenn der Katalog erreichbar ist; was schon installiert ist, reicht für die passenden Mappen.

## E-Mail ausprobieren

Unter **E-Mail ausprobieren** liegt eine Beispiel-E-Mail (`.eml`) zum Herunterladen. Ziehe sie, oder eine E-Mail aus Outlook oder Thunderbird, ins Ablago-Fenster: Ablago legt sie als Post an, mit ihren Anhängen.

## Wieder entfernen

**Demo-Daten entfernen** nimmt nach einer Rückfrage alle **unveränderten** Demo-Mappen und die Post, die noch unberührt in Neue Post liegt, samt Dokumenten endgültig weg, ohne Papierkorb, mit Eintrag im Löschprotokoll. **Deine eigenen Daten bleiben unberührt.** Was du geändert hast, bleibt ebenfalls und wird in der Meldung genannt, samt den Mappen, auf die es oder eine eigene Mappe verweist. Werte, die ein Paket berechnet, etwa „Kündigen bis“, zählen nicht als Änderung.

Beispiel-Mappen aus Paketen, die eine frühere Version als „Beispiel-Ablage“ angelegt hat, zeigt die Seite in einem eigenen Abschnitt, ebenfalls zum Entfernen.

## Im Einrichtungsassistenten

Der Assistent fragt nicht nach Demo-Daten, und von selbst kommen keine. Nur wenn eine [Einrichtungsdatei](einrichtungsdatei.md) sie verlangt, lädt Ablago gleich nach den Paketen Lenas Unterlagen. Klappt das nicht, etwa ohne Internet, steht der Grund an der Stufe und die Einrichtung geht weiter; laden lassen sich die Demo-Daten später hier.

## Herkunft

Die Demo-Daten kommen aus dem öffentlichen Repository [dms-grundlagen](https://github.com/motom001/dms-grundlagen) und stehen unter der Lizenz CC BY 4.0. Alle Personen, Firmen und Adressen sind erfunden.

!!! info "Demo-Daten oder Lasttest-Daten?"
    Die Demo-Daten sind zum **Ausprobieren**: stimmige Unterlagen, wie sie im Leben vorkommen. Für Messungen mit vielen tausend Mappen legt der [Lasttest](lasttest.md#lasttest-daten) eigene Lasttest-Daten an.
