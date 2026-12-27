# Einrichten in fünf Schritten

Du hast Ablago gerade installiert und den Einrichtungsassistenten durchlaufen? Dann fehlen nur noch wenige Dinge, damit deine Unterlagen sicher sind und alle loslegen können. Alles Weitere schlägst du nach, wenn du es brauchst. Im Betrieb kommt danach [Im Betrieb einführen](betrieb.md) dazu.

## 1. Sicherung einschalten

Das Wichtigste zuerst: die Sicherung. Lade unter **Werkbank → [Verschlüsselung](verschluesselung.md#notfallblatt)** das **Notfallblatt** herunter und leg es getrennt vom NAS ab, ausgedruckt oder in einem Passwortsafe – nur mit dem Schlüssel darauf lässt sich eine Sicherung öffnen. Danach schaltest du unter **Werkbank → Sicherung** den **Zeitplan** ein; Ablago sichert sich ab dann selbst und prüft jede Woche, ob sich die Sicherung einspielen lässt.

*Das Notfallblatt hast du am Ende des Assistenten schon heruntergeladen* – ohne geht „Einrichtung abschließen“ nicht. Darauf steht auch der **Notfallcode**, falls du dich einmal aussperrst. Nach einer Neueinrichtung ist auch der Zeitplan schon an (jede Nacht um 02:00), und Ablago hat gleich die erste Sicherung angelegt und probeweise wiederhergestellt (siehe [Erste Sicherung nach der Einrichtung](sicherung.md#erste-sicherung)). Der nächste Schritt ist eine **Kopie außer Haus** – die erste Sicherung liegt auf demselben Gerät wie Ablago.

![Sicherung in der Werkbank](bilder/werkbank-sicherung.png)

Mehr: [Sicherung](sicherung.md)

## 2. Pakete wählen

Pakete bringen fertige **Mappentypen** mit – für Verträge, Versicherungen, Fahrzeuge, die Vermietung oder den Betrieb. Unter **Werkbank → Pakete** siehst du den Katalog; installiere, was zu dir passt. Viele Pakete bringen auch **Erinnerungen** mit, etwa an eine Kündigungsfrist oder die nächste Hauptuntersuchung. Sie arbeiten als Automatisierungen; welche eingeschaltet sind, siehst du unter **Werkbank → Ablage aufbauen → Automatisierungen**.

*Schon erledigt, wenn du im Assistenten beim Schritt „Pakete“ etwas angekreuzt und mit „Jetzt einrichten“ eingerichtet hast. Die Frage „Wofür nutzt du Ablago?“ davor hat dort schon passende Pakete vorgewählt – für zu Hause, für die Arbeit oder für beides.*

![Pakete in der Werkbank](bilder/werkbank-pakete.png)

Mehr: [Pakete](pakete.md)

## 3. Wer darf was sehen? { #wer-darf-was }

Überlege kurz, wer in deinem Ablago an welche Unterlagen darf, am besten **bevor** du andere einlädst. Zunächst sehen alle alles. Das passt oft, aber selten für jede Mappe:

| | Für alle | Nur für einige |
| --- | --- | --- |
| **Zu Hause** | Verträge der Wohnung, Garantien, Anleitungen | Kontoauszüge, Gehalt, was dir sonst privat ist |
| **Im Betrieb** | Bestellungen, Lieferscheine, Anleitungen | Personalunterlagen, Kontoauszüge, Verträge der Geschäftsführung |

Was vertraulich ist, entscheidest du. Ablago gibt nichts vor. So stellst du es ein:

1. Öffne **Werkbank → Mappentypen** und dort den Mappentyp, zum Beispiel *Kontoauszug*.
2. Schalte im Abschnitt **Berechtigungen** in der Zeile **Standard** alle Rechte auf **✗**. Dann sieht diese Mappen erst einmal niemand.
3. Füge eine Regel hinzu, die sie wieder freigibt: zu Hause meist **Benutzer ist** mit deinem Namen, im Betrieb **Benutzer hat Rolle**, etwa *Büro*. Setze dort alle Rechte auf **✓**.
4. Speichere den Mappentyp. Sind die anderen eingeladen, zeigt **Was sieht dieser Benutzer?** unter **Werkbank → Benutzer**, ob es stimmt.

**Denk auch an neue Post.** Bevor ein Brief in einer Mappe liegt, gelten für ihn die Berechtigungen des Mappentyps *Post*, und die stehen zunächst für alle offen. Was du danach einer geschützten Mappe zuordnest, sehen dort nur noch die Berechtigten. Sollen andere auch vorher nichts sehen, schränke *Post* genauso ein. Wie das geht, steht unter [Neue Post nur für einige](berechtigungen.md#neue-post).

*Nutzt du Ablago allein, überspringst du diesen Schritt. Er läuft dir nicht weg: Berechtigungen kannst du jederzeit ändern.*

Mehr: [Berechtigungen](berechtigungen.md), im Betrieb [Festlegen, wer was sieht](betrieb.md#4-festlegen-wer-was-sieht)

## 4. Benutzer einladen

Unter **Werkbank → Benutzer** lädst du deine Familie oder dein Team ein; jeder bekommt eine Mail mit einem Link und legt sein Passwort selbst fest. Jeder ist zunächst **Mitglied**: Er arbeitet in der Ablage und sieht alles, was du in [Schritt 3](#wer-darf-was) nicht eingeschränkt hast.

Im Assistenten hast du nur **dein eigenes Konto** angelegt. Damit arbeitest du in der Ablage; verwalten tust du bewusst über **Ablago verwalten** im Benutzermenü. Lade jetzt die anderen ein. **Am besten bekommt eine zweite Person das Recht, Ablago zu verwalten** – falls du mal nicht da bist. Daran erinnert auch die Übersicht der Werkbank („Gut, wenn noch jemand verwalten kann …“); die Person bekommt einen Einladungslink, danach setzt du bei ihr unter *Benutzer* den Haken **Darf Ablago verwalten**.

![Benutzer in der Werkbank](bilder/werkbank-benutzer.png)

Mehr: [Benutzer und Rollen](benutzer.md)

## 5. Post hereinholen

Für den Anfang genügt **ein** Weg: Am Handy fotografierst du einen Brief direkt in Ablago (**+ Ablegen**), ein **Eingangsordner** nimmt Scans vom Scanner auf, ein **Postfach** holt Rechnungen aus deinen E-Mails. Alles landet als [Post](https://help.ablago.app/benutzer/aktuell/post/) und wird von dort einer Mappe zugeordnet.

![Post zuordnen](bilder/post-zuordnen.png)

Mehr: [Eingangsordner](eingangsordner.md), [Postfächer](postfaecher.md)

## Fertig – und was du liegen lassen kannst

Das war's. Alle anderen Bereiche der Werkbank haben gute Standardwerte, und die **Übersicht** meldet sich, wenn etwas zu tun ist – etwa wenn die Sicherung zu alt ist oder der Platz knapp wird. Du musst nichts weiter einstellen. Wenn du mehr willst, findest du alles in der Tabelle [Was willst du tun?](index.md) im Überblick.

**Was Ablago dabei nach draußen schickt:** nur, was du auslöst oder einschaltest – etwa die Einladungen per Mail. Die ganze Liste steht unter [Was deine Ablage verlässt](datenschutz.md#was-deine-ablage-verlasst).

Mehr: [Werkbank und Übersicht](uebersicht.md)
