# Anmeldeschutz

Nach zu vielen falschen Passwörtern sperrt Ablago die Anmeldung. Unter **Werkbank → Einstellungen → Anmeldeschutz** stellst du ein, wann und wie lange. Den Schlüssel für Passwörter und Sicherungen findest du unter **Benutzer und Sicherheit → [Verschlüsselung](verschluesselung.md)**.

--8<-- "ausgeblendet-organisation.md"

<span id="schutzart"></span>Wie streng Ablago beim Anmelden fragt – mit E-Mail-Adresse und Passwort, nur mit Passwort oder ohne –, stellst du unter **Werkbank → Einstellungen → Benutzer** ein (siehe [Wie du dich anmeldest](benutzerprofile.md#schutzart)).

## Zwei Sperren

| Sperre | Standard | Wofür |
| --- | --- | --- |
| **Je E-Mail-Adresse und IP** | 5 Fehlversuche → 1 Minute | jemand vertippt sich oder probiert ein Passwort für ein Konto durch |
| **Je IP-Adresse**, über alle E-Mail-Adressen | 30 Fehlversuche → 60 Minuten | jemand probiert von einer Adresse aus viele Konten durch |
| **Je Konto**, über alle IP-Adressen (fest) | 30 Fehlversuche in 60 Minuten → bis zum Ende der Stunde | jemand probiert von vielen Adressen aus Passwörter für ein Konto durch |

Bei **IPv6** zählt Ablago je /64-Netz, nicht je einzelne Adresse: Ein Anschluss bekommt meist ein ganzes /64 und könnte sonst für jeden Versuch eine neue Adresse nehmen. In der Liste der gesperrten Anmeldungen steht dann das Netz, z. B. `2001:db8:1:2::/64`.

Die **Sperre je Konto** ist eine Bremse: Ist sie erreicht, nimmt Ablago für dieses Konto bis zum Ende der Stunde kein Passwort mehr an, von keiner Adresse (außer aus den [Ausnahmen](#ausnahmen)). Andere Konten, API-Schlüssel und das [Laufwerk](webdav.md) mit API-Schlüssel sind nicht betroffen. Sie gilt für jede E-Mail-Adresse, auch für eine, die es nicht gibt – so verrät die Antwort nichts. Weil damit auch ein Fremder ein Konto für eine Stunde bremsen kann, lohnt es sich, das eigene Heimnetz als Ausnahme einzutragen.

**Lockern nur mit frischer Anmeldung:** Wer mehr Fehlversuche erlaubt, eine Sperre verkürzt, eine Ausnahme hinzufügt oder eine Meldung abschaltet, bestätigt das mit Passwort oder Passkey ([frische Anmeldung](verwalten.md#frische-anmeldung)). Verschärfen und das Aufheben einzelner Sperren gehen ohne – so lässt sich ein ausgesperrtes Familienmitglied schnell wieder hereinlassen.

Die Sperrdauer je IP darf auch **0** sein: Dann bleibt die Adresse gesperrt, bis jemand, der den Anmeldeschutz verwaltet, sie freigibt. Die Fehlversuche je IP zählen innerhalb der Sperrdauer (bei „dauerhaft“ innerhalb einer Stunde).

Fehlversuche und Sperren stehen in der Datenbank: Sie überstehen einen Neustart und gelten für alle Prozesse von Ablago an derselben Datenbank. Eine Wiederherstellung aus der Sicherung bringt keine Sperren mit. Jede Sperre und jedes Entsperren steht im [Protokoll](fehlersuche.md#protokoll).

## Mail an die Verwaltenden { #mail-an-die-administratoren }

Ist Ablago aus dem Internet erreichbar, probieren Fremde ständig Passwörter durch. Das ist normal, und die Sperren passieren automatisch. Darum schickt Ablago im Standard **keine Mail**, wenn es sperrt. Was gesperrt ist, siehst du jederzeit unter **Werkbank → Anmeldeschutz → [Gesperrte Anmeldungen](#gesperrte-adressen)** und im Protokoll.

Wer trotzdem Bescheid wissen will, schaltet unter **Werkbank → Ablage aufbauen → [Automatisierungen](automatisierungen.md#benachrichtigungen)** eine oder beide Automatisierungen ein (das Paket **Benachrichtigungen** bringt sie ausgeschaltet mit; nach dem Update stehen sie so da, wie die früheren Haken hier gesetzt waren):

| Automatisierung | Was kommt |
| --- | --- |
| **Sammelmeldung Anmeldeschutz** (Zeitplan täglich 0:00 → *Anmeldeschutz melden: Sammelmeldung*) | Höchstens eine Mail am Tag, kurz nach Mitternacht, über die Sperren des Vortags: wie viele IP-Adressen und Benutzerkonten gesperrt wurden, dazu die fünf Adressen mit den meisten Fehlversuchen. War Ablago aus, kommt die Meldung beim nächsten Start und fasst die verpassten Tage zusammen. An Tagen ohne Sperre kommt nichts. |
| **Kontosperre sofort melden** (*Benutzerkonto gesperrt* → *Anmeldeschutz melden: Kontosperre*) | Eine Mail, sobald für ein bestehendes Konto zu viele falsche Passwörter oder Codes kamen. Das ist seltener und wichtiger als eine gesperrte IP: Vielleicht hat jemand das Passwort dieses Kontos im Visier. Je Konto höchstens eine Mail am Tag; Fehlversuche mit unbekannten Adressen lösen keine Mail aus. |

Die Mails gehen an alle aktiven Personen mit Verwaltungsrecht für *Anmeldeschutz* (oder „Gesamte Verwaltung“) und E-Mail-Adresse und brauchen einen eingerichteten [Mailversand](installation.md#e-mail-und-adresse).

## Gesperrte Anmeldungen { #gesperrte-adressen }

Ganz unten auf der Seite zeigt der Abschnitt **Gesperrte Anmeldungen** alle Sperren, die gerade gelten – von allen drei [Sperren](#zwei-sperren), bei vielen in einer Liste mit fester Höhe, in der du scrollst. Je Eintrag steht:

| Angabe | Bedeutung |
| --- | --- |
| **Art** | *Konto* (je Konto über alle Adressen), *E-Mail-Adresse und IP* oder *IP-Adresse* |
| **Wer** | die E-Mail-Adresse, die Adresse bzw. das /64-Netz oder beides; gehört die E-Mail-Adresse zu einer Person, führt ihr Name zu ihr unter **Werkbank → Benutzer** |
| **Grund** | die Zahl der Fehlversuche |
| **Seit, bis** | Beginn und Ende der Sperre, bei einer dauerhaften IP-Sperre „bis entsperrt“ |

**Entsperren** hebt die Sperre sofort auf. Bei einem Konto fallen dabei auch seine Sperren je E-Mail-Adresse und IP weg. Erst wenn keine der drei Sperren gilt, steht dort „Gerade ist keine Anmeldung gesperrt.“ Oben auf der Seite steht deine eigene Adresse, wie Ablago sie sieht.

Die Liste liest Ablago aus der Datenbank: Sie ist dieselbe, egal welcher Prozess die Seite ausliefert. Sie lädt sich alle 30 Sekunden neu.

Eine Sperre des Kontos siehst du auch an der Person unter **Werkbank → Benutzer → Person → Anmeldung und Sicherheit** im Block **Gesperrte Anmeldung**, ebenfalls mit **Entsperren**. Den Block sehen nur Personen mit Verwaltungsrecht für *Anmeldeschutz* (oder „Gesamte Verwaltung“) – die Liste nennt E-Mail-Adressen und Adressen.

Anzeigen und Entsperren gehen mit dem Verwaltungsrecht für *Anmeldeschutz* im [Verwaltungsmodus](verwalten.md#der-verwaltungsmodus). Jedes Entsperren steht im [Protokoll](fehlersuche.md#protokoll) mit der Person, die entsperrt hat, und im Nachweis *Zugang* (`zugang.entsperrt`: Art, Konto, gekürzte Adresse und wer entsperrt hat; eine E-Mail-Adresse ohne Konto steht dort nicht).

!!! warning "Hinter einem Reverse-Proxy"
    Damit die Sperre je IP die richtige Adresse trifft, muss Ablago die Angaben des Proxys glauben. Sitzt der Proxy auf demselben Rechner oder in einem privaten Netz, erkennt Ablago das von selbst (`ABLAGO_TRUST_PROXY` nicht gesetzt oder `auto`). Prüfe oben auf der Seite: Steht dort bei deiner Adresse die Adresse des Proxys statt die deines Geräts, sieht Ablago für alle Anmeldungen dieselbe Adresse und sperrt im Ernstfall alle aus. Siehe [Hinter einem Reverse-Proxy](#reverse-proxy).

## Ausnahmen

Unter **Nie sperren** stehen Adressen oder Netze, die nie gesperrt werden, z. B. dein Heimnetz `192.168.0.0/16` oder das Firmennetz, auch IPv6 wie `2001:db8:1::/48`. Mehrere durch Komma getrennt, höchstens 50. Läuft Ablago hinter einem Reverse-Proxy, gelten die Ausnahmen für die Geräte dahinter erst, wenn du den [Proxy bestätigt](#reverse-proxy) hast.

## Ausgesperrt?

Bist du selbst gesperrt und niemand sonst, der verwaltet, kann dich freigeben, hilft der [Befehl `dms`](konsole.md) im Container:

- `dms gesperrt` zeigt die gesperrten IP-Adressen,
- `dms entsperren <ip>` gibt eine Adresse sofort frei.

Ohne Zugriff auf den Container warte die Sperrdauer ab oder melde dich von einem anderen Gerät oder Netz an. Kommt niemand mit Verwaltungsrecht mehr hinein, hilft der [Notfallcode vom Notfallblatt](was-ist-passiert.md#notfallcode) oder die [RESCUE-Datei](notfall.md).

Kommst du wegen der [Zwei-Faktor-Anmeldung](#zwei-faktor-anmeldung) nicht weiter – Handy und Wiederherstellungscodes weg –, entfernt `dms zweifaktor-zuruecksetzen <email>` sie bei deinem Benutzer; danach reicht wieder das Passwort. Ist sie vorgeschrieben und du hast sie noch nicht eingerichtet, kannst du die Pflicht unter **Werkbank → Anmeldeschutz** trotzdem jederzeit ausschalten – auch auf der Einrichtungsseite nach der Anmeldung.

## Notfallzugang { #notfallzugang }

Wer sich ausgesperrt hat, kommt mit dem **Notfallcode** vom [Notfallblatt](verschluesselung.md#notfallblatt) über die Adresse von Ablago mit `/notfall` am Ende wieder hinein und legt für eine Person mit Verwaltungsrecht ein neues Passwort fest – Schritt für Schritt unter [Mit dem Notfallcode wieder hinein](was-ist-passiert.md#notfallcode). Hier steht, auf welchem Notfallblatt der gültige Code steht; **Zum Notfallblatt** führt zur [Verschlüsselung](verschluesselung.md#notfallblatt), wo du ein neues herunterlädst. Jedes neue Notfallblatt bringt einen neuen Code; der vorige gilt dann nicht mehr.

- Die Seite `/notfall` geht überall, wo du Ablago erreichst.
- Jede Fehleingabe sperrt die Eingabe 30 Sekunden – je Adressbereich (IPv4 einzeln, IPv6 je /64). Fehlversuche zählen außerdem in den Anmeldeschutz oben; viele Fehlversuche melden die Verwaltenden gebündelt per E-Mail, höchstens einmal je Stunde.

## Hinter einem Reverse-Proxy { #reverse-proxy }

Läuft Ablago hinter einem Reverse-Proxy, kommt jede Anfrage von ihm. Welches Gerät dahintersteckt, meldet er in `X-Forwarded-For`. Glauben sollte Ablago das nur einem Proxy, den du kennst. Kommt deine Anfrage über eine Adresse, die Ablago noch nicht kennt, fragt es unter **Werkbank → Anmeldeschutz**, ob das dein Reverse-Proxy ist:

- **Das ist mein Proxy** bestätigt ihn. Ab dann kennt Ablago die Geräte dahinter, und **Nie sperren** gilt auch für sie. Dafür braucht es eine [frische Anmeldung](verwalten.md#frische-anmeldung). **Entfernen** nimmt die Bestätigung zurück.
- Kennst du die Adresse nicht, bestätige sie nicht. Alles geht weiter; nur die Ausnahmen gelten für diese Anfragen nicht.
- Mit `ABLAGO_TRUST_PROXY` in der Compose-Datei legst du den Proxy fest vor. Dann fragt Ablago nicht. Siehe [Was der Proxy Ablago mitteilt](installation.md#was-der-proxy-dem-dms-mitteilt).

Öffne Ablago zum Bestätigen über den Proxy, also über die Adresse, die auch die anderen benutzen. Nur dann sieht Ablago ihn.

### Das Gateway des Docker-Netzes { #gateway }

In manchen Docker-Aufbauten sieht Ablago nicht die Adresse des Geräts, sondern die des Docker-Gateways, z. B. `172.17.0.1`. Das kommt vor mit dem Reverse-Proxy des NAS, mit dem Userland-Proxy von Docker (oft bei IPv6), mit Docker Desktop und mit Rootless Docker. Die [Übersicht](uebersicht.md#meldungen) fragt dann „Ist das dein Reverse-Proxy?“, solange in den letzten 24 Stunden solche Anfragen ankamen. Bis zur Klärung zählt Ablago die Fehlversuche aller Geräte dahinter zusammen: Die [Sperre je IP](#zwei-sperren) kann dann alle treffen. Anmelden geht trotzdem.

- **Dein Reverse-Proxy läuft auf demselben Rechner** (z. B. der des NAS): Bestätige ihn mit **Das ist mein Proxy**. Achte darauf, dass Port 8080 dann nur vom Proxy benutzt wird, sonst könnte jemand am Proxy vorbei eine andere Adresse melden.
- **Du hast keinen Reverse-Proxy:** Bestätige nichts. Schalte stattdessen den Userland-Proxy ab (`"userland-proxy": false` in der `daemon.json`; für IPv6 dazu `"ipv6": true` und `"ip6tables": true`), oder gib dem Container eine eigene Adresse (Docker-Netz vom Typ `macvlan`). Dann sieht Ablago die Geräte direkt.

Steht in `ABLAGO_TRUST_PROXY` ein ganzes Netz, das auch das Gateway umfasst (z. B. `172.16.0.0/12`), weist die Werkbank darauf hin. Trage besser nur die Adresse deines Proxys ein.

## Zugriff auf bestimmte Netze begrenzen { #zugriff-begrenzen }

Ablago unterscheidet nicht, ob eine Anfrage aus deinem Netz oder aus dem Internet kommt. Hinter Proxys und Docker-Netzen lässt sich das nicht zuverlässig erkennen. Wer den Zugriff begrenzen will, macht das vor Ablago:

- **Nur im eigenen Netz:** Richte im Router keine Portfreigabe ein. Dann ist Ablago aus dem Internet nicht erreichbar.
- **Auch von unterwegs, aber nur für euch:** Nimm ein VPN, z. B. WireGuard im Router oder Tailscale. Die Geräte sind dann wie im eigenen Netz.
- **Aus dem Internet, aber nur für bestimmte Adressen:** Begrenze die Adressen in der Firewall oder im Reverse-Proxy (bei nginx mit `allow` und `deny`, im Nginx Proxy Manager als *Access List*).

So lässt sich auch eine einzelne Seite begrenzen. Soll der Notfallzugang nicht aus dem Internet erreichbar sein, sperrst du am Proxy die Pfade `/notfall` und `/api/notfall`.

## Abmelden nach Ruhezeit { #ruhezeit }

Wer Ablago 30 Tage lang nicht benutzt, muss sich neu anmelden. Unter *Abmelden nach Ruhezeit* stellst du diese Zahl ein, von 1 bis 365 Tagen.

- **Ein Wert für alle:** Er gilt für jedes Konto und jedes Gerät gleich, egal von wo.
- **Gezählt wird ab der letzten Nutzung.** Wer Ablago regelmäßig benutzt, bleibt angemeldet, höchstens aber ein Jahr. Ein offener Tab allein zählt nicht.
- **Sofort wirksam:** Kürzt du die Zeit, endet die Anmeldung auf Geräten, die schon länger unbenutzt sind. Zum Verlängern fragt Ablago noch einmal nach deinem Passwort.
- **Nicht betroffen:** Zugänge mit eigenem Schlüssel, etwa Apps, das Laufwerk und Automatisierungen.

Nutzen mehrere Personen denselben Rechner, meldet sich jede am Ende selbst ab. Ein verlorenes Gerät meldest du sofort ab, statt die Ruhezeit abzuwarten ([Wo du angemeldet bist](https://help.ablago.app/benutzer/aktuell/profil/)).

## Zwei-Faktor-Anmeldung

Jeder Benutzer kann unter **Mein Konto → Sicherheit → Zwei-Faktor-Anmeldung** (oben rechts auf deinen Namen klicken) eine Zwei-Faktor-Anmeldung mit einer Authenticator-App einrichten (TOTP, 6 Stellen, 30 Sekunden) und bekommt dazu zehn Wiederherstellungscodes. Wie das für Benutzer aussieht, beschreibt das [Benutzerhandbuch](https://help.ablago.app/benutzer/aktuell/profil/#zwei-faktor-anmeldung).

Unter **Werkbank → Anmeldeschutz** im Block **Zwei-Faktor-Anmeldung** **schreibst du sie je Systemrolle vor**: mit den Haken **Für alle vorschreiben, die verwalten dürfen** und **Für Mitglieder vorschreiben**. Die Pflicht greift **bei der nächsten Anmeldung**: Wer sie dann noch nicht hat, sieht nach der Anmeldung nur die Einrichtung und kommt erst danach weiter. Abschalten kann er sie selbst nicht mehr. Wer gerade angemeldet ist, arbeitet weiter und sieht oben einen Hinweis mit dem Weg zur Einrichtung.

Schreibst du sie für alle vor, die verwalten dürfen, und hast sie selbst noch nicht, fragt Ablago vorher nach: **Jetzt einrichten** führt dich zu **Mein Konto → Sicherheit → Zwei-Faktor-Anmeldung**, **Trotzdem vorschreiben** schaltet die Pflicht ein – du richtest sie dann bei deiner nächsten Anmeldung ein. Die Einstellung selbst bleibt für alle, die verwalten dürfen, immer erreichbar: Ausschalten geht auch, solange du die Einrichtung noch vor dir hast; die Einrichtungsseite nach der Anmeldung bietet dafür **Pflicht für Verwaltende ausschalten** an.

**Ein Passkey erfüllt die Pflicht ebenfalls** – aber nur ein Passkey für die gepflegte HTTPS-Adresse (siehe [Vorschreiben](#vorschreiben)); ohne sie zählt nur die Code-App. Wer vorgeschrieben ist, kann statt der Code-App einen [Passkey](#passkeys) hinzufügen – er gehört dann beim Anmelden mit Passwort als zweiter Schritt dazu, und den letzten kann die Person nicht selbst entfernen. Mit Passkey darf sie die Code-App abschalten. Die Passkey-Pflicht weiter unten bleibt davon getrennt: Sie verlangt einen Passkey, die Code-App genügt dort nicht.

Einrichten und Ersetzen der App verlangen eine [frische Anmeldung](verwalten.md#frische-anmeldung); die Person bekommt danach eine Mail. Falsche Codes zählen wie falsche Passwörter für den [Anmeldeschutz](#zwei-sperren). Ein Link zum Zurücksetzen des Passworts ersetzt nur das Passwort; den Code fragt Ablago trotzdem ab.

**Handy verloren?** Unter **Werkbank → Benutzer** steht beim Benutzer, ob die Zwei-Faktor-Anmeldung eingerichtet ist; **Zurücksetzen** entfernt sie. Danach reicht wieder das Passwort – ist sie vorgeschrieben, richtet der Benutzer sie bei der nächsten Anmeldung neu ein. Jedes Einrichten, Zurücksetzen und jede Anmeldung mit Wiederherstellungscode steht im [Protokoll](fehlersuche.md#protokoll).

Das Geheimnis liegt mit dem [Schlüssel von Ablago](verschluesselung.md) verschlüsselt in der Datenbank und ist damit Teil der Sicherung; ein Schlüsselwechsel schlüsselt es mit um. Wiederherstellungscodes speichert Ablago nur als Prüfwert.

!!! warning "Uhrzeit"
    Die Codes hängen an der Uhrzeit. Weicht die Uhr des Servers mehr als etwa 30 Sekunden ab, passen sie nicht. Lass den Server die Zeit per NTP stellen.

!!! tip "Selbst ausgesperrt?"
    Hast du Handy und Codes verloren, entfernt `dms zweifaktor-zuruecksetzen <email>` im Container deine Zwei-Faktor-Anmeldung (siehe [Befehl `dms`](konsole.md)). Kommst du nicht an den Container, hilft der [Notfallzugang](notfall.md).

## Passkeys

Mit einem **Passkey** (WebAuthn) meldet sich jemand ohne Passwort an: Handy, Rechner oder Sicherheitsschlüssel fragen nach Fingerabdruck, Gesicht oder PIN. **Windows Hello** auf einem Windows-PC ist so ein Passkey; die Oberfläche nennt Passkeys deshalb „Windows Hello, Face ID oder Fingerabdruck“. Jeder Passkey gilt nur für die Adresse von Ablago, unter der er angelegt wurde – eine nachgemachte Anmeldeseite kann ihn nicht benutzen (Schutz gegen Phishing). Jede Person legt ihre Passkeys selbst unter **Mein Konto → Sicherheit → Passkeys** an, benennt und entfernt sie; mehrere je Person sind möglich. Wie das aussieht, beschreibt das [Benutzerhandbuch](https://help.ablago.app/benutzer/aktuell/profil/#passkeys).

Ein Passkey taugt für drei Wege:

- **Eigener Weg:** **Mit Passkey anmelden** auf der Anmeldeseite, ohne E-Mail-Adresse und Passwort. Ein Passkey verlangt immer die Bestätigung am Gerät (PIN oder Biometrie) und zählt deshalb als Anmeldung mit allen Faktoren.
- **Zweiter Faktor:** Wer die Zwei-Faktor-Anmeldung eingerichtet hat, kann nach dem Passwort statt des Codes den Passkey nehmen. Code und Wiederherstellungscodes gelten weiter.
- **Erneute Anmeldung:** im [Verwaltungsmodus](verwalten.md) und vor heiklen Handlungen statt Passwort und Code – auch für Personen, die sich sonst nur über einen [Anbieter](#anmeldung-uber-einen-anbieter-openid-connect) anmelden. Ebenso bei **Passwörter für Dokumente** in Mein Konto (mit eigener Herausforderung, die nicht für den Verwaltungsmodus taugt).
- **Zwei-Faktor-Pflicht:** Ein Passkey erfüllt sie ebenfalls (siehe [oben](#zwei-faktor-anmeldung)).

### Nur über HTTPS

Passkeys gehen nur, wenn Ablago über **HTTPS** mit einem Namen erreichbar ist (z. B. `https://ablago.example.org`, nicht über eine IP-Adresse); zum Ausprobieren auch auf `http://localhost`. Ablago nimmt dafür die [Adresse von Ablago](installation.md#e-mail-und-adresse) aus **Werkbank → E-Mail und Adresse**; ist dort keine gepflegt, die Adresse, unter der die Seite gerade aufgerufen wurde. Ohne HTTPS steht statt des Knopfs der Hinweis „Passkeys gehen, sobald Ablago über HTTPS erreichbar ist“, und der Einrichtungsassistent bietet am Ende keinen Passkey an. Wie du Ablago hinter einem Proxy mit Zertifikat betreibst, steht unter [HTTPS und Zertifikate](installation.md#https-und-zertifikate).

**Adresse geändert?** Bekommt Ablago einen anderen Namen, passen vorhandene Passkeys nicht mehr – das ist so gewollt, denn genau das schützt vor gefälschten Seiten. Beim Ändern der Adresse weist die Werkbank darauf hin. Alle melden sich dann mit Passwort an; in **Mein Konto → Sicherheit → Passkeys** steht an jedem alten Passkey, für welche Adresse er galt, und man fügt einen neuen hinzu.

### Vorschreiben

Im Block **Passkeys** schreibst du sie je Systemrolle vor, wie die Zwei-Faktor-Anmeldung: **Für alle vorschreiben, die verwalten dürfen** und **Für alle anderen vorschreiben**. Die Pflicht greift **bei der nächsten Anmeldung**: Wer dann noch keinen Passkey hat, fügt erst einen hinzu und kommt danach weiter; wer gerade angemeldet ist, arbeitet weiter und sieht oben einen Hinweis. Mit Pflicht gehört der Passkey beim Anmelden mit Passwort als **zweiter Schritt** dazu (mit Code-App geht auch der Code), und den letzten Passkey kann niemand selbst entfernen. Die Code-App allein erfüllt diese Pflicht nicht. **Nur mit gepflegter HTTPS-Adresse:** Einschalten geht erst, wenn unter **Werkbank → E-Mail und Adresse** eine Adresse mit `https://` eingetragen ist. Ablago entscheidet über die Pflicht immer nach dieser Adresse, nie nach der, über die jemand die Seite gerade aufruft – sonst käme man über die IP-Adresse oder einen zweiten Namen (etwa den Proxy des NAS) ohne Passkey hinein. Über solche Adressen verlangt Ablago nach dem Passwort trotzdem den Passkey für die gepflegte Adresse (das klappt dort nicht) oder meldet „Bitte melde dich über https://… an“. Entfernst du die Adresse, während die Pflicht an ist, gilt sie **weiter**: Betroffene kommen nur noch in Mein Konto; die Werkbank warnt. Ausschalten geht für Verwaltende immer, auch auf der Seite nach der Anmeldung. Kommt niemand mehr hinein: `dms api PUT /api/werkbank/passkeys '{"admin":false,"mitglied":false}'` im Container (siehe [Befehl `dms`](konsole.md)).

!!! warning "Ohne Code-App kein Rückfall"
    Ohne Pflicht bleibt das Passwort allein ein Rückfall, wenn das Gerät fehlt. Mit Pflicht und ohne Code-App braucht jemand, der seinen einzigen Passkey verliert, deine Hilfe. Empfiehl darum einen zweiten Passkey (z. B. Sicherheitsschlüssel) oder zusätzlich die Zwei-Faktor-Anmeldung mit Wiederherstellungscodes.

### Gerät verloren, Protokoll, Sicherung

- **Zurücksetzen:** Unter **Werkbank → Benutzer** steht bei der Person, wie viele Passkeys sie hat; **Zurücksetzen** im Block **Passkeys** entfernt alle – wie das Zurücksetzen der Zwei-Faktor-Anmeldung eine [heikle Handlung](verwalten.md#frische-anmeldung). Im Container geht das mit `dms passkeys-zuruecksetzen <email>` (siehe [Befehl `dms`](konsole.md)), und der [Notfallzugang](notfall.md) entfernt sie mit der Zwei-Faktor-Anmeldung zusammen.
- **Anmeldeschutz:** Fehlversuche mit Passkey zählen wie falsche Passwörter für die [Sperren](#zwei-sperren) je Konto und je IP-Adresse. Jede Herausforderung gilt fünf Minuten und nur einmal. Für die Anmeldung ohne E-Mail-Adresse gibt Ablago je IP-Adresse (bei IPv6 je /64-Netz) höchstens 20 in fünf Minuten aus; wer flutet, bekommt nur selbst „zu viele Anfragen“.
- **Kopierte Passkeys:** Meldet ein Passkey einen Zählerstand, der nicht steigt, lehnt Ablago ab und schreibt *Passkey abgelehnt: Zähler nicht gestiegen – womöglich kopiert* ins [Protokoll](fehlersuche.md#protokoll). Hinzufügen, Umbenennen, Entfernen und jede Anmeldung stehen dort mit Konto und Name des Passkeys – nie Schlüssel oder Kennungen.
- **Speicher:** Ablago speichert je Passkey nur den **öffentlichen Schlüssel**, Name, Zähler und Zeitpunkte. Das ist nichts Geheimes: Wer die Datenbank liest, kann sich damit nicht anmelden. Die Passkeys sind Teil der [Sicherung](sicherung.md) und kommen beim Wiederherstellen mit – unter derselben Adresse gelten sie weiter. Der [Vollexport](export.md) enthält je Person nur Name und Zeitpunkte, die Einrichtungsdatei gar nichts davon.

## Anmeldung über einen Anbieter (OpenID Connect)

Statt mit Passwort melden sich Benutzer mit dem Konto eines Identitätsanbieters an – etwa **Microsoft Entra ID** (Microsoft 365), **Google Workspace**, **Keycloak**, **Authentik** oder **Authelia**. Auf der Anmeldeseite erscheint dann ein Knopf wie **Mit Firmenkonto anmelden**. Der Anbieter sieht dabei jede Anmeldung (wer, wann) – deine Unterlagen sieht er nicht.

### Beim Anbieter

Lege beim Anbieter eine Anwendung (Client) vom Typ *Web* an:

- **Weiterleitungs-URI** (Redirect URI): steht in der Werkbank, z. B. `https://dms.example.org/api/konto/anbieter/rueckkehr`. Sie folgt aus der [Adresse von Ablago](installation.md); trage diese vorher ein.
- **Abmelde-Adresse** (Post-Logout Redirect URI): die Adresse von Ablago mit `/` am Ende.
- **Scopes:** `openid`, `email`, `profile`.
- Notiere **Client-ID** und **Client-Secret**.

| Anbieter | Adresse des Anbieters (Issuer) |
| --- | --- |
| Microsoft Entra ID | `https://login.microsoftonline.com/<Tenant-ID>/v2.0` |
| Google | `https://accounts.google.com` |
| Keycloak | `https://<server>/realms/<realm>` |
| Authentik | `https://<server>/application/o/<anwendung>/` |
| Authelia | `https://<server>` |

### In Ablago { #im-dms }

Unter **Werkbank → Anmeldeschutz → Anmeldung über einen Anbieter** trägst du ein:

- **Adresse des Anbieters** (Issuer),
- **Client-ID**,
- **Client-Secret** – leer lassen bei öffentlichen Clients, die kein Secret haben. Ist schon eines gespeichert, lässt ein leeres Feld es unverändert; **Secret löschen** entfernt es,
- **Beschriftung des Knopfes** auf der Anmeldeseite.

Dann klickst du auf **Verbindung prüfen**. Danach den Schalter **Anmeldung über diesen Anbieter** einschalten und speichern. Das Client-Secret liegt mit dem [Schlüssel von Ablago](verschluesselung.md) verschlüsselt in der Datenbank.

- **Zuordnung:** über die feste Kennung, die der Anbieter jeder Person gibt – nicht über die E-Mail-Adresse. Ändert sich die Adresse beim Anbieter, bleibt es derselbe Benutzer. Wie Ablago eine Person beim ersten Mal erkennt, steht unter [Herkunft und Verknüpfen](#herkunft).
- **Unbekannte Adressen als neue Benutzer anlegen:** Gibt es die Adresse in Ablago nicht, entsteht ein Benutzer – mit „Gesamte Verwaltung“ oder ohne Verwaltungsrecht, je nach **Neue Benutzer verwalten**. Ist der Schalter aus, lehnt Ablago ab.
- **Profilbilder vom Anbieter verwenden** – ab Werk an: Ablago übernimmt bei jeder Anmeldung das Bild des Anbieters (`picture`, bei Entra ID aus Microsoft Graph) und speichert es selbst, solange unter [Einstellungen → Benutzer](benutzerprofile.md#anbieter) „Profilbilder verwenden“ an ist. Aus: Ablago ruft keine Bilder ab, und schon übernommene fallen bei der nächsten Anmeldung weg.
- **Benutzer dürfen ihr Profilbild trotzdem selbst ändern** – ab Werk an. Aus: Wer über den Anbieter kommt, behält immer das Bild von dort. Lokale Benutzer betrifft das nicht.
- **Gruppe für „Gesamte Verwaltung“:** Ist sie gesetzt, folgt „Gesamte Verwaltung“ bei jeder Anmeldung der Gruppe: Wer in der Gruppe ist, bekommt sie, wer nicht mehr dazugehört, verliert sie. Die letzte Person mit „Gesamte Verwaltung“ behält sie. Eine Auswahl einzelner Bereiche bleibt unberührt (siehe [Wer darf Ablago verwalten?](verwalten.md)).
- **Passwort-Anmeldung nur noch für Personen, die verwalten dürfen:** Alle anderen melden sich nur noch über den Anbieter an. Wer verwalten darf, behält sein Passwort als Notzugang, falls der Anbieter einmal nicht erreichbar ist.
- **Beim Abmelden auch beim Anbieter abmelden:** Wer sich über den Anbieter angemeldet hat, wird beim Abmelden auch dort abgemeldet (wenn der Anbieter das anbietet).
- Eine eingerichtete [Zwei-Faktor-Anmeldung](#zwei-faktor-anmeldung) von Ablago gilt auch hier. Verlangt schon der Anbieter einen zweiten Faktor, schreibe sie in Ablago für diese Rollen nicht zusätzlich vor.

Jede Anmeldung, Ablehnung und angelegter Benutzer steht im [Protokoll](fehlersuche.md#protokoll). Schlägt eine Anmeldung fehl, zeigt die Anmeldeseite den Grund als festen Satz von Ablago (z. B. „Der Anbieter für die Anmeldung ist gerade nicht erreichbar“ oder „Für dieses Konto beim Anbieter gibt es in Ablago keinen Zugang“); die Einzelheiten, etwa die Meldung des Anbieters, stehen nur im Protokoll. In der Adresse steht dabei nur ein kurzer Code, nie ein Text – so lässt sich kein Link bauen, der auf der echten Anmeldeseite einen fremden Satz zeigt.

### Herkunft und Verknüpfen { #herkunft }

Lokale Benutzer und Benutzer von einem Anbieter gibt es nebeneinander. Unter **Werkbank → Benutzer** zeigen die *Grunddaten* die **Herkunft**: *Lokal* oder der Name des Anbieters; die Liste nennt den Anbieter ebenfalls. Meldet sich jemand zum ersten Mal über den Anbieter an, gilt:

| In Ablago gibt es zu der Adresse … | Was passiert |
| --- | --- |
| keinen Benutzer | Ablago legt ihn an, wenn das eingeschaltet ist – sonst lehnt es ab |
| einen Benutzer **mit Passwort** | Ablago fragt einmal nach dem Passwort dieses Benutzers (und nach dem zweiten Faktor, falls eingerichtet). Stimmt es, ist er verknüpft |
| einen Benutzer **ohne Passwort**, etwa eine offene Einladung | Ablago verknüpft ihn, wenn der Anbieter die E-Mail-Adresse mitschickt. Kommt nur ein Anmeldename (bei Entra ID häufig), erlaubt es die Verwaltung |

Das Passwort in Ablago bleibt nach dem Verknüpfen gültig.

- **Verknüpfen ohne Passwort erlauben** (beim Benutzer unter *Anmeldung und Sicherheit*) – wenn jemand sein Passwort nicht mehr weiß oder der Anbieter keine E-Mail-Adresse liefert. Es gilt 24 Stunden und nur für eine Anmeldung.
- **Verknüpfung lösen** – danach ist es ein lokaler Benutzer, und alle seine Sitzungen enden. Nötig zum Beispiel, wenn das Konto beim Anbieter neu angelegt wurde: Es hat dann eine andere Kennung.

!!! warning "Nach dem Update"
    Bisher erkannte Ablago Personen an der E-Mail-Adresse. Wer ein Passwort in Ablago hat, gibt es deshalb bei der ersten Anmeldung über den Anbieter einmal ein. Bei Entra ID vergibt Microsoft je Anwendung andere Kennungen: Trägst du eine andere **Client-ID** ein, müssen sich alle neu verknüpfen.

!!! tip "Im eigenen Netz"
    Läuft der Anbieter im Heimnetz (z. B. Keycloak auf dem NAS), geht auch `http://` – aber nur für Adressen im eigenen Netz. Ablago muss den Anbieter selbst erreichen können.

    Als eigenes Netz gelten:

    - `localhost` und Namen ohne Punkt (z. B. `http://keycloak:8080`),
    - private IP-Adressen: `10.x.x.x`, `172.16–31.x.x`, `192.168.x.x`, `127.x.x.x` sowie private und lokale IPv6-Adressen (`::1`, `fc…`/`fd…`, `fe80…`),
    - Namen mit den Endungen `.local`, `.lan`, `.internal` und `.home.arpa` – die offizielle Endung für Heimnetze (z. B. `http://auth.home.arpa`).

    Nur die echte Endung zählt: `auth.home.arpa.example.org` ist eine Adresse im Internet und braucht `https://`. Andere Namen wie `.fritz.box` oder `.home` brauchen ebenfalls `https://` – oder du gibst dem Anbieter einen Namen unter `.home.arpa` bzw. nimmst seine IP-Adresse. Dasselbe gilt für die Endpunkte bei [Postfächern](postfaecher.md#anderer-anbieter) mit „anderem Anbieter“.
