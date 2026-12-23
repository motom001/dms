# Einstellungen für Benutzer

**Werkbank → Einstellungen → Benutzer** legt an einer Stelle fest, was für **alle** Benutzer gilt. Einzelne Personen und ihre Rollen verwaltest du unter **Benutzer und Sicherheit → [Benutzer](benutzer.md)**.

Die Seite hat vier Abschnitte: [Was Benutzer selbst dürfen](#benutzer-duerfen), [Profil](#profil), [Aufgaben ohne Empfänger](#aufgaben-ohne-empfanger) und [Wie ihr euch anmeldet](#schutzart). Wer nur einzelne Bereiche verwaltet, sieht die Abschnitte, für die sein [Verwaltungsrecht](verwalten.md) schon bisher galt: *Benutzerprofile* den Abschnitt „Profil“, *Benutzer* die übrigen.

## Was Benutzer selbst dürfen { #benutzer-duerfen }

Der Schalter **Benutzer dürfen ihre eigenen Daten exportieren** schaltet *Meine Daten exportieren* unter **Mein Konto → Konto** für alle Benutzer ein oder aus. Ab Werk ist es aus. Was der eigene Export enthält und was Benutzer sehen, solange er aus ist, steht unter [Meine Daten exportieren](export.md#meine-daten-exportieren). Die Einstellung gilt für alle, auch in einem rein privaten Haushalt.

## Profil { #profil }

Hier steht, was Benutzer an ihrem Konto zeigen und selbst ändern dürfen. Bisher geht es um das **Profilbild**.

### Profilbilder { #profilbilder }

Das Profilbild ist ein kleiner Kreis oben rechts im Benutzermenü. Ohne Bild zeigt der Kreis die **Initialen** der Person auf einer Farbe, die sich aus ihrem Konto ergibt. In Vertretung ist das Bild der vertretenen Person zu sehen.

- **Profilbilder verwenden** – ab Werk an. Aus: überall nur Initialen, gespeicherte Bilder werden nicht gezeigt und nicht vom Anmeldedienst übernommen. Beim Ausschalten fragt die Werkbank, ob die gespeicherten Bilder **gelöscht** werden sollen. Behältst du sie, sind sie beim Einschalten wieder da.
- **Benutzer dürfen ihr Bild selbst ändern** – ab Werk an. Aus: Das Bild setzt nur die Verwaltung oder der Anmeldedienst; unter *Mein Konto* steht dann nur, woher es kommt.

Ein Bild ist kein Dokument: Es hat keine Fassungen, landet nicht im Papierkorb und nicht in der Ablage. Austauschen ersetzt das alte, Entfernen löscht es endgültig. Benutzer schneiden ihr Bild unter **Mein Konto → Konto → Profilbild** im Browser zu; Ablago speichert es als kleines PNG (256 × 256 Pixel). Erlaubt sind JPEG, PNG und WebP bis 512 KB; SVG und andere Formate lehnt Ablago ab. Metadaten wie EXIF und Standort entfernt Ablago vor dem Speichern.

### Bild einer Person entfernen { #bild-entfernen }

Unter **Werkbank → [Benutzer](benutzer.md)** steht bei einer Person mit Bild oben das Bild mit seiner Herkunft (selbst gesetzt, vom Anmeldedienst, von der Verwaltung) und **Profilbild entfernen**. Ein Bild vom Anmeldedienst kommt bei der nächsten Anmeldung wieder; dauerhaft weg ist es nur, wenn du Profilbilder ausschaltest oder es beim Anbieter entfernt wird.

### Bild vom Anmeldedienst { #anbieter }

Melden sich Benutzer über einen [Anbieter (OpenID Connect)](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect) an, übernimmt Ablago bei jeder Anmeldung ein dort vorhandenes Bild: das Feld `picture` (eine `https`-Adresse), bei **Microsoft Entra ID** das Foto aus Microsoft Graph (dafür braucht die Anwendung beim Anbieter die übliche Berechtigung *User.Read*). Ablago lädt das Bild dabei herunter und speichert es selbst; der Browser lädt nie etwas vom Anbieter nach. Bilder über 1024 × 1024 Pixel oder 512 KB übernimmt Ablago nicht. Ein Bild, das die Verwaltung gesetzt hat, überschreibt der Anbieter nicht – ein selbst gesetztes nur, solange Benutzer ihr Bild nicht selbst ändern dürfen. Beim Anbieter kannst du außerdem einstellen, dass Ablago gar keine Bilder abruft oder dass seine Benutzer immer das Bild von dort behalten. Im eigenen Netz ruft Ablago Bilder nur vom Anbieter selbst ab.

### Datenschutz { #datenschutz }

Die [Auskunft an einen Benutzer](datenschutz.md#auskunft-an-einen-benutzer) enthält das Profilbild als Datei. Wird ein Benutzer gelöscht, ist sein Bild mit weg. Der [Vollexport](export.md) enthält keine Profilbilder; die [Sicherung](sicherung.md) schon.

## Aufgaben ohne Empfänger { #aufgaben-ohne-empfanger }

Manche Aufgaben haben keinen einzelnen Empfänger: Aufgaben ohne Empfänger, Post ohne **An** und Fristen ohne Zuständige. Im [Verwaltungsmodus](verwalten.md#der-verwaltungsmodus) sieht sie jede Person, die verwaltet. Weil man im Alltag nicht im Verwaltungsmodus arbeitet, bekommt sie zusätzlich **eine Person** – gern auch du selbst.

- Öffne **Werkbank → Einstellungen → Benutzer**, Abschnitt **Aufgaben ohne Empfänger**.
- Wähle eine Person wie in einem Verweisfeld: Tippe den Namen und wähle ihn aus. Wählbar sind alle aktiven Benutzer. **Entfernen** und **Speichern** heißt: Man sieht sie nur im Verwaltungsmodus.
- Vorgabe ist die **erste Person** – bei einer neuen Installation die, die Ablago einrichtet („Dein Konto“ im Einrichtungsassistenten). Verwaltungsrechte bekommt dadurch niemand. Hast du einmal gespeichert – auch „niemand“ –, ändert Ablago nichts mehr von selbst.
- Die gewählte Person sieht die Aufgaben unter **Zu erledigen** und in den Zahlen (auch im [Zähler-Endpunkt](api.md)), kann sie erledigen und weitergeben. Im Verwaltungsmodus sieht man sie weiterhin.
- Ist die Person abwesend oder deaktiviert, übernimmt wie bei jeder Aufgabe ihr [Vertreter](benutzer.md#andern-deaktivieren-loschen). Ist sie deaktiviert, wähle am besten jemand anderen – die Werkbank weist darauf hin.

**Technisches bleibt in der Werkbank:** Sicherung fehlgeschlagen, ein Paket braucht Einstellungen, eine Automatisierung ist angehalten, ein Postfach braucht eine neue Anmeldung, eine Aufgabe liegt bei jemandem [ohne Leserecht](aufgaben.md#aufgaben-bei-personen-ohne-leserecht) und Ähnliches stehen in der [Übersicht](uebersicht.md). Damit es niemand übersieht:

- Ablago schreibt den Personen, die den passenden Bereich verwalten (mit „Gesamte Verwaltung“: alles), **höchstens einmal am Tag** (ab 7 Uhr) eine E-Mail, wenn etwas Neues dazugekommen ist. Was ohnehin sofort eine eigene E-Mail schickt – Sicherung fehlgeschlagen oder zu alt, Speicherplatz, Notfallzugang –, kommt darin nicht noch einmal als neu. Ohne eingerichteten [E-Mail-Versand](installation.md#e-mail-und-adresse) entfällt die E-Mail.
- Wer den Bereich verwaltet, sieht außerhalb des Verwaltungsmodus oben den Hinweis **„Für die Verwaltung liegt etwas an.“** mit dem Knopf **Ablago verwalten**. Der Hinweis nennt nie, was anliegt, und verschwindet, sobald nichts mehr offen ist.

## Wie ihr euch anmeldet { #schutzart }

Im Abschnitt **Wie ihr euch anmeldet** legt fest, wer „Gesamte Verwaltung“ hat, wie streng Ablago beim Anmelden fragt. Unter **Mein Konto → Konto → Anmeldung** sieht jede Person nur, was gilt, mit einem Link hierher. Das gilt für alle Konten und in jeder Variante (Docker, NAS, Linux, Windows). Beim Einrichten wählt man es im Schritt [Dein Konto](installation.md#dein-konto).

| Schutzart | Anmeldeseite | Vor dem Verwalten |
|---|---|---|
| **Mit E-Mail-Adresse und Passwort** | E-Mail-Adresse und Passwort | erneute Anmeldung, frische Anmeldung vor heiklen Handlungen ([Verwaltungsmodus](verwalten.md#der-verwaltungsmodus)) |
| **Nur mit Passwort** | ein Konto: nur das Passwortfeld; mehrere: Kacheln mit Namen, dann das Passwort | keine erneute Anmeldung |
| **Passwort abgeschaltet** | keine – Ablago öffnet sich direkt | keine erneute Anmeldung |

- **Nur mit Passwort** braucht keine E-Mail-Adresse. Konten ohne Adresse bekommen eine nie zustellbare Adresse (`…@konto.invalid`), die die Oberfläche nicht zeigt; Einladungslinks zeigt Ablago dann zum Weitergeben an. Ein freiwilliger **Kennworthinweis** erscheint erst nach einem falschen Passwort; einen Hinweis, der das Passwort enthält, nimmt Ablago nicht an. Die Kacheln zeigen jedem im Netz die Namen der Konten.
- **Mit E-Mail-Adresse und Passwort** geht nur, wenn jedes Konto eine E-Mail-Adresse hat. Für Installationen, die aus dem Internet erreichbar sind, ist das die bessere Wahl. Bestehende Installationen bleiben nach dem Update dabei.
- **Passwort abschalten** geht nur, solange es genau ein Konto gibt, und nur nach einer Warnung: Jeder im Netzwerk, der Ablago aufruft, sieht die Unterlagen ohne Passwort – auch Fernseher, Kameras oder Gästehandys. Das Passwort bleibt gespeichert. Solange es aus ist, steht ein Hinweis in der Übersicht der Werkbank und oben im Systemzustand. Ein zweites Konto (auch über den Notfallzugang oder einen Anbieter) schaltet das Passwort von selbst wieder ein. Beim Einrichten gibt es „ohne Passwort“ nicht.
- In jeder Schutzart bleiben die [Sperren](anmeldeschutz.md#zwei-sperren) nach Fehlversuchen, Passkeys, die Zwei-Faktor-Anmeldung und die Rückfragen vor großen Schritten. Aus **Mit E-Mail-Adresse und Passwort** heraus verlangt das Lockern eine frische Anmeldung: Der Wechsel zu „Nur mit Passwort“ fragt einmal nach deinem Passwort, danach fragt Ablago vor dem Verwalten nicht mehr. Jeder Wechsel steht im [Protokoll](verwalten.md#protokoll).
- In der [Einrichtungsdatei](einrichtungsdatei.md) heißt das Feld `konto.schutzart` (`passwort` oder `voll`), der Hinweis `konto.hinweis`.
