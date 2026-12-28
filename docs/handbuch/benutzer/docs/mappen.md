# Mappen

Eine Mappe sammelt alles zu einer Sache: die Angaben, die Dokumente und die Verbindungen zu anderen Mappen.

![Geöffnete Mappe mit Registern](bilder/ablage.png)

## Aufbau einer Mappe

Oben steht der **Titel** der Mappe. Ihn musst du nicht selbst schreiben: Ablago setzt ihn aus den Angaben zusammen, zum Beispiel aus Rechnungsnummer und Datum – „R-2026-117 vom 02.03.2026“. Ändert sich eine Angabe, ändert sich der Titel mit.

Darunter stehen die **Indexwerte**, die jede Mappe hat: wann und von wem sie angelegt und zuletzt geändert wurde. Als Änderung zählen auch hochgeladene und entfernte Dokumente, nicht aber Notizen oder Aufgaben. Ein Klick auf einen Namen öffnet die Mappe dieses Benutzers. Mit dem **Stern** rechts neben dem Titel merkst du dir die Mappe als [Favorit](ablage.md#favoriten).

Darunter folgen die **Register** – die Trennblätter der Mappe. Es gibt vier Arten:

| Register | Was darin steht |
| --- | --- |
| **Angaben** (z. B. „Vertrag“, „Stammdaten“) | Felder zum Ausfüllen |
| **Dokumente** (z. B. „Vertragsunterlagen“) | Hochgeladene Dateien, siehe [Dokumente](dokumente.md) |
| **Verknüpfungen** (z. B. „Rechnungen“) | Andere Mappen, die auf diese Mappe verweisen |
| **Historie** | Wer wann was an der Mappe geändert hat, siehe [Historie](zusammenarbeit.md#historie) |

Hinter Dokumenten- und Verknüpfungsregistern steht, wie viel darin liegt. Ein roter Punkt zeigt, auf welchem Register ein Feld noch nicht stimmt.

## Eine Mappe anlegen

1. Wähle links die Ansicht des Mappentyps, zum Beispiel *Rechnung*.
2. Klicke oben in der Liste auf **+** mit dem Namen des Mappentyps, hier **+ Rechnung**.
3. Fülle die Felder aus. Felder mit dem Zusatz **(optional)** darfst du leer lassen, alle anderen brauchen einen Wert. Unter manchen Feldern steht ein Hinweis, was hineingehört.
4. Klicke auf **Mappe speichern**.

??? info "Archiv – aufbewahren bis"
    Steht an einer Mappe **Archiv · aufbewahren bis 31.12.JJJJ**, muss sie bis dahin aufbewahrt werden: Bis zu diesem Tag lassen sich weder die Mappe noch ihre Dokumente löschen; Dokumente ersetzt du als neue Version. Danach darf sie löschen, wer das Recht dazu hat; wer verwaltet, findet alle abgelaufenen Mappen gesammelt unter **Werkbank → Aufbewahrung abgelaufen**. Ein falsches Datum berichtigst du am besten gleich: Nach 24 Stunden kann die Frist dadurch nur noch länger werden. Stimmt die Frist nicht, kann sie [aufheben, wer verwaltet](https://help.ablago.app/admin/aktuell/archiv/#frist-aufheben).

    Steht dort **Archiv · aufbewahren, Frist beginnt mit ‹Feld›** (etwa *Beendet am*), läuft die Frist noch nicht: Die Mappe ist gesperrt, solange das Feld leer ist – etwa bei einem laufenden Vertrag. Trägst du das Datum ein, beginnt die Frist; das steht in der Historie.

??? info "Reihenfolge der Auswahl"
    Die Auswahl eines Verweisfelds zeigt die Mappen nach Titel, Zahlen der Größe nach („Steuerjahr 9“ vor „Steuerjahr 10“) – oder so, wie es am Feld eingestellt ist, etwa das neueste *Steuerjahr* oben. Steht das Feld weit unten, klappt die Auswahl nach oben auf; ist die Liste länger als der Platz, rollst du in ihr.

??? info "Nur passende Mappen"
    Manche Verweisfelder bieten nur bestimmte Mappen an, z. B. beim Feld *Arzt* nur Vertragspartner, die Ärzte sind, oder bei einer Person nur die Niederlassungen der gewählten Organisation. Steht neben einer gewählten Mappe gelb, womit sie nicht passt – etwa „passt nicht zu „Organisation““ oder „passt nicht zur Auswahlregel dieses Felds“ –, bleibt sie gültig, und speichern kannst du trotzdem; neu wählen kannst du nur, was passt. Darfst du die Mappe bearbeiten, steht über den Registern außerdem „Achtung: Niederlassung passt nicht zu „Organisation“.“ – ein Klick führt zum Feld.

??? info "Vorgeschlagen aus …"
    Manche Verweisfelder bringen Angaben mit: Wählst du bei einem Vertrag die *Vertragsart* „Mobilfunk“, stehen in leeren Feldern schon die üblichen Fristen, markiert mit **vorgeschlagen aus Vertragsart Mobilfunk**. Prüfe sie und ändere, was bei dir anders ist; **Zurücknehmen** leert das Feld wieder. Was du schon eingetragen hast, bleibt immer stehen. Wählst du vor dem Speichern eine andere Vertragsart, ersetzt Ablago die Vorschläge, die du noch nicht angefasst hast, durch die der neuen. Das gilt auch bei **Aus Dokument ausfüllen** und auf der Seite **Dokument übernehmen**. Du siehst nur Werte, die du lesen darfst.

??? info "In die verknüpfte Mappe übernehmen"
    Manche Papiere pflegen eine andere Mappe mit: Legst du eine Zulassungsbescheinigung für dein Fahrzeug ab, steht über **Mappe speichern**, was sich beim Fahrzeug ändern würde – etwa das Kennzeichen oder die nächste HU. War das Feld beim Fahrzeug leer, ist der Vorschlag angehakt; steht dort etwas anderes, heißt es „Neuer Wert laut … vom …“, und du hakst selbst an, ob er gelten soll. Ablago ändert die andere Mappe erst beim Speichern und nur, was angehakt ist – nie still. Passt eine Prüfangabe nicht, etwa die FIN, warnt Ablago: Dann ist vielleicht das falsche Fahrzeug verknüpft. Ist ein anderes Papier derselben Art neuer, schlägt ein älteres nichts vor.

??? info "Fortlaufende Nummern"
    Steht an einem Feld „Wird beim Speichern vergeben“, bekommt die Mappe dort beim Speichern automatisch die nächste Nummer, z. B. eine Rechnungsnummer. Die Nummer lässt sich danach nicht mehr ändern.

![Neue Rechnung anlegen](bilder/mappe-neu.png)

Stimmt etwas nicht – ein Pflichtfeld ist leer, eine Zahl zu groß, eine Nummer schon vergeben –, steht der Grund direkt am Feld, und es wird nichts gespeichert.

### Aus Dokument ausfüllen

Hast du eine **Visitenkarte**, einen Kassenbon oder einen Brief vor dir, musst du nicht abtippen: In einer gespeicherten Mappe steht **Aus Dokument ausfüllen** immer im Menü **Mappe ▾** – bei jedem Mappentyp, auch bei Organisationen, ob die Mappe schon Dokumente hat oder nicht; bei manchen Mappentypen mit eigenem Namen, z. B. **Visitenkarte scannen**. In einer neuen Mappe steht es als Knopf über dem Formular.

**In einer gespeicherten Mappe** öffnet es die Prüfansicht [Dokument übernehmen](post.md#zuordnen): in der Mitte das Dokument, rechts diese Mappe, oben **Zurück zur Mappe**. Oben wählst du das Dokument – getrennt nach **Diese Mappe** und **Verknüpfte Mappen** (z. B. die Rechnung an einem Vertrag; nur Dokumente, die du sehen darfst). Daneben lädt **Neues Dokument hochladen** (am Handy auch **Foto aufnehmen**) eine Datei; Ablago fragt dann, ob sie **auch in der Mappe gespeichert** werden soll. *In der Mappe speichern* legt sie ins Dokumentenregister, mit Texterkennung und Rahmen; *Nur zum Ausfüllen* liest sie nur, die Vorschläge stehen rechts, gespeichert wird die Datei nicht. Vorschläge, farbige Rahmen an den Fundstellen, Ziehen, Anklicken und Markieren gehen dort wie bei Post; ausgefüllt wird nur diese Mappe, gespeichert mit **Mappe speichern**. So pflegst du auch eine schnell angelegte Organisation später aus einem Brief nach.

**In einer neuen Mappe** geht es so:

1. Tippe auf den Knopf. Am Handy öffnet **Foto aufnehmen** direkt die Kamera; **Weiteres Foto** nimmt z. B. die Rückseite dazu. Am Rechner wählst du eine Datei – ein Foto, ein PDF oder eine vCard (`.vcf`).
2. **Angaben erkennen.** Ablago liest den Text (offline, ohne KI) und sucht passende Angaben: Name, Funktion, Telefon, Mobil, E-Mail, Internetseite, Anschrift, Datum, Betrag, Nummern.
3. **Verstanden.** Leere Felder sind jetzt ausgefüllt. Unsicheres steht oben unter **Bitte ansehen** und trägt am Feld **Bitte prüfen** mit der Textstelle; bei sicheren Werten klappst du **Sicher erkannt** auf, um die Textstelle zu sehen. **Zurücknehmen** leert das Feld wieder. Ist ein Feld schon ausgefüllt, bleibt dein Wert stehen – darunter steht **Im Dokument** der andere Wert mit **Übernehmen**; **Alle Alternativen übernehmen** tut das für alle.
4. **Verweise**, z. B. *Organisation* bei einer Person: Gibt es die Firma schon (erkannt an Name, Internetseite oder E-Mail-Domain), ist sie vorgeschlagen. Gibt es sie noch nicht, legt **„Organisation“ mit diesen Angaben anlegen** sie nach einer Rückfrage an.
5. **Mappe speichern.** Erst jetzt ist etwas gespeichert. Das Foto bzw. die Datei liegt dann im Dokumentenregister der Mappe – außer, du hast den Haken „im Register … ablegen“ abgewählt.

??? info "Visitenkarte, E-Rechnung, Gutschrift und mehr"
    Welche Felder die Erkennung füllt, ist am Mappentyp eingestellt; Passwortfelder füllt sie nie. Hat er dafür ein Paket gewählt, etwa einen KI-Assistenten, steht unter dem Ergebnis „Erkannt mit „…“.“ – auch dann sind es nur Vorschläge. Der Text des Dokuments geht dabei an den Dienst im Netz des Pakets – im Heimnetz bleibt er bei dir; ob es ein Anbieter ist, sieht man in der Werkbank an der Dienst-Adresse des Pakets. Antwortet das Paket nicht, übernimmt die eingebaute Erkennung, und ein Satz sagt dir das. Geht etwas schief (unscharfes Foto, kein Text), steht der Grund im Kasten – versuch es mit mehr Licht und gerade gehaltener Karte.

    **Visitenkarte mit QR-Code:** Viele Karten tragen einen QR-Code mit allen Kontaktdaten (vCard). Ist dafür das Paket **Barcodes** gewählt, übernimmt Ablago die Angaben aus diesem Code statt aus dem erkannten Text – Telefonnummern und Namen stimmen dann Zeichen für Zeichen. Unter dem Ergebnis steht „Erkannt mit „Barcodes“.“; die Fundstelle nennt die Zeile aus der vCard. Das Paket liest Dokumente, die schon in der Mappe oder in einer Post liegen: Lege das Foto der Karte also zuerst ab (oder öffne die Post, in der es angekommen ist) und klicke dann **Aus Dokument ausfüllen** mit diesem Dokument. Hat die Karte keinen QR-Code oder steht darin etwas anderes (eine Internetadresse, ein GiroCode), liest Ablago wie gewohnt den Text, und ein Satz sagt dir das.

    **E-Rechnung (XRechnung, ZUGFeRD):** Wählst du eine E-Rechnung als Datei (`.xml`) oder ein PDF mit eingebetteter Rechnung (ZUGFeRD, Factur-X), liest Ablago die Angaben direkt aus den Daten statt aus dem Text – Rechnungsnummer, Datum, Fälligkeit, Beträge, Umsatzsteuer, IBAN und den Rechnungssteller. Die Fundstelle heißt dann „E-Rechnung: …“. Hat der Mappentyp eine Tabelle für Positionen (etwa *Positionen* an der Rechnung), steht im Kasten „… Positionen aus dem Dokument beim Speichern anlegen“ – angelegt werden sie erst mit **Mappe speichern**; nimm den Haken weg, wenn du sie nicht willst. Hat die Mappe schon Positionen, ist der Haken aus („Die Mappe hat schon … Positionen – trotzdem anlegen?“), damit nichts doppelt angelegt wird. Auch ohne E-Rechnung liest Ablago Positionen, wenn der Brief eine Tabelle wie bei Arzt- und Zahnarztrechnungen (GOÄ, GOZ) hat: je Zeile Datum, Ziffer, Leistung, Faktor, Anzahl und Betrag. Ergeben die Zeilen zusammen einen Betrag, der im Brief steht, ist das der Rechnungsbetrag. Die Datei selbst bleibt unverändert im Dokumentenregister. Eine E-Rechnung als `.xml` bekommt ihren lesbaren Auszug (Rechnungssteller, Nummer, Beträge, Positionen) als Volltext: Die Suche findet sie, und „Wohin gehört das?“ hat etwas zum Einordnen.

    **Daten abrufen:** Manche Pakete können zu einem Code auf dem Dokument mehr Daten holen – etwa *Fahrzeuge – KBA* zum QR-Code auf dem HU-Bericht. Dann steht im Hinweis über dem Formular zum Beispiel „QR-Code zum Digitalen Untersuchungsbericht erkannt. Daten beim KBA abrufen und eintragen?“ mit einem Knopf und dem Namen des Pakets. Erst wenn du klickst, gehen die Zugangsdaten an den Dienst. Steht [Was Ablago darf](https://help.ablago.app/admin/aktuell/was-ablago-darf/) auf *Alles erledigen, ich prüfe danach* und sind Dienste im Netz erlaubt, fragt Ablago nicht mehr: Es holt die Daten gleich, und du prüfst nur noch. Die Werte erscheinen wie andere Vorschläge mit **Zurücknehmen**; was du schon selbst geändert hast, bleibt stehen. Klappt der Abruf nicht, sagt ein Satz warum – deine übrigen Vorschläge bleiben.

    **Passt es zusammen?** Ablago prüft, ob die erkannten Werte zueinander passen. Ergeben Netto und Steuer zusammen den Gesamtbetrag, sind beide „sicher“; passen sie nicht zusammen, stehen alle drei als „unsicher“ da, mit dem Hinweis „Netto, Steuer und Gesamtbetrag passen nicht zusammen – bitte prüfen“. Ein Datum, das mehr als zwei Jahre in der Zukunft oder vor 1950 liegt, ist höchstens „unsicher“, ebenso Beginn und Ende eines Zeitraums, wenn das Ende vor dem Beginn liegt. Ein Kilometer- oder Zählerstand, der kleiner ist als ein früherer zum selben Fahrzeug, ist höchstens „unsicher“ („Kleiner als ein früherer Stand – bitte prüfen“); ebenso eine Zahl, die die Texterkennung mit einem Leerzeichen getrennt hat („93 63“). Leerzeichen als Tausendertrennung („12 345“) liest Ablago richtig. Ergeben Posten und Zwischensummen einen Gesamtbetrag, findet Ablago ihn auch ohne das Wort „Summe“; steht er verlesen da (eine Ziffer anders), nimmt Ablago die Summe, „unsicher“ mit Hinweis. **Beiblätter** wie Geschäftsbedingungen, Widerrufsbelehrung, Datenschutzhinweise oder Erläuterungen (Überschrift, viele §, Fußzeile „Stand …“) liest Ablago erst, wenn der Rest des Dokuments nichts liefert; ein Wert von dort ist höchstens „unsicher“ und nennt die Seite („Steht nur auf Seite 2, die wie ein Beiblatt aussieht“). Eine Rechtsbehelfsbelehrung zählt nicht dazu, sie nennt eine Frist. Eine IBAN mit falscher Prüfziffer schlägt Ablago gar nicht vor. Antworten eines KI-Pakets prüft Ablago genauso. Werte aus einer E-Rechnung prüft Ablago so nicht – sie stehen exakt in den Daten.

    **Gutschrift:** Steht oben auf dem Beleg „Gutschrift“, „Erstattung“ oder „Rückzahlung“ (oder neben dem Betrag), trägt Ablago den Betrag mit Minus ein – nur in Felder, die negative Beträge erlauben – und sagt es am Feld: „„Gutschrift“ auf dem Beleg – als negativer Betrag übernommen“.

    **Eigene Organisation und Haushalt:** Deine eigene Organisation und die Menschen mit einem Konto in deiner Ablage schlägt Ablago nie als Absender (*von*, etwa *Rechnungssteller*) vor – auch wenn ihr Name im Anschriftfeld steht. Stehen sie oben als Aussteller (in der kleinen Absenderzeile oder in der E-Rechnung als Verkäufer), ist es wohl ein **ausgehender** Beleg: Dann steht deine Organisation als Vorschlag im Feld, mit niedriger Sicherheit und dem Hinweis „ausgehend? Bitte prüfen.“, und *an* bekommt die Gegenseite. Ablago entscheidet das nie still – prüf es, bevor du speicherst.

    **Standardkonto für Überweisungen:** Zahlt ihr Rechnungen meist von einem Konto, hakt am Konto **Standard für Überweisungen** an. Steht an einer Rechnung *Bezahlt per* Überweisung und erkennt Ablago sonst kein Konto, schlägt es dieses vor – unsicher, mit dem Hinweis „als Standard markiert („Standard für Überweisungen“)“, damit du es prüfst. Hat eine Person ein eigenes Konto (sie ist dort allein Inhaber), kann auch dieses Standard sein: Steht sie im Anschriftfeld, nimmt Ablago ihr Konto, sonst das des Haushalts – das gemeinsame Konto oder eins ohne Inhaber. Je Person und für den Haushalt gibt es **einen** Standard: Hakst du ihn an einem weiteren Konto für dieselben Personen an, nimmt Ablago ihn am bisherigen weg, sagt es dir nach dem Speichern und schreibt es in dessen Historie. Konten, die du nicht bearbeiten darfst, bleiben, wie sie sind.

    **Gehört dazu:** Steht auf einer Rechnung die Nummer eines Lieferscheins, den es schon gibt, steht im Kasten „Lieferschein „…“ gehört dazu – beim Speichern verknüpfen“. Beim Speichern trägt Ablago die Rechnung beim Lieferschein unter *Gehört zu Rechnung* ein. Umgekehrt schlägt Ablago an einem neuen Lieferschein die Rechnung vor, in deren Dokumenten seine Nummer steht.

    **Andere Angaben als hinterlegt:** Nennt das Dokument eine andere **IBAN**, USt-IdNr., Anschrift oder Kunden- bzw. Vertragsnummer als die verknüpfte Mappe – meist der Absender –, steht über dem Formular ein Hinweis, z. B. „Das Dokument nennt eine andere IBAN als bei „Stadtwerke Beispielstadt“ hinterlegt.“ mit beiden Werten. Ablago ändert nichts von selbst: **In „…“ übernehmen** schreibt den neuen Wert in die verknüpfte Mappe (dafür brauchst du dort das Recht zum Bearbeiten), **Ist so richtig** blendet den Hinweis aus. Eine andere IBAN ist rot hervorgehoben, denn mit falschen Bankverbindungen wird betrogen: Prüfe sie auf einem anderen Weg, etwa per Telefon unter der bekannten Nummer, bevor du überweist. Beide Knöpfe fragen bei einer IBAN noch einmal nach. Endet der hinterlegte Name auf ein Komma oder ein anderes Satzzeichen, bietet Ablago ihn ohne es an. Das funktioniert mit der eingebauten Erkennung, ohne KI; deine eigenen Konten zählen nicht.
    **Behandlungsfall (Gehört zu):** Kommt eine Rechnung von einer Praxis, bei der es einen offenen Behandlungsfall gibt, schlägt Ablago diesen Fall unter *Gehört zu* vor – mit niedriger Sicherheit und der Fundstelle „passender Fall bei …, dem Aussteller“. Steht im Brief „Patient: …“ oder im Anschriftfeld eine Person, zählen nur ihre Fälle; die Rechnung für ein Kind geht so zum Fall des Kindes, auch wenn sie an dich adressiert ist. Abgeschlossene Fälle schlägt Ablago nur vor, wenn das Rechnungsdatum in ihren Zeitraum fällt – praktisch, wenn du alte Unterlagen nachträgst. Passen mehrere, steht der jüngste da, mit „einer von … passenden Fällen – bitte prüfen“. Steht eine Therapienummer im Brief, die es schon gibt, geht diese Therapie vor. Es bleibt ein Vorschlag: Prüf ihn, bevor du speicherst. Das gilt genauso für andere Mappentypen mit einem *Status*, die auf den Aussteller zeigen.

### Die Felder

| Feld | So gibst du es ein |
| --- | --- |
| Text, Langtext | frei; manche Texte haben eine Höchstlänge oder müssen eindeutig sein |
| Formatierter Text | mit Werkzeugleiste: fett, kursiv, Überschrift, Liste, nummerierte Liste, Zitat, Link; **@** erwähnt jemanden (siehe unten) |
| Zahl | mit Komma, z. B. `12,5` |
| Betrag | Zahl und Währung, z. B. `98,00 EUR`; eine Gutschrift oder Erstattung mit Minus (`-25,00`) – das geht, wo unter dem Feld „Mit Minus eintragen“ steht |
| Zeitraum | Zahl und Einheit, z. B. `3` und *Monate* für eine Kündigungsfrist |
| Prozent | die Zahl, z. B. `19` oder `7,5` – „19 %“ geht auch |
| Datum | tippen (Tag, Monat, Jahr) oder im Kalender wählen – ein Klick ins Feld oder auf das Kalendersymbol öffnet ihn, vor jeder Woche steht die Kalenderwoche. Manche Datumsfelder brauchen nur **Monat und Jahr**, etwa *Nächste HU*: Dort tippst du `04/2028` (auch `4/2028` oder `04.2028`), im Kalender wählt jeder Tag seinen Monat, und angezeigt wird „04/2028“. Für Erinnerungen und Listen zählt der letzte Tag des Monats. |
| Ja/Nein | Haken setzen. Ein Haken, den nie jemand gesetzt hat, ist leer: Ablago und Pakete dürfen ihn füllen. Erst wenn du ihn setzt oder wieder wegnimmst, steht „Ja“ oder „Nein“ fest. |
| Auswahlliste | einen Wert (oder mehrere) aus der Liste wählen |
| Verweis | eine andere Mappe suchen und wählen (siehe unten) |
| Passwort | eintippen; gespeichert wird es verschlüsselt (siehe unten) |
| Tabelle | nichts einzugeben – sie zeigt Mappen, die hierher gehören, etwa die Positionen einer Rechnung (siehe unten) |

??? info "Besondere Felder: Formate, ausgerechnete Felder, Tabellen, Hinweise"
    Manche Textfelder haben ein **Format**: E-Mail, Telefon, Internetseite, IBAN oder PLZ. Am Handy erscheint dann die passende Tastatur, und offensichtlich falsche Angaben – etwa Buchstaben in einer Telefonnummer – lehnt Ablago mit einem Hinweis ab, was zu tun ist. Neben einer E-Mail-Adresse, Telefonnummer oder Internetseite steht ein Knopf, mit dem du gleich schreibst, anrufst oder die Seite öffnest. Eine IBAN steht in Vierergruppen; eine deutsche PLZ hat genau 5 Ziffern, für andere Länder trägst du das Land ein. Manche Datumsfelder haben Grenzen, ein Geburtstag darf zum Beispiel nicht in der Zukunft liegen. Was schon gespeichert ist, bleibt, bis du das Feld änderst.

    **Felder, die mitwachsen:** Manche Felder und Abschnitte erscheinen erst, wenn sie passen – wählst du etwa die Vertragsart *Miete*, erscheint gleich der Abschnitt *Miete*. Wählst du später etwas anderes, verschwindet er wieder, die eingetragenen Werte aber nicht: An seiner Stelle steht „Abschnitt Miete ist ausgeblendet – 3 Werte bleiben gespeichert · **anzeigen**“. Ein Klick auf *anzeigen* holt ihn zurück. Ausgeblendete Felder sind nicht Pflicht. Beim **Anlegen** bekommt ein ausgeblendetes Feld keinen Wert – auch keinen Vorschlag und keine Vorgabe; erkannte Werte darin werden nur gespeichert, wenn du es mit *anzeigen* aufdeckst. Ein Ja/Nein-Feld, das auf „Nein“ steht, zählt in der Historie nicht als eingetragen. Das ist nur Ordnung im Formular: Export und Auskunft enthalten alle Werte. Was wann zu sehen ist, stellt die Verwaltung am Mappentyp ein.

    **Ausgerechnete Felder:** Manche Werte rechnet ein Paket selbst aus, etwa *Kündigen bis* oder den *Status* eines Vertrags. Solche Felder kannst du nicht ändern; darunter steht „berechnet von Verträge“. Ändere stattdessen die Angaben, aus denen sie entstehen (Beginn, Laufzeit, Kündigungsfrist …) – das Paket rechnet dann neu. Steht „nicht mehr berechnet“ da, rechnet das Paket nicht mehr; der Wert bleibt, bis die Verwaltung das Feld freigibt.

    **Nach einem Paket-Umbau**: Hat die Verwaltung ein Paket aktualisiert, das Mappentypen umbaut – etwa Versicherungen, die jetzt Verträge sind –, steht deine Mappe danach im neuen Mappentyp, mit derselben Adresse. In der **Historie** steht „Umgebaut durch Paket …“ mit allen Werten vorher und nachher. Was in kein neues Feld passte, steht in einer **Notiz** an der Mappe. Das nur lesbare Feld *Übernommen aus* („berechnet von Ablago beim Paket-Umbau“) sagt, woher die Mappe kam – für sie gelten weiter die Rechte von damals.

    **Zusammengesetzte Felder:** Manche Felder setzt Ablago selbst aus anderen zusammen, etwa eine *Kennung* aus Absender und Rechnungsnummer. Darunter steht „setzt sich zusammen aus …“; der Wert ändert sich sofort, wenn du einen der Teile änderst. Gibt es dieselbe Kombination schon, steht beim Speichern am ersten beteiligten Feld „Diese Kombination aus Absender und Rechnungsnummer gibt es schon“ – mit dem Titel der vorhandenen Mappe, wenn du sie sehen darfst. Verweist das Feld auf eine Mappe, die du nicht sehen darfst, steht dort „nicht sichtbare Mappe“.

    **Tabellen zwischen den Feldern:** Manche Mappen zeigen mitten in den Feldern eine Tabelle, etwa die *Positionen* einer Rechnung. Jede Zeile ist eine eigene Mappe; ein Klick öffnet sie. Mit **+ Position** unter der Tabelle legst du eine neue an – sie öffnet sich in einem kleinen Fenster und gehört schon zu dieser Rechnung; nach dem Speichern steht sie in der Tabelle. Bei vielen Zeilen holt **weitere anzeigen** die nächsten 50. Am Handy steht statt der Tabelle eine Liste mit den ersten zwei Spalten. Du siehst nur die Zeilen, die du lesen darfst, und **+ Position** nur, wenn du solche Mappen anlegen darfst. Gibt es Zeilen, die du nicht lesen darfst, steht über der Tabelle etwa „Du siehst 3 von 7 Positionen. Die übrigen darfst du nicht sehen.“ – so weißt du, warum z. B. die Summe der Positionen nicht zum Gesamtbetrag passt. Was in den übrigen steht, zeigt Ablago bewusst nicht. Brauchst du sie, frag, wer Ablago verwaltet – dort kann man dir die Rechte dafür geben. Summen rechnet die Tabelle nicht; bei einer neuen Rechnung legst du Positionen nach dem Speichern an.

    ![Rechnung mit der Tabelle Positionen und „+ Position“](bilder/mappe-tabelle.png)

    **Hinweise von Paketen:** Über den Registern kann ein gelber Hinweis eines Pakets stehen, etwa „Rechnungen · Die Positionen ergeben 118,40 €, die Rechnung sagt 120,80 €“. Vorne steht immer der Name des Pakets. Ein solcher Hinweis hält dich nie vom Speichern ab; das Paket nimmt ihn wieder weg, sobald er nicht mehr zutrifft.

    <span id="pflichtangaben"></span>
    **Pflichtangaben auf Rechnungen:** Nutzt du Ablago auch beruflich, prüft das Paket *Rechnungen und Bestellungen* (in der neuesten Version) bei Rechnungen, die du bekommst, ob die Angaben für den Vorsteuerabzug da sind (§ 14 UStG). Fehlt etwas, steht über den Registern etwa „Für den Vorsteuerabzug fehlen vielleicht: Steuernummer oder USt-IdNr. des Ausstellers, Leistungsdatum“. Sieh dann auf der Rechnung nach und trag die Angabe ein – oder bitte den Aussteller um eine berichtigte Rechnung. Bis 250 € brutto genügen weniger Angaben. Geprüft wird nicht bei Rechnungen ohne Umsatzsteuer, bei Versicherungsbeiträgen, Gutschriften und Rechnungen, die du selbst geschrieben hast. Ablago prüft nur, ob die Angaben da sind, nicht ob sie stimmen. Das ist keine Steuerberatung. Abschalten kann es die Verwaltung in den Einstellungen des Pakets.

    **Positionen aus der Rechnung lesen:** Im Menü **Mappe** einer Rechnung liest **Rechnungspositionen auslesen** (neueste Version des Pakets) Artikel, Menge und Preis aus dem Dokument. Ablago zeigt zuerst, was es gefunden hat und ob die Summe zum Rechnungsbetrag passt; angelegt werden nur die Zeilen, die du angehakt lässt. Vorhandene Positionen bleiben, wie sie sind. Bei einer E-Rechnung stimmen die Werte genau, bei einem Scan lies kurz gegen.

<span id="formatierter-text"></span>
??? info "Formatierter Text"
    Manche längeren Texte lassen sich formatieren. Über dem Feld steht eine kleine **Werkzeugleiste**: Markiere Text und klicke auf **F** (fett), *K* (kursiv), eine Überschrift, eine Liste, eine nummerierte Liste, ein Zitat oder einen Link. Mit **Schreiben** und **Vorschau** wechselst du zwischen Eingabe und fertiger Ansicht. Im Feld steht dann eine einfache Schreibweise, z. B. `**fett**` – das ist richtig so. **Vorschau** zeigt, wie es aussieht.

    ![Formatierter Text mit Werkzeugleiste](bilder/formatiert.png)

    Tippst du **@** und die ersten Buchstaben eines Namens, wählst du einen Benutzer aus. Er bekommt dann eine [Aufgabe](eingang.md) zu dieser Mappe.

    In Listen und in der Suche erscheint der Text ohne Formatierung.

<span id="passworter"></span>
??? info "Passwörter"
    In einem **Passwortfeld** (z. B. das Kennwort eines Kundenportals) steht nach dem Speichern nur „••••••••“. Das **Auge** zeigt das Passwort; jedes Anzeigen hält Ablago in der Historie der Mappe fest (wer, wann, welche Mappe – nicht das Passwort). **Ändern** nimmt ein neues Passwort auf, **Passwort entfernen** löscht es beim Speichern (bis dahin geht **Rückgängig**).

    ![Passwortfeld](bilder/passwortfeld.png)

    Passwörter erscheinen nie im Titel, in Listen oder in der Suche. Steht am Feld „nicht möglich“, ist noch kein Schlüssel für Passwörter eingerichtet.

### Auf andere Mappen verweisen

Ein **Verweis** verbindet zwei Mappen – die Rechnung mit ihrem Vertrag, den Vertrag mit dem Vertragspartner. Klick in das Feld (etwa „Vertrag suchen …“): Oben stehen unter **Vorschläge** die passenden Mappen, die du zuletzt geöffnet hast, darunter unter **Alle** alle, die in Frage kommen. Oft genügt ein Klick; sonst tippe ein paar Buchstaben des Titels – dann stehen nur noch die Treffer da, und der erste ist schon markiert. Mit der Tastatur wandern die **Pfeiltasten** durch die Liste, **Enter** übernimmt den markierten Eintrag, **Esc** schließt die Liste – nur die Liste: Deine Eingabe und deine Änderungen an der Mappe bleiben; erst ein zweites Esc verwirft wie gewohnt.

![Haus, Heizung, Wartungsvertrag, Rechnung und Fachbetrieb sind über Verweise miteinander verbunden](grafiken/zusammenhang.svg){ .grafik }

Ein gesetzter Verweis zeigt den Titel der Mappe als Link, davor das Symbol ihres Mappentyps. Das kleine **Kreuz** dahinter entfernt den Verweis; danach steht der Cursor im leeren Suchfeld, die Liste ist offen, und du wählst neu. Ein eigenes „Ändern“ gibt es nicht.

Bei Feldern, die **mehrere Verweise** erlauben (z. B. *Für Rechnungen* bei einer Zahlung), wiederholst du das. Das Suchfeld bleibt oben direkt unter der Beschriftung; die gewählten Mappen stehen **darunter**, jede mit einem kleinen **Kreuz** zum Entfernen. So wählst du überall mehrere Einträge aus einer Liste, auch die Mappentypen in der [Erweiterten Suche](ablage.md#erweiterte-suche).

Gibt es die Mappe noch nicht, wählst du den letzten Eintrag der Vorschläge, etwa **+ Vertrag anlegen …** – er steht immer dort, auch wenn es Treffer gibt. Findet Ablago zu deiner Eingabe nichts, steht oben „Vertrag „xyz“ nicht gefunden“ und darunter **+ Vertrag „xyz“ anlegen …**: Das Getippte steht dann schon als Bezeichnung in der neuen Mappe, wenn ihr Titel aus einem einzelnen Textfeld besteht. Der Eintrag öffnet ein kleines Fenster über der Seite – mit Kopf, Registern, Feldern und Speicherleiste wie jede Mappe. Am Kopf ziehst du es beiseite, damit du siehst, was dahinter steht. **Mappe speichern** legt die neue Mappe an, schließt das Fenster und trägt sie ins Feld ein; die Mappe, an der du gerade arbeitest, bleibt ungespeichert offen. **Entwurf verwerfen**, ✕ oder **Esc** schließen das Fenster ohne Änderung, danach steht der Cursor wieder am Feld. Den Eintrag gibt es nur, wenn du Mappen dieses Typs anlegen darfst.

??? info "Verweise aus anderen Feldern und auf mehrere Mappentypen"
    **Felder, die aus einem anderen folgen:** Manche Verweise ergeben sich aus einem anderen – wählst du bei einer Person die Niederlassung, füllt sich die Organisation, zu der sie gehört, und darunter steht „aus Niederlassung“. Das geschieht nur, wenn das Feld leer ist; steht schon eine andere Organisation darin, fragt Ablago „Organisation ändern?“. Trägst du von Hand eine andere Organisation ein, fragt Ablago, ob die Niederlassung geleert werden soll – mit **Behalten** bleibt sie, und am Feld steht der gelbe Hinweis. Welche Felder so zusammenhängen, ist am Mappentyp eingestellt.

    **Felder mit mehreren Mappentypen:** Manche Felder verweisen auf Mappen verschiedener Typen – etwa *betrifft* an einer Rechnung auf das Auto, die Heizung, die Wohnung oder einen Vertrag. Die Vorschläge stehen dann nach Typ gruppiert (z. B. *Fahrzeug*, *Wohnung*), und in jeder Gruppe stehen die Mappen oben, die du zuletzt geöffnet hast. Neben jeder gewählten Mappe steht ihr Typ mit Symbol, damit du „Golf“ (Fahrzeug) und „Golf“ (Vertrag) auseinanderhältst. **+ … anlegen …** steht für jeden Typ, in dem du anlegen darfst, am Ende der Vorschläge. Steht am Feld *alle vom selben Typ*, bietet Ablago nach der ersten Mappe nur noch Mappen ihres Typs an. Mappen, die du nicht sehen darfst, stehen wie überall nur als „(nicht sichtbar)“ da – ohne Titel und ohne Typ.

Ein Klick auf einen gesetzten Verweis öffnet die andere Mappe.

## Ändern

Öffne die Mappe, ändere die Angaben und klicke auf **Mappe speichern**. Solange etwas nicht gespeichert ist, steht unten „Ungespeicherte Änderungen“. **Änderungen verwerfen** stellt den gespeicherten Stand wieder her.

Willst du die Mappe mit ungespeicherten Änderungen verlassen, fragt Ablago nach.

Neben dem Titel stehen der Stern für die [Favoriten](ablage.md#favoriten) und das Menü **Mappe ▾** (Aufgabe vergeben, Erinnern, per E-Mail versenden, als PDF exportieren, Link kopieren). Bei jeder Mappe gibt es außerdem die Register **Notizen** (mit Zahl) und **Historie** – siehe [Notizen, Erwähnungen, Historie](zusammenarbeit.md) und [E-Mail, PDF und Link](versenden.md). Am Handy rollt die Reihe der Register waagerecht; ein Schatten am Rand zeigt, dass weitere folgen. Menüs wie **Mappe ▾**, **⋯**, **+ Neu** und dein Benutzermenü öffnen am Handy als Blatt von unten mit großen Einträgen; tippst du daneben, schließt es. Die Leiste mit **Mappe löschen**, **Verwerfen** und **Speichern** steht am Handy wie am Computer immer unten.

Manche Angaben sind nur zum Lesen da und haben einen gestrichelten Rahmen – zum Beispiel Name und E-Mail-Adresse in der Mappe eines Benutzers. Daneben steht, wo man sie ändert.

<span id="gleichzeitig-bearbeiten"></span>
??? info "Gleichzeitig bearbeiten"
    Dieselbe Mappe darf an mehreren Stellen gleichzeitig offen sein – am Laptop und am Handy, in zwei Fenstern oder bei zwei Personen im Haushalt. Beim Speichern schickt Ablago nur die Felder, die du **in diesem Fenster geändert** hast. Alles andere bleibt so, wie es gerade gespeichert ist.

    **Beispiel:** Lena hat die Mappe „Kfz-Versicherung“ am Laptop offen. Am Handy ändert sie den **Beitrag** und speichert. Danach ändert sie am Laptop nur die **Notiz** und speichert. Beides bleibt erhalten – der Laptop setzt den Beitrag nicht auf den alten Wert zurück, und es kommt keine Frage.

    Habt ihr **dasselbe Feld** geändert, fragt Ablago, bevor es etwas überschreibt:

    > Jonas hat „Beitrag“ um 17:04 auf „412,00 €“ geändert. Du wolltest „398,00 €“ eintragen.

    Wähle je Feld **Meins übernehmen** oder **Wert von Jonas behalten** und klicke auf **So speichern**. Warst du es selbst an einem anderen Gerät, heißt es **Den Wert von hier übernehmen** bzw. **Den anderen Wert behalten**. Deine übrigen Änderungen und die der anderen werden dabei ohne Frage zusammengeführt. **Zurück zum Bearbeiten** speichert noch nichts – deine Eingaben bleiben stehen. Was gegolten hat, steht wie jede Änderung in der [Historie](zusammenarbeit.md#historie).

    Das gilt für alle Felder, auch für Verweise und Mehrfachauswahl (dort zählt das ganze Feld) und für die Felder, aus denen der Titel entsteht. Eine Sperre („wird gerade bearbeitet“) gibt es nicht; Ablago fragt nur, wenn zwei Änderungen wirklich dasselbe Feld betreffen. Auch Automatiken wie das automatische Zuordnen von Post oder Pakete setzen keine Felder zurück, die du inzwischen geändert hast.

### Mehrere Mappen auf einmal ändern { #mehrere-andern }

Soll dasselbe Feld in vielen Mappen denselben Wert bekommen – etwa die **Kostenstelle** für alle Rechnungen eines Jahres –, wähle die Mappen in der [Ablage](ablage.md) aus und klicke in der Leiste unten auf **Felder ändern …**. Den Knopf sieht nur, wer die Gesamte Verwaltung hat oder eine Rolle mit dem Recht **Mehrere Mappen auf einmal ändern** (siehe [Rollen](benutzer-und-rollen.md#rollen)).

1. **Feld wählen.** Angeboten werden nur Felder, die es in allen ausgewählten Mappen als dasselbe Feld gibt (gleiche Kennung, gleiche Feldart, gleiche Verweisziele bzw. Auswahlwerte). Berechnete, geschützte und eindeutige Felder fehlen.
2. **Wie ändern?** **Nur leere Felder füllen**, **Überschreiben, auch wo schon ein Wert steht** oder **Feld leeren**.
3. **Wert eingeben.** Darunter steht, bei wie vielen Mappen schon ein Wert gesetzt ist, wie viele geändert und welche ausgelassen werden – mit Grund, etwa weil dir das Recht fehlt. Laufen bei dieser Änderung Automatisierungen, stehen sie dabei; „sendet nach außen“ heißt, dass sie E-Mails verschicken oder eine Adresse im Netz aufrufen.
4. **… Mappen ändern …** fragt noch einmal nach und startet dann.

Jede Mappe wird geändert wie von Hand: mit deinen Rechten, den Prüfregeln, einem Eintrag in der [Historie](zusammenarbeit.md#historie) und den Automatisierungen – Mappe für Mappe, damit eine Automatisierung, die E-Mails versendet, nicht alle auf einmal verschickt. Der Lauf geht im Hintergrund weiter, auch wenn du das Fenster schließt; ist er fertig, bekommst du eine Benachrichtigung. **Lauf abbrechen** hört nach der aktuellen Mappe auf; was schon geändert ist, bleibt.

Am Ende steht, wie viele Mappen geändert, **nicht übernommen** oder ausgelassen wurden, und warum. Hat jemand eine Mappe [zwischendurch geändert](#gleichzeitig-bearbeiten), überschreibt Ablago das nicht von sich aus: **Trotzdem überschreiben …** startet für genau diese Mappen einen neuen Lauf. Hat eine Automatisierung den Wert danach wieder geändert oder ist sie fehlgeschlagen, steht das mit einem Link zu ihrem Verlauf dabei.

## Inhalte übersetzen { #inhalte-ubersetzen }

Ist ein Brief, eine Notiz oder ein Feld in einer anderen Sprache, drückst du darunter **Übersetzung anzeigen** – den Knopf gibt es an langen Textfeldern (bei einzeiligen erst ab ein paar Wörtern), an Notizen und am Volltext eines Dokuments, sobald deine Ablage ein Paket zum Übersetzen hat. Übersetzt wird in deine Sprache aus [Mein Konto](profil.md#sprache), nur auf Knopfdruck.

- **Gekennzeichnet:** Über der Übersetzung steht **Maschinell übersetzt – nicht verbindlich** (mit der Sprache des Originals, wenn sie bekannt ist). Bei langen Texten siehst du den Fortschritt Abschnitt für Abschnitt.
- **Original:** Fährst du mit der Maus über die Übersetzung oder tippst du sie am Handy an, erscheint der gespeicherte Originaltext. Mit der Tastatur erreichst du ihn über **Original zeigen**. **Zurück zum Original** blendet die Übersetzung aus.
- **Nur zum Lesen:** Gespeichert und bearbeitet wird immer nur das Original. Die Übersetzung lässt sich nicht als Wert übernehmen; im Feld steht weiter das Original.
- **Wohin der Text geht:** Übersetzt das Paket auf dem Gerät deiner Ablage, verlässt der Text es nicht. Nutzt euer Ablago einen Dienst im Netz, steht an der Übersetzung, wohin der Text gegangen ist.
- Übersetzt wird nur, was du lesen darfst. Brauchst du den Knopf nicht, schaltest du ihn unter [Mein Konto](profil.md#ubersetzung-anzeigen) ab.

## Verknüpfungen

Das Register **Verknüpfungen** zeigt alle Mappen, die auf diese Mappe verweisen. Beim Vertragspartner siehst du so seine Verträge und Rechnungen, beim Vertrag seine Rechnungen – ohne dass du sie dort eintragen musst.

![Die Verträge eines Vertragspartners](bilder/verknuepfungen.png)

Je nach Einrichtung erscheinen die Mappen einer Gruppe als einfache Liste der Titel oder als **Tabelle** mit Spalten, etwa die Rechnungen mit Betrag, Datum und *bezahlt*. Ein Klick auf eine Zeile öffnet die Mappe.

![Rechnungen eines Vertragspartners als Tabelle](bilder/verknuepfungen-tabelle.png)

**Was gefüllt ist, steht oben:** die Gruppe mit dem neuesten Eintrag zuerst, in jeder Gruppe die zehn neuesten Mappen. **Mehr anzeigen** holt weitere, und mit einem Klick auf den Namen klappst du eine Gruppe zu.

**Noch nicht gefüllt:** Darunter steht für jeden Mappentyp, zu dem es hier noch nichts gibt, ein kleiner Knopf, etwa **+ Gutachten**. Ein Klick legt eine neue Mappe an, die schon auf diese Mappe verweist. Bei den gefüllten Gruppen geht das mit **+ … anlegen** in der Überschrift – zum Beispiel eine neue Rechnung zu diesem Vertrag. Post erscheint erst, wenn welche zugeordnet ist.

Bei einer neuen Mappe ist das Register noch leer: Verknüpfungen entstehen erst, wenn die Mappe gespeichert ist und andere auf sie verweisen.

### Teile einer Mappe { #teile }

Manche Mappen gehören immer zu einer anderen – etwa die **Positionen** einer Rechnung. Solche **Teile** stehen nur an ihrer **übergeordneten Mappe** (meist als Tabelle mit „+ Position“), nicht in den Ansichten, unter *Zuletzt geöffnet* oder in der Suche. Suchst du nach etwas, das in einer Position steht, findest du die Rechnung; in der Trefferliste steht dann „gefunden in Rechnungsposition „3. Bohrmaschine““. Öffnest du einen Teil direkt, steht oben **Teil von …** mit einem Link zurück zur übergeordneten Mappe. Neue Teile legst du an der übergeordneten Mappe an. Löschst du sie, gehen ihre Teile mit – und kommen beim Wiederherstellen aus dem Papierkorb mit ihr zurück. Welche Mappentypen Teile sind, ist in der Werkbank eingestellt.

??? info "Zugehörigkeit oder Bezug"
    Jeder Verweis hat eine Art, die in der Werkbank festgelegt ist; an der Mappe steht sie nicht. **Zugehörigkeit** heißt: gehört dazu (die Rechnung gehört zum Vertrag). **Bezug** heißt: hat nur damit zu tun (die Rechnung kommt von diesem Aussteller). Das hilft bei Auswertungen wie „alles zum Haus“, damit dort nicht jede Rechnung desselben Handwerkers auftaucht – und beim [Löschen mit verknüpften Mappen](#mit-verknupften-mappen-loschen): Mitgelöscht wird nur, was dazugehört.

### Im Notfall { #im-notfall }

An der Mappe einer Person steht im Menü **Mappe** **Im Notfall**. Die Seite stellt zusammen, was Angehörige im Ernstfall brauchen: Patientenverfügung, Vorsorgevollmacht, Testament, Organspende- und Notfallausweis – mit Art, Stand, wo das Original liegt, wer den Ort kennt und wer bevollmächtigt ist. Darunter steht unter **Wen anrufen**, wer mit Telefon und E-Mail weiterhilft.

Was auf der Seite steht, bringen die Pakete mit, etwa **Verfügungen**, **Vollmachten** und **Gesundheit**. Gezeigt wird alles, was auf die Person zeigt und noch gilt; Aufgehobenes und Widerrufenes fehlt. Du siehst nur, was du lesen darfst. Mappen, die du nicht lesen darfst, zählt die Seite nur.

Mit **Drucken** kommt die Seite schwarz auf weiß auf ein Blatt, ohne Links und Hinweise. Leg es zu den Originalen oder gib es einer Vertrauensperson. Drucken darf, wer die Person auch als PDF exportieren darf.

Die Seite ist nicht das [Notfallblatt](begriffe.md#notfallblatt) der Werkbank: Das braucht die Verwaltung, um Ablago selbst wiederherzustellen.

## Löschen

Unten links in der Mappe steht **Mappe löschen**. Nach einer Rückfrage kommt die Mappe mit ihren Dokumenten in den [Papierkorb](ablage.md#papierkorb); dort lässt sie sich eine Zeit lang wiederherstellen. Ist der Papierkorb ausgeschaltet, ist sie sofort endgültig weg.

In der Rückfrage wählst du den **Grund** – *Nicht mehr nötig*, *Frist abgelaufen*, *Auf Verlangen der betroffenen Person* oder *Sonstiges* – und kannst eine kurze Anmerkung dazuschreiben. Beides steht im Löschprotokoll, mit dem sich nachweisen lässt, dass und warum gelöscht wurde; Titel und Inhalte der Mappe stehen dort nicht. Schreib in die Anmerkung deshalb keine Namen.

??? info "Wenn Löschen gerade nicht geht"
    Geht Löschen gerade nicht, ist der Knopf gesperrt: gestrichelter Rand, Schloss, daneben ein kleines **ⓘ**. Ein Klick auf den Knopf oder das ⓘ öffnet die Begründung direkt am Knopf; Esc oder ein Klick daneben schließt sie wieder:

    - **Es verweisen noch andere Mappen darauf.** Die Begründung zählt sie auf – mit Links dorthin (bei vielen die ersten acht und „und … weitere“). Entferne zuerst dort den Verweis. So kann kein Vertrag verschwinden, zu dem noch Rechnungen gehören. Verschickte E-Mails und andere [Post](post.md) halten das Löschen nicht auf.
    - **Archivmodus:** Die Aufbewahrungsfrist läuft noch; vorher lässt sich die Mappe von niemandem löschen.
    - **Berechtigungen:** Du darfst Mappen dieses Mappentyps nicht löschen. Das steht in den Berechtigungen.
    - **Teile, die du nicht löschen darfst:** Hat die Mappe [Teile](#teile), gehen sie beim Löschen mit. Darfst du einen davon nicht löschen, bleibt alles stehen, und Ablago sagt, wie viele es sind.

    ![Gesperrter Knopf „Mappe löschen“ mit gestricheltem Rand, Schloss und geöffneter Begründung](bilder/mappe-loeschen-warum.png)

    Benutzer und Systemrollen lassen sich in der Ablage gar nicht löschen; dort fehlt der Knopf.

### Doppelte zusammenführen { #zusammenfuhren }

Hast du eine Organisation oder Person zweimal angelegt, etwa beim schnellen Zuordnen neuer Post, machst du daraus eine. Öffne die Mappe, die bleiben soll, und wähle im Menü **Mappe** **Mit anderer zusammenführen …**:

1. **Doppelte Mappe suchen:** die zweite Mappe desselben Mappentyps.
2. **Vorschau:** Wo die beiden verschiedene Werte haben, wählst du je Feld, welcher bleibt. Darunter steht, was mitkommt: Dokumente, Notizen, offene Aufgaben und Verweise anderer Mappen und Post.
3. **Zusammenführen:** Die Dokumente, Notizen und Aufgaben kommen in die bleibende Mappe, alle Verweise anderer Mappen und Post zeigen danach auf sie. Die zweite Mappe kommt in den [Papierkorb](#loschen); wiederhergestellt ist sie leer.

In der [Historie](zusammenarbeit.md#historie) beider Mappen steht ein Eintrag **zusammengeführt**, bei der bleibenden mit den Werten, die du verworfen hast. Zusammenführen darf, wer beide Mappen ändern und die zweite löschen darf – und alle Mappen ändern darf, die auf die zweite verweisen. Fehlt dir ein Recht, sagt die Vorschau, woran es liegt. Benutzer, Rollen und Post lassen sich nicht zusammenführen.

### Mit verknüpften Mappen löschen

Willst du eine Mappe **mit allem, was an ihr hängt**, loswerden – etwa einen Vertragspartner, mit dem es seit Jahren nichts mehr gab, samt Verträgen, Rechnungen und Dokumenten –, nimm **Mappe ▾ → Mit verknüpften Mappen löschen …** (abgesetzt ganz unten im Menü, mit Papierkorb-Symbol). Lässt sich die Mappe allein nicht löschen, weil noch andere auf sie verweisen, steht derselbe Weg auch unter **Warum ist Löschen gesperrt?** am Löschknopf. Du brauchst dafür das Recht, die Mappe zu löschen.

![Vorschau als Baum: was mitgeht und was bleibt](bilder/mit-verknuepften-loeschen.png)

??? info "Schritt für Schritt"
    1. **Vorschau als Baum:** Ablago sammelt alle Mappen, die zu dieser Mappe gehören, und die Mappen, die wiederum zu diesen gehören (Vertragspartner → Verträge → Rechnungen → Lieferscheine …), mit der Zahl ihrer Dokumente. Die **Tiefe** stellst du ein (Vorgabe 5 Ebenen); Äste klappst du mit ▸/▾ auf und zu. Jede Mappe steht nur einmal da, auch bei Kreisen.
        - **Nur nach unten:** Mitgelöscht wird nur, was auf die gelöschte Mappe verweist. Mappen, auf die sie selbst verweist (z. B. eine Kategorie, ein Ablageort oder beim Löschen einer Rechnung der Vertragspartner), gehören nie dazu – auch nicht über eine mitgelöschte Mappe: Der Lieferschein einer Rechnung geht mit, sein Verweis auf den Vertragspartner wird aber nicht verfolgt.
        - **Nur über Zugehörigkeit:** Mitgelöscht wird nur über Verweise der [Verweisart](begriffe.md#verweisart) **Zugehörigkeit** (die Rechnung gehört zum Vertrag). Hängt eine Mappe nur über einen **Bezug** dran – z. B. ein Vertrag mit diesem Vertragspartner als *Ansprechpartner*, Post mit *Für* oder *Zugeordnet zu* –, bleibt sie; nur der Verweis wird entfernt. Was an ihr hängt, sammelt Ablago nicht.
    2. **Kennzeichnungen** je Mappe:
        - ✅ **wird gelöscht**.
        - 📎 **nur über Bezug verbunden** – bleibt immer, nur der Verweis wird entfernt (dabei steht das Feld, z. B. „über Ansprechpartner (Bezug)“). Nimmst du den Haken weg, bleibt auch der Verweis – und damit die Mappe, auf die er zeigt.
        - 🔗 **hängt auch an anderen Mappen** – z. B. eine Rechnung, die zusätzlich auf einen anderen Vertrag verweist. Vorschlag: **nur den Verweis entfernen, Mappe behalten**; im Auswahlfeld kannst du sie stattdessen **mitlöschen**.
        - 🔒 **Aufbewahrungsfrist läuft noch** ([Archivmodus](begriffe.md#archivmodus)) – wird **nie** gelöscht; dabei steht, ab wann sie weg darf.
        - ⛔ **kein Löschrecht** – wird nie gelöscht.
    3. **Auswählen:** Jede Mappe hat ein Kästchen (Vorgabe: an). Nimmst du den Haken weg, bleibt sie. **Was bleibt, hält fest, worauf es verweist:** Bleibt eine Rechnung (abgewählt, gesperrt oder ohne Recht), bleiben auch ihr Vertrag und der Vertragspartner – dabei steht, warum. Dasselbe gilt, wenn eine Mappe außerhalb der Vorschau (zu tief, nicht sichtbar) noch darauf verweist. Verweise werden nur entfernt, wo du „nur Verweis entfernen“ gewählt hast.
    4. **Zusammenfassung:** Unten steht, was geschieht, z. B. „37 Mappen und 112 Dokumente werden in den Papierkorb gelegt; 3 bleiben wegen Aufbewahrungsfrist; 2 Verweise werden entfernt.“
    5. **Bestätigen:** Zum Bestätigen tippst du den Namen der Mappe ein.

    **Erinnerung zum Fristende:** Bleibt die Mappe stehen, weil Mappen darunter noch in der Aufbewahrungsfrist sind, legt Ablago dir an ihr eine [Erinnerung](begriffe.md#erinnerung) zum Tag nach dem spätesten Fristende an – „Müller GmbH kann ab 01.01.2032 gelöscht werden – „Mit verknüpften Mappen löschen“ erneut ausführen“. An dem Tag steht sie unter „Zu erledigen“; ein Klick öffnet die Mappe, und du löschst erneut.

    Alles geht als **ein Vorgang** in den [Papierkorb](ablage.md#papierkorb): Dort stellst du mit **Alle wiederherstellen** alle Mappen und Dokumente gemeinsam wieder her – auch die Verweise untereinander und die Verweise, die an bleibenden Mappen entfernt wurden. In der Historie jeder Mappe steht „in den Papierkorb gelegt – mit verknüpften Mappen gelöscht“ mit der Zahl der Mappen und Dokumente. Ist der Papierkorb ausgeschaltet, ist das Löschen sofort endgültig; die Rückfrage sagt das.

Fehlt der Knopf, dürfen Mappen dieses Mappentyps nicht gelöscht werden.

## Was du sehen und ändern darfst

Wer Ablago verwaltet, kann je Mappentyp festlegen, wer Mappen anlegen, lesen, bearbeiten, löschen und Passwörter darin sehen darf – zum Beispiel, dass nur die Buchhaltung Rechnungen bearbeitet oder dass vertrauliche Mappen nur ihre Verantwortlichen sehen. Was für dich gilt, steht unter Mein Konto unter [Meine Berechtigungen](profil.md#meine-rechte).

Auch an jeder **Ansicht** kann er Rechte setzen: wer sie **sieht**, wer dort mit **+ ‹Mappentyp›** **anlegen** darf und wer aus ihr **exportieren** darf. Eine Ansicht zeigt dir aber nie Mappen, die du am Mappentyp nicht lesen darfst.

Das merkst du so:

- **Mappen, die du nicht lesen darfst**, tauchen in Listen, Suche, Zählern und Favoriten nicht auf. Verweist eine Mappe auf eine solche, steht dort *nicht sichtbare Mappe* ohne Link, auch in der Historie.
- **Ohne Bearbeiten** zeigt eine Mappe ihre Felder und Dokumente nur an; unten steht „Nur lesen“. Notizen und Aufgaben gehen trotzdem.
- **Ohne Löschen** ist „Mappe löschen“ gesperrt (gestrichelt mit Schloss; das ⓘ daneben sagt, warum), **ohne Anlegen** fehlt der Knopf zum Anlegen (z. B. „+ Rechnung“), **ohne Passwörter sehen** fehlt das Auge an Passwortfeldern.
- **Ohne Exportieren** fehlen in einer Ansicht die Knöpfe zum Exportieren; Ansichten, die du nicht sehen darfst, fehlen im Baum.
- Hängen deine Rechte von einem Feld ab (etwa „Verantwortlich“) und würdest du dir mit einer Änderung selbst das Lesen oder Bearbeiten nehmen, fragt Ablago vor dem Speichern nach.
- Bei der Auswahl von Benutzern (Verantwortlich, Erwähnungen, Vertretung, Aufgaben) erscheinen nur die, die du sehen darfst.
- Deinen **Papierkorb** siehst du immer; was du daraus wiederherstellst, siehst du danach aber nur, wenn du die Mappe lesen darfst.
