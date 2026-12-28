# Developing packages {#pakete-entwickeln}

Packages extend Ablago with ready-made folder types, views and sample folders. Whoever administers Ablago install them under **Workbench → Packages** from the official catalogue (see [Administrator manual → Packages](https://help.ablago.app/admin/aktuell/en/pakete/)).

## Where packages live { #wo-pakete-liegen }

All official packages are in the repository **[motom001/dms-registry](https://github.com/motom001/dms-registry)**, one folder per package under `pakete/<id>/`. The same rules apply there as in Ablago: first an issue as a user story; what is in status *Backlog* gets implemented. The rules for packages (licences, what is forbidden, names) are in [REGELN.md](https://github.com/motom001/dms-registry/blob/main/REGELN.md).

## Package kinds and same keys { #paketarten }

Before you create a package, decide its **kind** – the rules are in [REGELN.en.md, "Package kinds"](https://github.com/motom001/dms-registry/blob/main/REGELN.en.md#package-kinds) (dms-registry #157):

- **Foundation package** Basis (organisation, person, storage location) – always installed; every template package depends on it.
- **Template packages** bring folder types, views and automations for one area (Haushalt, Fahrzeuge, Verträge, Rechnungen). They may bring code that **only maintains their own folder types**, e.g. calculating status and deadlines.
- **Function packages** bring code for all folders but no folder types (Texterkennung, PDF/A, AI).
- **Add-ons** extend exactly one other package (`ergaenzt`). They don't change its permissions or fields; [additions to its folder types](#typzusaetze) such as further options are allowed.
- **Languages** and **automation packages** bring only texts or only automations.

Two rules keep packages together:

- **A folder type lives in exactly one package.** Other packages refer to it (`vertraege:vertrag`) and list it under `abhaengigkeiten`.
- **Same keys for the same meaning** – `von`, `an`, `betrag`, `datum`, `betrifft`, `steuerjahr`, `zustaendig`, `verbleib_original` … (list in [REGELN.en.md, "Same keys"](https://github.com/motom001/dms-registry/blob/main/REGELN.en.md#same-keys)). Then hit lists and views across several folder types show the same columns. The label may speak per type ("Anbieter", "Rechnungssteller"), the key may not. `pruefen.py` points out deviations in new fields. Post in Ablago follows this (since 0.242, #1042): `von` (text) and `an` (link to a user). Recognition uses both in folder types (#1043): a link field `von` (issuer) never gets an own organisation or a person of the household – only for an outgoing document, as a suggestion with a note –, and `an` (recipient) stays empty for incoming documents.
  - **How Ablago merges columns:** A view with several folder types shows the columns of a hit list that **every** type has under the same key (packages: `standard`), and of those only fields that exist in every type with the **same key and the same field type** (for links the field type counts, not the target); otherwise only the system columns. Conditions and the advanced search across several types also require the **same target types** for links. The label never counts – only the key. A `von` as text (post) and a `von` as link (contract) are therefore not a shared column.

**Text templates** (e.g. a cancellation letter) are brought only as Markdown under `inhalt/vorlagen/`: no HTML, no images, links only `https:`, no password fields as placeholders. `pruefen.py` rejects anything else, and Ablago checks the same when installing (#1038, #1040).

## Creating a package { #ein-paket-anlegen }

```sh
git clone https://github.com/<you>/dms-registry && cd dms-registry
werkzeuge/neues-paket.sh mein_paket "My package"   # copies vorlage/ to pakete/mein_paket/
```

Then fill in:

| File | Content |
| --- | --- |
| `manifest.yaml` | `schema: 1` (required), id, name, version (SemVer), description, author, licence, required Ablago version (e.g. `">=0.63.0"`), dependencies, `inhalt` with the paths of the content files (e.g. `mappentypen: inhalt/mappentypen.yaml`), optionally `code` |
| `inhalt/mappentypen.yaml` | folder types with fields, tabs, title and result list |
| `inhalt/sichten.yaml` | views with parent view, folder types and conditions |
| `inhalt/beispiele.yaml` | optional: sample folders with invented data |
| `inhalt/beispiele/…` | optional (from Ablago 0.223.0): example documents for the sample folders (PDF, PNG, JPEG), invented content only |
| `inhalt/vorgaben.yaml` | optional (dms #1038): presets – folders to keep with a fixed key, e.g. contract types |
| `inhalt/vorlagen/…` | optional (dms #1038): text templates of the presets, plain Markdown (`.md`) |
| `inhalt/wortlisten.yaml` | optional (from Ablago 0.127.0): groups of synonyms for the search |
| `inhalt/automatisierungen.yaml` | optional (from Ablago 0.177.0): ready-made automations, always created; off after installation – except those whose switch is on in the installation dialog (since 0.233.0 preset with `eingeschaltet: true`) |
| `inhalt/ablaufvorlagen.yaml` | optional (from Ablago 0.256.0, `DMS_ABLAUFVORLAGEN_AB`): [automation templates](#automatisierungsvorlagen) for the “Folder” menu – only tasks and notifications |
| `inhalt/rundgaenge.yaml` | optional (dms #831): [tours](entdecken.md#paket-rundgaenge) through a task |
| `texte/<sprache>/entdecken.json` | optional (dms #1307): texts of the tours and tips per language, German as the base language ([Languages](entdecken.md#paket-rundgaenge-sprachen)); older packages write them directly into the YAML files |
| `inhalt/tipps.yaml` | optional (dms #832): [tips](entdecken.md#paket-tipps), at most 20, also “new in version …” |
| `inhalt/region.yaml` | optional (from Ablago 0.333.0, `DMS_REGIONSPAKETE_AB`, dms #1696): [region package](#regionspakete) – public holidays and regions of a country as rules |
| `inhalt/steckbriefe.yaml` | optional (from Ablago 0.357.0, `DMS_STECKBRIEFE_AB`, dms #2331): [profiles](#steckbriefe) – how Ablago recognises common standard letters with certainty |
| `inhalt/typzusaetze.yaml` | optional (from Ablago 0.357.0, `DMS_TYPZUSAETZE_AB`, dms #2441): [additions](#typzusaetze) to folder types of the extended package – options, recognition words, help texts |
| `inhalt/notfall.yaml` | optional (from Ablago 0.355.0, `DMS_NOTFALL_AB`, dms #2279): [emergency overview](#notfall) – what the page “In an emergency” on a person shows from this package |
| `inhalt/kennenlernen.yaml` | optional (from Ablago 0.357.0, `DMS_KENNENLERNEN_AB`, dms #2519): [getting to know you](#kennenlernen) – questions at the start and what follows from the answers |
| `README.md`, `LICENSE`, `CHANGELOG.md` | description, licence text, changes per version |
| `tests/erwartung.yaml` | what must be there after installation |

The keys in these files are German (as in the registry's schemas), in every language.

### Creating a package from your Ablago { #paket-aus-deinem-dms-erstellen }

Instead of starting with the template, you can export folder types and views you have built in Ablago under **Workbench → Packages → Create package** (from Ablago 0.86.0, see [Administrator manual → Creating a package from your Ablago](https://help.ablago.app/admin/aktuell/en/pakete/#paket-aus-deinem-dms-erstellen)). The result is a ZIP with a folder `<id>/` in the registry's format – `manifest.yaml`, `inhalt/mappentypen.yaml`, `inhalt/sichten.yaml`, if applicable `inhalt/beispiele.yaml`, `README.md` from the description, `CHANGELOG.md`, `LICENSE` with the full licence text and `tests/erwartung.yaml`. It passes `werkzeuge/pruefen.py`; unpacked under `pakete/` it is a finished package folder for a pull request (README and description are still worth expanding).

**Minimum version when creating (dms #651):** "Create package" determines the required Ablago version itself – `mindestversion()` in `server/src/pakete/erstellung/mindestversion.ts`. The basis is 0.86.0 (since then "Create package" has existed); every function used from `MINDEST_FUNKTIONEN` can raise it: links to Ablago's folder types (0.75.0), links between examples (0.79.0), `erkennung` on fields (0.113.0), `format`, `landFeld` and date limits `min`/`max` (0.121.0), example documents (0.223.0), the field kinds `zeitraum` and `prozent` and `negativ` on amounts (`FELDARTEN_AB`, #1035), the field kind `tabelle` (`DMS_TABELLE_AB`, #1030), `vorbelegen` on link fields (`DMS_VORBELEGEN_AB`, #1037), `gehoertZu` (`DMS_TEILE_AB`, #1031), "refers to the preset" in display conditions (`DMS_VORGABEN_AB`, #1038), field kind `zusammengesetzt` (`DMS_ZUSAMMENGESETZT_AB`, #1050), `archiv` on the folder type (`DMS_ARCHIV_PAKET_AB`, #1051), `merkmal`, `schreibschutz` and "refers to an own organisation" (`DMS_ORGANISATION_AB`, #995), `genauigkeit: monat` on date fields (`DMS_DATUM_MONAT_AB`, #1722), `genauigkeit: jahr` and `monatstag` (`DMS_DATUM_JAHR_AB`, #1715), the recognition kind `code` (`DMS_CODES_AB`, #1723), field codes `erkennung.kennung` and `abgleich` (`DMS_KENNUNG_AB`, #1717), `uebernehmen` on link fields (`DMS_UEBERNAHME_AB`, #1717), `gegenseite` on link fields (`DMS_GEGENSEITE_AB`, #2654), `abweichungen` on fields (`DMS_ABWEICHUNGEN_AB`, #2655). You can then choose `>=X.Y.0` from the minimum version up to your own version (`dmsOptionen()`; minor versions that never existed are missing). **If the package format brings something new that "Create package" takes along, it belongs in `MINDEST_FUNKTIONEN`** – with a test in `server/test/paketerstellung.test.ts`. The licence is a free one from the positive list, a custom one (`LicenseRef-<name>`, text as `LICENSE`) or none (`NONE`); Ablago installs all three, `pruefen.py` only lets the positive list into the catalogue.

This is how the export maps Ablago to the package format:

| In Ablago | In the package |
| --- | --- |
| folder type of your own | entry in `mappentypen.yaml`; key from the type's key, stays the same across versions (remembered) |
| type or view from an installed package | not copied but `abhaengigkeiten: { <package>: ">=<installed version>" }`, links as `<package>:<key>` |
| link to user, role | `dms:benutzer`, `dms:rolle` (then `dms` at least `>=0.75.0`) |
| link to the storage location | `basis:ablageort` with `abhaengigkeiten: { basis: ">=1.6.0" }` (since 0.212; `dms:ablageort` is a deprecated alias) |
| view on a type of your own that wasn't chosen (#656) | `fremde_typen: [{ kennung, name }]` on the view – the type's key (or `<package>:<key>` if it is in a package exported earlier); then `dms` at least `>=0.178.0` |
| default result list | `trefferliste`, its sorting as `sortierung`; further result lists are missing |
| the view's icon (#428) | `symbol` on the view |
| condition on a field | `{ feld, operator, wert }`, dynamic values (today, me …) as an object; conditions on counts, favourites, deadlines and on fixed folders are missing |
| chosen sample folders | `beispiele.yaml` with `schluessel` and `{ beispiel: … }` for links among each other; without passwords and links to folders not chosen |
| their documents (only with "Include their documents", #878) | PDF, PNG and JPEG under `inhalt/beispiele/beispiel_<n>/`, in the example under `dokumente` with `titel` (name in Ablago), `datum` and `register`; other file types stay out with a notice; then `dms` at least `>=0.223.0` |
| archive mode (dms #1051) | `archiv: { jahre, stichtag, leererStichtag }` on the folder type – the reference date only if its field comes along; then `dms` at least `>=0.237.0` |
| number sequence on the field, permissions | missing (the format doesn't know them); the check names them |

## Package format (binding) { #paketformat-verbindlich }

The format is described by the JSON schemas in the registry: [`schema/manifest.schema.json`](https://github.com/motom001/dms-registry/blob/main/schema/manifest.schema.json) and [`schema/inhalt.schema.json`](https://github.com/motom001/dms-registry/blob/main/schema/inhalt.schema.json). The template shows every entry with a comment. Ablago reads exactly this format:

- **Manifest:** `schema: 1` is required; another value is rejected. `inhalt` names the files with `mappentypen`, `sichten`, `beispiele`, `wortlisten` and `automatisierungen` (paths relative to the package folder). The schema also knows `inhalt.rollen`; Ablago doesn't read it.
- **A view's icon** (dms #428): `symbol: <name>` on a view in `sichten.yaml`, a Lucide name from the fixed list in [`shared/src/ansichtsymbole.ts`](https://github.com/motom001/dms/blob/main/shared/src/ansichtsymbole.ts) (e.g. `house`, `car`, `euro`, `heart-pulse`, `mail`). The list belongs to the Ablago version; names are never renamed or removed, only added. Ablago reads an unknown name (package for a newer version) as "without icon", without an error. **Since #1519 there are 259 icons in 16 groups** (previously 76; the 183 new ones from the version the changelog names under #1519). A package that uses a new icon still runs on older Ablago – the view just has no icon there; if the icon must appear, set `dms: ">=<that version>"`. All 17 icons of the package catalogue (dms-registry `werkzeuge/symbole/`) are in the list. The shapes are generated by [`.github/werkzeuge/ansichtsymbole-formen.mjs`](https://github.com/motom001/dms/blob/main/.github/werkzeuge/ansichtsymbole-formen.mjs) from `lucide-static` 1.76.0 – never typed by hand; new names go into the list first (meaning in de/en, group), then regenerate the shapes.
- **Unknown fields** (dms #635): fields that Ablago doesn't know it ignores – in the manifest (at the top and in sub-sections such as `autor`, `inhalt`, on folder types, views and examples), in `katalog.json` and in a bundle file's directory. That way new optional fields (e.g. `symbol`, `kuerzel`, `kategorien`) don't break older Ablago; new fields are therefore always optional. Only another format is rejected: `schema` or `format` not equal to 1. The signature still covers the raw bytes of `katalog.json`, unknown fields included. The test `server/test/unbekannte-felder.test.ts` records this.
- **Package ID** (`id`, dms #1084): lower-case letters, digits and `_`, starting with a letter, 2 to 40 characters – e.g. `haus_und_garten`. **One** dot with an addition (up to 20 characters) may follow: `<main package>.<addition>`, e.g. `texterkennung.fra`. The dot means "extends the main package" – such a package must state `ergaenzt: <main package>` (see *Add-ons*), otherwise Ablago rejects it. `dms` is taken. Ablago knows IDs with a dot from 0.229.0; such packages state `dms: ">=0.229.0"`.
- **Keys** (`schluessel` for folder types, views, automations and examples, `key` for fields and tabs) are local in the package, up to 60 characters. Ablago stores package and key separately; to the outside a folder type from a package is called **`package:key`** everywhere – as in references, e.g. `basis:person` (up to 0.228 `basis_person`; that was ambiguous, because package `haus` + type `garten_pflanze` and package `haus_garten` + type `pflanze` gave the same identifier). The limits aren't technical ones – identifiers are text, folder types are linked by uuid –, they keep links, file names and displays readable. `shared/src/kennungen.ts` holds all patterns in one place.
- **Publisher** (`herausgeber`, dms #1084): who publishes the package, as a reversed domain – lower-case letters, digits and hyphens, at least two parts, e.g. `org.example`; the official packages have `app.ablago`. Ablago shows it next to the name ("Contracts · app.ablago") and refuses installation and update if the same ID is already installed from a **different** publisher. Ablago only accepts `app.ablago` (also `app.ablago.*`) from the official catalogue, from a bundle file with its signature or as a file whose checksum is listed there. At most 64 characters, ASCII only, no punycode (`xn--`). Ablago shows other publishers as "not verified", except from the official catalogue (the project checks them before adding a package, dms-registry #421) or from a further signed catalogue – then it binds them to that catalogue's key. Add-ons with a dot must have the same publisher as their main package; dependencies only count from the same publisher or from the project. Packages without `herausgeber` count as coming from the publisher of their catalogue: from the official one `app.ablago`, otherwise unknown – then, as before, updates only come from the same source; the first publisher stated applies from then on. Older Ablago ignore the field.
- **Countries** (`laender`, dms #2435, dms-registry #423): which countries the package is made for, as a list by ISO 3166-1, e.g. `laender: [DE]` or `[DE, AT]`. State it only if the content is tied to a country (laws, deadlines, authorities, forms); without it the package fits everywhere. The catalogue carries the value of the newest version on the package. If it does not match Workbench → Language and region → Country, the package is listed further down, with its country and without a recommendation, and the preview points it out on first installation. Nothing is blocked. Ablago rejects the package if the value is invalid; in the catalogue it counts as missing. Older Ablago ignore the field.
- **Service on the internet** (`dienst`, dms #2431, dms-registry #420): provider and costs of the service behind the fixed addresses in `code.netz`. In the registry mandatory for every new version with `code.netz`; Ablago shows them in the preview and on the package page, the catalogue carries them per version.

    ```yaml
    dienst:
      anbieter: Beispiel GmbH
      ort: Deutschland                  # country where the provider is based
      kosten: [freikontingent, abo]     # kostenlos | freikontingent | einmalig | abo | nutzung
      kostenText: { de: "25 im Monat frei, danach 5 € im Monat.", en: "25 a month free, then €5 a month." }
      preise: https://beispiel.example/preise
      datenschutz: https://beispiel.example/datenschutz
      impressum: https://beispiel.example/impressum
      serverstandort: Deutschland       # or nicht_genannt (not stated)
      daten: { de: "Die Rechnung als XML-Datei.", en: "The invoice as an XML file." }
      auftragsverarbeitung: https://beispiel.example/avv   # or nicht_noetig (not needed)
    ```

    `impressum` (imprint), `serverstandort` (server location), `daten` (data sent) and `auftragsverarbeitung` (data processing agreement) say where the data goes (dms #2449, dms-registry #432). Ablago does not require them because older packages do not know them; the registry requires them for new versions. `kostenlos` (free) stands alone; otherwise `preise` is mandatory. Links only `https://`. Ablago rejects the package if the details are invalid; if they are missing, the preview says so. Costs are a sensitive point with their own tick. On update Ablago asks again if a kind of cost is added or the provider changes, not for a new `kostenText`. Older Ablago ignore the field.
- **Replaced IDs** (`ersetzt`, dms #1084): if a package renames its ID, it names the old one(s) under `ersetzt` (text or list, at most 5). Only an update from the same, at least equally trustworthy source and the same, known publisher moves the installation – the same entry with folder types, folders, settings, code, events and automations, only under the new ID; no second package is created. In the catalogue, `ersetzt` is on the package. This is how the additional languages move from `texterkennung_fra` to `texterkennung.fra`.
- **Conversion** (`umbau`, dms #1041): an update can **convert** existing folder types – for instance when Household hands over contract and insurance to the Contracts package (dms-registry #163). `umbau` in the manifest is a list of steps:

    ```yaml
    umbau:
      - von: haushalt:vertrag            # type whose folders move (package:key; without prefix a former own type)
        nach: vertrag                    # target type: own key or package:key of a dependency
        felder: { vertragspartner: von, kuendigungsfrist: kuendigungsfrist }   # old → new
      - von: haushalt:versicherung
        nach: vertrag
        felder: { versicherer: von, versicherungsnummer: vertragsnummer, beitrag: betrag }
        setzen: { art: { vorgabe: versicherung } }                             # fixed value into empty fields
        register: { unterlagen: dokumente }                                    # documents: tab old → new
      - von: vermietung:mietvertrag
        nach: vertrag
        felder: { mietart: art }                                               # choice → reference by title (#1125)
        setzen: { kuendigungsfrist: { anzahl: 3, einheit: monate } }          # period (#1125), also P3M
    ```

    - **Take over or merge:** if the target type does not exist yet, the first step to it **takes over** the old type with its ID – views, permission rules, AI approval, automations and direct links hang on the ID and stay. Otherwise the types are **merged**: the folders move into the target type with their IDs, reference fields, link tabs, tables, views and automations point to it afterwards, and the empty old type disappears (if folders are still in the bin, it stays as your own type). Calculated fields of the taken-over type (`berechnet: true`, dms #1034) that the package itself brings as calculated belong to it afterwards – even if the package giving up the type calculated them before (dms #1476). A documents tab that `register` maps to another one disappears afterwards if the package doesn't bring it and nothing is left in it (not even in the bin).
    - **Values:** `felder` maps old field identifiers to new ones; several old ones onto one new one merge (the first filled value wins). If a value does not fit the new field type, Ablago tries: text → period ("3 months"; "3 months to the end of the term" as a suggestion), text → number, amount, date or choice, number ↔ amount, anything → text. References only to folders the new field allows. Whatever does not fit, has no mapping or only roughly fits is kept in a **note** on the folder – nothing is lost (passwords never go into a note). Each folder gets a history entry ("Converted by package Contracts 1.0.0").
    - **`setzen`** writes fixed values into empty fields of the target type – text, number, yes/no, list or `{ vorgabe: … }` (a preset (dms #1038), e.g. the contract type "Insurance"). Since dms #1125 also a **period** `{ anzahl, einheit }` (unit `tage`, `wochen`, `monate`, `jahre`); into a field of the kind period it can also be text (`P3M`, "3 Monate"). A period into another field, or text that is not a period, is an error with its location (when reading, or – for target types of a dependency – in the preview).
    - **Choice → reference** (dms #1125): if `felder` maps a choice (or a text) to a reference field, Ablago looks among the reference's target types for the folder with **this title** – Household "Art" = "Strom" → contract type "Strom" (ignoring case, also via the option's label, i.e. "Electricity" in an English Ablago). Presets created by the same update count. If there is no folder or more than one with that title, **the field stays empty** and the value goes into the note; Ablago **never** creates folders for it. The preview lists the values without a matching folder. So bring presets for the usual values (or create them with an earlier update).
    - **Views** (dms #1125): views of the old type point to the target type afterwards. When merging, such a view then shows **all** folders of the target type ("Insurance policies" shows all contracts), and conditions on fields that do not come along stay and no longer match – the preview says both per view. So bring a new version in the package that owns the view (e.g. Household 2.0.0: `typen: ["vertraege:vertrag"]` with a condition). Views from packages have a **checksum** (like presets): an update replaces a view with the version in the package as long as the administration has not changed it (see [Package format](#paketformat-verbindlich), update). What the conversion changes on a view does not count as a change.
    - **The administration's changes** are recognised from the package state of the old type: fields they created or whose type they changed become questions in the preview (keep as own field, into the note, into a field of the target type). No conversion without an answer to every question.
    - **Permissions:** when merging, the permission rules of the old type still apply to the moved folders – Ablago puts them in front of the target type's rules, for folders with the read-only field `umbau_aus` (the old type). If the old type was blocked for AI services or denied to a package, that applies to the target type afterwards too. If a rule checks a field that does not come along, or if archive mode would become less strict, the preview refuses the conversion.
    - **Limits (security):** a step only touches types of the same, known publisher; the target is a type of this package or of a dependency, never `dms:`. The package no longer brings the old type. A step whose old type is missing is skipped – a second update never converts anything twice.
    - **Running it:** only on its own (not in a flow with several packages), only with "Full administration", a fresh sign-in and `umbauBestaetigt`; "Back up first" is preselected. Everything runs in **one transaction** – if something stops, nothing has changed.
    - Packages that hand over types get a **major version** (breaking change in the CHANGELOG). Older Ablago versions skip `umbau`; packages using it require `dms: ">=0.243.0"` (`DMS_UMBAU_AB`, final version set when merged). Ablago knows `setzen` with a period and choice → reference from `DMS_UMBAU_ZUORDNUNG_AB` (`>=0.248.0`, final version set when merged) – before that, such a field stays empty and the value goes into the note; replacing unchanged views applies to every update from the same version.
- **Updating existing folder types** (dms #1658): an update takes over changes to type properties (`titelVorlage`, `beschreibung`, `mehrzahl`, `erkennbarAn`), to fields (`label`, `hilfe`, `min`, `max`, `minLen`, `maxLen`, `erkennung`, `optionen`, `beschriftungen`; `pflicht: false` lifts the requirement, `pflicht: true` applies to new fields only) and to the order of the fields in a tab – per **part**, as long as the administration has not changed it (checksum against the package state `typStand`, as with views). Choices are added; one the package no longer lists only goes if no folder uses it. **Fields the package no longer brings are dropped**: without values simply, with values the values move into the folder's note in the background (“From the update of “Finances” 3.1.0:”); the value also stays on the folder, and the type's version before the update stays under Versions. Fields the administration created or changed stay. To only rename a field, use a conversion step into the **same** type – only `felder`, and the package no longer brings the old field:

    ```yaml
    umbau:
      - von: kontoauszug
        nach: kontoauszug
        felder: { zeitraum: abrechnungszeitraum }   # values move into the new field, nothing goes into the note
    ```

    Older Ablago reject such a step (“"von" and "nach" are the same folder type”) – packages using it set `dms` to the version in which dms #1658 appears. Fields without a conversion step are dropped; whether a package drops a field by mistake is checked by the registry (`pakete-pruefen`). **Field tabs** the package no longer brings are removed by an update only if the administration chooses so in the preview (`registerEntfaellt`, identifier in `typTeileErsetzen`); their remaining fields then move to the first field tab. Without that choice they stay and drop out of the package state. **Link tabs** (dms #2669) are removed by the update itself when they are unchanged and the package still brings another link tab (`registerEntfaellt` with `zustand`; keep them with `felderBehalten`).
- **Views with `fremde_typen`** (from Ablago 0.178.0, #656): folder types that the package doesn't bring, a view names with their key (`kennung`, like the `schluessel` of a folder type in Ablago, i.e. `package:key` for types from packages) and a name for messages. Older packages with the form `<package>_<key>` are assigned via the installed packages (not by splitting at the underscore). In a bundle file, a type that is found neither installed nor in the file is an error naming view and type – the bundle file is then not installed (#1084). Ablago assigns them to the type with this key when installing. If it doesn't exist, the view comes without it – if all its types are missing, it is skipped (with its subviews) and the preview says so beforehand; the rest of the package is installed. A later version of the package creates skipped views as soon as the type is there.
- **Fields** as in the Workbench: `key`, `label`, `typ` (text, langtext, formatiert, zahl, betrag, datum, janein, auswahl, referenz, passwort, since dms #1035 zeitraum and prozent, since dms #1030 tabelle, since dms #1050 zusammengesetzt) and the usual properties (`pflicht`, `eindeutig`, `hilfe`, `standard`, `minLen`, `maxLen`, `muster`, `min`, `max`, `nachkomma`, `waehrung`, `negativ`, `optionen`, `mehrfach`, `verweisart`, `frist`, `erkennung`, `wiederfinden`, `format`, `landFeld`, `beschriftungen`).
- **Taking over documents** (dms #937) on the folder type: `ausPost: true|false` ("Can be created from post"; missing = on for types with a documents tab) and `erkennbarAn` ("How to recognise it", a short sentence, at most 300 characters, e.g. "Contains invoice number, amount and payment deadline; the sender is a contract partner"; translations under `beschriftungen.<language>.erkennbarAn`). On an update, Ablago only takes over `ausPost` if the administration hasn't set it yet; since dms #1658 `erkennbarAn` is one of the type properties (see *Updating existing folder types*). Older Ablago ignore the entries; "Create package" includes them.
- **Plural** (dms #1446) on the folder type: `mehrzahl: Verträge` (at most 80 characters; translations under `beschriftungen.<language>.mehrzahl`, e.g. `en: { name: Contract, mehrzahl: Contracts }`). Lists then show "12 Verträge" instead of "12 × Vertrag"; without it, "n × type" stays. On an update, Ablago takes it over as long as the administration hasn't changed the type properties (dms #1658; before, only if the folder type had none yet). Older Ablago ignore the entry (the minimum version doesn't rise); "Create package" includes it.
- **Labels per language** (dms #728): `beschriftungen` may be on the folder type, on fields, tabs and views – language → texts. The source text (`name`, `label`, `hilfe`, `beschreibung`) is German. With choice fields, the entries in `optionen` are the **fixed values** stored in the folders; their label per language is under `beschriftungen.<language>.optionen` (fixed value → text). Without a label Ablago shows the fixed value – that's why older packages with pure text options (`optionen: [Strom, Gas]`) work unchanged: every option is its own fixed value. For a language-neutral value, `beschriftungen.de.optionen` gives the German text. If a package states `beschriftungen.de.label` (or `name`, `hilfe`, `beschreibung`), that counts as the source text. Language codes such as `en`, `tr`, `pt-BR`; what doesn't fit Ablago leaves out. On an update, Ablago only adds labels to existing types, fields and tabs where the administration hasn't labelled anything yet; the preview names the number. Older Ablago ignore the entry; a higher `dms` isn't needed. Example:

    ```yaml
    - key: art
      label: Art
      typ: auswahl
      optionen: [strom, gas, wasser]
      beschriftungen:
        de: { optionen: { strom: Strom, gas: Gas, wasser: Wasser } }
        en: { label: Kind, optionen: { strom: Electricity, gas: Gas, wasser: Water } }
    ```

    Conditions of views and automations as well as the values of the examples always name the fixed value (`wert: [strom]`). "Create package" takes the labels along.
- **Formats and date limits** (dms #535): with `format`, text fields get a check – `email`, `telefon`, `internetseite`, `iban` or `plz`, from 0.357.0 also `nummernbereich` (key of a number sequence, optionally with first and last number: `archivnummer A-000100 A-000180`; #2283). With `nummernbereich`, the form shows a picker, and Ablago doesn't allow overlapping ranges. With `plz`, `landFeld` names the key of the field with the country (text or choice in the same folder type); if it says Germany or nothing, exactly 5 digits are required, otherwise the postcode is free. With `min` and `max`, date fields get limits: a date (`2000-01-01`) or `heute`, e.g. `max: heute` for a birthday. Example: `- { key: plz, label: PLZ, typ: text, maxLen: 10, format: plz, landFeld: land }`. New and changed values must fit – also the package's examples –, stored ones stay valid. On an update, Ablago takes over format or limits on existing fields on which the administration has set neither format nor limits; the preview names them. Older Ablago ignore the entries.
- **Period, percentage, negative amounts** (dms #1035): `typ: zeitraum` (number and unit) and `typ: prozent` (number, `min`/`max`/`nachkomma` as for `zahl`); `negativ: true`, only on `betrag`, allows negative amounts (missing = ≥ 0). In `beispiele.yaml` a period is written as `{ anzahl: 3, einheit: monate }` (units `tage`, `wochen`, `monate`, `jahre`) or short as `P3M`, a percentage as a number (`19`), a default value as `P3M` or `19`. Example: `- { key: kuendigungsfrist, label: Kündigungsfrist, typ: zeitraum, standard: P3M }`. Ablago before 0.227 turned unknown field kinds into text – so the package needs `dms: ">=0.227.0"`; from now on Ablago rejects unknown field kinds with a message when reading the package. An update can switch `negativ` on for an existing amount (the preview lists it under "Format or limits"), never off.
- **Month precision** (`genauigkeit`, dms #1722, from 0.336.0): `genauigkeit: monat` only on `typ: datum` – for dates that only exist as a month (next vehicle inspection "04/2028", expiry of a card, warranty "until March 2027"). Without the entry or with `tag`, everything stays as before. **Ablago stores the last day of the month** (`2028-04-30`), so deadlines, reminders, calendar, filters and sorting end at the end of the month without a special case; the API, the export and `beispiele.yaml` carry this value (`YYYY-MM-DD`). When writing, `YYYY-MM` or any day of the month works too – Ablago stores the last day. It **shows** as "04/2028"; you enter month and year ("04/2028", "4/2028", "04.2028", "042028", "04/28", "April 2028"); in the calendar a day picks its month. **Recognition:** such fields read "April 2028", "Apr. 2028", "04/2028" and "04.2028" next to their label, after `erkennung.woerter.vor` (#1714) also "042028"; a full date counts for its month. They never get the letter date. Fields precise to the day still take no bare month. Ablago rejects values other than `tag` and `monat`, and the entry on other field kinds, when reading the package. An update sets the precision on an existing date field with the same key (preview: "Format or limits"); stored dates stay, their month is shown. Older Ablago ignore the entry and show the last day of the month as a day; "Create package" takes it over and raises the minimum version (`DMS_DATUM_MONAT_AB`). Example: `- { key: naechste_hu, label: Next inspection, typ: datum, genauigkeit: monat, erkennung: { woerter: { vor: ["(8)", "Nächste HU"] } } }`.
- **Year precision and first day of the month** (dms #1715, from 0.355.0): `genauigkeit: jahr` for details that only exist as a year (meter calibration "calibrated until 2031", booster vaccination "due 2031") – Ablago stores 31 December, shows "2031" and you enter the year (a month or a date counts for its year). `monatstag: erster | letzter` (only with `genauigkeit: monat` or `jahr`, default `letzter`) decides which day is stored: `letzter` for due dates (inspection, calibration – "overdue" only from the next month or year), `erster` for billing months and starts ("billing month 11/2026" → `2026-11-01`). **Recognition:** month fields also read "04/28" and "04.28" (two-digit year = 20YY, as in the vehicle registration and on the sticker; never before "€", "EUR" or "%") and English month names ("October 2028", "Oct 2028", "May 2028"); year fields read a year 1900–2099, a month or a date next to their label and after `erkennung.woerter.vor`. Existing values stay unchanged; only new entries follow. Ablago rejects other values, and `monatstag` without `monat`/`jahr`, when reading the package; "Create package" raises the minimum version (`DMS_DATUM_JAHR_AB`). Example: `- { key: geeicht_bis, label: Calibrated until, typ: datum, genauigkeit: jahr }`.
- **Table** (dms #1030): `typ: tabelle` shows, between the fields, the folders of another type that link here through a link field – for example the items of an invoice. `quelle: { typ, feld }` is required: `typ` is a type reference as for `ziel` (own type or from a dependency, never `dms:`), `feld` the key of the link field there that points to this type (`ziel` or `zielOptional`); optionally `trefferliste: standard` (packages bring only one results list per type; the table shows its columns, never password fields) and `neu` (label of "+ New", at most 40 characters, e.g. "+ Position"; other languages under `beschriftungen.<language>.neu`). A table has no value of its own: not in `beispiele.yaml`, not in `trefferliste` or `titelVorlage`, never `pflicht` or `berechnet`. Example from the Invoices package: `- { key: positionen, label: Positionen, typ: tabelle, quelle: { typ: rechnungsposition, feld: rechnung, trefferliste: standard, neu: "+ Position" } }`. When reading, Ablago checks `quelle`; if it points to a type of this package, the field must exist there and link here. When installing, Ablago adds the table after its source (like links to types that are only being created); when removing, table and link go together. The package needs `dms: ">=0.232.0"` (older versions reject the field kind). The table never adds up totals – that is done by a package with code (calculated fields, notes). The `label` also appears in the note "You can see 3 of 7 Items …" (dms #1208, #1305) – so use the plural. For this the API (`GET /api/v1/mappen/{id}/tabelle/{feld}`) only returns the number `verborgen`; a client builds the sentence itself with the field's label in its language (`label` or `beschriftungen.<language>.label`), never with a general "entries".
- **Combined** (dms #1050): `typ: zusammengesetzt` with `vorlage` (required, at most 300 characters) – placeholders and filters like `titelVorlage`, from fields of the same type of the kinds text, zahl, betrag, prozent, datum, zeitraum, janein, auswahl and referenz; preferably with `eindeutig: true` for a combination. Example from the Compliance draft: `- { key: kennung, label: Kennung, typ: zusammengesetzt, vorlage: "{bereich} · {zeitraum}", eindeutig: true }`, from Invoices "invoice number per sender": `vorlage: "{von} · {rechnungsnummer}"`. Never `pflicht`, never `berechnet`, no `standard`; Ablago rejects `vorlage` on another field kind, as well as unknown or unsuitable placeholders. **The package doesn't set the identifier:** Ablago calculates the value from its parts on every save (also through the API) and ignores what a package sends for it; not in `beispiele.yaml`. What is stored is a key without language (date `YYYY-MM-DD`, choices as their fixed value, links as folder id, never a title); on a duplicate `POST`/`PUT /api/v1/mappen` answers **422**, with the message in `details.felder` on the first field involved. Readers get the key in `werte` and build the text from `vorlage`, the values and `bezuege`. The package requires `dms: ">=0.239.0"` (`DMS_ZUSAMMENGESETZT_AB`; older versions reject the field kind). An update that changes the template recalculates the folders; identical combinations then don't match (without asking, as when switching on `eindeutig`).
- **Sorting of the result list** (dms #2649): `sortierung` on the folder type, next to `trefferliste` – at most two entries with `spalte` (key of a field or `_titel`, `_erstellt`, `_geaendert`, `_erstelltVon`, `_geaendertVon`) and `absteigend` (`true` or `false`, missing = `false`). The second one applies to equal values. Example, newest first: `sortierung: [{ spalte: beginn, absteigend: true }, { spalte: name }]`. The field doesn't have to be in `trefferliste`; links, long texts, passwords and tables can't be sorted by, and Ablago refuses these and unknown columns when reading. Without the key the title applies. An update sets it only as long as the administration hasn't changed the sorting itself; without the key it leaves it as it is. Older Ablago ignore it (the minimum version doesn't rise); "Create package" takes it along.
- **Show in the general search** (dms #1220): `inSuche: false` on the folder type for pure choice lists (e.g. `vertragsart` in the Contracts package) – their folders are then left out of the search in the header (advanced search without a chosen type) and are not a source for "Ask your library"; with the type chosen, in its own view and in choice and link fields they stay. Missing = yes. On the first install the entry applies, on an update only as long as the administration has not set the tick themselves. Older Ablago versions ignore it (the minimum version does not rise); "Create package" takes `inSuche: false` along.
- **Is part of another folder** (dms #1031): `gehoertZu: <field>` on the folder type – the key of this type's link field through which every folder belongs to its parent (notation as in the draft of the Invoices package, there `gehoertZu: rechnung` on the invoice item). The field is a link with exactly one target (`ziel` without a list, without `zielOptional`), without `mehrfach`, with `pflicht: true` and without `anzeigen`; if it points to a type of this package, that type may not have `gehoertZu` itself (no chains). Such folders (parts) only appear at the parent folder – usually through a table – and through direct links, not in views, search, "+ New" and *Where does this belong?*; hits in them count as hits of the parent folder. Hiding is no protection: parts remain reachable through the API, the export and direct links – permissions are set by the administration. Ablago checks `gehoertZu` when reading and when installing (like the setting in the Workbench); on the first install it sets it as soon as the field exists, on an update only if the type is still independent (only the administration can switch it off). Older Ablago versions ignore `gehoertZu` – there the parts appear in the views. "Create package" takes the setting along and raises the minimum version (`DMS_TEILE_AB`).
- **Archive mode** (dms #1051): `archiv: { jahre, jahreBeruflich?, stichtag?, leererStichtag? }` on the folder type, spelt as in the draft of the Compliance package (`archiv: { jahre: 2, jahreBeruflich: 10, stichtag: abgeloest_am, leererStichtag: laeuftNicht }`). `jahre` and `jahreBeruflich` are whole numbers from 1 to 30; `jahreBeruflich` applies with the attribute "used for work" (dms #1032) and is not shorter than `jahre`; `stichtag` names a date field of this type (without: creation date); `leererStichtag` is `anlage` (default) or `laeuftNicht` – then the period only starts once the reference date is filled in, and the folder stays locked until then; only with `stichtag`. It is a **default for types the package newly creates:** the preview when installing shows it, afterwards the administration changes it on the folder type. **A package never changes existing types** – neither installing nor an update sets, shortens, relaxes or switches off the archive mode of an existing type, not even a type of the same package; what the administration has set stays. Ablago checks `archiv` when reading, like `pruefen.py` (unknown entries, numbers, reference date, `leererStichtag` only with `stichtag`); an error prevents the installation. Older Ablago versions ignore `archiv`. "Create package" takes over the archive mode (without `jahreBeruflich`, which doesn't exist on the type) and raises the minimum version (`DMS_ARCHIV_PAKET_AB`).
- **Fill from document** (`erkennung`, dms #336/#391; up to 0.216 "Use for recognition"): `erkennung: {}` marks a field that "Fill in from document" may fill; optionally `art` (`name`, `vorname`, `nachname`, `funktion`, `nummer`, `iban`, `ustid`, `email`, `internet`, `telefon`, `mobil`, `fax`, `strasse`, `hausnummer`, `plz`, `ort`, `datum`, `betrag`, `zeitraum`, `prozent`, `verweis`, `auswahl`, `woerter`, `code`, `steuerangabe` – matching the field kind) and `hinweis` (at most 300 characters, e.g. "Muster 100-####"). **`steuerangabe`** (dms #1905, from 0.355.0) on text and langtext: the tax details of an invoice in one value, for checks such as the mandatory invoice details under § 14 UStG – first VAT ID, first tax number (only with a label such as “Steuernummer”, “St.-Nr.”), from 0.357.0 the VAT rates (`satz: 19`, highest first), then the notes `befreiung` (“steuerfrei”, “§ 4 Nr. … UStG”, “innergemeinschaftliche Lieferung”), `reverse-charge` (“Steuerschuldnerschaft des Leistungsempfängers”, “§ 13b UStG”, “reverse charge”) and `kleinunternehmer` (“§ 19 UStG”), in this order separated by `; `, e.g. `ustid: DE123456789; steuernummer: 123/456/78901; reverse-charge`. The value is machine-readable and does not depend on the language; meant for a hidden field. Recognition does not check whether the detail belongs to the issuer. Older Ablago ignore the kind. **`leistungszeit`** (dms #1905, from 0.357.0) on text and langtext: when the goods or services were supplied – a day, a period or a month after “Leistungsdatum”, “Lieferdatum”, “Leistungszeitraum” and the like, e.g. `12.11.2026`, `01.11.2026 – 30.11.2026` or `November 2026`; “Leistungsdatum entspricht Rechnungsdatum” becomes “wie Rechnungsdatum” (same as invoice date). For an e-invoice it comes from the delivery date. **`code`** (dms #1723, from 0.337.0) on text and langtext: the content of a QR code or barcode that a package with [`dms:codes`](pakete-code.md#codes) has read on the document – never from the text. Optionally with `muster` – a regular expression that must match the **whole** content, with the same limits as the check pattern on text fields (at most 200 characters, no nested repetitions, contents up to 1000 characters; the check rejects an unsafe pattern), e.g. `erkennung: { art: code, codeart: qr, muster: 'https://www\.kba-online\.de/dub/#/zugriffsdaten/.+' }` – and `codeart`, a short identifier of lowercase letters and digits (e.g. `qr`, `ean13`, `itf`, `aztec`). The core has no fixed list: the names are those delivered by the package that reads codes (e.g. *Barcodes*); compared ignoring case and punctuation. Without both, any code matches. If several match, the one on the earlier page wins; if none matches, the field stays empty. The code is suggested with high certainty and the source "QR code on page 1", ahead of text, recognition by a package and what was learned; such a field never gets a value from the text or from an AI. Without a package with `dms:codes` the field stays empty; older Ablago ignore `code`. Since dms #1728 (from 0.338.0) a field with `muster` also counts for *Where does this belong?*: if a kept code matches it, that is a way `code` of its own with a strong vote for the folder type (“Recognised by the QR code on page 1”) – a pattern that only fits one kind of document recognises it without text. **`woerter`** (dms #1689) on a text field of a choice list (a type with `ausPost: false` and no fields for finding again, e.g. contract type): recognition words, comma-separated; each counts on its own as a whole word, case-insensitive, from 3 characters. If an entry (name or recognition word) appears in the document, it is weak evidence for the types that refer to the list ("Versicherungsschein" → contract, contract type insurance) and pre-fills their link field if exactly one entry matches. "Fill in from document" never fills the field itself; a field with the key or label "Erkennungswörter" gets the kind even without the setting. The choice list is never suggested as a type, and a link to it never gets "create new". Only for text, langtext, zahl, betrag, datum, auswahl, referenz, zeitraum and prozent; older Ablago ignore the entry. On an update, Ablago takes over the marking on existing fields on which the administration hasn't set anything.
- **Recognition words on a field** (`erkennung.woerter`, dms #1714, from 0.335.0): one shared entry for words before the value and words per option – not to be confused with the kind `woerter` (#1689) on choice lists. Ablago always sets the fixed value. Older Ablago ignore the entry.
    - `vor`: words after which the value stands **on the same line** ("(4)", "km-Stand", "Kd.-Nr.", "Vertragskonto"). Whole words, case-insensitive; several in a row count as one ("(4) km-Stand: 65884 km"), so does a short lead-in up to a colon ("(8) Nächste HU / Plakette: 15.10.2028"). The first place with a fitting value wins with high confidence – ahead of the letter date, the total amount, periods and numbers further up; only a recognition hint with a pattern comes first. On all field kinds of the recognition except link. Read per kind: date (DD.MM.YYYY, "15. Oktober 2028", ISO), amount, period, percentage, option of a choice field, a number for number fields, an identifier (with a digit, 3 to 40 characters) for text fields. A number or text field without a recognisable kind becomes fillable with `vor` (as a number). **The value must fit:** if a word follows the number directly, it must be the field's unit – it appears in label, key or the words ("km" in "km-Stand") or is a known abbreviation ("km" – kilometre, "h" – hour, "kWh", "kg", "l", "m³"). "(4) km-Stand: 8867 Betriebsstunden" therefore gives no mileage, nor does "(4) km-Stand: –". A month without a day ("nächste HU fällig April 2028") gives no date in a date field precise to the day; a field with `genauigkeit: monat` (#1722, see below) takes it. If the words only stand before such values, the field stays empty instead of taking a similar value from elsewhere. **Since #2009/#2010 (from 0.355.0):** a number may contain single spaces when the further parts consist only of capital letters and digits and end with a digit ("AF-MW 714", "G 214/2010", "99 220481 W 999"); a word such as "vom" or "EUR" and a date end it, and the longest reading that fits the field's pattern and length counts. If the words are **not** in the text, Ablago no longer guesses elsewhere for dates, periods and percentages: no letter date (another date field without `vor` gets it instead), no first period anywhere in the text – rather empty. It still looks next to the field's own label.
    - `jeOption` (only `typ: auswahl`): per fixed option further words by which it is recognised. Ablago drops options the field doesn't have (`pruefen.py` rejects them).
    - `fundort` (dms #1716, from 0.355.0): where the value sits on paper – `kopf` (page 1, top), `ende` (last page, bottom), `erste` (page 1) or `ueberall` (no preference). A **ranking, not a filter**: if several matching values are in the document (two “Kundennummer”, two “Gesamtbetrag”), the one at the preferred place wins; one in the footer or under “Erläuterungen”, “Hinweise” or terms counts less (except with `ueberall`). Without it, per kind: date and number `kopf`, amount `ende`, choice `erste`. The position comes from the text (form feed, line on the page) – the same for the text layer and for text recognition.
    - `ueberschrift: true` (only `typ: auswahl`, dms #1901, from 0.352.0; next to `woerter`, not inside it): an option only counts if one of its words from `jeOption` stands as a **heading on the first page** – at the start of a line or after "Betreff:", like the folder type in *Where does this belong?*. The option's name alone then doesn't count. For values whose words mean something else in running text: the dunning level ("1. Mahnung", "Zahlungserinnerung" – but not "sonst erhalten Sie eine Mahnung"), confidence medium. Older Ablago ignore the entry and also count names and words in running text – hence `dms: ">=0.352.0"`.
    - `standard: { feld, wenn?: { feld, wert } }` (only reference fields with exactly one target type, dms #1903, from 0.352.0): if the field otherwise stays empty – no match in the text or comparison, nothing from *Copy on selection* – Ablago suggests the folder of the target type whose yes/no field `feld` is set, confidence low. Whom such a folder is for is given by its link fields to people (target type with surname or email, e.g. `inhaber_verweis`; not the bank). If a household person stands in the address field, Ablago takes the folder that is for them – among several the one with the fewest people (their own account before the joint one). Otherwise the household's: the only one, else the one without people, else the one for the most people; on a tie none. From 0.355.0 there is **one** default per group of people: when the yes/no field is set at a folder, Ablago clears it at the other folders of the same type with the same people (only at folders the person may edit, with an entry in their history). `wenn`: only if the field `wenn.feld` of this type has or is suggested the value `wenn.wert`. Example: `konto` on the invoice with `standard: { feld: standard_ueberweisung, wenn: { feld: zahlweise, wert: Überweisung } }`. Older Ablago ignore the entry.
    - **Limits:** per list at most 20 words of 3 to 60 characters (`ERKENNUNGSWOERTER_MAX`, `ERKENNUNGSWORT_MIN`, `ERKENNUNGSWORT_MAX`); shorter, longer and duplicate ones are dropped. Abbreviations like "GM" therefore don't count – "(7)" does.
    - **Choice fields in general** (since 0.335.0): if several options appear in the text, the **earliest place** wins, not the order in `optionen`; at the same place the longer text. Pages follow each other in the full text, so a place on page 1 beats any later one. Places in conditional sentences ("Weist … aus", "Wurden … festgestellt, …", "Wenn", "Falls", "Sofern") don't count.

    ```yaml
    - key: kilometerstand
      label: Kilometerstand
      typ: zahl
      erkennung: { woerter: { vor: ["(4)", "km-St.", "km-Stand"] } }
    - key: ergebnis
      label: Ergebnis
      typ: auswahl
      optionen: [ohne Mängel, geringe Mängel, erhebliche Mängel]
      erkennung:
        art: auswahl
        woerter:
          vor: ["(7)", Ergebnis]
          jeOption:
            ohne Mängel: [ohne festgestellte Mängel, ohne erkennbare Mängel, keine Mängel]
            geringe Mängel: [geringe Mängel (GM)]
    ```
- **Use to find existing folders** (`wiederfinden`, dms #938): `wiederfinden: true` on text, number and link fields – Ablago uses these values to find existing folders again in documents (customer number on the contract partner, contract number and contract partner on the contract, invoice number on the invoice, registration number on the vehicle); independent of `eindeutig`. **If the entry is missing**, Ablago derives it as before: on for fields with `erkennung` whose kind is a feature (number, IBAN, VAT id, email, internet, phone, mobile, fax, name). If you don't want that, write `wiederfinden: false`. Ablago also finds an IBAN or number when it is **shortened** (dms #1731, from 0.352.0): "DE12 #### #### #### ##34 56", "DE12 **** 3456", also with "XXXX" or "•" and across a line break – for an IBAN with country code, check digits and at least the last 4 characters, otherwise with at least 6 visible characters, and only if exactly one folder matches; then with medium confidence. On an update, Ablago sets the tick on existing fields only for an explicit `true` and only where it is still missing. Older Ablago ignore the entry.
- **Sections in a field tab** (`abschnitte`, dms #890): on a tab with `art: felder`, a list `[{ vor: <field>, titel?, eingeklappt?, beschriftungen? }]`. A new row starts at field `vor` (a field of this tab, at most one section per field); with `titel` (at most 80 characters, translations under `beschriftungen.<language>.titel`) the folder shows a heading, with `eingeklappt: true` the section is closed when opening (only with `titel`). Without `titel` it is just a line break. Example: `abschnitte: [{ vor: geburtstag }, { vor: iban, titel: Bankverbindung, eingeklappt: true, beschriftungen: { en: { titel: Bank details } } }]`. Display only – the list of fields stays. Ablago leaves out invalid entries (field missing, duplicate). On an update Ablago only adds sections to tabs that have none yet; the preview lists them. Older Ablago versions ignore the entry; “Create package” includes it.
- **Hiding** (`ausgeblendet`, dms #655): `ausgeblendet: true` on a field or tab (not with `art: dokumente`, not on tabs with system fields) – the folder doesn’t show it, values stay, a hidden field is never required. Only applies on the **first installation**: an update doesn’t change whether existing fields and tabs are hidden, and whatever an update brings new is visible. “Create package” includes it. Older Ablago versions ignore the entry.
- **Links** (`ziel` for link fields, `quellen[].typ` for links tabs): `schluessel` for a folder type of this package, `<package>:<schluessel>` for another package's folder type. The other package is then under `abhaengigkeiten`. A package's folder types may also link to each other in a circle.
- **Several target types** (dms #1036): `ziel` may be a **list** – `ziel: [vertrag, fahrzeuge:fahrzeug]`; a single type stays a text as before. With `mehrfach: true`, `gleicherTyp: true` keeps all chosen folders of the same type. `aus_text` only works with exactly one target type. Older Ablago versions reject a list as an invalid link; set `dms:` to the version that brought several target types (see what's new) so they reject it understandably.
- **Optional target types** (`zielOptional`, dms #1036): types of another package this package does **not** depend on, as `<package>:<schluessel>` – for instance the invoice that also *concerns* a vehicle when the package Vehicles is there (Vehicles itself depends on invoices). Ablago adds each of them to the target types as soon as it exists – when installing and later, when the other package is installed; if it is missing, the field stays without it (never an error, no dependency). A link field may have **only** `zielOptional` (e.g. *Tax year* in Household); the form then says the types come with another package. Own types and `dms:` belong under `ziel`. An update adds `zielOptional` to existing fields (never shortened); it doesn't take over new fixed `ziel` entries on existing fields. "Create package" writes optional targets back as `zielOptional`. Example:

    ```yaml
    - { key: betrifft, label: concerns, typ: referenz, mehrfach: true, ziel: [vertrag], zielOptional: [fahrzeuge:fahrzeug, wohnen:wohnung] }
    ```

    Display conditions ("refers to a folder of type …", `art: verweistyp` and `op: zeigtAufTyp`) may name a target from `zielOptional` even if its package is missing (dms #1122): this is not an error, the condition then never applies (with `nicht: true` always). If the package comes later, it applies from then on. `zeigtAufTyp` also works with `zielOptional` while only one target type exists. A type that is neither under `ziel` nor under `zielOptional` of the field remains an error.

    The order of the folder types in the package and of the packages among each other does not matter when installing (dms #1122): links, tables, display conditions and sources of link tabs that point to something created later are added in a second pass – sources via `zielOptional` (such as *Vehicle → Invoices* via *Concerns* of the invoice) only once the other package's field refers to the new type. Whatever cannot be created in the end, such as a source via a field that does not refer to this type, stops the installation naming folder type, tab and source – nothing is dropped silently.
- **Order of the choice** (`auswahlReihenfolge`, dms #1671): on a link field `{ feld, absteigend? }` – `feld` a field of the target type (only with exactly one target type, sortable as in the result list) or `_titel`, `_erstellt`, `_geaendert`. Example tax year: `auswahlReihenfolge: { feld: jahr, absteigend: true }`. Without it, title ascending with numbers by size applies. Older Ablago ignore it; a field the target type does not have makes the installation fail.
- **Suggestions for the linked folder** (`uebernehmen`, dms #1717, from 0.355.0): on a link field with exactly one target type `uebernehmen: { felder: { here: there, … }, pruefen?: { here: there }, datum?: field }` – short form `uebernehmen: { kennzeichen: kennzeichen }` (fields only). `felder`: fields of this folder that act on fields of the target (same field kind as with `vorbelegen`, never into computed fields or passwords); `pruefen`: fields that only warn when they don't match the target (such as the VIN; spaces, hyphens, dots don't count); `datum`: date field of this folder – if another readable folder of this type with a newer date points to the same target, Ablago suggests nothing (only the newest paper counts). Above the save bar the form shows what would change at the target: empty target fields ticked, other values as “New value according to … of …” not ticked, nothing ticked with a warning. Changes happen after saving, only what is ticked, with the person's rights at the target; never silently overwritten. Preview for your own interfaces: `POST /api/mappen/uebernahme` with `{ typId, feldKey, werte, mappe? }`. Example registration certificate: `uebernehmen: { felder: { kennzeichen: kennzeichen, naechste_hu: hu_faellig }, pruefen: { fin: fin }, datum: ausgestellt_am }`. Older Ablago ignore it.
- **Official field code** (`erkennung.kennung`, dms #1717, from 0.355.0): forms such as the German registration certificate part I/II or a CoC carry codes in front of their fields. `kennung: K` (or a list of alternatives, such as older and newer CoC numbering, at most 5) – Ablago takes the value to the right of or below the code, in its column (text in lines as `pdftotext -layout` or text recognition delivers it). If the code is in the text, its box counts, certainty high – also when it is empty or only holds “-”; otherwise the usual recognition. A description next to the code (“A Amtliches Kennzeichen”) is skipped; after a colon the value next to it counts (“I Datum: 09.03.2022”). Composite values with `teil` (from 1): split at “/”, otherwise at spaces – `P.2/P.4` “85/6000” with `teil: 1` = 85 kW, `2.2` “KCA00012 4” with `teil: 1` without the check digit. Only when the folder type is fixed (short codes like “K” are only unique in context); the codes of all fields of the type separate the boxes – the more the package names, the safer. Not on link fields. Older Ablago ignore it. Example: `- { key: typgenehmigung, label: Type approval, typ: text, erkennung: { kennung: K } }`.
- **Matching “appears in the document”** (`abgleich`, dms #1717, from 0.355.0): on a choice field `abgleich: { verweis, felder, werte? }` – `verweis` a link field of this type with exactly one target type, `felder` up to 5 text or number fields of the target, `werte` the three options for found, not found and not checked (missing = the first three options). When filling from a document, Ablago looks for the values of the linked folder (suggested or already set, with the person's rights, never sent to an AI package) in the text: spaces, `*`, dots, `/` and hyphens don't count, nor does case, values from 4 characters; a composite value (“9911/KCA”) also counts when each part appears as its own word. Only “found” is certain; “not found” means check yourself, “not checked”: no folder or no values. Example ABE: `- { key: passt, label: Matches the vehicle, typ: auswahl, optionen: [found, not found, not checked], abgleich: { verweis: fahrzeug, felder: [typgenehmigung, hsn_tsn] } }`. Also for “Is the contract number in the letter?”.
- **Copy when selected** (`vorbelegen`, dms #1037): on a link field a list of pairs `[{ von, nach }]` – `von` a field of the target type, `nach` a field of this type. When a folder is chosen, Ablago suggests its values in **empty** fields (marked "suggested from …", editable, never overwritten; also with "Fill in from document" and "Take over document"). Example from the Contracts draft:

    ```yaml
    - key: art
      typ: referenz
      ziel: vertragsart
      vorbelegen:
        - { von: kuendigungsfrist, nach: kuendigungsfrist }
        - { von: kuendigung_zum, nach: kuendigung_zum }
    ```

    When reading, Ablago checks: only on `typ: referenz`; only the keys `von` and `nach`; each `nach` once, a field of this type, not the link field itself, no password, no table, not `berechnet`; for target types of this package `von` exists there, is no password and fits (same field kind, text also into long text, multiple values only into `mehrfach` fields, for choices every option also in the target, for links every target). Target types from dependencies are checked the same way when the folder type is created; with several target types a pair applies to every type that has the field. An update brings the pairs to existing link fields on which the administration has set none (shown in the preview as "Copy when selected: …"). "Create package" takes them along. Needs `dms: ">=0.234.0"` – older Ablago versions skip the setting (the link works, just without suggestions). Ablago always fetches the values with the person's rights, never with a package's account, and never passes them to an AI package.
- **Different per folder** (`abweichungen`, dms #2655): on a field a list (at most 10) of `{ wenn, label?, hilfe?, oben?, pflicht?, verbergen?, beschriftungen? }`. `wenn` is a rule like `anzeigen` (also with `art: vorgabe`) and names at least one condition. When it applies, the form shows the other name or help text, the field at the start of the first field tab (`oben: 1` before `oben: 2`, at most 9), as required or not at all (`verbergen: true`, a value stays stored); if several apply, the first one counts for each detail. Key, value, lists, search, export and API keep the general `label`. Entries without a condition or without effect are an error. An update adds the list to existing fields that have none yet. Needs `dms: ">=0.359.0"` (`DMS_ABWEICHUNGEN_AB`); older Ablago versions skip the setting. Example:

    ```yaml
    - key: anbieter
      label: Provider
      typ: referenz
      ziel: [organisation, person]
      abweichungen:
        - wenn: { modus: alle, bedingungen: [{ art: vorgabe, feld: art, vorgabe: [miete] }] }
          label: Landlord
          oben: 1
          beschriftungen: { en: { label: Landlord } }
    ```
- **Other party** (`gegenseite`, dms #2654): on the link field with the issuer, the key of the link field with the recipient. Title templates may then use `{gegenseite}`, result lists the column `_gegenseite`: the recipient if the issuer belongs to the own organisation or the household, otherwise the issuer. At most one field per folder type, both `typ: referenz`; a field with the key `gegenseite` is then not possible. An update also adds the setting to fields the administration has changed, as long as none is set there. Needs `dms: ">=0.359.0"` (`DMS_GEGENSEITE_AB`). Example:

    ```yaml
    titelVorlage: "{rechnungsnummer} – {gegenseite}"
    felder:
      - { key: von, label: From, typ: referenz, ziel: [organisation, person], gegenseite: kunde }
      - { key: kunde, label: Customer, typ: referenz, ziel: [organisation, person] }
    ```
- **Calculated** (`berechnet: true`, dms #1034): only this package's code writes the value – in Ablago the field is read-only ("calculated by …"), any other writer gets 400 with the package's name. Only on fields of a type the package brings; needs code with `code.rechte.schreiben` on that type, never together with `pflicht`, never on `passwort` – otherwise Ablago refuses the package when installing. An update can make an existing field calculated or release it again with `berechnet: false` (or without the setting); the last value stays. How the package writes (already when creating, notes, history): [Calculated fields and notes](pakete-code.md#berechnet-und-hinweise). Needs `dms: ">=0.231.0"`. Example:

    ```yaml
    - { key: kuendigen_bis, label: Cancel by, typ: datum, berechnet: true }
    ```
- **Own organisation** (`merkmal: eigeneOrganisation`, `schreibschutz: verwaltung`, dms #995): a yes/no field with `merkmal: eigeneOrganisation` tells Ablago which folders are the **own organisation** (package Basis from 1.7.0, field "Own organisation") – at most one such field per folder type, only `typ: janein`. `schreibschutz: verwaltung` (on any field except password and table) means: changeable only in administration mode with the area "Own organisation" or with a role released there; any other writer gets 403 – also through the interface, packages and automations. Only the package brings both; the Workbench can neither set nor remove them. Ablago reads the details of the own organisation **by the meaning of the fields**, not by their key: per meaning (name, street, house number, postcode, town, email, phone; for persons first and last name) the **first** text field with `erkennung` and this kind in tab order – that is why `name` comes before `kuerzel` (the short name also carries `art: name`). In addition the link fields with the keys `verantwortlicher` and `datenschutzbeauftragter` (one folder, person or organisation). Ablago reads nothing more with system rights. For display conditions there is `{ art: eigeneOrganisation, feld }` – a link field points to an own organisation (e.g. section "Outgoing invoice" if "From" is us). Needs `dms: ">=0.238.0"` (`DMS_ORGANISATION_AB`). Example from Basis 1.7.0:

    ```yaml
    - { key: eigene_organisation, label: Eigene Organisation, typ: janein, standard: false, merkmal: eigeneOrganisation, schreibschutz: verwaltung }
    ```
- **Links to Ablago's folder types** (since 0.75.0): `dms:benutzer` and `dms:rolle` (e.g. for "Responsible"). Allowed in `ziel`, `quellen[].typ` and `typen` of a view. Other Ablago types (e.g. post) don't work; the id `dms` is blocked for packages. A package with such links states `dms: ">=0.75.0"` in the manifest; an older Ablago rejects it with an understandable message. The preview shows the types as "User (from Ablago)".
- **Storage location** (since 0.212, issue #883): the folder type comes with the Basis package from 1.6.0 – links are written `basis:ablageort`, and the package names `basis: ">=1.6.0"` under `abhaengigkeiten` (e.g. for the field `verbleib_original` "Whereabouts of original documents"). The former `dms:ablageort` still works as an **alias** and points to the same folder type (Basis's, or the earlier storage location of an older Library); the preview and `pruefen.py` give a "deprecated" notice. The alias is dropped with Ablago 1.0. If there is no storage location, the preview rejects the package with a hint to Basis.
- **Views:** `eltern` is the local key of another view of the package or, (dms #1517), `package:key` of a view from a package under `abhaengigkeiten`, e.g. `eltern: "basis:fristen"`. If that view no longer exists at installation (deleted), the view goes to the top level, with a notice in the preview. A view **without `typen`** is a **folder**: a click shows the combined list of its sub-views and expands it; without sub-views it doesn't appear. Removing a package only removes its own views, a folder from Basis stays. `oben: true` (dms #1518) puts a **newly created** view at the start of its level, after “Neue Post” and “Favoriten”. **An update never moves an existing view:** parent and position stay, even if `eltern`, `oben` or the order in the package changed, and also when replacing it with the new version. Older Ablago versions ignore `oben`; for `package:key` and folders put the minimum version from the changelog under `dms:`.

  Example “Fristen” (deadlines): Basis brings `- { schluessel: fristen, name: Fristen, symbol: alarm-clock, oben: true }`, Verträge hangs `- { schluessel: kuendigen_bald, name: Kündigen bald, eltern: "basis:fristen", typen: [vertrag], bedingungen: [...] }` below it.

  `bedingungen` are `{ feld, operator, wert }` with the Workbench's operators (`gleich`, `enthaelt`, `kleiner`, `groesser`, `zwischen`, `ausserhalb`, `imZeitraum`, `einerVon`, `zeigtAuf`, `zeigtAufTyp`, `leer`, `nichtLeer`, `ja`, `nein`); with `zwischen` and `ausserhalb`, `wert` is a list with two values. `zeigtAufTyp` (dms #1036) takes a list of type references (`wert: [fahrzeuge:fahrzeug]`) and only works on link fields with several target types; types of a package that isn't installed are dropped.

  `vorbelegung` (dms #2651, from 0.359.0) holds the values a folder created in the view starts with: key of the field and value as in an example, a link to a supplied folder as `{ vorgabe: key }` or `{ vorgabe: "package:key" }`. Example: `- { schluessel: miete, name: Miete, typen: [vertrag], bedingungen: [...], vorbelegung: { art: { vorgabe: miete }, verlaengerung: automatisch } }`. Unambiguous conditions (`gleich`, `ja`, `nein`, `zeigtAuf` with one folder) already fill in the field by themselves and need no entry. Ablago refuses fields that don't exist on the folder type, passwords, tables and calculated fields when reading. Older Ablago skip the key; "Create package" takes it along, except links to folders that are not supplied by a package.

  `je_feld` (dms #2652, from 0.359.0) makes it a dynamic view: key of a selection or link field by whose values the Library shows entries below it. Example: `- { schluessel: je_art, name: Contracts by kind, typen: [vertrag], je_feld: art }`. The view needs exactly one folder type for it; Ablago refuses a field that doesn't exist there or that is neither selection nor link when reading. Older Ablago show the view without entries; "Create package" takes the key along.
- **Conditions are checked strictly** (dms #1108): display conditions (`anzeigen` on fields and sections), conditions of views and the And cards of automations are checked against the format when Ablago reads and installs a package. If one is written wrongly – unknown `art`, unknown operator, invalid value, more than ten conditions in one place – Ablago rejects the package and names the type, the field or section (`register.vor`), the number of the condition and the reason, e.g. `mappentypen[1] „vertrag“: „verlaengerung_um“: anzeigen, Condition 1: art: feld is missing in bedingung.` Until now such a condition was dropped silently (the field was then always shown). A field condition in `anzeigen` needs `art: feld` twice: `{ art: feld, bedingung: { art: feld, feld: verlaengerung, op: einerVon, wert: { art: fest, wert: [endet] } } }`; views write `operator`, not `op`. Whether the field exists in the type is still checked when the folder type is created. Input in the Workbench is not affected – its editor only produces valid conditions.
- **Examples:** `{ typ, werte }`; amounts may be numbers. From Ablago 0.79.0 (#347) additionally:
    - `schluessel` (optional, lower-case letters, digits, `_`; unique in the package) – so that other examples can point to this folder.
    - A link field may be `{ beispiel: strom }` (with `mehrfach` also a list of them), to an example of a **dependency** with a prefix: `{ beispiel: "basis:stadtwerke" }`.
    - Ablago creates the examples so that targets exist beforehand; the order in the file doesn't matter. Circles (A → B → A), unknown keys and prefixes that aren't under `abhaengigkeiten` it rejects when reading.
    - If the examples are installed, those of the dependencies newly installed at the same time come along too. If a dependency is already installed **without** examples, links to it stay empty; the preview says so. Ablago remembers the examples' folders with keys on the installed package (`beispiele`).
    - On an update no examples arise – as before.
- **Example documents** (dms #878, dms-registry #137, from 0.223.0): an example may name files under `dokumente` that are in the package under `inhalt/beispiele/`:

    ```yaml
    - typ: vertrag
      schluessel: heizung_wartung
      werte: { bezeichnung: Wartungsvertrag Heizung, partner: { beispiel: heizungsbau } }
      dokumente:
        - { datei: beispiele/heizung/wartungsvertrag.pdf, titel: Wartungsvertrag, datum: "2023-04-01" }
        - { datei: beispiele/heizung/rechnung-2026.png, register: rechnungen }
    ```

    - `datei` (required) is relative to `inhalt/` and starts with `beispiele/`; folders and names only of letters, digits, `.`, `-` and `_`. Allowed are **PDF, PNG and JPEG** – recognised by their content, the extension must match (`.pdf`, `.png`, `.jpg`, `.jpeg`). Each file at most as large as an uploaded document (100 MB); all files under `inhalt/beispiele/` together at most `PAKET_MAX` (128 MB). They don't count towards the 20 MB limit for the other contents.
    - `titel` (optional, up to 200 characters) is the document's name in Ablago; if the extension is missing, Ablago appends the file's. Without `titel` the file name applies.
    - `datum` (optional, `YYYY-MM-DD`) becomes "uploaded on". Without a date the time of installation applies.
    - `register` (optional) is the key of a document tab of the folder type; without it, the first one. For the package's own folder types Ablago checks this when reading, for types of other packages when creating.
    - Ablago creates the documents **as if uploaded** (`DokumenteDienst.ladeHoch`, origin `paket`): preview, full text and archive version according to the Library's settings; only the worker reads PDFs, via `ladePdf()`. Folder events and automations stay quiet (`ohneEreignisse`, question 71); packages that process files (`dokument.hochgeladen`, `volltext.fertig`) get them. If a document fails, the whole package is rolled back – files included.
    - The installed package has `beispielMappen`: per example the id, a checksum of the field values and the documents (`id:sha256`). An example is **unchanged** with the same field values, the same documents, no notes and no link from a folder that isn't an example. Only those are permanently deleted, files included, by "Remove examples" (`POST /api/werkbank/pakete/{id}/beispiele/entfernen`) and by removing the package; changed ones stay and are listed in the response or in the reasons.
    - Older Ablago versions skip `dokumente`; packages using it require `dms: ">=0.223.0"`. Invented content only – persona names, example domains (`example.org`), invalid sample values for IBAN, tax and insurance numbers; `pruefen.py` checks paths, file types and sizes (dms-registry #137).
    - Packages that use this require `dms: ">=0.79.0"` in the manifest.
- **Presets** (dms #1038): `inhalt.vorgaben` names a file with folders the package brings **to keep** – unlike examples always, without a tick, and they stay. Notation as in the Contracts package:

    ```yaml
    # inhalt/vorgaben.yaml
    - kennung: miete                 # fixed, unique within the package
      typ: vertragsart               # own type or paket:schluessel of a dependency
      werte: { name: Miete, kuendigungsfrist: { anzahl: 3, einheit: monate }, kuendigung_zum: Monatsende }
      beschriftungen: { en: { name: Rent } }
      vorlagen:
        - { datei: vorlagen/kuendigung-miete.md, titel: Kündigung Mietvertrag, register: vorlagen }
    # add to another package's preset: attach templates only
    - ergaenzt: vertraege:miete
      vorlagen: [{ datei: vorlagen/garage.md, titel: Stellplatz kündigen }]
    ```

    - **Fixed key:** in Ablago the preset is called `paket:<id>:<kennung>` (column `vorgabe` of the folder). The package ID is part of it: a package only finds its own presets again, never a folder of the administration or another package's preset – even with the same key. Key like a `schluessel` (lower-case letters, digits, `_`, up to 60 characters); once given, never rename it: a new key is a new preset. At most 200 entries.
    - **`typ`:** an own folder type or `paket:schluessel` of a package **under `abhaengigkeiten`** (Vehicles → contract type "car purchase contract" in Contracts); never `dms:`. The preset gets the permissions of the target type like every folder.
    - **`werte`:** as for examples (amounts as numbers, periods as `{ anzahl, einheit }`); no password fields, no links to examples. Links to presets use `{ vorgabe: miete }` or `{ vorgabe: "vertraege:miete" }` – also in `beispiele.yaml` (instead of a fixed ID there).
    - **`beschriftungen`:** language → field → text. Ablago creates the preset in the **installation's language** (fields without a translation stay German); values are data and don't change with the person's language.
    - **`vorlagen`:** text templates under `inhalt/vorlagen/` (lower-case letters, digits, `-`, `_`, at most two folders, extension `.md`), each entry with `datei` (required), `titel` (document name) and `register` (documents tab; without: `vorlagen`, otherwise the first). At most 20 per preset. Placeholders as in automations (`{vertragsnummer}`, `{von.name}`); they are filled in with "Set text" (dms #1040, see [Writing text templates](#text-vorlagen-schreiben)).
    - **What a template may be** (`server/src/pakete/vorlagen.ts`, the same rules in `pruefen.py`): UTF-8 text without control characters, at most `VORLAGE_MAX` (256 KB, `server/src/grundlagen/grenzen.ts`); **no HTML** – no comments `<!-- -->` either –, **no images** (`![…]`), links only `https://` (in `[text](…)`, `[x]: …` and `<https://…>`; `http:`, `mailto:`, `javascript:`, `data:` appear nowhere in the text); no placeholder names a **password field**. Ablago checks this when reading and again when installing (then against the password fields of all folder types).
    - **`ergaenzt: paket:kennung`:** a package may **only attach templates** to the preset of a package under `abhaengigkeiten` – Ablago rejects any other entry (`werte`, `beschriftungen`, permissions …). If the preset doesn't exist (deleted), the templates are left out; the preview says so.
    - **Installing:** without events (question 71); the creator is the package's service account (history: "Package …"). The preview (`vorgaben`, `ergaenzungen`) shows each preset's state; presets in other packages' types and additions also appear in the box "Adds to folders of other packages".
    - **Update:** the installed package keeps per key (`vorgaben`) the folder, the checksum of the values after the last write (`stand`) and that of the values in the package (`fassung`). If the folder matches `stand`, it gets the new version; otherwise the administration changed it and it stays (preview: new version in the package). If the folder is missing, it was deleted and stays deleted (`geloescht`). An update replaces templates only while preset and document are unchanged; new ones are added.
    - **Removing:** presets in use (links, notes, other documents) stay; unused ones in own types go with the package, in other packages' types Ablago asks (`409` with `vorgaben`, then `DELETE …?vorgaben=entfernen|behalten`). Templates on other packages' presets (`ergaenzungen`) go with it – only those. Whatever stays keeps its key; a new installation takes it back in.
    - **At runtime** a package (service account) doesn't change or delete another package's preset and doesn't delete documents on it (403) – not even with write permission on the folder type.
    - **Show if … refers to the preset** (dms #1033): on fields and sections, `{ art: vorgabe, feld: art, vorgabe: [miete], nicht?: true }` names a particular supplied folder by its key (own or `paket:kennung` of a dependency); `feld` is a link field. On installation Ablago turns this into "refers to" with the preset's ID; deleted ones don't count. "Create package" writes such a condition back with the key and enters the preset's package as a dependency.
    - Older Ablago skip `inhalt.vorgaben`; packages using it require `dms: ">=0.236.0"` (`DMS_VORGABEN_AB`).
- **Word lists** (dms #356, from 0.127.0): `inhalt.wortlisten` names a file with groups of synonyms for the search – whoever searches for one also finds the others. Every group is `{ woerter: [Kfz, Auto, PKW] }` with 2 to 20 different words (each 2 to 60 characters; upper/lower case and umlauts don't count in the comparison); at most 1000 groups per package. Ablago creates them on installation, replaces them with the package's on an update and removes them with the package; in the Workbench under **Synonyms** they can be viewed (whoever administers Ablago can switch them off there or copy them as their own group; switched off, they stay off after an update too, #2314). Packages with word lists require `dms: ">=0.127.0"` – older Ablago silently skip the section. Example:

    ```yaml
    # inhalt/wortlisten.yaml
    - woerter: [Kfz, Auto, PKW, Fahrzeug]
    - woerter: [Nebenkosten, Betriebskosten]
    ```

- **Automations** (dms #712, dms-registry #108, from 0.177.0): `inhalt.automatisierungen` names a file with ready-made [automations](https://help.ablago.app/admin/aktuell/en/automatisierungen/) – per entry `schluessel` (fixed, as for types), `name`, optionally `beschreibung`, exactly one If card `wenn`, optionally `und`, at least one card in `dann`. Cards and values as in the editor; folder types as their own key or `package:type` of a dependency, since 0.257.0 (#1001) also `dms:post` for Ablago's post – with `wenn: { art: mappe.geaendert, typ: "dms:post", felder: [an, stand], angelegt: true }` and a task to `{ art: feld, feld: an }` you get a “Post for you” task (one per post and person, for a role there one for all members, #2245; `{fuer_wen}` in the text becomes “you” or the role's name; completing itself once the post is no longer new or goes to someone else; as in the Notifications package). The card `favoriten` knows `vorgabe: false`; roles are not allowed there in packages. **There are no fixed people** – recipients are a field (`{ art: feld, feld: verantwortlich, sonst: ersteller }`) or the folder's creator. The [Workbench cards](https://help.ablago.app/admin/aktuell/en/automatisierungen/#werkbank-karten) (When `fehler.gemeldet`, `protokoll.meldung`, `version.neu`, Then `sicherung`, #677) and the [call from outside](https://help.ablago.app/admin/aktuell/en/automatisierungen/#aufruf-von-aussen) (When `aufruf`, #679) only exist in the Workbench, as do the [cards to the outside](https://help.ablago.app/admin/aktuell/en/automatisierungen/#nach-aussen) (Then `url` and `email`, #671 – where data goes is decided by the administration itself) – Ablago rejects a package with them; Ablago does not read an Otherwise branch (`sonst`) in packages. After installation they are **off**; when installing, Ablago asks which should be switched on straight away. Since 0.233.0 (#1082) `eingeschaltet: true` marks the ones offered ticked (can be unticked); if a package sets `eingeschaltet` on none, all are preselected as before. Without a choice when installing (API, dependencies) the ones with `eingeschaltet: true` apply. No update changes on/off of an automation that is already installed. The Then card `{ art: paket, aufgabe: … }` (*Run package on schedule*) calls the package itself – see [Calculating on schedule](pakete-code.md#nach-zeitplan). An update only replaces unchanged automations; when the package is removed, unchanged, switched-off ones go with it. Older Ablago skip the section; packages with it require `dms: ">=0.177.0"`. Example:

    ```yaml
    # inhalt/automatisierungen.yaml
    - schluessel: hu_bald
      name: HU wird bald fällig
      beschreibung: Einen Monat vor der Hauptuntersuchung bekommt der Verantwortliche eine Frist.
      wenn: { art: datum, typ: fahrzeug, feld: hu_faellig, vorlauf: 1, einheit: monate, uhrzeit: "07:00" }
      dann:
        - { art: aufgabe, als: aufgabe, empfaenger: [{ art: feld, feld: verantwortlich, sonst: ersteller }], text: "Für {kennzeichen} wird bald die HU fällig: {datum}." }
    ```

    On the date field only `frist` remains ("is a deadline": appears under *To do*, in the calendar and triggers *Date reached*). Since 0.177.0 the field **no longer creates tasks itself**; `frist.vorlauf`, `einheit`, `wiederholung` and `text` only serve as defaults – a supplied automation with the same advance notice is meant to remind.

    **Set field in linked folder** (dms #1557, Then card `feld_verknuepft`): sets fields of the folder a reference field of the triggering folder points to – with `mehrfach` in each. `ueber` is the reference field, `werte` are fields of the target type (fixed or with placeholders as with `feld`; a placeholder on its own such as `"{naechste_hu}"` takes over the value unchanged, which requires the same field kind), `nur_wenn` is `immer` (default), `leer`, `spaeter` or `frueher` (the last two for dates and numbers only). Ablago writes with the rights of the system account "Automation"; if it may not change the target folder, the folder stays unchanged and the run notes it. `pakete-pruefen` checks the reference field and the target fields (field exists, kind matches, not calculated) when trigger and target are types of the package; target types of other packages are only checked on installation (the automation then shows a problem). Packages using it require `dms: ">=<version>"` – the changelog names the version under #1557; older Ablago drop the unknown card (without another Then card the automation does not run there). Example (dms-registry #227):

    ```yaml
    # inhalt/automatisierungen.yaml in the package fahrzeuge
    - schluessel: hu_ans_fahrzeug
      name: Nächste HU ans Fahrzeug übernehmen
      beschreibung: Aus dem Prüfbericht kommt „Nächste HU“ als „HU fällig“ ans Fahrzeug – nur, wenn das Datum später ist.
      eingeschaltet: true
      wenn: { art: mappe.geaendert, typ: hauptuntersuchung, felder: [naechste_hu], angelegt: true }
      dann:
        - art: feld_verknuepft
          ueber: fahrzeug
          werte: { hu_faellig: "{naechste_hu}" }
          nur_wenn: spaeter
    ```

    **Report access request** (dms #669, Then card `auskunft`): reports a GDPR access request (Art. 15) to Workbench → Data protection requests. `was` is `melden` (default) or `zurueckziehen`, `person` the reference field with the person concerned, `eingang` a date field (empty = today), `kanal` any field (its value appears in the task). Ablago creates the response deadline (received + 1 month) on the person as a task for the administrators – at most one open one per reporting folder; `zurueckziehen` closes it as long as there is no access report for the person yet. Only the status comes back: When card `auskunft.zustand` (on the reporting folder, with `typ`) and the placeholder `{auskunft_zustand}` – a package never sees content of the report and needs no code for it. Packages using it require `dms: ">=<version>"` – the changelog names the version under #669. Example (dms-registry #107):

    ```yaml
    - schluessel: anfrage_melden
      name: Report access request
      eingeschaltet: true
      wenn: { art: mappe.angelegt, typ: auskunftsersuchen }
      dann:
        - { art: auskunft, was: melden, person: person, eingang: eingang, kanal: kanal }
    - schluessel: zustand_uebernehmen
      name: Take over the status
      eingeschaltet: true
      wenn: { art: auskunft.zustand, typ: auskunftsersuchen }
      dann:
        - { art: feld, werte: { zustand: "{auskunft_zustand}" } }
    ```

- **Dependencies** (`abhaengigkeiten: { <package>: "<range>" }`): packages that must be installed beforehand. When installing, missing dependencies come along in the same process – since Ablago 0.151.0 (#405) also those **with code**: the administration sees the permissions of all packages on one page and confirms them once; every package keeps its own service account and its own permissions. An update that changes the permissions needs a new confirmation as before.
- **Add-ons** (`ergaenzt`, dms #405, from 0.151.0): a package that extends another – for instance an additional language for text recognition – says so with `ergaenzt`. The extended package must also be under `abhaengigkeiten`. The installation shows add-ons as **ticks below the extended package** (on first installation, in the setup assistant, from a bundle file and later on the installed package), grouped by `gruppe` – without a group under "Add-ons". The group is a short question without a question mark (at most 40 characters); Ablago adds "?". Every add-on stays a package of its own with its own version and its own update. Older Ablago ignore the field; a package doesn't need a higher `dms` for it. Without `ergaenzt` a dependent package only appears as a normal package in the list.

    ```yaml
    # manifest.yaml of an additional language
    abhaengigkeiten:
      texterkennung: ">=2.0.0"
    ergaenzt: { paket: texterkennung, gruppe: Weitere Sprachen }   # or short: ergaenzt: texterkennung
    # Since #1084 with a dot in the ID (id: texterkennung.fra) and – when moving – the former ID:
    ersetzt: texterkennung_fra
    ```

    In the catalogue the entry is per version (`versionen[].ergaenzt`, always as `{ paket, gruppe }`). A collective package "all languages" without content of its own isn't needed for this.
- **Quick guide** (`kurzanleitung`, dms #1047, dms-registry #164): three to five short steps "How to use it" per language, e.g. `kurzanleitung: { de: [...], en: [Create a tenancy under “+ New”., Enter the end.] }`. Ablago shows it once right after the installation and then on the package page under "What comes with it" – in the language of the interface, otherwise German. At most 8 steps of 300 characters each, text only (no `<`, `>`); Ablago silently skips anything invalid, older versions the whole field. No manual in the package – big topics are explained by a tour.
- **Versions:** `dms` and `abhaengigkeiten` take ranges: `>=1.2.0`, `>1.2.0`, `1.2.0` or `=1.2.0`, `^1.2.0` (same major version), `~1.2.0` (same minor version), optionally with an upper limit ` <2.0.0`. With `0.x`, `^` means the same minor version: `^0.63.0` only fits 0.63.x. For the Ablago version therefore write `>=0.63.0` (or your own minimum version).

On an **update**, Ablago only adds: new folder types, fields, tabs and views. Removing or renaming fields or tabs has no effect on installed Ablago – so plan the format beforehand. Folder types and views that the administration has deleted are not created again by an update.

**Views with a checksum** (dms #1125, like presets #1038): for each view of a package, Ablago remembers how the package wrote it (name, description, parent view, folder types, conditions, results list, icon – not order, permissions on the view or labels) and the version in the package. If an update brings a **new version** of a view:

| View in Ablago | Update |
|---|---|
| unchanged | is replaced with the new version – same view (ID, links, permissions, position), new content; it keeps its name if that name already exists under the same parent view |
| changed by the administration | stays; the preview says so and offers "Replace with the version in the package anyway" (`sichtenErsetzen` with the keys) |
| installed before 0.248 (no checksum) | if it matches the new version, it gets a checksum; otherwise it stays like "changed" (with the same choice) |
| deleted | stays deleted |

If a conversion (dms #1041) changes a view, its checksum moves along – it still counts as unchanged. So a new version is worthwhile when the folder types or conditions of a view change (e.g. after a conversion); renaming a view also reaches installed Ablago this way, as long as nobody has changed it.

The texts in a package (names, labels, examples) are German as the source text; English and other languages come via `beschriftungen`.

## Automation templates { #automatisierungsvorlagen }

A package can bring **automation templates** (dms #1044, from Ablago 0.256.0): runs you apply to a folder from the “Folder” menu, e.g. “Follow-up in 6 months”. In the manifest `inhalt.ablaufvorlagen: inhalt/ablaufvorlagen.yaml` and `dms: ">=0.256.0"`.

```yaml
- schluessel: wiedervorlage
  name: Wiedervorlage
  beschreibung: In sechs Monaten steht die Mappe wieder bei dir unter „Zu erledigen“.
  wann: { art: in, anzahl: 6, einheit: monate }   # or { art: sofort } or { art: datum }
  fragen: []                                      # empfaenger, datum (required with art: datum; with art: in = a suggestion that can be changed, #1180), text
  karten:
    - { art: aufgabe, als: aufgabe, empfaenger: [{ art: selbst }], text: "Wiedervorlage: {titel}" }
```

- **Only the `aufgabe` card** (task or notification, `als`). Any other card – email, web call, setting fields – makes the package invalid, also in an update. The permissions preview lists every template with its cards.
- **Recipients:** `frage` (the person or role chosen when applying, needs `fragen: [empfaenger]`), `selbst` (who applies it), `ersteller` (who created the folder) or `feld` (reference field to users; only with `typen`). There are no fixed people or roles.
- **Text** with placeholders as in the folder title, plus `{eingabe}` (answer to “Text”), `{person}`, `{empfaenger}`. Ablago fills them with the recipient’s rights.
- `typen` (optional): folder types of the package or `paket:typ` of a dependency where the template appears in the menu; without: all.
- `ersetzt: aufgabe_vergeben` or `ersetzt: erinnern` overlays Ablago’s template (at most one package per template; one changed by the admin stays). Removing the package brings back Ablago’s.
- **On** after installation; an update only replaces unchanged ones. On removal the templates go too – except those that still have planned runs (they stay as own ones).
- A run always uses the rights of the person who set it up – checked when it runs – never those of the package.
- `tests/erwartung.yaml` gives the number: `ablaufvorlagen: 3`.

## Describing settings { #einstellungen-beschreiben }

If your package (with code) needs settings, you describe them in the manifest under `code.einstellungen` – a package brings no interface of its own. Ablago shows the form, checks and stores the values (part of the backup) and gives them to the package.

```yaml
code:
  einstellungen:
    - abschnitt: Allgemein
      felder:
        - { schluessel: aktiv, name: Regeln automatisch anwenden, typ: janein, standard: true }
        - { schluessel: token, name: API-Schlüssel, typ: geheim, pflicht: true }
    - liste: regeln
      name: Regeln
      eintrag: Regel
      sortierbar: true
      felder:
        - { schluessel: absender, name: Absender enthält, typ: text }
        - { schluessel: ziel, name: Mappentyp, typ: mappentyp, pflicht: true }
  aktionen:
    - { schluessel: anwenden, name: Regeln jetzt auf neue Post anwenden, bestaetigen: true }
```

- At most **two levels**: sections (`abschnitt`, `hilfe`, `felder`) and lists (`liste`, `name`, `eintrag`, `hilfe`, `sortierbar`, `felder`).
- **Types:** `text`, `mehrzeilig`, `zahl` (`min`/`max`, optionally `schritt` and `vorschlaege`, see below), `janein`, `datum`, `auswahl` and `mehrfachauswahl` (`optionen`), `geheim`, links `mappentyp`, `feld` (with `mappentyp:`), `benutzer`, `rolle`, `sicht`, and since Ablago 0.124.0 `adresse` – the service address, the only one to which the package may go on the network (without `standard`, at most with `beispiel`; see [Packages with code](pakete-code.md#im-manifest)).
- **Numbers with suggestions** (#657): a `zahl` only accepts digits (if applicable with a comma) within `min`/`max` – checked in the form and on saving ("Please a number between 150 and 400."). `schritt: 1` only allows whole numbers. With `vorschlaege`, Ablago shows a selection with labels instead of a number field; "Own value …" opens the number field. Every suggestion lies within `min`/`max`, `standard` must be one of them. Older Ablago versions ignore `schritt` and `vorschlaege` and show a text field.
  ```yaml
  - schluessel: dpi
    name: Auflösung (dpi)
    typ: zahl
    min: 150
    max: 400
    standard: 300
    vorschlaege:
      - { wert: 150, name: "gering – schneller, für klare Ausdrucke" }
      - { wert: 300, name: "normal – empfohlen" }
      - { wert: 400, name: "hoch – kleine Schrift, dauert länger" }
  ```
- **Multiple choice for links** (from Ablago 0.179.0, #658): `mehrfach: true` on `mappentyp`, `benutzer`, `rolle` or `sicht` shows the field like a link field with multiple choice (search, selection below the field, "Remove"); the value is a list of ids. `schliesst_aus: <key>` names a second field of the same link type in the section: what is chosen in one, Ablago doesn't offer in the other, and the server rejects the same id in both (e.g. "Only these folder types" ↔ "Exclude these folder types"). Ablago also shows a **list with exactly one link field** (e.g. `liste: typen` with `eintrag: Mappentyp`) like this, without the package having to change – the list is still what is stored. If an update turns such a list into a field with `mehrfach: true` under the same key, Ablago takes over the chosen ids.
- **Several languages** (#1815): sections, lists, fields and actions may bring `beschriftungen` per language, structured like the [offers](pakete-code.md#angebote). Ablago shows the texts that match the interface language; if a language or a text is missing, the text from before applies.
  ```yaml
  - abschnitt: Archivfassung anlegen für …
    beschriftungen: { en: { abschnitt: Create an archive copy for … } }
    felder:
      - schluessel: text_pdf
        name: PDFs mit Text
        typ: janein
        hilfe: z. B. Online-Rechnungen, Kontoauszüge
        beschriftungen: { en: { name: PDFs with text, hilfe: "e.g. online invoices, bank statements" } }
      - schluessel: art
        name: Art
        typ: auswahl
        optionen: [strom, gas]
        beschriftungen:
          de: { optionen: { strom: Strom, gas: Gas } }
          en: { name: Kind, optionen: { strom: Electricity, gas: Gas } }
  ```
  | on | Texts under `beschriftungen.<language>` |
  |---|---|
  | Section | `abschnitt`, `hilfe` |
  | List | `name`, `eintrag`, `hilfe` |
  | Field | `name`, `hilfe`, `meldung`, `optionen` (fixed value → text), `vorschlaege` (value → text, e.g. `"300": normal – recommended`) |
  | Action | `name`, `hilfe` |

  For options, the **fixed value** from `optionen` is always what is stored – the language never changes what the package receives. An option's label is the one for the language, otherwise the German one (`de.optionen`), otherwise the fixed value itself. Languages as for folder types (`en`, `tr`, `pt-BR`; at most 30), texts up to 500 characters; `optionen` and `vorschlaege` only name values the field has. Older Ablago versions ignore `beschriftungen` and show the text as before.
- **Required:** `pflicht: true` requires a value – in the form and when saving. It is the opposite that is marked: fields without `pflicht` are shown with “(optional)” after the name (not for `janein` – a checkbox is always on or off); required fields get no asterisk.
- **Values** as the package gets them: section fields under their key, lists as a list of objects (with `_id` per entry). Links are ids (with `feld`: `{ typ, feld }`), secrets in plain text – only for the package itself.
- `code` also includes `sprache`, `quelle`, `ereignisse`, `rechte` and `netz` (see [Packages with code](pakete-code.md#im-manifest)); the example above only shows settings and actions.
- `code.aktionen` are buttons in the package's settings (for whoever administers Ablago). Actions for the **Folder ▾** menu on folders are separate, under `mappenaktionen` (see [Actions in the “Folder” menu](pakete-code.md#aktionen-im-menue-mappe)).
- **Credentials only as `geheim`**, never as `text` and never with `standard`.
- On an **update**, new fields get their default, existing values stay, dropped ones are removed.

`werkzeuge/pruefen.py` checks keys, defaults, options, secrets and links. Expert mode with **Upload package** is suitable for trying things out.

## Describing settings and displays { #einstellungen-und-anzeigen }

**The package describes, Ablago presents** (#996): a package's page looks the same for every package – the **Overview** tab only reads, the **Settings** tab holds everything that can be changed. No package brings its own settings or overview page.

**Checking rules** per field – checked in the form and on saving with the same message:

| Entry | for | Meaning |
|---|---|---|
| `pflicht: true` | all except core field types | a value is required |
| `min`, `max`, `schritt` | `zahl` | smallest and largest number, step |
| `laenge_min`, `laenge_max` | `text`, `mehrzeilig` | length in characters (whole number from 0) |
| `muster`, `meldung` | `text` | regular expression for the **whole** value (at most 300 characters) and the message if it does not match (at most 200 characters) |

```yaml
- { schluessel: kennung, name: Customer number, typ: text, pflicht: true, laenge_max: 12, muster: "[A-Z]{2}-\\d+", meldung: "Please use the form “AB-12”." }
```

**The package's check function:** with `code.einstellungen_pruefen: true`, Ablago calls the package's action `einstellungen_pruefen` before saving – after the rules above (`dms_aktion`, input `{ "aktion": "einstellungen_pruefen", "einstellungen": {…} }` with all values in plain text). It runs for at most 10 seconds and **without write rights**: no service account, no folder, no documents, its own storage read-only. Ablago shows the answer `{"fehler": {"kennung": "The service does not know this account."}}` at the field and does not save; `{}` or `{"fehler": {}}` means: fine. If the package is not running, only Ablago's checks apply.

**Core field types:** what only Ablago knows exists as a field type of its own. A package names it in a section (without `standard`, without `pflicht`, each at most once); Ablago keeps the value, the package does not get it among its settings.

| Type | Section in Ablago | Who gets it, even without naming it |
|---|---|---|
| `ki_mappentypen` | What may go to services on the network (all areas except the excluded ones; applies to all AI packages, called “packages with network access” in the interface) | AI packages (see [AI packages](pakete-code.md#ki-pakete)) |
| `fragen_grenzen` | Ask your Library: limits per question | packages with `dms:antworten` |
| `erkennung_standard` | Fill in from document: use as default | packages with `dms:erkennen` |
| `mappenaktionen` | Actions in the “Folder” menu on or off | packages with `mappenaktionen` |

If a package does not name one of these field types, Ablago appends it as a section of its own **after** the manifest's fields. A package without fields of its own still gets the "Settings" tab that way.

```yaml
code:
  einstellungen:
    - abschnitt: Data protection
      hilfe: Excluded folder types do not go to the service.
      felder:
        - { schluessel: typen, name: Folder types, typ: ki_mappentypen }
```

**Displays:** `code.anzeigen` describes figures and states the package reports (at most 12). Ablago shows them in the overview under **Reported by the package**, the same for every package. The package writes the values with `speicher_schreiben` into its own storage under `anzeige.<schluessel>` – values only, no interface:

| `art` | Value in storage | Shown as |
|---|---|---|
| `zahl` | `1234` | number |
| `anteil` | `1234/1300` | “1,234 of 1,300” with a bar |
| `text` | anything (at most 200 characters) | text |
| `zustand` | `ok`, `warnung` or `fehler`, optionally `: text` | chip “fine”, “Note”, “Error” with text |

```yaml
code:
  anzeigen:
    - { schluessel: vektoren, name: Documents with vector, art: anteil }
    - { schluessel: modell, name: Model, art: zustand, hilfe: Loads on first start. }
```

If a value is missing or does not fit the type, “not reported yet” appears. Older Ablago versions ignore `code.anzeigen`, `code.einstellungen_pruefen` and the new field entries.

What the package does with the settings and which permissions it needs is described in [Packages with code](pakete-code.md).

## Writing text templates { #text-vorlagen-schreiben }

With **Set text** (dms #1040), Ablago turns a text template into a letter as a PDF – in the interface via **Folder ▾ → Letter from template …**, for packages and scripts via the API. How templates get into a package is described above under *Presets* (`vorlagen` on a preset or supplement); what a template may contain, likewise.

```markdown
# Cancellation of contract {vertragsnummer}

Dear Sir or Madam,

I hereby cancel the contract **{bezeichnung}** at the earliest possible date, which is {kuendigen_bis}.
Customer number: {von.kundennummer}

Please confirm the cancellation in writing.

Yours faithfully



Sample without guarantee, not legal advice – have it checked by an expert if in doubt.
```

- **Layout of the letter:** Ablago sets letterhead, address, place and date – the template only contains subject and text. The **first heading** (`# …`) becomes the **subject** (bold, and the PDF title); without one the PDF is named after the template. The **letterhead** comes from the folder in the reference field `an` (customer; person or organisation), otherwise from the own organisation (#995, only name, address, phone, email); the **address** from the folder in the reference field `von` (the other party). So use the [same keys](#paketarten) `von` and `an`.
- **Markdown:** headings (`#`, `##`, `###`), paragraphs, lists (`-`, `1.`), quotes (`>`), **bold**, *italic*, `code`. A single line break stays a line break (closing, address in the text); **two or more blank lines** leave space, e.g. for the signature. Links appear as text with the address in brackets – nothing in the PDF is clickable.
- **Placeholders** as in automations: `{feld}` for a field of the folder, `{verweis.feld}` for a field of the folder behind it (up to three levels, e.g. `{von.kundennummer}`), plus `{heute}`, `{titel}` and `{mappentyp}`. Values use the format of their field type in the **language of the template** (date `31.12.2026`, amount `650,00 €`, period `3 Monate` for German, choices with their label); references as the folder's title. **There are no free formats or expressions** (such as `{datum:TT.MM.JJJJ}`) – only the fixed list of field types.
- **Values are text:** Ablago first parses the template and then inserts the values – in one pass. A field value such as `**bold**`, `[link](…)` or `{other_field}` appears as it is. In the filled-in text (`.md` next to the PDF) such characters are escaped with `\`.
- **Gaps:** If a value is missing, the person may not read it (folder or referenced folder; when downloading also without export right E) or the placeholder names a field that does not exist, the letter shows **[Label]**, e.g. "[Contract number]". Password fields are forbidden as placeholders – checked when installing and before every typesetting.
- **Language:** that of the template's full text if Ablago knows it, otherwise that of the installation – never that of the interface. It is written as `/Lang` into the PDF.
- **Limits** (`server/src/grundlagen/grenzen.ts`): filled-in text at most 512 KB (`TEXTSATZ_TEXT_MAX`), PDF at most 30 pages and 4 MB (`TEXTSATZ_SEITEN`, `TEXTSATZ_PDF_MAX`), typesetting at most 30 seconds in the worker (`TEXTSATZ_ZEIT_MS`). Beyond that: 413.

**For packages (API):** `GET /api/v1/mappen/{id}/vorlagen` lists a folder's templates (on the folder itself and on folders it refers to) with the state of their placeholders; `POST /api/v1/mappen/{id}/vorlagen/{dokument}/setzen` with `{ "ziel": "ablegen", "register": "dokumente" }` files the PDF and the filled-in text as new documents (response: both documents and the gaps); with `{ "ziel": "herunterladen" }` the PDF is the response. The service account needs read access to the folder, `dokumente: lesen` for the list, `dokumente: schreiben` and edit rights on the folder for setting. The PDF names package and template in its metadata (subject). Minimum version: `dms: ">=0.242.0"` (`DMS_TEXTSATZ_AB` in `shared/src/textsatz.ts`).

## Region packages { #regionspakete }

Data that each country needs and that can change belongs in a **region package** rather than in the core (dms #1696, package “Region Deutschland”: dms-registry #244). From **Ablago 0.333.0** (`DMS_REGIONSPAKETE_AB` in `shared/src/regionspaket.ts`) a package brings one file for this – purely descriptive, without code, so the package stays at the `vorlagen` level. Older Ablago skip `inhalt.region`; packages using it require `dms: ">=0.333.0"`. Date, time and numbers stay in the core (`Intl`).

```yaml
# manifest.yaml
inhalt:
  region: inhalt/region.yaml
```

| Entry | Meaning |
| --- | --- |
| `land` | country according to ISO 3166-1, two capital letters (`DE`) – matches Workbench → Language and region → Country |
| `regionen` | list of `{ id, name }`: `id` 1–3 capital letters or digits (ISO 3166-2 without the country, e.g. `SN`), unique; at most 60 |
| `feiertage` | list of rules, at most 80; on the same day the later rule wins |
| `feiertage[].name` | name per language, `de` required (`en` recommended), at most 80 characters each; Ablago shows the person’s language, otherwise English, otherwise German |
| `datum` | fixed day `MM-DD` (not `02-29`) |
| `ostern` | days relative to Easter Sunday (`-2` Good Friday, `50` Whit Monday), -80 to 250; the Easter formula (Gregorian) stays in the core |
| `vorDatum` | `{ wochentag: 0–6, datum: MM-DD }`: the last weekday **before** that day (0 = Sunday; Day of Repentance and Prayer = Wednesday before 23 November) |
| `regionen` | only in these regions (each listed under `regionen`); missing: the whole country |
| `ab`, `bis` | applies from or until this year (inclusive), 1583–9999 |
| `jahre` | applies only in these years (at most 30), e.g. Reformation Day 2017 nationwide |
| `werbung` | optional (from Ablago 0.355.0, `DMS_REGION_WERBUNG_AB`, dms #1694): **signs of advertising** in the language of the country, e.g. `Newsletter abbestellen`, `Gutscheincode`, `Angebot gültig bis` – 3 to 60 characters each, none twice, at most 200 |

Each rule has exactly one of `datum`, `ostern` and `vorDatum`; the conditions apply together. Unknown entries, wrong days, regions without an entry and lists that are too long are rejected when installing and updating – with file name, position and reason (de/en), e.g. `inhalt/region.yaml: feiertage[5]: exactly one of datum, ostern and vorDatum.` The file may be at most 64 KB. The same check runs in [`pakete-pruefen`](#pakete-mit-ablago-pruefen) (real installer).

**Signs of advertising (#1694):** “Where does this belong?” looks for the hints under `werbung` of all installed region packages as whole words in the document (case and punctuation don't matter, `werbungImText` in `shared/src/klassifizierung.ts`). From two different hits (`WERBUNG_AB`) on, this speaks against every folder type: one counter-sign, no type is *sure* then, and the post is never assigned automatically (`sichereZuordnung`). A single hit doesn't count – real invoices carry “Newsletter abbestellen” in the footer too. If afterwards no type is above the threshold, `POST /api/klassifizieren` returns `keinTyp: { grund: 'werbung', werbung: <count> }` (otherwise `grund: 'belege'`). The core itself knows no hints; without a region package with `werbung`, only the other counter-signs apply. Choose phrases that hardly appear in real post.

Excerpt of the German rules (complete: `shared/regionen/de.yaml`; for all 16 federal states 1990–2100 it yields exactly the same as the built-in calculator `shared/src/feiertage.ts` – test `server/test/regionspaket.test.ts`):

```yaml
land: DE
regionen:
  - { id: BY, name: { de: Bayern, en: Bavaria } }
  - { id: SN, name: { de: Sachsen, en: Saxony } }
  # … all 16 federal states
feiertage:
  - { name: { de: Neujahr, en: New Year’s Day }, datum: '01-01' }
  - { name: { de: Internationaler Frauentag, en: International Women’s Day }, datum: '03-08', regionen: [BE], ab: 2019 }
  - { name: { de: Karfreitag, en: Good Friday }, ostern: -2 }
  - { name: { de: Fronleichnam, en: Corpus Christi }, ostern: 60, regionen: [BW, BY, HE, NW, RP, SL] }
  - { name: { de: Reformationstag, en: Reformation Day }, datum: '10-31', regionen: [HB, HH, NI, SH], ab: 2018 }
  - { name: { de: Reformationstag, en: Reformation Day }, datum: '10-31', jahre: [2017] }
  - { name: { de: Buß- und Bettag, en: Day of Repentance and Prayer }, vorDatum: { wochentag: 3, datum: '11-23' }, regionen: [SN] }
```

**In the core:** `liesPaket()` reads and checks the file (`pruefeRegionsregeln`), package management stores it on the installed package (`daten.region` in `pakete`); an update without the file removes it. `shared/src/feiertagsquelle.ts` is the only source of public holidays – calendar in “To do”, schedules “not on public holidays” (daily summary), preview in Workbench → Language and region: if there is a region package for the country of the archive that knows the chosen region, its rules apply (`feiertageAusRegeln`); otherwise the core calculates as before. Without a chosen region there are no public holidays. With several region packages for the same country, the first by id applies. Workbench → Language and region names the package the public holidays come from; the list of regions (there and in the setup assistant) comes from the package.

**The chosen region stays a setting of the core** (Workbench → Language and region, setting `region`, field `bundesland`). The package only supplies rules and regions. If it uses the same identifiers as before (DE: `BW` … `TH`), the choice is kept on installation, without a migration.

**Outlook:** patterns for field values (postcode, phone, IBAN, address), working days and dialling codes are not yet part of the format – they follow once the core uses them (plausibility of fields, dms #1693). Until then Ablago rejects `muster` as an unknown entry.

**Bundled:** “Region Deutschland” is included as an archive in `server/beigelegt/` (dms #2333) so that existing installations get it without internet. Version and checksum are in `server/src/pakete/regionspaket.ts`; for a new version, put the archive from the dms-registry release there and adapt both. Once installed, it counts as coming from the official catalogue, so updates come from there. The built-in holiday calculator stays as a fallback when the package is missing.

## Profiles for standard letters { #steckbriefe }

Common letters such as the German pension notice look the same for everyone. A package can describe them exactly (dms #2331). If a profile matches, Ablago suggests its folder type as **certain**, even if there is no folder of this type yet, and fills the fields by its entries.

```yaml
# inhalt/steckbriefe.yaml
- schluessel: rentenbescheid
  name: Rentenbescheid
  typ: bescheid
  titel: [Rentenbescheid]
  aussteller: [Deutsche Rentenversicherung]
  merkmale: [Entgeltpunkte, Rentenbeginn, Monatlicher Zahlbetrag]
  mindestens: 2
  ohne: [Entwurf]
  werte: { art: Rente }
  woerter: { betrag: [Monatlicher Zahlbetrag], gilt_ab: [Rentenbeginn] }
```

| Entry | Meaning |
|---|---|
| `schluessel`, `name` | key (unique in the package) and name of the letter; the name is shown under "How certain is Ablago?" |
| `typ` | folder type of this package, in an add-on also one of the extended package as `paket:schluessel` (dms #2441) |
| `titel` | one of them has to be a heading on the first page, not just part of a sentence |
| `aussteller` | one of them has to be in the text; leave it out if any municipality can send the letter |
| `merkmale`, `mindestens` | typical phrases and how many of them have to be in the text: at least 2 with `aussteller`, at least 3 without |
| `ohne` | if one of them is in the text, the profile does not match |
| `werte` | fixed values for selection fields |
| `woerter` | for each field the words in front of the value; they go before the field's `erkennung.woerter.vor` |
| `offen` | fields that stay empty because the letter has several values, such as the previous and the new amount |

Case, punctuation and hyphenation at line ends don't matter. Each list has 1 to 30 texts of 3 to 100 characters, a package has at most 60 profiles.

**Not certain when in doubt:** if profiles of different folder types match, none counts. If a mandatory field has no value or the letter looks like advertising, it stays "probable". Choose marks that don't appear in letters **about** the standard letter (objection, query), and never names or numbers of people.

**In the core:** `shared/src/steckbriefe.ts` checks and compares, `daten.steckbriefe` at the installed package stores them; an update without the file removes them. Ablago before 0.357.0 silently ignores the entry.

## Additions and country parts { #typzusaetze }

An official notice is an official notice everywhere; only authorities, terms and deadlines differ by country. A package such as "Ämter & Papiere" therefore holds what is true everywhere, and each country adds a **country part** (dms #2441, #2442, [concept](https://github.com/motom001/dms/blob/main/docs/konzept/andere-laender-andere-ordner.md), in German).

```yaml
# manifest.yaml
id: aemter.at
laender: [AT]
abhaengigkeiten: { aemter: ">=2.0.0" }
ergaenzt: { paket: aemter, gruppe: Länder }
inhalt: { typzusaetze: inhalt/typzusaetze.yaml, steckbriefe: inhalt/steckbriefe.yaml }

# inhalt/typzusaetze.yaml
- typ: aemter:bescheid
  erkennbarAn: [Strafverfügung]
  felder:
    - key: art
      optionen: [Pflegegeld]
      vor: Sonstiges
      woerter: { jeOption: { Pflegegeld: [Pflegegeldbescheid] } }
      beschriftungen: { en: { optionen: { Pflegegeld: Care allowance } } }
    - key: aktenzeichen
      woerter: { vor: [Geschäftszahl] }
```

| Entry | Meaning |
|---|---|
| `typ` | folder type of the **extended** package, `paket:schluessel` |
| `erkennbarAn` | further words for "How to recognise it"; they join the list before "mit". What no longer fits into 300 characters is left out |
| `felder[].key` | field of the folder type; if the type or the field doesn't exist, the preview says so and the rest is installed |
| `optionen`, `vor` | further options, before the named one, otherwise at the end |
| `woerter` | recognition words in front of the value (`vor`) and per option (`jeOption`) |
| `hilfe` | sentence after the field's help text |
| `beschriftungen` | `hilfe` and `optionen` per language |

**Only add, never remove:** an addition can't remove or rename anything; Ablago rejects unknown entries. Several country parts get along, their additions follow the order of the package ids. What someone changed at the folder type themselves stays.

**A country part** is an add-on with `laender` and without code. For the country under *Language and region* it comes along with its main package, on installation and on its update; for other countries it is offered as a choice. It also leaves with the main package. Removing only the country part removes its additions; options used by a folder stay.

**Moving German content out:** if a package loses options in an update and the country part brings them in the same step, existing installations don't notice.

**Law and deadlines:** each such statement names its official source and the date of the last check in the package (`quellen.yaml`).

**In the core:** `shared/src/pakete/typzusatz.ts` checks the entries, `server/src/pakete/verwaltung/typ-zusatz.ts` works them in, `laenderteileFuer` in `shared/src/pakete/versionen.ts` finds the parts for a country. `daten.typzusaetze` is stored at the country part, `daten.typGrund` at the main package: what applies without additions. Ablago before 0.357.0 silently ignores the entry, so a package with it requires `dms: ">=0.357.0"`.

**Country at the folder (#2641):** `mappen.land` is only set at folders from another country than that of the archive (`PUT /api/mappen/:id/land`). For folder types with country parts, `GET /api/typen` returns `laender`: the country of the archive and, for each part, what comes from it. From that, `typFuerLand` (`shared/src/laenderteile.ts`) builds the form: hints of other parts are left out, their options are in a group of their own. In the introduction, `paketeMitTeilen` fetches the parts for folders from another country.

## Emergency overview { #notfall }

On a person’s folder the menu **Folder** has the page **In an emergency** (dms #2279, dms-registry #372): what relatives need in an emergency, gathered from all packages. What a package contributes it says in `inhalt/notfall.yaml` – from **Ablago 0.355.0** (`DMS_NOTFALL_AB` in `shared/src/notfalluebersicht.ts`), purely descriptive, without code. Older Ablago skip `inhalt.notfall`; packages with it require `dms: ">=0.355.0"`. The page is not the emergency sheet of the Workbench (key and backup).

```yaml
# inhalt/notfall.yaml – one entry per own folder type, at most 10
- typ: verfuegung                 # key of an own folder type
  person: [fuer]                  # link fields to the person concerned (required)
  felder: [art, erstellt_am, form, verbleib_original, kennt_ort]   # what the page shows, 1–12, in this order
  kontakte: [kennt_ort]           # link fields: their phone and email appear under “Whom to call”
  ohne: [aufgehoben_am]           # filled in = no longer applies, left off the page
  nur: { feld: art, werte: [Organspendeausweis, Notfallausweis] }  # only these choice values
  hinweis: "Muster beim [Bundesjustizministerium](https://www.bmj.de/…). Keine Rechtsberatung."
  beschriftungen: { en: { hinweis: "Templates from the …" } }
```

| Entry | Meaning |
| --- | --- |
| `typ` | an own folder type, each at most once |
| `person` | 1–5 link fields of the type; if one points to the person, the folder belongs on their page. The page is on every folder whose type one of these fields can point to (usually the person from Basis) |
| `felder` | 1–12 fields of the type; never passwords or tables. The page leaves out empty fields |
| `kontakte` | optional, 1–5 link fields; of the folders they point to, the fields with the format phone or email appear under “Whom to call” |
| `ohne` | optional, 1–5 fields; if one is filled in, the folder no longer applies |
| `nur` | optional: a choice field and 1–20 of its options |
| `hinweis` | optional, at most 400 characters; links as Markdown, `https` only. Shown on screen above the group, not on the printout; further languages under `beschriftungen.<language>.hinweis` |

Ablago checks the file when installing and updating against the package’s own folder types and rejects errors with position and reason (de/en), e.g. `inhalt/notfall.yaml: [0]: person: “art” is not a link field.` The same check runs in [`pakete-pruefen`](#pakete-mit-ablago-pruefen).

**In the core:** `liesPaket()` reads the file (`pruefeNotfall`), package management stores the entries with the installed package (`daten.notfall`, types as `package:key`); an update without the file removes them. `GET /api/mappen/:id/notfall` gathers across all packages the folders that point to the folder through a person field and still apply – only readable ones, of the others only the number –, with the titles of links (unreadable ones without title) and the contacts (`server/src/mappen/notfall.ts`). Printing is allowed for whoever may export the person as PDF.

## Getting to know you { #kennenlernen }

When someone starts, Ablago asks a few questions and then prepares things to match (dms #2518). A package brings the questions as plain data, one per country and kind of use (`kennenlernen_privat_de`), and for all other countries `kennenlernen_privat_welt` and `kennenlernen_beruflich_welt` without the rules of a single country (#2677): `inhalt/kennenlernen.yaml` – from **Ablago 0.357.0** (`DMS_KENNENLERNEN_AB` in `shared/src/kennenlernen.ts`, dms #2519), without code. Ablago itself leads the conversation. Older versions of Ablago skip `inhalt.kennenlernen`; packages with it require `dms: ">=0.357.0"`.

```yaml
# inhalt/kennenlernen.yaml
fuer: privat                      # privat | beruflich
vorstellung:
  titel: Hallo, ich bin Ablago!
  text: Ich passe ab jetzt auf deine Papiere auf. Dafür würde ich dich gern ein bisschen kennenlernen.
  bitte: Hast du drei Minuten?
  beschriftungen: { en: { titel: "Hello, I am Ablago!" } }
dank: { titel: "Danke, {name}!", text: Jetzt habe ich einen ersten Eindruck. }
seiten:
  - schluessel: haushalt
    titel: Wer gehört zu deinem Haushalt?
    wozu: Dann weiß ich, wem ein Brief gehört.
    fragen:
      - schluessel: leute
        art: haushalt
        folgt: [{ mappe: { typ: "basis:person", name: "{wert}", werte: { name: "{wert}" } } }]
  - schluessel: wohnen
    titel: Wie wohnst du?
    titel_mehrere: Wie wohnt ihr?
    wozu: Davon hängt ab, welche Papiere ankommen.
    fragen:
      - schluessel: wohnen
        art: auswahl
        antworten:
          - schluessel: miete
            text: Zur Miete
            sagt: Zur Miete, gemerkt.
            folgt: [{ paket: vertraege }, { fehlt: Mietvertrag }]
          - { schluessel: anders, text: Etwas anderes }
      - schluessel: vermieter
        art: eingabe
        text: Wer vermietet?
        beispiel: z. B. Genossenschaft Ahornfeld
        wenn: { frage: wohnen, eine_von: [miete] }
        folgt: [{ mappe: { typ: "basis:organisation", name: "{wert}", werte: { name: "{wert}" } } }]
```

| Entry | Meaning |
| --- | --- |
| `fuer` | `privat` (at home) or `beruflich` (businesses) |
| `vorstellung`, `dank` | greeting (`titel`, `text`, `bitte`) and closing (`titel`, `text`) |
| `seiten` | 1–12 pages in this order, each with `schluessel`, `titel`, `wozu` (why Ablago asks) and 1–12 `fragen` (variants per answer with `wenn` count one by one) |
| `titel_mehrere`, `wozu_mehrere` | optional: used as soon as someone else in the household is named |
| `teil` | `alle` (default) concerns the whole household or business, `ich` only the person who answers |
| `je` | optional: `kind` or `erwachsen` – one page per child or per other adult, texts with `{person}` |
| `mehr` | optional: “There is another …” (`text`) repeats the page; its `titel` then with `{nr}` |
| `mappe` of a page | optional: the page creates this folder (as in `folgt`, plus `reiter` = name of the folder type and `leer` = name while there is none); it fills up next to the questions |
| `themen` | optional: up to 20 [topics in depth](#kennenlernen-themen) |
| `andere` | optional, only with `teil: ich`: the page can also be answered for other adults in the household; `titel` and `wozu` with `{person}` |
| `weiter` | optional: the page can be passed on to someone who knows more (from Ablago 0.358.0, dms #2523). `kurz` names the subject (“bicycle”), `ueber` completes “Will you tell me something about …?” (“your bicycle”); plus `beschriftungen`. Conditions on questions and consequences and the placeholders must then not name another page, because the other person only sees this one. Not with `je`, the question `haushalt`, in confidential topics, or with `teil: ich` without `andere` |
| `rechte` | optional: `true` shows the link **How to set it** to the help [Who may see what?](https://help.ablago.app/admin/aktuell/en/fuenf-schritte/#wer-darf-was) after `wozu` (from Ablago 0.358.0, dms #2592). Fits where the text talks about who may see something |
| `art` of a question | `auswahl` (choice with 1–40 `antworten`; `mehrere: true` for several, `dicht: true` for long lists, `aus` instead of `antworten` takes the lines of earlier lists), `eingabe` (text), `zahl` (number), `haushalt` (people with first and last name, adult or child; the own last name is suggested), `datum` (date; `genau: monat` or `monatsanfang`: month and year only, stored as the last or first day; `monat` is a deadline, `monatsanfang` a beginning, which decides when Ablago asks back about an unusual date), `liste` (free lines; `plus` = name of the button), `personen` (people from the household; `mehrere`, `wen: alle` includes children) or `zeilen` (for each answer of the questions in `aus`: who looks after it, plus provider and number; `nummer` = name of that field, `weitere` = name of the button for another one, such as “Add another meter”, `extra` = another choice such as “Included in the rent”). On `eingabe` and `datum`, `nachsehen: true` shows the button “I don’t know right now”, for details people would have to get up for |
| `ich` of an `eingabe` | `vorname` or `nachname`, once each: here people confirm their own name (dms #2625). It is prefilled with the name of their account; from then on `{name}`, `{vorname}` and `{nachname}` are as confirmed. Only in the short questions and on a page without `je`, `andere`, `mehr` and `weiter` |
| `neben`, `schmal` of an `eingabe` | `neben: true` puts the field on one line with the one before, `schmal: true` makes it as narrow as a house number |
| `kurz`, `still` of a question | word before the answer on the notes; `still: true` leaves it out there |
| `leer`, `voll` of a question | line in the folder on the page while nothing is there, and afterwards with `{wert}` |
| `text`, `beispiel`, `hinweis` of a question | sub-question or field name, example in the empty field, help below it; the first question of a page may leave out `text` |
| `bild` of an answer | object the figure puts on the table: `auto`, `becher`, `blume`, `hammer`, `haus`, `helme`, `karten`, `karton`, `koffer`, `lupe`, `rad`, `rechner`, `schild`, `schluessel`, `stapel`, `tasse`, `uhr` |
| `sagt`, `allein` of an answer | short reply of the figure; `allein: true` excludes all other answers (“None of these”) |
| `wenn` | on a topic, page, question, answer or consequence: one condition or up to 5 that apply together – see below |
| `folgt` | on an answer or question: 1–20 consequences – see below |
| `beschriftungen` | wherever there are texts: the same texts for each further language (`en: { titel: … }`) |

**Conditions** name an **earlier** question and exactly one check: `eine_von` or `keine_von` (answers of a choice), `ab` (number at least this large; for `haushalt` the number of people, with `art: kind` or `art: erwachsen` only children or adults; for `liste` and `personen` the entries), `gefuellt: true` or, for `personen`, `andere: true` or `false` (does someone other than the person the page is about look after it?). On a consequence it may also be a later question, because Ablago works out consequences at the end. If a question no longer applies because someone changes an earlier answer, its old answer does not count.

**Consequences** are exactly one of these per entry:

| Consequence | Meaning |
| --- | --- |
| `paket: vertraege` | this package fits |
| `mappe: { typ: "haus:immobilie", name: Unser Haus, werte: { … } }` | prepare a folder with values; `name` is shown in the proposal, the values should cover all required fields, otherwise it ends up under “Still missing”; the package of the folder type then counts as fitting, too |
| `fehlt: Mietvertrag` | a paper that is still missing; adding `zu: wohnung` gives the `kennung` of the folder it belongs to |
| `naechstes: …` | next step; adding `wohin: postfaecher` shows **Open** next to the item, which leads to the *Mailboxes* page of the Workbench (only for people who may see it) |
| `notiz: …` | Ablago remembers the sentence |

Packages and folder types need not be installed yet, because the questions come first. The texts and values of a consequence may contain `{wert}` (the answer itself, for `haushalt` the first name), `{person}` (whom the page is about) and the key of any question, e.g. `{vermieter}`. If a placeholder is empty, Ablago leaves out the sentence or value. Titles and texts of pages may contain `{name}`, the person’s first name. There are also `{vorname}`, `{nachname}` and `{jahr}` (the current year), and in the consequences of `zeilen` `{zeile}`, `{wer}`, `{anbieter}` and `{nummer}`. These names cannot be keys of questions.

**People** are folders `basis:person`. A consequence with `kennung: person` completes the person the page is for (with `haushalt` everyone named) and does not create a second one:

```yaml
folgt:
  - mappe:
      typ: "basis:person"
      kennung: person
      gleich: [vorname, nachname]
      name: "{vorname} {nachname}"
      werte: { vorname: "{vorname}", nachname: "{nachname}", strasse: "{strasse}" }
```

**Values of a folder** are text, number, yes/no or a reference:

| Value | Meaning |
| --- | --- |
| `{ person: person }` | the person the page is about; instead of `person` also the key of a `personen` question or, in `zeilen`, `wer` |
| `{ personen: auto_wer }` | everyone chosen, for fields with several links |
| `{ konto: auto_wer }` | the user account of this person, for fields with `ziel: "dms:benutzer"` such as “Responsible” (from 0.359.0): the own account, the one assigned when passing on questions, or the only one with the same name. Without a clear match the field stays empty |
| `{ mappe: { … } }` | another folder created along with it, e.g. the provider (one level deep only) |
| `{ vorgabe: "paket:schluessel" }` | a preset |

`kennung` on a folder joins details from several consequences: first “Car”, then name and number plate in the topic. `gleich` names the fields by which Ablago recognises that the folder already exists; otherwise all values count. If it exists, Ablago only fills in empty fields.

**What is missing, per folder** (dms #2657): If the package brings an [automation template](#automatisierungsvorlagen) with the key `vervollstaendigen`, Ablago applies it once per folder after setting up, with everything missing there as `{eingabe}`:

```yaml
# inhalt/ablaufvorlagen.yaml
- schluessel: vervollstaendigen
  name: Bitte vervollständigen
  wann: { art: sofort }
  fragen: [empfaenger, text]
  karten:
    - { art: aufgabe, als: benachrichtigung, empfaenger: [{ art: frage }], text: "Bitte vervollständigen: {eingabe}" }
```

- **Folder:** the one from `zu`, otherwise the one in the same `folgt` list, otherwise the one of the page, otherwise the one of the person the page is for. If there is none, the item stays on the start page.
- **Recipient:** whoever is entered in the folder as `konto`, otherwise whoever is chosen in the row, otherwise whoever answered. Without a user, whoever answered gets it and the text starts with “for …”.
- **Set up again:** an open note gets the new text, one that was ticked off only comes back for something new.
- If the template is missing, turned off or does not fit the folder, everything stays on the start page as before.

**Suggesting companies and people** (dms #2658): If an answer goes unchanged into the field `name` of a `basis:organisation` or the field `nachname` of a `basis:person`, the field suggests whom the person may see in the Library and whom they have already named in the conversation. This applies to `eingabe`, `liste` and the provider in `zeilen`; the package does not have to state anything. If the values of the organisation contain a fixed `art`, e.g. `art: Bank`, organisations of that kind come first.

### Topics in depth { #kennenlernen-themen }

After the short questions the person can pick topics in any order (dms #2522), even days later. The pages of a topic have the same form as above.

```yaml
themen:
  - schluessel: t_fahrzeuge
    titel: Fahrzeuge
    kurz: Kennzeichen, HU und wer fährt      # keywords while nothing is noted
    minuten: 2                               # rough duration, otherwise estimated
    wenn: { frage: fahrt, eine_von: [auto] }
    seiten:
      - schluessel: auto
        titel: Dein Auto
        wozu: Dann denke ich an die HU.
        mehr: { text: Es gibt noch ein weiteres Auto, titel: "Dein {nr}. Auto" }
        mappe:
          typ: haushalt:fahrzeug
          name: "{auto_name}"
          reiter: Fahrzeug
          leer: Dein Auto
          werte: { name: "{auto_name}", hu: "{auto_hu}", halter: { person: auto_wer } }
        fragen:
          - { schluessel: auto_name, art: eingabe, text: Wie nennst du es? }
          - { schluessel: auto_hu, art: datum, genau: monat, text: Nächste HU, leer: "HU: offen", voll: "HU: {wert}" }
          - { schluessel: auto_wer, art: personen, text: Wem gehört es? }
```

There are also `teil` (`alle` or `ich`), `kennt` (key of a short question whose answer already counts as noted here) and `vertraulich: true`: the notes and the overview then only say that something has been noted.

Ablago checks the file when installing and updating and rejects errors with position and reason (de/en), e.g. `inhalt/kennenlernen.yaml: seiten[1].fragen[1]: wenn: “wohnort” is not an earlier question.` The same check runs in [`pakete-pruefen`](#pakete-mit-ablago-pruefen).

**In the core:** `pruefeKennenlernen` (`shared/src/kennenlernen-pruefen.ts`) checks, package management stores the questions with the installed package (`daten.kennenlernen`); an update without the file removes them. `Durchgang` (`kennenlernen-ablauf.ts`) works out which pages apply, `folgenAus` (`kennenlernen-folgen.ts`) what follows from the answers – without creating anything, the same for server and interface.

## Checking { #prufen }

```sh
pip install pyyaml jsonschema
python3 werkzeuge/pruefen.py pakete/mein_paket      # schema, required files, links, licence, changelog
python3 werkzeuge/katalog.py --probe /tmp/katalog    # can the catalogue be built?
```

The same checks run in the pull request. A published package never changes: every change needs a higher version and an entry in `CHANGELOG.md`.

## Checking packages with Ablago { #pakete-mit-ablago-pruefen }

`pruefen.py` checks the format; whether Ablago really installs a package only the installer can tell. It comes as the command `pakete-pruefen` in the image of every Ablago version: it reads the package folders (like `liesPaket` on upload), packs them like the registry and installs them with the real installer of this version into an empty library in memory – no database server, no network, no account.

```sh
docker run --rm -v "$PWD/pakete:/pakete:ro" ghcr.io/motom001/dms:<version> pakete-pruefen /pakete/basis /pakete/vertraege
docker run --rm -v "$PWD/pakete:/pakete:ro" ghcr.io/motom001/dms:<version> pakete-pruefen /pakete    # all packages
```

- **Order:** the folders can be given in any order; Ablago installs the dependencies first. A folder without `manifest.yaml` but with package folders inside (e.g. `pakete/`) stands for all of them – inside the container no shell expands a `*`.
- **Update old → new:** if the same id appears in several versions, Ablago installs the oldest and then updates version by version; a package with `ersetzt` counts as the update of the replaced id (move). The same version twice with the same content counts once; with different content it is an error (increase the version).
- **Output:** `OK` or `FEHLER` (`ERROR` with `--sprache en`) per package with the reasons – the same texts the preview in Ablago shows – and below them the notes of the preview (they do not fail anything). Exit code 0 if everything is fine, 1 if at least one package fails, 2 for wrong usage.
- **Options:** `--ablago <version>` checks `dms` in the manifest against another version, `--ohne-beispiele` leaves out the examples (otherwise Ablago installs them, like the tick box in the interface), `--json` or `--ergebnis <file>` give the result as JSON, `--sprache en` gives all output in English.

What the command does **not** check: the origin (the packages sit in a catalogue in memory that counts as the official one – signature and confirmations do not apply), the code (`code/modul.wasm` is stored but not run; without a built module there is only a note) and rules only PostgreSQL knows. The library in memory is the same as in Ablago's server tests; there the installations of this command also run against PostgreSQL for comparison.

**In the CI of dms-registry** – packages against a fixed Ablago version, in a pull request also the update from the state on `main` (unchanged packages count once):

```yaml
      - name: Check packages with Ablago
        run: |
          git worktree add -q "$RUNNER_TEMP/main" origin/main
          docker run --rm -v "$RUNNER_TEMP/main/pakete:/alt:ro" -v "$PWD/pakete:/neu:ro" \
            ghcr.io/motom001/dms:<version> pakete-pruefen /alt /neu
```

Without Docker, in Ablago's repository: `npm ci && npm run build`, then `node server/dist/pakete-pruefen.js <folder…>` (or during development `node --import tsx server/src/pakete-pruefen.ts <folder…>`). Ablago itself checks all packages from `dms-registry` `main` against its own state this way in every pull request (job `katalog-pakete`, warnings only) – so that a stricter check in the core does not silently break catalogue packages.

## Pull request and catalogue { #pull-request-und-katalog }

1. Pull request with `Closes #…`; every commit carries a `Signed-off-by:` (`git commit -s`).
2. After the merge, CI builds an archive `<id>-<version>.zip` per package version and the catalogue `katalog.json` with SHA-256, signs the catalogue (`katalog.sig`, see below) and puts everything on the branch `gh-pages`. Ablago finds the package on the next **Fetch catalogue**.

## Signed catalogue { #signierter-katalog }

From Ablago 0.141.0, Ablago checks **where** a catalogue comes from (#594, registry: motom001/dms-registry#74). The checksum per archive only proves that a package didn't break on the way; the signature over `katalog.json` proves that the whole catalogue – and with it every checksum in it – comes from the Ablago project.

- **Method:** Ed25519 over the **exact bytes** of `katalog.json`. Ablago checks with `crypto.verify` from Node, without a further dependency (`server/src/pakete/katalogsignatur.ts`).
- **`katalog.sig`** is next to `katalog.json`, separately, so that older Ablago versions read the catalogue unchanged:

    ```json
    { "format": 1, "verfahren": "ed25519", "schluessel": "6d868387314e64df", "signatur": "<64 bytes, Base64>", "erstellt": "2026-11-02T10:00:00Z" }
    ```

- **Identifier and fingerprint** of a key: SHA-256 over the 32 bytes of the public key, hexadecimal. The identifier is the first 16 characters, the fingerprint all 64 in groups of four. `werkzeuge/signieren.py fingerabdruck <file.pub>` in the registry calculates the same way.
- **Two project keys:** signing key (secret in the registry's CI) and reserve key (offline with the maintainer). Both public keys are fixed in Ablago; a signature with either of them is valid.
- **`erstellt`:** Ablago remembers per catalogue the newest validly signed state (setting `paket_katalog_staende`, part of the backup) and rejects an older one online – that way no old catalogue with a package version that has since been fixed can be slipped in. A bundle file (without internet) only shows "state of …" and warns from 90 days.
- **Only validly signed is official (#1351):** if the official catalogue's signature is missing (404/410), can't be fetched (`nichtgeprueft`) or is invalid, it counts like an outside source: the origin must be confirmed, the log records it, and packages from it never get the publisher `app.ablago`. Ablago rejects states older than the last validly signed one even then; only a validly signed state is remembered. `pakete-pruefen` signs its in-memory catalogue with a key just for that run.
- **Redirects:** when fetching catalogue, signature, key and archives, Ablago only follows redirects to `https://` addresses (at most five).

### Replacing the project keys { #projektschluessel-austauschen }

The public keys are in **one** place: `server/src/pakete/projektschluessel.ts`. There are the maintainer's real keys (`signier.pub` and `reserve.pub` from motom001/dms-registry#74, `test: false`); their fingerprints are in `SECURITY.md`. Ablago 0.141.0 to 0.144.1 still had test keys in this place.

| Key | Identifier | Fingerprint |
| --- | --- | --- |
| Signing key | `6d868387314e64df` | `6d86 8387 314e 64df 715c a3bd 9856 58d5 f888 c0ea 7cab ac91 a43f 9b99 6052 e728` |
| Reserve key | `4543c81b5ccf522d` | `4543 c81b 5ccf 522d f5a3 5e76 6660 8774 5f6c ae42 4722 3b6d 91c9 63cc 34b0 3954` |

The fingerprint is SHA-256 over the **32 bytes** of the key, not over the whole DER file (the 44 bytes that `openssl pkey -pubin -outform der` outputs). Whoever runs `sha256sum` over the DER file gets a different value.

**Tests** never sign with the built-in keys. They pass their own test keys: `TEST_PROJEKT` from `server/test/katalogschluessel.ts` as the option `projektSchluessel` to the `Paketverwaltung` or to `projektSchluessel(TEST_PROJEKT)`. Only code sets this option; in operation there is **no** environment variable and no setting for it – otherwise an outside key could be smuggled in as "Ablago project". With test keys the preview shows "still checks with test keys" (`test: true`). The test "Projektschlüssel" checks that the built-in keys aren't test keys, that their fingerprints are exactly like this in `SECURITY.md` and `SECURITY.en.md` and that a catalogue signed with test keys counts as invalid in operation.

This is how the keys are replaced (new pair, e.g. after losing the signing key):

1. The maintainer creates the key pair on their own computer (instructions in the registry's README, section "Katalog signieren") and publishes the public key.
2. Replace the PEM text in `server/src/pakete/projektschluessel.ts` (`test` stays `false`).
3. Calculate the fingerprints (`python3 werkzeuge/signieren.py fingerabdruck signier.pub` in the registry) and enter them in `SECURITY.md`, `SECURITY.en.md`, in the test "Projektschlüssel" and in the table above; in the registry put the public key under `schluessel/` and enter the fingerprints in `README.md` and `README.en.md`.

If the signing key fails (lost or compromised), the registry continues to sign with the reserve key; Ablago accepts that without an update. Afterwards a new pair (new reserve key) comes with an Ablago release.

## Your own catalogue with your own key { #eigener-katalog-mit-eigenem-schluessel }

Whoever runs a catalogue themselves (see below, "Testing your own package") can sign it too. Ablago handles the key like SSH on first contact:

1. **Create the key pair** – on your computer, not on the web server:

    ```sh
    openssl genpkey -algorithm ed25519 -out katalog.pem
    openssl pkey -in katalog.pem -pubout -out katalog.schluessel
    ```

2. **Sign** after every build of the catalogue, with the registry's tool:

    ```sh
    python3 werkzeuge/katalog.py <folder>
    python3 werkzeuge/signieren.py signieren <folder> --schluessel katalog.pem --oeffentlich katalog.schluessel
    ```

    It writes `<folder>/katalog.sig` and checks it straight away with the public key.
3. **Publish:** `katalog.json`, `katalog.sig` and `katalog.schluessel` are in the same folder on an HTTPS server. `katalog.pem` stays with you.
4. **Name the fingerprint:** `python3 werkzeuge/signieren.py fingerabdruck katalog.schluessel` – put it on your website. Whoever adds your catalogue in Ablago sees the fingerprint and is meant to compare it with this. Ablago only takes over the key after this confirmation.

Afterwards Ablago requires a **valid signature** for this catalogue: if it is missing or doesn't fit, it doesn't accept the catalogue (and records this in the log). In return nobody has to confirm the origin when installing any more. Here too: an `erstellt` older than last seen is rejected.

**Changing the key:**

- **Orderly:** sign the new public key with the previous one and put the signature next to it as `katalog.schluessel.sig` (format like `katalog.sig`):

    ```sh
    openssl genpkey -algorithm ed25519 -out neu.pem
    openssl pkey -in neu.pem -pubout -out neu.schluessel
    python3 werkzeuge/signieren.py signieren-datei neu.schluessel --schluessel katalog.pem --ziel katalog.schluessel.sig
    mv neu.schluessel katalog.schluessel   # then sign the catalogue with neu.pem
    ```

    Ablago takes over the new key without asking, shows a notice and records the change in the log. Leave `katalog.schluessel.sig` there for a while (about half a year): an Ablago that only fetches the catalogue again later still needs the proof.
- **Without the old key** (lost): Ablago **locks** the catalogue with a clear warning until an admin confirms the new fingerprint. Let your users know and name the new fingerprint on your website.

A catalogue **without** `katalog.schluessel` stays as before: it works, but every installation from it requires confirming the origin.

## Testing your own package { #eigenes-paket-testen }

Before your package goes into the catalogue, you try it out in your own Ablago – best in a test DMS (e.g. with [demo data](https://help.ablago.app/admin/aktuell/en/demodaten/)):

1. Expand **Workbench → Packages → ▸ Expert mode**.
2. Zip the package folder, e.g. `cd pakete/mein_paket && zip -r ../../mein_paket.zip .`, and choose it under **Upload package**. A folder before `manifest.yaml` (e.g. `mein_paket/manifest.yaml`) doesn't matter. Ablago checks the package like a catalogue package and shows the preview; format errors are collected there.
    - **Limits:** at most **128 MB** as a ZIP (the same limit in the catalogue, when uploading, in the bundle file and when creating a package; the registry's `pruefen.py` and `katalog.py` reject larger packages), unpacked at most 20 MB without `code/` (128 MB also apply to `code/`) and 500 files. An uploaded package stays ready for installation for 30 minutes; afterwards upload it again.
3. Install (confirm the origin), look at it, change it. For an update, **raise the version** and upload again – Ablago updates as with an update from the catalogue (only adding). To start afresh, remove the package (works as long as there are no folders of its folder types).

Whether Ablago installs your package – also as an update and together with its dependencies – you can check faster without your own Ablago using [`pakete-pruefen`](#pakete-mit-ablago-pruefen).

You can also test several packages as your own catalogue: `python3 werkzeuge/katalog.py <folder>` builds `katalog.json` and the archives; put the folder on an HTTPS server and enter the address of `katalog.json` in expert mode under **Further sources**.

## Outlook { #ausblick }

- **Tours and tips from packages** (#831, #832): Ablago reads `inhalt.rundgaenge` and `inhalt.tipps` – see [tours](entdecken.md#paket-rundgaenge) and [tips from packages](entdecken.md#paket-tipps); the check in the registry comes with [dms-registry #132](https://github.com/motom001/dms-registry/issues/132).
- **Packages with code** have existed since 0.88.0: WebAssembly modules that react to events and work via the API with confirmed permissions – see [Packages with code](pakete-code.md), with the overview of the [core's interfaces](pakete-code.md#schnittstellen) (vectors, answers, recognition, text recognition, [converting files](pakete-code.md#dateien-umwandeln), [supplying full text](pakete-code.md#volltext-liefern)).
