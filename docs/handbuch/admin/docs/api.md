# Schnittstelle (API)

Andere Programme – ein Scanner, ein Skript, eine Haushalts-App – greifen über die Schnittstelle unter `/api/v1` auf Ablago zu. Sie können Mappen anlegen, lesen, ändern und löschen und Dokumente hoch- und herunterladen.

## API-Beschreibung

Die vollständige Beschreibung im **OpenAPI-Format** (Version 3.1):

- **Lesbar** in jeder Installation unter **Mein Konto → Schnittstellen → API-Schlüssel** (oben rechts auf deinen Namen klicken) über den Link **API-Dokumentation** – passend zur installierten Version.
- **Maschinenlesbar** unter `/api/openapi.json` oder `/api/v1/openapi.json` der eigenen Installation, z. B. `http://<NAS>:8080/api/openapi.json`. Das lässt sich in Werkzeuge wie Swagger UI, Postman oder einen Code-Generator laden. Die genaue Version von Ablago (`info.version`) steht nur darin, wenn du angemeldet bist oder einen API-Schlüssel mitschickst; ohne Anmeldung steht dort `1`, die Version der API.
- Die Beschreibung der aktuellen Version liegt auch hier: [openapi.json](api/openapi.json).

![API-Dokumentation in Ablago](bilder/api-doku.png)

## API-Schlüssel

Jeder Benutzer erzeugt seine Schlüssel selbst unter **Mein Konto → Schnittstellen → API-Schlüssel**, höchstens 50 je Benutzer. Über die Schnittstelle arbeitet jede Person mit ihren **Alltagsrechten**, nie mit Verwaltungsrechten – auch wer Ablago verwaltet und den Schlüssel im Verwaltungsmodus anlegt. Lege für ein Programm am besten einen eigenen Benutzer an (z. B. „Scanner“), melde dich als dieser an und erzeuge den Schlüssel dort.

- **Name** – wofür der Schlüssel ist, z. B. „Scanner Arbeitszimmer“.
- **Recht** (Stufe) – eine von vieren (dazu *Post einliefern* für Mailprogramme, die es nur beim [Koppeln](#koppeln) gibt):
    - *nur lesen* – liest alles, was der Benutzer lesen darf (nur `GET`). Dazu darf er sich merken, welche Tipps und Rundgänge der Benutzer gesehen oder ausgeblendet hat (`POST /api/v1/entdecken/…`) – sonst ändert er nichts.
    - *lesen und schreiben* – liest und ändert alles, was der Benutzer darf.
    - *nur Zähler* – ruft **nur** die [Zahlen](#zaehler) ab (`GET /api/v1/ich/zaehler`): neue Post, Zu erledigen und Überfälliges. Jeder andere Aufruf, auch das [Laufwerk](webdav.md), bekommt `403`. Gedacht für Hausautomatisierung, Wand-Tablets und Anzeigen: Geht der Schlüssel verloren, erfährt jemand höchstens, wie viel Post und Aufgaben der Benutzer hat – keine Titel, Namen oder Inhalte. „Passwörter lesen“ gibt es für diese Stufe nicht.
    - *Betriebszustand* – ruft **nur** den [Betriebszustand](#betriebszustand) ab (`GET /api/v1/betrieb/zustand`): Version von Ablago und der Pakete, Sicherung und Warnungen der Übersicht als Codes. Gedacht für Home Assistant und Monitoring. Anlegen kann ihn nur, wer in der Werkbank etwas verwaltet, und nur mit frischer Anmeldung. Auch er bekommt keine Verwaltungsrechte, nichts ändern und kein Laufwerk.
- **Ablaufdatum** – optional.
- **Passwörter lesen** – eigenes Recht für [Passwortfelder](mappentypen.md#passwortfelder): Nur damit liefert `GET /api/v1/mappen…?passwoerter=anzeigen` sie im Klartext; jeder Abruf steht im Protokoll. Ohne den Parameter steht dort immer nur `{"gesetzt": true, "lesbar": true}`.

Der Schlüssel ist **nur einmal vollständig sichtbar**, direkt nach dem Erzeugen; danach zeigt Ablago nur noch seinen Anfang. Gespeichert wird nur ein Prüfwert. Wer ihn verliert, erzeugt einen neuen und löscht den alten.

Ein Schlüssel hat höchstens die Rechte seines Benutzers. Ist der Benutzer deaktiviert, gilt auch sein Schlüssel nicht mehr.

Die Endpunkte der Gruppe *Werkbank* (Mappentypen anlegen, ändern und löschen; Benutzer und Rollen) gehören zur Verwaltung und gehen **nur in der Oberfläche**: Mit jedem API-Schlüssel antworten sie mit `403`.

## Erster Aufruf

```sh
curl -H "Authorization: Bearer dms_…" http://<NAS>:8080/api/v1/ich
```

Antwortet mit dem Benutzer und dem Recht des Schlüssels.

Eine Mappe anlegen:

```sh
curl -X POST -H "Authorization: Bearer dms_…" -H "Content-Type: application/json" \
  -d '{"typId": "<Id des Mappentyps>", "werte": {"rechnungsnummer": "R-17", "rechnungsdatum": "2026-10-01", "betrag": {"betrag": 49.9, "waehrung": "EUR"}}}' \
  http://<NAS>:8080/api/v1/mappen
```

Die Ids der Mappentypen und die Kennungen ihrer Felder (`key`) liefert `GET /api/v1/typen`.

## Zähler: nur Zahlen, für Hausautomatisierung und Anzeigen { #zaehler }

`GET /api/v1/ich/zaehler` liefert **nur Zahlen** für den Benutzer des Schlüssels, in dessen [Berechtigungen](berechtigungen.md) – ohne Titel, Namen, Absender oder Inhalte. Dafür genügt ein Schlüssel der Stufe *nur Zähler*; *nur lesen* und *lesen und schreiben* dürfen ihn ebenfalls.

```sh
curl -i -H "Authorization: Bearer dms_…" https://dms.example.org/api/v1/ich/zaehler
```

```http
HTTP/1.1 200 OK
ETag: "z42-mJ3x0Qe7Kq9VZ1aB2cD3eF"
Cache-Control: private, no-cache
Content-Type: application/json; charset=utf-8

{"neuePost":2,"zuErledigen":5,"ueberfaellig":1,"stand":42,"geaendert":"2026-11-03T07:15:00.000Z"}
```

| Feld | Bedeutung |
| --- | --- |
| `neuePost` | [Post](https://help.ablago.app/benutzer/aktuell/post/) im Stand *Neu*, deren *An* der Benutzer oder eine seiner Rollen ist oder leer ist – nur Post, die er lesen darf |
| `zuErledigen` | wie **Zu erledigen** in der Ablage: Mappen mit offenen Aufgaben für ihn oder eine seiner Rollen |
| `ueberfaellig` | eigene offene Fristen, Erinnerungen und Aufgaben mit Datum vor heute, auch die der eigenen Rollen |
| `stand` | zählt um eins hoch, sobald sich eine der Zahlen gegenüber dem letzten Abruf geändert hat |
| `geaendert` | wann Ablago diese Änderung bemerkt hat (beim Abruf) |

**Nichts Neues kostet nichts:** Schicke das `ETag` des letzten Abrufs als `If-None-Match` mit. Hat sich nichts geändert, antwortet Ablago mit `304 Not Modified` ohne Inhalt:

```sh
curl -i -H "Authorization: Bearer dms_…" -H 'If-None-Match: "z42-mJ3x0Qe7Kq9VZ1aB2cD3eF"' \
  https://dms.example.org/api/v1/ich/zaehler
# HTTP/1.1 304 Not Modified
```

- Die Zahlen kommen aus demselben Zwischenspeicher wie die Zahlen der Ablage: Auch bei 50.000 Mappen ist ein Abruf meist in wenigen Millisekunden beantwortet. Alle paar Minuten abzufragen (z. B. alle 5 Minuten) ist unbedenklich.
- Der Stand liegt in der Datenbank: Er übersteht einen Neustart. Nach einer [Wiederherstellung](wiederherstellen.md) kann er auf den Stand der Sicherung zurückgehen – vergleiche ihn deshalb nur auf „anders“, nicht auf „größer“.
- Andere Aufrufe mit einem Schlüssel *nur Zähler* bekommen `403` mit dem Hinweis, dass dieser Schlüssel nur die Zahlen abruft.

### Nach außen melden { #nach-aussen-melden }

Ablago meldet geänderte Zahlen nicht von sich aus an eine Adresse – der [Zähler](#zaehler) wird abgefragt. Mit `If-None-Match` kostet „nichts Neues“ praktisch nichts, ein Abstand von wenigen Minuten ist unbedenklich. Soll Ablago selbst etwas nach außen melden, geht das über eine [Automatisierung](automatisierungen.md#nach-aussen) mit der Dann-Karte „URL aufrufen“. Den früheren Zähler-Webhook gibt es nicht mehr (siehe [Änderungen der API](#aenderungen)).

### Mappe ändern, auch gleichzeitig mit anderen { #mappe-aendern }

`PUT /api/v1/mappen/{id}` ändert nur die Felder, die in `werte` stehen; alle anderen bleiben, wie sie gerade gespeichert sind. Schicke deshalb **nur, was du ändern willst** – nicht die ganze Mappe, die du vorher gelesen hast. Sonst setzt du Felder zurück, die inzwischen jemand anderes geändert hat.

Mit `stand` prüft Ablago zusätzlich, ob seit deinem Lesen jemand **dasselbe Feld** geändert hat. `stand` ist der Wert `geaendert` der Mappe aus `GET /api/v1/mappen/{id}`:

```sh
curl -X PUT -H "Authorization: Bearer dms_…" -H "Content-Type: application/json" \
  -d '{"werte": {"betrag": {"betrag": 398, "waehrung": "EUR"}}, "stand": "2026-11-02T16:58:12.345Z"}' \
  http://<NAS>:8080/api/v1/mappen/<Id>
```

- Hat seitdem niemand eines der übergebenen Felder anders geändert, speichert Ablago – auch wenn andere Felder inzwischen geändert wurden; die bleiben.
- Sonst kommt **409** und nichts wird gespeichert. In `details` stehen `stand` (der aktuelle) und `konflikte`: je Feld `feld`, `label`, `deins`, `aktuell` (lesbar), `wert` (der jetzige Wert wie in `werte`; nicht bei Passwörtern), `von`, `name` und `zeit` der letzten Änderung.
- Deinen Wert trotzdem übernehmen: dieselbe Anfrage mit `stand` aus der 409-Antwort. Den anderen Wert behalten: das Feld weglassen.

Ohne `stand` prüft Ablago nichts – es gilt, was du schickst. Bestehende Skripte laufen unverändert weiter; nicht übergebene Felder setzt Ablago nie zurück. „Zuletzt geändert“ (`geaendert`) ist auf die Millisekunde genau und wird bei jedem Speichern größer – vergleiche es als Text, rechne nicht damit.

**Mappentypen** (`PUT /api/v1/typen/{id}`, Werkbank) nehmen ebenfalls `stand` an – den Wert `geaendert` des Mappentyps, so wie du ihn gelesen hast. Hat ihn seitdem jemand anderes gespeichert, kommt **409**, nichts wird überschrieben; dann neu lesen und die eigenen Änderungen noch einmal anwenden. Ohne `stand` gilt wie bisher, was zuletzt gespeichert wird.

!!! note "Namen in der API"
    Die Schnittstelle behält ihre Namen, auch wo die Oberfläche andere Wörter verwendet: `sicht` ist die **Ansicht**, `sicht=eingang` die Liste **Zu erledigen**, `key` die **Kennung** eines Felds, Registers oder Mappentyps, die Feldart `referenz` der **Verweis**, das Register der Art `protokoll` die **Historie** und `mandant` bzw. `haushalt_id` der **Haushalt**.

Die Mappen einer Ansicht liefert `GET /api/v1/mappen?sicht=<Id der Ansicht>` – mit allen Bedingungen der Ansicht. Alle Mappen eines Mappentyps, ohne Bedingungen, gibt es mit `sicht=typ:<Id des Mappentyps>`. Mit `sicht=link&link=…` geht es über einen [Link über Mappentyp und Feldwerte](direktlinks.md). Die Ansichten selbst (Baum, Mappentypen, Bedingungen, gewählte Trefferliste) liefert `GET /api/v1/sichten/definitionen`. Die eigene Abwesenheit liest und setzt `GET`/`PUT /api/v1/konto/abwesenheit`, die eigene tägliche Zusammenfassung (Uhrzeit, Wochentage, Feiertage) `GET`/`PUT /api/v1/konto/zusammenfassung`. Die eigenen Favoriten gibt es mit `sicht=favoriten`; markieren und entfernen mit `PUT` bzw. `DELETE /api/v1/mappen/{id}/favorit`.

Mappentypen haben **mehrere Trefferlisten** (`trefferlisten`, eine mit `standard: true`). Das Feld `trefferliste` gibt es weiter: Es enthält die Spalten der Standardliste, und wer es beim Ändern angibt, ersetzt damit deren Spalten.

Mit `suche=…&volltext=true` sucht `GET /api/v1/mappen` auch im Volltext der Dokumente; die Fundstellen stehen in `ausschnitte` (Treffer zwischen den Steuerzeichen U+0002 und U+0003). Den ganzen Text eines Dokuments liefert `GET /api/v1/dokumente/<Id>/volltext`.

### Weitere Endpunkte

Die API-Dokumentation beschreibt alle Endpunkte mit ihren Parametern. Ein Überblick:

| Wofür | Endpunkte |
| --- | --- |
| **Erweiterte Suche** | `GET /api/v1/mappen?sicht=suche&link=…` mit den Parametern der erweiterten Suche als ein kodierter Wert, z. B. `typ%3Drechnung%26volltext%3DBackofen` |
| **Aufgaben** | `GET /api/v1/aufgaben` (eigene offene), `POST /api/v1/mappen/{id}/aufgaben` (vergeben), `POST /api/v1/aufgaben/{id}/erledigt`, `…/delegieren` und `…/uebernehmen`, mehrere auf einmal mit `POST /api/v1/aufgaben/weitergeben` bzw. `…/aufgaben/erledigt`; Erinnerungen über `…/erinnerungen`. Statt `empfaengerId` geht beim Vergeben und Weitergeben auch `rolle` (Id einer Rolle, zur Wahl stehen die aus `GET /api/v1/aufgaben/rollen`); wer eine bestimmte Aufgabe bekommen kann, sagt `GET /api/v1/aufgaben/{id}/empfaenger`, was von dir bei anderen liegt, `GET /api/v1/aufgaben/bei-anderen`; Aufgaben für eine Rolle tragen in der Antwort `rolle` |
| **Notizen** | `GET`/`POST /api/v1/mappen/{id}/notizen`, `PUT`/`DELETE /api/v1/notizen/{id}` |
| **Hinweise von Paketen** | `PUT`/`DELETE /api/v1/mappen/{id}/hinweise/{schluessel}` mit `{ "text": "…" }` – nur für Pakete mit dem Recht [Hinweise an Mappen setzen](pakete.md#recht-hinweise); gelesen werden sie mit der Mappe (`hinweise` in `GET /api/v1/mappen/{id}`, mit `paketName`) |
| **Historie** einer Mappe | `GET /api/v1/mappen/{id}/historie` |
| **E-Mail** | `POST /api/v1/mappen/{id}/email` versendet eine Mappe mit Dokumenten (zusammen höchstens 50 MB) über deinen Mailserver nach draußen. Das kann jeder Schlüssel mit Schreibrecht – vergib „lesen und schreiben“ deshalb nur an Programme, denen du das zutraust. |
| **Dokumente und Versionen** | `POST /api/v1/mappen/{id}/dokumente` (hochladen), `POST /api/v1/dokumente/{id}/ersetzen` (neue Version), `GET /api/v1/dokumente/{id}/versionen`, ältere Version herunterladen und `…/zurueckholen` |
| **Texterkennung** | `POST /api/v1/dokumente/{id}/texterkennung` stößt sie für ein Dokument (erneut) an; `GET /api/v1/dokumente/{id}/volltext` liefert den Text |
| **Volltext setzen** | `PUT /api/v1/dokumente/{id}/volltext` mit `{ "text": "…" }` (Recht U auf die Mappe) ersetzt den Volltext, z. B. aus einer eigenen Texterkennung; `GET /api/v1/dokumente/{id}/seiten/{nr}/scan?dpi=300` liefert eine Seite als Graustufenbild (PGM) |
| **Umgewandelte Fassung** | `GET /api/v1/dokumente/{id}/fassung` liefert die Fassung (PDF, PNG oder JPEG), die ein Paket aus einer Datei gemacht hat, die Ablago nicht selbst liest (z. B. TIFF); setzen dürfen sie nur Pakete mit dem Recht [Dateien umwandeln](pakete.md#recht-umwandeln) |
| **Geschütztes PDF öffnen** | `POST /api/v1/dokumente/{id}/entsperren` mit `{ "passwort": "…" }`; danach liefert `…/fassung` das PDF ohne Passwort. Merken (`merken`, `name`) und gemerkte probieren (`gemerkte`) geht nur in deiner Anmeldung im Browser oder aus der verbundenen iPhone-App |
| **Eigenes Profil** | `GET`/`PUT /api/v1/konto/profil` (Name, E-Mail, Name der Ablage), `PUT`/`DELETE /api/v1/konto/profilbild`, `GET /api/v1/profilbild/{id}` |

### Post anlegen und zuordnen

Ein Skript, ein Scanner oder Home Assistant legt neue [Post](https://help.ablago.app/benutzer/aktuell/post/) an und lädt die Datei dazu hoch:

```sh
curl -X POST -H "Authorization: Bearer dms_…" -H "Content-Type: application/json" \
  -d '{"betreff": "Scan vom Drucker", "an": "<Id eines Benutzers>"}' \
  http://<NAS>:8080/api/v1/post
curl -X POST -H "Authorization: Bearer dms_…" -H "Content-Type: application/octet-stream" \
  --data-binary @scan.pdf "http://<NAS>:8080/api/v1/mappen/<Id der Post>/dokumente?register=dokumente&name=scan.pdf"
```

Die Post steht dann mit Kanal *API* und Stand *Neu* in **Neue Post**. `POST /api/v1/post/<Id>/zuordnen` mit `{"ziel": "<Id einer Mappe>"}` ordnet sie zu; die Dokumente wandern ins erste Dokumentenregister der Mappe (oder in `register`, mit `kopieren: true` bleiben sie auch in der Post). Seiten, die als [Leerseiten](https://help.ablago.app/benutzer/aktuell/post/#leerseiten) markiert sind, fallen dabei weg – `GET /api/v1/dokumente/<Id>/leerseiten` zeigt sie, `PUT /api/v1/dokumente/<Id>/leerseiten/<Seite>` mit `{"weglassen": false}` behält eine, `"leerseiten": "behalten"` beim Zuordnen alle. Bei Post, die vor 0.41 als E-Mail angelegt wurde, heißt das Dokumentenregister `anhaenge`.

#### Von und An { #post-von-und-an }

Die Felder der Post heißen wie bei Verträgen und Rechnungen: `von` (wer die Post geschickt hat, Text; früher `absender`) und `an` (Id des Benutzers oder der Rolle, für die die Post ist; früher `fuer`). Das frühere Textfeld `an` mit den Adressen einer versendeten E-Mail heißt jetzt `an_adresse`. **Übergang bis 1.0.0:** `absender` und `fuer` nimmt die Schnittstelle beim Schreiben weiter an (`POST /api/v1/post`, `POST /api/v1/post/fotos`, `PUT /api/v1/mappen/{id}`; der neue Name geht vor) und liefert sie beim Lesen einer Post zusätzlich mit demselben Wert. Das Ereignis `post.angelegt` trägt `an` und `fuer`. Links über Mappentyp und Feldwerte verstehen `absender` und `fuer` ebenfalls. Der [Zähler](#zaehler) bleibt, wie er ist.

Gelöschte Mappen liegen im [Papierkorb](papierkorb.md): `GET /api/v1/papierkorb` (eigener), `POST /api/v1/papierkorb/<Id>/wiederherstellen`, `DELETE /api/v1/papierkorb/<Id>` und `DELETE /api/v1/papierkorb` (leeren).

## Betriebszustand: für Home Assistant und Monitoring { #betriebszustand }

`GET /api/v1/betrieb/zustand` sagt, wie es um die Installation steht – **nur Codes und Zahlen**, kein freier Text: keine Fehlermeldungen, Pfade, Adressen oder Namen. Home Assistant zeigt damit das Gerät *Ablago · System*, ein Monitoring-Werkzeug kann darauf Alarm schlagen.

- **Schlüssel:** nur mit der Stufe *Betriebszustand*. Andere Schlüssel bekommen `403`, ebenso jeder andere Aufruf mit diesem Schlüssel und das [Laufwerk](webdav.md).
- **Anlegen:** nur, wer in der Werkbank etwas verwaltet, und nur mit frischer Anmeldung; dazu kommt eine Mail an die Person.
- **Was er sieht:** die Bereiche, die die Person **bei dieser Abfrage** verwaltet. `pakete` nur mit dem Bereich *Pakete*, `sicherung` nur mit dem Bereich *Sicherung* (sonst `null`), `warnungen` nur aus den eigenen Bereichen, wie die [Übersicht](uebersicht.md) der Werkbank. Verwaltet die Person nichts mehr, löscht Ablago ihre Schlüssel „Betriebszustand“; sie werden auch nicht wieder gültig, wenn sie das Recht später zurückbekommt.

```json
{
  "ablago": { "version": "0.349.0" },
  "pakete": [{ "id": "rechnungen", "name": "Rechnungen", "version": "1.4.0", "katalog": "https://katalog.example.org/katalog.json" }],
  "sicherung": { "zustand": "ok", "letzteErfolgreiche": "2026-12-02T03:00:12.000Z" },
  "warnungen": { "kritisch": 0, "warnung": 1, "hinweis": 0, "codes": [{ "code": "mail", "stufe": "warnung", "anzahl": 1 }] }
}
```

| Feld | Bedeutung |
| --- | --- |
| `ablago.version` | installierte Version von Ablago |
| `pakete` | installierte Pakete mit Version; `katalog` ist der Katalog, aus dem das Paket stammt, ohne Query und Zugangsdaten in der Adresse (`null` bei hochgeladenen) |
| `sicherung.zustand` | `ok`, `zu-alt`, `fehlgeschlagen` oder `keine` (noch keine Sicherung oder kein Schlüssel eingerichtet) |
| `sicherung.letzteErfolgreiche` | Ende der letzten erfolgreichen Sicherung |
| `warnungen` | offene Meldungen der Übersicht je Stufe – `kritisch` (rot), `warnung` (gelb), `hinweis`; bewusst akzeptierte zählen nicht. `codes` nennt je Meldung ihren festen Schlüssel (z. B. `sicherung.fehler`, `mail`, `postfach.abgelaufen`) mit Stufe und Anzahl, ohne Id oder Namen dahinter |

**Neue Versionen fragt der Client selbst.** Ablago baut dafür keine Verbindung nach außen auf. Die neueste Version von Ablago steht unter den Releases auf GitHub (`releases/latest` von `motom001/dms`), die eines Pakets im Katalog unter `katalog`. Home Assistant fragt beides höchstens einmal am Tag.

Mit `If-None-Match` und dem `ETag` des letzten Abrufs kommt `304 Not Modified` ohne Inhalt, wie beim [Zähler](#zaehler). Der Betriebszustand liest dieselben Angaben wie die Übersicht der Werkbank; alle paar Minuten abzufragen (z. B. alle 5 Minuten) ist unbedenklich.

## Geräte koppeln: Mailprogramme und die iPhone-App { #koppeln }

Manche Programme bekommen ihren Schlüssel nicht von Hand, sondern über **Koppeln per Code**. Die Person sieht dabei nie einen Schlüssel, und die Stufe wählt Ablago:

| `art` | Gerät | Stufe |
| --- | --- | --- |
| `thunderbird` | Thunderbird-Erweiterung „An Ablago“ | *Post einliefern* |
| `iphone` | Ablago-App für iPhone und iPad | *lesen und schreiben*, ohne „Passwörter lesen“; Erlauben braucht eine frische Anmeldung |

So läuft es ab:

1. Das Gerät fragt ohne Anmeldung einen Code an: `POST /api/v1/geraete/koppeln` mit `{"art": "thunderbird"}`. Antwort `201` mit `code` (zum Anzeigen, z. B. `K7PX-3MNA`), `abholen` (geheim, bleibt im Gerät), `gueltigBis` und `intervall`.
2. Die Person gibt den Code in Ablago unter **Mein Konto → Meine Geräte → Neues Gerät verbinden** ein und erlaubt.
3. Das Gerät fragt alle `intervall` Sekunden `POST /api/v1/geraete/koppeln/abholen` mit `{"abholen": "…"}`: `202` (wartet), `403` (abgelehnt) oder `200` mit dem Schlüssel – genau einmal, danach `410`.

**Mit QR-Code** (iPhone-App) tippt niemand einen Code ab: Der QR-Code unter *Meine Geräte* enthält `ablago://verbinden?adresse=…&einladung=…`. Das Gerät schickt bei Schritt 1 zusätzlich `einladung` und sein Modell als `name` (z. B. `iPhone 17 Pro`; anderen Text ersetzt Ablago durch `iPhone`). Die Antwort enthält dann `vergleich`, eine zweistellige Zahl zum Anzeigen; im Browser fragt Ablago mit derselben Zahl *Ist das dein iPhone?* Eine Einladung gilt 10 Minuten für genau ein Gerät (`409` für ein zweites, `410` abgelaufen oder entschieden). Die frische Anmeldung verlangt Ablago hier schon vor dem QR-Code. Fehlt `vergleich` in der Antwort, kennt dieses Ablago Einladungen noch nicht: `code` anzeigen wie oben.

Der Code gilt 10 Minuten und wird mit der Entscheidung verbraucht. Je Person sind 5 falsche Codes in 10 Minuten möglich, je IP-Bereich 10 Anfragen. Für jedes neue Gerät bekommt die Person eine Mail.

Der Schlüssel hat die Stufe **Post einliefern** (`einliefern`): Er darf nur `POST /api/v1/post/maildatei?name=…` (rohe `.eml` oder `.msg` als Body, wie eine in *Neue Post* gezogene Mail) und `GET /api/v1/post/maildatei/{id}` (liegt die eigene Post noch in *Neue Post*, Pfad dorthin). Alles andere, auch das Laufwerk, bekommt `403`. Höchstens 100 Mails in 10 Minuten je Schlüssel (`429`). Ändern lässt sich ein solcher Schlüssel nicht; die Person trennt das Gerät unter *Meine Geräte* und verbindet es neu.

## Änderungen der API { #aenderungen }

Hier steht, was sich an der API v1 so geändert hat, dass bestehende Programme es merken. Neue Felder und neue Aufrufe stehen nur in der [API-Beschreibung](#api-beschreibung).

| Seit | Änderung | Was tun? |
| --- | --- | --- |
| #2244 (Aufgaben für eine Rolle) | **`an` an der Post kann die Id einer Rolle sein,** und `GET /api/v1/aufgaben` liefert auch die offenen Aufgaben der eigenen [Rollen](aufgaben.md#aufgabe-fuer-eine-rolle): `empfaengerId` ist dann leer, `rolle` nennt die Rolle. Erledigt jemand eine solche Aufgabe, die schon erledigt ist, kommt **200** mit `hinweis` (wer und wann). Das Ereignis `post.angelegt` trägt bei einer Rolle `rolle`, `an` ist dann `null`. Ohne eigene Rollen als Empfänger ändert sich nichts. | Wer `an` als Benutzer auflöst oder bei Aufgaben immer einen Empfänger erwartet, prüft auf `rolle`. |
| #1307 (Tipps und Rundgänge) | **Gesehen und ausgeblendet gehen mit „nur lesen“.** `POST /api/v1/entdecken/tipps/{schluessel}` und `POST /api/v1/entdecken/rundgaenge/{schluessel}` nehmen jetzt auch einen Schlüssel der Stufe *nur lesen*; sie setzen nur Merker der eigenen Person. *nur Zähler* bekommt weiter `403`, in einer Vertretung wird weiter nichts gemerkt. | Nichts. Eine App mit Leseschlüssel kann gesehene Tipps jetzt selbst melden, damit sie im Browser nicht wiederkommen. |
| #1303 (Anlagen wandern mit) | **Bisherige Anlagen wandern beim Teilen mit Anlagen mit.** `POST /api/v1/dokumente/{id}/seiten` mit `anlagen` an einem Dokument in Post, das schon Anlagen hat, hängt diese in der neuen Post des ersten Teils als Anlage 1 … n an das Dokument (dieselben Dokumente, Reihenfolge und Namen bleiben); die neuen Anlagen folgen dahinter. Bisher blieben sie in der Ausgangspost am Original. Bisherige und neue zusammen höchstens 99, sonst **422**. Ohne `anlagen` (nur `teile`) ändert sich nichts. | Programme wie der Paket-Läufer, die nach dem Teilen Anlagen in der Ausgangspost erwarten, lesen sie in der neuen Post (`posten[0]`). |
| #1067 | `openapi.json` nennt die genaue Version von Ablago in `info.version` nur mit Anmeldung oder API-Schlüssel; ohne steht dort `1`. Ein Schlüssel „nur Zähler“ bekommt dort 403. | Wer die Version braucht: `GET /api/v1/openapi.json` mit `Authorization: Bearer dms_…`. |
| #998 (Anlagen) | **Dokumente können Anlagen haben.** Am Dokument stehen `anlageZu` und `anlageNr`; neu sind `GET/POST/PUT /api/v1/dokumente/{id}/anlagen` und `PUT/DELETE …/anlagen/{anlage}`. Merken werden es Programme nur, wenn es Anlagen gibt: Eine Anlage wandert mit ihrem Hauptdokument – `POST /api/v1/post/{id}/zuordnen` nimmt die Anlagen gewählter Dokumente mit und lehnt eine Anlage ohne ihr Hauptdokument ab (**422**); `DELETE /api/v1/dokumente/{id}` legt die Anlagen mit in den Papierkorb, Wiederherstellen bringt sie zurück. E-Mail einer oder mehrerer Mappen hängt hinter jedem gewählten Dokument seine Anlagen an (`mitAnlagen`, Vorgabe `true`). Erkennung, Klassifizieren und Abgleich übergehen Anlagen. Im Vollexport hat `daten/dokumente.csv` am Ende die Spalten `anlage_zu` und `anlage_nr`. | Wer nur das gewählte Dokument versenden will, schickt `"mitAnlagen": false`. Skripte, die Dokumente einzeln zuordnen, wählen das Hauptdokument (oder lösen die Anlage vorher). |
| #999 (E-Mail-Postfach) | **Eine E-Mail ist genau eine Post.** Pakete bekommen beim Teilen einer Post mit Kanal *E-Mail* (`POST /api/v1/dokumente/{id}/seiten` mit `teile` oder `anlagen`) **409** – Trennblätter gelten im Postfach nicht. Die abgeholte E-Mail selbst trägt `originalEmail: true` und hängt als letzte Anlage am letzten Anhang (ohne Anhänge ist sie das Hauptdokument); `eingangNr` nennt die Reihenfolge der Anhänge in der E-Mail. Zuordnen, E-Mail-Versand und Herunterladen „mit Anlagen“ nehmen sie mit; `"originalEmail": false` lässt sie weg (beim Zuordnen bleibt sie dann als eigenes Dokument in der Post). Erkennung, Klassifizieren und Abgleich übergehen die Original-E-Mail. Im Vollexport hat `daten/dokumente.csv` am Ende zusätzlich `eingang_nr` und `original_email`. | Pakete, die Post teilen, lassen den Kanal *E-Mail* aus. Skripte, die alle Dokumente einer Post lesen, überspringen bei Bedarf `originalEmail`. |
| #997 (Leerseiten) | **Zuordnen lässt markierte Leerseiten weg.** Hat ein Paket wie *Leerseiten* Seiten eines Dokuments in Post als leer markiert (`leerseiten` am Dokument, `GET /api/v1/dokumente/{id}/leerseiten`), entsteht beim `POST /api/v1/post/{id}/zuordnen` das Dokument in der Mappe ohne diese Seiten – als neue Version, das Original bleibt als frühere; die Antwort nennt `leerseiten` (Anzahl). Beim automatischen Zuordnen nie. Ohne installiertes Paket ändert sich nichts. | Sollen alle Seiten bleiben, `"leerseiten": "behalten"` mitschicken. |
| #991 (Webhooks ausgebaut) | **Den Zähler-Webhook gibt es nicht mehr.** Ablago meldet geänderte Zahlen nicht mehr selbst an eine Adresse: Die Webhooks unter Mein Konto (`/api/konto/webhooks`) und die freigegebenen Ziele unter Werkbank → Webhooks (`/api/werkbank/webhooks`) sind entfallen, eingetragene Webhooks hat Ablago beim Update still entfernt. `GET /api/v1/ich/zaehler` bleibt unverändert, auch mit `ETag` und `304`. Nach außen melden geht künftig über Automatisierungen (Dann-Karte „URL aufrufen“). | Wer bisher Webhooks empfangen hat, fragt den [Zähler](#zaehler) in einem festen Abstand ab. |
| #1042 (Post: von und an) | **Die Felder der Post heißen `von` und `an`** statt `absender` und `fuer`; das frühere `an` (Adressen einer versendeten E-Mail) heißt `an_adresse`. Bis 1.0.0 gelten `absender` und `fuer` beim Schreiben weiter und kommen beim Lesen einer Post mit (siehe [Von und An](#post-von-und-an)); `an` mit einer Adresse geht nicht mehr – dort steht jetzt der Verweis. | Skripte und Apps (z. B. die Homey-App) schreiben und lesen `von` und `an`, für Adressen `an_adresse`. Bis 1.0.0 umstellen. |
| #1050 (zusammengesetzte Felder) | **Neue Feldart `zusammengesetzt`, nur zum Lesen.** Am Feld steht `vorlage` (Platzhalter wie `titelVorlage`); in `werte` steht ein Schlüssel ohne Sprache, Verweise darin als Mappen-Id (den Text baut man aus `vorlage`, den Werten und `bezuege`). Gesendete Werte für dieses Feld übergeht Ablago und setzt es aus seinen Teilen. Ist es eindeutig, kommt bei Doppelung **422**, die Meldung steht in `details.felder` am ersten beteiligten Feld. Ändert man die Vorlage über `PUT /api/v1/typen/{id}` und hätten danach mehrere Mappen dieselbe Kombination, kommt **409** mit `details.zusammengesetzt` – mit `doppelteBestaetigt: true` speichert Ablago trotzdem. | Wer Feldarten fest aufzählt (z. B. in einem JSON-Schema), nimmt `zusammengesetzt` dazu; Skripte schicken das Feld nicht mit. |
| #1034 (berechnete Felder) | **Berechnete Felder schreibt nur ihr Paket.** Felder mit `berechnetVon` (am Feld in `GET /api/v1/typen`) ändert über `POST`/`PUT /api/v1/mappen` nur das Paket, das sie berechnet; jeder andere Schlüssel bekommt **400** mit dem Namen des Pakets und in `details.berechnet` je Feld `feld`, `label`, `paket` und `paketName`. Unverändert mitgeschickte Werte stören nicht. Neu an der Mappe: `hinweise` (Hinweise von Paketen); am Mappentyp beim Lesen `berechnung` (je Paket Name und ob es noch rechnet). `berechnetVon: null` beim Ändern eines Mappentyps gibt ein Feld wieder frei. | Skripte schicken nur, was sie ändern wollen (siehe [Mappe ändern](#mappe-aendern)) und lassen berechnete Felder weg. |
| #1084 (Kennungen) | **Mappentypen aus Paketen heißen `paket:schluessel`** statt `<paket>_<schluessel>`, z. B. `basis:person` statt `basis_person` – in `schluessel` der Mappentypen (`GET /api/v1/typen`), in Links (`/ablage/link?typ=…`), in der erweiterten Suche (`typ=`) und im Vollexport (Datei `daten/basis.person.csv`). Neu am Mappentyp: `paket` (Id des Pakets, fehlt bei eigenen Typen). Bestehende Kennungen hat Ablago beim Update umgestellt; eigene Mappentypen behalten ihre Kennung. Paket-Ids dürfen jetzt bis 40 Zeichen und einen Punkt haben (`texterkennung.fra`), Kennungen bis 60 Zeichen; Pakete nennen ihren `herausgeber`. | Wer Mappentypen über die Kennung sucht, nimmt die neue Form (oder die Id). Gespeicherte Links und Lesezeichen mit `typ=basis_…` neu anlegen bzw. auf `basis:…` ändern – sie finden den Mappentyp sonst nur noch über seinen Namen. |
| #902 (Ankündigung) | **Mit Ablago 1.0.0 entfallen drei Übergänge für alte Pakete:** `PUT /api/v1/sicherungen/{name}/extern` (veraltet seit 0.158.1), das Ereignis `texterkennung.fertig` (heißt seit 0.133.0 `volltext.fertig`) und der Verweis `dms:ablageort` (seit 0.212 `basis:ablageort`). | Pakete melden die Kopie außer Haus als `extern` in der Antwort auf `sicherung.fertig`, abonnieren `volltext.fertig` und verweisen auf `basis:ablageort`. |
| #939 (Fundstellen) | **Fundstellen aus Paketen nur noch aus dem Dokument.** In `POST /api/v1/typen/{id}/vorschlaege` ist `fundstelle` eines Werts, den ein Paket geliefert hat, jetzt leer, wenn der Ausschnitt nicht wörtlich im Dokument steht. Neu daneben `stelle` (Dokument, Seite, Rahmen). Neuer Aufruf `POST /api/v1/klassifizieren` für „Wohin gehört das?“. | Nichts, wenn eine leere `fundstelle` erlaubt ist. Wer Rahmen zeichnet, kann `stelle` nehmen, statt selbst zu suchen. |
| #725 (Navigation verschlankt) | **„Anstehend“ gibt es nicht mehr.** `GET /api/v1/anstehend` ist entfallen; der [Zähler](#zaehler) und die damaligen Webhooks liefern kein Feld `anstehend` mehr. Erinnerungen an Fristen kommen über Automatisierungen zum richtigen Zeitpunkt als Aufgabe – sie stehen dann in `zuErledigen` bzw. `GET /api/v1/aufgaben`. | Statt `anstehend` `zuErledigen` oder `ueberfaellig` anzeigen. Wer die Zahlen streng prüft (z. B. ein JSON-Schema mit `required`), entfernt `anstehend`. |

## Regeln

- Schlüssel gelten nur unter `/api/v1`, nicht an den internen Adressen der Oberfläche. Ein Schlüssel *nur Zähler* gilt nur für `GET /api/v1/ich/zaehler`.
- Es gelten dieselben Prüfungen wie in der Oberfläche: Pflichtfelder, eindeutige Werte, geschützte Felder der Benutzer-Mappen – und die [Berechtigungen](berechtigungen.md) des Benutzers, dem der Schlüssel gehört. Mappen, die er nicht lesen darf, liefert die Schnittstelle nicht; Passwörter nur mit dem Recht „Passwörter sehen“.
- Benutzer wählt man auch über die Schnittstelle nur aus denen, deren Benutzer-Mappe man sehen darf (Verantwortlich, Aufgaben, Vertreter). Wie man so ein Programm sauber abgrenzt, zeigt das Beispiel [Ein Programm, das nur Rechnungen sieht](berechtigungen.md#beispiel-ein-programm-das-nur-rechnungen-sieht).
- Im aktiven [Wartungsmodus](wartungsmodus.md) antwortet die Schnittstelle mit `503` und `Retry-After` (Sekunden bis zum erwarteten Ende).
- Fehler kommen als JSON mit einer deutschen Meldung in `fehler`; bei ungültigen Eingaben (422) steht in `details` das Prüfergebnis je Feld.
- Passwortfelder setzt man mit einem Text oder `{"neu": "…"}`, entfernt sie mit `null` und lässt sie unverändert, indem man sie weglässt.
- Die Kennungen der Felder ändern sich nie (siehe [Mappentypen](mappentypen.md#die-kennung)) – Skripte, die mit ihnen arbeiten, bleiben gültig, auch wenn Bezeichnungen umbenannt werden.
