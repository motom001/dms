# Interface (API) {#schnittstelle-api}

Other programs – a scanner, a script, a household app – access Ablago via the interface under `/api/v1`. They can create, read, change and delete folders and upload and download documents.

## API description {#api-beschreibung}

The complete description in **OpenAPI format** (version 3.1):

- **Readable** in every installation under **My account → Connections → API keys** (click your name at the top right) via the link **API documentation** – matching the installed version.
- **Machine-readable** under `/api/openapi.json` or `/api/v1/openapi.json` of your own installation, e.g. `http://<NAS>:8080/api/openapi.json`. This can be loaded into tools such as Swagger UI, Postman or a code generator. The exact Ablago version (`info.version`) is only included when you are signed in or send an API key; without, it says `1`, the API version.
- The description of the current version is also here: [openapi.json](api/openapi.json).

![API documentation in Ablago](bilder/api-doku.png)

## API keys {#api-schlussel}

Every user creates their keys themselves under **My account → Connections → API keys**, at most 50 per user. Via the interface every person works with their **everyday permissions**, never with administration permissions – even someone who manages Ablago and creates the key in administration mode. Best create a user of its own for a program (e.g. "Scanner"), sign in as that user and create the key there.

- **Name** – what the key is for, e.g. "Scanner study".
- **Permission** (level) – one of four (plus *Deliver post* for email programs, which only exists through [pairing](#koppeln)):
    - *read only* – reads everything the user may read (only `GET`). It may also record which tips and tours the user has seen or hidden (`POST /api/v1/entdecken/…`) – it changes nothing else.
    - *read and write* – reads and changes everything the user may.
    - *counters only* – **only** retrieves the [numbers](#zaehler) (`GET /api/v1/ich/zaehler`): new post, To do and overdue items. Every other call, including the [drive](webdav.md), gets `403`. Intended for home automation, wall tablets and displays: if the key gets lost, someone learns at most how much post and how many tasks the user has – no titles, names or content. "Read passwords" doesn't exist for this level.
    - *system status* – **only** retrieves the [system status](#betriebszustand) (`GET /api/v1/betrieb/zustand`): version of Ablago and the packages, backup and the overview's warnings as codes. Intended for Home Assistant and monitoring. Only someone who manages something in the Workbench can create it, and only with a fresh sign-in. It gets no administration rights either, changes nothing and has no drive.
- **Expiry date** – optional.
- **Read passwords** – a permission of its own for [password fields](mappentypen.md#passwortfelder): only with it does `GET /api/v1/mappen…?passwoerter=anzeigen` return them in plain text; every retrieval is in the log. Without the parameter, it always only says `{"gesetzt": true, "lesbar": true}` there.

The key is **only visible in full once**, directly after creating it; afterwards Ablago only shows its beginning. Only a checksum is stored. Whoever loses it creates a new one and deletes the old one.

A key has at most the permissions of its user. If the user is deactivated, their key no longer applies either.

The endpoints of the group *Werkbank* (create, change and delete folder types; users and roles) belong to administration and work **only in the interface**: with any API key they answer with `403`.

## First call {#erster-aufruf}

```sh
curl -H "Authorization: Bearer dms_…" http://<NAS>:8080/api/v1/ich
```

Answers with the user and the key's permission.

Creating a folder:

```sh
curl -X POST -H "Authorization: Bearer dms_…" -H "Content-Type: application/json" \
  -d '{"typId": "<id of the folder type>", "werte": {"rechnungsnummer": "R-17", "rechnungsdatum": "2026-10-01", "betrag": {"betrag": 49.9, "waehrung": "EUR"}}}' \
  http://<NAS>:8080/api/v1/mappen
```

The ids of the folder types and the identifiers of their fields (`key`) are returned by `GET /api/v1/typen`.

## Counters: numbers only, for home automation and displays { #zaehler }

`GET /api/v1/ich/zaehler` returns **numbers only** for the key's user, within their [permissions](berechtigungen.md) – without titles, names, senders or content. A key of level *counters only* is enough for this; *read only* and *read and write* may use it too.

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

| Field | Meaning |
| --- | --- |
| `neuePost` | [post](https://help.ablago.app/benutzer/aktuell/en/post/) in the status *New* whose *To* is the user, one of their roles or empty – only post they may read |
| `zuErledigen` | like **To do** in the Library: folders with open tasks for them or one of their roles |
| `ueberfaellig` | own open deadlines, reminders and tasks with a date before today, including those of their roles |
| `stand` | counts up by one as soon as one of the numbers has changed compared with the last retrieval |
| `geaendert` | when Ablago noticed this change (on retrieval) |

**Nothing new costs nothing:** send the `ETag` of the last retrieval as `If-None-Match`. If nothing has changed, Ablago answers with `304 Not Modified` without content:

```sh
curl -i -H "Authorization: Bearer dms_…" -H 'If-None-Match: "z42-mJ3x0Qe7Kq9VZ1aB2cD3eF"' \
  https://dms.example.org/api/v1/ich/zaehler
# HTTP/1.1 304 Not Modified
```

- The numbers come from the same cache as the numbers in the Library: even with 50,000 folders a retrieval is usually answered within a few milliseconds. Asking every few minutes (e.g. every 5 minutes) is harmless.
- The counter state is in the database: it survives a restart. After a [restore](wiederherstellen.md) it can go back to the state of the backup – so only compare it for "different", not for "greater".
- Other calls with a *counters only* key get `403` with the notice that this key only retrieves the numbers.

### Reporting to the outside { #nach-aussen-melden }

Ablago does not report changed numbers to an address on its own – the [counter](#zaehler) is queried. With `If-None-Match`, "nothing new" costs practically nothing; an interval of a few minutes is fine. If Ablago itself should report something to the outside, this is done via an [automation](automatisierungen.md#nach-aussen) with the Then card "Call URL". The former counter webhook no longer exists (see [API changes](#aenderungen)).

### Changing a folder, also at the same time as others { #mappe-aendern }

`PUT /api/v1/mappen/{id}` only changes the fields that are in `werte`; all others stay as they are currently saved. So send **only what you want to change** – not the whole folder you read before. Otherwise you reset fields that someone else has changed in the meantime.

With `stand`, Ablago additionally checks whether someone has changed **the same field** since you read it. `stand` is the folder's value `geaendert` from `GET /api/v1/mappen/{id}`:

```sh
curl -X PUT -H "Authorization: Bearer dms_…" -H "Content-Type: application/json" \
  -d '{"werte": {"betrag": {"betrag": 398, "waehrung": "EUR"}}, "stand": "2026-11-02T16:58:12.345Z"}' \
  http://<NAS>:8080/api/v1/mappen/<id>
```

- If nobody has changed one of the fields passed differently since then, Ablago saves – even if other fields were changed in the meantime; those stay.
- Otherwise **409** comes and nothing is saved. `details` contains `stand` (the current one) and `konflikte`: per field `feld`, `label`, `deins`, `aktuell` (readable), `wert` (the current value as in `werte`; not for passwords), `von`, `name` and `zeit` of the last change.
- To apply your value anyway: the same request with `stand` from the 409 answer. To keep the other value: leave the field out.

Without `stand`, Ablago checks nothing – what you send applies. Existing scripts keep running unchanged; Ablago never resets fields that weren't passed. "Last changed" (`geaendert`) is accurate to the millisecond and becomes greater with every save – compare it as text, don't calculate with it.

**Folder types** (`PUT /api/v1/typen/{id}`, Workbench) also accept `stand` – the folder type's `geaendert` value as you read it. If someone else has saved it since then, **409** comes and nothing is overwritten; read it again and apply your changes once more. Without `stand`, whatever is saved last applies, as before.

!!! note "Names in the API"
    The interface keeps its names, even where the interface on screen uses other words: `sicht` is the **view**, `sicht=eingang` the list **To do**, `key` the **identifier** of a field, tab or folder type, the field kind `referenz` the **link**, the tab of kind `protokoll` the **history** and `mandant` or `haushalt_id` the **household**. The API names stay German in every language.

The folders of a view are returned by `GET /api/v1/mappen?sicht=<id of the view>` – with all the view's conditions. All folders of a folder type, without conditions, are available with `sicht=typ:<id of the folder type>`. With `sicht=link&link=…` it works via a [link by folder type and field values](direktlinks.md). The views themselves (tree, folder types, conditions, chosen result list) are returned by `GET /api/v1/sichten/definitionen`. Your own absence is read and set by `GET`/`PUT /api/v1/konto/abwesenheit`, your own daily summary (time, weekdays, public holidays) by `GET`/`PUT /api/v1/konto/zusammenfassung`. Your own favourites are available with `sicht=favoriten`; mark and remove with `PUT` or `DELETE /api/v1/mappen/{id}/favorit`.

Folder types have **several result lists** (`trefferlisten`, one with `standard: true`). The field `trefferliste` still exists: it contains the columns of the default list, and whoever passes it when changing replaces its columns with it.

With `suche=…&volltext=true`, `GET /api/v1/mappen` also searches the documents' full text; the matches are in `ausschnitte` (hits between the control characters U+0002 and U+0003). The whole text of a document is returned by `GET /api/v1/dokumente/<id>/volltext`.

### Further endpoints {#weitere-endpunkte}

The API documentation describes all endpoints with their parameters. An overview:

| What for | Endpoints |
| --- | --- |
| **Advanced search** | `GET /api/v1/mappen?sicht=suche&link=…` with the parameters of the advanced search as one encoded value, e.g. `typ%3Drechnung%26volltext%3DBackofen` |
| **Tasks** | `GET /api/v1/aufgaben` (own open ones), `POST /api/v1/mappen/{id}/aufgaben` (assign), `POST /api/v1/aufgaben/{id}/erledigt`, `…/delegieren` and `…/uebernehmen`, several at once with `POST /api/v1/aufgaben/weitergeben` or `…/aufgaben/erledigt`; reminders via `…/erinnerungen`. Instead of `empfaengerId`, assigning and passing on also take `rolle` (id of a role; the ones to choose from come from `GET /api/v1/aufgaben/rollen`); `GET /api/v1/aufgaben/{id}/empfaenger` says who can get a given task, `GET /api/v1/aufgaben/bei-anderen` which of yours lie with others; tasks for a role carry `rolle` in the response |
| **Notes** | `GET`/`POST /api/v1/mappen/{id}/notizen`, `PUT`/`DELETE /api/v1/notizen/{id}` |
| **Notes from packages** | `PUT`/`DELETE /api/v1/mappen/{id}/hinweise/{schluessel}` with `{ "text": "…" }` – only for packages with the right [Set notes on folders](pakete.md#recht-hinweise); they are read with the folder (`hinweise` in `GET /api/v1/mappen/{id}`, with `paketName`) |
| **History** of a folder | `GET /api/v1/mappen/{id}/historie` |
| **Email** | `POST /api/v1/mappen/{id}/email` sends a folder with documents (together at most 50 MB) out via your mail server. Every key with write permission can do this – so only give "read and write" to programs you trust with that. |
| **Documents and versions** | `POST /api/v1/mappen/{id}/dokumente` (upload), `POST /api/v1/dokumente/{id}/ersetzen` (new version), `GET /api/v1/dokumente/{id}/versionen`, download an older version and `…/zurueckholen` |
| **Text recognition** | `POST /api/v1/dokumente/{id}/texterkennung` starts it (again) for a document; `GET /api/v1/dokumente/{id}/volltext` returns the text |
| **Setting full text** | `PUT /api/v1/dokumente/{id}/volltext` with `{ "text": "…" }` (permission U on the folder) replaces the full text, e.g. from your own text recognition; `GET /api/v1/dokumente/{id}/seiten/{nr}/scan?dpi=300` returns a page as a greyscale image (PGM) |
| **Converted version** | `GET /api/v1/dokumente/{id}/fassung` returns the version (PDF, PNG or JPEG) that a package made from a file Ablago doesn't read itself (e.g. TIFF); only packages with the permission [Convert files](pakete.md#recht-umwandeln) may set it |
| **Open a protected PDF** | `POST /api/v1/dokumente/{id}/entsperren` with `{ "passwort": "…" }`; afterwards `…/fassung` returns the PDF without a password. Remembering the password (`merken`, `name`) and trying remembered ones (`gemerkte`) only works in your own sign-in in the browser or from the connected iPhone app |
| **Your own profile** | `GET`/`PUT /api/v1/konto/profil` (name, e-mail address, name of the library), `PUT`/`DELETE /api/v1/konto/profilbild`, `GET /api/v1/profilbild/{id}` |

### Creating and assigning post {#post-anlegen-und-zuordnen}

A script, a scanner or Home Assistant creates new [post](https://help.ablago.app/benutzer/aktuell/en/post/) and uploads the file for it:

```sh
curl -X POST -H "Authorization: Bearer dms_…" -H "Content-Type: application/json" \
  -d '{"betreff": "Scan from the printer", "an": "<id of a user>"}' \
  http://<NAS>:8080/api/v1/post
curl -X POST -H "Authorization: Bearer dms_…" -H "Content-Type: application/octet-stream" \
  --data-binary @scan.pdf "http://<NAS>:8080/api/v1/mappen/<id of the post>/dokumente?register=dokumente&name=scan.pdf"
```

The post is then in **New post** with channel *API* and status *New*. `POST /api/v1/post/<id>/zuordnen` with `{"ziel": "<id of a folder>"}` assigns it; the documents move into the folder's first documents tab (or into `register`; with `kopieren: true` they also stay in the post). Pages marked as [blank pages](https://help.ablago.app/benutzer/aktuell/post/#leerseiten) are left out – `GET /api/v1/dokumente/<id>/leerseiten` shows them, `PUT /api/v1/dokumente/<id>/leerseiten/<page>` with `{"weglassen": false}` keeps one, `"leerseiten": "behalten"` when assigning keeps all. For post created as an email before 0.41, the documents tab is called `anhaenge`.

#### From and To { #post-von-und-an }

The fields of post are called the same as on contracts and invoices: `von` (who sent the post, text; formerly `absender`) and `an` (id of the user or role the post is for; formerly `fuer`). The former text field `an` with the addresses of a sent email is now called `an_adresse`. **Transition until 1.0.0:** the interface still accepts `absender` and `fuer` when writing (`POST /api/v1/post`, `POST /api/v1/post/fotos`, `PUT /api/v1/mappen/{id}`; the new name takes precedence) and returns them in addition with the same value when reading a post. The event `post.angelegt` carries `an` and `fuer`. Links via folder type and field values also understand `absender` and `fuer`. The [counter](#zaehler) stays as it is.

Deleted folders are in the [Bin](papierkorb.md): `GET /api/v1/papierkorb` (own), `POST /api/v1/papierkorb/<id>/wiederherstellen`, `DELETE /api/v1/papierkorb/<id>` and `DELETE /api/v1/papierkorb` (empty).

## System status: for Home Assistant and monitoring { #betriebszustand }

`GET /api/v1/betrieb/zustand` tells how the installation is doing – **codes and numbers only**, no free text: no error messages, paths, addresses or names. Home Assistant shows the device *Ablago · System* with it; a monitoring tool can raise an alarm on it.

- **Key:** only with the level *system status*. Other keys get `403`, as does every other call with this key and the [drive](webdav.md).
- **Creating:** only someone who manages something in the Workbench, and only with a fresh sign-in; the person also gets an email.
- **What it sees:** the areas the person manages **at the time of the request**. `pakete` only with the area *Packages*, `sicherung` only with the area *Backup* (otherwise `null`), `warnungen` only from their own areas, like the Workbench [overview](uebersicht.md). If the person no longer manages anything, Ablago deletes their *system status* keys; they do not become valid again if the person gets the right back later.

```json
{
  "ablago": { "version": "0.349.0" },
  "pakete": [{ "id": "rechnungen", "name": "Rechnungen", "version": "1.4.0", "katalog": "https://katalog.example.org/katalog.json" }],
  "sicherung": { "zustand": "ok", "letzteErfolgreiche": "2026-12-02T03:00:12.000Z" },
  "warnungen": { "kritisch": 0, "warnung": 1, "hinweis": 0, "codes": [{ "code": "mail", "stufe": "warnung", "anzahl": 1 }] }
}
```

| Field | Meaning |
| --- | --- |
| `ablago.version` | installed version of Ablago |
| `pakete` | installed packages with version; `katalog` is the catalogue the package came from, without query and credentials in the address (`null` for uploaded ones) |
| `sicherung.zustand` | `ok`, `zu-alt` (too old), `fehlgeschlagen` (failed) or `keine` (no backup yet or no key set up) |
| `sicherung.letzteErfolgreiche` | end of the last successful backup |
| `warnungen` | open messages of the overview per level – `kritisch` (red), `warnung` (yellow), `hinweis`; deliberately accepted ones do not count. `codes` names each message's fixed key (e.g. `sicherung.fehler`, `mail`, `postfach.abgelaufen`) with level and count, without the id or name behind it |

**The client checks for new versions itself.** Ablago makes no outbound connection for this. Ablago's newest version is in the releases on GitHub (`releases/latest` of `motom001/dms`), a package's in the catalogue under `katalog`. Home Assistant checks both at most once a day.

With `If-None-Match` and the `ETag` of the last request you get `304 Not Modified` without content, as with the [counters](#zaehler). The system status reads the same data as the Workbench overview; querying every few minutes (e.g. every 5 minutes) is fine.

## Pairing devices: email programs and the iPhone app { #koppeln }

Some programs don't get their key by hand but through **pairing with a code**. The person never sees a key, and Ablago chooses the level:

| `art` | Device | Level |
| --- | --- | --- |
| `thunderbird` | Thunderbird extension “To Ablago” | *Deliver post* |
| `iphone` | Ablago app for iPhone and iPad | *read and write*, without "Read passwords"; allowing needs a fresh sign-in |

This is how it works:

1. The device requests a code without signing in: `POST /api/v1/geraete/koppeln` with `{"art": "thunderbird"}`. Response `201` with `code` (to display, e.g. `K7PX-3MNA`), `abholen` (secret, stays on the device), `gueltigBis` and `intervall`.
2. The person enters the code in Ablago under **My account → My devices → Connect a new device** and allows it.
3. Every `intervall` seconds the device calls `POST /api/v1/geraete/koppeln/abholen` with `{"abholen": "…"}`: `202` (waiting), `403` (declined) or `200` with the key – exactly once, then `410`.

**With a QR code** (iPhone app) nobody types a code: the QR code under *My devices* contains `ablago://verbinden?adresse=…&einladung=…`. In step 1 the device also sends `einladung` and its model as `name` (e.g. `iPhone 17 Pro`; Ablago replaces any other text with `iPhone`). The response then contains `vergleich`, a two-digit number to display; in the browser Ablago asks *Is this your iPhone?* with the same number. An invitation is valid for 10 minutes and for exactly one device (`409` for a second one, `410` expired or decided). Here Ablago asks for the fresh sign-in before showing the QR code. If `vergleich` is missing in the response, this Ablago does not know invitations yet: display `code` as above.

The code is valid for 10 minutes and used up by the decision. Each person has 5 wrong codes in 10 minutes, each IP range 10 requests. The person gets an email for every new device.

The key has the level **Deliver post** (`einliefern`): it may only call `POST /api/v1/post/maildatei?name=…` (raw `.eml` or `.msg` as body, like an email dragged into *New post*) and `GET /api/v1/post/maildatei/{id}` (is the own post still in *New post*, path to it). Everything else, the drive included, gets `403`. At most 100 emails in 10 minutes per key (`429`). Such a key cannot be changed; the person disconnects the device under *My devices* and connects it again.

## Changes to the API { #aenderungen }

Here is what has changed in API v1 in a way that existing programs notice. New fields and new calls are only in the [API description](#api-beschreibung).

| Since | Change | What to do? |
| --- | --- | --- |
| #2244 (tasks for a role) | **`an` on post can be the id of a role,** and `GET /api/v1/aufgaben` also returns the open tasks of one's own [roles](aufgaben.md#aufgabe-fuer-eine-rolle): `empfaengerId` is then empty, `rolle` names the role. Completing such a task that is already done returns **200** with `hinweis` (who and when). For a role, the event `post.angelegt` carries `rolle`, and `an` is `null`. Without roles of your own as recipients nothing changes. | Anyone who resolves `an` as a user or always expects a recipient on tasks checks for `rolle`. |
| #1307 (tips and tours) | **Seen and hidden work with *read only*.** `POST /api/v1/entdecken/tipps/{schluessel}` and `POST /api/v1/entdecken/rundgaenge/{schluessel}` now also accept a *read only* key; they only set markers of the user themself. *counters only* still gets `403`; while standing in for someone, nothing is recorded. | Nothing. An app with a read key can now report seen tips itself so they do not come back in the browser. |
| #1303 (enclosures move along) | **Existing enclosures move along when splitting with enclosures.** `POST /api/v1/dokumente/{id}/seiten` with `anlagen` on a document in post that already has enclosures attaches them to the document in the new post of the first part as enclosure 1 … n (the same documents, order and names stay); the new enclosures follow behind them. Until now they stayed with the original in the original post. Existing and new together at most 99, otherwise **422**. Without `anlagen` (only `teile`) nothing changes. | Programs such as the package runner that expect enclosures in the original post after splitting read them in the new post (`posten[0]`). |
| #1067 | `openapi.json` only states the exact Ablago version in `info.version` when signed in or with an API key; without, it says `1`. A *counters only* key gets 403 there. | If you need the version: `GET /api/v1/openapi.json` with `Authorization: Bearer dms_…`. |
| #998 (enclosures) | **Documents can have enclosures.** A document has `anlageZu` and `anlageNr`; new are `GET/POST/PUT /api/v1/dokumente/{id}/anlagen` and `PUT/DELETE …/anlagen/{anlage}`. Programs only notice this when there are enclosures: an enclosure goes with its main document – `POST /api/v1/post/{id}/zuordnen` takes the enclosures of chosen documents along and refuses an enclosure without its main document (**422**); `DELETE /api/v1/dokumente/{id}` puts the enclosures into the bin too, restoring brings them back. Emailing one or several folders attaches each chosen document's enclosures behind it (`mitAnlagen`, default `true`). Recognition, classifying and matching skip enclosures. In the full export `daten/dokumente.csv` has the columns `anlage_zu` and `anlage_nr` at the end. | To send only the chosen document, send `"mitAnlagen": false`. Scripts that assign documents one by one choose the main document (or detach the enclosure first). |
| #999 (email inbox) | **One email is exactly one post.** Packages get **409** when splitting a post with channel *E-Mail* (`POST /api/v1/dokumente/{id}/seiten` with `teile` or `anlagen`) – separator sheets do not apply to the inbox. The fetched email itself has `originalEmail: true` and hangs as the last enclosure on the last attachment (without attachments it is the main document); `eingangNr` gives the order of the attachments in the email. Assigning, emailing and downloading "with enclosures" take it along; `"originalEmail": false` leaves it out (when assigning, it then stays in the post as a document of its own). Recognition, classifying and matching skip the original email. In the full export `daten/dokumente.csv` also has `eingang_nr` and `original_email` at the end. | Packages that split post leave out the channel *E-Mail*. Scripts that read all documents of a post skip `originalEmail` where needed. |
| #997 **Assigning leaves out marked blank pages.** If a package such as *Leerseiten* has marked pages of a document in post as blank (`leerseiten` on the document, `GET /api/v1/dokumente/{id}/leerseiten`), `POST /api/v1/post/{id}/zuordnen` creates the document in the folder without these pages – as a new version, the original stays as an earlier one; the response gives `leerseiten` (count). Never with automatic assignment. Without the package installed nothing changes. | To keep all pages, send `"leerseiten": "behalten"`. |
| #991 (webhooks removed) | **The counter webhook no longer exists.** Ablago no longer reports changed numbers to an address by itself: the webhooks under My account (`/api/konto/webhooks`) and the approved destinations under Workbench → Webhooks (`/api/werkbank/webhooks`) have been removed; Ablago silently removed any existing webhooks during the update. `GET /api/v1/ich/zaehler` stays unchanged, including `ETag` and `304`. Reporting to the outside will be done via automations (Then card "Call URL"). | Whoever received webhooks so far queries the [counter](#zaehler) at a fixed interval. |
| #1042 (post: von and an) | **The fields of post are called `von` and `an`** instead of `absender` and `fuer`; the former `an` (addresses of a sent email) is called `an_adresse`. Until 1.0.0, `absender` and `fuer` still work when writing and come along when reading a post (see [From and To](#post-von-und-an)); `an` with an address no longer works – it now holds the link. | Scripts and apps (e.g. the Homey app) write and read `von` and `an`, `an_adresse` for addresses. Switch over before 1.0.0. |
| #1050 (combined fields) | **New field kind `zusammengesetzt` (combined), read-only.** The field has `vorlage` (placeholders like `titelVorlage`); `werte` holds a key without language, links in it as folder ids (build the text from `vorlage`, the values and `bezuege`). Ablago ignores values sent for this field and sets it from its parts. If it is unique, a duplicate gets **422**, with the message in `details.felder` on the first field involved. If you change the template through `PUT /api/v1/typen/{id}` and several folders would then have the same combination, you get **409** with `details.zusammengesetzt` – with `doppelteBestaetigt: true` Ablago saves anyway. | Anyone listing field kinds explicitly (e.g. in a JSON schema) adds `zusammengesetzt`; scripts don't send the field. |
| #1034 (calculated fields) | **Calculated fields are written only by their package.** Fields with `berechnetVon` (on the field in `GET /api/v1/typen`) can only be changed through `POST`/`PUT /api/v1/mappen` by the package that calculates them; any other key gets **400** with the name of the package and, in `details.berechnet`, `feld`, `label`, `paket` and `paketName` per field. Values sent back unchanged do no harm. New on the folder: `hinweise` (notes from packages); on the folder type when reading, `berechnung` (per package its name and whether it still calculates). `berechnetVon: null` when changing a folder type releases a field again. | Scripts only send what they want to change (see [Change a folder](#mappe-aendern)) and leave calculated fields out. |
| #1084 (identifiers) | **Folder types from packages are called `package:key`** instead of `<package>_<key>`, e.g. `basis:person` instead of `basis_person` – in `schluessel` of folder types (`GET /api/v1/typen`), in links (`/ablage/link?typ=…`), in the advanced search (`typ=`) and in the full export (file `daten/basis.person.csv`). New on the folder type: `paket` (ID of the package, missing for your own types). Ablago converted existing identifiers during the update; your own folder types keep their identifier. Package IDs may now have up to 40 characters and one dot (`texterkennung.fra`), identifiers up to 60 characters; packages name their `herausgeber` (publisher). | Whoever looks up folder types by identifier uses the new form (or the ID). Re-create saved links and bookmarks with `typ=basis_…` or change them to `basis:…` – otherwise they only find the folder type by its name. |
| #902 (announcement) | **With Ablago 1.0.0, three transitions for old packages are dropped:** `PUT /api/v1/sicherungen/{name}/extern` (deprecated since 0.158.1), the event `texterkennung.fertig` (called `volltext.fertig` since 0.133.0) and the reference `dms:ablageort` (`basis:ablageort` since 0.212). | Packages report the off-site copy as `extern` in the response to `sicherung.fertig`, subscribe to `volltext.fertig` and refer to `basis:ablageort`. |
| #939 (places found) | **Places from packages only from the document.** In `POST /api/v1/typen/{id}/vorschlaege`, the `fundstelle` of a value supplied by a package is now empty if the excerpt isn't word for word in the document. New next to it: `stelle` (document, page, frame). New call `POST /api/v1/klassifizieren` for "Where does this belong?". | Nothing, if an empty `fundstelle` is allowed. Whoever draws frames can use `stelle` instead of searching themselves. |
| #725 (navigation slimmed down) | **"Upcoming" no longer exists.** `GET /api/v1/anstehend` has been dropped; the [counter](#zaehler) and the webhooks of that time no longer return a field `anstehend`. Reminders of deadlines come via automations at the right time as a task – they are then in `zuErledigen` or `GET /api/v1/aufgaben`. | Show `zuErledigen` or `ueberfaellig` instead of `anstehend`. Whoever checks the numbers strictly (e.g. a JSON schema with `required`) removes `anstehend`. |

## Rules {#regeln}

- Keys only apply under `/api/v1`, not at the interface's internal addresses. A *counters only* key only applies to `GET /api/v1/ich/zaehler`.
- The same checks apply as in the interface: required fields, unique values, protected fields of the user folders – and the [permissions](berechtigungen.md) of the user who owns the key. Folders they may not read are not returned by the interface; passwords only with the permission "See passwords".
- Even via the interface, users are only chosen from those whose user folder you may see (responsible, tasks, stand-ins). How to delimit such a program cleanly is shown in the example [A program that only sees invoices](berechtigungen.md#beispiel-ein-programm-das-nur-rechnungen-sieht).
- In active [maintenance mode](wartungsmodus.md) the interface answers with `503` and `Retry-After` (seconds until the expected end).
- Errors come as JSON with a message in `fehler`; for invalid input (422), `details` contains the check result per field.
- Password fields are set with a text or `{"neu": "…"}`, removed with `null` and left unchanged by leaving them out.
- Field identifiers never change (see [Folder types](mappentypen.md#die-kennung)) – scripts that work with them stay valid even when labels are renamed.
