# Benutzerprofile

**Werkbank → Benutzer und Sicherheit → Benutzerprofile** legt fest, was Benutzer an ihrem Konto zeigen und selbst ändern dürfen. Bisher geht es um das **Profilbild**.

## Profilbilder { #profilbilder }

Das Profilbild ist ein kleiner Kreis oben rechts im Benutzermenü. Ohne Bild zeigt der Kreis die **Initialen** der Person auf einer Farbe, die sich aus ihrem Konto ergibt. In Vertretung ist das Bild der vertretenen Person zu sehen.

- **Profilbilder verwenden** – ab Werk an. Aus: überall nur Initialen, gespeicherte Bilder werden nicht gezeigt und nicht vom Anmeldedienst übernommen. Beim Ausschalten fragt die Werkbank, ob die gespeicherten Bilder **gelöscht** werden sollen. Behältst du sie, sind sie beim Einschalten wieder da.
- **Benutzer dürfen ihr Bild selbst ändern** – ab Werk an. Aus: Das Bild setzt nur die Verwaltung oder der Anmeldedienst; unter *Mein Konto* steht dann nur, woher es kommt.

Ein Bild ist kein Dokument: Es hat keine Fassungen, landet nicht im Papierkorb und nicht in der Ablage. Austauschen ersetzt das alte, Entfernen löscht es endgültig. Benutzer schneiden ihr Bild unter **Mein Konto → Konto → Profilbild** im Browser zu; Ablago speichert es als kleines PNG (256 × 256 Pixel). Erlaubt sind JPEG, PNG und WebP bis 512 KB; SVG und andere Formate lehnt Ablago ab. Metadaten wie EXIF und Standort entfernt Ablago vor dem Speichern.

### Bild einer Person entfernen { #bild-entfernen }

Unter **Werkbank → [Benutzer](benutzer.md)** steht bei einer Person mit Bild oben das Bild mit seiner Herkunft (selbst gesetzt, vom Anmeldedienst, von der Verwaltung) und **Profilbild entfernen**. Ein Bild vom Anmeldedienst kommt bei der nächsten Anmeldung wieder; dauerhaft weg ist es nur, wenn du Profilbilder ausschaltest oder es beim Anbieter entfernt wird.

### Bild vom Anmeldedienst { #anbieter }

Melden sich Benutzer über einen [Anbieter (OpenID Connect)](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect) an, übernimmt Ablago bei jeder Anmeldung ein dort vorhandenes Bild: das Feld `picture` (eine `https`-Adresse), bei **Microsoft Entra ID** das Foto aus Microsoft Graph (dafür braucht die Anwendung beim Anbieter die übliche Berechtigung *User.Read*). Ablago lädt das Bild dabei herunter und speichert es selbst; der Browser lädt nie etwas vom Anbieter nach. Bilder über 1024 × 1024 Pixel oder 512 KB übernimmt Ablago nicht. Ein Bild, das die Verwaltung gesetzt hat, überschreibt der Anbieter nicht – ein selbst gesetztes nur, solange Benutzer ihr Bild nicht selbst ändern dürfen.

### Datenschutz { #datenschutz }

Die [Auskunft an einen Benutzer](datenschutz.md#auskunft-an-einen-benutzer) enthält das Profilbild als Datei. Wird ein Benutzer gelöscht, ist sein Bild mit weg. Der [Vollexport](export.md) enthält keine Profilbilder; die [Sicherung](sicherung.md) schon.
