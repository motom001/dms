# Verfahrensdokumentation: Belegablage mit Ablago

> **Vorlage.** Alles in [eckigen Klammern] ersetzt du durch deine Angaben oder streichst es. Die übrigen Texte beschreiben, was Ablago tut, und passen, solange du es so einsetzt wie beschrieben. Die Vorlage ist ein Ausgangspunkt, **keine Steuer- oder Rechtsberatung** – stimme sie mit deiner Steuerberatung ab. Bewahre diese Dokumentation selbst auf (z. B. als Mappe in Ablago) und halte die Änderungstabelle am Ende aktuell.

## 1. Allgemeines

| | |
| --- | --- |
| Unternehmen / Tätigkeit | [Name, Anschrift, Art der Tätigkeit, z. B. Vermietung einer Wohnung, freiberufliche Tätigkeit als …] |
| Gewinnermittlung | [Einnahmen-Überschuss-Rechnung / Bilanzierung / Überschusseinkünfte] |
| Verantwortlich für die Belegablage | [Name] |
| Vertretung | [Name] |
| Steuerberatung | [Name, Kanzlei – oder „keine“] |
| Eingesetzte Software | Ablago (Open Source, https://github.com/motom001/dms), Version [z. B. 0.43.0] (Werkbank → Systemzustand → Version und Updates) |
| Betrieb | [Gerät, z. B. Synology DS224+], Variante [zwei Container (dms + postgres:18) / dms-komplett], Standort [z. B. Arbeitszimmer] |
| Geltungsbereich | [Welche Unterlagen: z. B. Eingangs- und Ausgangsrechnungen, Kontoauszüge, Verträge der Tätigkeit …] |
| Gültig ab | [Datum] |

## 2. Belegeingang

Belege kommen auf diesen Wegen in Ablago:

- **Papier:** [Wer] scannt eingehende Belege [täglich / wöchentlich] mit [Scanner, Modell]. Die Datei kommt als **Post** in Ablago – [über **„+ Post“** (Kanal „Hochgeladen“) / direkt vom Scanner in den **Eingangsordner** (Werkbank → Eingangsordner, Kanal „Ordner“)]. Ablago hält dabei fest, **wer** bzw. welcher Weg sie **wann** angelegt hat.
- **Elektronisch erhaltene Belege** (PDF, E-Rechnung): [Wer] legt die Datei **unverändert im empfangenen Format** über „+ Post“ ab. [Oder: Ablago holt E-Mails aus dem Postfach [Adresse] ab (Werkbank → Postfächer, Kanal „E-Mail“); die Anhänge liegen **im Original** an der Post.] Bei E-Rechnungen (XRechnung, ZUGFeRD) wird die **Originaldatei** (z. B. die XML-Datei) abgelegt, nicht nur ein Ausdruck oder Bild davon.
- **Ausgangsbelege:** [Wie Ausgangsrechnungen entstehen, z. B. Rechnungsprogramm …, und wie sie in Ablago kommen.]
- [Weitere Wege, z. B. Ablage über die Schnittstelle (API) durch …]

Jede Datei bekommt beim Speichern einen **Prüfwert (SHA-256)**. Dateien mit gleichem Inhalt erkennt Ablago und speichert sie nur einmal.

Die Post wird **zeitnah**, spätestens [z. B. innerhalb von 10 Tagen], einer passenden Mappe **zugeordnet** (z. B. einer Rechnung, einem Vertrag). Dabei wandern die Dokumente in ein Register dieser Mappe; die **Historie** beider Mappen hält fest, wer wann zugeordnet hat.

## 3. Ersetzendes Scannen

[Nur ausfüllen, wenn Papierbelege nach dem Scannen vernichtet werden.]

- **Gerät und Einstellungen:** [Scanner], [Auflösung, z. B. 300 dpi], [Farbe / Graustufen], Dateiformat [PDF].
- **Kontrolle:** Nach dem Scannen prüft [Wer], ob die Datei **vollständig** (alle Seiten, Vorder- und Rückseite mit Inhalt) und **lesbar** ist, und vergleicht sie mit dem Papier. Fehlerhafte Scans werden wiederholt.
- **Vernichtung:** Das Papier wird frühestens [z. B. nach der Kontrolle / nach Abschluss des Monats / nach der Umsatzsteuer-Voranmeldung] vernichtet, und zwar [geschreddert / über eine Aktenvernichtung].
- **Ausnahmen – Original bleibt:** Belege, deren Original Beweiskraft hat oder vorgeschrieben ist, z. B. [notarielle Urkunden, Belege mit Siegel …]. Sie liegen [Ablageort].

## 4. Ablage und Ordnung

- Belege liegen in **Mappen** festgelegter **Mappentypen**, z. B. [Rechnung, Kontoauszug, Vertrag]. Jeder Mappentyp hat Pflichtfelder, z. B. [Rechnungsdatum, Rechnungsnummer, Betrag, Vertragspartner].
- **Ansichten** fassen Mappen nach Bedingungen zusammen, z. B. [„Rechnungen 2026“].
- Ordnungsmerkmal je Beleg: [z. B. Rechnungsdatum und Rechnungsnummer; ggf. Belegnummer der Buchhaltung].
- Aufbewahrungsfristen: [Buchungsbelege 8 Jahre, Bücher und Aufzeichnungen 10 Jahre, Geschäftsbriefe 6 Jahre – jeweils ab Ende des Kalenderjahres; mit der Steuerberatung abstimmen]. Vor Ablauf der Frist werden Belege nicht gelöscht.
- **Archivmodus:** Für die Mappentypen [Rechnung, Kontoauszug, …] ist der Archivmodus eingeschaltet (Werkbank → Mappentypen → Abschnitt Archivmodus): Aufbewahrungsfrist [8] Jahre, Stichtag [Rechnungsdatum], gerechnet bis zum 31.12. des Stichtagsjahres plus die Jahre. Bis zum Fristende lassen sich weder die Mappen noch einzelne Dokumente löschen – **auch nicht von Administratoren**, auch nicht über Papierkorb oder Schnittstelle.
- **Nach Fristende:** Unter **Werkbank → Aufbewahrung abgelaufen** stehen die Mappen, deren Frist abgelaufen ist. [Wer] prüft die Liste [jährlich, z. B. im Januar] und löscht, was weg darf. Ablago löscht nie von selbst.

## 5. Nachvollziehbarkeit und Unveränderbarkeit

- Ablago führt zu jeder Mappe eine **Historie**: Anlage, jede Änderung eines Feldes mit **altem und neuem Wert**, wer, wann; hochgeladene und gelöschte Dokumente, neue Versionen; Zuordnungen; versendete E-Mails. Bei Mappentypen im Archivmodus wird die Historie nie aufgeräumt.
- Dokumente werden **unverändert** gespeichert; der Prüfwert (SHA-256) je Datei macht nachträgliche Veränderungen erkennbar.
- **Änderungen nur als neue Version:** Im Archivmodus ist die Versionierung für alle Dokumentenregister Pflicht. Ein geändertes Dokument wird als neue **Version** abgelegt; ältere Versionen bleiben bis zum Fristende erhalten.
- **Ohne Archivmodus** lässt sich ein einzelnes Dokument endgültig löschen (der Papierkorb nimmt nur ganze Mappen auf). Deshalb gilt der Archivmodus für alle aufbewahrungspflichtigen Mappentypen: [Liste].
- **Prüfung der Dateien:** [Wer] startet [vierteljährlich / nach jedem Umzug des Speichers / vor dem Vernichten von Papier] unter **Werkbank → Wartung → Wartungsoperationen → Alle Dateien prüfen** einen Abgleich aller Dateien (auch älterer Versionen) mit ihrem Prüfwert. Abweichungen stehen in der Liste und im Protokoll; [Wer] klärt sie.
- Gelöschte Mappen kommen in den **Papierkorb** (Frist: [z. B. 30 Tage], Werkbank → Papierkorb) und lassen sich bis dahin wiederherstellen; das Löschen steht in der Historie.
- [Wer Mappen nach Fristende löschen darf, regeln die Berechtigungen, siehe Abschnitt 6.]

## 6. Zugriffsschutz

- Zugang nur mit **persönlichem Konto** (E-Mail-Adresse und Passwort). Konten: [Liste der Benutzer, ihrer Systemrolle (Administrator / Mitglied) und ihrer Rollen].
- **Zwei-Faktor-Anmeldung:** [vorgeschrieben für Administratoren / für alle / freiwillig] (Werkbank → Anmeldeschutz).
- [**Anmeldung über einen Anbieter** (OpenID Connect), z. B. [Microsoft 365 / …] – oder: nicht genutzt.]
- **Anmeldeschutz:** Nach wiederholten Fehlversuchen sperrt Ablago die Anmeldung bzw. die IP-Adresse vorübergehend; Sperren stehen im Protokoll. [Einstellungen, falls geändert.]
- **Rollen und Berechtigungen** je Mappentyp regeln, wer anlegen, lesen, bearbeiten, löschen und Passwörter sehen darf (Werkbank → Mappentypen → Abschnitt Berechtigungen; Rollen unter Werkbank → Benutzer). Für Administratoren gelten die Regeln nicht. Für Belege gilt: [z. B. nur … darf löschen; … darf nur lesen].
- Für eine Betriebsprüfung kann ein eigenes Konto mit **nur lesendem Zugriff** angelegt werden: [ja / nein, Vorgehen].
- Erreichbarkeit: [nur im Heimnetz / von außen über Reverse-Proxy mit HTTPS unter …].

## 7. Datensicherung und Wiederherstellung

- **Automatische Sicherung** (Werkbank → Sicherung): [Zeitplan, z. B. täglich 02:00], Aufbewahrung [z. B. 7 tägliche, 4 wöchentliche, 12 monatliche]. Eine Sicherung enthält die ganze Datenbank und alle Dateien, **verschlüsselt**.
- **Kopie an einem anderen Ort:** [z. B. wöchentlich auf USB-Festplatte, die außer Haus liegt / Cloudspeicher …], durch [Wer].
- **Notfallblatt** mit dem Schlüssel: liegt [Ort, getrennt von den Sicherungen].
- **Probe-Wiederherstellung:** Ablago spielt die neueste Sicherung [wöchentlich, sonntags] probeweise ein und prüft sie; Ergebnis unter Werkbank → Sicherung. Fehlschläge gehen per E-Mail an die Administratoren.

## 8. Betrieb

- Updates von Ablago: [Wer], [wie oft, z. B. monatlich], vorher Sicherung; Wartungsmodus während des Updates.
- Protokoll und Fehler: Werkbank → Protokoll und Systemzustand.
- [Stromausfall / USV, Festplatten-Überwachung des Geräts …]

## 9. Datenzugriff bei einer Betriebsprüfung

- Belege lassen sich aus jeder Ansicht **exportieren**: Tabelle (CSV, XLSX), ZIP mit Dokumenten oder PDF (in der Ansicht **Exportieren …**, für ausgewählte oder alle Treffer), sofern das Recht zum Exportieren an der Ansicht besteht.
- Die Schnittstelle (API, `/api/v1`) liefert alle Daten maschinell auswertbar.
- Bei Bedarf bekommt die prüfende Person einen eigenen Benutzer mit einer Rolle, die nur die nötigen Mappentypen lesen darf; danach wird er gesperrt. Siehe Abschnitt 6.
- Ansprechpartner: [Name].

## 10. Änderungen dieser Dokumentation

| Datum | Was geändert | Wer |
| --- | --- | --- |
| [Datum] | erste Version | [Name] |
