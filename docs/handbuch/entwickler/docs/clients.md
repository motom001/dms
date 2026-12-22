# Clients entwickeln

**Clients** sind Programme, die **außerhalb von Ablago** laufen und mit Ablago sprechen: die App für Homey Pro, später eine Integration für Home Assistant, eine Handy-App, Add-ins fürs Büro. Ablago selbst braucht keinen Client – alles geht im Browser. Ein Client ist ein Zusatz.

## Wo Clients liegen

Alle Clients liegen im Repository [motom001/dms-clients](https://github.com/motom001/dms-clients), jeder in einem **eigenen Ordner direkt unter der Wurzel** (z. B. `homey/`) mit `README.md` und `CHANGELOG.md`. Welche es gibt und welche geplant sind, steht im [README](https://github.com/motom001/dms-clients#readme). Ein neuer Client beginnt wie alles bei Ablago mit einem Issue (Vorlage „Neuer Client“) und dem Status *Backlog*.

Die Regeln im Einzelnen stehen im [CONTRIBUTING von dms-clients](https://github.com/motom001/dms-clients/blob/main/CONTRIBUTING.md) – dort ist ihr einer Ort. Kurz:

- **Nur die API v1** von Ablago ([Schnittstelle](https://help.ablago.app/admin/aktuell/api/)). Fehlt dort etwas, wünsch es dir im Repository `dms` – ein Client baut keine Umwege, greift nie auf Datenbank oder Dateien zu.
- **Engste Schlüssel-Stufe:** „nur Zähler“, „nur lesen“ oder „lesen und schreiben“. Das README des Clients sagt, welche er braucht und warum.
- **Keine Telemetrie, keine Werbung, keine Verbindungen zu Dritten.** Ein Client spricht nur mit der Ablago-Adresse, die jemand einträgt. Ausnahmen nur, wo die Plattform es zwingend verlangt, und dann im README.
- **Je Client README und CHANGELOG**, Version im Format `X.Y.Z`; das Release entsteht nach dem Merge von selbst. Commits mit `git commit -s`.

## Schnittstellen für Clients

Die meisten Anbindungen brauchen nur **Zahlen**, keine Inhalte:

- **Zähler-Endpunkt** `GET /api/v1/ich/zaehler` mit der Schlüssel-Stufe „nur Zähler“ – liefert die Zahlen, die auch die Oberfläche zeigt, ohne Titel, Absender oder Dokumente. Siehe [Zähler-Endpunkt und Schlüssel-Stufen](nach-draussen.md#zaehler-endpunkt).
- **Nach außen melden** – Ablago meldet nicht von sich aus; Clients fragen den Zähler ab. Einen eigenen Webhook gibt es seit #991 nicht mehr, künftig meldet eine Automatisierung (siehe [Nach außen melden](nach-draussen.md#nach-aussen-melden)).

Mehr als Zahlen (Post ablegen, Mappen lesen) geht über die übrigen Endpunkte der API v1 mit einem Schlüssel „nur lesen“ bzw. „lesen und schreiben“.

- **Koppeln per Code** (#1921) – ein Client, der nur die Adresse kennt, fragt einen Code an, die Person bestätigt ihn unter *Mein Konto → Meine Geräte*, und der Client holt seinen Schlüssel ab. Kein Schlüssel zum Abtippen; die Stufe legt Ablago je Gerät fest (`shared/src/geraete.ts` im Repository `dms`, ein neuer Client bringt dort seinen Eintrag mit). Heute für Mailprogramme mit der Stufe „Post einliefern“ und für die iPhone-App mit „lesen und schreiben“ (#2369). Ablauf: [Geräte koppeln](https://help.ablago.app/admin/aktuell/api/#koppeln).

Sätze baut der Client selbst, die Schnittstelle liefert Zahlen: Bei einer Tabelle (`GET /api/v1/mappen/{id}/tabelle/{feld}`) steht in `verborgen` nur, wie viele Zeilen der Schlüssel nicht lesen darf. Zeigt ein Client das, dann wie die Oberfläche mit der Beschriftung des Felds (`label` bzw. `beschriftungen.<sprache>.label`): „Du siehst 3 von 7 Positionen“, nie ein allgemeines „Einträge“ (#1305). Beim Blättern (`von`) zählt jedes Blatt selbst; `gesamt` mitzugeben braucht es dort seit #1265 nicht mehr, ein mitgegebener Wert wird nicht beachtet.

## Gleich in allen Clients

Ein Client soll aussehen und sich bedienen wie Ablago selbst: Name **Ablago**, Begriffe aus dem [Glossar](https://help.ablago.app/benutzer/aktuell/begriffe/) in Du-Form, Wege so, wie man klickt („Klick oben rechts auf deinen Namen → Mein Konto → Schnittstellen → API-Schlüssel“), Symbole aus [Lucide](https://lucide.dev) in denselben Formen wie die Oberfläche, Logo und Farben nur aus dem Ordner `marke/` von [dms-website](https://github.com/motom001/dms-website). Die genauen Namen der Zahlen und Auslöser stehen im CONTRIBUTING von `dms-clients`.

Dazu drei Grundsätze für jeden neuen Client:

- **Erst verstehen, was gebraucht wird, dann zeigen, wie es aussieht, erst dann Technik.** Ein Client beginnt mit den Situationen, in denen jemand ihn braucht, nicht mit der Frage nach dem Werkzeug.
- **Ein Begleiter, keine Kopie.** Die Weboberfläche bleibt der Hauptclient, die Werkbank bleibt im Browser. Ein Client macht, was unterwegs oder auf seiner Plattform besser geht.
- **Gleich in Sprache und Bedeutung, wie die Plattform in der Bedienung**, mit Tipps und Rundgängen, wo sie passen, und einem Erscheinungsbild je Client ([Grundsätze der Bedienung 11–13](https://help.ablago.app/grundsaetze/grundsaetze/#tipps-und-rundgaenge), [Musterkatalog](https://help.ablago.app/grundsaetze/musterkatalog/)).

## Heimnetz und Datenschutz

- Ablago läuft meist im Heimnetz. Ein Client muss mit Adressen wie `http://ablago.home.arpa:8080` umgehen können und sagt verständlich, wenn er Ablago nicht erreicht.
- API-Schlüssel gehören in den sicheren Speicher der Plattform (Schlüsselbund, verschlüsselte Einstellungen), nie in Protokolle.
- Ein Client speichert höchstens, was er zur Anzeige braucht, und sagt im README unter „Datenschutz“, was wo liegt.
- Für alle Beiträge gilt, was unter [Was jeder Beitrag einhält](index.md#was-jeder-beitrag-einhalt) steht – vor allem: Nichts verlässt das Gerät ohne ausdrückliche Zustimmung.
