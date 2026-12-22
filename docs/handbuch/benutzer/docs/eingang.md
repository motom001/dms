# Zu erledigen und Aufgaben

**Zu erledigen** ist die oberste Ansicht in der Ablage. Hier steht alles, worum **du dich kümmern sollst**: je Mappe eine **Aufgabe**, die Zahl daneben sagt, wie viele. Öffne die Mappe, tu, was im gelben Hinweis steht, und klick **Erledigt**. Passt es besser zu jemand anderem, klick **Weitergeben**.

![So kommt etwas zu dir unter „Zu erledigen“: Post, Fristen, Erinnerungen, vergebene Aufgaben, Erwähnungen und unpassende Mappen landen dort; von dort erledigst du es oder gibst es weiter](grafiken/zu-erledigen.svg){ .grafik }

<span id="im-tab"></span>
??? info "Die Zahl im Browser-Tab"
    Gibt es etwas zu erledigen oder neue Post, steht die Zahl vorn im Titel des Browser-Tabs, z. B. „(3) Ablago – Ablage“, und das Symbol des Tabs trägt einen Punkt. Ablago zeigt dort nur die Zahl, nie, worum es geht – und nur, solange der Tab offen ist; im Hintergrund fragt Ablago einmal je Minute nach. Wen das ablenkt, schaltet es unter **Mein Konto → Darstellung → Neues im Tab** ab ([Profil](profil.md#im-tab)).

    Auf Wunsch meldet dazu der Browser selbst „Es gibt etwas Neues in Ablago“, wenn im Hintergrund etwas dazukommt – ohne Zahl und ohne Inhalt, denn solche Meldungen erscheinen auch auf dem Sperrbildschirm. Das schaltest du je Gerät an derselben Stelle ein.

Oben schaltest du um zwischen **Liste**, **Monat** und **Jahr**: Die Liste zeigt, was jetzt zu tun ist; [Monat und Jahr](#monat-und-jahr) zeigen deine Termine im Kalender. Eine Vorschau „demnächst“ gibt es nicht – Erinnerungen an Fristen kommen über [Automatisierungen](https://help.ablago.app/admin/aktuell/automatisierungen/) genau dann in die Liste, wenn es Zeit ist.

![Zu erledigen mit einer Aufgabe](bilder/eingang.png)

In der Liste steht bei jeder Mappe, was zu tun ist. In der Mappe selbst steht oben, unter dem Titel, ein gelber Hinweis mit der Aufgabe: vorne **Deine Aufgabe:** (bzw. **Post für dich:**, **Du wurdest erwähnt:**, **Deine Erinnerung:**), rechts die Knöpfe **Erledigt** und **Weitergeben** – sie gehören zur Aufgabe, nicht zur Mappe. Was du mit der ganzen Mappe tun kannst, steht im Menü **Mappe ▾** neben dem Titel. Bei einer Erwähnung in einer Notiz öffnet sich die Mappe gleich auf dem Register **Notizen**; **Zur Notiz** im Hinweis springt dorthin.

## Woher kommen Aufgaben?

| Art | Wann | Wie wird sie erledigt? |
| --- | --- | --- |
| **Passt nicht** | Der Mappentyp wurde geändert – z. B. ein neues Pflichtfeld –, und deine Mappe passt nicht mehr dazu. | Ergänze oder korrigiere die markierten Angaben und speichere. Dann erledigt sie sich von selbst. |
| **Erwähnung** | Jemand hat dich in einem formatierten Text oder einer Notiz mit **@** erwähnt – oder einen deiner Favoriten (*Dein Favorit wurde erwähnt*, wenn du „sofort“ gewählt hast). | Klicke im Hinweis auf **Erledigt**. |
| **Zugewiesen** | Jemand hat dir über **Mappe ▾ → Aufgabe vergeben** etwas zu tun gegeben. | Klicke im Hinweis auf **Erledigt**. |
| **Frist** | Ein Datum in einer Mappe rückt näher, z. B. „Kündigung bis 30.09.2027“ – wann und für wen, legt eine Automatisierung fest. Daneben steht, wie viele Tage noch bleiben. | Klicke auf **Erledigt**. Ändert sich das Datum oder wird es geleert, erledigt sie sich von selbst. Wiederholt sich der Termin (z. B. jährlich), schlägt Ablago den nächsten vor: **Datum auf … setzen**. |
| **Erinnerung** | Du oder jemand anderes hat über **Mappe ▾ → Erinnern** an diese Mappe erinnert, und der Tag ist da. | Klicke auf **Erledigt**. |
| **Vertretung** | Jemand hat dich als [Vertreter](profil.md#abwesenheit) für seine Abwesenheit eingetragen. Die Aufgabe steht an seiner Benutzer-Mappe und nennt den Zeitraum. | **Erledigt** heißt „zur Kenntnis genommen“. Ändert sich die Abwesenheit oder endet sie, erledigt sie sich von selbst. |
| **Post für dich** | Bei neuer [Post](post.md) steht unter **An** dein Name oder eine [Rolle](#aufgabe-fuer-eine-rolle), die du hast. | Ordne die Post zu, erledige sie oder gib sie weiter. Dann erledigt sie sich von selbst. |
| **Auskunft** | Eine Person hat ihre Auskunft nach Art. 15 DSGVO (eine Kopie aller Daten, die über sie gespeichert sind) über den Abruf-Link heruntergeladen – oder der Link wurde nach zu vielen falschen Abrufcodes gesperrt. Du bekommst das, wenn du die Auskunft erstellt hast oder die Mappe der Person ein [Favorit](ablage.md#favoriten) von dir ist. | **Erledigt** heißt „zur Kenntnis genommen“. Bis dahin kommt für denselben Link keine zweite Meldung. |

Bei „Passt nicht“ löscht oder ändert Ablago nichts von selbst; die betroffenen Felder sind in der Mappe markiert, und geprüft wird beim nächsten Speichern.

<span id="aufgaben-ohne-empfanger"></span>
??? info "Aufgaben ohne Empfänger"
    Hat eine Aufgabe keinen einzelnen Empfänger – etwa Post ohne **An** –, bekommt sie eine Person, die in der Werkbank dafür ausgewählt ist; im Verwaltungsmodus sieht sie jede Person, die verwaltet. Bist du das, stehen solche Aufgaben bei dir unter **Zu erledigen**, und du erledigst sie oder gibst sie weiter wie jede andere.

    Außerdem siehst du dann manchmal oben den Hinweis **„Für die Verwaltung liegt etwas an.“** Das betrifft Technisches wie die Sicherung. Darfst du Ablago verwalten, klick auf **Ablago verwalten**. Sonst sag der Person Bescheid, die Ablago verwaltet. Der Hinweis verschwindet, sobald alles erledigt ist.

## Eine Aufgabe vergeben

![Ablauf: Mappe öffnen, Mappe ▾ → Aufgabe vergeben, Person und Aufgabe eintragen; die Aufgabe kommt sofort unter „Zu erledigen“ an](grafiken/aufgabe-vergeben-ablauf.svg){ .grafik }

Rechts neben dem Titel einer Mappe, neben dem Stern, steht das Menü **Mappe ▾**; darin **Aufgabe vergeben**. Wähle, **für wen** sie ist, und schreibe, **was zu tun ist**. Die Mappe erscheint dann unter „Zu erledigen“ dieses Benutzers.

![Aufgabe vergeben](bilder/aufgabe-vergeben.png)

Die Aufgabe steht sofort beim Empfänger. Sie geht an eine Person oder, wenn es bei euch eigene Rollen mit Mitgliedern gibt, an eine [Rolle](#aufgabe-fuer-eine-rolle). Darf der Empfänger die Mappe nach den [Berechtigungen](mappen.md#was-du-sehen-und-andern-darfst) nicht lesen, fragt Ablago vorher: „Jonas darf diese Mappe nicht sehen. Die Aufgabe kommt bei Jonas an, die Mappe aber nicht. Der Admin wird informiert.“ Mit **Trotzdem zuweisen** geht sie raus, mit **Abbrechen** nicht. Rechte geben kannst du dabei nicht – das macht, wer Ablago verwaltet.

<span id="nicht-sichtbar"></span>
??? info "Aufgabe an einer Mappe, die du nicht sehen darfst"
    Steht bei dir unter „Zu erledigen“ eine **nicht sichtbare Mappe**, hast du eine Aufgabe an einer Mappe, die du nicht lesen darfst. Hat jemand sie dir von Hand gegeben, steht ihr Text da. Ist sie automatisch entstanden, siehst du nur „Aufgabe zu einer Mappe, die du nicht sehen darfst – frag Lena“ und die Fälligkeit – in der Täglichen Zusammenfassung genauso. Bei einer Frist fehlt auch das Datum, denn es stammt aus der Mappe. Öffnest du sie, kannst du die Aufgabe erledigen oder an jemanden weitergeben, der die Mappe sehen darf. Bekommst du ein Leserecht für die Dauer der Aufgabe, kannst du die Mappe lesen, bis die Aufgabe erledigt oder weitergegeben ist.

## Aufgabe für eine Rolle { #aufgabe-fuer-eine-rolle }

Im Büro ist oft egal, **wer** etwas macht, solange es jemand macht. Dann vergibst du die Aufgabe an eine [Rolle](benutzer-und-rollen.md) wie „Buchhaltung“: In der Auswahl stehen die Rollen unter den Personen. Alle mit dieser Rolle sehen die Aufgabe unter „Zu erledigen“, davor steht der Name der Rolle.

![Aufgabe für eine Rolle mit Übernehmen, Erledigt und Weitergeben](bilder/aufgabe-rolle.png)

- **Erledigt** erledigt sie **für alle**. War jemand schneller, sagt Ablago, wer es war und wann.
- **Übernehmen** heißt „ich kümmere mich“: Die Aufgabe ist dann deine und verschwindet bei den anderen. In der Mappe steht für alle, die sie lesen dürfen, wer sich kümmert. Schaffst du es doch nicht, gibst du sie an die Rolle zurück – mit **Weitergeben**.
- **Weitergeben** gibt sie allen anderen ab, an eine Person oder an eine andere Rolle.

Ist jemand aus der Rolle abwesend, sehen die anderen die Aufgabe weiter; niemand muss vertreten werden. Erst wenn **alle** abwesend sind, sehen sie auch deren Vertreter, mit dem Zusatz „vertretungsweise“. Bekommst du die Rolle neu, siehst du auch ihre offenen Aufgaben; hast du sie nicht mehr, verschwinden sie bei dir. Was du übernommen hast, bleibt deins.

[Erinnern](#erinnern) geht nur an Personen.

## Erinnern

![Ablauf: Mappe öffnen, Mappe ▾ → Erinnern, Tag und Text wählen; Ablago wartet und zeigt die Mappe am Tag unter „Zu erledigen“](grafiken/erinnern-ablauf.svg){ .grafik }

Über **Mappe ▾ → Erinnern** in einer Mappe lässt du dich – oder jemand anderen – an einem bestimmten Tag an die Mappe erinnern, z. B. „am 15.11.: Angebote vergleichen“. Bis dahin steht die Erinnerung oben in der Mappe unter **Geplant** und im [Kalender](#monat-und-jahr); wer sie angelegt hat und wer sie bekommt, kann sie dort ändern oder löschen. Am gewählten Tag landet die Mappe unter „Zu erledigen“. Im Büro heißt so etwas **Wiedervorlage**; eine fertige [Wiedervorlage](#geplant) in sechs Monaten bringt das Paket Benachrichtigungen mit.

![Erinnerung an einer Mappe](bilder/erinnerung.png)

<span id="geplant"></span>
??? info "Geplant, Wiedervorlage und andere Vorlagen"
    „Aufgabe vergeben“ und „Erinnern“ sind **Automatisierungsvorlagen**: kleine Abläufe, die du an einer Mappe anwendest. Die Verwaltung kann weitere einrichten oder über ein Paket bekommen – mit dem Paket **Benachrichtigungen** etwa **Wiedervorlage**: ein Klick, und in sechs Monaten steht die Mappe wieder bei dir unter „Zu erledigen“. Solche Vorlagen stehen im Menü **Mappe ▾** unter „Erinnern“; der kleine Dialog fragt genau das, was die Vorlage braucht. Schlägt sie ein Datum vor (etwa „in 14 Tagen“), ist das Datumsfeld schon ausgefüllt – du kannst es ändern.

    Alles, was an einer Mappe noch kommt, steht oben unter **Geplant** – mit Datum, für wen und welcher Vorlage. Ist etwas gelaufen, verschwindet es dort; die Historie der Mappe behält, was passiert ist. Ein Ablauf läuft immer mit **deinen** Rechten, wie sie am Tag selbst sind: Bist du dann deaktiviert oder darfst die Mappe nicht mehr lesen, steht er als **angehalten** da, und die Verwaltung entscheidet, wie es weitergeht.

## Monat und Jahr

**Monat** und **Jahr** zeigen, was auf dich zukommt – wie im Kalender am Handy:

- deine Aufgaben mit Datum (auch Überfälliges),
- deine Erinnerungen,
- die Daten der **Fristen** an allen Mappen, die du lesen darfst – z. B. „Kündigung bis“ oder „HU fällig“,
- die gesetzlichen Feiertage der [Region](https://help.ablago.app/admin/aktuell/region/).

Mit **Nur Favoriten** siehst du nur die Termine deiner [Favoriten](ablage.md#favoriten). Ein Klick auf einen Eintrag öffnet die Mappe; erledigt wird wie gewohnt in der Mappe oder in der Liste. Der Kalender zeigt nur an – Termine verschieben oder freie Termine ohne Mappe gibt es hier bewusst nicht. Ablago merkt sich deine Wahl; **Heute** springt zurück zum heutigen Tag.

<span id="monat"></span>
??? info "Monat im Einzelnen"
    Der Monat zeigt die Wochen von Montag bis Sonntag, heute ist hervorgehoben. Feiertage stehen klein beim Tag. Jeder Eintrag ist eine kurze Zeile mit Symbol und Mappentitel; fährst du mit der Maus darüber, siehst du den ganzen Text. Stehen an einem Tag mehr als drei Einträge, zeigt **+2 weitere** die ganze Tagesliste darunter; ein Klick auf die Zahl des Tags tut dasselbe. Mit den Pfeilen neben dem Monat oder den Pfeiltasten blätterst du.

    Überfällige Einträge stehen rot an ihrem Tag und zusätzlich oben als **„1 überfällig“** – so gehen sie nicht verloren, wenn ihr Tag in einem früheren Monat liegt. Ein Klick darauf zeigt sie als Liste.

    **Wiederkehrende Fristen** (z. B. jährlich kündbare Verträge) erscheinen auch mit ihren nächsten Terminen, etwas heller und gestrichelt: Sie sind berechnet und noch nicht in der Mappe eingetragen.

    ![Zu erledigen als Monat](bilder/anstehend-monat.png)

    Monat und Jahr nutzen die ganze Breite neben den Ansichten. Öffnest du einen Eintrag, steht die Mappe rechts und der Monat rückt kompakt in die Mitte: Tage mit Einträgen tragen einen Punkt, darunter stehen die Einträge des gewählten Tags.

    ![Monat mit geöffneter Mappe](bilder/anstehend-monat-mappe.png)

<span id="jahr"></span>
??? info "Jahr im Einzelnen"
    Das Jahr zeigt zwölf kleine Monate. Tage mit Einträgen sind fett und tragen einen Punkt (heller, wenn dort nur berechnete Termine wiederkehrender Fristen stehen, rot bei Überfälligem); die Anzahl erscheint, wenn du mit der Maus darüberfährst. Ein Klick auf einen Tag oder einen Monat öffnet die Monatsansicht.

    ![Zu erledigen als Jahr](bilder/anstehend-jahr.png)

<span id="am-handy"></span>
??? info "Am Handy"
    Am Handy gibt es **Liste** und **Monat**. Der Monat ist kompakt wie im Kalender des Handys: ein Punkt je Eintrag, darunter die Einträge des angetippten Tags. Wischen nach links oder rechts blättert den Monat. Die Jahresansicht gibt es nur am größeren Bildschirm.

    ![Monat am Handy](bilder/anstehend-handy.png)

    Ein Abo für deinen Kalender (z. B. am Handy) gibt es noch nicht.

<span id="anstehend"></span>

## Weitergeben

Passt eine Aufgabe besser zu jemand anderem, klicke im Hinweis auf **Weitergeben**, wähle die Person oder [Rolle](#aufgabe-fuer-eine-rolle) und bestätige mit **Weitergeben** (**Esc** bricht ab). Die Mappe steht dann dort unter „Zu erledigen“; in der [Historie](zusammenarbeit.md#historie) steht, wer sie wann an wen gegeben hat.

<span id="mehrere-weitergeben"></span>Vor dem Urlaub gibst du mehrere Aufgaben auf einmal weiter: In der Liste **Zu erledigen** führt **Mehrere Aufgaben weitergeben …** zu allen deinen offenen Aufgaben – mit Filter und Auswahl, z. B. drei an Lena, vier an Jonas und den Rest an deinen Vertreter.

## Wenn jemand abwesend ist

Hat jemand eine [Abwesenheit](profil.md#abwesenheit) eingetragen, steht das in der Auswahl beim Vergeben und Weitergeben und bei den @-Vorschlägen, z. B. „Lena – abwesend bis 15.11., vertreten durch Jonas“. Neue Aufgaben für Abwesende gehen automatisch an deren Vertreter; in der Historie der Mappe steht „weitergegeben wegen Abwesenheit von …“.

## Tägliche Zusammenfassung

Hast du offene Aufgaben, schickt dir Ablago die **Tägliche Zusammenfassung**: eine E-Mail mit der Liste und Links zu den Mappen – keine Mail bei jeder einzelnen Aufgabe. Üblich ist **an Werktagen um 7 Uhr**; Uhrzeit und Wochentage stellst du im [Profil unter Benachrichtigungen](profil.md#benachrichtigungen) ein, dort kannst du die Mail auch abbestellen. Die Mail enthält die Titel deiner Mappen und Links dorthin und geht über den Mailserver, der in der Werkbank eingerichtet ist – die Dokumente selbst sind nicht dabei. Aufgaben für eine [Rolle](#aufgabe-fuer-eine-rolle) stehen in einem eigenen Abschnitt, z. B. „Für Buchhaltung“; wer an dem Tag abwesend ist, bekommt sie nicht.
