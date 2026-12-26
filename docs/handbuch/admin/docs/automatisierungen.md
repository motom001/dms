# Automatisierungen

Mit einer **Automatisierung** erledigt Ablago etwas von selbst: **Wenn** etwas passiert (ein Ereignis oder ein Datum), **und** die Bedingungen stimmen, **dann** setzt es Felder oder gibt jemandem eine Aufgabe – **sonst** auf Wunsch etwas anderes. Du findest sie unter **Werkbank → Ablage aufbauen → Automatisierungen**. Der Bereich steht ab der Stufe **Haushalt** in der Leiste (siehe [Werkbank anpassen](uebersicht.md#werkbank-anpassen)).

![Werkbank → Automatisierungen: Liste und Editor](bilder/werkbank-automatisierungen.png)

Links stehen alle Automatisierungen, je in höchstens zwei Zeilen: oben der Zustand als kleines Zeichen, der Name und das Paket, aus dem sie kommt, darunter leise die Kurzform („Wenn Vertrag: Kündigung bis in 30 Tagen → Aufgabe an Verantwortlich“) – mehr dazu unter [Die Liste](#liste). Rechts steht die Automatisierung auf **einer Seite von oben nach unten**: der Name, dann **Wenn**, **Und**, **Dann** und **Sonst**, unten **Testen** und **Automatisierung speichern**. Darunter folgen zugeklappt **Weitere Angaben** (Reihenfolge, Beschreibung), **Zustellungen**, **Verlauf** und **Fassungen**; die letzten gibt es erst nach dem Anlegen. **An/aus**, **Kopieren** und **Wiederherstellen** wirken sofort, alles andere erst mit dem Speichern.

Jede Karte **liest sich wie ein Satz**: „Gib *Petra Krüger* die *Aufgabe* *„Prüfen: {Titel der Mappe}“*, *fällig in 7 Tagen*.“ Die hervorgehobenen Werte kannst du anklicken; direkt daran öffnet sich eine kleine Auswahl. **Esc** oder ein Klick daneben schließt sie. Was noch fehlt, steht als gelbe Frage im Satz (*wem?*, *welcher Text?*) – solange das so ist, lässt sich die Automatisierung nicht speichern. Unter der Wenn-Karte steht bei **Gibt weiter**, welche Werte die Karten danach verwenden können, etwa den Titel der Mappe oder ihre Felder.

Es gibt vier Bereiche:

| Bereich | Was hinein gehört |
|---|---|
| **Wenn** | genau eine Karte: ein Ereignis (Mappe angelegt, gespeichert – auf Wunsch nur bei bestimmten Feldern und **auch beim Anlegen** –, Notiz, Dokument hochgeladen, Favorit geändert, Kontosperre …), **Datum erreicht**, **Zeitplan**, **[Aufruf von außen](#aufruf-von-aussen)**, eine [Wenn-Karte eines Pakets](#wenn-karten-aus-paketen) oder eine [Werkbank-Karte](#werkbank-karten) (**Fehler gemeldet**, **Protokollmeldung**, **Neue Version verfügbar**) |
| **Und** | keine, eine oder mehrere Bedingungen: Feldwerte wie bei den [Ansichten](sichten.md), „Mappe ist in Ansicht …“, „Mappe ist Favorit von …“, Gruppen mit „alle“ oder „eine genügt“; jede Bedingung lässt sich mit **Nur wenn nicht** umkehren |
| **Dann** | eine oder mehrere Karten, der Reihe nach: **Feld ändern**, **Feld in verknüpfter Mappe setzen**, **Aufgabe**, **Benachrichtigung**, **Auskunftsanfrage melden**, **Tägliche Zusammenfassung senden**, **Favoriten-Änderungen melden**, **Anmeldeschutz melden**, **Paket nach Zeitplan ausführen**, **Sicherung anstoßen**, **Danach keine weiteren Automatisierungen** |
| **Sonst** | keine oder mehrere Karten wie bei Dann – sie laufen, wenn die Und-Bedingungen **nicht** zutreffen (siehe [Sonst](#sonst)) |

Was man an **einer** Mappe von Hand anstößt – „Aufgabe vergeben“, „Erinnern“, Wiedervorlage –, sind [Automatisierungsvorlagen](automatisierungsvorlagen.md). Sie laufen über denselben Motor, mit den Rechten der Person, die sie anwendet.

## Beispiel: an die Kündigungsfrist erinnern

Petra soll 30 Tage vor Ablauf der Kündigungsfrist eines Vertrags eine Aufgabe bekommen – aber nur, wenn im Vertrag jemand als verantwortlich eingetragen ist.

1. **+ Automatisierung**, Name „Kündigung prüfen“.
2. **Wenn:** **Anderen Auslöser wählen → Datum erreicht**, dann im Satz, Mappentyp *Vertrag*, Datumsfeld *Kündigung bis*, **Vorlauf** 30 *Tage*, Uhrzeit 07:00.
3. **Und:** **Karte hinzufügen → Feld-Bedingung**, Feld *Verantwortlich* „ist nicht leer“.
4. **Dann:** **Karte hinzufügen → Aufgabe**, *wem?* *Person im Feld „Verantwortlich“*, Text `Bitte {titel} prüfen – kündbar bis {kuendigung_bis}.`
5. **Speichern**. Der Schalter oben neben dem Namen steht bei einer neuen Automatisierung auf **an** – mit dem Speichern ist sie eingeschaltet. Soll sie noch nicht arbeiten, stell ihn vorher auf **aus**.

![Text einer Dann-Karte ändern: Eingabe und Platzhalter direkt am Satz](bilder/werkbank-automatisierung-karte.png)

Klickst du auf den **Text** im Satz, öffnet sich darunter die Eingabe. Unter ihr stehen die **Platzhalter**, die zur Wenn-Karte passen, mit verständlichem Namen: unter **Allgemein** Titel der Mappe, Mappentyp, Heute, Name der Automatisierung und beim Datum das erreichte Datum und die Tage bis dahin, darunter unter dem Namen des Mappentyps seine Felder. Fährst du mit der Maus darüber, steht der technische Platzhalter da (`{titel}`, `{kuendigung}` …). Ein Klick setzt ihn an der **Schreibmarke** ein – im Feld, in dem du zuletzt geschrieben hast. So geht es überall, wo Platzhalter erlaubt sind: Titel-Vorlage und *Zusammengesetzt* im Mappentyp, Karten der Automatisierungen und [Automatisierungsvorlagen](automatisierungsvorlagen.md).

## Beispiel: neue Dokumente an die Verwaltung melden

Die Verwaltung soll erfahren, wenn irgendwo ein Dokument dazukommt – gebündelt, nicht für jede Datei einzeln.

1. **+ Automatisierung**, Name „Neue Dokumente melden“.
2. **Wenn:** **Dokument hochgeladen**. Ohne Mappentyp gilt sie für alle; mit einem Mappentyp (z. B. *Rechnung*) oder einer Feld-Bedingung unter **Und** grenzt du sie ein.
3. **Dann:** **Karte hinzufügen → Benachrichtigung**, *wem?* eine eigene Rolle wie *Verwaltung*, Text `Neues Dokument an {titel}.`
4. **Speichern**.

Ablago selbst bringt keine fertigen Automatisierungen mehr mit: Fachliche Automatisierungen kommen aus [Paketen](#aus-paketen), alles andere baust du wie in diesen Beispielen.

## Datum erreicht

Die Karte **Datum erreicht** prüft einmal am Tag zur gewählten Uhrzeit, bei welchen Mappen ein Datumsfeld nach dem **Vorlauf** erreicht ist.

- **Vorlauf** in **Tagen, Wochen oder Monaten**. 3 Monate sind drei Kalendermonate, nicht 90 Tage: Für ein Ende am 31.05. greift die Karte am letzten Tag im Februar. 0 heißt „am Tag selbst“, eine negative Zahl „so lange danach“.
- **Wiederkehrend** (monatlich, vierteljährlich, halbjährlich, jährlich): Wer die Aufgabe erledigt, bekommt den Folgetermin vorgeschlagen.
- Eine **Aufgabe** daraus ist eine **Frist** zum Datum der Mappe. Sie erledigt sich selbst, wenn das Datum geändert oder geleert wird. Dieselbe Person bekommt je Mappe, Feld und Datum nur eine Frist.
- Liegt ein Datum beim **Speichern** einer Mappe schon im Vorlauf, läuft die Automatisierung sofort – ein spät eingetragenes Datum erinnert also trotzdem.
- Damit ein Datumsfeld unter *Zu erledigen* und im Kalender erscheint, braucht es am Mappentyp den Haken [Ist eine Frist](mappentypen.md#fristen-erinnerungen-an-datumsfeldern).
- War Ablago zur Uhrzeit aus, holt es verpasste Tage nach (bis zu 31 Tage zurück). Eine neu eingeschaltete Automatisierung beginnt heute.

Die früheren Karten „Datum in N Tagen“ und „Frist erreicht“ sind in **Datum erreicht** aufgegangen. Aus „Datum in N Tagen“ wird beim nächsten Öffnen dieselbe Karte mit Vorlauf in Tagen. Bei „Frist erreicht“ fehlt das Datumsfeld: Die Automatisierung steht rot da, bis du es wählst.

## Die Liste { #liste }

Jede Automatisierung steht in der Liste in höchstens zwei Zeilen:

- **Zeichen vor dem Namen:** grüner Punkt = **an**, leerer Kreis = **aus**, Warnsymbol = **angehalten** (oder es fehlt ihr etwas). Fährst du mit der Maus über die Zeile, nennt der Tooltip den Grund, die Nummer in der Reihenfolge und den letzten Lauf.
- **Hinter dem Namen** das Paket, aus dem sie kommt (Chip mit Paket-Symbol und Namen), bzw. „Ablago“ für Mitgeliefertes; eigene haben keinen Chip.
- **Darunter** leise die Kurzform.

**Mehrere auf einmal:** Vor jeder Zeile steht ein Haken, darüber **Alle auswählen**. Sobald etwas gewählt ist, erscheint eine Leiste mit **Einschalten** und **Ausschalten** für die Auswahl. Passt eine Automatisierung nicht mehr, bleibt sie, wie sie ist, und Ablago nennt sie mit Grund.

**Nach einer Wiederherstellung** sind alle eingeschalteten Automatisierungen angehalten. Dann steht über der Liste **Alle angehaltenen prüfen und wieder einschalten (n)**. Eine Rückfrage nennt sie; nach **Wieder einschalten** prüft Ablago jede und schaltet sie ein. Was nicht mehr passt, bleibt angehalten.

**Gruppieren:** Die Auswahl über der Liste ordnet sie **nach Auslöser** (dort sortierst du die [Reihenfolge](#reihenfolge) um), **nach Paket** (eigene, Ablago und je Paket) oder **nach Ziel** – also danach, was die Automatisierung bewirkt: *Aufgabe stellen*, *Benachrichtigen*, *Nach außen melden*, *Felder setzen*, *Paket ausführen*, *Sichern*. Das Ziel ergibt sich aus der ersten Dann-Karte.

## An, aus und angehalten

Ob eine Automatisierung arbeitet, siehst und änderst du an **einer** Stelle: am Schalter oben neben dem Namen; die Liste zeigt denselben Zustand als Zeichen (**an**, **aus**, **angehalten**) und schaltet mehrere auf einmal.

- Bei einer gespeicherten Automatisierung wirkt der Schalter sofort. Eine weitere Meldung gibt es nicht – der Schalter zeigt den Zustand selbst; nur wenn etwas schiefgeht, steht der Grund am Schalter. **Automatisierung speichern** ändert an/aus nicht: Was du am Schalter ausgeschaltet hast, bleibt nach dem Speichern aus.
- Ist sie **angehalten** (siehe [unten](#wenn-etwas-nicht-mehr-passt)), steht der Schalter auf aus, und der Grund steht einmal direkt darunter, z. B. „Angehalten nach einer Wiederherstellung – prüfe sie und schalte sie wieder ein.“ Wieder einschalten heißt: den Schalter umlegen. Er bleibt dabei an seiner Stelle.
- Daneben steht der Knopf **Kopieren**: Er legt eine eigene Kopie an und öffnet sie.

## Zeitplan

Die Karte **Zeitplan** löst an den gewählten **Wochentagen** zur gewählten **Uhrzeit** aus (in der Zeitzone der [Region](region.md)), auf Wunsch **nicht an Feiertagen** – das Bundesland dafür stellst du unter [Region](region.md) ein.

- **Für jeden Benutzer:** Die Automatisierung läuft je aktivem Benutzer genau einmal am Tag – auf Wunsch nur für die Mitglieder einer **Rolle**. Die Karten sehen dann die Benutzer-Mappe der Person, der Platzhalter `{benutzer}` steht für ihren Namen.
- **Uhrzeit aus Mein Konto:** Mit diesem Haken gelten Uhrzeit, Wochentage und Feiertage, die jemand unter Mein Konto für die Tägliche Zusammenfassung gewählt hat; wer nichts gewählt hat, bekommt die Uhrzeit der Karte und Montag bis Freitag.
- War Ablago zur Uhrzeit aus, läuft die Automatisierung noch am selben Tag nach – an Folgetagen nicht. Auch mit mehreren Servern läuft jeder Tag (je Person) genau einmal.

## Karten hinzufügen, umsortieren, entfernen { #karten-hinzufugen-umsortieren-entfernen }

**Karte hinzufügen** öffnet den **Katalog**: ein großes Fenster mit Suche, Gruppen (etwa *In Ablago*, *Nach außen*, *Sammelmeldungen*, *Pakete*) und Vorschlägen. Er zeigt nur, was zum Auslöser passt – **Feld ändern** etwa nur, wenn die Wenn-Karte einen Mappentyp hat. Ein Klick legt die Karte ans Ende des Bereichs.

![Katalog hinter „Karte hinzufügen“ mit Suche, Gruppen und Vorschlägen](bilder/werkbank-automatisierung-katalog.png)

Alles Weitere steht im Menü **…** an der Karte – so geht es auch ohne Maus, mit Tastatur und Screenreader:

| Eintrag | Was er tut |
|---|---|
| **Nach oben**, **Nach unten** | verschiebt die Karte im Bereich |
| **In „Sonst“ verschieben** (bzw. „Dann“) | wechselt den Zweig; bei einer Bedingung in eine Gruppe oder wieder heraus |
| **Duplizieren** | legt eine Kopie direkt darunter |
| **Ab hier testen** | startet den [Test](#ausprobieren-verlauf-und-anderungsverlauf) bei dieser Karte |
| **Löschen** | nimmt die Karte heraus; bis zum Speichern holst du sie mit **Änderungen verwerfen** zurück |

**Ziehen** geht auch: Fahr mit der Maus über die Karte und zieh sie am Griff links, auch von *Dann* nach *Sonst* oder in eine Gruppe. Am Handy ziehst du am selben Griff.

## Was die Dann-Karten tun

- **Feld ändern** setzt nur die gewählten Felder und lässt alle anderen unverändert. Text mit Platzhaltern; bei Datumsfeldern `heute`, `heute+7` oder `heute-3`. Ablago prüft den Wert wie im Formular (Pflichtfelder, Auswahllisten, Archivmodus). In der Historie der Mappe steht „durch Automatisierung ‚…‘“.
- **Feld in verknüpfter Mappe setzen** setzt Felder der Mappe, auf die ein **Verweisfeld** der auslösenden Mappe zeigt – bei einem Verweis auf mehrere Mappen in jeder. Du wählst erst das Verweisfeld, dann Felder des Zieltyps. Werte wie bei *Feld ändern*; ein Platzhalter allein, etwa `{naechste_hu}`, übernimmt den Wert unverändert (Datum bleibt Datum – die Feldarten müssen passen, in ein Textfeld passt alles). **Überschreiben:** *immer*, *nur, wenn das Feld dort leer ist*, *nur, wenn der neue Wert später bzw. größer ist* oder *früher bzw. kleiner* (nur bei Datum und Zahl). Beispiel: Wenn eine **Hauptuntersuchung** angelegt wird, setze am **Fahrzeug** „HU fällig“ auf `{naechste_hu}`, nur wenn später – so überschreibt ein nachgetragener alter Prüfbericht kein neueres Datum. Geschrieben wird mit den Rechten des Systemkontos „Automatisierung“; darf es eine Zielmappe nicht ändern, bleibt sie, wie sie ist, und der Verlauf vermerkt es (ohne Fehler, ohne den Titel der Mappe). Die Historie der Zielmappe zeigt die Automatisierung.
- **Aufgabe / Benachrichtigung** geht an Personen, an eine **Rolle**, an die **Person in einem Feld** der Mappe (optional „sonst wer die Mappe angelegt hat“), an **wer die Mappe angelegt hat** oder an eine **Person aus dem Ereignis** (z. B. den Vertreter bei *Abwesenheit gesetzt*). Bei einer Rolle wählst du für eine *Aufgabe*: **eine Aufgabe für die Rolle**, einer erledigt sie für alle ([mehr](aufgaben.md#aufgabe-fuer-eine-rolle)), oder **jedem Mitglied eine eigene**. Neue Karten beginnen mit „eine für die Rolle“; was schon eingerichtet ist, bleibt bei „jedem eine eigene“. *Benachrichtigungen* gehen immer an jede Person einzeln. Eine *Aufgabe* kann ein Fälligkeitsdatum haben; *Benachrichtigungen* bündelt Ablago, damit niemand bei vielen Läufen hintereinander überschwemmt wird.
- <a id="auskunftsanfrage-melden"></a>**Auskunftsanfrage melden** meldet eine Anfrage nach Art. 15 DSGVO an die [Datenschutz-Auskünfte](datenschutz.md#anfragen-aus-mappen). Du wählst das **Verweisfeld mit der betroffenen Person**, auf Wunsch das Datumsfeld **Eingang** (leer = heute) und ein Feld **Kanal** (Telefon, E-Mail …). Ablago legt an der Person die **Antwortfrist** (Eingang + 1 Monat) als Aufgabe für die Administratoren an – einmal je Mappe, auch wenn die Karte noch einmal läuft. Mit **Anfrage zurückziehen** (passt zu *Mappe gelöscht*) erledigt die Karte die Frist wieder, solange es für die Person noch keine Auskunft gibt. Erstellen und Zustellen bleiben in der Werkbank. Was dort passiert, kommt als Wenn-Karte **Zustand einer Auskunft geändert** an die Mappe zurück – mit dem Platzhalter `{auskunft_zustand}` (*angefragt*, *Frist verlängert*, *Auskunft erstellt*, *zugestellt*, *abgerufen*, *Auskunft gelöscht*, *erledigt*, *zurückgezogen*), nie mit Inhalten der Auskunft. Beispiel: das Paket **Auskunftsersuchen** bringt beides als Automatisierungen mit.
- **Platzhalter mit den Rechten des Empfängers:** Ablago füllt den Text für jeden Empfänger einzeln – bei einer Rolle also je Person, bei einer Vertretung mit den Rechten des Vertreters. Bei **einer** Aufgabe für die Rolle steht nur da, was alle Mitglieder sehen dürfen. Der Platzhalter `{fuer_wen}` wird zu „dich“, bei einer Aufgabe für eine Rolle zu ihrem Namen („Post für Buchhaltung – bitte zuordnen“). Was die Person nicht sehen darf, steht als „(nicht sichtbar)“ da, etwa der Titel eines verknüpften Kontakts. So verrät auch die Tägliche Zusammenfassung nichts. Der **Testlauf** im Editor nennt, wer etwas nicht sehen darf („Jonas darf nicht alles sehen …“).
- **Ohne Leserecht an der Mappe** kommt die Aufgabe trotzdem an. Die Person sieht aber nur „Aufgabe zu einer Mappe, die du nicht sehen darfst – frag …“ und die Fälligkeit (bei Aufgaben zu einem Datumsfeld auch die nicht). Du findest den Fall unter [Aufgaben bei Personen ohne Leserecht](aufgaben.md#aufgaben-bei-personen-ohne-leserecht).
- Aufgaben aus Automatisierungen verhalten sich wie die eingebauten: Ist jemand **abwesend oder deaktiviert**, geht die Aufgabe an seine **Vertretung** (in der Historie steht „weitergegeben wegen Abwesenheit …“). Gibt es keine, gehen sie an die Person für Aufgaben ohne Empfänger – der Lauf bricht nicht ab.
- Eine Aufgabe **erledigt sich selbst**, wenn ihr Anlass wegfällt: bei **Datum erreicht**, wenn das Datum geändert oder geleert wird; bei **Neue Post** und bei *Post angelegt oder gespeichert*, wenn die Post zugeordnet oder erledigt ist; bei **Abwesenheit gesetzt**, wenn die Abwesenheit endet.
- Geht eine Aufgabe zu einer Post an die **Person oder Rolle unter „An“**, ist sie eine Aufgabe **Post für dich**: je Post und Person oder Rolle nur eine, und sie erledigt sich auch, sobald die Post an jemand anderen geht (siehe [Post für dich](#post-fur-dich)).
- **Tägliche Zusammenfassung senden** (nur mit *Zeitplan für jeden Benutzer*) schickt der Person ihre offenen Aufgaben per E-Mail – derselbe Inhalt wie bisher. Wer sie unter Mein Konto abbestellt hat, abwesend ist oder nichts offen hat, bekommt keine; der Verlauf nennt den Grund.
- **Favoriten-Änderungen melden** (nur mit *Favorit geändert*) gibt allen, die die Mappe als Favorit haben, die gebündelte Benachrichtigung „Geändert“ – wie bisher. **Nur an Mitglieder dieser Rollen** schränkt ein (keine Rolle = alle), **Neue Benutzer bekommen die Benachrichtigung** legt die Vorgabe fest – beides stand früher unter Benutzer-Aufgaben ([Favoriten benachrichtigen](aufgaben.md#favoriten-benachrichtigen)). Der Schalter unter Mein Konto gilt weiter; eigene Änderungen melden nie.
- **Anmeldeschutz melden** schickt allen, die den Anmeldeschutz verwalten, entweder die **Sammelmeldung** über die Sperren (mit *Zeitplan*, nicht je Benutzer) oder sofort eine Mail, wenn ein **Benutzerkonto gesperrt** wurde (mit *Benutzerkonto gesperrt*, je Konto höchstens einmal am Tag). Siehe [Anmeldeschutz](anmeldeschutz.md#mail-an-die-administratoren).
- **Paket nach Zeitplan ausführen** (nur mit *Zeitplan*, nicht je Benutzer) sagt einem Paket, dass sein Zeitpunkt erreicht ist – siehe [unten](#paket-nach-zeitplan).
- **Sicherung anstoßen** stößt eine neue Sicherung an – siehe [Werkbank-Karten](#sicherung-anstossen).
- **URL aufrufen** meldet an ein freigegebenes Ziel, **E-Mail senden** schickt eine Mail – siehe [Nach außen melden](#nach-aussen).
- **Danach keine weiteren Automatisierungen** beendet die Reihe: Automatisierungen mit höherer Nummer laufen für dieses Ereignis nicht mehr (im Verlauf „Übersprungen durch …“).

Automatisierungen arbeiten mit dem **Systemkonto „Automatisierung“** (Werkbank → Benutzer). Was dieses Konto nicht lesen darf, überspringt die Automatisierung; Platzhalter zeigen dann „(nicht sichtbar)“. Bei Aufgaben gelten zusätzlich die Rechte des Empfängers (siehe oben).

Darf das Konto „Automatisierung“ Mappen vom Typ der Wenn-Karte **gar nicht** sehen – zum Beispiel, weil am Mappentyp eine Regel „System- und Paketrollen verboten“ gilt –, kann die Automatisierung nie laufen. Dann steht im Editor und in der Liste ein Hinweis „Diese Automatisierung kann nicht laufen …“. Über **Rechte am Mappentyp ansehen** kommst du zum [Testlauf](berechtigungen.md#testlauf) dieses Mappentyps, mit dem Konto „Automatisierung“ schon gewählt; dort siehst du, welche Regel entschieden hat. Speichern bleibt trotzdem möglich.

## Paket nach Zeitplan ausführen { #paket-nach-zeitplan }

Manche Pakete müssen regelmäßig rechnen, weil sich ihr Ergebnis nur durch das Datum ändert – etwa *Verträge* („kündbar bis …“) oder *Rechnungen* („überfällig seit …“). Statt eines versteckten Laufs bringen sie dafür eine **Automatisierung** mit, zum Beispiel **Verträge täglich prüfen**: Wenn *Zeitplan* täglich um 05:00 → Dann **Paket nach Zeitplan ausführen**.

- **Uhrzeit und Tage** stellst du in der Wenn-Karte ein; ausschalten geht am Schalter. Ausgeschaltet rechnet das Paket nur noch, wenn jemand eine seiner Mappen ändert.
- Die Karte nennt das **Paket** und optional eine **Aufgabe** (eine Kennung wie `taeglich` oder `monatlich`), damit ein Paket mehrere Läufe unterscheiden kann. Das Paket bekommt das Ereignis *Nach Zeitplan ausgeführt* mit Datum, geplantem Zeitpunkt und Aufgabe – je Tag genau einmal, auch mit mehreren Servern.
- **Keine zusätzlichen Rechte:** Das Paket arbeitet mit den Rechten, die du bei der Installation bestätigt hast. Die Rechte-Vorschau nennt den Zeitplan („Läuft nach Zeitplan: Verträge täglich prüfen (täglich um 05:00)“).
- **Nur das eigene Paket:** Eine mitgelieferte Automatisierung ruft immer nur das Paket auf, das sie mitbringt – das Feld *Paket* ist dort fest. In einer selbst angelegten Automatisierung stehen nur Pakete zur Wahl, die Zeitpläne annehmen.
- **Paket entfernt:** Die Karte läuft dann ins Leere. Die Automatisierung bleibt an und zeigt „Paket … ist nicht installiert“; im Verlauf steht der Lauf als *übersprungen* – kein Fehler, kein Hinweis auf fehlgeschlagene Läufe.
- Jeden Lauf siehst du im **Verlauf** der Automatisierung; das Paket bekommt ihn wie jedes andere Ereignis (mit Wiederholung, falls es gerade nicht erreichbar ist).
- **Karten aus Paketen**: Ein Paket mit Code kann eigene Karten anbieten. Sie stehen im Katalog unter *Pakete* als „*Paket*: *Name*“ (z. B. „Compliance: Monatsbericht ablegen“), mit einem Hilfetext und Feldern, die du ausfüllst (Text, Zahl, Ja/Nein). Sie laufen wie diese Karte nur nach Zeitplan; das Paket bekommt die Aufgabe und deine Werte – mit seinen bestätigten Rechten, nicht mehr.

## Sonst { #sonst }

Unter **Dann** steht, was passiert, wenn die Und-Bedingungen zutreffen. Unter **Sonst** kannst du Karten für den anderen Fall ablegen – dieselben Karten wie bei Dann, mit **Karte hinzufügen**, durch Ziehen aus *Dann* oder über **… → In „Sonst“ verschieben**. Ohne Und-Bedingungen trifft immer alles zu; Sonst läuft dann nie.

*Beispiel:* Wenn ein Vertrag gespeichert wird, **und** *Verantwortlich* ist gesetzt, **dann** Feld *Status* auf „geprüft“ – **sonst** Aufgabe an die Rolle *Verwaltung*: „Bitte {titel} eine verantwortliche Person geben.“

- Je Lauf läuft genau einer der beiden Zweige; der andere steht im Verlauf als *übersprungen*. Hat eine Automatisierung keine Sonst-Karten und die Bedingungen treffen nicht zu, heißt der Lauf wie bisher *trifft nicht zu*.
- **Danach keine weiteren Automatisierungen** wirkt auch im Sonst-Zweig.
- Mindestens eine Dann-Karte braucht jede Automatisierung; Sonst ist freiwillig.

## Werkbank-Karten { #werkbank-karten }

Manches betrifft nicht eine Mappe, sondern den **Betrieb** von Ablago. Dafür gibt es drei Wenn-Karten (im Katalog unter *Betrieb*) und eine Dann-Karte. Diese Karten haben **keine Mappe**: Als Bedingung geht nur ein Merkmal der Ablage, und eine **Aufgabe** oder **Benachrichtigung** geht an Personen oder Rollen – sie hängt an der Benutzer-Mappe des Empfängers.

Einrichten darf eine Werkbank-Karte nur, wer den passenden Bereich selbst verwalten darf: *Fehler gemeldet* den Bereich *Meldungen*, *Protokollmeldung* das *Protokoll*, *Neue Version verfügbar* den *Systemzustand* und *Sicherung anstoßen* die *Sicherung*. Das gilt auch beim Bearbeiten: Wer den Bereich nicht verwaltet, kann bei einer bestehenden Automatisierung mit Werkbank-Karte Name, an/aus und die Dann- und Sonst-Karten ändern, aber nicht die Wenn-Karte (weder die Art noch Stufe, Modul oder Text) – und auch keine [Fassung](fassungen.md) wiederherstellen, die sie ändert. Pakete bringen diese Karten nicht mit.

### Fehler gemeldet { #fehler-gemeldet }

Läuft, sobald jemand unter **Melden** einen Fehler meldet („Etwas klappt nicht“); Bitten um ein Paket und Wünsche lösen sie nicht aus. Platzhalter: `{zeitpunkt}`, `{meldung}` (Text der Meldung) und `{gemeldet_von}`. Text und Absender sieht ein Empfänger nur, wenn er [Meldungen](fehlersuche.md#meldungen) verwalten darf – allen anderen zeigt Ablago „(nicht sichtbar)“. Bilder und technische Angaben der Meldung kommen nie in eine Aufgabe. Auch im **Verlauf** fehlen Text und Konto der meldenden Person, solange du Meldungen nicht verwaltest.

*Beispiel:* Wenn **Fehler gemeldet** → Dann Aufgabe an Markus, fällig in 1 Tag: `Neue Fehlermeldung von {gemeldet_von}: {meldung}`.

### Protokollmeldung { #protokollmeldung }

Läuft, wenn das [Protokoll](fehlersuche.md#protokoll) eine Warnung oder einen Fehler schreibt. Du wählst die **Stufe** (*ab Warnung* oder *ab Fehler*), auf Wunsch ein **Modul** (z. B. *E-Mail*, *Sicherung*) und einen **Text**, den die Meldung enthalten soll. Platzhalter: `{zeitpunkt}`, `{stufe}`, `{modul}` und `{meldung}` – ohne Geheimnisse (verschlüsselte Werte und Passwort-Hashes im Text werden zu „•••“); den Text sieht nur, wer das Protokoll verwalten darf, im Empfang wie im **Verlauf**.

- **Höchstens ein Lauf in 15 Minuten** je Automatisierung – bei einer Störung kommt keine Flut.
- Meldungen, die eine Automatisierung selbst auslöst (z. B. weil ihre Aufgabe nicht zugestellt werden kann), lösen keine Automatisierung aus.
- **E-Mail gestört:** Bei Fehlern im Modul *E-Mail* kommt eine Benachrichtigung per E-Mail meist nicht an. Der Editor weist darauf hin – nimm eine **Aufgabe** oder **Benachrichtigung**: Sie steht in Ablago unter *Zu erledigen*, auch wenn der Versand gestört ist.

### Neue Version verfügbar { #neue-version }

Läuft, wenn es eine neue **stabile Version** von Ablago gibt. Ablago fragt dafür einmal am Tag (ab 06:00) bei GitHub nach – nur, solange eine solche Automatisierung eingeschaltet ist; dabei geht nichts aus deiner Ablage hinaus. Je Version läuft sie genau einmal. Platzhalter: `{version}` und `{installiert}`. Was neu ist, steht unter [Technik und Versionen](technik.md).

### Sicherung anstoßen { #sicherung-anstossen }

Die Dann-Karte stößt eine neue [Sicherung](sicherung.md) an – verschlüsselt wie *Jetzt sichern* und mit der Aufbewahrung der automatischen Sicherungen, damit die Platte nicht vollläuft. Die Automatisierung erfährt nur **angestoßen** oder **läuft schon** (dann keine zweite). Ob die Sicherung gelingt, wie groß sie ist und wo sie liegt, steht nur unter Werkbank → Sicherung; lässt sie sich gar nicht anstoßen (kein Schlüssel, zu wenig Platz, Wiederherstellung läuft), schlägt der Lauf ohne Einzelheiten fehl.

### Werkbank-Rechte des Systemkontos { #werkbank-rechte }

Automatisierungen laufen unter dem Systemkonto **„Automatisierung“**. Es darf die Werkbank nie betreten. Für die Werkbank-Karten hat es **genau diese Rechte** – alle übrigen Bereiche gar keine:

| Bereich | darf | darf nicht |
|---|---|---|
| Sicherung | eine neue Sicherung **anstoßen** | Erfolg, Anzahl, Zeitplan, Speicherplatz, Speicherort sehen; Notfallblatt |
| Wiederherstellen | – | alles |
| Volltext | – | neu erzeugen u. Ä. |
| Papierkorb | – | leeren, endgültig löschen |
| Technik und Versionen | prüfen, ob eine neue Version da ist | – |
| Meldungen | sehen | – |
| Protokoll | Meldungen ab einer Stufe finden | – |
| Benutzer | nichts in der Werkbank (Benutzer sind Mappen, Rechte daran über die Rolle *Systemkonto*) | Benutzer und Rechte verwalten |

## Aufruf von außen { #aufruf-von-aussen }

Mit der Wenn-Karte **Aufruf von außen** stößt ein anderes System eine Automatisierung an – etwa ein Monitoring, das bei einer Störung eine [Sicherung anstößt](#sicherung-anstossen), oder die Hausautomatisierung, die Markus eine Aufgabe gibt, wenn im Keller der Wassermelder anschlägt. Dafür bekommt die Automatisierung eine **eigene Adresse** mit einem **Geheimnis**. Ein Paket braucht es dafür nicht.

**Einrichten**

1. Neue Automatisierung, Wenn-Karte **Aufruf von außen**. Unter **Parameter** trägst du die Namen ein, die ein Aufruf mitschicken darf, z. B. `raum, stufe` – nur Kleinbuchstaben, Ziffern und `_`, höchstens 10. In Texten stehen sie als Platzhalter bereit (`{raum}`), dazu `{zeitpunkt}` (wann aufgerufen wurde), `{heute}` und `{automatisierung}`.
2. Dann-Karten wie gewohnt, zum Beispiel *Aufgabe / Benachrichtigung* an Markus: `Wassermelder im {raum} um {zeitpunkt}`. Die Karte hat **keine Mappe**: Als Bedingung geht nur ein Merkmal der Ablage, Empfänger sind Personen oder Rollen (wie bei den [Werkbank-Karten](#werkbank-karten)).
3. Speichern. Erst jetzt erscheint unter der Karte **Adresse und Geheimnis** mit **+ Adresse**. Ablago fragt nach deinem Passwort (frische Anmeldung) und zeigt Adresse und Geheimnis. **Kopiere das Geheimnis sofort** – es steht nur dieses eine Mal vollständig da. Die Adresse siehst du jederzeit wieder.

Ohne angelegte Adresse nimmt die Automatisierung nichts an; das Speichern allein öffnet keine Tür.

![Wenn-Karte „Aufruf von außen“ mit Parametern, Adresse und Beispiel](bilder/werkbank-automatisierung-aufruf.png)

**Aufrufen**

Ein Aufruf ist ein `POST` an die Adresse mit drei Köpfen und einem Inhalt (JSON-Objekt mit den Parametern, oder leer):

| Kopf | Inhalt |
|---|---|
| `X-DMS-Zeit` | Zeitpunkt in Sekunden seit 1970 (Unix-Zeit) |
| `X-DMS-Signatur` | `v1=` und HMAC-SHA256 (hex) über `<X-DMS-Zeit>.<Inhalt>` mit dem Geheimnis (`whsec_…`, als Text, nicht dekodiert) |
| `X-DMS` | `1` (wie bei jeder ändernden Anfrage an Ablago) |

Das ist dasselbe Verfahren wie beim früheren Webhook – nur in die andere Richtung. Gerechnet wird über den **Inhalt, wie er gesendet wird** (Bytes); Ablago liest ihn vorher nicht um. Mit `curl` und `openssl`:

```sh
GEHEIMNIS='whsec_…'                                  # aus „+ Adresse“
ADRESSE='https://ablago.example.org/api/aufruf/…'    # aus der Karte
ZEIT=$(date +%s)
RUMPF='{"raum":"Keller","stufe":"2"}'
SIGNATUR=$(printf '%s.%s' "$ZEIT" "$RUMPF" | openssl dgst -sha256 -hmac "$GEHEIMNIS" | sed 's/^.* //')
curl -X POST -H 'X-DMS: 1' -H 'Content-Type: application/json' \
  -H "X-DMS-Zeit: $ZEIT" -H "X-DMS-Signatur: v1=$SIGNATUR" \
  --data "$RUMPF" "$ADRESSE"
```

Die Karte zeigt dieses Beispiel unter **Beispiel mit curl** schon mit deiner Adresse und deinen Parametern.

| Antwort | Bedeutung |
|---|---|
| `202` `{"ergebnis":"angenommen"}` | angenommen – die Automatisierung läuft gleich los. Mehr verrät die Antwort nie, auch nicht, was die Automatisierung tut. |
| `401` | nicht angenommen – **immer dieselbe Antwort**, gleich ob es die Adresse nicht gibt, die Automatisierung aus ist, die Signatur nicht passt, der Zeitstempel mehr als 5 Minuten daneben liegt oder derselbe Aufruf schon einmal kam |
| `422` | Signatur stimmt, aber der Inhalt ist kein JSON-Objekt |
| `429` | zu viele Aufrufe – kurz warten |
| `413` | Inhalt größer als 16 KB |
| `503` | Wartung oder Wiederherstellung läuft – später noch einmal |

**Schutz**

- Die Adresse enthält 32 Byte Zufall und lässt sich nicht erraten. Das Geheimnis liegt [verschlüsselt](verschluesselung.md) wie alle Geheimnisse (Art *Aufrufe von außen*) und wird beim Schlüsselwechsel mit umgeschlüsselt.
- Jede Signatur gilt **einmal**: Wer einen Aufruf mitschneidet, kann ihn nicht wiederholen. Zwei gleiche Aufrufe in derselben Sekunde mit gleichem Inhalt gelten deshalb als einer – schicke etwas Wechselndes mit, wenn das vorkommen kann.
- **Bremse:** höchstens 30 Aufrufe je Minute aus einem Netz (IPv4 /24, IPv6 /64) und höchstens 12 angenommene je Minute und Adresse. Abgelehnte Aufrufe zählen für sich: Nach 12 Fehlversuchen je Minute an eine Adresse oder 600 insgesamt antwortet Ablago auf weitere falsche nur noch mit `429` – ein richtig signierter Aufruf kommt trotzdem durch. Wer nur die Adresse kennt, kann sie also nicht stilllegen. Alles zählt Ablago über alle Prozesse. Darüber gilt außerdem die Bremse jeder Automatisierung (mehr als 30 Läufe in einer Minute halten sie an).
- **Parameter** übernimmt Ablago nur mit den Namen der Karte, nur als Text, höchstens 500 Zeichen je Wert. Sie sind nie Feldnamen und werden nie ausgeführt; alles andere im Inhalt übergeht Ablago. Parameter erscheinen **unverändert als Text** – in Aufgaben, Benachrichtigungen und Mails von Ablago, an alle Empfänger. Nimm darum nur Parameter, deren Werte du von deinem eigenen System erwartest (Raum, Stufe, Name eines Geräts), und keine frei formulierten Texte von Dritten. Mails von Ablago sind reiner Text, Ablago macht daraus keine Links; manche Mailprogramme zeigen Webadressen im Text aber selbst als Link an.
- Im **Verlauf** sieht die Parameter nur, wer *Automatisierungen* verwaltet. Im Protokoll stehen weder Adresse noch Signatur, die IP nur gekürzt.
- **Neues Geheimnis** ersetzt das Geheimnis, **Neue Adresse** beides – das Alte gilt sofort nicht mehr. **Adresse entfernen** schließt die Tür ganz; wechselst du die Wenn-Karte oder löschst die Automatisierung, ist die Adresse ebenfalls weg. Eine **Kopie** bringt keine Adresse mit.
- [Pakete](#aus-paketen) bringen diese Karte nicht mit.

**Wo die Adressen stehen**

Die [Übersicht der Werkbank](uebersicht.md) nennt jede eingeschaltete Automatisierung, die gerade Aufrufe annimmt – mit Adresse und **Alle abschalten** (ein Klick schaltet sie aus; die Adresse bleibt, nimmt aber nichts an, bis du wieder einschaltest). Das [Notfallblatt](verschluesselung.md#notfallblatt) führt sie unter *Diese Ablage* als „Aufrufe von außen“ auf.

!!! note "Heimnetz"
    Die Adresse beginnt mit der Adresse von Ablago unter Werkbank → E-Mail und Adresse. Sieht sie nach Heimnetz aus, weist die Karte darauf hin: Aufrufe kommen dann nur aus deinem eigenen Netz an – für die Hausautomatisierung zu Hause genau richtig. Von unterwegs geht es nur, wenn Ablago [von außen erreichbar](datenschutz.md#erreichbarkeit-aus-dem-internet) ist. Wer am Reverse-Proxy nur die Aufrufe nach außen geben will, gibt `/api/aufruf/` frei.

## Wenn-Karten aus Paketen { #wenn-karten-aus-paketen }

Manche Pakete mit Code melden **eigene Wenn-Karten** an, etwa „Neue Rechnung erkannt“ oder „Konto fast leer“. Im Editor stehen sie unter **Ereignis** in einer eigenen Gruppe **„Paket: *Name*“** – so siehst du, woher die Karte kommt. Darunter erklärt die Beschreibung des Pakets, wann es die Karte auslöst.

- **Nur das Paket selbst** löst seine Karten aus. Schickt es Werte mit, stehen sie als Platzhalter bereit (`{betrag}`), nur wie das Paket sie angemeldet hat – als Text.
- **Mit Mappe:** Hat das Paket Mappentypen für die Karte angemeldet, nennt jede Auslösung eine Mappe, die das Paket lesen darf. Dann wählst du unter **Mappentyp** einen davon oder lässt *jeder angemeldete Mappentyp* stehen; Bedingungen und Platzhalter beziehen sich auf diese Mappe.
- **Ohne Mappe:** Sonst ist es wie beim [Aufruf von außen](#aufruf-von-aussen): Bedingungen nur auf Merkmale der Ablage, Empfänger nur Personen und Rollen.
- Höchstens 30 Auslösungen je Paket und Minute; was darüber liegt, lehnt Ablago ab. Jede Auslösung und jede Ablehnung steht im [Verlauf des Pakets](pakete.md) – ohne die Werte.
- Bietet das Paket die Karte nach einem Update nicht mehr an oder entfernst du das Paket, wird die Automatisierung **ausgeschaltet und angehalten**, mit dem Grund daneben. Sie bleibt, damit du sie auf eine andere Karte umstellen kannst.
- Die [Rechte-Vorschau](pakete.md) bei der Installation nennt die Wenn-Karten eines Pakets.

## Nach außen melden { #nach-aussen }

Zwei Dann-Karten geben etwas aus Ablago hinaus: **URL aufrufen** (an ein anderes System, etwa die Hausautomatisierung oder ein Monitoring) und **E-Mail senden**. Beides ist eine bewusste Entscheidung der Verwaltung: Einrichten darf nur, wer *Automatisierungen* verwaltet; [Pakete](#aus-paketen) liefern nie Automatisierungen mit diesen Karten mit. Was hinausgeht, steht auch unter [Was deine Ablage verlässt](datenschutz.md#was-deine-ablage-verlasst).

Beide Karten bringt das offizielle Paket **Nach außen** mit (Werkbank → Pakete). Weil sie Daten ins Netz schicken, gibt es sie nur, wenn Ablago unter [Was Ablago darf](was-ablago-darf.md) „Auch Helfer, die Dienste im Netz nutzen“ darf. Ohne das Paket, wenn es angehalten ist oder unterhalb dieser Antwort fehlen die Karten in der Auswahl; vorhandene Karten bleiben bearbeitbar, laufen aber nicht und nennen den Grund. Senkst du die Antwort, stehen die eingeschalteten Automatisierungen mit diesen Karten vorher in der Liste. Nutzte deine Ablage die Karten schon vor diesem Paket, laufen sie nach dem Update ohne das Paket weiter, solange Ablago Dienste im Netz nutzen darf. Ausgeführt werden die Karten in Ablago selbst – mit allen Schutzmaßnahmen unten; kein anderes Paket kann sie anbieten.

### Ziele nach außen { #ziele-nach-aussen }

**URL aufrufen** ruft nur Adressen auf, die unter **Werkbank → Automatisierungen → Ziele nach außen** freigegeben sind (Link über der Liste). Ein Ziel ist der Anfang einer Adresse – Rechner und Pfad, z. B. `https://hooks.example.org/ablago`; alles darunter ist erlaubt, `https://hooks.example.org/ablagox` oder ein anderer Rechner nicht. Ändern fragt nach deinem Passwort (frische Anmeldung).

- **https ist Pflicht.** Für Geräte im eigenen Netz (z. B. `http://homeassistant.local:8123/api/webhook`) hakst du **Im Heimnetz** an – erst dann gehen `http://` und Adressen im eigenen Netz.
- **Schutz:** Ablago folgt **keinen Weiterleitungen**, löst den Namen selbst auf und verbindet sich nur mit öffentlichen Adressen (Heimnetz-Adressen nur bei Heimnetz-Zielen; die Metadaten-Adressen von Cloud-Anbietern nie). Ein Aufruf darf 10 Sekunden dauern; von der Antwort liest Ablago höchstens 64 KB und **verwirft** sie – es wertet sie nicht aus.
- Fällt ein Ziel weg, nennt die Seite die betroffenen Automatisierungen; sie halten an, bis du die Karte änderst oder das Ziel wieder freigibst.

![Ziele nach außen mit einem Ziel im Internet und einem im Heimnetz](bilder/werkbank-automatisierung-ziele.png)

### URL aufrufen { #url-aufrufen }

1. Ziel freigeben (siehe oben).
2. Dann-Karte **URL aufrufen**: **Adresse** (unter einem Ziel, ohne Platzhalter), **Methode** `POST` oder `GET`, **Inhalt** (siehe unten) und optional **Parameter** – Name (klein, wie ein Platzhalter) und Wert mit Platzhaltern, z. B. `raum` = `{raum}`.
3. Speichern. Danach kannst du an der Karte ein **Geheimnis** für die Signatur anlegen (frische Anmeldung). Es steht nur einmal vollständig da – kopiere es gleich in das empfangende System.

![Dann-Karte „URL aufrufen“ mit Ziel, Inhalt und Parametern](bilder/werkbank-automatisierung-url.png)

Bei `POST` schickt Ablago ein JSON-Objekt, bei `GET` dieselben Angaben in der Abfrage der Adresse:

```json
{
  "ereignis": "post.angelegt",
  "id": "1b6c…",
  "zeit": "2026-11-12T08:15:00.000Z",
  "automatisierung": "Neue Post melden",
  "parameter": { "raum": "Flur" }
}
```

Ablago ist dabei **kein API-Client**: keine eigenen Köpfe, keine Anmeldung beim anderen System, keine Vorlagen für den Inhalt, und die Antwort wertet es nicht aus. Braucht das andere System mehr, holt es sich das über die [Schnittstelle](api.md) – mit seinem eigenen Schlüssel und seinen Rechten.

### Inhaltsstufen { #inhaltsstufen }

| Inhalt | Was mitgeht |
|---|---|
| **Nur Meldung** (Vorgabe) | Ereignis, Ereignis-Id, Zeit, Name der Automatisierung – „da ist etwas passiert“ |
| **Mit Kennungen** | dazu Mappen-Id, Mappentyp, die geänderten Feldschlüssel und ein Link in die Ablage – keine Werte |
| **Mit Werten** | dazu Titel und Feldwerte der Mappe; bei *Mappe gespeichert* nur die geänderten Felder |

- **Mit Werten** geht nur mit `POST` (Adressen mit Werten landen sonst in fremden Protokollen) und erst, wenn du bestätigst, dass **Daten Ablago verlassen**. Mit geht nur, was das Systemkonto „Automatisierung“ lesen darf – **nie** Passwortfelder oder verschlüsselte Werte.
- **Platzhalter in Parametern** passen sich an: Bei *Nur Meldung* und *Mit Kennungen* nur solche ohne Inhalt der Ablage (`{heute}`, `{automatisierung}`, `{mappentyp}`, `{zeitpunkt}` … und die Parameter eines [Aufrufs von außen](#aufruf-von-aussen)). `{titel}` oder ein Feld gehen erst mit *Mit Werten* – sonst lässt sich die Karte nicht speichern.

### Signatur prüfen beim Empfänger { #signatur-pruefen }

Mit Geheimnis trägt jeder Aufruf dieselben Köpfe wie der [Aufruf von außen](#aufruf-von-aussen), nur in die andere Richtung:

| Kopf | Inhalt |
|---|---|
| `X-DMS-Zeit` | Zeitpunkt in Sekunden seit 1970 |
| `X-DMS-Signatur` | `v1=` und HMAC-SHA256 (hex) über `<X-DMS-Zeit>.<Inhalt>` mit dem Geheimnis – bei `GET` statt des Inhalts Pfad und Abfrage (`/hook?ereignis=…`) |
| `X-DMS-Ereignis` | Id des Ereignisses – kommt ein Aufruf doppelt (Wiederholung), hat er dieselbe |

So prüft das empfangende System (Beispiel in Python, Inhalt als Bytes, wie er ankam):

```python
import hmac, hashlib, time

def von_ablago(geheimnis: str, zeit: str, signatur: str, inhalt: bytes) -> bool:
    if abs(time.time() - int(zeit)) > 300:          # höchstens 5 Minuten alt
        return False
    soll = hmac.new(geheimnis.encode(), zeit.encode() + b"." + inhalt, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(f"v1={soll}", s.strip()) for s in signatur.split(","))
```

Oder in der Kommandozeile: `printf '%s.%s' "$ZEIT" "$INHALT" | openssl dgst -sha256 -hmac "$GEHEIMNIS"`. Ohne Geheimnis gehen die Aufrufe unsigniert hinaus – das empfangende System kann dann nicht prüfen, dass sie von Ablago kommen.

### Zustellen, wiederholen, anhalten { #zustellen }

Die Karte legt den Aufruf in den **Ausgangskorb**; Ablago stellt ihn gleich danach zu. Scheitert er (keine Verbindung, Zeitlimit, `408`, `429`, `5xx`), versucht Ablago es nach 1, 5 und 30 Minuten, 2 und 6 Stunden noch einmal. **Dauerfehler** – der letzte Versuch scheitert, eine Weiterleitung, `4xx`, eine gesperrte Adresse oder ein Ziel, das nicht mehr freigegeben ist – halten die Automatisierung an („Zustellung an … aufgegeben“); offene Aufrufe verwirft Ablago. Du siehst das in der Liste, in der [Übersicht](uebersicht.md) und in der Mail der technischen Aufgaben; nach dem Prüfen schaltest du die Automatisierung wieder ein.

Im Bereich **Zustellungen** der Automatisierung stehen die letzten Aufrufe und Mails mit Ziel, Zustand und Fehler – **nie der Inhalt**; er wird nach der Zustellung gelöscht. Der Probelauf **trocken** zeigt nur, was hinausginge.

### E-Mail senden { #e-mail-senden }

**E-Mail senden** schickt eine Mail mit **Betreff** und **Text** (nur Text, mit Platzhaltern). Unter **An** stehen Personen, Rollen, Felder der Mappe (Verweis auf einen Benutzer oder ein Textfeld mit dem Format E-Mail), wer die Mappe angelegt hat – oder beliebige Adressen.

- **Je Empfänger eine Mail.** Platzhalter füllt Ablago für Personen mit Konto mit **ihren Rechten** – was sie nicht sehen dürfen, steht als „(nicht sichtbar)“ da. Für feste Adressen gelten die Rechte des Systemkontos „Automatisierung“; überlege also, was du an fremde Adressen schreibst.
- **Felder als Empfänger:** Wer das Feld ändern darf, bestimmt, wohin die Mail geht – das kann auch jemand ohne Verwaltung sein. Deshalb füllt Ablago die Platzhalter bei E-Mail-Feldern mit den Rechten der **Person, die das Ereignis ausgelöst hat** (zum Beispiel wer die Mappe gespeichert hat): Was sie nicht sehen darf, etwa den Titel einer verwiesenen Mappe, steht als „(nicht sichtbar)“ da. Nur ohne auslösende Person (Zeitplan, Datum erreicht, System, Probelauf) gelten die Rechte des Systemkontos. Der Editor zeigt diesen Hinweis, sobald unter **An** ein Feld steht.
- **Hinweissatz:** Unter jeder Mail steht, welche Automatisierung von welcher Ablage sie verschickt hat und dass man sich zum Abbestellen an die Verwaltung wendet.
- **Bremse:** höchstens 50 Mails je Automatisierung und 200 für alle zusammen in 24 Stunden, höchstens 50 Empfänger je Lauf; darüber scheitert der Lauf. Ist der E-Mail-Versand gestört, versucht Ablago es wie bei *URL aufrufen* später noch einmal.
- Bei Fehlern im Modul *E-Mail* hilft eine Mail wenig – nimm dort eine Aufgabe oder **URL aufrufen**.

## Reihenfolge

Gibt es mehrere Automatisierungen für denselben Auslöser, laufen sie nach ihrer **Reihenfolge** (1–99, kleinere zuerst; eigene beginnen bei 50). Im Editor steht dann „läuft als 2. von 3 beim selben Auslöser“. In der Liste zeigt **Nach Auslöser** alle Automatisierungen eines Ereignisses zusammen; dort sortierst du sie per Ziehen oder mit **Alt+↑/↓** am Griff um, die Nummern passen sich an.

## Testen, Verlauf und Änderungsverlauf { #ausprobieren-verlauf-und-anderungsverlauf }

![Verlauf mit den Schritten eines Laufs](bilder/werkbank-automatisierung-verlauf.png)

- **Testen** (unten neben **Automatisierung speichern**): Mappe wählen und **Test starten** – als wäre das Ereignis eingetreten. Mit **Ab hier testen** im Menü **…** einer Dann- oder Sonst-Karte beginnt der Test erst dort; die Karten davor und die Bedingungen lässt er aus. Das Ergebnis steht danach **an jeder Karte** („Würde Aufgabe an 1 Person senden: …“), bis du es ausblendest oder etwas änderst. Die Mappe wählst du wie in einem Verweisfeld: Tippe einen Teil des Titels und klicke auf einen Treffer. Angeboten werden nur Mappen vom Mappentyp der Wenn-Karte, die das Konto „Automatisierung“ sehen darf – mit allen anderen könnte die Automatisierung ohnehin nicht laufen. Mit **Probelauf** ändert Ablago nichts. Hast du **ungespeicherte Änderungen**, nimmt der Test sie mit und bleibt immer ein Probelauf. Bei [Werkbank-Karten](#werkbank-karten) gibt es keine Mappe zu wählen – Ablago probiert es mit einer Beispielmeldung, beim [Aufruf von außen](#aufruf-von-aussen) mit „Beispielwert“ für jeden Parameter.
- **Verlauf:** sieht aus wie die Historie einer Mappe: je Lauf eine Zeile mit Datum und Uhrzeit, dem Auslöser (z. B. „Mappe angelegt“, „Probelauf“, „Wiederholung“), einer Zusammenfassung, dem Ergebnis (*abgeschlossen*, *trifft nicht zu*, *übersprungen*, *fehlgeschlagen*) und der Zahl der Karten. Aufgeklappt zeigt eine Tabelle **Karte · Ergebnis · Einzelheiten**, was jede Karte getan hat; ist etwas schiefgegangen, steht der Grund bei der Karte, die gescheitert ist. Mit **Alle Einträge aufklappen** / **Alle Einträge zuklappen** siehst du alles auf einmal. Läuft die Automatisierung gerade, während der Editor offen ist, ist dieser Lauf aufgeklappt und die Karten werden **live** abgehakt; Karten, die noch nicht dran waren, stehen auf „wartet“.
- **Fehlgeschlagene Läufe** bleiben stehen. Über der Liste der Automatisierungen steht dann zum Beispiel „1 Lauf ist fehlgeschlagen: Neue Benutzer melden, 04.11.26, 04:48“; bei mehreren Läufen zeigt **Anzeigen** nur die betroffenen Automatisierungen. **Alle wiederholen** führt sie noch einmal aus, **Nicht wiederholen** nimmt sie aus dem Hinweis – im Verlauf bleiben sie als „fehlgeschlagen – nicht wiederholt (wer, wann)“ stehen, gelöscht wird nichts. Dieselbe Wahl hast du je Lauf im aufgeklappten Verlauf. **Probeläufe** zählen nicht mit; ihr Ergebnis steht nur im Verlauf. Die [Übersicht der Werkbank](uebersicht.md) meldet fehlgeschlagene Läufe ebenfalls.
- **Fassungen**: jede gespeicherte Fassung mit Zeit, wer und was sich geändert hat („Dann: ‚Aufgabe an Markus‘ hinzugefügt“); die neueste ist mit **Aktuell** gekennzeichnet. Zwei Fassungen lassen sich vergleichen, eine frühere **wiederherstellen** – nach einer Rückfrage, die sagt, was sich ändert, wird daraus eine neue Fassung; der jetzige Stand bleibt erhalten. Passt die frühere Fassung nicht mehr (z. B. ein Feld fehlt), sagt Ablago das wie beim Speichern und stellt sie nicht wieder her. Wie das für alle Einstellungen der Werkbank gilt: [Fassungen](fassungen.md).

## Wenn etwas nicht mehr passt

Ablago blockiert deine Arbeit nicht: Mappentypen, Felder und Ansichten lassen sich weiterhin ändern und löschen. Fehlt einer Automatisierung danach etwas (Feld gelöscht, Ansicht weg), wird sie **rot markiert und angehalten** – mit Grund in der Liste und einem Hinweis in der Übersicht. Korrigieren, speichern, wieder einschalten.

Außerdem hält Ablago eine Automatisierung an, wenn sie **mehr als 30-mal in einer Minute** läuft, und nach einer [Wiederherstellung](wiederherstellen.md) alle eingeschalteten – damit eingespielte Daten nicht sofort eine Welle von Aufgaben auslösen. Automatisierungen, die einander auslösen, laufen höchstens drei Ebenen tief.

## Aus Paketen

Pakete bringen **vorgefertigte Automatisierungen** mit, zum Beispiel „HU wird bald fällig“ (Paket Fahrzeuge) oder „Kündigung bald fällig“ (Paket Haushalt). Sie kommen **immer alle** mit. Beim Installieren – im Einrichtungsassistenten wie in der Werkbank – steht unter **„Diese Automatisierungen kommen mit – welche sollen gleich laufen?“** je Automatisierung ein **Schalter** (an/aus), dazu **Alle an** und **Alle aus**. An sind zunächst die, die das Paket als *gleich eingeschaltet* kennzeichnet (z. B. *Verträge täglich prüfen*, mit Uhrzeit darunter); kennzeichnet ein Paket keine, sind wie bisher alle an. Was an bleibt, läuft nach der Installation, der Rest ist angelegt, aber aus.

- In der Liste erkennst du sie am Chip mit dem Paket-Symbol und dem **Namen des Pakets** hinter dem Namen. Du kannst sie einschalten, anpassen und kopieren.
- **Sie laufen als das Paket:** mit genau den Rechten, die du dem Paket gegeben hast (ein Paket ohne Code liest die ganze Ablage – Sperren am Mappentyp gelten weiter – und ändert nur seine eigenen Mappentypen). Was das Paket nicht darf, darf auch seine Automatisierung nicht – sie bricht dann mit einem Grund ab, der das Paket nennt. Jeder Lauf steht auch im **Verlauf** des Pakets. Im Editor steht oben „Läuft als: Paket …“; in der Liste gruppiert **Nach Konto (läuft als)**. Das gilt auch, wenn du sie änderst. Eine **Kopie** ist deine eigene und läuft als „Automatisierung“.
- **Löschen** lassen sie sich nicht – das Paket legte sie beim nächsten Update wieder an. Der Knopf **Löschen** unten ist darum gestrichelt; ein Klick erklärt: „Kommt aus dem Paket … und lässt sich nicht löschen. Schalte sie aus – sie bleibt auch nach Updates aus.“, mit dem Weg zum Paket. Ausnahme: Ist das Paket nicht mehr installiert oder passt die Automatisierung nicht mehr (etwa weil ihr Mappentyp fehlt), ist sie **verwaist** und lässt sich wie eine eigene löschen.
- Bei einem **Update** des Pakets ersetzt die neue Fassung die alte, solange du sie nicht geändert hast; an/aus bleibt immer, wie du es eingestellt hast. Eine geänderte bleibt, wie sie ist: Die Vorschau des Updates nennt sie unter **„Diese Automatisierungen hast du geändert – sie bleiben, wie sie sind.“**, und **Neue Fassung aus dem Paket ansehen** zeigt, was die neue Fassung anders macht – lesbar wie bei den [Fassungen](fassungen.md). Willst du sie übernehmen, passt du deine Automatisierung danach an. Neue Automatisierungen aus dem Update stehen beim Aktualisieren wieder zur Wahl.
- Entfernst du das Paket, gehen seine Automatisierungen mit, wenn sie unverändert sind und aus – oder ohne das Paket nicht mehr passen, etwa weil ihr Mappentyp mit dem Paket gegangen ist; dann auch eingeschaltet. Was du geändert hast (dazu zählt auch Ein- oder Ausschalten von Hand), bleibt. Installierst du das Paket später wieder, zeigt eine solche Automatisierung auf den neuen Mappentyp des Pakets und läuft wieder – es entsteht keine zweite.
- [Werkbank-Karten](#werkbank-karten), den [Aufruf von außen](#aufruf-von-aussen) und die Karten [nach außen](#nach-aussen) (*URL aufrufen*, *E-Mail senden*) bringen Pakete nicht mit – die gibt es nur in selbst angelegten Automatisierungen. Wohin Daten gehen, kann die Rechte-Vorschau eines Pakets nicht zeigen; das entscheidest du selbst.

### Vertretung

Wird für jemanden eine **Abwesenheit mit Vertreter** eingetragen, bekommt der Vertreter eine Aufgabe – das macht die Automatisierung **Vertretung eingetragen** (Wenn *Abwesenheit gesetzt*, Empfänger *Vertreter aus dem Ereignis*, Platzhalter `{benutzer}`, `{vertreter}`, `{von}`, `{bis}`, `{zeitraum}`). Sie erledigt sich, sobald die Abwesenheit endet oder sich Zeitraum oder Vertreter ändern. Für den bisherigen Vertreter gibt es die Wenn-Karte **Vertretung zurückgezogen** (Abwesenheit beendet, anderer oder kein Vertreter mehr). Beide bringt das Paket **Benachrichtigungen** mit; bei bestehenden Ablagen hat das Update *Vertretung eingetragen* eingeschaltet übernommen. Nennt das Ereignis keine Person (Abwesenheit ohne Vertreter), passiert nichts – das ist kein Fehler.

### Benachrichtigungen

Die **Tägliche Zusammenfassung**, das Melden geänderter **Favoriten**, die Aufgabe **Post für dich** und die Mails des **Anmeldeschutzes** sind Automatisierungen – eingestellt wird das nur hier, nicht mehr unter [Werkbank → Benutzer-Aufgaben](aufgaben.md#werkbank-aufgaben). Das Paket **Benachrichtigungen** bringt sie mit; im Einrichtungsassistenten ist es vorausgewählt. Ohne eine Automatisierung mit *Tägliche Zusammenfassung senden* weist die Werkbank-Übersicht darauf hin: „Keine automatischen Benachrichtigungen“ mit **Paket installieren**; fehlt nur *Post für dich* (oder ist sie aus), heißt der Hinweis „Keine Aufgabe „Post für dich““.

### Post für dich

Steht bei neuer [Post](https://help.ablago.app/benutzer/aktuell/post/) jemand unter **An**, bekommt er die Aufgabe **Post für dich – bitte zuordnen**. Das macht die Automatisierung **Post für dich** aus dem Paket **Benachrichtigungen**:

| Karte | Inhalt |
| --- | --- |
| Wenn | *Mappe gespeichert*, Mappentyp **Post**, nur bei Änderung von **An** oder **Stand**, **auch beim Anlegen** |
| Und | *An* ist nicht leer, *Stand* ist *Neu* |
| Dann | *Aufgabe* an die Person oder Rolle in **An**, Text „Post für dich – bitte zuordnen“ |

Ist die Person abwesend, geht die Aufgabe an ihre **Vertretung**. Steht unter *An* eine **Rolle**, entsteht **eine** Aufgabe für die Rolle: Alle Mitglieder sehen sie, einer erledigt sie für alle. Sie **erledigt sich selbst**, sobald die Post zugeordnet oder erledigt ist oder unter *An* jemand anderes steht – der bekommt dann seine eigene. Je Post und Person gibt es **nur eine**, auch wenn die Post mehrmals gespeichert wird. Die Zahl **Neue Post** auf der Startseite zählt weiter die Post, nicht die Aufgaben – sie ändert sich nicht.

## Beispiele

Ablago selbst bringt keine fertigen Automatisierungen mit. Die Erinnerung an die Kündigungsfrist bringt das Paket **Haushalt** mit („Kündigung bald fällig“), das Melden neuer Dokumente steht oben als [Beispiel](#beispiel-neue-dokumente-an-die-verwaltung-melden). Für gesperrte Konten gibt es den [Anmeldeschutz](anmeldeschutz.md) und das Paket **Benachrichtigungen**.

![Editor in dunkler Darstellung](bilder/werkbank-automatisierung-dunkel.png)

Am Handy steht erst die Liste, nach dem Antippen der Editor. Ein Wert im Satz öffnet sich dort als Blatt am unteren Rand; Karten verschiebst du am einfachsten über **…**.

![Automatisierung am Handy](bilder/werkbank-automatisierung-handy.png){ width="320" }
