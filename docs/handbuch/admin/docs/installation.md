# Einrichtung und Betrieb

Wie du Ablago installierst – auf Synology, UGREEN, QNAP, TrueNAS, Unraid, umbrelOS, ZimaOS, CasaOS oder jedem Server mit Docker –, steht im eigenen Bereich **[Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/)**. Diese Seite beschreibt, was danach kommt: den Einrichtungsassistenten, die Anbindung an die Datenbank, Ordner, Einstellungen und den Betrieb hinter einem Reverse-Proxy.

--8<-- "ausgeblendet-schritt.md"

Ablago läuft – **empfohlen** – als zwei Container: die Anwendung (`ghcr.io/motom001/dms`) und PostgreSQL (`postgres:18`). Alternativ gibt es **`ghcr.io/motom001/dms-komplett`**, in dem beides in einem Container läuft (Gegenüberstellung unter [Ein oder zwei Container?](https://help.ablago.app/installieren/aktuell/#ein-oder-zwei-container)). Bei jedem Push auf `main` baut GitHub Actions beide Images neu (Tag `main`, zusätzlich je Commit ein Kurz-Hash und je Release die Versionsnummer).

!!! warning "Erst einrichten, dann freigeben"
    Mach Ablago erst über einen Reverse-Proxy oder Port-Freigabe erreichbar, wenn die Einrichtung abgeschlossen ist. Der Einrichtungscode schützt zwar davor, dass ein Fremder sie übernimmt – sicherer ist es trotzdem.

## Der Einrichtungsassistent

Beim ersten Aufruf führt ein Assistent in bis zu zwölf Schritten durch die Einrichtung. Jeder Schritt hat oben ein **?**, das genau den passenden Abschnitt hier öffnet. Schritte, die deine Installation nicht braucht, fehlen in der Schrittleiste und in der Zählung: aus dem Heimnetz meist der [Code](#einrichtungscode), mit schon angebundener Datenbank (z. B. im Image `dms-komplett` oder mit `ABLAGO_DATABASE_URL`) die [Datenbank](#datenbank). Dann sind es zehn Schritte.

**Erst sammeln, dann einrichten:** Sprache, Code, Datenbank und „Neu oder Sicherung“ wirken sofort, weil sie technisch nötig sind. Ab „Ablage“ sammelt der Assistent nur: Name der Ablage, dein Konto, wofür du Ablago nutzt, was Ablago darf, Pakete und Optionales. Angelegt wird dabei **nichts**. Mit **Zurück** oder einem Klick in die Schrittleiste kommst du jederzeit zu jedem dieser Schritte. Am Ende zeigt die [Zusammenfassung](#zusammenfassung) alles auf einer Seite, und erst **Jetzt einrichten** legt los. Brichst du vorher ab oder lädst die Seite neu, bleibt keine halbe Einrichtung zurück. Deine Eingaben merkt sich der Browser bis dahin, Passwörter nicht.

**Keine einzelnen Speichern-Knöpfe:** In jedem Schritt übernimmt **Weiter** alles, was in den Feldern steht, auch Vorschläge, die du nicht geändert hast (sie tragen den Hinweis „vorgeschlagen – wird mit „Weiter“ übernommen“). Leer gelassene Felder bleiben leer, und es gibt keine versteckten Vorgaben. **Zurück** und **Weiter** stehen in jedem Schritt unten an derselben Stelle.

**Aus Konfigurationsdatei laden:** Oben rechts, klein neben der Hilfe, lädst du eine gespeicherte Einrichtung. Ablago füllt dann alle Schritte vor und springt zur Zusammenfassung, oder zum ersten Schritt, der nicht passt (mit dem Grund). Passwörter stehen nie in der Datei, der Assistent fragt sie ab. Aufbau, Schema und Beispiel: [Einrichtung als Datei](einrichtungsdatei.md).

### Sprache { #sprache }

![Sprache](bilder/einrichtung-sprache.png)

Der erste Schritt fragt, in welcher Sprache Ablago mit dir spricht: **Deutsch** oder **English**. Vorgeschlagen ist die Sprache deines Browsers. Die Wahl gilt sofort für den Assistenten und wird mit **Jetzt einrichten** zur Sprache der Installation und zu deiner eigenen. Später änderst du sie unter [Werkbank → Sprache und Region](sprachen.md), jede Person ihre eigene unter Mein Konto.

### Einrichtungscode

![Einrichtungscode](bilder/einrichtung-code.png)

Richtest du Ablago **aus dem Heimnetz** ein, also vom Rechner oder Handy zu Hause, überspringt der Assistent diesen Schritt. Dasselbe gilt in den **ersten 5 Minuten nach jedem Start**, auch von außerhalb: Wer Ablago gerade gestartet hat, richtet es meist gleich ein. Kommst du später, starte den Container einfach neu. Das Fenster gilt für den **Beginn**: Wer darin anfängt, richtet in diesem Browser in Ruhe zu Ende ein (höchstens zwei Stunden). Fragt Ablago doch einmal mitten im Assistenten nach dem Code – etwa in einem anderen Browser –, steht das Feld dafür im aktuellen Schritt; deine Eingaben bleiben erhalten. Erst danach wird nach einem Code gefragt, wenn du Ablago **von außerhalb** aufrufst, etwa über eine Port-Freigabe oder einen Reverse-Proxy, nach einem Code wie `K7PX-3MNA-Q9TR`. So kann kein Fremder aus dem Internet die Einrichtung übernehmen. Der Code steht an zwei Stellen:

- im **Protokoll des Containers** – in der Docker-Oberfläche des NAS den Container `app` des Projekts öffnen und das Protokoll ansehen (bei UGREEN *Docker → Container → dms-app → Protokoll*, bei Synology *Container Manager → Container → Details → Protokoll*) oder `docker compose logs app` (bei [dms-komplett](https://help.ablago.app/installieren/aktuell/komplett/): `docker compose logs dms`), bei einem Cloud-Anbieter im Protokoll (Log) des Containers in dessen Oberfläche. Gesucht ist die Zeile `Einrichtungscode für Ablago: XXXX-XXXX-XXXX`;
- in der Datei **`EINRICHTUNGSCODE`** im Ordner `geheim` – im Container `/data/geheim`, auf dem NAS mit der Vorlage `/volume1/docker/dms/geheim`, bei einem Cloud-Anbieter im Volume für `/data`.

Wo genau das bei deinem Gerät ist, zeigt die Anleitung deiner Plattform unter [Wie komme ich an ein DMS?](https://help.ablago.app/installieren/aktuell/) – für Synology, UGREEN, QNAP, Unraid, TrueNAS, umbrelOS, ZimaOS, CasaOS und andere.

Nach „Jetzt einrichten“ ist der Code wertlos; Ablago löscht die Datei. Nach zehn falschen Versuchen sperrt es die Eingabe für zehn Minuten.

**Eigener Code oder Link.** Willst du nicht im Protokoll suchen, gibt es zwei weitere Wege:

- **Eigenen Code festlegen.** Trag in der Compose-Datei `ABLAGO_EINRICHTUNGSCODE` mit deinem eigenen Code ein, mindestens 12 Buchstaben und Ziffern, davon 6 verschiedene. Der Assistent fragt dann nach genau diesem Code. Ein schwächerer Wert zählt nicht: Ablago nennt im Protokoll den Grund und erzeugt einen zufälligen Code. Den eigenen Code schreibt Ablago nicht ins Protokoll. Wer Ablago automatisch bereitstellt, etwa ein Hoster, kann den Code stattdessen vorab in die Datei `EINRICHTUNGSCODE` im Ordner `geheim` legen. Nimm die Variable nach der Einrichtung wieder heraus, sonst steht sie weiter in der Compose-Datei und in `docker inspect`.
- **Link schicken.** Das Protokoll nennt neben dem Code die Zeile `Link zum Weitergeben: <Adresse von Ablago>/#einrichtungscode=XXXX-XXXX-XXXX`. Setze die Adresse ein, unter der Ablago von außen erreichbar ist, und schicke den Link an die Person, die einrichtet. Wer ihn öffnet, überspringt den Schritt. Der Code steht hinter dem `#`: Diesen Teil schickt der Browser nie an Ablago oder einen Reverse-Proxy, er landet also in keinem Zugriffsprotokoll. Ablago nimmt ihn gleich nach dem Öffnen aus der Adresszeile.

Code, Link und Zeitfenster gelten nur bis „Jetzt einrichten“. Wer den Link oder den Code hat, kann die Einrichtung übernehmen – schicke ihn also nur an die Person, die einrichtet, und möglichst kurz vorher. Das Zeitfenster stellst du mit `ABLAGO_EINRICHTUNGSFENSTER` ein (Minuten, `0` schaltet es ab).

Was als Heimnetz zählt, prüft Ablago wie beim [Notfallzugang](anmeldeschutz.md): private Adressen, hinter einem Reverse-Proxy nur mit passendem `ABLAGO_TRUST_PROXY`. Teilst du dein Netz mit Menschen, denen du die Einrichtung nicht überlassen willst (etwa in einer WG oder einem Wohnheim), verlangt `ABLAGO_EINRICHTUNGSCODE=immer` den Code auch im Heimnetz.

### Datenbank

![Datenbank](bilder/einrichtung-datenbank.png)

Server (in der Vorlage `db`), Port `5432`, Datenbank und Benutzer `dms` und das Passwort aus der `.env`. **Verbindung prüfen** meldet verständlich, was nicht stimmt – Server nicht erreichbar, Passwort falsch, Datenbank fehlt (mit Knopf zum Anlegen, wenn der Benutzer das darf). **Übernehmen und weiter** speichert die Anbindung und startet Ablago – ohne Neustart des Containers; die Tabellen legt es selbst an. Der Schritt entfällt, wenn eine Anbindung schon funktioniert (siehe [Datenbank-Anbindung](#datenbank-anbindung)).

### Neu einrichten oder wiederherstellen

![Neu einrichten oder wiederherstellen](bilder/einrichtung-wahl.png)

Bei einer leeren Datenbank fragt Ablago, ob du neu anfängst oder eine Sicherung zurückholst. **Wiederherstellen** führt in den Ablauf unter [Wiederherstellen](wiederherstellen.md#neues-nas-alte-sicherung) mit eigenem Fortschritt und endet bei der Anmeldung mit den bisherigen Zugangsdaten. **Neu einrichten** führt zum Sammeln.

### Name deiner Ablage { #haushalt }

![Name deiner Ablage](bilder/einrichtung-mandant.png)

Der Name deiner Ablage, meist der Name der Familie („Familie Mustermann“) oder deines Betriebs („Büro Mustermann“). Er erscheint als Schriftzug in der Kopfzeile, im Browser-Tab und auf der Anmeldeseite (änderbar unter **Werkbank → [Designs](designs.md)**).

### Dein Konto { #dein-konto }

![Dein Konto](bilder/einrichtung-konto.png)

Zuerst wählst du, **wie ihr euch anmeldet**: **Mit E-Mail-Adresse und Passwort** (links und vorgewählt; vor dem Verwalten fragt Ablago das Passwort erneut ab – gut, wenn Ablago aus dem Internet erreichbar ist) oder **Nur mit Passwort** (am einfachsten, aber auch weniger sicher: kein Benutzername, die Namen der Konten stehen auf der Anmeldeseite, die E-Mail-Adresse ist freiwillig, dazu ein freiwilliger Kennworthinweis). Einen Kennworthinweis gibt es nur bei „Nur mit Passwort“ – sonst sähe ihn jeder, der deine E-Mail-Adresse kennt. Ein Passwort ist immer Pflicht; abschalten lässt es sich erst später, solange es nur ein Konto gibt (siehe [Wie ihr euch anmeldet](benutzerprofile.md#schutzart)). Dann Name, E-Mail-Adresse und Passwort **deines eigenen Kontos**. Ablago prüft schon beim Tippen: Ist das Passwort zu kurz, passt die Wiederholung nicht oder verrät der Kennworthinweis das Passwort, steht der Grund direkt unter dem betroffenen Feld; **Weiter** springt dann zum ersten Feld, das nicht passt. Das Passwort legst du hier direkt fest, einen Einladungslink für dich selbst gibt es nicht. Ein eigenes Konto „Administrator“ und einen „ersten Benutzer“ daneben gibt es nicht: Dein Konto bekommt **Gesamte Verwaltung** und arbeitet ganz normal in der Ablage (siehe [Wer darf Ablago verwalten?](verwalten.md)).

> Im Alltag arbeitest du ohne Verwaltungsrechte. Zum Einrichten wechselst du über „Ablago verwalten“. So kann aus Versehen nichts Wichtiges kaputtgehen.

**Weiter** prüft Adresse und Passwort gleich, angelegt wird das Konto aber erst mit **Jetzt einrichten**. Danach bist du angemeldet, und zwar gleich im [Verwaltungsmodus](verwalten.md#der-verwaltungsmodus). Die **Zwei-Faktor-Anmeldung** bietet dir der Assistent am Ende an ([Fertig](#fertig)). Weitere Personen lädst du nach der Einrichtung unter **Werkbank → Benutzer** ein – die Übersicht erinnert daran, dass eine zweite Person verwalten können sollte.

### Nutzung { #nutzung }

![Nutzung](bilder/einrichtung-nutzung.png)

**Wofür nutzt du Ablago?** Drei Antworten: **Für zu Hause**, **Für meine Arbeit oder meinen Betrieb** oder **Beides**. Weiter geht es erst mit einer Antwort; ändern kannst du sie später unter **Werkbank → [Eigene Organisation](organisation.md#nutzung)**.

- **Für meine Arbeit oder meinen Betrieb** und **Beides** setzen das Merkmal [beruflich genutzt](organisation.md#nutzung): Mappentypen zeigen dann ihre beruflichen Felder, und Pakete, die bei beruflicher Nutzung länger aufbewahren, richten das beim Installieren gleich so ein.
- Die Antwort **bestimmt mit, welche Pakete Ablago wählt** ([Pakete](#pakete-dazuholen)): zu Hause Basis, Haushalt, Verträge sowie Rechnungen und Bestellungen; beruflich Basis, Verträge, Rechnungen und Bestellungen, Finanzen, Kontierung, Compliance und Auskunftsersuchen; bei „Beides“ alle davon ohne Auskunftsersuchen – soweit es sie im Katalog gibt und [Was darf Ablago?](#was-darf-ablago) sie erlaubt.
- **Wie viel soll die Werkbank zeigen?** Nach der Antwort wählst du eine der fünf Stufen *Einsteiger*, *Haushalt*, *Selbständig*, *Betrieb* oder *Alles*. Vorgewählt ist zu Hause *Einsteiger*, bei „Beides“ *Selbständig*, für die Arbeit oder den Betrieb *Betrieb*. Umstellen kannst du das später für alle, die verwalten (siehe [Werkbank anpassen](uebersicht.md#werkbank-anpassen)).
- **Möchtest du mit Demo-Daten starten?** Eine eigene Frage in diesem Schritt: **Ja, mit Demo-Daten** lädt mit **Jetzt einrichten** die erfundenen Unterlagen von Lena und ihrer Familie, **Nein, gleich leer** nicht. Vorgewählt ist zu Hause *Ja*, beruflich *Nein*. Die nötigen Pakete kommen beim Laden mit; unter **Werkbank → [Demo-Daten](demodaten.md)** sind die Unterlagen mit einem Klick wieder weg.

**Deine Organisation:** Bei beruflicher Nutzung fragt der Schritt gleich darunter nach deiner eigenen Organisation – Name, Anschrift, E-Mail und Telefon. Nur der Name ist Pflicht, alles andere ist freiwillig. Mit **Jetzt einrichten** legt Ablago daraus eine Organisation mit dem Merkmal [eigene Organisation](organisation.md) an; so weiß Ablago, wer „wir“ sind, etwa für Auskünfte nach der DSGVO. Dafür braucht es das Paket **Basis** (ab 1.7.0) – ist eine Organisation angegeben, ist Basis Pflicht, und die Zusammenfassung meldet, wenn es fehlt. Lässt du alle Felder leer, legt Ablago keine an; das geht auch später in der Ablage.

### Was darf Ablago? { #was-darf-ablago }

![Was darf Ablago?](bilder/einrichtung-darf.png)

Hier legst du **einmal** fest, was Ablago darf – für die ganze Installation (siehe [Was Ablago darf](was-ablago-darf.md)). Die empfohlenen Antworten sind schon gewählt und passen für die meisten; dann genügt **Weiter**. Unter jeder Frage steht, was die gewählte Antwort bedeutet. **Was passt zu uns?** führt zu einer [Entscheidungshilfe](was-ablago-darf.md#was-passt).

Mit den empfohlenen Antworten gelten die Rechte der Pakete als erteilt: Der Schritt [Pakete](#pakete-dazuholen) fragt nicht noch einmal einzeln nach. Wählst du andere Antworten oder im Schritt [Nutzung](#nutzung) die Werkbank-Stufe *Alles*, zeigt er die Rechte einzeln.

- **Welche Pakete darf Ablago nutzen?** *Keine – nur Ablago selbst*, *Nur Vorlagen*, **Auch Helfer, die nur hier arbeiten** (empfohlen) oder *Auch Helfer, die Dienste im Netz nutzen*. Was Ablago mitbringt, etwa die Texterkennung, läuft auf jeder Antwort.
- **Wie viel soll Ablago von sich aus tun?** *Nichts von sich aus*, **Erkennen und vorlegen** (empfohlen) oder *Alles erledigen, ich prüfe danach*. Bei *Alles erledigen* steht darunter, was Ablago dann selbst macht; mit **Verstanden und weiter** bist du damit einverstanden. Kommt die Antwort aus einer [Einrichtungsdatei](einrichtungsdatei.md), fragt der Assistent diesen Schritt trotzdem ab.

Gespeichert wird mit **Jetzt einrichten**, vor den Paketen. Hat dein Anbieter in der [Einrichtungsdatei](einrichtungsdatei.md) Höchstwerte festgelegt, sind höhere Antworten ausgegraut und gesperrt. Ändern kannst du alles später in der [Werkbank-Übersicht](uebersicht.md) unter **Was Ablago darf**. Änderst du hier die Antwort auf die erste Frage, wählt Ablago die Pakete im nächsten Schritt neu.

### Pakete dazuholen { #pakete-dazuholen }

![Diese Pakete richtet Ablago für euch ein](bilder/einrichtung-pakete.png)

Installiert wird erst mit **Jetzt einrichten**; hier siehst du nur, was kommt. Erst in diesem Schritt fragt Ablago den [offiziellen Paketkatalog](pakete.md) ab – vorher baut es keine Verbindung dafür auf. Die Anfrage geht an catalog.ablago.app (ausgeliefert von GitHub Pages); dabei geht nur die Anfrage selbst hinaus, keine Daten aus deiner Ablage.

**Land:** Ganz oben steht das Land, in dem du lebst; Deutschland ist vorgewählt. Tippe einfach den Namen: Ablago findet das Land in deiner Sprache, auf Englisch und in der Landessprache, „Schweiz“ also auch als „Switzerland“ oder „Suisse“. Danach richten sich Ämter, Vorlagen und Feiertage. Wechselst du es, wählt Ablago die Pakete neu: In Österreich kommt etwa „Region Österreich“ statt „Region Deutschland“, und zu „Ämter & Papiere“ der österreichische Teil. Später änderst du es unter [Sprache und Region](region.md).

**Diese Pakete richtet Ablago für euch ein:** Ablago wählt die Pakete selbst – passend zu [Was darf Ablago?](#was-darf-ablago), zu deiner Antwort im Schritt [Nutzung](#nutzung) und zu dem, was der Katalog empfiehlt (darunter Texterkennung und Benachrichtigungen). Die Liste zeigt je Paket einen Satz, ohne Haken. Nutzt ein Paket Dienste im Netz, steht das Ziel dabei („Nutzt Dienste im Netz: …“). Was die Antwort auf die erste Frage nicht erlaubt, steht darunter unter **Nicht dabei**, mit einem Satz Grund – etwa „„KI-Assistent“ nutzt Dienste im Netz – das habt ihr nicht erlaubt.“ Dabei gilt:

- Ablago wählt **nur bei der Einrichtung** und **nur aus dem offiziellen, gültig signierten Katalog**. Ist der Katalog nicht gültig signiert, wählt es nichts von selbst.
- **Nie über die erste Frage hinaus:** Ein Paket über der Grenze kommt nicht in die Auswahl; auch der Server installiert es nicht.
- Bei deutscher Sprache ist **Region Deutschland** dabei: Feiertage der Bundesländer und Hinweise auf Werbung in neuer Post. Unter „Selbst auswählen“ kannst du es abwählen.
- **Später kommen aus dem Katalog keine Pakete von selbst dazu**, auch wenn er neue empfiehlt. Für bestehende Installationen gibt es eine Ausnahme: [Region Deutschland](was-ablago-darf.md#region-deutschland).
- Die Liste der installierten Pakete und wer sie gewählt hat (Ablago oder du) steht im Nachweis-Journal (Betrieb, Pakete).

**Mit „Empfohlen“** steht alles auf dieser einen Seite, unter der Auswahl je eine Zeile:

- **Rechte:** Die [Rechte](pakete.md#rechte-eines-pakets) der Pakete mit Code liegen in der gewählten Grenze und gelten damit als erteilt. **Rechte ansehen** klappt sie im Einzelnen auf. Im Nachweis-Journal (Betrieb, Pakete) steht, dass sie mit der Grenze erteilt wurden.
- **Automatisierungen:** etwa „13 Erinnerungen und Prüfungen sind an“. **Ansehen und ändern** zeigt die Schalter.

**Weiter** übernimmt die Auswahl. Einen eigenen Schritt gibt es nur noch für das, was wirklich fehlt: Pflicht-Einstellungen, Namen bei Konflikten und heikle Rechte mit eigenem Haken.

**Mit „Anpassen“** (oder der Werkbank-Stufe *Alles*) führt **Weiter** wie bisher zu den Fragen der Pakete in Schritten: die Rechte aller Pakete mit Code, Namen nur bei Konflikten, mitgelieferte Automatisierungen und Pflicht-Einstellungen, dann **Pakete übernehmen und weiter** (siehe [Mehrere Pakete in einem Schritt installieren](pakete.md#mehrere-pakete-in-einem-schritt-installieren)). Nach Beispielen fragt schon der Schritt [Nutzung](#nutzung).

**Selbst auswählen** zeigt den ganzen Katalog wie unter Werkbank → Pakete. Was die erste Frage nicht erlaubt, ist ausgegraut, mit dem Grund in Worten. **Abhängigkeiten kommen mit**, z. B. „Basis“ für „Haushalt“; **Weitere Sprachen?** fragt nach Zusatzsprachen der Texterkennung. **Ablagos Auswahl zeigen** führt zurück. **Überspringen** geht jederzeit; Pakete holst du später unter **Werkbank → [Pakete](pakete.md)**.

Ist der Katalog nicht erreichbar (kein Internet), sagt der Schritt das deutlich: Es fehlen dann die Pakete, etwa die Texterkennung. Überspring den Schritt und hol die Pakete nach der Einrichtung unter **Werkbank → Pakete**, dort auch mit einer **Sammeldatei**, die du an einem anderen Gerät auf der Katalog-Webseite zusammengestellt hast (siehe [Pakete ohne Internet installieren](pakete.md#pakete-ohne-internet-installieren)).

### Optionales

![Optionales](bilder/einrichtung-optional.png)

Fünf gleich aufgebaute Abschnitte, ohne eigene Speichern-Knöpfe:

- **Adresse von Ablago**, vorgeschlagen mit der Adresse im Browser. Feld leeren, wenn Ablago keine feste Adresse haben soll.
- **Region:** das Bundesland für die Feiertage, anfangs *keins*. Das Land wählst du beim Schritt [Pakete dazuholen](#pakete-dazuholen); in anderen Ländern stehen hier dessen Regionen, wenn du sein Regionspaket mitnimmst. Die Zeitzone stellst du unter [Werkbank → Einstellungen → Sprache und Region](region.md) ein.
- **E-Mail-Versand:** erst nach dem Häkchen „E-Mail-Versand jetzt einrichten“. Für den [E-Mail-Versand](e-mail-versand.md) genügen mit **Hilf mir dabei** meist deine Adresse und dein Passwort; Server, Benutzer und Absender schlägt der Assistent vor und kennzeichnet sie. Muss er den Server im Netz suchen, fragt er vorher, außer du hast **Auch im Netz** erlaubt. Kennst du die technischen Daten, wähle **Ja, ich trage sie ein**. **Weiter** übernimmt alles in die Zusammenfassung. Eingerichtet wird der Versand erst mit **Jetzt einrichten**. Testen kannst du ihn nach der Einrichtung unter **Werkbank → E-Mail und Adresse**.
- **Notfallkontakte:** Vertrauenspersonen für den Ernstfall, mit Name, E-Mail und wahlweise Telefon und Notiz. Sie bekommen keinen Zugang, nur eine kurze Info-Mail ohne Link, sobald der Versand eingerichtet ist, und stehen auf dem Notfallblatt unter „Wen fragen?“. Eingetragen werden sie mit **Jetzt einrichten**, später pflegst du sie unter [Werkbank → Verschlüsselung](verschluesselung.md#notfallkontakte). In der Konfigurationsdatei stehen sie bewusst nicht – es sind Daten Dritter.

Alles lässt sich auch später in der Werkbank einstellen.

### Zusammenfassung

![Zusammenfassung](bilder/einrichtung-zusammenfassung.png)

Alles auf einer Seite, je Abschnitt mit **Ändern**: Ablage, dein Konto (mit „Gesamte Verwaltung“), Nutzung (mit Vorlage der Werkbank und deiner Organisation), was Ablago darf (zwei Sätze), Pakete (mit der Zahl der eingeschalteten Automatisierungen und ob Ablago sie gewählt hat) und Optionales. Passwörter stehen dort nur als „gesetzt“. Nach **Ändern** führt **Weiter** zurück zur Zusammenfassung; alles andere bleibt, wie es war.

**Als Datei speichern** legt die Einrichtung als [Konfigurationsdatei](einrichtungsdatei.md) ab, ohne Passwörter und ohne Schlüssel.

**Jetzt einrichten** prüft alles noch einmal und führt es dann aus, mit Fortschritt: Ablage und dein Konto anlegen, Schlüssel erzeugen, Adresse, Bundesland, Nutzung, was Ablago darf und E-Mail-Versand speichern, Pakete installieren, deine Organisation anlegen und die Demo-Daten laden. Klappt etwas nicht, steht dort, was und warum – jede Meldung einmal. Lassen sich die Pakete nicht installieren, hält das die Einrichtung nicht auf: Der Grund steht an der Stufe, Organisation und Demo-Daten folgen trotzdem, und die Pakete holst du unter Werkbank → Pakete nach. Was schon erledigt ist, bleibt erhalten; mit **Ändern** korrigierst du die Angabe, mit **Erneut versuchen** geht es an dieser Stelle weiter. Doppelt angelegt wird nichts.

### Fertig: Notfallblatt { #fertig }

![Fertig](bilder/einrichtung-fertig.png)

Beim Einrichten hat Ablago einen neuen **Schlüssel** erzeugt. Er verschlüsselt gespeicherte Passwörter und alle Sicherungen (siehe [Verschlüsselung](verschluesselung.md)); das [Notfallblatt](verschluesselung.md#notfallblatt) enthält ihn zum Ausdrucken, dazu den **Notfallcode**, mit dem du wieder hineinkommst, wenn du dich ausgesperrt hast ([Ich komme nicht mehr hinein](was-ist-passiert.md#kein-zugang)). **Einrichtung abschließen** geht erst, wenn du das Notfallblatt heruntergeladen hast. Druck es aus und leg es zu deinen wichtigen Unterlagen, denn ohne Schlüssel lässt sich keine Sicherung zurückholen.

Das Notfallblatt herunterzuladen ist eine [heikle Handlung](verwalten.md#frische-anmeldung): Dauerte „Jetzt einrichten“ länger als 10 Minuten (etwa mit vielen Paketen), fragt Ablago vorher noch einmal dein Passwort ab.

Darunter bietet der Assistent die **Zwei-Faktor-Anmeldung** an – mit **Jetzt einrichten** (Authenticator-App am Handy, danach die Wiederherstellungscodes sichern) oder **Später**. Sie ist freiwillig; einrichten lässt sie sich jederzeit unter **Mein Konto → Sicherheit → Zwei-Faktor-Anmeldung**. Richtest du sie jetzt ein, fragt Ablago beim Abschließen einmal Passwort und Code ab, weil sich deine Anmeldung geändert hat.

Läuft der Assistent über **HTTPS** (oder auf `localhost`), bietet er danach einen **Passkey** an: **Jetzt hinzufügen** legt ihn auf diesem Gerät an (Fingerabdruck, Gesicht oder PIN), **Später** geht auch – jederzeit unter **Mein Konto → Sicherheit → Passkeys**. Ohne HTTPS fehlt das Angebot, weil Passkeys dort nicht gehen (siehe [Passkeys](anmeldeschutz.md#passkeys)).

Dazu Links zu beiden Handbüchern, „Problem melden“ als vorbereitetes GitHub-Issue und der Hinweis auf GitHub Sponsors.

**Wohin es danach geht:** Hast du im Schritt [Nutzung](#nutzung) **Für zu Hause** und die Stufe *Einsteiger* gewählt, beendet **Einrichtung abschließen** den Verwaltungsmodus und öffnet die Startseite der Ablage – dort wartet die Karte **Leg deinen ersten Brief ab** ([Startseite](https://help.ablago.app/benutzer/aktuell/startseite/#erster-brief)). Mit jeder anderen Wahl öffnet sich die Werkbank. Der Rundgang durch die Werkbank startet in beiden Fällen erst, wenn du sie zum ersten Mal öffnest.

Danach: Wie es weitergeht, steht kurz unter [Einrichten in fünf Schritten](fuenf-schritte.md) – unter **Werkbank → [Sicherung](sicherung.md)** den Zeitplan einschalten, eigene [Mappentypen](mappentypen.md) anlegen und weitere [Benutzer einladen](benutzer.md) – am besten auch eine zweite Person, die verwalten darf.

**Für Selbständige und kleine Betriebe:** Hast du im Schritt [Nutzung](#nutzung) „Beides“ gewählt, ist die Stufe **Selbständig** vorgewählt – mit Nummernkreisen, Archivmodus, Datenschutz und allem aus *Haushalt*. Bei „Für meine Arbeit oder meinen Betrieb“ ist es **Betrieb**, dazu mit Rundgängen und Designs. Sonst ist die schlanke Stufe *Einsteiger* vorgewählt; umstellen kannst du jederzeit unter **Werkbank → Werkbank anpassen** (siehe [Übersicht](uebersicht.md)).

## Datenbank-Anbindung

Die Anbindung an PostgreSQL steht in der Datei `datenbank.json` im Ordner `/data/geheim` (nur für den Container lesbar, mit Passwort). Sie ist **führend**:

- **Gibt es die Datei**, nimmt Ablago sie – auch wenn in der Compose-Datei `ABLAGO_DATABASE_URL` gesetzt ist. Weicht die Variable ab, weist die Werkbank-Übersicht darauf hin; sie wird ignoriert und kann entfernt werden.
- **Gibt es sie nicht, aber `ABLAGO_DATABASE_URL`** (bisherige Installationen), prüft Ablago die Variable beim Start und übernimmt sie in die Datei. Danach ist die Variable überflüssig.
- **Gibt es sie nicht, aber `ABLAGO_DB_PASSWORT`** (Vorlagen für Synology, UGREEN, QNAP, TrueNAS, Unraid), nimmt Ablago die Standard-Anbindung – Server `db` (oder `ABLAGO_DB_HOST`), Port 5432, Datenbank und Benutzer `dms` – mit diesem Passwort und übernimmt sie ebenso. Das Passwort steht so nur einmal in der Compose-Datei, ohne Sonderzeichen für eine URL maskieren zu müssen.
- **Gibt es beides nicht** – oder klappt die Verbindung nicht –, startet Ablago im **Einrichtungsmodus**: Es liefert nur den Assistenten aus und fragt die Anbindung ab (mit Einrichtungscode). Alle anderen Schnittstellen antworten bis dahin mit 503. Eine gespeicherte Anbindung, deren Datenbank nur noch nicht erreichbar ist (der Datenbank-Container startet noch), versucht es alle zehn Sekunden weiter.

Unter **Werkbank → Datenbank-Anbindung** siehst und änderst du die Anbindung. Im Abschnitt *Verbindung* steht, womit Ablago gerade verbunden ist („Aktuell verbunden: dms@postgres:5432/dms · in Betrieb“). Ändern: erst **Verbindung prüfen**, dann **Übernehmen**. Die neue Anbindung gilt nach einem Neustart (**Jetzt neu starten** – im Container startet Docker Ablago gleich wieder). Die Daten wandern dabei nicht mit; für einen Umzug in eine andere Datenbank nimm eine [Sicherung](sicherung.md).

**Welche PostgreSQL-Version:** Getestet ist Ablago mit **PostgreSQL 18**; das bringen `dms-komplett` und die Vorlagen mit. Mindestens nötig ist **16**: Mit 15 oder älter startet Ablago nicht und nennt auf der Startseite den Grund. Mit 16 oder 17 läuft es, schreibt beim Start aber einen Hinweis ins Protokoll – der Umzug auf 18 geht über eine Sicherung ([Aktualisieren → PostgreSQL 18](aktualisieren.md#postgresql-18)). <span id="scram"></span>Bei einer eigenen Datenbank meldet sich Ablago am besten mit **SCRAM** an (`password_encryption = scram-sha-256`, in `pg_hba.conf` `scram-sha-256`): MD5-Passwörter sind ab PostgreSQL 18 abgekündigt. Die Vorlagen und `dms-komplett` nutzen schon SCRAM. Ein mit MD5 gespeichertes Passwort stellst du um, indem du es nach dem Umstellen von `password_encryption` einmal neu setzt (`ALTER ROLE dms PASSWORD '…'`). Solange Ablago sich noch mit MD5 anmeldet, weisen Übersicht und Systemzustand der Werkbank darauf hin; bei SCRAM und bei der Anmeldung ohne Passwort über den Socket nicht.

In der Datei steht auch die **Ablage-Id**. Wie Variablen aus älteren Compose-Dateien übernommen werden, steht unter [Aktualisieren](aktualisieren.md).

Unter der Verbindung zeigt die Seite, wie es der Datenbank im Betrieb geht: die **langen Datenbankzugriffe** und **was gerade läuft**.

![Datenbank-Anbindung: lange Datenbankzugriffe](bilder/werkbank-datenbank.png)

### Lange Datenbankzugriffe

Jeder Datenbankzugriff wird gestoppt. Was länger dauert als eine Schwelle, landet in der Liste und als Warnung im [Protokoll](fehlersuche.md#protokoll) (Modul *datenbank*) – dort je Minute und Art (Routenmuster bzw. Zugriff) in einer Zeile mit Anzahl, höchster und mittlerer Dauer. Eigene Zeilen bekommen dort je Minute die drei Arten mit der meisten Zeit, für Anfragen und für Datenbankzugriffe getrennt; alle übrigen stehen zusammen in einer Zeile „Weitere lange …“. Die Liste zeigt weiter jeden einzeln. Unter **Einstellungen → [Grenzen und Warnungen](grenzen.md#lange-zugriffe)** stellst du ein:

- **Lang ab** – die Schwelle in Millisekunden (Standard 500),
- **Aufbewahren** – wie viele Tage die Einträge bleiben (Standard 30).

Die Liste zeigt die neuesten oben, etwa zehn Einträge; darin scrollst du. Der Umschalter **Alle | Datenbank | Anfragen** trennt einzelne Datenbankzugriffe von ganzen Anfragen. Jede Zeile nennt die **Adresse** der Anfrage als Muster, etwa `GET /api/mappen/:id` – nie Ids, Namen oder Inhalte –, und **wer anfragte**: eine Person oder ein Programm mit API-Schlüssel. Ein Klick auf einen Eintrag klappt ihn auf: Abfrage, Aufrufer, Dauer und Zeit. Ein Datenbankzugriff ist eine Methode der Datenzugriffsschicht (z. B. `mappen.seite` für eine Seite einer Ansicht) und kann mehrere SQL-Anweisungen umfassen.

### Was läuft gerade

Die Abfragen, die gerade in der Datenbank laufen, mit Dauer, Zustand und Prozess – alle fünf Sekunden aktualisiert. Laufen welche schon länger als die Schwelle, weist ein Hinweis darauf hin.

## E-Mail und Adresse

Unter **Werkbank → E-Mail und Adresse** stellst du Mailversand und Adresse ein. Änderungen gelten sofort, ohne Neustart.

Über den Mailserver gehen nur Mails, die jemand auslöst oder einschaltet: versandte Mappen samt Dokumenten, die [Tägliche Zusammenfassung](aufgaben.md#tagliche-zusammenfassung) (Mappentitel und Links), Einladungen und Passwort-Links sowie [Auskünfte](datenschutz.md) und Abruf-Links. Eine Übersicht aller Wege steht unter [Was deine Ablage verlässt](datenschutz.md#was-deine-ablage-verlasst).

![E-Mail und Adresse in der Werkbank](bilder/werkbank-betrieb.png)

- **Adresse von Ablago** – unter dieser Adresse öffnen die Benutzer Ablago, z. B. `http://nas.home.arpa:8080` oder `https://ablage.example.org`. Sie steht in den Links der E-Mails. Solange keine gepflegt ist, nimmt Ablago für Links auf der Seite die Adresse, unter der es gerade aufgerufen wird; **Diese Adresse übernehmen** speichert sie. **Links in E-Mails gibt es nur mit gepflegter Adresse:** Ohne sie verschickt Ablago keine Einladungen und keine Passwort-Links per Mail, sondern zeigt sie in der Benutzerverwaltung zum Weitergeben, und „Passwort vergessen“ bleibt ohne Mail. Grund: Die Adresse einer Anfrage bestimmt der Absender selbst – sonst könnte jemand Ablago eine echte Mail mit Link auf seinen eigenen Server verschicken lassen. Beginnt sie mit `https://`, gilt die Anmeldung nur noch über HTTPS. An diesen Namen sind auch die [Passkeys](anmeldeschutz.md#passkeys) gebunden: Ändert er sich, passen vorhandene Passkeys nicht mehr – die Werkbank weist beim Ändern darauf hin.
- **E-Mail-Versand** – eigene Adresse und Passwort; Server, Port, Benutzer und Absender schlägt Ablago mit **Hilf mir dabei** vor, alle Felder stehen unter *Erweitert*. Auch die Anmeldung über OAuth für Microsoft 365 und Google. **Verbindung prüfen** meldet sich am Server an, ohne etwas zu senden; **Testmail senden** schickt eine Mail an eine Adresse deiner Wahl – beides mit den Werten im Formular, auch bevor du speicherst. Schlägt etwas fehl, nennt Ablago die Ursache, darunter steht die Antwort des Servers. Alles dazu, mit Hinweisen je Anbieter: [E-Mail-Versand](e-mail-versand.md).
- **Selbstsigniertes Zertifikat erlauben** – nur für einen eigenen Mailserver im Heimnetz.
- Der **Absender** ist auch der Absender, wenn Benutzer eine Mappe [per E-Mail versenden](https://help.ablago.app/benutzer/aktuell/versenden/). Ablago trägt dabei die Adresse des Benutzers als **Antworten an** ein – so kommen Antworten bei ihm an, ohne dass Ablago fremde Absender vortäuscht (das würden viele Empfänger als Spam einstufen). Dieselbe Einstellung braucht die [tägliche Zusammenfassung der Aufgaben](aufgaben.md#tagliche-zusammenfassung).
- Ohne E-Mail-Versand (Schalter „E-Mail-Versand“ aus) zeigt die Benutzerverwaltung die Einladungs- und Passwort-Links zum Kopieren an; „Passwort vergessen“ setzt dann zurück, wer den Bereich *Benutzer* verwaltet.

### Hilfe online öffnen

Ablago öffnet die Hilfe aus dem [eingebauten Handbuch](technik.md#hilfe-ohne-internet): Es kommt ohne Internet aus, zeigt aber keine Bildschirmfotos. Mit dem Schalter **Hilfe online öffnen** öffnen Fragezeichen, Assistent, Tipps und Rundgänge stattdessen die Online-Hilfe auf help.ablago.app, mit Bildern, in der Sprache der Person. Das gilt für alle Benutzer.

- **Vorgabe: aus.** Dein Browser lädt die Online-Hilfe aus dem Internet; der Anbieter der Seite (GitHub Pages) sieht dabei deine IP-Adresse ([Was deine Ablage verlässt](datenschutz.md#was-deine-ablage-verlasst)).
- Online gibt es nur die **aktuelle** Fassung des Handbuchs. Hast du nicht die neueste Version installiert, kann dort schon etwas Neueres stehen.
- **Eingebautes Handbuch öffnen** neben dem Schalter öffnet immer das eingebaute Handbuch, auch ohne Internet. Wer darin weiterklickt, bleibt im eingebauten Handbuch.
- Im Einrichtungsassistenten und auf den Notfallseiten gilt die Einstellung nicht.
- In der [Einrichtungsdatei](einrichtungsdatei.md) heißt der Schalter `optionales.hilfe-online` – praktisch, wenn du mehrere Ablagos gleich einrichtest.

### Handbuch mit Bildern

Haben deine Arbeitsplätze kein Internet, oder soll niemand für die Hilfe ins Internet gehen, lade die Bilder einmal in Ablago nach. Darunter, im Abschnitt **Handbuch mit Bildern**:

- **Herunterladen** – Ablago holt die Datei `hilfe-mit-bildern.tar.gz` passend zu seiner Version vom Release auf GitHub (gut 100 MB), prüft die Prüfsumme und entpackt sie. Das läuft im Hintergrund und dauert je nach Leitung einige Minuten.
- **Datei hochladen** – für einen Server ohne Internet: Lade die Datei über den Link **Datei auf GitHub** auf einem anderen Rechner herunter und gib sie hier hinein. Ablago nimmt nur die Datei seiner eigenen Version an.
- Danach zeigt das [eingebaute Handbuch](technik.md#hilfe-ohne-internet) an jedem Arbeitsplatz die Bildschirmfotos, ohne Internet. Ablago legt sie im Datenordner unter `files/hilfe/` ab, nicht in der Sicherung.
- **Nach einem Update** passt die nachgeladene Fassung nicht mehr; bis die neue da ist, zeigt die Hilfe wieder Links statt Bildern. Hast du heruntergeladen, holt Ablago die neue Fassung von selbst, sobald sie am Release hängt (kurz nach dem Image, spätestens sechs Stunden danach ein neuer Versuch). Hast du hochgeladen, lade die neue Datei wieder hoch.
- Die Fassung mit Bildern läuft getrennt von deiner Anmeldung (in einer Sandbox des Browsers), damit eine untergeschobene Datei nichts in Ablago anrichten kann. Die **Suche** im Handbuch bleibt darin deshalb leer; blättere über das Inhaltsverzeichnis.
- **Entfernen** gibt den Platz frei; die Hilfe zeigt dann wieder Links auf die Online-Hilfe.
- Ist **Hilfe online öffnen** an, gilt weiter die Online-Hilfe; **Eingebautes Handbuch öffnen** zeigt dann die Fassung mit Bildern.

!!! note "Passwort verschlüsselt"
    Das SMTP-Passwort speichert Ablago verschlüsselt; den Schlüssel dazu erzeugst du einmal unter **Werkbank → [Verschlüsselung](verschluesselung.md)**. Solange es keinen gibt, lässt sich kein Passwort speichern. Das Passwort wird nie an die Oberfläche zurückgegeben. Nimm trotzdem am besten ein eigenes Passwort nur für den Versand, etwa ein App-Passwort deines Mailanbieters.

## Ordner und Volumes

Die Ordner im Container sind fest. Wohin sie auf dem NAS zeigen, bestimmst du allein über die Volumes der Compose-Datei – dafür gibt es keine Umgebungsvariablen.

| Ordner im Container | Inhalt | Volume in der Vorlage |
| --- | --- | --- |
| `/data/files` | hochgeladene Dokumente, Logos, Bilder gemeldeter Fehler | `/volume1/docker/dms/files` |
| `/data/geheim` | Schlüssel für gespeicherte Passwörter (`dms.schluessel`), [Datenbank-Anbindung](#datenbank-anbindung) (`datenbank.json`), Einrichtungscode (`EINRICHTUNGSCODE`, nur bis zur Einrichtung), [RESCUE-Datei](notfall.md) | `/volume1/docker/dms/geheim` |
| `/data/sicherung` | [Sicherungen](sicherung.md), verschlüsselt | `/volume1/docker/dms/sicherung` |
| `/data/export` (optional) | [Exporte](export.md#export-ordner): Vollexport, Meine Daten exportieren, Auskünfte – **unverschlüsselt**, nach dem Herunterladen bzw. nach 7 Tagen gelöscht. Nie in den Sicherungsordner legen | auskommentiert: `/volume1/docker/dms/export` |
| `/eingang` (optional) | [Eingangsordner](eingangsordner.md) für Scanner und NAS | `/volume1/docker/dms/eingang` |

Jeder der drei Ordner `/data/files`, `/data/geheim` und `/data/sicherung` muss ein eigenes Volume sein; sonst ist sein Inhalt weg, sobald der Container neu erstellt wird (z. B. beim Update). `/data/export` braucht kein eigenes Volume – ohne liegt er im Container, und darin liegende Exporte sind nach einem Update weg. Die Datenbank liegt im Volume des PostgreSQL-Containers – beim Image [dms-komplett](https://help.ablago.app/installieren/aktuell/komplett/) im vierten Ordner `/data/postgres`. Wie viel Platz in jedem Ordner frei ist, zeigen **Werkbank → [Systemzustand](speicherplatz.md)** und **Werkbank → Systemzustand → Version und Updates**.

```yaml
    volumes:
      - /volume1/docker/dms/files:/data/files
      - /volume1/docker/dms/geheim:/data/geheim
      - /volume1/docker/dms/sicherung:/data/sicherung
```

## Einstellungen

Diese Einstellungen sind Umgebungsvariablen im Compose-Projekt:

| Variable | Bedeutung |
| --- | --- |
| `ABLAGO_DATABASE_URL` | Nur noch für den Umstieg: wird beim ersten Start in die [Datenbank-Anbindung](#datenbank-anbindung) übernommen und danach ignoriert |
| `ABLAGO_DB_PASSWORT`, `ABLAGO_DB_HOST`, `ABLAGO_DB_PORT` | Statt `ABLAGO_DATABASE_URL`: Passwort (sowie Server, Standard `db`, und Port, Standard `5432`) der Standard-Anbindung; ebenfalls nur für den ersten Start |
| `ABLAGO_EINRICHTUNGSCODE` | Leer (Vorgabe): Aus dem Heimnetz geht die Einrichtung ohne Code, von außerhalb nur mit [Einrichtungscode](#einrichtungscode). Ein anderer Wert mit mindestens 12 Buchstaben und Ziffern ist dein eigener Code statt des zufälligen. `immer`: Code auch im Heimnetz, etwa in einem geteilten Netz. `aus`: Einrichtungsassistent ohne Code – für App-Stores, in denen das Container-Protokoll nicht ohne Kommandozeile lesbar ist. Bis die erste Person angelegt ist, kann dann jeder im Heimnetz die Einrichtung übernehmen. Von außerhalb privater Netze (auch über einen Reverse-Proxy, siehe `ABLAGO_TRUST_PROXY`) lehnt Ablago die Einrichtung ohne Code ab; das Startprotokoll sagt „ohne Einrichtungscode – nur aus dem Heimnetz“ |
| `ABLAGO_EINRICHTUNGSFENSTER` | Minuten nach jedem Start, in denen die Einrichtung auch von außerhalb ohne [Einrichtungscode](#einrichtungscode) geht. Leer (Vorgabe): 5, mit `ABLAGO_EINRICHTUNGSCODE=immer`: 0. `0` schaltet das Zeitfenster ab, höchstens 60 |
| `ABLAGO_TRUST_PROXY` | Wem Ablago die Angaben eines Reverse-Proxys glaubt. Nicht gesetzt oder `auto`: dem eigenen Rechner und privaten Netzen – passt fast immer. `false` (ebenso `0`, `no`, `off`, `nein`): niemandem, `true`: allen, oder eine Liste wie `172.18.0.0/16`. Deckt ein Netz das Gateway des Docker-Netzes ab, glaubt Ablago auch Anfragen, die nur über das Gateway kommen – trage dann nur die Adresse deines Proxys ein, z. B. `172.17.0.1`; die Werkbank weist darauf hin. Ein ungültiger Wert gilt als `false`, mit einer Meldung im Protokoll. Siehe [Hinter einem Reverse-Proxy](#hinter-einem-reverse-proxy) |
| `ABLAGO_EINBETTEN` | Seiten, die Ablago einbetten dürfen (z. B. ein Dashboard), etwa `https://ha.example.org http://nas.home.arpa:8123`. Nicht gesetzt: nur Ablago selbst. Siehe [Sicherheits-Header](#sicherheits-header) |
| `ABLAGO_LOG_LEVEL` | Grundstufe des Protokolls: `debug`, `info` (Standard), `warn`, `error`. `debug` gilt ab der ersten Zeile des Starts und endet nach 24 Stunden von selbst (siehe [Debug-Modus](fehlersuche.md#debug-modus)) |
| `ABLAGO_INSTALLIERT_UEBER` | Nur für Fehlermeldungen: worüber Ablago installiert ist, z. B. `Synology (Compose)`. Steht in der Werkbank unter **Systemzustand → Version und Updates** und in der Übersicht für GitHub. Die Vorlagen setzen es; nicht gesetzt erkennt Ablago nur Docker, das Programm für Windows und das Linux-Paket |
| `PORT`, `ABLAGO_HOST` | Port (Standard `3000`) und Adresse (Standard `0.0.0.0`, alle), auf denen Ablago im Container lauscht. Normalerweise änderst du **nicht** `PORT`, sondern den Port nach außen in der Compose-Datei (in der Vorlage `8080:3000`, z. B. `8090:3000`). Die eingebaute Gesundheitsprüfung des Images folgt `PORT`; setzt du `ABLAGO_HOST` auf eine einzelne Adresse, muss sie `127.0.0.1` mit einschließen, sonst gilt der Container als *unhealthy* |
| `ABLAGO_PROZESSE` | Zahl der Prozesse für Anfragen, 1–16 oder `auto` (2 Prozesse ab 4 Kernen und 8 GB, die der Container darf, sonst 1). Vorgabe: `auto` für beide Images (nie mehr Prozesse, als `ABLAGO_DB_VERBINDUNGEN` trägt); zurück mit `ABLAGO_PROZESSE=1`. Siehe [Technik → Mehrere Prozesse](technik.md#mehrere-prozesse) |
| `ABLAGO_DB_VERBINDUNGEN` | Höchstzahl der Verbindungen zur Datenbank für **alle Prozesse zusammen** (vorher je Prozess), 2–100 (Vorgabe 10, je weiteren Prozess 4 mehr). Mit einem Prozess wie bisher. Eine davon nutzt Ablago nur für Sperren (Zeitpläne, Pakete installieren), die übrigen für Anfragen und Arbeit. Nur für größere Installationen mit mehr Kernen, siehe [Technik → Viele gleichzeitige Anfragen](technik.md#last) |
| `ABLAGO_MAX_ANFRAGEN` | Ab so vielen gleichzeitigen Anfragen (**je Prozess**) antwortet Ablago sofort mit „gerade sehr beschäftigt“ (HTTP 503), 20–10.000 (Vorgabe 250), siehe [Technik](technik.md#last) |
| `ABLAGO_ARBEITER` | Zahl der [Arbeiter für PDF und Exporte](speicherplatz.md#arbeiter-fur-pdf-und-exporte) **je Prozess**, 1–16. Nicht gesetzt: die Hälfte der Kerne des Containers, mindestens 1, höchstens 4 – mit mehreren Prozessen aufgeteilt. `0` schaltet sie aus (nur zur Fehlersuche) |
| `PUID`, `PGID` | Nur als Ausnahme: Benutzer und Gruppe, als die Ablago im Container läuft. Nicht gesetzt: wie der Besitzer der eingebundenen Ordner, gehören sie root, `1000`. Gesetzt gehen sie immer vor; beim Start übernimmt das Image die Ordner dann für diese Kennungen. Siehe [Ohne Administratorrechte](aktualisieren.md#ohne-root) |
| `ABLAGO_WERKZEUG_SPEICHER_MB` | Arbeitsspeicher je Aufruf eines Dokumentwerkzeugs (poppler, qpdf) in MB, 128–65536. Nicht gesetzt: `1024`; `0` = ohne Grenze. Siehe [Ohne Administratorrechte](aktualisieren.md#ohne-root) |
| `ABLAGO_HINTERGRUND_NICE` | Wie viel niedriger die [Arbeit im Hintergrund](technik.md#last) rechnet als die Anfragen (nice-Wert, 0–19). Nicht gesetzt: `10`. `0` schaltet es aus |
| `ABLAGO_ZWISCHENSPEICHER` | Nur zur Fehlersuche: `aus` schaltet die Zwischenspeicher der Zahlen, der Trefferzahlen und der Termine ab – alles wird bei jeder Anfrage frisch gerechnet, Ablago wird langsamer. Der Systemzustand und der Lasttest-Bericht weisen darauf hin. Siehe [Fehlersuche → Liegt es am Zwischenspeicher?](fehlersuche.md#zwischenspeicher) |
| `ABLAGO_EINGANG` | Nur für Sonderfälle: anderer Ort des [Eingangsordners](eingangsordner.md) im Container (Standard `/eingang`). Üblich ist, den Ordner des NAS auf `/eingang` einzubinden |

## Hinter einem Reverse-Proxy

Läuft Ablago hinter einem Reverse-Proxy (Nginx Proxy Manager, nginx, Caddy, Traefik, der Proxy deines NAS …), ist nur **eines** zu tun: In der Werkbank unter **E-Mail und Adresse** die öffentliche Adresse eintragen, z. B. `https://dms.example.org`. Beginnt sie mit `https://`, setzt Ablago das Sitzungs-Cookie nur noch über HTTPS, und Links in E-Mails führen auf diese Adresse.

### HTTPS und Zertifikate

Ablago spricht selbst nur HTTP und verwaltet keine Zertifikate. Das übernimmt der Reverse-Proxy: Er nimmt die HTTPS-Verbindung an, kümmert sich um das Zertifikat und dessen Erneuerung und reicht die Anfrage an Ablago weiter. Übliche Wege:

- **Nginx Proxy Manager** als zusätzlicher Container: Zertifikat von Let's Encrypt per Mausklick. So läuft es beim Entwickler, siehe [Beispielaufbau](https://help.ablago.app/installieren/aktuell/beispiel/).
- **Der Proxy deines NAS:** Synology, UGREEN und QNAP bringen einen Reverse-Proxy samt Let's-Encrypt-Zertifikaten mit.
- **Caddy:** holt und erneuert Zertifikate von selbst, die Konfiguration ist wenige Zeilen lang.

Für Let's Encrypt braucht es eine eigene Domain, die auf deinen Anschluss zeigt. Soll Ablago nur zu Hause erreichbar sein, reicht HTTP im Heimnetz.

Nutzt ihr das [WebDAV-Laufwerk](webdav.md), braucht es **HTTPS** auch zu Hause (Windows verlangt es), und der Proxy muss die WebDAV-Methoden wie `PROPFIND` und `LOCK` durchlassen – siehe [Hinter einem Reverse-Proxy](webdav.md#hinter-einem-reverse-proxy).

### Komprimierung { #komprimierung }

Ablago liefert die Oberfläche (Skripte, Stile, Startseite) schon fertig komprimiert aus, mit Brotli oder gzip, je nachdem, was der Browser versteht. Beim ersten Aufruf über Mobilfunk sind das gut 800 KB statt knapp 4 MB. Ablago komprimiert dafür nichts zur Laufzeit, es braucht also auch keine Rechenzeit. Am Proxy ist nichts einzustellen: Er reicht die komprimierte Antwort samt `Content-Encoding` unverändert durch und komprimiert sie nicht ein zweites Mal. Komprimiert dein Proxy selbst (etwa `encode` bei Caddy oder `gzip on` bei nginx), schadet das nicht, er lässt bereits komprimierte Antworten aus.

### Was der Proxy Ablago mitteilt { #was-der-proxy-dem-dms-mitteilt }

Der Proxy leitet jede Anfrage an Ablago weiter. Für Ablago sieht sie deshalb so aus, als käme sie vom Proxy. Was das Gerät dahinter ist, schreibt der Proxy in Zusatzangaben (`X-Forwarded-For`, `X-Forwarded-Proto`). Ablago braucht sie für:

| Wofür | Mit den Angaben des Proxys | Ohne sie |
|---|---|---|
| **IP-Adressen** im Protokoll und bei den Sitzungen eines Benutzers | die Adresse des Handys oder Laptops | immer die Adresse des Proxys |
| **Sperre nach falschen Passwörtern** ([Anmeldeschutz](anmeldeschutz.md), je E-Mail-Adresse und IP sowie je IP) | trifft nur das Gerät, von dem die Fehlversuche kamen | trifft alle Geräte: Fehlversuche von außen sperren die Anmeldung auch zu Hause |
| **HTTPS erkennen**, solange keine Adresse gepflegt ist | Cookie nur über HTTPS, Links mit `https://` | Cookie auch über HTTP, Links mit der internen `http://`-Adresse |

Ablago nimmt diese Angaben **von selbst** an, wenn der Proxy im eigenen Rechner oder in einem privaten Netz sitzt (`127.0.0.1`, `10.x.x.x`, `172.16–31.x.x`, `192.168.x.x` und die entsprechenden IPv6-Netze). Das trifft auf einen Proxy-Container neben Ablago und auf einen Proxy auf einem anderen Rechner im Heimnetz praktisch immer zu. Anfragen direkt aus dem Internet können so keine fremde IP und kein HTTPS vortäuschen. **Ausgenommen ist das Gateway des Docker-Netzes** (z. B. `172.17.0.1`): Darüber können in manchen Aufbauten auch Anfragen aus dem Internet ankommen. Läuft der Proxy auf demselben Rechner wie Ablago – etwa der Reverse-Proxy des NAS –, spricht er über das Gateway mit dem Container; dann `ABLAGO_TRUST_PROXY` ausdrücklich auf die Gateway-Adresse setzen (siehe [Heimnetz nicht bestimmbar](anmeldeschutz.md#heimnetz-nicht-bestimmbar)). Unter **Wartung und Fehlersuche → Systemzustand → Version und Updates** steht bei `ABLAGO_TRUST_PROXY`, was gerade gilt.

!!! note "Wann `ABLAGO_TRUST_PROXY` doch setzen?"
    - `ABLAGO_TRUST_PROXY: "false"`: Wenn du ganz ausschließen willst, dass ein Gerät **in deinem Heimnetz**, das Ablago direkt über Port 8080 erreicht, eine andere IP-Adresse vortäuscht. Die IP-Adressen und die Sperre verhalten sich dann wie in der rechten Spalte oben.
    - Eine Liste, z. B. `ABLAGO_TRUST_PROXY: "172.18.0.5"`: Nur genau diesem Proxy glauben.
    - Die Gateway-Adresse, z. B. `ABLAGO_TRUST_PROXY: "172.17.0.1"`: Wenn der Proxy auf demselben Rechner läuft wie der Container (Reverse-Proxy des NAS). Die Werkbank nennt die Adresse. Kein ganzes Netz wie `172.16.0.0/12` oder `172.17.0.0/16`, auch wenn es oft als Beispiel für Docker steht: Trage nur die Adresse deines Proxys ein, z. B. `172.17.0.1` – ein ganzes Netz glaubt auch Anfragen, die nur über das Gateway kommen. Steht doch ein Netz da, das das Gateway abdeckt, sagt es die Werkbank (Übersicht und Anmeldeschutz).
    - `ABLAGO_TRUST_PROXY: "true"`: Wenn der Proxy eine öffentliche Adresse hat, etwa ein Tunnel- oder Cloud-Dienst, der direkt ans Ablago weiterleitet. Dann darf Ablago selbst nicht aus dem Internet erreichbar sein.

    Vor Version 0.43.0 war `false` der Standard. Wer `ABLAGO_TRUST_PROXY: "true"` schon gesetzt hat, kann es stehen lassen oder entfernen.

!!! tip "Die Adresse trotzdem pflegen"
    Die Adresse in der Werkbank ist verlässlicher als jede Erkennung: E-Mails aus dem Hintergrund (Erinnerungen, Zusammenfassung) haben keine Anfrage, aus der Ablago die Adresse ablesen könnte.

### Hochlade-Links { #hochlade-links }

Mit [Dokumente anfordern](https://help.ablago.app/benutzer/aktuell/post/#dokumente-anfordern) schicken andere Dokumente über einen Link in die Neue Post. Der Link funktioniert nur, wenn die Seite von außen erreichbar ist; er beginnt mit der Adresse unter **E-Mail und Adresse**. Wer nur diese Seite nach außen geben will, gibt am Proxy `/hochladen`, `/api/hochladen`, `/api/hochladen/datei`, `/api/abruf/anrede` und die Dateien der Oberfläche (`/assets/`) frei. Der Proxy muss Dateien bis 100 MB durchlassen (nginx: `client_max_body_size 100m;`).

Ablago bremst die Seite selbst, du musst am Proxy nichts einstellen:

| Grenze | Wert |
| --- | --- |
| Falsche oder unbekannte Links je IP-Adresse | 10 in 15 Minuten, danach Pause |
| Falsche Passwörter je Link | 20 in einer Stunde |
| Dateien je IP-Adresse | 60 in einer Stunde |
| Dateien über alle Links zusammen | 300 in einer Stunde |
| Größe einer Datei | 100 MB, wie beim normalen Hochladen |

Die Grenzen je IP-Adresse greifen nur richtig, wenn Ablago die echte Adresse kennt – also dem Proxy glaubt (siehe oben, `ABLAGO_TRUST_PROXY`). Sonst teilen sich alle Besucher die Adresse des Proxys. Jedes Hochladen steht mit gekürzter IP-Adresse im Protokoll.

### Sicherheits-Header

Ablago setzt die üblichen Sicherheits-Header selbst – dein Reverse-Proxy muss sie **nicht** noch einmal setzen (doppelte Header schaden nicht, verwirren aber bei der Fehlersuche):

- `X-Frame-Options: SAMEORIGIN` und `Content-Security-Policy: frame-ancestors 'self'` – keine fremde Seite kann Ablago unsichtbar einbetten,
- eine strenge `Content-Security-Policy` für die Oberfläche (nur eigene Skripte),
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy`,
- `Strict-Transport-Security`, sobald Ablago über HTTPS aufgerufen wird.

Soll Ablago in einer anderen Seite erscheinen, etwa in einem Home-Assistant-Dashboard, trage deren Ursprung in `ABLAGO_EINBETTEN` ein (mehrere durch Leerzeichen getrennt). Ungültige Angaben ignoriert Ablago und nennt sie im Protokoll.

Ein Beispiel für nginx:

```nginx
server {
    listen 443 ssl;
    server_name dms.example.org;
    # ssl_certificate …; ssl_certificate_key …;

    client_max_body_size 260m;          # Dokumente bis 100 MB, Pakete bis 128 MB, Sammeldateien bis 256 MB

    location / {
        proxy_pass http://<NAS>:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
```

Lange Arbeiten wie das Erzeugen tausender Lasttest-Mappen laufen im Hintergrund, damit der Proxy nicht wegen einer Zeitüberschreitung abbricht. Die Live-Anzeige des Protokolls fragt alle zwei Sekunden nach und braucht keine besondere Proxy-Einstellung.
