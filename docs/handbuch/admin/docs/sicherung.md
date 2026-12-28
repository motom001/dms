# Sicherung

Wie du eine Sicherung wieder einspielst und wie Ablago sie wöchentlich probeweise einspielt, steht unter [Wiederherstellen](wiederherstellen.md).

Unter **Werkbank → Sicherung** legt Ablago Sicherungen selbst an: die ganze Datenbank und alle Dateien zum **selben Zeitpunkt**, verschlüsselt, ohne dass jemand aufhören muss zu arbeiten.

Eine Sicherung spielst du mit Ablago wieder ein. Möchtest du deine Unterlagen zusätzlich so haben, dass du sie **auch ohne Ablago** lesen kannst – etwa zum Mitnehmen in ein anderes Programm –, nimm den [Vollexport](export.md) in offenen Formaten.

Sicherst du deinen Server ohnehin per Snapshot (NAS, virtuelle Maschine), steht unter [Sichern mit Snapshots](snapshots.md), was dabei zusammengehört und wie du den Schlüssel behandelst.

![Sicherung in der Werkbank](bilder/werkbank-sicherung.png)

## Was eine Sicherung enthält

Jede Sicherung besteht aus zwei Dateien im Sicherungsordner, z. B.:

| Datei | Inhalt |
| --- | --- |
| `2026-10-29_0200-automatisch.dms-sicherung` | Datenbank und alle Dateien (Dokumente, [umgewandelte Fassungen](texterkennung.md#andere-dateitypen), Logos, Bilder gemeldeter Fehler), gepackt und **verschlüsselt** |
| `2026-10-29_0200-automatisch.json` | Metadaten, lesbar: Ablage-Id (Feld `haushaltId`), Versionen (Ablago, Datenbank-Stand, PostgreSQL, Node.js, Betriebssystem, Architektur), Art, Beginn und Dauer, Anzahl Mappen, Dokumente, Benutzer und umgewandelter Fassungen (Feld `anzahl.fassungen`), Größen, Verschlüsselung mit Fingerabdruck des Schlüssels und die **SHA-256-Prüfsumme** der Sicherungsdatei |

- Verschlüsselt wird mit AES-256-GCM. Der Schlüssel dafür wird aus dem Schlüssel unter **Werkbank → [Verschlüsselung](verschluesselung.md)** abgeleitet – derselbe wie für Passwortfelder. **Ohne diesen Schlüssel ist eine Sicherung nicht lesbar.** Er steht nie in der Sicherung, nur in der Schlüsseldatei und auf dem [Notfallblatt](verschluesselung.md#notfallblatt).
- Die **installierten Pakete samt ihrem Code** gehören dazu – mit ihren Einstellungen, Systemkonten, bestätigten Rechten und Sprachpaketen. Nach einer Wiederherstellung laufen sie ohne Neuinstallation und ohne Zugriff auf den Katalog weiter (siehe [Wiederherstellen ohne Internet](wiederherstellen.md#ohne-internet)).
- Angemeldete Sitzungen gehören nicht dazu: Nach einer Wiederherstellung meldet sich jeder neu an.
- Die **umgewandelten Fassungen** von Paketen (z. B. ein TIFF-Scan als PDF, siehe [Andere Dateitypen](texterkennung.md#andere-dateitypen)) gehören **dazu**, mit der Angabe, welches Paket sie erzeugt hat. Nach einer Wiederherstellung sind Fassung, Volltext und Vorschau so da wie vorher – auch wenn das Paket nicht mehr installiert ist oder eine neuere Version heute anders umwandeln würde.
- Die **Archivfassungen (PDF/A)** von Paketen (siehe [Archivfassung](texterkennung.md#archivfassung-pdfa)) gehören ebenso dazu, mit Stand und den Wortpositionen der Texterkennung. Die Metadaten nennen ihre Zahl (`anzahl.archivfassungen`); die Probe-Wiederherstellung prüft jede gegen ihren Prüfwert.
- Die **Vorschaubilder** der Dokumente gehören nicht dazu – sie entstehen nach einer Wiederherstellung von selbst neu (aus der Datei bzw. der Fassung), und nichts verweist auf sie. Der Grundsatz: Im Zweifel kommt etwas in die Sicherung; draußen bleibt nur, was sich jederzeit gleich neu erzeugen lässt.
- Die Datenbank liest Ablago selbst – unabhängig von der PostgreSQL-Version. Eine Sicherung taugt deshalb auch für den Wechsel auf eine neue Hauptversion von PostgreSQL.
- Ein **Prüfwort** (ein bekanntes Wort, verschlüsselt in der Datenbank) zeigt nach einer Wiederherstellung, ob der richtige Schlüssel greift.

Ohne Schlüssel lässt sich keine Sicherung anlegen; die Seite weist dann auf die Verschlüsselung hin.

## Jetzt sichern

Die Seite ist in Abschnitte gegliedert, die Leiste oben springt dorthin: **Stand**, die Sicherungen, die Probe-Wiederherstellung, der Zeitplan, der Speicherplatz, der Speicherort, **Außer Haus** und das Wiederherstellen.

Im Abschnitt **Stand** steht oben in einer Zeile: letzte Sicherung, Anzahl und Größe der Sicherungen, nächster Termin laut Zeitplan, freier Platz und, falls eingerichtet, die letzte Kopie außer Haus. Zum Notfallblatt steht dort nichts: Es gehört zur [Verschlüsselung](verschluesselung.md#notfallblatt), dort steht auch, wann es zuletzt heruntergeladen wurde.

**Jetzt sichern** startet eine Sicherung im Hintergrund, mit Fortschritt. Du kannst die Seite verlassen; dauert sie länger, [sagt Ablago dir Bescheid, wenn sie fertig ist](uebersicht.md#auftrag-fertig). Ist weniger Platz frei als der [Mindest-Speicherplatz](#zeitplan-und-aufbewahrung), beginnt keine Sicherung. Außerdem schätzt Ablago die Größe der nächsten Sicherung (die letzte vollständige, sonst Dokumente und Datenbank heute): Bliebe danach weniger als der Mindest-Speicherplatz frei, lässt Ablago die Sicherung aus und meldet das in der Werkbank – Ablago und die Datenbank liegen meist auf demselben Speicher, eine volle Platte legte auch sie lahm.

**Wozu?** (freiwillig, höchstens 80 Zeichen): Gib einer Sicherung von Hand einen kurzen Namen, z. B. „Vor dem Entfernen von Rechnungen“. Er steht in der Liste unter der Art, beim [Zurückholen](wiederherstellen.md#auf-dem-laufenden-system) und im Protokoll. **Wozu? ändern** in der Zeile ändert oder leert ihn. Der Name gehört zur Sicherung: Er steht in ihren Metadaten (`.json`, Feld `wozu`) und verschlüsselt in der Sicherung selbst – er ist also auch nach einem Zurückholen und auf einem anderen Gerät noch da. Benannte Sicherungen zählen bei der Aufbewahrung wie alle anderen; von Hand angelegte räumt die Aufbewahrung ohnehin nicht weg. Automatische Sicherungen heißen „automatisch“; hat der Zeitplan eine verpasste nachgeholt, „automatisch · nachgeholt“. Die Meldung unter **Jetzt sichern** nennt die Sicherung, die gerade fertig wurde.

Die Liste zeigt alle Sicherungen im Ordner mit Zeitpunkt, Art, Größe und Inhalt. Je Zeile stehen **Herunterladen**, **Prüfen** und **Löschen**. [Herunterladen](#sicherung-herunterladen) holt eine Kopie auf deinen Rechner. **Prüfen** rechnet die Prüfsumme der Datei nach und vergleicht sie mit der aus den Metadaten – „unverändert“ heißt: Die Datei ist so, wie Ablago sie geschrieben hat. Passt der Schlüssel, entschlüsselt Ablago sie dabei auch einmal bis zum Ende; bei großen Sicherungen dauert das etwas. **Löschen** entfernt beide Dateien.

Im Container geht das auch ohne Browser mit dem [Befehl `dms`](konsole.md#betrieb): `dms sicherung` listet die Sicherungen, `dms sicherung jetzt` startet eine, `dms sicherung pruefen <name>` prüft eine.

### Mehrere Sicherungen löschen { #mehrere-loeschen }

Zum Aufräumen setzt du in der Liste die Haken vor den Sicherungen, die weg sollen, oder **Alle auswählen**. **Ausgewählte löschen (n)** fragt einmal für alle nach und nennt dabei Anzahl, Zeitraum und den Platz, der frei wird. Ablago löscht dann eine nach der anderen und zeigt den Fortschritt. Was sich nicht löschen ließ, bleibt ausgewählt und steht mit dem Grund über der Liste.

Keine Sicherung hat einen Sonderschutz, auch nicht die neueste: **Alle auswählen** wählt wirklich alle, und **Ausgewählte löschen** löscht alle gewählten. Der Schutz ist die Rückfrage – sind alle gewählt, sagt sie zusätzlich, dass danach lokal keine Sicherung mehr da ist. Gelöscht werden genau die gewählten: Entsteht währenddessen eine neue Sicherung, ist sie nicht dabei. Kopien [außer Haus](sicherung-ausser-haus.md) bleiben am Ziel und stehen weiter in der Liste. Willst du eine Sicherung sicher behalten, lade sie vorher [herunter](#sicherung-herunterladen).

Sicherungen, die es [nur noch außer Haus](sicherung-ausser-haus.md#nur-ausser-haus) gibt, haben ebenfalls einen Haken. Löschen lassen sie sich hier nicht – dafür steht neben **Ausgewählte löschen (n)** der Knopf **Aus der Liste nehmen (n)** (siehe [Aus der Liste nehmen](sicherung-ausser-haus.md#aus-der-liste-nehmen)). Sind beide Arten gewählt, nimmt jeder der beiden Knöpfe nur die, zu denen er passt; die Zahl dahinter sagt, wie viele das sind.

Über der Liste steht, was die [Aufbewahrung](#zeitplan-und-aufbewahrung) von selbst wegräumt, mit dem Link **Aufbewahrung ändern**. Ältere automatische Sicherungen musst du also nicht von Hand löschen.

## Sicherung herunterladen { #sicherung-herunterladen }

Für eine Kopie auf einem USB-Stick, bei Verwandten oder für den Umzug auf ein neues Gerät lädst du eine Sicherung direkt aus der Werkbank herunter – ohne an den Ordner im Container zu müssen.

1. In der Liste bei der gewünschten Sicherung **Herunterladen** wählen.
2. Liegt deine letzte Anmeldung mehr als 10 Minuten zurück, fragt Ablago erst dein Passwort (und den Code) oder einen Passkey ab – das Herunterladen ist eine [heikle Handlung](verwalten.md#frische-anmeldung).
3. Dein Browser lädt eine **ZIP** herunter. Ihr Name nennt Datum, Uhrzeit und Art, dazu das [Wozu?](#jetzt-sichern) und die Ablago-Version, z. B. `2026-10-29_0819-manuell-Vor-dem-Umzug-0.334.0.zip` – so findest du die richtige schon in der Dateiliste. Fortschritt, Abbrechen und Fortsetzen findest du bei den Downloads des Browsers. Auch mehrere GB gehen: Ablago liefert die ZIP als Strom, Stück für Stück.
4. Unter der Liste erscheint der Hinweis **„Zum Wiederherstellen brauchst du dein Notfallblatt (Schlüssel).“** mit Dateiname, Größe der Sicherung (auf das Byte genau) und **Prüfsumme (SHA-256)** der Sicherung. **Die eine ZIP genügt** – auch auf einem neuen Gerät (siehe [Neues NAS, alte Sicherung](wiederherstellen.md#neues-nas-alte-sicherung)). Getrennt aufbewahren musst du nur den Schlüssel vom Notfallblatt.

### Was in der ZIP steht { #was-in-der-zip-steht }

Die ZIP ist nur eine Hülle: Ablago legt sie nicht ab, sondern erzeugt sie beim Herunterladen. Im Sicherungsordner bleibt alles, wie es ist.

| Datei | Inhalt |
| --- | --- |
| `<name>.dms-sicherung` | die Sicherung, **verschlüsselt und unverändert**, genau wie im Sicherungsordner |
| `LIESMICH.txt` | für Menschen: Datum und Uhrzeit, Art und **Wozu?**, Ablago-Version, Anzahl Mappen und Dokumente, der **Fingerabdruck des Schlüssels** („Diesen Fingerabdruck findest du auf deinem Notfallblatt …“), der **Speicherplatz** zum Wiederherstellen, die Prüfsumme (SHA-256) und wie es weitergeht, mit Links ins Handbuch (in einer englischen Installation `README.txt`) |
| `angaben.json` | die Metadaten zum Einlesen, wie im Sicherungsordner, mit dem Platzbedarf – aber **ohne persönliche Angaben**: Wer die Sicherung angelegt hat (E-Mail-Adresse), steht nicht darin |

Die ZIP ist nicht verschlüsselt; `LIESMICH.txt` und `angaben.json` kann jeder lesen, der den Stick findet. Darum steht darin nichts Persönliches – die Ablage-Id, Anzahlen und Versionen schon. Die Sicherung selbst ist nicht noch einmal gepackt (sie ist es schon), die ZIP also kaum größer als die Sicherung; über 4 GB nutzt Ablago ZIP64, das alle gängigen Programme lesen.

Der **Speicherplatz** in `LIESMICH.txt` nennt die Größe der Sicherung und den Platz, den das Einspielen auf dem Zielgerät zusätzlich braucht: Dateien und Datenbank entpackt, dazu ein Puffer. So weißt du vorher, ob das neue NAS reicht.

Ohne Metadaten neben der Sicherung (etwa eine Sicherung, die du selbst in den Ordner gelegt hast) fehlt, was in `LIESMICH.txt` gehört. Dann lädt Ablago wie früher nur die Datei `<name>.dms-sicherung` herunter.

Gut zu wissen:

- Die Sicherung in der ZIP ist **verschlüsselt und unverändert**. Ohne den Schlüssel vom [Notfallblatt](verschluesselung.md#notfallblatt) kann niemand sie lesen – darum gehört das Notfallblatt nicht auf denselben Stick.
- Dürfen musst du den Bereich **Sicherung** im [Verwaltungsrecht](verwalten.md).
- Was in der Sicherungsdatei steht: vorn unverschlüsselt das Verfahren und der Fingerabdruck des Schlüssels, verschlüsselt die Inhaltsangabe (Ablage-Id, Datenbank-Stand, Zeitpunkt, Anzahlen, „Wozu?“), die Datenbank und die Dateien. Die Metadaten-Datei (`.json`) im Sicherungsordner fasst das lesbar zusammen und nennt dazu die Prüfsumme; zum Einspielen ist sie nicht nötig.
- Bricht der Download ab, setzt der Browser ihn fort, wo er aufgehört hat (HTTP-Range): Die ZIP ist bei jedem Abruf Byte für Byte dieselbe. Hast du dazwischen das **Wozu?** geändert, ist es eine andere ZIP, und der Download beginnt von vorn. Liegt die Anmeldung mehr als 10 Minuten zurück, wähle in der Werkbank erneut **Herunterladen**.
- Sicherungen, die es **nur noch außer Haus** gibt, stehen mit in der Liste; **Herunterladen** holt sie erst über das Paket des Ziels zurück (siehe [Sicherung außer Haus](sicherung-ausser-haus.md#nur-ausser-haus)).
- Jedes Herunterladen steht im [Protokoll](fehlersuche.md#protokoll), Modul *sicherung*: wer, wann, welche Sicherung (beim Fortsetzen mit der Stelle). Eine neue Datei legt Ablago dafür nicht an – weder im Sicherungs- noch im Export-Ordner.

### Kopie am Rechner prüfen { #kopie-prufen }

Die Prüfsumme gilt für die Sicherung **in** der ZIP. Am einfachsten prüft Ablago sie selbst: Beim [Wiederherstellen](wiederherstellen.md#neues-nas-alte-sicherung) aus der ZIP vergleicht es sie mit `angaben.json`, bevor es etwas einspielt. Von Hand entpackst du die ZIP und vergleichst die Prüfsumme der Datei `.dms-sicherung` mit der SHA-256 aus der Werkbank (oder aus `LIESMICH.txt`, `angaben.json` bzw. der `.json` im Sicherungsordner, Feld `sha256`). Stimmen beide überein, ist die Kopie unverändert:

| System | Befehl |
| --- | --- |
| Windows (PowerShell) | `Get-FileHash .\2026-10-29_0200-automatisch.dms-sicherung -Algorithm SHA256` |
| macOS | `shasum -a 256 2026-10-29_0200-automatisch.dms-sicherung` |
| Linux | `sha256sum 2026-10-29_0200-automatisch.dms-sicherung` |

Windows zeigt die Prüfsumme in Großbuchstaben – das macht keinen Unterschied.

## Zeitplan und Aufbewahrung

![Zeitplan und Aufbewahrung](bilder/werkbank-sicherung-zeitplan.png)

- **Automatische Sicherung** (Schalter) täglich oder wöchentlich zu einer Uhrzeit (z. B. täglich 02:00). Nach einer **Neueinrichtung** ist sie von Anfang an an (siehe [Erste Sicherung nach der Einrichtung](#erste-sicherung)); bestehende Installationen behalten ihre Einstellung. War Ablago zu der Zeit aus, sichert es, sobald es wieder läuft – aber nur am selben Tag. Eine verpasste Sicherung vom Vortag holt es nicht nach; es sichert erst wieder zum nächsten geplanten Termin. Mehr als eine automatische Sicherung am Tag gibt es nie. Eine nachgeholte Sicherung heißt in der Liste „automatisch · nachgeholt“. Gab es in den letzten 60 Minuten schon eine Sicherung (von Hand oder vor einer Wiederherstellung), entfällt das Nachholen – sie zählt für heute. Direkt nach einer [Wiederherstellung](wiederherstellen.md#angaben-zur-sicherung) holt Ablago nichts nach.
- Einschalten lässt sich der Zeitplan erst, wenn das **Notfallblatt** heruntergeladen ist – denn nur mit dem Schlüssel darauf lässt sich eine Sicherung öffnen. Bis dahin führt **Zum Notfallblatt** zur [Verschlüsselung](verschluesselung.md#notfallblatt).
- **Aufbewahrung** (bei einer Neueinrichtung **7 tägliche / 4 wöchentliche / 3 monatliche**, bei älteren Installationen ohne gespeicherten Zeitplan 7 / 4 / 12): Von den automatischen Sicherungen bleibt je Tag, je Woche und je Monat die neueste, so viele wie eingestellt; ältere entfernt Ablago nach jeder automatischen Sicherung. Von Hand angelegte Sicherungen bleiben, bis du sie löschst. Direkt unter den Zahlen steht der **Speicherbedarf** („Speicherbedarf: etwa 14 Sicherungen ≈ 1,6 GB“) – dieselbe Hochrechnung wie unter [Speicherplatz](#speicherplatz). Sie rechnet mit, während du die Zahlen änderst, noch vor dem Speichern.
- **Lokal nur die neueste behalten**: Statt der Aufbewahrung bleibt nur die neueste automatische Sicherung im Ordner – für knappen Platz, wenn eine [Kopie außer Haus](sicherung-ausser-haus.md) entsteht. Eine Sicherung, deren Kopie gerade läuft, bleibt stehen, bis sie angekommen ist (höchstens 2 Tage). „Lokal keine“ gibt es nicht. Wählbar ist der Haken erst, wenn eine Sicherung außer Haus eingerichtet ist und ihre letzte Kopie erfolgreich war. Fällt das Ziel weg (Paket entfernt oder ausgeschaltet), schlägt die Kopie fehl oder hängt sie mehr als 2 Tage hinterher, wirkt der Haken nicht: Ablago bewahrt ältere Sicherungen dann wieder nach der Aufbewahrung auf und weist darauf hin.
- **Mindest-Speicherplatz** (Standard 1 GB): Ist im Sicherungsordner weniger frei, beginnt keine Sicherung; das steht als Hinweis in der Werkbank und im Protokoll.
- Im aktiven [Wartungsmodus](wartungsmodus.md) pausiert die automatische Sicherung.

!!! note "Später"
    Sicherungen, die nur neue Dateien enthalten, sparen Platz, machen die Wiederherstellung aber zu einer Kette. Das kommt erst, wenn der Platz drückt.

## Speicherplatz

Die Seite zeigt, wie groß Dokumente und Datenbank heute sind, eine **Hochrechnung** für die gewählte Aufbewahrung (jede Sicherung ist vollständig; die Datenbank lässt sich gut packen, Dokumente kaum), wie viel die Sicherungen belegen und wie viel im Ordner frei ist. Wird es knapp – weniger frei als der Mindest-Speicherplatz oder als zwei weitere Sicherungen –, warnt sie. Unabhängig davon überwacht **Werkbank → [Systemzustand](speicherplatz.md)** alle Ordner von Ablago mit Warnschwelle und Grenze.

## Erste Sicherung nach der Einrichtung { #erste-sicherung }

Nach einer Neueinrichtung sichert Ablago von selbst. Der Abschluss des [Einrichtungsassistenten](installation.md#der-einrichtungsassistent) sagt es in einer Zeile: „Ablago sichert jede Nacht um 02:00 – ändern kannst du das in der Werkbank.“ Mit **Einrichtung abschließen** – das geht erst mit heruntergeladenem Notfallblatt – passiert dann:

1. Die automatische Sicherung ist an: täglich um 02:00, Aufbewahrung 7 / 4 / 3.
2. Ablago erstellt im Hintergrund gleich die **erste Sicherung** und stellt sie danach **probeweise wieder her** – in einem eigenen Bereich der Datenbank, der danach wieder verschwindet, auch wenn die Probe scheitert. Bei einer leeren Ablage dauert das Sekunden. Geprüft wird der ganze Weg: Ordner beschreibbar, Rechte, Verschlüsselung, Zurückholen.
3. **Werkbank → Sicherung** zeigt am Stand „Erste Sicherung und Probe erfolgreich“ mit Zeitpunkt. Die Übersicht der Werkbank nennt nur den nächsten Schritt: **Kopie außer Haus einrichten** – die erste Sicherung liegt auf demselben Gerät wie Ablago. Liegen die Sicherungen sogar auf derselben Platte wie die Dokumente, ist dieser Hinweis gelb.

Scheitert die erste Sicherung oder ihre Probe, steht in der Übersicht ein roter Hinweis mit Verweis auf **Werkbank → Sicherung**; dort steht die Ursache am Stand. Genau dafür ist der erste Lauf da: Behebe sie und sichere neu. Beide Läufe stehen wie jede Sicherung und Probe im [Protokoll](fehlersuche.md#protokoll), Modul *sicherung*. Bestehende Installationen ändern sich nicht.

## Hinweise bei Problemen

Die Übersicht der Werkbank zeigt einen Hinweis, wenn

- die letzte Sicherung **fehlgeschlagen** ist,
- die letzte erfolgreiche **älter als 2 Tage** ist (oder es noch keine gibt),
- das Notfallblatt fehlt, zu einem früheren Schlüssel gehört oder sein Notfallcode benutzt wurde (mit dem Knopf **Zum Notfallblatt**; dieser Hinweis steht auch oben auf dieser Seite),
- der Sicherungsordner kein eigenes Volume ist oder auf derselben Platte liegt wie die Dokumente (nach einer Neueinrichtung stattdessen: **Kopie außer Haus einrichten**, siehe [oben](#erste-sicherung)),
- der Platz für die nächste Sicherung voraussichtlich nicht reicht (sie wurde ausgelassen),
- die [Kopie außer Haus](sicherung-ausser-haus.md#anzeige-und-hinweise) fehlgeschlagen ist oder seit mehr als 2 Tagen keine neuere Sicherung dort ankam.

Schlägt eine Sicherung fehl, bekommen alle, die die Sicherung verwalten, eine E-Mail – auch ohne Zeitplan, etwa bei **Jetzt sichern**. Ist die letzte erfolgreiche Sicherung zu alt, kommt die E-Mail nur, wenn der Zeitplan an ist. Es kommt **eine** E-Mail je Vorfall (nicht stündlich) – sofern der [E-Mail-Versand](installation.md#e-mail-und-adresse) eingerichtet ist. Alles steht auch im [Protokoll](fehlersuche.md#protokoll), Modul *sicherung*.

## Speicherort

Der Sicherungsordner ist in den [Compose-Vorlagen](https://github.com/motom001/dms/tree/main/deploy) ein eigenes Volume – bei zwei Containern wie bei [dms-komplett](https://help.ablago.app/installieren/aktuell/komplett/):

```yaml
volumes:
  - /volume1/docker/dms/sicherung:/data/sicherung
```

Liegt er auf derselben Platte wie Datenbank und Dokumente, nützt die Sicherung nichts, wenn diese Platte ausfällt. Die Werkbank warnt, wenn sie das erkennt (gleiche Platte wie die Dokumente; die Platte der Datenbank sieht Ablago nicht). Halte dich an die **3-2-1-Regel**:

- **3 Kopien** deiner Daten: das laufende Ablago und zwei Sicherungen,
- auf **2 verschiedenen Medien**, z. B. NAS und USB-Platte,
- **1 Kopie außer Haus**, z. B. in der Cloud oder bei Verwandten.

Ablago schreibt nur in den Sicherungsordner. Weiterkopieren lässt du ihn vom NAS, zum Beispiel:

- **Synology:** *Hyper Backup* mit dem Ordner `docker/dms/sicherung` als Quelle, Ziel USB-Platte oder Cloud (C2, S3, …).
- **UGREEN, QNAP und andere:** die Sicherungs-App des NAS (z. B. *Hybrid Backup Sync*) oder eine Synchronisation auf eine USB-Platte.
- Alternativ den Sicherungsordner gleich auf eine zweite Platte des NAS legen (`/volume2/…`) und diese weiterkopieren.

Ohne Sicherungs-App – etwa auf einem Raspberry Pi oder einem gemieteten Server – bringt ein Paket wie **Sicherungsziel WebDAV** jede Sicherung selbst außer Haus und prüft sie dort, siehe [Sicherung außer Haus](sicherung-ausser-haus.md).

Da die Sicherungen verschlüsselt sind, dürfen sie auch in eine Cloud. Das [Notfallblatt](verschluesselung.md#notfallblatt) mit dem Schlüssel gehört **nicht** dorthin.

**Was unverschlüsselt ist und wo es liegt:** Vollexporte, „Meine Daten exportieren“ und Auskünfte nach Art. 15 sind unverschlüsselt. Sie liegen deshalb nicht im Sicherungsordner, sondern im eigenen [Export-Ordner](export.md#export-ordner) (`/data/export`, neben `files/`) und werden nach dem Herunterladen bzw. nach 7 Tagen gelöscht. Den Sicherungsordner kannst du also vollständig in die Cloud kopieren. Legst du den Export-Ordner selbst an einen anderen Ort, dann nie in den Sicherungsordner – die Werkbank warnt, wenn er dort liegt.

## Kopien, die niemand löschen kann { #schreibgeschuetzt }

Ablago kann nicht verhindern, dass jemand mit Zugang zum Server Dateien löscht oder verändert. Dagegen hilft eine Kopie auf Speicher, der das Löschen für eine festgelegte Zeit sperrt (oft *WORM*, *WriteOnce* oder *Object Lock* genannt). Im Betrieb ist das sinnvoll, im Haushalt reicht meist die Kopie außer Haus.

So richtest du es ein:

1. Ablago sichert wie gewohnt in seinen Sicherungsordner.
2. Das NAS oder deine Sicherungs-App **kopiert** die fertigen Sicherungen auf den gesperrten Speicher, etwa in einen WORM-Ordner des NAS oder in einen S3-Bucket mit Object Lock. Auch unveränderliche Snapshots des Sicherungsordners gehen.
3. Die Zugangsdaten dafür kennt Ablago nicht. Am besten verwaltet sie jemand anderes als die Person, die Ablago verwaltet.
4. Prüfe die Kopie nach dem Einrichten einmal: Lässt sie sich wirklich nicht löschen, und lässt sie sich [wiederherstellen](wiederherstellen.md)?

**Nicht auf gesperrten Speicher gehören die Datenbank und der Ordner `files`.** Die Datenbank ändert sich ständig, und in `files` muss Ablago löschen können: den Papierkorb, abgelaufene Mappen, Daten nach der DSGVO. Auch den Sicherungsordner selbst lässt du beschreibbar, sonst kann Ablago alte Sicherungen nicht aufräumen. Verweigert der Speicher das Löschen doch einmal, arbeitet Ablago weiter, lässt die Datei liegen und schreibt es ins [Protokoll](fehlersuche.md#protokoll).

!!! warning "Wähle die Sperrzeit bewusst"
    Was du in Ablago löschst, steckt noch in den gesperrten Kopien, bis deren Zeit abläuft. Gegen Erpressersoftware und Versehen reichen einige Wochen bis Monate. Sperrst du jahrelang, passt das oft nicht zu Löschpflichten nach der DSGVO. Nimm die Sperrzeit in dein [Löschkonzept](loeschkonzept.md) auf und frage im Zweifel deine Steuer- oder Rechtsberatung.

## Notfallblatt

Das Notfallblatt mit dem Schlüssel und dem Notfallcode steht nur unter **Werkbank → [Verschlüsselung](verschluesselung.md#notfallblatt)** – dort lädst du es herunter, und dort steht, was darauf steht und wie du es aufbewahrst. Auch wann es zuletzt heruntergeladen wurde, steht nur dort. Die Sicherung meldet sich erst, wenn es sie betrifft: Fehlt das Notfallblatt, gehört es zu einem früheren Schlüssel oder wurde sein Notfallcode benutzt, erscheint oben ein Hinweis mit dem Knopf **Zum Notfallblatt**.

Sicherungen mit einem früheren Schlüssel brauchen weiterhin das alte Notfallblatt – bewahre es auf, solange es solche Sicherungen gibt. In der Liste tragen sie den Hinweis „früherer Schlüssel“; mit **Sicherungen mit früherem Schlüssel löschen** entfernst du sie alle auf einmal. Die [Probe-Wiederherstellung](wiederherstellen.md#probe-wiederherstellung) braucht den aktuellen Schlüssel – Sicherungen mit früherem Schlüssel lassen sich nicht probeweise einspielen.

!!! tip "Für Selbstständige und Vermieter"
    Wie Sicherung, Historie und Berechtigungen zusammen eine geordnete Belegablage ergeben, beschreibt die [Vorlage für die Verfahrensdokumentation](verfahrensdokumentation.md).
