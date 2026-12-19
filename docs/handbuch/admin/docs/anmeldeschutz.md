# Anmeldeschutz

Nach zu vielen falschen Passwörtern sperrt Ablago die Anmeldung. Unter **Werkbank → Einstellungen → Anmeldeschutz** stellst du ein, wann und wie lange. Den Schlüssel für Passwörter und Sicherungen findest du unter **Benutzer und Sicherheit → [Verschlüsselung](verschluesselung.md)**.

--8<-- "ausgeblendet-organisation.md"

## Wie ihr euch anmeldet { #schutzart }

Im Abschnitt **Wie ihr euch anmeldet** ganz oben auf dieser Seite legt fest, wer „Gesamte Verwaltung“ hat, wie streng Ablago beim Anmelden fragt. Unter **Mein Konto → Konto → Anmeldung** sieht jede Person nur, was gilt, mit einem Link hierher. Das gilt für alle Konten und in jeder Variante (Docker, NAS, Linux, Windows). Beim Einrichten wählt man es im Schritt [Dein Konto](installation.md#dein-konto).

| Schutzart | Anmeldeseite | Vor dem Verwalten |
|---|---|---|
| **Nur mit Passwort** | ein Konto: nur das Passwortfeld; mehrere: Kacheln mit Namen, dann das Passwort | keine erneute Anmeldung |
| **Mit E-Mail-Adresse und Passwort** | E-Mail-Adresse und Passwort | erneute Anmeldung, frische Anmeldung vor heiklen Handlungen ([Verwaltungsmodus](verwalten.md#der-verwaltungsmodus)) |
| **Passwort abgeschaltet** | keine – Ablago öffnet sich direkt | keine erneute Anmeldung |

- **Nur mit Passwort** braucht keine E-Mail-Adresse. Konten ohne Adresse bekommen eine nie zustellbare Adresse (`…@konto.invalid`), die die Oberfläche nicht zeigt; Einladungslinks zeigt Ablago dann zum Weitergeben an. Ein freiwilliger **Kennworthinweis** erscheint erst nach einem falschen Passwort; einen Hinweis, der das Passwort enthält, nimmt Ablago nicht an. Die Kacheln zeigen jedem im Netz die Namen der Konten.
- **Mit E-Mail-Adresse und Passwort** geht nur, wenn jedes Konto eine E-Mail-Adresse hat. Für Installationen, die aus dem Internet erreichbar sind, ist das die bessere Wahl. Bestehende Installationen bleiben nach dem Update dabei.
- **Passwort abschalten** geht nur, solange es genau ein Konto gibt, und nur nach einer Warnung: Jeder im Netzwerk, der Ablago aufruft, sieht die Unterlagen ohne Passwort – auch Fernseher, Kameras oder Gästehandys. Das Passwort bleibt gespeichert. Solange es aus ist, steht ein Hinweis in der Übersicht der Werkbank und oben im Systemzustand. Ein zweites Konto (auch über den Notfallzugang oder einen Anbieter) schaltet das Passwort von selbst wieder ein. Beim Einrichten gibt es „ohne Passwort“ nicht.
- In jeder Schutzart bleiben die [Sperren](#zwei-sperren) nach Fehlversuchen, Passkeys, die Zwei-Faktor-Anmeldung und die Rückfragen vor großen Schritten. Aus **Mit E-Mail-Adresse und Passwort** heraus verlangt das Lockern eine frische Anmeldung: Der Wechsel zu „Nur mit Passwort“ fragt einmal nach deinem Passwort, danach fragt Ablago vor dem Verwalten nicht mehr. Jeder Wechsel steht im [Protokoll](verwalten.md#protokoll).
- In der [Einrichtungsdatei](einrichtungsdatei.md) heißt das Feld `konto.schutzart` (`passwort` oder `voll`), der Hinweis `konto.hinweis`.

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
    Damit die Sperre je IP die richtige Adresse trifft, muss Ablago die Angaben des Proxys glauben. Sitzt der Proxy auf demselben Rechner oder in einem privaten Netz, erkennt Ablago das von selbst (`ABLAGO_TRUST_PROXY` nicht gesetzt oder `auto`). Prüfe oben auf der Seite: Steht dort bei deiner Adresse die Adresse des Proxys statt die deines Geräts, sieht Ablago für alle Anmeldungen dieselbe Adresse und sperrt im Ernstfall alle aus. Siehe [Hinter einem Reverse-Proxy](installation.md#hinter-einem-reverse-proxy).

## Ausnahmen

Unter **Nie sperren** stehen Adressen oder Netze, die nie gesperrt werden, z. B. dein Heimnetz `192.168.0.0/16` oder das Firmennetz. Mehrere durch Komma getrennt, höchstens 50.

## Ausgesperrt?

Bist du selbst gesperrt und niemand sonst, der verwaltet, kann dich freigeben, hilft der [Befehl `dms`](konsole.md) im Container:

- `dms gesperrt` zeigt die gesperrten IP-Adressen,
- `dms entsperren <ip>` gibt eine Adresse sofort frei.

Ohne Zugriff auf den Container warte die Sperrdauer ab oder melde dich von einem anderen Gerät oder Netz an. Kommt niemand mit Verwaltungsrecht mehr hinein, hilft der [Notfallcode vom Notfallblatt](was-ist-passiert.md#notfallcode) oder die [RESCUE-Datei](notfall.md).

Kommst du wegen der [Zwei-Faktor-Anmeldung](#zwei-faktor-anmeldung) nicht weiter – Handy und Wiederherstellungscodes weg –, entfernt `dms zweifaktor-zuruecksetzen <email>` sie bei deinem Benutzer; danach reicht wieder das Passwort. Ist sie vorgeschrieben und du hast sie noch nicht eingerichtet, kannst du die Pflicht unter **Werkbank → Anmeldeschutz** trotzdem jederzeit ausschalten – auch auf der Einrichtungsseite nach der Anmeldung.

## Notfallzugang { #notfallzugang }

Wer sich ausgesperrt hat, kommt mit dem **Notfallcode** vom [Notfallblatt](verschluesselung.md#notfallblatt) über die Adresse von Ablago mit `/notfall` am Ende wieder hinein und legt für eine Person mit Verwaltungsrecht ein neues Passwort fest – Schritt für Schritt unter [Mit dem Notfallcode wieder hinein](was-ist-passiert.md#notfallcode). Hier steht, auf welchem Notfallblatt der gültige Code steht; **Zum Notfallblatt** führt zur [Verschlüsselung](verschluesselung.md#notfallblatt), wo du ein neues herunterlädst. Jedes neue Notfallblatt bringt einen neuen Code; der vorige gilt dann nicht mehr.

- **Vorgabe: nur aus dem Heimnetz.** Die Seite `/notfall` geht nur von Geräten aus privaten Netzen (z. B. `192.168.…`, `10.…`, `fd…`), nicht aus dem Internet.
- **Notfallzugang aus dem Internet erlauben:** Mit diesem Haken geht es von überall – für alle, die die Adresse kennen und den Code haben. Ablago warnt davor und verlangt dafür eine [frische Anmeldung](verwalten.md#frische-anmeldung). Zurück auf „nur Heimnetz“ geht ohne.
- Jede Fehleingabe sperrt die Eingabe 30 Sekunden – je Adressbereich (IPv4 einzeln, IPv6 je /64). Fehlversuche zählen außerdem in den Anmeldeschutz oben; viele Fehlversuche melden die Verwaltenden gebündelt per E-Mail, höchstens einmal je Stunde.

!!! info "Hinter einem Reverse Proxy"
    Ob eine Anfrage aus dem Heimnetz kommt, entscheidet Ablago nach der echten Adresse des Browsers. Dafür muss der Proxy `X-Forwarded-For` setzen (das tun alle üblichen) und Ablago ihm vertrauen ([Was der Proxy Ablago mitteilt](installation.md#was-der-proxy-dem-dms-mitteilt)). Kommt eine solche Angabe an, obwohl `ABLAGO_TRUST_PROXY=false` gilt, oder steht `ABLAGO_TRUST_PROXY=true` (dann könnte jeder die Angabe fälschen), gilt die Anfrage als „nicht aus dem Heimnetz“. Ein Proxy, der gar keine Adresse weitergibt, lässt alle Anfragen wie aus dem Heimnetz aussehen – richte ihn so ein, dass er `X-Forwarded-For` setzt.

Meint Ablago, du seist nicht im Heimnetz, steht unter dem Hinweis in der Werkbank, welche Adresse es sieht und warum: Entweder ist es eine **öffentliche Adresse** (siehe unten), oder **dein Proxy gibt die Adresse so weiter, dass Ablago ihr nicht trauen kann** – dann `ABLAGO_TRUST_PROXY` und die Köpfe des Proxys prüfen wie unter [Was der Proxy Ablago mitteilt](installation.md#was-der-proxy-dem-dms-mitteilt), oder die Adresse ist die **Gateway-Adresse des eigenen Netzes** (siehe [Heimnetz nicht bestimmbar](#heimnetz-nicht-bestimmbar)).

### Zu Hause über den öffentlichen Namen { #zu-hause-uber-den-offentlichen-namen }

Rufst du Ablago zu Hause über seinen öffentlichen Namen auf (z. B. `ablage.example.org`), zeigt dieser Name auf die öffentliche Adresse deines Anschlusses. Die Anfrage geht dann vom Router nach außen und gleich wieder herein (Hairpin-NAT); der Proxy sieht und meldet die öffentliche Adresse, z. B. `203.0.113.7`. Ablago hat dann recht: Diese Anfrage kam über das Internet.

Abhilfe ist ein **lokaler DNS-Eintrag** (Split-DNS): Im Heimnetz zeigt derselbe Name direkt auf den Proxy, z. B. `ablage.example.org → 192.168.1.10`. Den Eintrag legst du im Router oder in deinem DNS-Server im Heimnetz an (oft „lokaler DNS“, „DNS-Rebind-Schutz – Ausnahmen“ oder „Host-Overrides“ genannt). Danach ein paar Minuten warten oder den Browser neu starten; in der Werkbank steht dann eine Adresse aus dem Heimnetz. Das Zertifikat bleibt gültig, weil der Name gleich bleibt.

### Heimnetz nicht bestimmbar { #heimnetz-nicht-bestimmbar }

In manchen Docker-Aufbauten sieht Ablago nicht die Adresse des Geräts, sondern die **Gateway-Adresse des Docker-Netzes** (z. B. `172.17.0.1`) – für Anfragen aus dem Heimnetz genauso wie für Anfragen aus dem Internet. Das kommt vor mit dem Userland-Proxy von Docker (oft bei IPv6 auf einem NAS), mit Docker Desktop und mit Rootless Docker. Ablago liest die Gateways aus der eigenen Routing-Tabelle und erkennt solche Anfragen:

- Das **Gateway gilt nicht von selbst als Proxy**: Bei `ABLAGO_TRUST_PROXY` nicht gesetzt oder `auto` glaubt Ablago Proxy-Angaben (`X-Forwarded-For`, `X-Forwarded-Proto`) von privaten Adressen, aber nicht vom Gateway – darüber könnte auch eine Anfrage aus dem Internet kommen. Steht das Gateway ausdrücklich in `ABLAGO_TRUST_PROXY` (als Adresse oder Netz), gilt es als Proxy. Trage nur die Adresse deines Proxys ein, z. B. `172.17.0.1` – ein ganzes Netz (etwa `172.16.0.0/12` oder `172.17.0.0/16`) glaubt auch Anfragen, die nur über das Gateway kommen. Deckt ein Netz das Gateway ab und kommen Anfragen direkt vom Gateway, weist die Werkbank darauf hin – in der Übersicht und hier beim Notfallzugang.
- Solche Anfragen gelten **nicht als Heimnetz** – für den Notfallzugang, für die Einrichtung ohne Einrichtungscode und für die Angabe „Heimnetz“ in den Nachweisen der Fehlanmeldungen. Mit dem Haken **Notfallzugang aus dem Internet erlauben** geht der Notfallzugang trotzdem.
- Unter **Anmeldeschutz → Notfallzugang** steht, welche Adresse Ablago sieht. Die [Übersicht](uebersicht.md#meldungen) meldet es gelb, solange in den letzten 24 Stunden solche Anfragen ankamen – gleich, welcher Prozess sie bedient hat; im **Systemzustand** unter **Version und Updates** steht dann die Zeile **Heimnetz**.

!!! warning "Nebenwirkung: eine Adresse für alle beim Anmeldeschutz"
    Ohne ausdrückliches `ABLAGO_TRUST_PROXY` teilen sich in diesen Aufbauten alle Anfragen eine Adresse – die des Gateways. Die [Sperre je IP](#zwei-sperren) trifft dann alle: Viele Fehlversuche von außen können auch die Anmeldung zu Hause bremsen. Gegen das Raten von Passwörtern schützt weiter die Sperre je Konto. Abhilfe wie unten.

Damit Ablago die echte Adresse sieht, gibt es vier Wege:

1. **Reverse-Proxy auf demselben Rechner** (z. B. der Reverse-Proxy des NAS): Er spricht über das Gateway mit dem Container. Trage die Gateway-Adresse ausdrücklich ein, z. B. `ABLAGO_TRUST_PROXY: "172.17.0.1"` – welche es ist, steht im Hinweis der Werkbank. Ohne diesen Eintrag sieht Ablago alle Anfragen mit der Gateway-Adresse. Anmelden geht trotzdem: HTTPS und den öffentlichen Namen (`X-Forwarded-Proto`, `X-Forwarded-Host`) übernimmt Ablago vom Gateway weiter – nur für Links, Cookies, Passkeys und die Anmeldung über einen Anbieter, nie für die Adresse, das Heimnetz oder die Sperre je IP.
2. **Portfreigabe ohne Userland-Proxy:** Docker leitet dann über die Firewall-Regeln weiter und behält die Absenderadresse. Für IPv6 braucht Docker dafür IPv6 im Docker-Netz (`"ipv6": true` und `"ip6tables": true` in der `daemon.json`); `"userland-proxy": false` schaltet den Userland-Proxy ganz ab.
3. **Reverse-Proxy als Container** im selben Docker-Netz oder auf einem anderen Rechner im Heimnetz, der `X-Forwarded-For` setzt (siehe [Hinter einem Reverse-Proxy](installation.md#hinter-einem-reverse-proxy)). Ihm glaubt Ablago von selbst; ausdrücklich eintragen geht auch, z. B. `ABLAGO_TRUST_PROXY: "172.18.0.5"`.
4. **Eine eigene Adresse für den Container** im Heimnetz (Docker-Netz vom Typ `macvlan`). Ablago sieht dann die Adressen der Geräte direkt.

Danach steht unter **Anmeldeschutz → Notfallzugang** keine Gateway-Adresse mehr; die Meldung der Übersicht verschwindet 24 Stunden nach der letzten solchen Anfrage.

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

- **Zuordnung:** über die E-Mail-Adresse. Gibt es sie in Ablago nicht, lehnt das Ablago ab – außer **Unbekannte Adressen als neue Benutzer anlegen** ist an; dann entsteht ein Benutzer – mit „Gesamte Verwaltung“ oder ohne Verwaltungsrecht, je nach **Neue Benutzer verwalten**. Bei Entra ID dient auch der Anmeldename (UPN) als Adresse.
- **Profilbild:** Ist unter [Benutzerprofile](benutzerprofile.md#anbieter) „Profilbilder verwenden“ an, übernimmt Ablago bei jeder Anmeldung das Bild des Anbieters (`picture`, bei Entra ID aus Microsoft Graph) und speichert es selbst.
- **Gruppe für „Gesamte Verwaltung“:** Ist sie gesetzt, folgt „Gesamte Verwaltung“ bei jeder Anmeldung der Gruppe: Wer in der Gruppe ist, bekommt sie, wer nicht mehr dazugehört, verliert sie. Die letzte Person mit „Gesamte Verwaltung“ behält sie. Eine Auswahl einzelner Bereiche bleibt unberührt (siehe [Wer darf Ablago verwalten?](verwalten.md)).
- **Passwort-Anmeldung nur noch für Personen, die verwalten dürfen:** Alle anderen melden sich nur noch über den Anbieter an. Wer verwalten darf, behält sein Passwort als Notzugang, falls der Anbieter einmal nicht erreichbar ist.
- **Beim Abmelden auch beim Anbieter abmelden:** Wer sich über den Anbieter angemeldet hat, wird beim Abmelden auch dort abgemeldet (wenn der Anbieter das anbietet).
- Eine eingerichtete [Zwei-Faktor-Anmeldung](#zwei-faktor-anmeldung) von Ablago gilt auch hier. Verlangt schon der Anbieter einen zweiten Faktor, schreibe sie in Ablago für diese Rollen nicht zusätzlich vor.

Jede Anmeldung, Ablehnung und angelegter Benutzer steht im [Protokoll](fehlersuche.md#protokoll). Schlägt eine Anmeldung fehl, zeigt die Anmeldeseite den Grund als festen Satz von Ablago (z. B. „Der Anbieter für die Anmeldung ist gerade nicht erreichbar“ oder „Für dieses Konto beim Anbieter gibt es in Ablago keinen Zugang“); die Einzelheiten, etwa die Meldung des Anbieters, stehen nur im Protokoll. In der Adresse steht dabei nur ein kurzer Code, nie ein Text – so lässt sich kein Link bauen, der auf der echten Anmeldeseite einen fremden Satz zeigt.

!!! tip "Im eigenen Netz"
    Läuft der Anbieter im Heimnetz (z. B. Keycloak auf dem NAS), geht auch `http://` – aber nur für Adressen im eigenen Netz. Ablago muss den Anbieter selbst erreichen können.

    Als eigenes Netz gelten:

    - `localhost` und Namen ohne Punkt (z. B. `http://keycloak:8080`),
    - private IP-Adressen: `10.x.x.x`, `172.16–31.x.x`, `192.168.x.x`, `127.x.x.x` sowie private und lokale IPv6-Adressen (`::1`, `fc…`/`fd…`, `fe80…`),
    - Namen mit den Endungen `.local`, `.lan`, `.internal` und `.home.arpa` – die offizielle Endung für Heimnetze (z. B. `http://auth.home.arpa`).

    Nur die echte Endung zählt: `auth.home.arpa.example.org` ist eine Adresse im Internet und braucht `https://`. Andere Namen wie `.fritz.box` oder `.home` brauchen ebenfalls `https://` – oder du gibst dem Anbieter einen Namen unter `.home.arpa` bzw. nimmst seine IP-Adresse. Dasselbe gilt für die Endpunkte bei [Postfächern](postfaecher.md#anderer-anbieter) mit „anderem Anbieter“.
