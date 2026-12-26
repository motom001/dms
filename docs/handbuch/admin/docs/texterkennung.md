# Texterkennung und Wartung

Damit die Suche auch den Text von Dokumenten findet, erzeugt Ablago zu jedem neuen Dokument einen **Volltext** – im Hintergrund, ohne dass jemand warten muss:

Die Einstellungen stehen unter **Werkbank → Pakete → Von Ablago mitgeliefert → Text aus PDF und Texterkennung** – zusammen mit der [Suche](suche.md) (Tippfehler, Wörterverzeichnis; die [gleichbedeutenden Wörter](suche.md#gleichbedeutende-worter) haben einen eigenen Bereich). Die [Archivfassung](#archivfassung-pdfa) und die [anderen Dateitypen](#andere-dateitypen) haben ihre eigene Seite daneben (*Archivfassung (PDF/A)*, *Umwandeln*), „Neue PDFs automatisch verkleinern“ steht bei *PDF bearbeiten* (siehe [Von Ablago mitgeliefert](pakete.md#von-ablago-mitgeliefert)). Die *Wartungsoperationen* stehen unter **Werkbank → Wartung und Fehlersuche → Wartung**.

--8<-- "ausgeblendet-schritt.md"

- **PDFs:** Ablago liest die vorhandene **Textebene** selbst (poppler) – sofort. PDFs, die ein Programm oder ein Scanner mit Text erzeugt hat, sind damit gleich durchsuchbar.
- **Scans und Fotos** (gescannte PDF-Seiten, JPEG, PNG) haben keine Textebene. Ihren Text erkennt das Paket **Texterkennung (Deutsch und Englisch)** (Kennung `texterkennung`) aus dem [Katalog](pakete.md). Es läuft auf deinem eigenen Gerät; kein Dokument geht dafür nach draußen.
- **Andere Dateien** (z. B. Word, Excel, TIFF) bekommen vorerst keinen Volltext.

## Texterkennung als Paket

Das Paket **Texterkennung** (Tesseract als WebAssembly im [Paket-Läufer](pakete.md)) übernimmt die Texterkennung. Es braucht dafür das Recht [Texterkennung übernehmen](pakete.md#recht-texterkennung). So läuft es:

1. Ablago liest bei PDFs die **Textebene** – sofort, ohne Wartezeit. Hat ein PDF Text, ist es gleich durchsuchbar.
2. Jedes Dokument meldet Ablago dem Paket (Ereignis [Volltext fertig](pakete.md#ereignis-volltext-fertig)) – auch, wenn es keinen Text gefunden hat.
3. Dokumente **ohne Text** (Scans, Fotos) – und PDFs, in denen neben Textseiten gescannte Seiten stecken – stehen auf **„wartet auf Texterkennung (Paket …)“**, bis das Paket den Volltext schreibt. Danach steht am Dokument „Texterkennung durch Paket …“. Bei langen Dokumenten zeigt das Paket dort, wie weit es ist (z. B. „Seite 20 von 64“).
4. Was das Paket erkennt (Sprache, Seiten aufrichten, ob es auch PDFs mit Text neu erkennt, Auflösung), stellst du **beim Paket** ein: **Werkbank → Pakete → Texterkennung → Einstellungen**.

Ohne Paket bleiben Scans und Fotos ohne Text („wartet auf Texterkennung – kein Paket installiert“); PDFs mit Text sind trotzdem durchsuchbar.

### Schlechter Text vom Scanner { #scannertext }

Viele Scanner schreiben ihren eigenen Text ins PDF, und der ist oft schlecht: „lhre“ statt „Ihre“, zerrissene Wörter, Zeichensalat aus Rand und Strichcode. Ablago prüft deshalb bei gescannten Seiten – ein Bild über die ganze Seite mit Text darüber –, wie gut dieser Text ist. Ist er schlecht, liest das Paket Texterkennung **nur diese Seiten** neu, und **der bessere Text bleibt**. Unter *Über dieses Dokument* steht dann „Text vom Scanner war schlecht, neu erkannt“ oder „neu erkannt, Text vom Scanner war besser“.

- PDFs aus Programmen und gut gelesene Scans behalten ihren Text.
- Du musst nichts einstellen. Alles geschieht auf deinem Gerät, ohne Sprachmodell.
- Was schon in **Neue Post** liegt, prüft Ablago einmal im Hintergrund. Einsortierte Dokumente bleiben, wie sie sind; einzelne liest *Neu erzeugen* am Dokument neu.
- Beurteilt werden deutsche und englische Texte. In anderen Sprachen erkennt Ablago nur Zeichensalat.
- Ohne das Paket bleibt der Text stehen, und am Dokument steht „Text vom Scanner schlecht“.

**Wie schnell?** Das Paket ist etwas langsamer als die frühere eingebaute Texterkennung, weil es als WebAssembly abgeschottet läuft: Auf einem Rechner mit 2 Kernen (amd64) brauchte es für 10 gescannte Seiten etwa 31–35 Sekunden, die eingebaute dort 25–26 Sekunden; eine einzelne Seite dauert vom Hochladen bis zum Text etwa 4–6 Sekunden. Erkannt hat es dabei genauso gut. Lange Dokumente erkennt es abschnittsweise, die Zeitgrenze des Paket-Läufers greift nicht. Mehr Messwerte stehen im README des Pakets.

![Werkbank → Pakete → Text aus PDF und Texterkennung](bilder/werkbank-texterkennung.png)

## Andere Dateitypen { #andere-dateitypen }

Ablago liest selbst nur **PDF, JPEG und PNG**. Für andere Dateitypen gibt es Vorschaubild und Volltext, wenn ein **Paket zum Umwandeln** installiert ist (Recht [Dateien umwandeln](pakete.md#recht-umwandeln)): Das Paket macht aus der Datei eine **umgewandelte Fassung** (PDF, PNG oder JPEG), daraus entstehen das Vorschaubild und der Volltext – bei einem Scan über das Paket Texterkennung. Das Dokument bleibt die Originaldatei; Herunterladen, Weitergeben und Versionen betreffen immer das Original.

| Dateityp | Vorschau und Volltext mit | Fassung |
| --- | --- | --- |
| PDF, JPEG, PNG | Ablago selbst (Scans und Fotos: Paket **Texterkennung**) | – |
| TIFF (auch mehrseitig, z. B. vom Scanner), WebP, GIF (erstes Bild), BMP | Paket **Bildformate** (dazu für den Text: Paket **Texterkennung**) | TIFF → PDF, WebP → JPEG, GIF und BMP → PNG |
| HEIC/HEIF (Fotos vom iPhone) | noch keinem Paket – siehe unten | – |
| Word, Excel, PowerPoint, OpenDocument, RTF, Text, E-Mails (`.eml`, `.msg`) | Volltext: Paket **Office und E-Mail** (Vorschau noch nicht) | – (das Paket liest das Original) |

Für Office-Dateien und E-Mails macht das Paket keine Fassung, sondern liefert **nur den Volltext** (Recht [Volltext liefern](pakete.md#recht-volltext)). Es liest dabei die Originaldatei. Bis es den Text schreibt, steht am Dokument „Volltext: wartet auf Paket · wartet auf Volltext (Paket Office und E-Mail)“. Ablago gibt ihm jede solche Datei – beim Hochladen, bei einer neuen Version, bei **Volltext neu erzeugen**, bei **Erneut versuchen** und **Neu erzeugen** am Dokument und beim Installieren für alle vorhandenen Dateien ohne Text. Kann das Paket eine Datei nicht lesen, steht sein Grund am Dokument, z. B. „Volltext durch Paket Office und E-Mail: Word lässt sich nicht lesen: mit einem Passwort verschlüsselt“. Bis 5 Millionen Zeichen je Dokument kommen in den Volltext (wie bei allen Dokumenten).

So sieht es aus:

1. Ohne passendes Paket steht am Dokument „Volltext: ausgelassen“ mit dem Hinweis, welches Paket hilft (z. B. „TIFF-Dateien bekommen Vorschau und Volltext mit dem Paket „Bildformate““); neben dem Dokument steht das Dateisymbol.
2. Installierst du das Paket, gehen **alle vorhandenen Dateien** dieser Typen an das Paket – neue gleich beim Hochladen. Bis die Fassung da ist, steht am Dokument „wartet auf Umwandlung (Paket …)“.
3. Mit der Fassung entsteht das Vorschaubild (Hinweis beim Darüberfahren: „Vorschau aus der umgewandelten Fassung eines Pakets“) und der Volltext. Am Dokument steht dann z. B. „Text aus dem PDF · aus der umgewandelten Fassung (Bildformate 1.0.0)“ mit dem Link **Fassung ansehen**; in der Historie der Mappe „umgewandelte Fassung erstellt“.
4. Kann das Paket eine Datei nicht lesen (z. B. beschädigt), steht sein Grund am Dokument („Umwandlung durch Paket Bildformate: …“). **Erneut versuchen** gibt die Datei noch einmal an das Paket.

**Werkbank → Pakete → Von Ablago mitgeliefert → Umwandeln → Andere Dateitypen** zeigt je Dateityp, wie viele Dokumente es gibt und welches Paket sie umwandelt bzw. ihren Volltext liefert – oder welches Paket aus dem Katalog es könnte, mit **Paket installieren**.

**Sicherung:** Die Fassungen liegen mit den Dokumenten im Ordner der Ablage (`/data/files/<Ablage-Id>/fassungen`) und gehen mit in die [Sicherung](sicherung.md#was-eine-sicherung-enthalt) und den [Vollexport](export.md) (dort als `<Datei>.fassung.pdf` neben dem Original). Nach einer Wiederherstellung steht alles so da wie vorher – Fassung ansehen, Volltext und Vorschau –, auch **ohne** das Paket oder mit einer neueren Version, die heute anders umwandeln würde. Ältere Sicherungen ohne Fassungen lassen sich weiter einspielen; dann holt **Werkbank → Wartung → Wartungsoperationen → Vorschaubilder nachholen** die Fassungen beim Paket nach, sofern es installiert ist (der Volltext ist Teil jeder Sicherung und bleibt).

**Warum noch kein Paket für HEIC?** HEIC-Fotos sind mit HEVC (H.265) komprimiert. Die freien Bibliotheken dafür (libheif, libde265) stehen unter LGPL, und für HEVC gibt es Patentpools, die auch Software-Decoder lizenzieren wollen – das klären wir, bevor ein Paket in den offiziellen Katalog kommt. Bis dahin: Auf dem iPhone unter *Einstellungen → Kamera → Formate* „Maximale Kompatibilität“ wählen (dann speichert es JPEG), oder beim Hochladen über den Browser – Safari wandelt Fotos aus der Mediathek dabei meist schon in JPEG.

## Archivfassung (PDF/A) { #archivfassung-pdfa }

Mit einem Paket wie **PDF/A** (Recht [Archivfassung ablegen](pakete.md#recht-archivfassung)) bekommt jedes Dokument zusätzlich eine **Archivfassung**: ein durchsuchbares PDF/A, ein Format für die Langzeitaufbewahrung mit unsichtbarer Textebene genau auf den Wörtern. Das Original bleibt unverändert das Dokument.

- **Wann:** erst, wenn der Volltext feststeht – bei Scans also nach der Texterkennung. Ablago gibt dem Paket dafür die **Wortpositionen** aus der Textebene bzw. aus der Texterkennung. Bei TIFF und Co. nimmt das Paket die Lesefassung aus [Andere Dateitypen](#andere-dateitypen).
- **Welche:** In den Einstellungen des Pakets kreuzt du an, was eine Archivfassung bekommt: **PDFs mit Text**, **gescannte PDFs**, **Fotos und Bilder** (mit den Dateiendungen) und – wenn das Paket es kann – **E-Mails** (`.eml`, Outlook `.msg`) – Vorgabe alle. Wer PDFs mit Text abwählt, spart Platz (für PDFs verdoppelt sich der Speicherbedarf etwa). Kreuzt du eine Art später an, holt Ablago die Dokumente nach. Ist ein PDF schon gültiges PDF/A, gilt es selbst als Archivfassung. **Verschlüsselte PDFs** bekommen keine, der Grund steht am Dokument. **Digital signierte PDFs** bekommen eine für die Anzeige; die Signatur prüft man am Original.
- **E-Mails:** Ein Paket, das es kann (z. B. PDF/A), setzt eine abgelegte Mail zu Seiten wie einen Brief – Absender, Datum (in der Zeitzone unter Werkbank → Sprache und Region) und Betreff oben, darunter der Text; Anhänge stehen am Ende als Liste. Bilder aus dem Internet lädt es nie. Damit kann man die Mail in Ablago **ansehen** („Ansicht: Archivfassung (PDF/A)“); **Original anzeigen** lädt die `.eml`- bzw. `.msg`-Datei herunter. Den Volltext braucht es dafür nicht: Ohne ein Paket wie *Office und E-Mail* bekommt die Mail trotzdem ihre Archivfassung; mit ihm wartet sie, bis der Text da ist. Eine von Hand abgelegte Mail bleibt **ein** Dokument – ihre Anhänge werden nicht herausgelöst (im [Postfach](postfaecher.md) werden sie wie bisher eigene Dokumente). Als E-Mail gilt eine Datei vom Typ `message/rfc822` oder `application/vnd.ms-outlook` und eine ohne genauen Typ (`application/octet-stream`) mit der Endung `.eml` oder `.msg`.
- **Nie nachladen:** Die Archivfassung enthält nur, was in der Datei selbst steckt. Verweise auf Inhalte im Internet, JavaScript und Aktionen beim Öffnen übernimmt sie nicht – Ablago lehnt eine Archivfassung mit solchen Inhalten ab. Hatte das Original welche, steht am Dokument „Enthielt Verweise auf externe Inhalte, die nicht übernommen wurden“; die Adressen stehen nur im Protokoll (Modul *archivfassung*).
- **Prüfung:** Ablago nimmt nur ein PDF mit PDF/A-Kennung an (XMP-Metadaten, ungefiltert), unverschlüsselt, bis 100 MB und 1000 Seiten. Die volle Prüfung der Konformität macht das Paket selbst (z. B. mit veraPDF in seiner CI).
- **Vorschaubild**: Gibt es sonst keine Quelle für das kleine Bild der ersten Seite – vor allem bei **E-Mails** –, entsteht es aus der Archivfassung. Reihenfolge: die Datei selbst (PDF, JPEG, PNG) → entsperrte bzw. [umgewandelte Fassung](#andere-dateitypen) → Archivfassung; sonst steht dort die Dateiendung. Beim Darüberfahren steht wie bei umgewandelten Fassungen „Vorschau aus der umgewandelten Fassung eines Pakets“. Entsteht die Archivfassung erst später, kommt das Bild danach – auch wenn ein früherer Versuch ohne Bild blieb. **Ohne Paket für die Archivfassung** bleibt es bei der Dateiendung.
- **Bestand:** Dokumente, die schon eine Archivfassung, aber noch kein Vorschaubild haben, holt Ablago von selbst im Hintergrund nach – alle 10 Minuten ein Stapel von höchstens 400, **mit Nachrang**: erst wenn keine neuen Dokumente auf ihr Bild warten, eins nach dem anderen mit einer Sekunde Pause und mit niedriger Priorität (`pdftoppm`, siehe [Viele gleichzeitige Anfragen](technik.md#last)). Auf einem Raspberry Pi mit vielen Mails dauert das ein paar Stunden; Ablago bleibt dabei bedienbar. Den Fortschritt zeigt der nächste Punkt („Vorschaubilder aus der Archivfassung werden nachgeholt: 120 erstellt, noch 380 offen“). Mit mehreren Servern an einer Datenbank arbeitet je Lauf nur einer.
- **Werkbank → Pakete → Von Ablago mitgeliefert → Archivfassung (PDF/A)** zeigt das Paket, wie viele Archivfassungen es gibt, wie viele warten, ausgelassen oder abgelehnt sind – und die Dokumente mit Grund.
- **Sicherung und Vollexport:** Die Archivfassung gehört zur Sicherung (mit Probe-Wiederherstellung) und steht im Vollexport als `<Datei>.pdfa.pdf` neben dem Original. Die [Auskunft nach Art. 15](datenschutz.md) bleibt, wie sie ist: Dokumente wie abgelegt.
- **Nicht eingebettete Schriften**: Ältere Versionen hatten keine Schriften im Image. PDFs, die ihre Schriften nicht mitbringen (oft Helvetica oder Arial in Rechnungen), bekamen deshalb Seiten-, Vorschaubilder und eine Archivfassung **ohne Text**; das Original und die Suche waren nie betroffen. Nach dem Update sucht Ablago solche PDFs einmalig (`pdffonts`) und erzeugt sie neu – im Hintergrund, alle 10 Minuten höchstens 100 PDFs geprüft und 10 neu angestoßen, mit einer halben Sekunde Pause je PDF. Die bisherige Archivfassung bleibt stehen, bis die neue die Prüfung besteht; die Historie der Mappe nennt den Grund („Archivfassung neu erzeugt (fehlende Schriften)“). Das läuft nur, wenn die Schriften da sind (siehe [Eingebaute Werkzeuge](fehlersuche.md#werkzeuge)); fehlen sie, entsteht für solche PDFs keine neue Archivfassung – der Grund steht am Dokument.
- **Nach Änderungen am Original** (neue Version, drehen, Seiten löschen, teilen, schwärzen) gilt die alte Archivfassung nicht mehr; angezeigt wird das Original, bis das Paket neu erzeugt hat.

## Werkbank → Pakete → Text aus PDF und Texterkennung { #werkbank-suche-und-volltext }

Die Seite ist eine **Übersicht**; Einstellungen der Erkennung gibt es hier nicht mehr (sie stehen beim Paket):

- **Texterkennung für Scans und Bilder:** welches Paket die Texterkennung übernimmt, mit Link zu seinen Einstellungen, und wie viele Dokumente gerade darauf warten. Fehlt das Paket, steht hier der Hinweis mit **Jetzt installieren**.
- **Woher der Text kommt:** wie viele Dokumente ihren Text aus dem PDF haben, vom Paket, von der früheren eingebauten Texterkennung, ohne Text sind, auf die Texterkennung warten oder einen Fehler hatten.
- **Erkannte Sprachen** mit ihren Dokumenten und dem Hinweis, wenn dem Paket Sprachdaten fehlen (siehe [Weitere Sprachen](#weitere-sprachen)).
- **Warteschlange** und **Aufträge** (siehe unten).
- Darunter **Suche: Tippfehler** – ähnliche Schreibweisen und wann „Meintest du …?“ kommt (siehe [Suche](suche.md#tippfehler-und-meintest-du)) – und der Weg zu den gleichbedeutenden Wörtern.

Fehlt ein [eingebautes Werkzeug](fehlersuche.md#werkzeuge) (z. B. das zum Lesen von PDFs), steht oben auf der Seite ein Hinweis mit Folge und Abhilfe – und als Meldung auch auf der [Übersicht](uebersicht.md#meldungen) der Werkbank; sind alle da, steht dazu nichts auf der Seite.

Ob ein Dokumentenregister überhaupt einen Volltext erzeugt, stellst du am [Mappentyp](mappentypen.md#register) ein (*Volltext erzeugen*, Standard: an).

**Ausgeschaltet:** Oben auf der Seite steht der Schalter. Ist „Text aus PDF und Texterkennung“ ausgeschaltet und macht kein anderes Paket „Text lesen“, liest Ablago die Textebene neuer PDFs nicht mehr: Die Dokumente stehen dann auf **ausgelassen**, mit dem Grund („macht hier gerade niemand“) und der Adresse im Katalog – kein Fehler, kein erneuter Versuch. Nach dem Einschalten holt [Volltext neu erzeugen](#volltext-neu-erzeugen) sie nach.

Steht die Warteschlange, sagt ein Hinweis oben auf der Seite und bei *Volltext neu erzeugen* warum: **ausgeschaltet** (mit **Einschalten**) oder **pausiert, solange der Wartungsmodus an ist** (mit **Wartungsmodus beenden**). Ein nur angekündigter Wartungsmodus hält die Warteschlange nicht an. Zusätzlich sieht Ablago alle 30 Sekunden nach, ob noch Dokumente auf die Texterkennung warten – so bleibt keines dauerhaft auf *wartet* stehen, auch wenn der Anstoß nach dem Hochladen einmal ins Leere ging (z. B. weil das Dokument im selben Moment als Anlage angehängt wurde).

## Sprache automatisch erkennen

Ablago erkennt aus dem Text selbst, in welcher Sprache ein Dokument geschrieben ist – offline und ohne fremde Dienste: Es zählt typische kurze Wörter (Artikel, Präpositionen, Grußformeln) und Sonderzeichen. Unterschieden werden Deutsch, Englisch, Französisch, Spanisch, Italienisch, Niederländisch, Türkisch, Polnisch, Portugiesisch, Russisch, Ukrainisch und Arabisch. Bei sehr wenig Text (z. B. nur Zahlen) bleibt die Sprache offen.

Die erkannte Sprache steht **am Dokument** neben dem Stand des Volltexts (z. B. „Volltext: fertig · 2 Seiten · Französisch“), auch bei PDFs mit Textebene. Sie ist ein eigenes Feld des Dokuments, und die **Volltextsuche nimmt die Wortstämme dieser Sprache**: Im französischen Brief findet „cheval“ auch „chevaux“, im englischen „invoice“ auch „invoices“. Ohne erkannte Sprache gilt Deutsch.

Das Paket **Texterkennung** nutzt dieselbe Erkennung bei *Sprache: Automatisch* – für jede Seite einzeln: Es liest eine Seite zuerst in der Sprache der Seite davor (am Anfang Deutsch), erkennt die Sprache und liest die Seite in der erkannten Sprache ein zweites Mal, wenn es eine andere ist und das Paket ihre Sprachdaten hat – das bessere Ergebnis gilt. Quer liegende oder auf dem Kopf stehende Seiten richtet es vorher auf.

### Dokumente in mehreren Sprachen { #mehrere-sprachen }

Ein Dokument hat nicht nur eine Sprache: Die Sprache steht **je Seite** fest, auf einer Mischseite auch zwei (etwa ein deutscher Brief mit beigelegtem französischem Schreiben, oder eine zweisprachige Bestätigung). Am Dokument steht dann die Sprache mit dem meisten Text und die übrigen: „Volltext: fertig · 3 Seiten · Deutsch, enthält auch Französisch“. Die Suche nimmt **je Seite die Wortstämme ihrer Sprache** – „Beglaubigung“ findet die deutsche Seite, „ambassades“ die französische.

- Bei **PDFs mit Textebene** erkennt Ablago die Sprache jeder Seite selbst (Absatz für Absatz; eine zweite Sprache zählt ab etwa einem Fünftel des Texts der Seite).
- Bei **Scans** meldet das Paket **Texterkennung** die Sprachen je Seite: Es liest jede Seite in ihrer Sprache (zweiter Durchgang, wenn die Sprache wechselt) und eine Mischseite mit beiden Sprachen zugleich, wenn das deutlich sicherer ist. Dafür braucht es die Sprachdaten (z. B. die Zusatzsprache Französisch); ohne sie liest es die Seite auf Deutsch, die Suche nimmt trotzdem die Wortstämme der erkannten Sprache.
- Wechselt die Sprache zwischen zwei Seiten ganz, zeigt die **Post** den Hinweis „Ab Seite 2 beginnt vermutlich ein eigenes Schreiben – Post teilen?“. Geteilt wird **nie von selbst**: Der Knopf öffnet nur die Seitenansicht mit dem Vorschlag; der Hinweis lässt sich für alle ausblenden.
- **Bestand:** Vorhandene Dokumente behalten ihre eine Sprache und ihren Suchindex; das Update baut nichts neu auf (Migration 053 in Sekundenbruchteilen). Wer auch ältere Scans je Seite lesen lassen will, startet **Volltext neu erzeugen → Für alle Dokumente** (siehe unten; das dauert, je nach Menge, Stunden). PDFs mit Textebene bekommen ihre Seitensprachen damit in Sekunden.

Pakete und die [Schnittstelle](api.md) geben die Sprache mit dem Volltext an (`PUT /dokumente/{id}/volltext` mit `sprache`) oder setzen sie einzeln (`PUT /dokumente/{id}/sprache`, z. B. `{ "sprache": "fra" }`, `null` = keine Angabe; mit `weitere` auch die weiteren Sprachen). Das steht in der Historie der Mappe. Wie Pakete Sprachen je Seite melden, beschreibt das Entwicklerhandbuch (Pakete mit Code → Sprachen je Seite).

## Weitere Sprachen

Im Paket **Texterkennung (Deutsch und Englisch)** stecken Deutsch, Englisch und die Lageerkennung. Weitere Sprachen kommen als **Zusatzsprachen** aus dem Katalog dazu, je Sprache ein eigenes Paket, z. B. **Texterkennung – Zusatzsprache Französisch** (`texterkennung.fra`). Es gibt sie für Französisch, Spanisch, Italienisch, Niederländisch, Portugiesisch, Polnisch, Türkisch, Russisch, Ukrainisch und Arabisch (Kennung `texterkennung.` und das Sprachkürzel: `fra`, `spa`, `ita`, `nld`, `por`, `pol`, `tur`, `rus`, `ukr`, `ara`). Ein eigenes Image oder eingehängte Sprachdateien braucht es nicht mehr.

**Installieren:** Beim Installieren der Texterkennung – unter **Werkbank → Pakete** oder im Einrichtungsassistenten – fragt Ablago gleich darunter **Weitere Sprachen?** und installiert die angehakten Sprachen im selben Schritt mit, mit einer Bestätigung für alle Rechte. Später geht das unter **Werkbank → Pakete → Texterkennung → Weitere Sprachen → Auswählen …** (siehe [Mehrere Pakete in einem Schritt](pakete.md#mehrere-pakete-in-einem-schritt-installieren)). Jede Sprache bleibt ein eigenes Paket mit eigener Version und eigenem Update. Bei **Alles erledigen, ich prüfe danach** installiert Ablago eine Sprache [selbst](was-ablago-darf.md#zusatzsprachen), sobald drei Dokumente in ihr da sind und du nach neuen Versionen suchst.

**Ob mehr Sprachen die Erkennung bremsen:** Welche Sprache eine Seite hat, erkennt das Paket am gelesenen Text anhand kurzer Wortlisten für alle oben genannten Sprachen – immer für alle, ob ihre Sprachdaten installiert sind oder nicht. Mehr Zusatzsprachen machen diese Erkennung also weder langsamer noch ungenauer. Eine Zusatzsprache kostet nur dort Zeit, wo sie gebraucht wird: Erkennt das Paket eine Seite als Französisch und ist Französisch installiert, liest es die Seite ein zweites Mal auf Französisch und nimmt die sicherere Lesung.

Unter **Werkbank → Pakete → Text aus PDF und Texterkennung → Erkannte Sprachen** siehst du, wie viele Dokumente in welcher Sprache vorliegen und ob das Paket ihre Sprachdaten hat. Ein Klick auf die Sprache zeigt, welche Dokumente gemeint sind, mit Link zur Mappe. Fehlen Sprachdaten, macht die Seite einen Vorschlag, z. B. „12 Dokumente auf Französisch – das Paket Texterkennung liest sie besser mit ‚Texterkennung – Zusatzsprache Französisch‘ (texterkennung.fra)“, mit Link zu diesem Paket. Fehlende Sprachdaten nennt das Paket außerdem im Ergebnis und im Protokoll des Paket-Läufers („Sprachdaten fehlen: fra (Zusatzpaket texterkennung.fra)“).

Nach dem Installieren einer Zusatzsprache erkennt **Volltext neu erzeugen → Für alle Dokumente** (siehe unten) die vorhandenen Dokumente neu – oder du startest einzelne unter **Aufträge → fertig** neu.

## Zeitgrenze je Auftrag { #zeitgrenze }

Ein Auftrag der Texterkennung darf nicht ewig laufen – sonst wartet die ganze Warteschlange auf ein einziges hängendes Dokument. Unter **Zeitgrenze je Auftrag** stellst du ein, wie lange einer höchstens dauern darf: einen **Grundwert** in Minuten (Vorgabe 5, erlaubt 1 bis 240) und **dazu je Seite** Sekunden (Vorgabe 30, erlaubt 0 bis 600). Ein Dokument mit 20 Seiten darf mit der Vorgabe also 5 Minuten + 20 × 30 s = 15 Minuten brauchen. Kennt Ablago die Seitenzahl nicht, gilt der Grundwert.

Läuft ein Auftrag länger, bricht Ablago ihn ab:

- Das Dokument steht auf *Fehler* mit dem Grund „Fehlgeschlagen – Zeitgrenze: Der Auftrag lief länger als … Minuten und wurde abgebrochen.“ Am Dokument lässt es sich **erneut versuchen**, hier mit **Neu starten**.
- Der nächste Auftrag startet sofort.
- Im [Protokoll](fehlersuche.md#protokoll) steht eine Warnung (Modul `texterkennung`).
- Häufen sich die Abbrüche – ab 3 in 24 Stunden –, meldet die [Übersicht](uebersicht.md) das mit einem Hinweis. Liegt es an sehr großen Dokumenten, erhöhe die Zeitgrenze; hängt ein Paket, sieh dir seinen Verlauf an.

Liest ein Paket die Texte, gelten zusätzlich die Grenzen des [Paket-Läufers](pakete.md).

## Fehlende Pakete { #fehlende-pakete }

Passt ein Brief in *Neue Post* sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist, steht das bei *Wohin gehört das?* – für alle, die den Brief sehen ([Post](https://help.ablago.app/benutzer/aktuell/post/#wohin-gehort-das)). „Sicher“ heißt: Der Brief nennt sich wie der Typ (Name oder eine der Dokumentarten aus *Woran man ihn erkennt*) **und** viele Angaben aus *Woran man ihn erkennt* stehen darin, zusammen mindestens 75 % – und das ist sicherer als jeder installierte Mappentyp. Ablago gleicht dafür nur mit den Mappentypen des offiziellen Katalogs ab, den es zuletzt abgerufen hat (beim Öffnen der Pakete oder in der Einrichtung); für den Vergleich ruft es den Katalog nie eigens ab, und nichts aus dem Brief geht hinaus.

Habt ihr **Alles erledigen, ich prüfe danach** gewählt, [holt Ablago das Paket selbst](was-ablago-darf.md#fehlende-pakete), soweit eure Antwort auf Frage 1 es erlaubt, und erkennt den Brief gleich neu.

Installieren dürfen nur, wer die Pakete verwaltet; **Gleich installieren und verarbeiten** führt durch denselben Ablauf wie in der Werkbank und erkennt den Brief danach neu. Familienmitglieder **bitten** darum: Die Bitte steht unter [Meldungen](fehlersuche.md#meldungen) und auf der [Übersicht](uebersicht.md) mit dem Weg zum Paket, bis es installiert ist oder du *Jetzt nicht* sagst. Abschalten: **Ablago schlägt fehlende Pakete vor** auf dieser Seite. Bei *Was Ablago darf: nichts von sich aus* ist der Vorschlag ganz aus.

### Ergänzungen dort, wo sie fehlen { #ergaenzungen }

Manche Pakete helfen nur an einer Stelle. Dort bietet Ablago sie an, solange kein installiertes Paket die Aufgabe übernimmt:

| Paket | Wo das Angebot steht |
| --- | --- |
| *Fahrzeuge – Abruf beim KBA* | an der Mappe und am Brief zu Fahrzeug und Hauptuntersuchung, wenn die nötige Angabe da ist |
| *Barcodes* | nach *Aus Dokument ausfüllen*, wenn ein leeres Feld aus einem QR-Code oder Strichcode kommt |
| *Bildformate* | an einem TIFF-, WebP-, GIF- oder BMP-Bild ohne Vorschau |
| *Office und E-Mail* | an einer Word-, Excel-, PowerPoint-, OpenDocument- oder E-Mail-Datei ohne Volltext |

- Im Angebot steht vorher, ob das Paket nur bei euch arbeitet oder welche Angaben es an welchen Dienst schickt.
- **Paket ansehen** führt zur Vorschau in der Werkbank. Nach dem Installieren geht es zurück an dieselbe Stelle. Familienmitglieder **bitten** darum.
- **Nicht mehr anbieten** gilt für alle. Auf dieser Seite steht unter **Fehlende Pakete**, was Ablago nicht mehr anbietet, mit **Wieder anbieten**.
- Ablago vergleicht auch hier nur mit dem zuletzt abgerufenen Katalog. Nicht angeboten wird, was über eurer Antwort auf Frage 1 liegt, was ihr entfernt habt und alles bei *nichts von sich aus*.

## Expertenmodus: Schwellen für den Mappentyp und den Dienst im Netz { #schwelle }

Ganz unten auf der Seite klappt **Expertenmodus** die **Schwelle für den Vorschlag** auf: Ab dieser Sicherheit wählt Ablago unter *Wohin gehört das?* einen Mappentyp vor (Vorgabe 30 %, erlaubt 5 bis 95 %). Darunter zeigt Ablago die besten Typen nur zur Auswahl. **Zurück zur Vorgabe** stellt 30 % wieder her. Wie sicher Ablago bei einem Dokument war, sieht man dort unter **Wie sicher ist Ablago?** ([Post](https://help.ablago.app/benutzer/aktuell/post/)). Meist hilft ein besserer Satz unter *Woran man ihn erkennt* am Mappentyp mehr als eine andere Schwelle.

Darunter steht **KI fragen unter (Prozent)** (#1933): Ist ein Dienst im Netz als Standard gewählt und steht dort [KI fragen](pakete.md#erkennung-durch-ein-paket) auf *nur bei unsicheren Briefen*, fragt Ablago ihn bei neuer Post nur, wenn der beste Mappentyp, den es selbst erkennt, unter dieser Sicherheit liegt. Vorgabe 75 % – ab da heißt ein Typ „sicher“. Höher heißt öfter fragen und mehr Kosten, niedriger heißt seltener.

## Gelerntes { #gelerntes }

Ablago lernt aus Korrekturen – immer, ohne Schalter, aber nachvollziehbar und löschbar:

- **Mappentyp:** Wählt jemand unter *Wohin gehört das?* einen anderen Mappentyp als vorgeschlagen (oder einen, bei dem Ablago nicht *sicher* war), merkt sich Ablago diesen Typ für den Absender der Post. Beim nächsten Brief dieses Absenders ist das ein starker Hinweis.
- **Felder:** Korrigiert jemand einen Wert aus *Aus Dokument ausfüllen* oder holt ihn vom Dokument (ziehen, anklicken, markieren), merkt sich Ablago das Wort davor, etwa „Vertragskonto:“. Beim nächsten Brief dieses Absenders sucht Ablago zuerst dahinter.
- **Immer beschrieben:** Wo Gelerntes mitzählt, steht es dabei – beim Mappentyp „Gelernt aus einer Korrektur vom …“, am Feld „gelernt aus einer Korrektur vom …: steht hinter „Vertragskonto:““.
- **Verlernt von selbst:** Wird etwas Gelerntes zweimal in Folge nicht genommen, nimmt Ablago es zurück.

Unter **Gelerntes** auf dieser Seite steht alles je Absender: was gelernt wurde, wann, von wem und aus welcher Mappe, Zurückgenommenes mit Datum. Ein Filter sucht nach Absender, Mappentyp oder Wort. **Löschen** entfernt einen Eintrag, **Alles für diesen Absender vergessen** alle eines Absenders. Gelerntes enthält keine Inhalte aus Dokumenten außer dem Wort vor einem Wert. Es ist in der [Sicherung](sicherung.md) und im [Vollexport](export.md) (`struktur/gelerntes.json`).

## Trefferquote { #trefferquote }

Beim Zuordnen von Post hält Ablago fest, was es vorgeschlagen hat und was gewählt wurde (Korrektur-Protokoll):

- **Mappentyp:** der Vorschlag von *Wohin gehört das?* mit seiner Stufe (*sicher*, *wahrscheinlich* oder kein Vorschlag) und dem Weg, der am stärksten dafür sprach – und der gewählte Typ.
- **Mappe:** die vorgeschlagene Zielmappe und die gewählte, und ob die Mappe neu angelegt wurde.
- **Felder** einer neuen Mappe: je Vorschlag aus *Aus Dokument ausfüllen*, ob er **übernommen**, **geändert** oder **abgelehnt** (zurückgenommen) wurde.

Unter **Trefferquote** auf dieser Seite steht daraus, wie oft die Vorschläge in den **letzten 30 Tagen** gepasst haben – insgesamt, je Stufe, je Weg, je Mappentyp und je Feld. So sieht man, ob *sicher* wirklich sicher ist und welcher Mappentyp oder welches Feld Hilfe braucht (oft ein besserer Satz unter *Woran man ihn erkennt*). Automatische Zuordnungen und *Alles erledigen* zählen nicht mit – dort hat niemand gewählt.

Das Protokoll speichert **nur Kennungen** (Mappentyp, Mappe, Feld), die Stufe und das Ergebnis – **keine Werte aus Dokumenten**. Es bleibt höchstens **zwölf Monate**, steht in der [Sicherung](sicherung.md) und im [Vollexport](export.md) (`struktur/korrekturen.json`) und lässt sich mit **Protokoll löschen** leeren. Gelerntes bleibt davon unberührt.

## Warum liegt das in Neue Post? { #neue-post }

Bleibt viel Post in **Neue Post** liegen – etwa, wenn du alte Akten auf einmal einscannst –, zeigt dieser Abschnitt, **woran es hängt**. Ablago geht jede Post in *Neue Post* durch, als würdest du sie gerade zuordnen, und hält je Post die Gründe fest:

- **Dokument ohne Text:** Die Texterkennung fehlt oder ist noch nicht fertig.
- **Text vom Scanner schlecht:** Der Text im PDF hat viele Lesefehler, und es ist kein sicherer Mappentyp erkannt. Mit dem Paket Texterkennung liest Ablago solche Seiten [selbst neu](#scannertext).
- **Kein Mappentyp erkannt**, **nur wahrscheinlich** oder **zwei Mappentypen fast gleich**.
- **Passender Mappentyp nur in einem Paket:** Der Brief passt zu einem Mappentyp eines Pakets, das noch nicht installiert ist (etwa *Zählerstand* aus *Haus*). Dafür ruft Ablago beim Start einmal den [Katalog](pakete.md) ab – wie beim Öffnen des Katalogs; aus deiner Ablage geht dabei nichts hinaus.
- **Nummer erkannt, aber keine Mappe dazu:** Im Brief steht z. B. eine Vertrags- oder Versicherungsnummer, aber es gibt keine Mappe, in der sie steht.
- **Noch keine Mappe dieses Typs**, **Absender noch nicht in Ablago** oder **kein Absender erkannt**.
- **Pflichtfelder nicht im Dokument** oder **Felder nur unsicher erkannt**.

Je Post zählt als **Hauptgrund** der, der zuerst gelöst sein muss (ohne Text kein Mappentyp, ohne Mappentyp keine Felder). Oben steht, welcher Grund am häufigsten ist, darunter die passenden Pakete mit Link in den Katalog, die Nummernarten ohne Mappe, die Verteilung nach dem Jahr im Brief und die einzelne Post mit Link.

**Nur lesen:** Es ändert sich nichts – keine Post, keine Mappe, nichts Gelerntes. Ablago rechnet ohne Sprachmodell. Es läuft als Auftrag im Hintergrund und lässt sich abbrechen. Gespeichert wird nur das letzte Ergebnis, mit Kennungen, Zahlen und Gründen; **Ergebnis löschen** entfernt es.

**Bericht kopieren** und **Bericht speichern** geben die Zahlen und je Post eine Zeile aus – **ohne Titel, Namen, Nummern oder Beträge**. Je Post stehen nur ihre laufende Nummer (wie in der Liste *Einzelne Post*) und ihre Kennung – eine zufällige Id, mit der du den Brief unter `/ablage/mappe/<Kennung>` wiederfindest, wenn ihr über ihn sprecht. Eigene Mappentypen stehen dort nur nummeriert („eigener Typ 1“). So lässt sich der Bericht weitergeben, ohne dass ein Dokument das Gerät verlässt.

## Expertenmodus: Selbsttest { #selbsttest }

Wie gut erkennt Ablago **die eigene Ablage**? Erfundene Prüfsätze zeigen vor allem, ob sich etwas verschlechtert – wie gut es im echten Leben ist, zeigen erst die eigenen Mappen. Der **Selbsttest** misst das:

1. Ablago nimmt die abgelegten Mappen mit Dokumenten – eine **Stichprobe** von 200 (bei jedem Lauf dieselben, damit sich Läufe vergleichen lassen) oder **alle** – und tut je Mappe so, als wären ihre Dokumente neue Post: *Wohin gehört das?* und *Aus Dokument ausfüllen* für den abgelegten Mappentyp.
2. Verglichen wird mit dem, was abgelegt ist. **Die Mappe selbst zählt dabei nicht als Beispiel** – weder beim Wiederfinden, bei der Ähnlichkeit, beim Absender, beim Gelernten noch bei der Zahl der Mappen ihres Typs.
3. Es läuft als Auftrag im Hintergrund und lässt sich **abbrechen**. Es wird **nur gelesen**: keine Mappe, kein Gelerntes, nichts an der Post ändert sich.

Das Ergebnis zeigt oben die Zahlen: wie oft der richtige Mappentyp **vorn** steht, wie oft unter den **ersten drei** und – am wichtigsten – **„sicher, aber falsch“**: Ablago war *sicher* und lag trotzdem daneben. Das ist die Stelle, an der man sich auf Ablago verlässt. Darunter stehen die Zahlen je Mappentyp, die häufigsten **Verwechslungen**, je Feld *richtig*, *falsch* und *fehlt* und die **Fehlgriffe** mit Link zur Mappe (nur Mappen, die du lesen darfst).

**Ohne Rückfrage ablegen:** Die Spalte je Mappentyp sagt, ob Ablago bei „Alles erledigen, ich prüfe danach“ für diesen Typ eine neue Mappe ohne Rückfrage anlegt – nur ab 20 Beispielen und unter 1 % „sicher, aber falsch“ in beide Richtungen, und nicht nach zwei Korrekturen in 30 Tagen (siehe [Was Ablago darf](was-ablago-darf.md)). „Sicher, aber falsch“ zählt je Typ beides: Dokumente dieses Typs, die sicher als anderer erkannt wurden, und andere Dokumente, die sicher als dieser Typ erkannt wurden.

**Schwelle:** Liegt „sicher, aber falsch“ über 1 %, schlägt der Selbsttest eine höhere [Schwelle](#schwelle) vor, bei der es darunter läge – und sagt dazu, wie viele Dokumente dann noch einen Vorschlag bekämen. **Schwelle auf … setzen** übernimmt sie; zurück geht es jederzeit mit *Zurück zur Vorgabe*.

**Nichts verlässt das Gerät.** Ohne Haken bei **Mit Sprachmodell** misst Ablago nur, was es selbst kann – auch wenn ein Sprachmodell gewählt ist. Mit Haken gelten dieselben Regeln wie bei neuer Post: Ein Paket mit Internet bekommt den Text nur mit bestätigtem Datenabfluss und nur aus Mappentypen, die für Dienste im Netz zugelassen sind. Ablago sendet keine Zahlen irgendwohin. **Zahlen kopieren** legt nur die Zahlen in die Zwischenablage – ohne Titel oder Inhalte; eigene Mappentypen und Felder stehen dort nur nummeriert („eigener Typ 1“), weil ihre Namen Persönliches verraten können. So lassen sie sich in einem Issue teilen.

Gespeichert wird nur das letzte Ergebnis, mit Kennungen und Zahlen; **Ergebnis löschen** entfernt es.

## Aufträge

Unter **Aufträge** siehst du in einer Liste mit fester Höhe die Dokumente je Stand (*Fehler*, *wartet*, *läuft*, *wartet auf Texterkennung*, *ausgelassen*, *fertig*) – mit Mappe (als Link), Größe, Zeitpunkt und dem **Grund** bei Fehlern oder ausgelassenen Dokumenten.

- Dokumente auswählen und **Neu starten**: Sie kommen wieder in die Warteschlange.
- Wartende **aus der Warteschlange nehmen** bzw. laufende **abbrechen**: Sie gelten dann als *ausgelassen* („Abgebrochen“); ein laufender Vorgang (pdftotext) wird beendet. Bei *wartet auf Texterkennung* verwirft Ablago die noch nicht zugestellte Meldung an das Paket; Text aus dem PDF bleibt.
- **Neu starten** lässt den Volltext ausdrücklich neu erzeugen: Auch ein Paket erkennt dann Dokumente neu, die schon Text haben.
- **Alle Fehler neu starten** reiht alle Dokumente mit Fehler wieder ein.

**Wenn die Datenbank ausgelastet ist:** Speichern viele Vorgänge gleichzeitig (ein Stapel Scans, Lasttest-Daten, ein Import), kann die Datenbank das Speichern eines Ergebnisses ausnahmsweise abbrechen. Ablago versucht es dann von selbst noch einige Male mit kurzer Pause. Klappt es auch dann nicht, steht das Dokument auf *Fehler* mit dem Grund „Text erkannt, aber nicht gespeichert – die Datenbank war ausgelastet“ und einem Eintrag im Protokoll – nie still ohne Volltext. **Neu starten** bzw. **Alle Fehler neu starten** holt es nach. Das gilt auch, wenn ein Paket den Text schreibt: Es bekommt dann die Antwort 503 und sendet erneut.

**Passwortgeschützte PDFs** erkennt Ablago und lässt sie mit dem Grund „Das PDF ist mit einem Passwort geschützt“ aus, statt einen Fehler zu melden – ein neuer Versuch würde nichts ändern.

Alle Meldungen der Texterkennung stehen im [Protokoll](fehlersuche.md) unter dem Modul `texterkennung`.

Am Dokument sehen alle Benutzer den Stand (*wartet*, *läuft*, *wartet auf Texterkennung*, *fertig*, *Fehler*, *ausgelassen*) und woher der Text kommt („Text aus dem PDF“, „Texterkennung durch Paket …“); bei einem Fehler lässt sich die Texterkennung dort **erneut versuchen**, und ein fertiger Text lässt sich anzeigen. Wer die Mappe bearbeiten darf, kann den Volltext eines Dokuments mit **Neu erzeugen** ausdrücklich neu erzeugen lassen. Liegt dieselbe Datei schon mit Volltext in einer anderen Mappe, übernimmt Ablago diesen Text.

## Wartungsoperationen

**Werkbank → Wartung → Wartungsoperationen** sammelt Arbeiten am ganzen Bestand, die du bei Bedarf anstößt:

- **Volltext neu erzeugen** – für Dokumente ohne Text oder für alle, siehe unten.
- **Archivfassungen neu erstellen** – etwa nach einem Update des Pakets für die [Archivfassung](#archivfassung-pdfa), siehe unten.
- **Vorschaubilder nachholen** erzeugt für ältere PDFs und Bilder das kleine Bild der ersten Seite, das neben jedem Dokument steht. Neue Dokumente bekommen es gleich nach dem Hochladen, ältere sonst beim ersten Anzeigen. Die Bilder entstehen eins nach dem anderen mit `pdftoppm` (poppler, im Image enthalten). Dateien anderer Typen ohne Fassung (z. B. TIFF) gibt es dabei an das [Paket zum Umwandeln](#andere-dateitypen), falls eins installiert ist; Dateien mit [Archivfassung](#archivfassung-pdfa) (z. B. E-Mails) bekommen ihr Bild aus ihr.
- **Alle Dateien prüfen** liest jede gespeicherte Datei, auch ältere Versionen, und vergleicht sie mit ihrem Prüfwert. So fällt auf, wenn eine Datei auf dem Speicher verändert wurde oder fehlt. Mehr dazu unter [Alle Dateien prüfen](archiv.md#alle-dateien-prufen).
- **Nummern nachträglich vergeben** gibt Mappen eine Nummer, die angelegt wurden, bevor ihr Feld einen Nummernkreis bekam. Mehr dazu unter [Nummern nachträglich vergeben](nummernkreise.md#nummern-nachtraglich-vergeben).
- **„Von“ bereinigen** leert falsche Angaben bei *Von* in älterer Post, siehe unten.
- **Angaben, die nicht zum Format passen** listet gespeicherte Werte auf, die nicht zu einem Format oder zu Datumsgrenzen passen, siehe unten.

Alle laufen im Hintergrund; Ablago bleibt dabei benutzbar.

### Volltext neu erzeugen

Läuft wie bei einem neuen Dokument: Ablago liest die Textebene neu und gibt das Dokument an das Paket für die Texterkennung.

- **Für Dokumente ohne Text** – alle Dokumente, deren Volltext leer ist: noch nie gelesen, Scans, für die es noch kein Paket gab, oder nach einem Fehler. Dazu gehören auch [andere Dateitypen](#andere-dateitypen) wie TIFF: Ohne Fassung gehen sie an das Paket zum Umwandeln, mit Fassung wird diese gelesen.
- **Für alle Dokumente** – nach einer Rückfrage mit der Anzahl. Das ist ein **ausdrückliches Neu**: Das Paket erkennt dann auch Dokumente neu, die schon Text haben – auch wenn bei ihm „Vorhandenen Volltext verwerfen und neu erkennen“ aus ist. Sinnvoll etwa nach einem neuen Sprachpaket. Auch der gute Text heruntergeladener PDFs, etwa von Online-Rechnungen, wird dabei durch die Texterkennung ersetzt und kann schlechter werden. Sind nur einzelne Scans schlecht gelesen, starte diese unter **Aufträge → fertig** neu. Bis das Paket fertig ist, bleibt der bisherige Text für die Suche stehen.

Nur Dokumente in Registern, die einen Volltext erzeugen. Es läuft als **Auftrag mit Fortschritt** („Textebene lesen und an die Texterkennung geben: 120 von 800“) und lässt sich **abbrechen**; Ablago bleibt benutzbar. Der Auftrag selbst ist schnell – die Zeit braucht die Texterkennung danach: Das Paket **Texterkennung** schafft etwa **10 Seiten in 35 Sekunden** (amd64, 2 Kerne), 1.000 Seiten also in rund einer Stunde. Wie weit es ist, siehst du unter **Werkbank → Pakete → Text aus PDF und Texterkennung** („wartet auf Texterkennung“).

Ist kein Paket für die Texterkennung installiert, sagt die Seite das mit dem Weg zu **Werkbank → Pakete**.

### Archivfassungen neu erstellen { #archivfassungen-neu-erstellen }

Etwa nach einem Update des Pakets **PDF/A**, das bessere Archivfassungen macht (z. B. farbig statt grau), oder nach einem behobenen Fehler: Das Paket erstellt vorhandene [Archivfassungen](#archivfassung-pdfa) neu. Es nutzt den Volltext und die Wortpositionen, die schon da sind – die **Texterkennung läuft nicht noch einmal**.

- **Welche Archivfassungen?** **Alle**, nur die **vor einem bestimmten Tag erstellten** oder die **mit einer bestimmten Version** des Pakets erstellten (die Liste zeigt die Versionen, die im Bestand vorkommen). Darunter steht, wie viele passen.
- **Archivfassungen neu erstellen** fragt mit der Anzahl nach und verlangt, wie andere heikle Handlungen, eine **frische Anmeldung**. Dann läuft es als **Auftrag mit Fortschritt** und lässt sich **abbrechen**; Ablago bleibt benutzbar. Die Dateien gehen gedrosselt nacheinander an das Paket.
- Die **bisherige Archivfassung bleibt**, bis die neue die Prüfung besteht. Scheitert die neue, bleibt die alte, und der Grund steht am Dokument. Archivfassungen, die das Original selbst ist (es war schon PDF/A), bleiben außen vor.
- Jede neue Archivfassung steht in der **Historie** der Mappe mit Grund: „Archivfassung neu erzeugt (Werkbank → Wartung): …“.

Ohne Paket für die Archivfassung ist der Knopf gesperrt; die Seite nennt den Grund und den Weg zu **Werkbank → Pakete**.

**Gleich beim Update:** Kündigt das Paket an, dass eine neue Version vorhandene Archivfassungen verbessert, bietet die Update-Vorschau unter **Werkbank → Pakete** den Haken **Vorhandene Archivfassungen neu erstellen** an, mit der Anzahl (Vorgabe aus). Angehakt startet nach dem Update derselbe Auftrag wie hier, nur für die mit einer älteren Version erstellten Archivfassungen; in der Historie steht dann „Archivfassung neu erzeugt (Update von PDF/A auf 1.3.0): …“. Auch dafür fragt Ablago nach einer frischen Anmeldung. Läuft gerade ein anderer Auftrag, sagt Ablago das nach dem Update; dann startest du es später hier.

### „Von“ bereinigen { #absender-bereinigen }

Ältere Versionen trugen bei hochgeladener Post ohne Absender den **Namen dessen ein, der sie angelegt hat** – bei Post aus dem Eingangsordner „Eingangsordner“. Bei *Von* steht aber, wer den Brief geschickt hat. Neue Post bleibt dort seitdem leer, solange niemand den Absender einträgt.

Für den Bestand zeigt **„Von“ bereinigen** eine Vorschau: eingehende Post mit Kanal *Hochgeladen*, *API*, *WebDAV* oder *Ordner*, bei der unter *Von* genau der Name des Anlegenden (bzw. „Eingangsordner“) steht. Post aus Postfächern und versendete E-Mails sind nie dabei. Nimm den Haken weg, wo der Name doch stimmt, und tippe auf **„Von“ leeren**. In der Historie jeder Post steht danach, was vorher im Feld stand und wer bereinigt hat.

### Angaben, die nicht zum Format passen

Bekommt ein Feld ein [Format oder Datumsgrenzen](mappentypen.md#formate-und-datumsgrenzen) – selbst eingestellt oder mit einem Paket-Update –, bleiben gespeicherte Angaben gültig. Diese Liste zeigt sie je Mappentyp und Feld: die Mappe (ein Klick öffnet sie in der Ablage), die Angabe und was nicht passt, z. B. „Eine deutsche PLZ hat genau 5 Ziffern“ oder „Das Datum darf nicht in der Zukunft liegen“. Je Feld stehen höchstens 200 Mappen da.

Korrigieren musst du nichts sofort: Sobald jemand das Feld in der Mappe ändert, muss die Angabe passen. Andere Felder der Mappe lassen sich wie bisher speichern.
