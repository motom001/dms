# Was Ablago darf

Statt bei jedem Paket und jedem Mappentyp einzeln nachzufragen, legst du **einmal** fest, was Ablago darf. Ablago hält sich im Server daran – auch, wenn jemand die Oberfläche umgeht – und fragt innerhalb dieser Grenze bei der Einrichtung nicht mehr einzeln nach. Installierst du später in der Werkbank ein neues Paket mit Code, zeigt die Vorschau seine Rechte, und du bestätigst sie einmal mit einem Haken – auch innerhalb der Grenze. Nur bei **Alles erledigen, ich prüfe danach** installiert Ablago [Pakete, die ein Brief braucht](#fehlende-pakete), ohne diese Rückfrage. So weißt du bei jedem Paket, was es darf.

Die Karte **Was Ablago darf** steht ganz oben in der [Übersicht der Werkbank](uebersicht.md). Sie zeigt deine beiden Antworten als zwei Sätze. Mit **Ändern …** siehst du die beiden Fragen als Knopfreihen, von wenig nach viel. Darunter steht, was die gewählte Antwort bedeutet, mit ihrem vollen Namen: Der Knopf **Nur hier** steht für „Auch Helfer, die nur hier arbeiten“. Ändern darf nur, wer **Gesamte Verwaltung** hat; sehen können die Karte alle, die verwalten.

## Was passt zu uns? { #was-passt }

**Im Zweifel: die empfohlenen Antworten.** Mit **Nur hier** und **Vorlegen** bleibt alles in Ablago, und nichts wird ohne euch übernommen. Beides könnt ihr jederzeit [ändern](#aendern).

Welche Pakete darf Ablago nutzen?

| So ist es bei euch | Das passt |
| --- | --- |
| Wir wollen erst einmal nur ablegen und alles selbst einrichten. | **Keine** |
| Fertige Vorlagen wie Haushalt oder Verträge reichen uns. | **Nur Vorlagen** |
| Ablago soll uns helfen, aber unsere Unterlagen sollen das Gerät nicht verlassen. | **Nur hier** (empfohlen) |
| Wir möchten einen KI-Assistenten fragen, außer Haus sichern oder Daten abrufen, etwa den Prüfbericht beim KBA. | **Auch im Netz** |

Wie viel soll Ablago von sich aus tun?

| So ist es bei euch | Das passt |
| --- | --- |
| Wir ordnen jeden Brief selbst ein und möchten keine Vorschläge. | **Nichts** |
| Wir möchten Tipparbeit sparen, aber jeden Brief kurz ansehen. | **Vorlegen** (empfohlen) |
| Bei uns kommt viel Post an, und es genügt uns, danach darüberzuschauen. | **Alles erledigen** |

**Vor der Wahl von Alles erledigen:** Fehlt für einen Brief ein Paket, verbindet sich Ablago dann selbst mit dem Katalog im Internet und installiert es, ohne zu fragen. Welche Pakete das sein dürfen, sagt eure erste Antwort – mit **Auch im Netz** also auch solche, die Daten an Dienste im Netz schicken. Mehr dazu unter [Fehlende Pakete](#fehlende-pakete).

**Unterlagen, die niemand sonst sehen soll:** Auch mit **Auch im Netz** könnt ihr einzelne Mappentypen in Ablago lassen, etwa Gesundheit. Das legt ihr in der [Feinabstimmung](#feinabstimmung) fest.

## Frage 1: Welche Pakete darf Ablago nutzen? { #pakete }

| Antwort | Was dazukommt |
| --- | --- |
| **Keine – nur Ablago selbst** | Ihr richtet Mappentypen und Abläufe selbst ein. Was Ablago mitbringt, etwa die Texterkennung, arbeitet trotzdem. |
| **Nur Vorlagen** | Dazu fertige Mappentypen und Ansichten wie Haushalt oder Verträge – ohne eigenen Code. |
| **Auch Helfer, die nur hier arbeiten** (empfohlen, Vorgabe) | Dazu Pakete mit eigenem Code, etwa ein Trennblatt oder eine KI auf diesem Gerät. Nichts verlässt Ablago. |
| **Auch Helfer, die Dienste im Netz nutzen** | Dazu Pakete, die Dienste im Netz nutzen – im Internet oder bei euch zu Hause: Sicherung an ein entferntes Ziel, Mails über einen Versanddienst, ein KI-Assistent. Sie bekommen Inhalte aus allen Mappentypen. Welche Mappentypen hinausdürfen, legt ihr in der [Feinabstimmung](#feinabstimmung) fest. Auch Ablago selbst sieht dann beim Einrichten ohne Rückfrage im Netz nach, etwa nach deinem [Mailserver](e-mail-versand.md#server-und-port-finden). |

Bei allen anderen Antworten fragt Ablago für den einzelnen Fall, bevor es beim Einrichten im Netz nachsieht, und sagt dazu, was hinausgeht.

Woran Ablago erkennt, wozu ein Paket gehört, steht im Paket selbst: ohne eigenen Code ist es eine Vorlage, mit Code und ohne Adressen im Netz ein Helfer, der nur hier arbeitet, mit Adressen im Netz (auch einer Dienst-Adresse aus den Einstellungen) ein Helfer, der Dienste im Netz nutzt – ob der Dienst im Internet oder bei euch zu Hause läuft, etwa eine KI auf dem NAS.

- **Installieren und Aktualisieren:** Ein Paket über der Grenze lässt sich nicht installieren. Die Vorschau sagt in Worten, warum, etwa „„Übersetzung“ nutzt Dienste im Netz – das habt ihr nicht erlaubt.“, und bietet **Erlauben …** an.
- **Updates:** Hebt ein Update ein Paket über die Grenze (zum Beispiel nutzt es neu Dienste im Netz), installiert Ablago es nicht: „Das Update für „Übersetzung“ nutzt neu Dienste im Netz – das habt ihr nicht erlaubt.“ Die installierte Fassung läuft weiter.
- **Was Ablago mitbringt** (eingebaute Helfer) läuft auf jeder Antwort: Texterkennung, PDF/A, Volltext und Umwandeln aus dem offiziellen Katalog, ohne Internet – samt ihren Zusätzen wie weiteren Sprachen der Texterkennung. Ein Paket eines anderen Herausgebers, das so einen Helfer ersetzt, folgt Frage 1.

## Feinabstimmung: Welche Mappentypen dürfen an Dienste im Netz gehen? { #feinabstimmung }

„Auch Helfer, die Dienste im Netz nutzen“ ist **eine Entscheidung**: Pakete mit Netz wie der KI-Assistent bekommen Inhalte aus **allen Mappentypen** – auch Post und Gesundheit, auch Mappentypen, die später dazukommen. Sollen einzelne Mappentypen in Ablago bleiben, legt ihr das hier fest:

1. Werkbank → Übersicht → Karte **Was Ablago darf** → **Feinabstimmung: Welche Mappentypen dürfen an Dienste im Netz gehen?** aufklappen.
2. Bei den Mappentypen, die in Ablago bleiben sollen – zum Beispiel *Gesundheit* und *Post* –, den Haken wegnehmen. Das wirkt sofort für alle Pakete mit Netz. Neben der Überschrift steht, wie viele hinausdürfen: „Alle“, „Alle außer 2“ oder „Keine“.

Den Weg zeigt auch der Rundgang **Festlegen, was an Dienste im Netz gehen darf** (Assistent → Tipps). Am Mappentyp steht derselbe Haken unter *Berechtigungen* („Darf an Dienste im Netz gehen“); dort wird er mit **Mappentyp speichern** übernommen. Die Seite eines Pakets mit Netz und die Meldung „An … ging nichts: Das Dokument liegt im Mappentyp …“ führen mit **Zur Feinabstimmung** hierher.

- **Pakete ohne Netz** – etwa *KI lokal – Ähnlichkeit* oder die Texterkennung – betrifft die Feinabstimmung nie: Sie bekommen alle Mappentypen, nach ihren Berechtigungen.
- **Beim Installieren** eines Pakets mit Netz sagt die Vorschau, wer was bekommt, etwa „„KI-Assistent“ schickt Inhalte aus allen erlaubten Mappentypen an die Adresse aus der Einstellung „Dienst-Adresse“. In Ablago bleiben: Gesundheit.“ Beim Paket *Gesundheit* steht ein Hinweis, wenn schon ein Paket mit Netz aktiv ist.
- **Bestehende Installationen** behalten ihre bisherige Liste; neue Mappentypen dürfen dort erst hinaus, wenn ihr sie erlaubt. Die Übersicht fragt einmal „Bisher dürfen nur diese Mappentypen an Dienste im Netz gehen – alle erlauben?“. **Alle Mappentypen erlauben** in der Feinabstimmung stellt auf „alle Mappentypen“ um (mit [frischer Anmeldung](verwalten.md#frische-anmeldung)); soll einer in Ablago bleiben, nimmst du danach den Haken weg.
- Wer eine Mappe *sieht*, regeln weiter die [Berechtigungen](berechtigungen.md) – eine zweite, versteckte Sperre für Dienste im Netz gibt es dort nicht.

## Frage 2: Wie viel soll Ablago von sich aus tun? { #selbst }

- **Nichts von sich aus**
- **Erkennen und vorlegen** (empfohlen, Vorgabe)
- **Alles erledigen, ich prüfe danach**

| Antwort | Was Ablago tut |
| --- | --- |
| **Nichts von sich aus** | Ablago erkennt nichts und schlägt nichts vor; Post ordnet ihr selbst zu. Was mitgelieferte Abläufe tun, läuft weiter: Erinnerungen aus Paketen, „Post für dich“ und genau gelesene Werte, die ein Ablauf übernimmt. |
| **Erkennen und vorlegen** | Ablago erkennt Post und schlägt in **Wohin gehört das?** vor, wohin sie gehört und was in die Felder kommt. Übernommen wird erst, wenn ihr es bestätigt. |
| **Alles erledigen, ich prüfe danach** | Ablago ordnet sicher erkannte Post selbst zu, füllt dort **nur leere Felder** aus dem Dokument (überschreibt nie), trägt in die Post selbst **Von**, **Datum** und **Betreff** ein, solange dort noch nichts bzw. nur der Tag der Ankunft oder der Dateiname vom Scanner steht (als Betreff Mappentyp und Absender, ohne erkannten Mappentyp die Betreffzeile des Briefs), gibt Dokumenten, die noch heißen wie vom Scanner oder Handy, einen passenden Namen, und legt eine neue Mappe an, wenn der Mappentyp sicher erkannt ist und es noch keine passende Mappe gibt. Das steht unter [Zum Nachsehen](https://help.ablago.app/benutzer/aktuell/nachsehen/) – mit **Rückgängig**; bestätigen muss es niemand. **Fehlt für einen Brief ein Paket, verbindet sich Ablago selbst mit dem Katalog im Internet und installiert es, ohne zu fragen** ([Fehlende Pakete](#fehlende-pakete)). |

**Dienste im Netz:** Steht bei Frage 1 zusätzlich **Auch Helfer, die Dienste im Netz nutzen**, holt Ablago dabei auch Daten, die ein Paket zu einem Code auf dem Dokument anbietet – etwa beim KBA den Prüfbericht zum QR-Code einer Hauptuntersuchung. Einmal je Mappe, direkt nach dem Zuordnen oder Anlegen. Liegt die Post noch in *Neue Post*, holt Ablago die Daten beim Prüfen ohne Nachfrage, für die nächste Post schon im Voraus. Ohne diese Erlaubnis wartet das Angebot auf den Knopf. Abgerufene Werte kommen in leere Felder und ersetzen nur, was Ablago eben selbst gelesen hat (etwa einen falsch gelesenen Kilometerstand). Fehlt für einen Verweis die Mappe, etwa die Prüfstelle, legt Ablago sie an. Mappentypen, die laut [Feinabstimmung](#feinabstimmung) nicht hinausdürfen, bleiben außen vor; jeder Abruf steht unter [Externe Dienste](speicherplatz.md#externe-dienste) und unter Zum Nachsehen.

Werte, bei denen sich Ablago unsicher ist, übernimmt es nie von selbst. Mappentypen mit **Hier nie automatisch zuordnen** und Mappentypen im Archivmodus bleiben auch bei „Alles erledigen“ beim Vorschlag.

**Neue Mappe nur mit bestandenem Selbsttest:** Eine neue Mappe legt Ablago ohne Rückfrage nur für Mappentypen an, die der [Selbsttest](texterkennung.md#selbsttest) bestätigt: mindestens 20 Beispiele und unter 1 % „sicher, aber falsch“ – in beide Richtungen, also weder dieser Typ falsch erkannt noch ein anderes Dokument fälschlich als dieser Typ. Ohne Selbsttest, mit einem abgebrochenen oder für zu wenige Beispiele bleibt es beim Vorschlag. Korrigiert ihr einen sicher erkannten Mappentyp zweimal in 30 Tagen, legt Ablago ihn wieder vor, bis ein neuer Selbsttest ihn bestätigt. Ob ein Mappentyp ohne Rückfrage abgelegt wird, steht im Selbsttest in der Spalte **Ohne Rückfrage ablegen**.

Bevor ihr auf **Alles erledigen, ich prüfe danach** erhöht, zeigt Ablago, was dann direkt ändert: Ablago selbst (mit den Mappentypen, die ausgenommen sind) und die Pakete, die Dokumente erkennen oder einordnen. Gespeichert wird erst mit **Verstanden und speichern**.

Was Ablago danach gleich erledigen kann, etwa vorhandene Post durchgehen, bietet die Karte [zum Ankreuzen](#nachholen) an. Bei einzelner Post tut **Neu erkennen** dasselbe.

### Region Deutschland { #region-deutschland }

Das Paket **Region Deutschland** liegt Ablago bei. Es hält die Feiertage der Bundesländer aktuell und hilft, Werbung in neuer Post zu erkennen. Installationen mit Land Deutschland und deutscher Standardsprache, die es noch nicht haben, bekommen es nach dem Update je nach euren Antworten:

| Antwort | Was mit dem Paket geschieht |
| --- | --- |
| Frage 1: **Keine – nur Ablago selbst** | Nichts, auch kein Hinweis. |
| Frage 2: **Nichts von sich aus** | Nichts, auch kein Hinweis. |
| Frage 2: **Erkennen und vorlegen** | Die Übersicht bietet es an. **Installieren** genügt; mit **Nein, danke** fragt Ablago nicht wieder. |
| Frage 2: **Alles erledigen, ich prüfe danach** | Ablago installiert es beim Start selbst. Die Übersicht sagt es danach, bis ihr den Hinweis ausblendet. |

- Euer Bundesland und die Fälligkeiten eurer Fristen bleiben, wie sie sind.
- Eine Verbindung ins Internet ist dafür nicht nötig.
- Wer das Paket ablehnt oder entfernt, bekommt es nicht noch einmal angeboten. Installieren lässt es sich weiter unter [Pakete](pakete.md).
- Wechselt ihr erst später auf „Alles erledigen, ich prüfe danach“, installiert Ablago das Paket beim nächsten Start, wenn ihr es nicht schon abgelehnt habt.

### Fehlende Pakete { #fehlende-pakete }

Bei **Alles erledigen, ich prüfe danach** holt Ablago ein Paket selbst, sobald ein Brief in *Neue Post* es braucht. Danach erkennt es den Brief neu. Das geschieht in drei Fällen:

- **Ein Mappentyp fehlt:** Der Brief passt sicher zu einem Mappentyp aus einem [Paket, das nicht installiert ist](texterkennung.md#fehlende-pakete), etwa ein Kontoauszug zu *Finanzen*.
- **Eine Ergänzung hilft:** Der Brief gehört sicher zu einem Mappentyp, für den es im Katalog eine Ergänzung gibt. Bei einer Hauptuntersuchung ist das *Fahrzeuge – Abruf beim KBA*. Liest noch kein Paket den QR-Code, kommt *Barcodes* dazu.
- **Eine Datei bleibt ohne Vorschau oder Text:** Ablago liest den Dateityp nicht selbst, ein Paket aber schon, etwa *Bildformate* für TIFF oder *Office und E-Mail* für Word. Das gilt für jedes neue Dokument, nicht nur für Post.

Wie weit Ablago dabei geht, sagt eure Antwort auf Frage 1:

| Frage 1 | Was Ablago selbst installiert |
| --- | --- |
| **Keine – nur Ablago selbst** | nichts |
| **Nur Vorlagen** | Pakete ohne eigenen Code, etwa *Finanzen* oder *Gesundheit* |
| **Auch Helfer, die nur hier arbeiten** | dazu Pakete mit eigenem Code, die nichts hinausschicken, etwa *Verträge* oder *Barcodes* |
| **Auch Helfer, die Dienste im Netz nutzen** | dazu Pakete, die Daten an Dienste im Netz schicken, etwa der Abruf beim KBA. Dorthin geht der Link aus dem QR-Code des Prüfberichts. Mappentypen, die laut [Feinabstimmung](#feinabstimmung) in Ablago bleiben, gehen nicht hinaus. |

- Eine Rückfrage gibt es nicht. Was dazukam, steht an der Post unter [Zum Nachsehen](https://help.ablago.app/benutzer/aktuell/nachsehen/) und unter **Werkbank → Pakete**.
- An den Katalog geht nur die Anfrage nach der Liste und dem Paket, nichts aus dem Brief.
- Braucht das Paket weitere Pakete, kommen sie mit. Dürfte eines davon nicht dazukommen, installiert Ablago keines.
- **Beim Angebot bleibt es**, wenn ihr erst etwas eintragen müsst (Adresse oder Zugangsdaten, etwa beim KI-Assistenten), wenn es Namen schon gibt, wenn das Paket von sich aus E-Mails oder Aufrufe verschicken würde und bei allem, was [immer eine eigene Entscheidung bleibt](#immer).
- Was ihr entfernt, installiert Ablago nicht noch einmal von selbst.
- Bei **Erkennen und vorlegen** bietet Ablago fehlende Pakete am Brief an und [Ergänzungen dort, wo sie fehlen](texterkennung.md#ergaenzungen); bei **Nichts von sich aus** geschieht nichts.
- **Schon vorher Alles erledigen gewählt?** Dann fragt die Übersicht einmal, ob ihr damit einverstanden seid. Bis zu eurem **Einverstanden** bietet Ablago fehlende Pakete nur an.

### Zusatzsprachen der Texterkennung { #zusatzsprachen }

Bei **Alles erledigen, ich prüfe danach** installiert Ablago eine Zusatzsprache der [Texterkennung](texterkennung.md#weitere-sprachen) selbst, wenn mindestens drei Dokumente in dieser Sprache da sind. Das geschieht, wenn jemand unter **Werkbank → Pakete** auf **Nach neuen Versionen suchen** klickt – für Sprachen ruft Ablago den Katalog nicht von sich aus ab. Was dazugekommen ist, steht danach auf der Seite.

- Bei den anderen Antworten bietet Ablago die passende Sprache nur an.
- Es geht nur um Pakete aus dem offiziellen, signierten Katalog, die nichts als Sprachdaten enthalten: ohne Rechte und ohne Netz. Alle anderen Ergänzungen installiert ihr selbst.
- Eine Sprache, die ihr entfernt, installiert und zeigt Ablago im Hinweis nicht wieder. Beim Paket Texterkennung unter **Dazu passend** bleibt sie zu finden.

### Post automatisch zuordnen { #post-zuordnen }

Die Antwort gilt für **alle Mappentypen** – ihr müsst „Alles erledigen“ nicht je Mappentyp noch einmal einschalten. Ablago ordnet Post zu, wenn die Erkennung sicher ist (Absender eindeutig, genau eine passende Mappe); der Empfänger bekommt die Aufgabe **Automatisch zugeordnet – bitte prüfen** mit **Rückgängig**. Verweist genau eine Mappe auf den Absender – etwa sein Vertrag –, geht die Post dorthin, sonst zum Absender selbst. Bei **Nichts von sich aus** und **Erkennen und vorlegen** ordnet Ablago nicht selbst zu, sondern schlägt in **Wohin gehört das?** vor.

Am Mappentyp steht nur noch die **Ausnahme**: im Abschnitt *Erkennung* **Hier nie automatisch zuordnen**, etwa für Verträge (siehe [Mappentypen](mappentypen.md#erkennung)). Gibt es solche Ausnahmen, stehen sie in der Karte unter **Post automatisch zuordnen: Ausnahmen**; **Alle angleichen** hebt sie auf.

**Bestehende Installationen:** Wo der frühere Schalter „Post automatisch zuordnen“ aus war, gilt „Hier nie automatisch zuordnen“ – nichts wird still auf automatisch gestellt. Wo er an war, ordnet Ablago jetzt nur noch bei „Alles erledigen, ich prüfe danach“ zu. Die Übersicht sagt das einmal; **Ausnahmen ansehen** führt zur Karte, **Ausblenden** lässt alles, wie es ist.

## Was immer eine eigene Entscheidung bleibt { #immer }

Auf jeder Antwort fragt Ablago weiter einzeln nach bei:

- einem fremden oder unsignierten Katalog und einem Herausgeber, den es noch nicht gab,
- Rechten an der Verwaltung oder an Sicherungen,
- dem Paket Gesundheit, wenn schon ein Paket mit Netz aktiv ist – ein Hinweis in der Vorschau, mit dem Weg zur [Feinabstimmung](#feinabstimmung),
- allem, was schon heute eine frische Anmeldung braucht.

## Ändern { #aendern }

- **Erhöhen** braucht eine frische Anmeldung. Die Änderung steht mit altem und neuem Wert im Nachweis-Journal (Zugang und Rechte), und alle mit Verwaltungsrecht bekommen eine Mail. Es passiert nichts von selbst: Kein Paket wird installiert, kein Mappentyp freigegeben.
- **Senken** wirkt sofort und steht im Journal. Passen installierte Pakete nicht mehr zur neuen Antwort, nennt Ablago sie vorher mit Grund; mit **Anhalten und speichern** werden sie [angehalten](pakete.md#anhalten) – ihre Mappentypen, Mappen und Einstellungen bleiben.

### Was jetzt möglich ist { #nachholen }

Nach dem Erhöhen zeigt die Karte, was **neu möglich** ist, und fragt: **Soll Ablago das gleich erledigen?** Darunter steht, was gerade ansteht. Alles ist angekreuzt; was Ablago lassen soll, wählst du ab.

| Punkt | Wann er dasteht |
| --- | --- |
| **Angehaltene Pakete fortsetzen** | Sie waren angehalten, weil sie nicht erlaubt waren, und sind es jetzt. |
| **Beschädigte Pakete reparieren** | Einem Paket aus dem Katalog fehlen Mappentypen oder Ansichten. |
| **Empfohlene Pakete installieren** | Sie fehlen, und Ablago darf [Pakete selbst holen](#fehlende-pakete). [Region Deutschland](#region-deutschland) steht auch bei „Erkennen und vorlegen“ da. |
| **Dokumente mit Fehler noch einmal lesen** | Die Texterkennung ist an ihnen gescheitert. |
| **Briefe in Neue Post durchgehen** | Sie sind noch nicht zugeordnet. Je nach Antwort ordnet Ablago zu oder legt nur vor. |

**Ausgewähltes erledigen** startet die Punkte nacheinander. An jedem steht, ob er läuft, erledigt ist oder was nicht ging. **Nicht jetzt** schließt die Liste. Mit **Nachsehen, was zu tun ist** holst du sie jederzeit wieder.

Von Hand angehaltene und entfernte Pakete bleiben, wie sie sind. Updates stehen nicht in der Liste, denn sie brauchen eine Vorschau: [Pakete](pakete.md).

## Bei der Einrichtung { #einrichtung }

Der Einrichtungsassistent stellt beide Fragen im Schritt [Was darf Ablago?](installation.md#was-darf-ablago), vor den Paketen. Danach richtet Ablago die [technischen Pakete](installation.md#pakete-dazuholen) selbst ein, passend zur ersten Antwort und nur aus dem offiziellen, signierten Katalog; was nicht erlaubt ist, lässt es weg und nennt den Grund. Das gibt es nur bei der Einrichtung: Später kommen keine Pakete von selbst dazu, mit drei Ausnahmen: [Region Deutschland](#region-deutschland), das Ablago beiliegt, [fehlende Pakete](#fehlende-pakete), die ein Brief braucht, und passende [Zusatzsprachen](#zusatzsprachen).

## Anbieter und Einrichtungsdatei { #anbieter }

In der [Einrichtungsdatei](einrichtungsdatei.md) stehen beide Antworten unter `darf`. Ein Anbieter, der Ablago für andere betreibt, legt dort mit `hoechstens` Höchstwerte fest. Der Server setzt sie durch; höhere Antworten sind in der Karte ausgegraut, darunter steht „Ausgegraute Antworten hat euer Anbieter gesperrt.“

## Nach dem Update { #update }

Installationen, die es schon vor dieser Version gab, bekommen Antworten, mit denen sich nichts ändert: bei Frage 1 „Auch Helfer, die Dienste im Netz nutzen“ – so viel, wie bisher ging –, bei Frage 2 „Erkennen und vorlegen“. Nichts wird angehalten, nichts wird ungefragt strenger oder lockerer. Einmal erscheint in der Übersicht der Hinweis „Neu: Was Ablago darf – bitte einmal ansehen“. Neue Installationen starten mit den empfohlenen Antworten.
