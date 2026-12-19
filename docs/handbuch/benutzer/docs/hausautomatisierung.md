# Ablago in die Hausautomatisierung einbinden

Eine Lampe im Flur, die leuchtet, wenn neue Post da ist. Eine Mitteilung aufs Handy, wenn eine Frist ansteht. Die Zahl der offenen Aufgaben auf dem Wand-Tablet. Dafür bindest du Ablago in deine **Hausautomatisierung** ein – ohne dass jemand Ablago öffnen muss.

Die Hausautomatisierung bekommt dabei **nur Zahlen**: wie viel neue Post, wie viel unter *Zu erledigen*, wie viel **fällig in 7 Tagen** und wie viel überfällig ist. Titel, Absender, Namen oder Dokumente sieht sie nie.

## Was es gibt

| System | Stand |
| --- | --- |
| **Homey Pro** | App **Ablago** – Werte am Gerät und Flow-Karten wie „Neue Post angekommen“ und „Neue Aufgabe zu erledigen“. Anleitung im [README der Homey-App](https://github.com/motom001/dms-clients/blob/main/homey/README.md). |
| **Home Assistant** | Integration **Ablago** – Zahlen als Sensoren. Anleitung im [README der Integration](https://github.com/motom001/dms-clients-homeassistant/blob/main/README.md). |
| Andere (Node-RED, ioBroker, eigene Skripte) | über die [Zähler-Schnittstelle](https://help.ablago.app/admin/aktuell/api/#zaehler) mit demselben Schlüssel |

??? info "Mehr dazu"
    Die Apps und Anbindungen liegen im Repository [motom001/dms-clients](https://github.com/motom001/dms-clients). Du brauchst keine davon – Ablago ist vollständig im Browser bedienbar.

    !!! note "Nur im Heimnetz"
        Die Hausautomatisierung fragt dein Ablago direkt im Heimnetz ab. Deshalb geht es mit **Homey Pro**, nicht mit Homey Cloud: Ein Dienst im Internet erreicht Ablago in deinem Heimnetz nicht.

## Schlüssel „nur Zähler“ anlegen

Die Hausautomatisierung meldet sich mit einem **API-Schlüssel** an. Nimm dafür die Stufe **nur Zähler**:

1. Melde dich als die Person an, deren Zahlen angezeigt werden sollen – die Zahlen gelten immer für den Benutzer des Schlüssels und in seinen Rechten.
2. Öffne **Mein Konto → [Meine Geräte](profil.md#meine-geraete)** (oben rechts auf deinen Namen klicken), dann **Neues Gerät verbinden** und **Zuhause: Homey** oder **Zuhause: Home Assistant**. Ablago legt mit **Schlüssel erzeugen** gleich einen Schlüssel **nur Zähler** an. Für andere Systeme erzeugst du ihn unter **Mein Konto → Schnittstellen → API-Schlüssel** selbst, z. B. „ioBroker“.
3. Wählst du ihn selbst, nimm unter **Rechte** die Stufe **nur Zähler**.
4. Kopiere den Schlüssel gleich (er beginnt mit `dms_`) – er ist nur jetzt ganz zu sehen – und trag ihn zusammen mit der Adresse deines Ablago (z. B. `https://dms.home.arpa`) in der Hausautomatisierung ein.

??? info "Mehr dazu"
    Warum *nur Zähler*: Dieser Schlüssel ruft **nur die Zahlen** ab; alles andere lehnt das Ablago ab, auch das [Laufwerk](laufwerk.md). Geht er verloren – etwa mit einer Sicherung der Hausautomatisierung –, erfährt jemand höchstens, wie viel Post und Aufgaben du hast.

    ??? tip "Für mehrere Personen"
        Soll die Familie die Zahlen von Lena und Jonas getrennt sehen, legt jede Person ihren eigenen Schlüssel *nur Zähler* an. Wie die einzelne App das abbildet, steht in ihrem README.

    Brauchst du den Schlüssel nicht mehr, löschst du ihn unter **Mein Konto → Schnittstellen → API-Schlüssel**; die Hausautomatisierung meldet dann „Schlüssel ungültig“.

## Wie schnell die Hausautomatisierung Neues bemerkt

Die Apps fragen Ablago in einem festen Abstand ab (welcher, steht im README der App). Hat sich nichts geändert, antwortet Ablago nur mit „nichts Neues“ – das kostet praktisch nichts. Neue Post bemerkt die Hausautomatisierung also spätestens nach einem Abfrage-Abstand.

## Abfragen und Melden { #abfragen-und-melden }

Ablago trennt die beiden Richtungen:

- **Abfragen über die Schnittstelle:** Die Hausautomatisierung holt die Zahlen selbst – mit dem Schlüssel *nur Zähler* (siehe oben). So arbeiten die Homey-App, Node-RED, ioBroker und eigene Skripte.
- **Melden über Automatisierungen:** Soll Ablago von sich aus etwas nach außen melden – etwa eine Push-Meldung, sobald neue Post da ist –, richtet man das unter **Werkbank → Automatisierungen** ein, mit der Dann-Karte **„URL aufrufen“** an ein freigegebenes Ziel (zum Beispiel ein Webhook von Home Assistant im Heimnetz). Wie das geht, steht im Administratorhandbuch unter [Nach außen melden](https://help.ablago.app/admin/aktuell/automatisierungen/#nach-aussen).

Technische Einzelheiten zur Schnittstelle stehen im [Administratorhandbuch](https://help.ablago.app/admin/aktuell/api/#zaehler).

## Ablago · System: Updates, Sicherung und Warnungen { #ablago-system }

Wer Ablago verwaltet, kann in Home Assistant zusätzlich das Gerät **Ablago · System** einrichten. Es zeigt:

- unter **Einstellungen → Updates**, wenn es eine neue Version von Ablago oder einem Paket gibt – nur als Hinweis mit Link zu den Neuerungen, installiert wird in Ablago;
- ob die **Sicherung** in Ordnung ist und wann sie zuletzt geklappt hat;
- wie viele **Warnungen** die Übersicht der Werkbank gerade zeigt, rot und gelb getrennt.

??? info "Mehr dazu"
    Damit kann Home Assistant dich zum Beispiel aufs Handy benachrichtigen, wenn die Sicherung fehlgeschlagen ist.

    Dafür brauchst du einen eigenen Schlüssel der Stufe **Betriebszustand**. Du legst ihn wie oben unter **Mein Konto → Schnittstellen → API-Schlüssel** an. Die Stufe gibt es nur, wenn du in der Werkbank etwas verwaltest, und Ablago fragt dabei noch einmal nach deinem Passwort. Der Schlüssel sieht nur die Bereiche, die du gerade verwaltest: Wer nur die Pakete verwaltet, sieht keine Sicherung. Verwaltest du gar nichts mehr, löscht Ablago den Schlüssel. Geht er verloren, erfährt jemand, welche Versionen installiert sind und ob es Warnungen gibt – keine Inhalte, keine Namen, keine Fehlertexte.

    Ob es eine neue Version gibt, fragt Home Assistant selbst bei GitHub und im Paketkatalog nach, höchstens einmal am Tag. Ablago selbst baut dafür keine Verbindung ins Internet auf. Einzelheiten stehen im [Administratorhandbuch](https://help.ablago.app/admin/aktuell/api/#betriebszustand).
