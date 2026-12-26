# Mein Konto und Einstellungen

## Das Menü unter deinem Namen

Ein Klick auf deinen Namen oben rechts öffnet ein Menü:

![Benutzermenü](bilder/benutzermenue.png)

- Oben stehen dein Name, deine E-Mail-Adresse und – falls du Ablago verwalten darfst – „darf Ablago verwalten“ bzw. „im Verwaltungsmodus“.
- **Mein Konto** – dein [Profil](#profil) mit allen Bereichen: Konto, Sicherheit, Darstellung (Design, Schriftgröße, Startseite, geänderte Mappen hervorheben, Neues im Tab, Spaltenbreiten), Benachrichtigungen (auch im Browser), [Abwesenheit](#abwesenheit).
- **Ablago verwalten** – nur, wenn du verwalten darfst: wechselt in den [Verwaltungsmodus](#ablago-verwalten). Im Modus steht hier **Verwaltung beenden**.
- Solange eine Abwesenheit wirkt, steht oben im Menü „Du bist abwesend“ – ein Klick darauf führt direkt dorthin –, und neben deinem Namen ist ein Punkt.
- **Melden** – Fehler, fehlendes Paket oder Wunsch, siehe [Melden](#fehler-melden).
- **Über Ablago** – siehe [Über Ablago](#uber-das-dms).
- **Abmelden**.

Jeder Eintrag hat vorn ein kleines Piktogramm, damit du ihn schneller findest. Jeder Weg steht nur einmal: Das **Handbuch**, die Tipps und **Ablago entdecken** findest du im [Assistenten](assistent.md) unten rechts, das **Laufwerk** unter *Mein Konto → Schnittstellen*.

*Mein Konto* öffnet sich als großes Fenster über der Ablage, die verschwommen darunter stehen bleibt. Links stehen die Bereiche mit ihren Piktogrammen, in der Mitte die Punkte des gewählten Bereichs, rechts das Formular. Das **✕** oben rechts und die Taste Esc schließen das Fenster – du bist wieder dort, wo du in der Ablage warst, zum Beispiel, nachdem du die Schrift vergrößert hast. Die Zurück-Taste des Browsers geht einen Schritt im Konto zurück und schließt das Fenster am Ende. Am Handy füllt das Fenster den ganzen Bildschirm. Ein Link auf eine Seite von *Mein Konto* öffnet das Fenster gleich an der richtigen Stelle.

### Über Ablago { #uber-das-dms }

Das Fenster **Über Ablago** zeigt, was Ablago ist, welche **Version** gerade läuft und unter welcher **Lizenz** es steht: der Apache License 2.0 – Ablago ist freie Software, du darfst es kostenlos nutzen, verändern und weitergeben. Der Link **Quellcode** führt zum Quellcode genau dieser Version auf GitHub. Dazu gibt es Links zu diesem Handbuch, zu „Neu in dieser Version“ und den Release-Notizen und – freiwillig – zur Seite „Wer nutzt Ablago?“, auf der du erzählen kannst, wie du Ablago einsetzt.

??? info "Mehr dazu"
    Schließen kannst du das Fenster mit **Schließen**, mit der Esc-Taste oder mit einem Klick daneben.

    ![Über Ablago](bilder/ueber-dms.png){ loading=lazy }

## Mein Konto { #profil }

Mein Konto ist aufgebaut wie die Ablage und die Werkbank: Du arbeitest von links nach rechts. Links wählst du einen Bereich – Konto, Sicherheit, Darstellung, Benachrichtigungen, Abwesenheit, Meine Geräte, Schnittstellen, Meine Daten und Melden. In der Mitte stehen seine Punkte, zum Beispiel unter *Sicherheit* Passwort, Passkeys und Zwei-Faktor-Anmeldung. Rechts stellst du ein. Abwesenheit, Meine Geräte, Meine Daten und Melden haben nur eine Seite, sie steht gleich rechts. Am Smartphone kommt das nacheinander: erst der Bereich, dann der Punkt. Oben geht es jeweils einen Schritt zurück.

![Mein Konto](bilder/profil.png){ loading=lazy }

### Konto

- **Name** – so erscheinst du bei „angelegt von“ und „zuletzt geändert von“ – und als Titel deiner Benutzer-Mappe.
- <span id="profilbild"></span>**Profilbild** – gibt es, wenn die Verwaltung Profilbilder eingeschaltet hat. Dein Bild steht als kleiner Kreis oben rechts vor deinem Namen; ohne Bild stehen dort deine Initialen. Mit **Bild wählen** nimmst du ein Foto (JPEG, PNG oder WebP), schiebst es im Kreis zurecht, vergrößerst es mit **Größe** (oder mit den Pfeiltasten, + und −) und speicherst. Ablago speichert nur den Ausschnitt, klein und ohne Metadaten wie den Aufnahmeort. **Bild entfernen** löscht es endgültig. Meldest du dich über einen Anmeldedienst an (z. B. Microsoft 365), kann das Bild von dort kommen; das steht dann dabei. Hat die Verwaltung das Ändern nicht erlaubt, siehst du nur, woher dein Bild kommt.
- **E-Mail-Adresse** – damit meldest du dich an, wenn ihr euch mit E-Mail-Adresse und Passwort anmeldet. Bei „Nur mit Passwort“ ist sie freiwillig und nur für Nachrichten von Ablago da. Zum Ändern brauchst du dein aktuelles Passwort. Verschickt Ablago E-Mails, bekommt die bisherige Adresse einen Hinweis – falls jemand anderes die Adresse geändert hat, merkst du es so.
- <span id="anmeldung"></span>**Anmeldung** – zeigt, wie ihr euch bei Ablago anmeldet. Das gilt für alle Konten. Ändern kann es, wer „Gesamte Verwaltung“ hat, und zwar in der Werkbank unter **Einstellungen → [Benutzer](https://help.ablago.app/admin/aktuell/benutzerprofile/#schutzart)**; hier steht dann ein Link dorthin.
    - **Nur mit Passwort:** kein Benutzername. Gibt es nur ein Konto, steht auf der Anmeldeseite nur das Passwortfeld; bei mehreren tippt jede Person auf die Kachel mit ihrem Namen und gibt ihr Passwort ein. Vor dem [Verwalten](#ablago-verwalten) fragt Ablago nicht noch einmal nach dem Passwort. Rückfragen vor großen Schritten wie dem Löschen bleiben, und nach mehreren falschen Passwörtern sperrt Ablago die Anmeldung wie sonst auch.
    - **Mit E-Mail-Adresse und Passwort:** wie bei Diensten im Internet; vor dem Verwalten meldest du dich erneut an. Dafür braucht jedes Konto eine E-Mail-Adresse.
    - **Kennworthinweis:** Bei „Nur mit Passwort“ kannst du unter **Sicherheit → Passwort** einen Hinweis hinterlegen. Er erscheint erst, nachdem jemand ein falsches Passwort eingegeben hat – schreib also nichts hinein, was das Passwort verrät. Einen Hinweis, der das Passwort enthält, nimmt Ablago nicht an. Änderst du dein Passwort so, dass der Hinweis es enthält, löscht Ablago den Hinweis.
    - **Passwort abschalten:** Solange es nur dein Konto gibt, lässt sich das Passwort in der Werkbank unter **Einstellungen → Benutzer** ganz abschalten. Vorher warnt Ablago: Jeder im Netzwerk, der Ablago aufruft, kann deine Unterlagen dann ohne Passwort sehen – auch Geräte wie Fernseher, Kameras oder Gästehandys. Solange das Passwort aus ist, steht ein Hinweis in der Werkbank. Mit **Passwort wieder einschalten** gilt es wieder, auf Wunsch gleich mit einem neuen; dann meldet Ablago deine anderen Geräte ab. Ein Passwort, das schon gilt, änderst du nur unter **Passwort ändern** mit dem bisherigen. Legt jemand ein zweites Konto an, gilt das Passwort von selbst wieder.
- <span id="sprache"></span>**Sprache** – in welcher Sprache Ablago mit dir spricht: Oberfläche, Meldungen und E-Mails an dich. **Wie die Ablage** folgt der Sprache, die in der Werkbank für alle eingestellt ist. Zur Wahl stehen die Sprachen, die er erlaubt hat. Die Seite lädt nach dem Wechsel neu. Bei maschinell übersetzten Sprachen steht ein Hinweis mit einem Link, wie du Verbesserungen beitragen kannst. Datumsangaben und Zahlen richten sich nach der Sprache. Wird deine Sprache wieder herausgenommen (z. B. weil ihr Sprachpaket entfernt wird), siehst du Ablago in der Sprache der Ablage; ein Hinweis hier sagt es dir, und deine Wahl gilt wieder, sobald es die Sprache wieder gibt.
- <span id="ubersetzung-anzeigen"></span>**„Übersetzung anzeigen“ anbieten** – gibt es nur, wenn deine Ablage ein Paket zum Übersetzen hat. Ist der Schalter an, siehst du an langen Texten, Notizen und Volltexten den Knopf [Übersetzung anzeigen](mappen.md#inhalte-ubersetzen); ist er aus, nicht. Darunter steht, womit übersetzt wird und ob der Text dafür das Gerät deiner Ablage verlässt.

### Meine Berechtigungen { #meine-rechte }

Unter **Konto → Meine Berechtigungen** steht, was du je Mappentyp darfst: **anlegen, lesen, bearbeiten, löschen** und **Passwörter sehen** – jeweils mit „ja“, „nein“ oder „je nach Mappe“. „Je nach Mappe“ heißt: Es hängt von der einzelnen Mappe ab, zum Beispiel davon, ob du dort verantwortlich bist oder eine Aufgabe dazu hast. Festgelegt werden die Rechte in der Werkbank; mehr unter [Was du sehen und ändern darfst](mappen.md#was-du-sehen-und-andern-darfst).

![Meine Berechtigungen](bilder/meine-rechte.png){ loading=lazy }

### Sicherheit

- **Passwort** – gib dein aktuelles und zweimal das neue Passwort ein (mindestens 10 Zeichen). Nach dem Ändern sind alle anderen Anmeldungen beendet. Hast du [API-Schlüssel](#api-schluessel), zeigt Ablago sie danach und bietet an, sie zu löschen – Programme mit einem Schlüssel kommen sonst weiter herein. Vorausgewählt sind die Schlüssel, die Passwörter lesen dürfen.
- **Passkeys** – anmelden ohne Passwort, mit Windows Hello, Face ID, Fingerabdruck oder Geräte-PIN; siehe [unten](#passkeys).
- **Zwei-Faktor-Anmeldung** – siehe [unten](#zwei-faktor-anmeldung).
- <span id="wo-du-angemeldet-bist"></span>**Wo du angemeldet bist** – überall, wo du gerade angemeldet bist, mit Browser, Gerät und letzter Aktivität; *dieses Gerät* ist markiert. **Abmelden** beendet eine einzelne Anmeldung, **Alle anderen abmelden** alle außer dieser – etwa wenn du ein Handy verloren hast. Beides fragt vorher noch einmal nach. Nach **Alle anderen abmelden** zeigt Ablago wie nach einem neuen Passwort deine API-Schlüssel und bietet an, sie zu löschen. Ändere dann am besten auch dein Passwort.
- <span id="passwoerter-fuer-dokumente"></span>**Passwörter für Dokumente** – die Passwörter geschützter PDFs, die du beim [Entsperren](dokumente.md#passwortgeschuetzte-pdfs) mit **Für weitere Dokumente merken** abgelegt hast. Je Passwort siehst du den Namen, das Passwort verdeckt und wann Ablago es zuletzt benutzt hat. Mit dem Auge zeigst du es an, mit **Ändern** gibst du einen neuen Namen oder ein neues Passwort ein, und **Löschen** löscht es nach einer Rückfrage. Bereits entsperrte Dokumente bleiben dabei entsperrt.
    - **Anzeigen und Ändern** des Passworts geht erst, nachdem du dich noch einmal bestätigt hast: mit deinem Ablago-Passwort, mit Zwei-Faktor-Anmeldung auch mit einem Code aus der App, oder mit einem [Passkey](#passkeys) (**Mit Passkey bestätigen**). Die Bestätigung gilt fünf Minuten für diesen Bereich.
    - Die Passwörter gehören **nur dir**: Ablago speichert sie in deinem Konto, verschlüsselt mit dem Schlüssel von Ablago. In Ablago sieht sie niemand sonst, auch nicht, wer Ablago verwaltet (auch nicht im Verwaltungsmodus), und auch nicht in einer Vertretung. Über API-Schlüssel oder Pakete kommen sie nie heraus; im Vollexport fehlen sie, in der Sicherung stehen sie nur verschlüsselt. Ehrlich gesagt: Wer den Server selbst und den Schlüssel von Ablago in der Hand hat, könnte sie technisch entschlüsseln – wie jedes Passwortfeld in einer Mappe.
    - Du kannst höchstens 20 Passwörter merken.
    - Das ist **keine Passwortverwaltung**: Ablago nutzt diese Passwörter nur, um geschützte Dokumente zu öffnen, die du ablegst. Für deine Zugänge zu Websites und Apps nimm bitte einen Passwort-Manager.
- <span id="papierkorb"></span>**Papierkorb** – **Beim Abmelden leeren** löscht deine gelöschten Mappen endgültig, sobald du dich abmeldest. Ist der Schalter aus, bleiben sie so lange im [Papierkorb](ablage.md#papierkorb), wie es in der Werkbank eingestellt ist.

!!! note "Anmelden mit dem Firmenkonto"
    Steht auf der Anmeldeseite ein Knopf wie **Mit Firmenkonto anmelden**, meldest du dich darüber mit dem Konto deiner Firma oder deines Anmeldedienstes an. Dein Passwort für Ablago brauchst du dann nicht; Passwort und Abmelden verwaltet der Anbieter. Er sieht dabei, wann du dich anmeldest – deine Unterlagen sieht er nicht.

#### Passkeys

Mit einem **Passkey** meldest du dich ohne Passwort an: Dein Handy oder Rechner fragt nach Windows Hello, Face ID, Fingerabdruck oder seiner PIN, und schon bist du drin. Windows Hello auf einem Windows-PC ist genau so ein Passkey. Ein Passkey gehört zu genau dieser Adresse von Ablago – eine gefälschte Seite, die nur so aussieht, kann ihn nicht benutzen. So schützt er besser als jedes Passwort.

??? info "Mehr dazu"
    **Passkey hinzufügen**

    1. Unter **Mein Konto → Sicherheit → Passkeys** auf **Passkey hinzufügen** tippen.
    2. Einen Namen vergeben, an dem du ihn später erkennst – Ablago schlägt die Art des Geräts vor, z. B. „Mein iPhone“.
    3. Auf **Weiter** tippen und auf dem Gerät bestätigen (Fingerabdruck, Gesicht oder PIN). Mit einem Sicherheitsschlüssel steckst du ihn ein und tippst ihn an.

    Liegt deine Anmeldung länger als zehn Minuten zurück, fragt Ablago vorher noch einmal nach Passwort (und Code) oder einem vorhandenen Passkey. Für jeden neuen Passkey bekommst du eine Mail.

    Du kannst **mehrere** Passkeys haben, etwa einen auf dem Handy, einen auf dem Laptop und einen Sicherheitsschlüssel als Reserve. Viele Handys und Passwortmanager übertragen einen Passkey auch auf deine anderen Geräte; in der Liste steht dann *auf mehreren Geräten*.

    **Anmelden**

    Auf der Anmeldeseite auf **Mit Passkey anmelden** tippen und auf dem Gerät bestätigen – ohne E-Mail-Adresse und Passwort. Passwort (und, falls eingerichtet, der Code aus der App) gehen weiterhin; sie sind dein Rückfall, wenn das Gerät nicht zur Hand ist.

    Hast du die [Zwei-Faktor-Anmeldung](#zwei-faktor-anmeldung) eingerichtet, kannst du nach dem Passwort statt des Codes auch **Mit Passkey bestätigen**. Ist ein Passkey für deine Rolle vorgeschrieben, gehört er nach dem Passwort immer dazu. Auch wer Ablago verwaltet, kann sich beim [Verwalten](#ablago-verwalten) und vor heiklen Handlungen mit dem Passkey statt mit Passwort und Code erneut anmelden.

    **Umbenennen und entfernen**

    In der Liste stehen je Passkey der Name, wann du ihn hinzugefügt und wann zuletzt benutzt hast. **Umbenennen** ändert den Namen. **Entfernen** gilt sofort; liegt deine Anmeldung länger als zehn Minuten zurück, fragt Ablago vorher noch einmal nach Passwort (und Code) oder einem Passkey. Auf dem Gerät selbst bleibt der Passkey gespeichert – dort löschst du ihn in den Einstellungen.

    **Gerät verloren?** Melde dich mit Passwort an und entferne den Passkey dieses Geräts. Kommst du gar nicht mehr hinein, setzt jemand, der Ablago verwaltet, deine Passkeys zurück.

    !!! note "Nur über HTTPS"
        Passkeys gehen nur, wenn Ablago über **HTTPS** mit einem Namen erreichbar ist (zum Beispiel `https://ablago.example.org`) oder du Ablago direkt auf dem Rechner über `http://localhost` öffnest. Über `http://` mit einer IP-Adresse (etwa `http://192.168.178.20`) gehen sie nicht; dann steht statt des Knopfs ein Hinweis. Bekommt Ablago eine neue Adresse (einen anderen Namen), passen vorhandene Passkeys nicht mehr: Ablago zeigt das in der Liste an, du meldest dich mit Passwort an und fügst einen neuen hinzu.

#### Zwei-Faktor-Anmeldung

Mit der Zwei-Faktor-Anmeldung fragt Ablago nach dem Passwort zusätzlich einen sechsstelligen Code ab, den eine App auf deinem Handy alle 30 Sekunden neu erzeugt. Wer nur dein Passwort kennt, kommt dann nicht hinein.

??? info "Mehr dazu"
    1. Unter **Mein Konto → Sicherheit → Zwei-Faktor-Anmeldung** (oben rechts auf deinen Namen klicken) auf **Einrichten** klicken.
    2. In einer Authenticator-App (z. B. Google Authenticator, Microsoft Authenticator, Aegis, 2FAS, Bitwarden oder den Passwörtern auf dem iPhone) den QR-Code scannen. Geht das nicht, tippst du den Schlüssel darunter ab.
    3. Den Code aus der App eingeben und **Bestätigen**.
    4. Du bekommst **zehn Wiederherstellungscodes**. Speichere oder drucke sie und bewahre sie getrennt vom Handy auf – sie werden nur dieses eine Mal angezeigt.

    Liegt deine Anmeldung länger als zehn Minuten zurück, fragt Ablago vor dem Einrichten noch einmal nach Passwort (und Code) oder einem [Passkey](#passkeys). Danach bekommst du eine Mail. Ein neues Handy verbindest du mit **Neue App verbinden** genauso: Sobald du den Code der neuen App bestätigst, gilt die bisherige App nicht mehr, und du bekommst neue Wiederherstellungscodes.

    Ab jetzt meldest du dich mit Passwort **und** Code an – oder, wenn du einen [Passkey](#passkeys) hast, mit dem Passkey allein. Ist das Handy nicht zur Hand, klickst du bei der Anmeldung auf **Wiederherstellungscode verwenden**; jeder Code gilt nur einmal. Gehen sie zur Neige, erzeugst du mit **Neue Wiederherstellungscodes** frische (die alten gelten dann nicht mehr). **Abschalten** schaltet die Zwei-Faktor-Anmeldung wieder aus; beides bestätigst du mit deinem Passwort, vor dem Abschalten fragt Ablago außerdem noch einmal nach.

    Auch ein Link zum Zurücksetzen des Passworts fragt danach den Code ab. Handy verloren und keine Codes mehr? Dann setzt die Person, die Ablago verwaltet, die Zwei-Faktor-Anmeldung bei deinem Benutzer zurück.

    !!! note "Vorgeschrieben"
        Kann in der Werkbank vorgeschrieben sein – für alle, die verwalten dürfen, und für alle anderen getrennt. Dann richtest du sie nach der Anmeldung ein, bevor es weitergeht, und kannst sie nicht selbst abschalten. Ein [Passkey](#passkeys) erfüllt die Pflicht ebenfalls: Statt der App kannst du auch einen Passkey hinzufügen; er gehört dann beim Anmelden mit Passwort als zweiter Schritt dazu. Mit Passkey darfst du die Code-App wieder abschalten – den letzten Passkey aber erst entfernen, wenn es einen neuen gibt oder die Code-App eingerichtet ist.

### Darstellung

- **Design** – wie Ablago für dich aussieht. **Standard** folgt dem Design, das in der Werkbank festgelegt ist. Gilt für dein Konto auf allen Geräten.
- **Schriftgröße** – klein, normal oder groß. Gilt nur für das Gerät, an dem du gerade sitzt; am Smartphone kannst du eine andere Größe wählen als am PC. Vor dem ersten [Rundgang](entdecken.md#rundgang) auf einem Gerät fragt Ablago einmal danach.
- <span id="startseite"></span>**Startseite und Tipps** – **Mit der Startseite beginnen** schaltet die [Startseite](startseite.md) ein oder aus; ohne sie geht es nach der Anmeldung direkt zu *Zu erledigen*. Welche Kacheln dort stehen, stellst du auf der Startseite selbst ein ([Startseite anpassen](startseite.md#anpassen)). **Tipp des Tages** schaltet den [Tipp des Tages](entdecken.md#tipps) im [Assistenten](assistent.md#tipps) ein oder aus. Aus: Er öffnet sich auch nicht mehr für neue Funktionen.
- <span id="geaenderte"></span>**Neues hervorheben → Geänderte Mappen** – **Geänderte Favoriten und eigene Mappen in Listen hervorheben** (Standard: an) setzt einen Punkt vor den Titel, bis du die Mappe öffnest. Was dahintersteckt, steht unter [Favoriten als Abo](ablage.md#favoriten-als-abo).
- <span id="im-tab"></span>**Neues hervorheben → Neues im Tab** – **Offene Aufgaben und neue Post im Tab zeigen** (Standard: an): Liegt Ablago in einem Tab im Hintergrund, steht die Zahl vorn im Titel des Tabs und das Symbol trägt einen Punkt ([mehr](eingang.md#im-tab)). Aus: keine Zahl, kein Punkt, und Ablago fragt dafür auch nicht im Hintergrund nach. Gilt für dein Konto auf allen Geräten. Eine Benachrichtigung des Browsers stellst du unter [Benachrichtigungen → Im Browser](#browser-meldung) ein.
- **Spalten** – die Breite der Spalten und eingeklappte Bereiche merkt sich jedes Gerät. Ist etwas nicht mehr zu finden, stellt **Standard-Darstellung wiederherstellen** die ursprüngliche Aufteilung her.
- **Entwicklermodus** – zeigt unten rechts, wie lange ein Seitenaufruf gedauert hat.

![Mein Konto → Darstellung](bilder/profil-darstellung.png){ loading=lazy }

### Benachrichtigungen { #benachrichtigungen }

<span id="benachrichtigungen-und-ablage"></span>

??? info "Mehr dazu"
    - **Tägliche Zusammenfassung** – Mappen mit offenen [Aufgaben](eingang.md) für dich stehen unter „Zu erledigen“. Zusätzlich schickt Ablago dir die **Tägliche Zusammenfassung** per E-Mail, solange du welche hast. **Tägliche Zusammenfassung meiner Aufgaben per E-Mail** bestellt sie ab oder wieder an. Sie enthält Mappentitel und Links, keine Dokumente, und geht über den Mailserver deiner Ablage. Darunter wählst du:
        - **Uhrzeit** – im 15-Minuten-Raster; *Standard* ist die Uhrzeit, die in der Werkbank eingestellt ist.
        - **Wochentage** – Standard Montag bis Freitag. Ohne Wochentag kommt keine Zusammenfassung.
        - **Nicht an Feiertagen** – an gesetzlichen Feiertagen des Bundeslands, das in der Werkbank gewählt ist, kommt keine (Standard: an). Ohne Bundesland ist der Haken ausgegraut.

    - **Favoriten** – **Bei Änderungen an meinen Favoriten benachrichtigen** (Standard: an); das Hervorheben geänderter Mappen steht unter [Darstellung](#geaenderte). Was dahintersteckt, steht unter [Favoriten als Abo](ablage.md#favoriten-als-abo). Ist die Benachrichtigung für deine Rolle abgeschaltet, steht hier statt des ersten Schalters ein Hinweis. Darunter **Wenn ein Favorit erwähnt wird**: *sofort* (eine Aufgabe), *in der täglichen Zusammenfassung* (Vorgabe) oder *nie* – siehe [Mappen erwähnen](zusammenarbeit.md#mappen-erwahnen).

    - <span id="browser-meldung"></span>**Im Browser – auf diesem Gerät** – **Auch als Benachrichtigung des Browsers, auf diesem Gerät** (Standard: aus): Kommt im Hintergrund etwas dazu, meldet der Browser „Es gibt etwas Neues in Ablago“ – ohne Zahl, Titel oder Absender, denn die Meldung erscheint auch auf dem Sperrbildschirm und auf gekoppelten Geräten. Beim Einschalten fragt der Browser um Erlaubnis; hast du sie früher abgelehnt, erlaubst du es in den Einstellungen der Seite (Schloss neben der Adresse). Es meldet nur, solange ein Tab mit Ablago offen ist, ohne fremden Push-Dienst, nicht im Verwaltungsmodus und nicht in Vertretung. Eine Ausnahme: Ist ein Auftrag fertig, den du in der Werkbank angestoßen hast, meldet der Browser auch im Verwaltungsmodus – aber nur das, etwa „Die Sicherung ist fertig“ ([Admin-Handbuch](https://help.ablago.app/admin/aktuell/uebersicht/#auftrag-fertig)). Der Schalter braucht [Neues im Tab](#im-tab); ist das aus, steht dort ein Hinweis mit dem Weg.

    ![Mein Konto → Benachrichtigungen](bilder/profil-benachrichtigungen.png){ loading=lazy }

### Abwesenheit

Damit während deines Urlaubs nichts liegen bleibt, trägst du unter **Abwesenheit** einen **Vertreter** ein:

- **Abwesend** an, **Vertreter** wählen (Pflicht), optional **von** und **bis** (jeweils einschließlich). Ohne Datum gilt die Abwesenheit, bis du sie ausschaltest; mit „bis“ endet sie danach von selbst.
- Solange sie wirkt, gehen **neue** Aufgaben für dich – von Hand vergebene, Erwähnungen und „passt nicht“ – an deinen Vertreter. In der Historie der Mappe steht „weitergegeben wegen Abwesenheit“. Ist dein Vertreter selbst abwesend, geht sie an dessen Vertreter weiter.
- **Alle offenen Aufgaben an ‹Vertreter› geben** gibt auch die schon vorhandenen ab. Nach deiner Rückkehr bleiben sie beim Vertreter.
- Schaltest du die Abwesenheit ein und hast noch offene Aufgaben, erinnert dich ein Hinweis daran: Neue Aufgaben gehen an den Vertreter, die bestehenden bleiben bei dir, bis du sie weitergibst.
- Dein Vertreter bekommt einen Hinweis unter „Zu erledigen“ („Du wurdest für … als Vertreter hinterlegt“). Abwesende bekommen keine tägliche Zusammenfassung.
- Wer Ablago verwaltet, kann deine Abwesenheit auch für dich eintragen, etwa bei Krankheit. Eintragen, Ändern und Beenden stehen in der Historie deiner Benutzer-Mappe.

#### Meine offenen Aufgaben { #meine-offenen-aufgaben }

Alle Aufgaben, die gerade bei dir liegen, gibst du unter **Zu erledigen → Mehrere Aufgaben weitergeben …** weiter – einzeln, in Gruppen oder alle auf einmal:

- **Filter** nach **Art**, **Mappentyp**, **Fälligkeit** und Suche im Titel.
- **Einzeln:** unter der Aufgabe bei *weitergeben an* eine Person wählen.
- **Mehrere:** die Kästchen links anhaken oder **Alle angezeigten auswählen** (gilt für die gerade gefilterten). In der Leiste **Ausgewählte weitergeben an** eine Person wählen – dein eingetragener Vertreter ist schon vorausgewählt.

??? info "Mehr dazu"
    Weitergeben geht nur an Personen, die die jeweilige Mappe lesen dürfen; was nicht geht, steht danach mit Grund da und bleibt ausgewählt. Jede Weitergabe steht in der Historie der Mappe.

    ![Mehrere Aufgaben weitergeben](bilder/profil-abwesenheit-aufgaben.png){ loading=lazy }

### Meine Geräte { #meine-geraete }

Hier stehen alle Programme und Geräte, die mit deinem Ablago verbunden sind – auch solche, für die du unter [Schnittstellen](#schnittstellen) selbst einen API-Schlüssel angelegt hast, etwa für ein MCP-Programm oder ein Skript. Die tragen den Vermerk *Selbst angelegter API-Schlüssel*; ändern lassen sie sich weiter unter Schnittstellen. Ablago gibt jedem Gerät aus dem Assistenten genau so viel, wie es braucht: Thunderbird zum Beispiel darf nur E-Mails in deine *Neue Post* legen und sonst nichts lesen.

**Neues Gerät verbinden** fragt: *Was möchtest du verbinden?*

- **iPhone und iPad** – die Ablago-App zum Scannen, Suchen, Vorzeigen und Abhaken. Sie ist neu und noch zum Ausprobieren; die [Anleitung zur App](https://github.com/motom001/dms-clients/blob/main/ios/README.md) sagt, woher du sie bekommst. Die App darf lesen und ändern, was du selbst darfst, nur Passwortfelder bleiben zu. Weil das viel ist, fragt **QR-Code anzeigen** zuerst nach deinem Passwort (oder einem Passkey), wenn deine Anmeldung länger als zehn Minuten zurückliegt. Tippe dann in der App auf **QR-Code scannen**. Ablago fragt: *Ist das dein iPhone?* Steht auf dem iPhone dieselbe Zahl, gib ihm einen Namen und wähle **Ja, verbinden**; sonst **Nein**. Du bekommst eine Mail. Zeigt die App stattdessen einen Code, nimm **Mit Code verbinden** und erlaube nur einen, den dein eigenes iPhone gerade zeigt ([mehr dazu](#fremder-code)). Ist das iPhone weg, wirkt **Trennen** sofort.
- **Mailprogramm** – heute Thunderbird. Du installierst die Erweiterung „An Ablago“, trägst in Thunderbird die Adresse deines Ablago ein, und Thunderbird zeigt dir einen Code wie `K7PX-3MNA`. Den gibst du in Ablago ein. Ablago fragt dann **„Thunderbird möchte Post einliefern. Erlauben?“** Nach **Erlauben** steht in Thunderbird der Knopf **An Ablago**: Die E-Mail kommt samt Anhängen in *Neue Post*, wie eine [hineingezogene Mail](post.md#neue-post-anlegen-von-uberall). Ein Code gilt 10 Minuten.
- **Zuhause: Homey** und **Zuhause: Home Assistant** – zeigen die Zahlen zu Post und Aufgaben, etwa für eine Lampe im Flur ([Hausautomatisierung](hausautomatisierung.md)). Ablago sagt, was der Schlüssel darf (**nur Zähler**: nur Zahlen, keine Titel oder Dokumente), und erzeugt ihn mit **Schlüssel erzeugen**. Dann stehen Adresse und Schlüssel da, je mit **Kopieren**; trag beides in Homey oder Home Assistant ein. Den Schlüssel siehst du nur dieses eine Mal ganz. Ein Link führt zur Anleitung der App.
- **Assistent: CustosHome** – CustosHome beantwortet Fragen zu deiner Post, deinen Aufgaben und Mappen. Es bekommt einen Schlüssel **nur lesen**: lesen, so wie du es siehst, aber nichts ändern, und keine Passwortfelder. Weil das viel ist, fragt Ablago vorher noch einmal nach deinem Passwort (oder einem Passkey), wenn deine Anmeldung länger als zehn Minuten zurückliegt, und du bekommst eine Mail.
- **Etwas anderes / für Fachleute** führt zu den [API-Schlüsseln](#schnittstellen), wo du die Stufe selbst wählst.

Outlook, das Laufwerk und das Handy kommen später dazu; bis dahin stehen sie unter [Schnittstellen](#schnittstellen).

In der Liste steht je Gerät, wann es **zuletzt benutzt** wurde, in Worten („vor 3 Minuten“). **Trennen** wirkt sofort: Das Programm kommt danach nicht mehr in dein Ablago. Willst du es wieder nutzen, verbindest du es neu.

!!! warning "Hast du das gerade selbst gestartet?"
    <span id="fremder-code"></span>Das fragt Ablago vor jedem **Erlauben**. Hat dir jemand einen Code geschickt oder am Telefon gesagt, will diese Person ihr eigenes Gerät mit deinem Konto verbinden. Tippe dann auf **Das war ich nicht – melden**: Ablago lehnt ab und gibt der Verwaltung Bescheid. **Ablehnen** allein meldet nichts – etwa, wenn du es dir anders überlegt hast.

??? info "Lange nicht benutzt oder unbekannt"
    Ein Gerät, das seit über 90 Tagen niemand benutzt hat, trägt den Vorschlag, es zu trennen. Kennst du ein Gerät nicht, trenne es und sag der Person Bescheid, die Ablago verwaltet. Ablago merkt sich nicht, woher ein Gerät kommt. Für jedes neue Gerät bekommst du eine Mail.

    Wo du **im Browser** angemeldet bist, steht unter *Sicherheit → Wo du angemeldet bist*.

### Schnittstellen { #schnittstellen }

<span id="api-schluessel"></span>**API-Schlüssel** – damit können andere Programme in deinem Namen auf Ablago zugreifen, etwa ein Scanner. Brauchst du das nicht, kannst du diesen Bereich übergehen. Passwortfelder liefert ein Schlüssel nur, wenn du beim Erzeugen **Passwörter lesen** ankreuzt. Unter **Rechte** wählst du eine Stufe:

- **nur lesen** – das Programm liest alles, was du lesen darfst, und ändert nichts.
- **lesen und schreiben** – das Programm liest und ändert alles, was du darfst, z. B. ein Scanner, der Post ablegt.
- **nur Zähler** – für Hausautomatisierung und Anzeigen, z. B. eine Lampe bei neuer Post oder die Zahl auf dem Wand-Tablet. Der Schlüssel ruft nur deine Zahlen ab: neue Post, Zu erledigen und überfällige Fristen. Geht er verloren, erfährt jemand höchstens, wie viel Post und Aufgaben du hast – keine Titel, Absender oder Inhalte. Alles andere lehnt das Ablago ab.
- **Betriebszustand** – nur, wenn du in der Werkbank etwas verwaltest: für Home Assistant oder ein Monitoring. Der Schlüssel ruft nur ab, welche Version von Ablago und welche Pakete installiert sind, wie es um die Sicherung steht und welche Warnungen die Übersicht der Werkbank zeigt – als Codes, ohne Text. Er sieht nur die Bereiche, die du gerade verwaltest, und ändert nichts. Wie das in Home Assistant aussieht, steht unter [Ablago · System](hausautomatisierung.md#ablago-system).

??? info "Mehr dazu"
    Einen Schlüssel **nur lesen** oder **lesen und schreiben** erzeugst du nur mit Bestätigung: Liegt deine Anmeldung länger als zehn Minuten zurück, fragt Ablago noch einmal nach Passwort (und Code) oder einem [Passkey](#passkeys). Dasselbe gilt, wenn ein Schlüssel **mehr** bekommt – ein höheres Recht, den Haken **Passwörter lesen** oder einen späteren oder gar keinen Ablauf. Auch **Betriebszustand** gibt es nur mit Bestätigung. **Nur Zähler** braucht keine. Für jeden neuen Schlüssel außer **nur Zähler** bekommst du eine Mail.

    Wie du damit zum Beispiel einen Homey Pro einbindest, steht unter [Ablago in die Hausautomatisierung einbinden](hausautomatisierung.md); die Technik beschreibt das [Administratorhandbuch](https://help.ablago.app/admin/aktuell/api/#zaehler).

    **Laufwerk** – gibt es nur, wenn es in der Werkbank eingeschaltet ist. Dann bindest du deine Ablage im Explorer, im Finder oder in der Dateien-App ein; wie, steht unter [Als Laufwerk einbinden](laufwerk.md).

<span id="kalender"></span>**Kalender** – gibt es nur, wenn das Paket „Kalender (CalDAV)“ installiert ist und du es nutzen darfst. Dann stehen deine Fristen, Erinnerungen und Aufgaben auch im Kalender auf deinem Handy, als ganztägige Termine. Du trägst ein:

- **Adresse des Kalenders oder Servers** – nur `https://`. Am besten ein eigener Kalender „Ablago“; trägst du nur die Adresse des Servers ein, sucht das Paket ihn und legt ihn an, wo der Anbieter es erlaubt.
- **Benutzername** und **App-Kennwort** – ein eigenes Kennwort nur für Ablago, nicht dein Hauptkennwort ([App-Kennwort](begriffe.md#app-kennwort)).
- **Titel und Mappennamen mitschicken** – aus: Im Kalender steht nur „Frist“, „Erinnerung“ oder „Aufgabe“ mit einem Link zur Mappe. An: auch Titel und Mappenname; sie liegen dann bei deinem Kalender-Anbieter.

**Verbindung prüfen** meldet sich an, sucht den Kalender und sagt, wie viele Einträge von Ablago darin stehen. Danach gleicht Ablago ein paar Minuten nach jeder Änderung ab und jede Nacht ([Abgleich](begriffe.md#abgleich)). Wie der letzte Abgleich lief, steht am Kalender, etwa „Zuletzt …: Abgeglichen: 14 Einträge“.

??? info "Mehr dazu"
    **Wo finde ich Adresse und App-Kennwort?**

    | Anbieter | Adresse | App-Kennwort |
    | --- | --- | --- |
    | Nextcloud | die Adresse deiner Nextcloud, oder am Kalender **⋯ → Link kopieren** (interner Link) | *Einstellungen → Sicherheit → Neues App-Passwort* |
    | iCloud | `https://caldav.icloud.com`, Benutzername ist die E-Mail-Adresse der Apple-ID | *account.apple.com → Anmelden und Sicherheit → App-spezifische Passwörter*; den Kalender „Ablago“ vorher in der Kalender-App anlegen |
    | mailbox.org | `https://dav.mailbox.org`, Benutzername ist die E-Mail-Adresse | ein App-Passwort aus den Einstellungen |
    | Posteo | `https://posteo.de:8443`, Benutzername ist die E-Mail-Adresse | – |

    **Was in den Kalender geht:** nur, was du in Ablago sehen darfst, von 30 Tagen zurück bis ein Jahr voraus. Ablago schreibt nur eigene Einträge und lässt alle anderen in deinem Kalender in Ruhe. Deine Angaben siehst nur du; die Verwaltung sieht nur, dass du verbunden bist.

    **Klappt die Anmeldung nicht mehr** (etwa weil du das App-Kennwort widerrufen hast), hält Ablago den Abgleich an und sagt es dir einmal. Prüf deine Angaben und speichere sie, dann geht es weiter.

    **Trennen** nimmt die Einträge von Ablago wieder aus deinem Kalender und löscht danach deine Zugangsdaten. Den Kalender „Ablago“ selbst lässt es stehen. Klappt das Aufräumen nicht, bekommst du einen Hinweis, die Einträge selbst zu löschen.

### Meine Daten { #meine-daten }

Dein Ablago läuft bei dir zu Hause oder in deinem Betrieb, nicht bei einem Cloud-Anbieter, und es sendet keine Nutzungsdaten – auch keine anonymen. Was es über dich speichert, sind dein Konto, die Mappen und Dokumente, die du und andere anlegen, und wer wann was geändert hat.

- **Eine Kopie deiner Daten** holst du dir selbst unter [Meine Daten exportieren](#meine-daten-exportieren) – wenn das in der Werkbank eingeschaltet ist. Sonst bittest du dort mit **Auskunft anfragen** um eine Auskunft über deine Daten.
- **Soll etwas gelöscht werden** – oder willst du wissen, was sonst noch über dich gespeichert ist –, frag, wer euer Ablago verwaltet. Dort lassen sich Mappen löschen, die du selbst nicht löschen darfst. Manches muss eine Zeit lang aufbewahrt werden (z. B. Rechnungen); dann bleibt es gesperrt, bis die Frist abgelaufen ist. Dein Konto wird nicht gelöscht, sondern deaktiviert, sobald du es einmal benutzt hast – dein Name bleibt bei dem stehen, was du angelegt hast.

#### Meine Daten exportieren

Unter **Meine Daten** bekommst du eine Kopie von allem, was du sehen darfst – in offenen Formaten (CSV, JSON, Excel, PDF, die Dokumente im Original) und lesbar ohne Ablago:

- alle Mappen, die du lesen darfst, mit ihren Dokumenten und älteren Versionen,
- deine eigenen Aufgaben, Erinnerungen, Favoriten und was du in den Papierkorb gelegt hast,
- dein eigenes Benutzerkonto (ohne Passwort).

??? info "Mehr dazu"
    Was dem ganzen Haushalt gehört – Löschprotokoll, gleichbedeutende Wörter der Suche, Automatisierungen –, steht nur im Vollexport, den nur machen kann, wer Ablago verwaltet. Verweist eine Mappe auf eine, die du nicht lesen darfst, steht dort statt des Titels „nicht sichtbare Mappe“.

    **Der Export ist unverschlüsselt** – bewahre die Datei sicher auf. Passwortfelder stehen nur dabei, wenn du sie sehen darfst und das ausdrücklich bestätigst; sie liegen dann im Klartext in der Datei `passwoerter.csv`. Mit Passwörtern fragt Ablago vor dem Start und vor dem Herunterladen noch einmal nach deinem Passwort (und Code) oder einem [Passkey](#passkeys), wenn deine Anmeldung länger als zehn Minuten zurückliegt. Der Export läuft im Hintergrund; ist er fertig, lädst du ihn als ZIP herunter. Es gibt immer nur deinen letzten Export – ein neuer ersetzt den alten. **Nach dem Herunterladen wird er gelöscht**, spätestens nach 7 Tagen; bis wann er bereitliegt, steht neben dem Knopf. Brauchst du ihn länger, bewahre die ZIP-Datei auf. Solange jemand [in deinem Namen arbeitet](#in-deinem-namen), lässt sich kein Export starten und keiner mit Passwörtern herunterladen. **Ab Werk ist der eigene Export aus**; eingeschaltet wird er in der Werkbank. Solange er aus ist, sagt die Seite das, und statt des Knopfs steht **Auskunft anfragen**: Damit bittest du um eine Auskunft über deine Daten (Art. 15 DSGVO). Die Verwaltung bekommt eine Aufgabe mit der Antwortfrist von einem Monat, und hier steht, wann du gefragt hast und bis wann sie antwortet. Darfst du selbst Benutzer verwalten, steht stattdessen der Weg zum Einschalten da: *Werkbank › Benutzer › Was Benutzer selbst dürfen*.

## Melden { #fehler-melden }

Klappt etwas nicht, brauchst du ein Paket oder wünschst du dir etwas? Wähle im Menü **Melden** – es ist auch ein Bereich in der Leiste von *Mein Konto*. Sag zuerst, worum es geht:

- **Etwas klappt nicht:** Beschreibe, was passiert ist. Bilder und technische Angaben helfen beim Nachstellen.
- **Ich brauche ein Paket:** Schreib in deinen Worten, wofür, zum Beispiel „Ich möchte die Papiere vom Auto ablegen“. Kennt Ablago ein passendes Paket, fragt es: „Meinst du das Paket Fahrzeuge?“ Kennst du es schon, tippe **@** und wähle es aus. Ist es schon da, steht das gleich dabei.
- **Ich wünsche mir etwas:** Schreib, was dir fehlt.

Deine Meldung geht an alle, die Ablago verwalten. Bei Paketen und Wünschen gehen keine technischen Angaben mit.

![Melden](bilder/fehler-melden.png)

??? info "Mehr dazu"
    So meldest du einen Fehler:

    1. Beschreibe kurz, was passiert ist und was du erwartet hättest.
    2. Füge bei Bedarf bis zu zwei **Screenshots** hinzu (PNG, JPEG oder WebP, je höchstens 10 MB) – auch direkt mit Strg+V ins Textfeld.
    3. Unter **Technische Angaben ansehen** steht, was mitgeschickt wird: Version von Ablago, Browser und Gerät, Bildschirm- und Fenstergröße, Sprache und Zeitzone, die zuletzt besuchten Seiten (bis zu 25) und die letzten Fehler im Browser (bis zu 10). Passwörter, Inhalte von Mappen und Dokumente gehen nicht mit.
    4. **Meldung senden** (geht an alle, die Ablago verwalten) – oder **In die Zwischenablage kopieren**, um es z. B. per E-Mail zu schicken.

    Wer Ablago verwaltet, sieht deine Meldung in der Werkbank und meldet sich, falls es Fragen gibt.

    Unter dem Formular stehen **Meine Meldungen** – nur deine eigenen, neueste zuerst: Datum, Anfang des Textes und **offen** oder **erledigt am …**. *Erledigt* heißt, die Verwaltung hat sich darum gekümmert. Bei einer Bitte um ein Paket steht **Paket ist da, seit …** oder **jetzt nicht**, manchmal mit einem Satz dazu. Löscht sie eine Meldung, siehst du sie weiter als *erledigt*, aber nur mit Datum – Text, Bilder und technische Angaben sind dann wirklich gelöscht. Mehr gibt es bewusst nicht: kein Hin und Her, kein „gelesen“, keine Benachrichtigung.

## Ablago verwalten { #ablago-verwalten }

Darfst du Ablago verwalten, arbeitest du im Alltag trotzdem wie alle anderen – mit deinen normalen Rechten. Für die Werkbank wechselst du bewusst in den **Verwaltungsmodus**:

1. Menü unter deinem Namen → **Ablago verwalten**.
2. Melde dich **erneut an** (Passwort, dazu der Code, falls du die Zwei-Faktor-Anmeldung eingerichtet hast). Hast du dich gerade erst angemeldet, entfällt das – ebenso immer, wenn ihr euch [nur mit Passwort](#anmeldung) anmeldet.
3. In der Werkbank steht oben eine ruhige Zeile „Verwaltung · noch … Min.“, in der Ablage ein **roter Balken**: „Du verwaltest gerade Ablago.“ Solange der Modus läuft, siehst du in der Ablage alle Mappen, auch gesperrte – öffnest du eine, die du sonst nicht sehen dürftest, steht das in ihrer Historie.

Mit **Verwaltung beenden** (im Balken oder im Menü) bist du zurück im Alltag. Nach 15 Minuten ohne Eingabe endet der Modus von selbst; was du gerade bearbeitest, bleibt erhalten – Ablago fragt nur erneut nach der Anmeldung. Am selben Tag geht es dann mit einem Klick weiter (**Wieder verwalten**). Für besonders heikle Handlungen – etwa das Notfallblatt herunterladen – fragt Ablago das Passwort immer noch einmal ab.

## Hinweis „… hat in deinem Namen gearbeitet“ { #in-deinem-namen }

Um einen Fehler nachzustellen, kann sich jemand, der Ablago verwaltet, als du anmelden. Er sieht dann genau, was du siehst – mit deinen Rechten, nicht im Verwaltungsmodus. Deine Anmeldung (Passwort, E-Mail-Adresse, Passkeys, Zwei-Faktor-Anmeldung), deine API-Schlüssel und deinen Export mit Passwörtern kann er dabei nicht ändern oder nutzen. Danach zeigt dir Ablago beim nächsten Mal oben einen Hinweis, wer das wann getan hat. Mit **Verstanden** blendest du ihn aus. Solange jemand als du arbeitet, steht bei dieser Anmeldung unter *Wo du angemeldet bist* der Hinweis **jemand arbeitet in deinem Namen**.
