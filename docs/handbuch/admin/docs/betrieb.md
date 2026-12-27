# Ablago im Betrieb einführen

Du willst Ablago im Büro, in der Werkstatt oder in der Praxis nutzen, mit ein paar Leuten? Dann hilft diese Reihenfolge. Die Grundlagen – Sicherung, zweite Person zum Verwalten – stehen unter [Einrichten in fünf Schritten](fuenf-schritte.md); hier geht es um das, was im Betrieb dazukommt.

Fang klein an, **mit einem Vorgang**. Einen ersten Blick hast du nach Minuten, einen guten Eindruck nach Stunden, und oft arbeitet ihr schon nach Tagen damit. Eingangsrechnungen eignen sich am besten. Läuft das, kommt der nächste Vorgang dazu.

## 1. Den Betrieb eintragen

Unter **Werkbank → Einstellungen → [Eigene Organisation](organisation.md)** stellst du die Nutzung auf beruflich und trägst Name und Anschrift ein. Ablago weiß dann, wer „wir“ sind: Es unterscheidet Eingangs- von Ausgangsrechnungen und zeigt Felder, die nur im Betrieb gebraucht werden, etwa Kostenstelle und Umsatzsteuer.

*Hast du beim Einrichten „Für die Arbeit“ oder „Beides“ gewählt, ist die Nutzung schon richtig gestellt. Dann fehlen nur noch Name und Anschrift.*

## 2. Pakete wählen

| Paket | Wofür |
| --- | --- |
| Rechnungen und Bestellungen | Rechnungen ein- und ausgehend, Bestellungen, Lieferscheine |
| Verträge | Miete, Leasing, Wartung, Versicherung, mit Erinnerung an die Kündigung |
| Finanzen | Konten, Kontoauszüge, Steuer |
| Kontierung | Kostenstellen, Kostenträger, Sachkonten für die Übergabe an die Buchhaltung |
| Compliance | Verfahrensdokumentation, Datenschutz und Nachweise zur Einrichtung |

Fahrzeuge oder Haus kommen dazu, wenn ihr einen Fuhrpark oder eigene Räume habt. Lieber mit drei Paketen anfangen als mit zehn: Nachinstallieren geht jederzeit unter **Werkbank → [Pakete](pakete.md)**.

## 3. Rollen anlegen, dann einladen

Neue Benutzer sind **Mitglied** und sehen erst einmal alles. Im Betrieb willst du das meist nicht. Lege deshalb **vor** der Einladung unter **Werkbank → [Benutzer](benutzer.md#rollen)** Rollen an, die euren Aufgaben entsprechen, zum Beispiel *Büro*, *Werkstatt* und *Geschäftsführung*, und gib jeder Person bei der Einladung ihre Rolle.

Wer das Büro vertritt, bekommt dieselbe Rolle. So musst du im Urlaub nichts umstellen.

## 4. Festlegen, wer was sieht

Rechte gelten je Mappentyp, unter **Werkbank → Mappentypen → [Berechtigungen](berechtigungen.md)**. Beginne mit den heiklen: Verträge mit Beschäftigten, Kontoauszüge, Steuer. Dort nimmst du im **Standard** alle Rechte weg und gibst sie mit Regeln den Rollen, die sie brauchen. Für den Anfang reicht oft:

| Rolle | Rechnungen und Bestellungen | Verträge | Finanzen |
| --- | --- | --- | --- |
| Geschäftsführung | alles | alles | alles |
| Büro | anlegen, lesen, bearbeiten | lesen | lesen |
| Werkstatt | lesen | – | – |

Direkt unter den Berechtigungen prüfst du mit dem [Testlauf](berechtigungen.md#testlauf), was eine Person wirklich sieht. Mach das, bevor die erste Einladung hinausgeht.

## 5. Post hereinholen

- **E-Mail:** Ein eigenes Postfach nur für Rechnungen, das Ablago abholt ([Postfächer](postfaecher.md)). Bitte die Lieferanten, dorthin zu schicken.
- **Papier:** Der Scanner im Büro legt in den [Eingangsordner](eingangsordner.md). Mit einem [Ordner je Rolle](eingangsordner.md#ordner-je-rolle) landet die Post gleich bei den Richtigen.
- **E-Rechnungen** (XRechnung, ZUGFeRD) liest Ablago von sich aus. Prüfen und lesbar anzeigen geht mit einem [Zusatzdienst](e-rechnung.md).

Legt fest, wer die neue Post jeden Tag durchsieht. Ohne diese Absprache bleibt sie liegen, mit jedem Programm.

## 6. Aufbewahren und löschen

- **Archivmodus** für Rechnungen und andere Belege: Ablago hält sie bis zum Ende der Frist unveränderbar ([Archivmodus und Aufbewahrung](archiv.md)).
- **Verfahrensdokumentation:** beschreibt, wie Belege bei euch ins System kommen und geschützt sind ([Vorlage](verfahrensdokumentation.md)).
- **Löschkonzept** und **Auskunft** für Daten von Kunden und Beschäftigten ([Löschkonzept](loeschkonzept.md), [Datenschutz](datenschutz.md)).
- **Kopien, die niemand löschen kann:** Ablago sperrt, was über Ablago läuft. Wer den Server verwaltet, kommt an der Sperre vorbei. Haltet deshalb eine Kopie der Sicherungen auf gesperrtem Speicher ([So geht es](sicherung.md#schreibgeschuetzt)).
- **Vier Augen:** Ablago verlangt für das Aufheben einer Frist eine Begründung, aber keine zweite Person. Soll bei euch immer jemand mitentscheiden, legt das als Regel in der Verfahrensdokumentation fest.

Die Vorlagen sind keine Rechts- oder Steuerberatung. Zeig sie einmal deiner Steuerberatung.

## 7. Anmeldung absichern

Schaltet die [Zwei-Faktor-Anmeldung](anmeldeschutz.md#zwei-faktor-anmeldung) ein, zuerst bei allen, die Ablago verwalten. Habt ihr schon eine zentrale Anmeldung, bindest du sie als [Anbieter](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect) an.

## Was Ablago nicht macht

- **Keine Buchhaltung:** Ablago hält Belege und Kontierung bereit, gebucht wird in eurem Programm oder bei der Steuerberatung.
- **Keine Lohnabrechnung und keine Urlaubsplanung.**
- **Keine eigenen Rechnungen schreiben:** Eure Ausgangsrechnungen legst du ab, geschrieben werden sie im gewohnten Programm.

Wie viel Ablago verkraftet, steht unter [Was Ablago verkraftet](verkraftet.md).
