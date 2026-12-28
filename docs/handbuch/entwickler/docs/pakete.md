# Pakete entwickeln

Pakete erweitern Ablago um fertige Mappentypen, Ansichten und Beispiel-Mappen. Wer verwaltet, installiert sie unter **Werkbank → Pakete** aus dem offiziellen Katalog (siehe [Administratorhandbuch → Pakete](https://help.ablago.app/admin/aktuell/pakete/)).

## Wo Pakete liegen

Alle offiziellen Pakete liegen im Repository **[motom001/dms-registry](https://github.com/motom001/dms-registry)**, ein Ordner je Paket unter `pakete/<id>/`. Dort gelten dieselben Regeln wie in Ablago: erst ein Issue als User Story, umgesetzt wird, was im Status *Backlog* steht. Die Regeln für Pakete (Lizenzen, Verbotenes, Namen) stehen in [REGELN.md](https://github.com/motom001/dms-registry/blob/main/REGELN.md).

## Paketarten und gleiche Kennungen { #paketarten }

Bevor du ein Paket anlegst, klär seine **Art** – die Regeln dazu stehen in [REGELN.md, „Paketarten“](https://github.com/motom001/dms-registry/blob/main/REGELN.md#paketarten) (dms-registry #157):

- **Grundlagen-Paket** Basis (Organisation, Person, Ablageort) – immer dabei, alle Vorlagen-Pakete hängen davon ab.
- **Vorlagen-Pakete** bringen Mappentypen, Ansichten und Automatisierungen für einen Bereich (Haushalt, Fahrzeuge, Verträge, Rechnungen). Sie dürfen Code mitbringen, der **nur ihre eigenen Mappentypen** pflegt, z. B. Status und Fristen berechnen.
- **Funktions-Pakete** bringen Code für alle Mappen, aber keine Mappentypen (Texterkennung, PDF/A, KI).
- **Ergänzungen** erweitern genau ein anderes Paket (`ergaenzt`). Dessen Rechte und Felder ändern sie nicht; [Zusätze an seinen Mappentypen](#typzusaetze) wie weitere Auswahlwerte sind erlaubt.
- **Sprachen** und **Automatisierungs-Pakete** bringen nur Texte bzw. nur Automatisierungen.

Zwei Regeln halten die Pakete zusammen:

- **Ein Mappentyp lebt in genau einem Paket.** Andere Pakete verweisen darauf (`vertraege:vertrag`) und nennen es unter `abhaengigkeiten`.
- **Gleiche Kennungen für gleiche Bedeutung** – `von`, `an`, `betrag`, `datum`, `betrifft`, `steuerjahr`, `zustaendig`, `verbleib_original` … (Liste in [REGELN.md, „Gleiche Kennungen“](https://github.com/motom001/dms-registry/blob/main/REGELN.md#gleiche-kennungen)). Dann zeigen Trefferlisten und Ansichten über mehrere Mappentypen dieselben Spalten. Die Beschriftung darf je Typ sprechen („Anbieter“, „Rechnungssteller“), die Kennung nicht. `pruefen.py` weist bei neuen Feldern auf Abweichungen hin. Die Post in Ablago hält sich daran (seit 0.242, #1042): `von` (Text) und `an` (Verweis auf einen Benutzer). Die Erkennung nutzt beide in Mappentypen (#1043): Ein Verweisfeld `von` (Aussteller) bekommt nie eine eigene Organisation oder Person des Haushalts – nur bei einem ausgehenden Beleg als Vorschlag mit Hinweis –, `an` (Empfänger) bleibt bei eingehenden Belegen leer.
  - **Wie Ablago Spalten zusammenführt:** Eine Ansicht mit mehreren Mappentypen zeigt die Spalten einer Trefferliste, die **jeder** Typ unter derselben Kennung hat (Pakete: `standard`), und davon nur Felder, die es in jedem Typ mit **gleicher Kennung und gleicher Feldart** gibt (bei Verweisen zählt die Feldart, nicht das Ziel); sonst nur die Systemspalten. Bedingungen und die erweiterte Suche über mehrere Typen verlangen bei Verweisen zusätzlich **dieselben Zieltypen**. Die Beschriftung zählt nie – nur die Kennung. Ein `von` als Text (Post) und ein `von` als Verweis (Vertrag) sind deshalb keine gemeinsame Spalte.

**Text-Vorlagen** (z. B. ein Kündigungsschreiben) bringt ein Paket nur als Markdown unter `inhalt/vorlagen/` mit: kein HTML, keine Bilder, Links nur `https:`, keine Passwortfelder als Platzhalter. `pruefen.py` lehnt anderes ab, und Ablago prüft beim Installieren dasselbe (#1038, #1040).

## Ein Paket anlegen

```sh
git clone https://github.com/<du>/dms-registry && cd dms-registry
werkzeuge/neues-paket.sh mein_paket "Mein Paket"   # kopiert vorlage/ nach pakete/mein_paket/
```

Dann ausfüllen:

| Datei | Inhalt |
| --- | --- |
| `manifest.yaml` | `schema: 1` (Pflicht), Id, Name, Version (SemVer), Beschreibung, Autor, Lizenz, nötige Ablago-Version (z. B. `">=0.63.0"`), Abhängigkeiten, `inhalt` mit den Pfaden der Inhaltsdateien (z. B. `mappentypen: inhalt/mappentypen.yaml`), optional `code` |
| `inhalt/mappentypen.yaml` | Mappentypen mit Feldern, Registern, Titel und Trefferliste |
| `inhalt/sichten.yaml` | Ansichten mit Elternansicht, Mappentypen und Bedingungen |
| `inhalt/beispiele.yaml` | optional: Beispiel-Mappen mit erfundenen Daten |
| `inhalt/beispiele/…` | optional (ab Ablago 0.223.0): Beispiel-Dokumente zu den Beispiel-Mappen (PDF, PNG, JPEG), nur erfundene Inhalte |
| `inhalt/vorgaben.yaml` | optional (dms #1038): Vorgaben – Mappen zum Behalten mit fester Kennung, z. B. Vertragsarten |
| `inhalt/vorlagen/…` | optional (dms #1038): Text-Vorlagen der Vorgaben, schlichtes Markdown (`.md`) |
| `inhalt/wortlisten.yaml` | optional (ab Ablago 0.127.0): Gruppen gleichbedeutender Wörter für die Suche |
| `inhalt/automatisierungen.yaml` | optional (ab Ablago 0.177.0): vorgefertigte Automatisierungen, immer mit angelegt; nach der Installation aus – außer denen, deren Schalter im Installationsdialog an steht (seit 0.233.0 mit `eingeschaltet: true` vorbelegt) |
| `inhalt/ablaufvorlagen.yaml` | optional (ab Ablago 0.256.0, `DMS_ABLAUFVORLAGEN_AB`): [Automatisierungsvorlagen](#automatisierungsvorlagen) für das Menü „Mappe“ – nur Aufgaben und Benachrichtigungen |
| `inhalt/rundgaenge.yaml` | optional (dms #831): [Rundgänge](entdecken.md#paket-rundgaenge) durch eine Aufgabe |
| `texte/<sprache>/entdecken.json` | optional (dms #1307): Texte der Rundgänge und Tipps je Sprache, Deutsch als Grundsprache ([Sprachen](entdecken.md#paket-rundgaenge-sprachen)); ältere Pakete schreiben sie direkt in die YAML-Dateien |
| `inhalt/tipps.yaml` | optional (dms #832): [Tipps](entdecken.md#paket-tipps), höchstens 20, auch „Neu in Version …“ |
| `inhalt/region.yaml` | optional (ab Ablago 0.333.0, `DMS_REGIONSPAKETE_AB`, dms #1696): [Regionspaket](#regionspakete) – Feiertage und Regionen eines Landes als Regeln |
| `inhalt/steckbriefe.yaml` | optional (ab Ablago 0.357.0, `DMS_STECKBRIEFE_AB`, dms #2331): [Steckbriefe](#steckbriefe) – woran Ablago verbreitete Standardbriefe sicher erkennt |
| `inhalt/typzusaetze.yaml` | optional (ab Ablago 0.357.0, `DMS_TYPZUSAETZE_AB`, dms #2441): [Zusätze](#typzusaetze) an Mappentypen des ergänzten Pakets – Auswahlwerte, Erkennungswörter, Hilfetexte |
| `inhalt/notfall.yaml` | optional (ab Ablago 0.355.0, `DMS_NOTFALL_AB`, dms #2279): [Notfall-Übersicht](#notfall) – was die Seite „Im Notfall“ an einer Person von diesem Paket zeigt |
| `inhalt/kennenlernen.yaml` | optional (ab Ablago 0.357.0, `DMS_KENNENLERNEN_AB`, dms #2519): [Kennenlernen](#kennenlernen) – Fragen beim Einstieg und was aus den Antworten folgt |
| `README.md`, `LICENSE`, `CHANGELOG.md` | Beschreibung, Lizenztext, Änderungen je Version |
| `tests/erwartung.yaml` | was nach der Installation da sein muss |

### Paket aus deinem Ablago erstellen { #paket-aus-deinem-dms-erstellen }

Statt mit der Vorlage zu beginnen, kannst du Mappentypen und Ansichten, die du in Ablago gebaut hast, unter **Werkbank → Pakete → Paket erstellen** exportieren (ab Ablago 0.86.0, siehe [Administratorhandbuch → Paket aus deinem Ablago erstellen](https://help.ablago.app/admin/aktuell/pakete/#paket-aus-deinem-dms-erstellen)). Das Ergebnis ist ein ZIP mit einem Ordner `<id>/` im Format der Registry – `manifest.yaml`, `inhalt/mappentypen.yaml`, `inhalt/sichten.yaml`, ggf. `inhalt/beispiele.yaml`, `README.md` aus der Beschreibung, `CHANGELOG.md`, `LICENSE` mit dem vollen Lizenztext und `tests/erwartung.yaml`. Es besteht `werkzeuge/pruefen.py`; entpackt unter `pakete/` ist es ein fertiger Paketordner für einen Pull Request (README und Beschreibung lohnt es sich noch auszubauen).

**Mindestversion beim Erstellen (dms #651):** „Paket erstellen“ ermittelt die nötige Ablago-Version selbst – `mindestversion()` in `server/src/pakete/erstellung/mindestversion.ts`. Grundlage ist 0.86.0 (seit dem gibt es „Paket erstellen“); jede benutzte Funktion aus `MINDEST_FUNKTIONEN` kann sie anheben: Verweise auf Mappentypen von Ablago (0.75.0), Verweise zwischen Beispielen (0.79.0), `erkennung` an Feldern (0.113.0), `format`, `landFeld` und Datumsgrenzen `min`/`max` (0.121.0), Beispiel-Dokumente (0.223.0), Feldarten `zeitraum` und `prozent` und `negativ` an Beträgen (`FELDARTEN_AB`, #1035), Feldart `tabelle` (`DMS_TABELLE_AB`, #1030), `vorbelegen` an Verweisfeldern (`DMS_VORBELEGEN_AB`, #1037), `gehoertZu` (`DMS_TEILE_AB`, #1031), „zeigt auf die Vorgabe“ in Anzeige-Bedingungen (`DMS_VORGABEN_AB`, #1038), Feldart `zusammengesetzt` (`DMS_ZUSAMMENGESETZT_AB`, #1050), `archiv` am Mappentyp (`DMS_ARCHIV_PAKET_AB`, #1051), `merkmal`, `schreibschutz` und „zeigt auf eine eigene Organisation“ (`DMS_ORGANISATION_AB`, #995), `genauigkeit: monat` an Datumsfeldern (`DMS_DATUM_MONAT_AB`, #1722), `genauigkeit: jahr` und `monatstag` (`DMS_DATUM_JAHR_AB`, #1715), die Erkennungsart `code` (`DMS_CODES_AB`, #1723), Feldkennung `erkennung.kennung` und `abgleich` (`DMS_KENNUNG_AB`, #1717), `uebernehmen` an Verweisfeldern (`DMS_UEBERNAHME_AB`, #1717), `gegenseite` an Verweisfeldern (`DMS_GEGENSEITE_AB`, #2654), `abweichungen` an Feldern (`DMS_ABWEICHUNGEN_AB`, #2655). Zur Auswahl stehen dann `>=X.Y.0` von der Mindestversion bis zur eigenen Version (`dmsOptionen()`; Minor-Versionen, die es nie gab, fehlen). **Bringt das Paketformat etwas Neues, das „Paket erstellen“ mitnimmt, gehört es in `MINDEST_FUNKTIONEN`** – mit Test in `server/test/paketerstellung.test.ts`. Die Lizenz ist eine freie aus der Positivliste, eine eigene (`LicenseRef-<Name>`, Text als `LICENSE`) oder keine (`NONE`); Ablago installiert alle drei, `pruefen.py` lässt in den Katalog nur die Positivliste.

So bildet der Export Ablago auf das Paketformat ab:

| In Ablago | Im Paket |
| --- | --- |
| eigener Mappentyp | Eintrag in `mappentypen.yaml`; Kennung aus der Kennung des Typs, bleibt über Versionen gleich (gemerkt) |
| Typ oder Ansicht aus einem installierten Paket | nicht kopiert, sondern `abhaengigkeiten: { <paket>: ">=<installierte Version>" }`, Verweise als `<paket>:<kennung>` |
| Verweis auf Benutzer, Rolle | `dms:benutzer`, `dms:rolle` (dann `dms` mindestens `>=0.75.0`) |
| Verweis auf den Ablageort | `basis:ablageort` mit `abhaengigkeiten: { basis: ">=1.6.0" }` (seit 0.212; `dms:ablageort` ist ein veralteter Alias) |
| Ansicht auf einen eigenen, nicht gewählten Typ (#656) | `fremde_typen: [{ kennung, name }]` an der Ansicht – Kennung des Typs (bzw. `<paket>:<kennung>`, wenn er in einem früher exportierten Paket steckt); dann `dms` mindestens `>=0.178.0` |
| Standard-Trefferliste | `trefferliste`, ihre Sortierung als `sortierung`; weitere Trefferlisten fehlen |
| Symbol der Ansicht (#428) | `symbol` an der Ansicht |
| Bedingung auf ein Feld | `{ feld, operator, wert }`, dynamische Werte (heute, ich …) als Objekt; Bedingungen auf Anzahlen, Favoriten, Fristen und auf feste Mappen fehlen |
| gewählte Beispiel-Mappen | `beispiele.yaml` mit `schluessel` und `{ beispiel: … }` für Verweise untereinander; ohne Passwörter und Verweise auf nicht gewählte Mappen |
| ihre Dokumente (nur mit „Mit ihren Dokumenten“, #878) | PDF, PNG und JPEG unter `inhalt/beispiele/beispiel_<n>/`, im Beispiel unter `dokumente` mit `titel` (Name in Ablago), `datum` und `register`; andere Dateiarten bleiben mit Hinweis draußen; dann `dms` mindestens `>=0.223.0` |
| Archivmodus (dms #1051) | `archiv: { jahre, stichtag, leererStichtag }` am Mappentyp – Stichtag nur, wenn sein Feld mitkommt; dann `dms` mindestens `>=0.237.0` |
| Nummernkreis am Feld, Berechtigungen | fehlen (das Format kennt sie nicht); die Prüfung nennt sie |

## Paketformat (verbindlich)

Das Format beschreiben die JSON-Schemas in der Registry: [`schema/manifest.schema.json`](https://github.com/motom001/dms-registry/blob/main/schema/manifest.schema.json) und [`schema/inhalt.schema.json`](https://github.com/motom001/dms-registry/blob/main/schema/inhalt.schema.json). Die Vorlage zeigt jede Angabe mit Kommentar. Ablago liest genau dieses Format:

- **Manifest:** `schema: 1` ist Pflicht; ein anderer Wert wird abgelehnt. `inhalt` nennt die Dateien mit `mappentypen`, `sichten`, `beispiele`, `wortlisten` und `automatisierungen` (Pfade relativ zum Paketordner). Das Schema kennt außerdem `inhalt.rollen`; Ablago liest es nicht.
- **Symbol einer Ansicht** (dms #428): `symbol: <name>` an einer Ansicht in `sichten.yaml`, ein Lucide-Name aus der festen Liste in [`shared/src/ansichtsymbole.ts`](https://github.com/motom001/dms/blob/main/shared/src/ansichtsymbole.ts) (z. B. `house`, `car`, `euro`, `heart-pulse`, `mail`). Die Liste gehört zur Ablago-Version; Namen werden nie umbenannt oder entfernt, nur ergänzt. Einen unbekannten Namen (Paket für eine neuere Version) liest Ablago als „ohne Symbol“, ohne Fehler. **Seit #1519 sind es 259 Symbole in 16 Gruppen** (vorher 76; die neuen 183 ab der Version, die das Änderungsprotokoll unter #1519 nennt). Ein Paket, das ein neues Symbol nutzt, läuft auch auf älterem Ablago – die Ansicht steht dort nur ohne Symbol; soll das Symbol sicher erscheinen, `dms: ">=<diese Version>"` setzen. Die 17 Symbole des Paketkatalogs (dms-registry `werkzeuge/symbole/`) sind alle in der Liste. Die Formen erzeugt [`.github/werkzeuge/ansichtsymbole-formen.mjs`](https://github.com/motom001/dms/blob/main/.github/werkzeuge/ansichtsymbole-formen.mjs) aus `lucide-static` 1.76.0 – nie von Hand abtippen; neue Namen gehören zuerst in die Liste (Bedeutung de/en, Gruppe), dann Formen neu erzeugen.
- **Unbekannte Felder** (dms #635): Felder, die Ablago nicht kennt, ignoriert es – im Manifest (oben und in Unterabschnitten wie `autor`, `inhalt`, an Mappentypen, Ansichten und Beispielen), in `katalog.json` und im Verzeichnis einer Sammeldatei. So brechen neue optionale Felder (z. B. `symbol`, `kuerzel`, `kategorien`) ältere Ablago nicht; neue Felder sind deshalb immer optional. Abgelehnt wird nur ein anderes Format: `schema` bzw. `format` ungleich 1. Die Signatur gilt weiter über die rohen Bytes von `katalog.json`, unbekannte Felder eingeschlossen. Der Test `server/test/unbekannte-felder.test.ts` hält das fest.
- **Paket-Id** (`id`, dms #1084): Kleinbuchstaben, Ziffern und `_`, beginnt mit einem Buchstaben, 2 bis 40 Zeichen – z. B. `haus_und_garten`. Dazu darf **ein** Punkt mit einem Zusatz (bis 20 Zeichen) stehen: `<hauptpaket>.<zusatz>`, z. B. `texterkennung.fra`. Der Punkt heißt „ergänzt das Hauptpaket“ – ein solches Paket muss `ergaenzt: <hauptpaket>` angeben (siehe *Ergänzungen*), sonst lehnt Ablago es ab. `dms` ist vergeben. Ids mit Punkt kennt Ablago ab 0.229.0; solche Pakete geben `dms: ">=0.229.0"` an.
- **Kennungen** (`schluessel` bei Mappentypen, Ansichten, Automatisierungen und Beispielen, `key` bei Feldern und Registern) sind im Paket lokal, bis 60 Zeichen. Ablago speichert Paket und Schlüssel getrennt; nach außen heißt ein Mappentyp aus einem Paket überall **`paket:schluessel`** – wie in Verweisen, z. B. `basis:person` (bis 0.228 `basis_person`; das war doppeldeutig, weil Paket `haus` + Typ `garten_pflanze` und Paket `haus_garten` + Typ `pflanze` dieselbe Kennung ergaben). Die Grenzen sind keine technischen – Kennungen sind Text, Mappentypen hängen per uuid zusammen –, sie halten Links, Dateinamen und Anzeigen lesbar. `shared/src/kennungen.ts` hält alle Muster an einer Stelle.
- **Herausgeber** (`herausgeber`, dms #1084): wer das Paket herausgibt, als umgedrehte Domain – Kleinbuchstaben, Ziffern und Bindestriche, mindestens zwei Teile, z. B. `org.example`; die offiziellen Pakete haben `app.ablago`. Ablago zeigt ihn neben dem Namen („Verträge · app.ablago“) und lehnt Installation und Update ab, wenn dieselbe Id schon von einem **anderen** Herausgeber installiert ist. `app.ablago` (auch `app.ablago.*`) nimmt Ablago nur aus dem offiziellen Katalog, aus einer Sammeldatei mit dessen Signatur oder als Datei, deren Prüfsumme dort steht. Höchstens 64 Zeichen, nur ASCII, kein Punycode (`xn--`). Andere Herausgeber zeigt Ablago als „nicht geprüft“, außer aus dem offiziellen Katalog (dort prüft sie das Projekt vor der Aufnahme, dms-registry #421) oder aus einem weiteren signierten Katalog – dann bindet es sie an dessen Schlüssel. Ergänzungen mit Punkt müssen denselben Herausgeber haben wie ihr Hauptpaket; Abhängigkeiten zählen nur vom selben Herausgeber oder vom Projekt. Pakete ohne `herausgeber` gelten als vom Herausgeber ihres Katalogs: aus dem offiziellen `app.ablago`, sonst unbekannt – dann gilt wie bisher, dass Updates nur aus derselben Quelle kommen; der erste angegebene Herausgeber gilt von da an. Ältere Ablago ignorieren das Feld.
- **Länder** (`laender`, dms #2435, dms-registry #423): für welche Länder das Paket gemacht ist, als Liste nach ISO 3166-1, z. B. `laender: [DE]` oder `[DE, AT]`. Nur angeben, wenn der Inhalt an ein Land gebunden ist (Gesetze, Fristen, Ämter, Vordrucke); ohne Angabe passt das Paket überall. Der Katalog trägt die Angabe der neuesten Version am Paket. Passt sie nicht zu Werkbank → Sprache und Region → Land, steht das Paket weiter unten, mit seinem Land und ohne Empfehlung, und die Vorschau weist beim ersten Installieren darauf hin. Gesperrt wird nichts. Ungültige Angaben lehnt Ablago mit dem Paket ab, im Katalog zählen sie als fehlend. Ältere Ablago ignorieren das Feld.
- **Dienst im Internet** (`dienst`, dms #2431, dms-registry #420): Anbieter und Kosten des Dienstes hinter den festen Adressen aus `code.netz`. In der Registry Pflicht für jede neue Version mit `code.netz`; Ablago zeigt sie in der Vorschau und auf der Paketseite, der Katalog trägt sie je Version.

    ```yaml
    dienst:
      anbieter: Beispiel GmbH
      ort: Deutschland                  # Sitz des Anbieters
      kosten: [freikontingent, abo]     # kostenlos | freikontingent | einmalig | abo | nutzung
      kostenText: { de: "25 im Monat frei, danach 5 € im Monat.", en: "25 a month free, then €5 a month." }
      preise: https://beispiel.example/preise
      datenschutz: https://beispiel.example/datenschutz
      impressum: https://beispiel.example/impressum
      serverstandort: Deutschland       # oder nicht_genannt
      daten: { de: "Die Rechnung als XML-Datei.", en: "The invoice as an XML file." }
      auftragsverarbeitung: https://beispiel.example/avv   # oder nicht_noetig
    ```

    `impressum`, `serverstandort`, `daten` und `auftragsverarbeitung` (dms #2449, dms-registry #432) sagen, wohin die Daten gehen. Ablago verlangt sie nicht, weil ältere Pakete sie nicht kennen; die Registry verlangt sie für neue Versionen. `kostenlos` steht allein; sonst ist `preise` Pflicht. Links nur `https://`. Ungültige Angaben lehnt Ablago mit dem Paket ab; fehlen sie, sagt es die Vorschau. Kosten sind ein heikler Punkt mit eigenem Haken. Bei einem Update fragt Ablago erneut, wenn eine Kostenart dazukommt oder der Anbieter wechselt, nicht bei einem neuen `kostenText`. Ältere Ablago ignorieren das Feld.
- **Ersetzte Ids** (`ersetzt`, dms #1084): Benennt ein Paket seine Id um, nennt es die alte(n) unter `ersetzt` (Text oder Liste, höchstens 5). Nur ein Update aus derselben, mindestens gleich vertrauenswürdigen Quelle und vom selben, bekannten Herausgeber zieht die Installation dann um – derselbe Eintrag mit Mappentypen, Mappen, Einstellungen, Code, Ereignissen und Automatisierungen, nur unter neuer Id; ein zweites Paket entsteht nicht. Im Katalog steht `ersetzt` am Paket. So ziehen die Zusatzsprachen von `texterkennung_fra` auf `texterkennung.fra` um.
- **Umbau** (`umbau`, dms #1041): Ein Update kann vorhandene Mappentypen **umbauen** – etwa wenn Haushalt Vertrag und Versicherung an das Paket Verträge abgibt (dms-registry #163). `umbau` im Manifest ist eine Liste von Schritten:

    ```yaml
    umbau:
      - von: haushalt:vertrag            # Typ, dessen Mappen umziehen (paket:schluessel; ohne Präfix ein früherer eigener Typ)
        nach: vertrag                    # Zieltyp: eigener Schlüssel oder paket:schluessel einer Abhängigkeit
        felder: { vertragspartner: von, kuendigungsfrist: kuendigungsfrist }   # alt → neu
      - von: haushalt:versicherung
        nach: vertrag
        felder: { versicherer: von, versicherungsnummer: vertragsnummer, beitrag: betrag }
        setzen: { art: { vorgabe: versicherung } }                             # fester Wert in leere Felder
        register: { unterlagen: dokumente }                                    # Dokumente: Register alt → neu
      - von: vermietung:mietvertrag
        nach: vertrag
        felder: { mietart: art }                                               # Auswahl → Verweis über den Titel (#1125)
        setzen: { kuendigungsfrist: { anzahl: 3, einheit: monate } }          # Zeitraum (#1125), auch P3M
    ```

    - **Übernehmen oder zusammenlegen:** Gibt es den Zieltyp noch nicht, **übernimmt** der erste Schritt dorthin den alten Typ mit seiner Id – Ansichten, Rechte-Regeln, KI-Zulassung, Automatisierungen und Direktlinks hängen an der Id und bleiben. Sonst werden die Typen **zusammengelegt**: Die Mappen wechseln mit ihrer Id in den Zieltyp, Verweisfelder, Verknüpfungsregister, Tabellen, Ansichten und Automatisierungen zeigen danach auf ihn, der leere alte Typ verschwindet (liegen noch Mappen im Papierkorb, bleibt er als eigener Typ). Berechnete Felder des übernommenen Typs (`berechnet: true`, dms #1034), die das Paket selbst als berechnet mitbringt, gehören danach ihm – auch wenn bisher das abgebende Paket sie berechnet hat (dms #1476). Ein Dokumentregister, das `register` einem anderen zuordnet, verschwindet danach, wenn das Paket es nicht mitbringt und nichts mehr darin liegt (auch nicht im Papierkorb).
    - **Werte:** `felder` ordnet alte Feldkennungen neuen zu; mehrere alte auf ein neues führen zusammen (der erste gefüllte Wert gilt). Passt ein Wert nicht zur neuen Feldart, versucht Ablago es: Text → Zeitraum („3 Monate“; „3 Monate zum Ende der Laufzeit“ als Vorschlag), Text → Zahl, Betrag, Datum oder Auswahl, Zahl ↔ Betrag, alles → Text. Verweise nur auf Mappen, die das neue Feld erlaubt. Was nicht passt, keine Zuordnung hat oder nur ungefähr passt, steht danach in einer **Notiz** an der Mappe – nichts geht verloren (Passwörter nie in einer Notiz). Jede Mappe bekommt einen Eintrag in der Historie („Umgebaut durch Paket Verträge 1.0.0“).
    - **`setzen`** schreibt feste Werte in leere Felder des Zieltyps – Text, Zahl, Ja/Nein, Liste oder `{ vorgabe: … }` (eine Vorgabe (dms #1038), z. B. die Vertragsart „Versicherung“). Seit dms #1125 auch einen **Zeitraum** `{ anzahl, einheit }` (Einheit `tage`, `wochen`, `monate`, `jahre`); in ein Feld der Art Zeitraum geht er auch als Text (`P3M`, „3 Monate“). Ein Zeitraum in ein anderes Feld oder ein Text, der kein Zeitraum ist, ist ein Fehler mit Stelle (beim Lesen bzw., für Zieltypen einer Abhängigkeit, in der Vorschau).
    - **Auswahl → Verweis** (dms #1125): Ordnet `felder` eine Auswahl (oder einen Text) einem Verweisfeld zu, sucht Ablago unter den Zieltypen des Verweises die Mappe mit **diesem Titel** – Haushalt-„Art“ = „Strom“ → Vertragsart „Strom“ (ohne Groß- und Kleinschreibung, auch über die Beschriftung der Option, also „Electricity“ in einer englischen Ablago). Dazu zählen Vorgaben, die dasselbe Update anlegt. Gibt es keine oder mehrere Mappen mit dem Titel, **bleibt das Feld leer** und der Wert steht in der Notiz; Ablago legt **nie** Mappen dafür an. Die Vorschau nennt die Werte ohne passende Mappe. Bringe für die üblichen Werte also Vorgaben mit (oder lege sie mit einem früheren Update an).
    - **Ansichten** (dms #1125): Ansichten über den alten Typ zeigen danach auf den Zieltyp. Beim Zusammenlegen zeigt so eine Ansicht dann **alle** Mappen des Zieltyps („Versicherungen“ zeigt alle Verträge), und Bedingungen auf Felder, die nicht mitkommen, bleiben stehen und treffen nicht mehr zu – die Vorschau sagt beides je Ansicht. Bring deshalb im Paket, dem die Ansicht gehört, eine neue Fassung mit (z. B. Haushalt 2.0.0: `typen: ["vertraege:vertrag"]` mit Bedingung). Ansichten aus Paketen haben einen **Prüfwert** (wie Vorgaben): Ein Update ersetzt eine Ansicht durch die Fassung im Paket, solange die Verwaltung sie nicht geändert hat (siehe [Paketformat](#paketformat-verbindlich), Update). Was der Umbau an einer Ansicht ändert, gilt dabei nicht als Änderung.
    - **Änderungen der Verwaltung** erkennt Ablago am Paketstand des alten Typs: Felder, die sie angelegt oder deren Art sie geändert hat, sind Rückfragen in der Vorschau (als eigenes Feld behalten, in die Notiz, in ein Feld des Zieltyps). Ohne Antwort auf jede Rückfrage kein Umbau.
    - **Rechte:** Beim Zusammenlegen gelten für die umgezogenen Mappen die Rechte-Regeln des alten Typs weiter – Ablago stellt sie den Regeln des Zieltyps voran, für Mappen mit dem nur lesbaren Feld `umbau_aus` (dem alten Typ). War der alte Typ für KI-Dienste gesperrt bzw. einem Paket verwehrt, gilt das danach auch für den Zieltyp. Fragt eine Regel ein Feld ab, das nicht mitkommt, oder würde der Archivmodus lockerer, lehnt die Vorschau den Umbau ab.
    - **Grenzen (Sicherheit):** Ein Schritt fasst nur Typen desselben, bekannten Herausgebers an; Ziel ist ein Typ dieses Pakets oder einer Abhängigkeit, nie `dms:`. Den alten Typ bringt das Paket nicht mehr mit. Ein Schritt, dessen alter Typ fehlt, entfällt – ein zweites Update baut nichts zweimal um.
    - **Ausführen:** nur einzeln (nicht im Ablauf mehrerer Pakete), nur „Gesamte Verwaltung“ mit frischer Anmeldung und `umbauBestaetigt`; „Vorher sichern“ ist vorausgewählt. Alles läuft in **einer Transaktion** – bricht etwas ab, ist nichts verändert.
    - Pakete, die Typen abgeben, bekommen eine **Major-Version** (Breaking Change im CHANGELOG). Ältere Ablago übergehen `umbau`; Pakete damit verlangen `dms: ">=0.243.0"` (`DMS_UMBAU_AB`, endgültige Version beim Einreihen). `setzen` mit Zeitraum und Auswahl → Verweis kennt Ablago ab `DMS_UMBAU_ZUORDNUNG_AB` (`>=0.248.0`, endgültige Version beim Einreihen) – davor bleibt ein solches Feld leer und der Wert steht in der Notiz; das Ersetzen unveränderter Ansichten gilt ab derselben Version für jedes Update.
- **Update vorhandener Mappentypen** (dms #1658): Ein Update übernimmt Änderungen an Typ-Eigenschaften (`titelVorlage`, `beschreibung`, `mehrzahl`, `erkennbarAn`), an Feldern (`label`, `hilfe`, `min`, `max`, `minLen`, `maxLen`, `erkennung`, `optionen`, `beschriftungen`; `pflicht: false` hebt die Pflicht auf, `pflicht: true` gilt nur für neue Felder) und an der Reihenfolge der Felder im Register – je **Teil**, solange die Verwaltung ihn nicht geändert hat (Prüfwert gegen den Paketstand `typStand`, wie bei Ansichten). Optionen kommen dazu; eine, die das Paket nicht mehr nennt, fällt nur weg, wenn keine Mappe sie nutzt. **Felder, die das Paket nicht mehr mitbringt, entfallen**: ohne Werte einfach, mit Werten wandern die Werte im Hintergrund in die Notiz der Mappe („Aus dem Update von „Finanzen“ 3.1.0:“); der Wert bleibt zusätzlich an der Mappe, die Fassung des Typs davor unter Fassungen. Felder, die die Verwaltung angelegt oder geändert hat, bleiben. Ein Feld nur umzubenennen geht mit einem Umbau-Schritt in **denselben** Typ – nur `felder`, das alte Feld bringt das Paket nicht mehr mit:

    ```yaml
    umbau:
      - von: kontoauszug
        nach: kontoauszug
        felder: { zeitraum: abrechnungszeitraum }   # Werte ziehen ins neue Feld, nichts in die Notiz
    ```

    Ältere Ablago lehnen einen solchen Schritt ab („„von“ und „nach“ sind derselbe Mappentyp“) – Pakete damit setzen `dms` auf die Version, mit der dms #1658 erscheint. Felder ohne Umbau-Schritt entfallen; ob ein Paket ein Feld aus Versehen fallen lässt, prüft die Registry (`pakete-pruefen`). **Feldregister**, die das Paket nicht mehr mitbringt, entfernt ein Update nur, wenn die Verwaltung es in der Vorschau wählt (`registerEntfaellt`, Kennung in `typTeileErsetzen`); ihre übrigen Felder rücken dann ins erste Feldregister. Ohne diese Wahl bleiben sie und fallen aus dem Paketstand. **Verknüpfungsregister** (dms #2669) entfernt das Update von selbst, wenn sie unverändert sind und das Paket noch ein anderes Verknüpfungsregister mitbringt (`registerEntfaellt` mit `zustand`; behalten über `felderBehalten`).
- **Ansichten mit `fremde_typen`** (ab Ablago 0.178.0, #656): Mappentypen, die das Paket nicht mitbringt, nennt eine Ansicht mit ihrer Kennung (`kennung`, wie `schluessel` eines Mappentyps in Ablago, also `paket:schluessel` für Typen aus Paketen) und einem Namen für Meldungen. Ältere Pakete mit der Form `<paket>_<schluessel>` ordnet Ablago über die installierten Pakete zu (nicht am Unterstrich). In einer Sammeldatei ist ein Typ, der sich weder installiert noch in der Datei findet, ein Fehler mit Ansicht und Typ – die Sammeldatei wird dann nicht installiert (#1084). Ablago ordnet sie beim Installieren dem Typ mit dieser Kennung zu. Gibt es ihn nicht, kommt die Ansicht ohne ihn – fehlen alle ihre Typen, wird sie (mit ihren Unteransichten) übersprungen und die Vorschau sagt es vorher; das übrige Paket wird installiert. Eine spätere Version des Pakets legt übersprungene Ansichten an, sobald der Typ da ist.
- **Felder** wie in der Werkbank: `key`, `label`, `typ` (text, langtext, formatiert, zahl, betrag, datum, janein, auswahl, referenz, passwort, seit dms #1035 zeitraum und prozent, seit dms #1030 tabelle, seit dms #1050 zusammengesetzt) und die üblichen Eigenschaften (`pflicht`, `eindeutig`, `hilfe`, `standard`, `minLen`, `maxLen`, `muster`, `min`, `max`, `nachkomma`, `waehrung`, `negativ`, `optionen`, `mehrfach`, `verweisart`, `frist`, `erkennung`, `wiederfinden`, `format`, `landFeld`, `beschriftungen`).
- **Dokument übernehmen** (dms #937) am Mappentyp: `ausPost: true|false` („Kann aus Post angelegt werden“; fehlt = an bei Typen mit Dokumentenregister) und `erkennbarAn` („Woran man ihn erkennt“, ein kurzer Satz, höchstens 300 Zeichen, z. B. „Enthält Rechnungsnummer, Betrag und Zahlungsziel; Absender ist ein Vertragspartner“; Übersetzungen unter `beschriftungen.<sprache>.erkennbarAn`). Bei einem Update übernimmt Ablago `ausPost` nur, wenn die Verwaltung es noch nicht eingestellt hat; `erkennbarAn` gehört seit dms #1658 zu den Typ-Eigenschaften (siehe *Update vorhandener Mappentypen*). Ältere Ablago ignorieren die Angaben; „Paket erstellen“ übernimmt sie.
- **Mehrzahl** (dms #1446) am Mappentyp: `mehrzahl: Verträge` (höchstens 80 Zeichen; Übersetzungen unter `beschriftungen.<sprache>.mehrzahl`, z. B. `en: { name: Contract, mehrzahl: Contracts }`). Listen zeigen damit „12 Verträge“ statt „12 × Vertrag“; fehlt sie, bleibt „n × Typ“. Bei einem Update übernimmt Ablago sie, solange die Verwaltung die Typ-Eigenschaften nicht geändert hat (dms #1658; vorher nur, wenn der Mappentyp noch keine hatte). Ältere Ablago ignorieren die Angabe (die Mindestversion steigt nicht); „Paket erstellen“ übernimmt sie.
- **Beschriftungen je Sprache** (dms #728): Am Mappentyp, an Feldern, Registern und Ansichten darf `beschriftungen` stehen – Sprache → Texte. Der Ausgangstext (`name`, `label`, `hilfe`, `beschreibung`) ist Deutsch. Bei Auswahlfeldern sind die Einträge in `optionen` die **festen Werte**, die in den Mappen stehen; ihre Beschriftung je Sprache steht unter `beschriftungen.<sprache>.optionen` (fester Wert → Text). Ohne Beschriftung zeigt Ablago den festen Wert – deshalb funktionieren ältere Pakete mit reinen Textoptionen (`optionen: [Strom, Gas]`) unverändert: Jede Option ist ihr eigener fester Wert. Für einen sprachneutralen Wert gibt `beschriftungen.de.optionen` den deutschen Text. Gibt ein Paket `beschriftungen.de.label` (bzw. `name`, `hilfe`, `beschreibung`) an, gilt das als Ausgangstext. Sprachkennungen wie `en`, `tr`, `pt-BR`; was nicht passt, lässt Ablago weg. Bei einem Update ergänzt Ablago Beschriftungen an vorhandenen Typen, Feldern und Registern nur dort, wo die Verwaltung noch nichts beschriftet hat; die Vorschau nennt die Anzahl. Ältere Ablago ignorieren die Angabe, ein höheres `dms` ist nicht nötig. Beispiel:

    ```yaml
    - key: art
      label: Art
      typ: auswahl
      optionen: [strom, gas, wasser]
      beschriftungen:
        de: { optionen: { strom: Strom, gas: Gas, wasser: Wasser } }
        en: { label: Kind, optionen: { strom: Electricity, gas: Gas, wasser: Water } }
    ```

    Bedingungen von Ansichten und Automatisierungen sowie die Werte der Beispiele nennen immer den festen Wert (`wert: [strom]`). „Paket erstellen“ übernimmt die Beschriftungen mit.
- **Formate und Datumsgrenzen** (dms #535): Textfelder bekommen mit `format` eine Prüfung – `email`, `telefon`, `internetseite`, `iban` oder `plz`, ab 0.357.0 auch `nummernbereich` (Kennung eines Nummernkreises, optional mit erster und letzter Nummer: `archivnummer A-000100 A-000180`; #2283). Mit `nummernbereich` zeigt das Formular eine Auswahl, und Ablago lässt keine überschneidenden Bereiche zu. Bei `plz` nennt `landFeld` die Kennung des Felds mit dem Land (Text oder Auswahl im selben Mappentyp); steht dort Deutschland oder nichts, sind genau 5 Ziffern Pflicht, sonst ist die PLZ frei. Datumsfelder bekommen mit `min` und `max` Grenzen: ein Datum (`2000-01-01`) oder `heute`, z. B. `max: heute` für einen Geburtstag. Beispiel: `- { key: plz, label: PLZ, typ: text, maxLen: 10, format: plz, landFeld: land }`. Neue und geänderte Werte müssen passen – auch die Beispiele des Pakets –, gespeicherte bleiben gültig. Bei einem Update übernimmt Ablago Format bzw. Grenzen an vorhandenen Feldern, an denen die Verwaltung weder Format noch Grenzen eingestellt hat; die Vorschau nennt sie. Ältere Ablago ignorieren die Angaben.
- **Zeitraum, Prozent, negative Beträge** (dms #1035): `typ: zeitraum` (Zahl und Einheit) und `typ: prozent` (Zahl, `min`/`max`/`nachkomma` wie bei `zahl`); `negativ: true` nur an `betrag` erlaubt negative Beträge (fehlt = ≥ 0). In `beispiele.yaml` steht ein Zeitraum als `{ anzahl: 3, einheit: monate }` (Einheiten `tage`, `wochen`, `monate`, `jahre`) oder kurz als `P3M`, Prozent als Zahl (`19`), ein Standardwert als `P3M` bzw. `19`. Beispiel: `- { key: kuendigungsfrist, label: Kündigungsfrist, typ: zeitraum, standard: P3M }`. Ablago vor 0.227 machten aus unbekannten Feldarten Text – das Paket braucht deshalb `dms: ">=0.227.0"`; ab jetzt lehnt Ablago unbekannte Feldarten beim Lesen des Pakets mit einer Meldung ab. Ein Update kann `negativ` an einem vorhandenen Betrag einschalten (die Vorschau nennt es unter „Format bzw. Grenzen“), nie aus.
- **Genauigkeit Monat** (`genauigkeit`, dms #1722, ab 0.336.0): `genauigkeit: monat` nur an `typ: datum` – für Daten, die es nur als Monat gibt (nächste HU „04/2028“, Ablauf einer Karte, Garantie „bis März 2027“). Fehlt die Angabe oder steht `tag`, bleibt alles wie bisher. **Gespeichert wird der Monatsletzte** (`2028-04-30`), damit Fristen, Erinnerungen, Kalender, Filter und Sortierung ohne Sonderfall am Monatsende enden; Schnittstelle, Export und `beispiele.yaml` haben diesen Wert (`JJJJ-MM-TT`). Beim Schreiben gilt auch `JJJJ-MM` oder ein beliebiger Tag des Monats – Ablago speichert den Monatsletzten. **Angezeigt** wird „04/2028“, eingegeben Monat und Jahr („04/2028“, „4/2028“, „04.2028“, „042028“, „04/28“, „April 2028“); im Kalender wählt ein Tag seinen Monat. **Erkennung:** Solche Felder lesen „April 2028“, „Apr. 2028“, „04/2028“ und „04.2028“ neben ihrer Bezeichnung, hinter `erkennung.woerter.vor` (#1714) zusätzlich „042028“; ein ganzes Datum zählt für seinen Monat. Das Briefdatum bekommen sie nie. Tagesgenaue Felder nehmen weiter keinen bloßen Monat an. Andere Werte als `tag` und `monat` oder die Angabe an einer anderen Feldart lehnt Ablago beim Lesen ab. Ein Update setzt die Genauigkeit an einem vorhandenen Datumsfeld gleicher Kennung (Vorschau: „Format bzw. Grenzen“); gespeicherte Daten bleiben, angezeigt wird ihr Monat. Ältere Ablago ignorieren die Angabe und zeigen den Monatsletzten als Tag; „Paket erstellen“ übernimmt sie und hebt die Mindestversion (`DMS_DATUM_MONAT_AB`). Beispiel: `- { key: naechste_hu, label: Nächste HU, typ: datum, genauigkeit: monat, erkennung: { woerter: { vor: ["(8)", "Nächste HU"] } } }`.
- **Genauigkeit Jahr und Monatserster** (dms #1715, ab 0.355.0): `genauigkeit: jahr` für Angaben, die es nur als Jahr gibt (Eichfrist „geeicht bis 2031“, Auffrischimpfung „fällig 2031“) – gespeichert wird der 31.12., angezeigt „2031“, eingegeben das Jahr (ein Monat oder Datum gilt für sein Jahr). `monatstag: erster | letzter` (nur mit `genauigkeit: monat` oder `jahr`, Vorgabe `letzter`) legt fest, welcher Tag gespeichert wird: `letzter` für Fälligkeiten (HU, Eichfrist – „überfällig“ erst ab dem Folgemonat bzw. -jahr), `erster` für Abrechnungsmonate und Beginn („Abrechnungsmonat 11/2026“ → `2026-11-01`). **Erkennung:** Monatsfelder lesen zusätzlich „04/28“ und „04.28“ (zweistelliges Jahr = 20JJ, wie in Fahrzeugschein und Plakette; nie vor „€“, „EUR“ oder „%“) und englische Monatsnamen („October 2028“, „Oct 2028“, „May 2028“); Jahresfelder lesen neben ihrer Bezeichnung und hinter `erkennung.woerter.vor` eine Jahreszahl 1900–2099, einen Monat oder ein Datum. Bestehende Werte bleiben unverändert; erst neue Eingaben folgen. Andere Werte oder `monatstag` ohne `monat`/`jahr` lehnt Ablago beim Lesen ab; „Paket erstellen“ hebt die Mindestversion (`DMS_DATUM_JAHR_AB`). Beispiel: `- { key: geeicht_bis, label: Geeicht bis, typ: datum, genauigkeit: jahr }`.
- **Tabelle** (dms #1030): `typ: tabelle` zeigt zwischen den Feldern die Mappen eines anderen Typs, die über ein Verweisfeld hierher verweisen – etwa die Positionen einer Rechnung. Pflicht ist `quelle: { typ, feld }`: `typ` ein Typverweis wie bei `ziel` (eigener Typ oder aus einer Abhängigkeit, nie `dms:`), `feld` die Kennung des Verweisfelds dort, das auf diesen Typ zeigt (`ziel` oder `zielOptional`); dazu optional `trefferliste: standard` (Pakete bringen je Typ nur eine Trefferliste mit; ihre Spalten zeigt die Tabelle, Passwortfelder nie) und `neu` (Beschriftung von „+ Neu“, höchstens 40 Zeichen, z. B. „+ Position“; andere Sprachen unter `beschriftungen.<sprache>.neu`). Eine Tabelle hat keinen eigenen Wert: nicht in `beispiele.yaml`, nicht in `trefferliste` oder `titelVorlage`, nie `pflicht` oder `berechnet`. Beispiel aus dem Paket Rechnungen: `- { key: positionen, label: Positionen, typ: tabelle, quelle: { typ: rechnungsposition, feld: rechnung, trefferliste: standard, neu: "+ Position" } }`. Beim Lesen prüft Ablago `quelle`; zeigt sie auf einen Typ dieses Pakets, muss es das Feld dort geben und es muss hierher verweisen. Beim Installieren legt Ablago die Tabelle nach ihrer Quelle an (wie Verweise auf Typen, die erst entstehen); beim Entfernen gehen Tabelle und Verweis zusammen. Paket braucht `dms: ">=0.232.0"` (ältere lehnen die Feldart ab). Summen rechnet die Tabelle nie – das macht ein Paket mit Code (berechnete Felder, Hinweise). Das `label` steht auch im Hinweis „Du siehst 3 von 7 Positionen …“ (dms #1208, #1305) – darum in der Mehrzahl. Die Schnittstelle (`GET /api/v1/mappen/{id}/tabelle/{feld}`) liefert dafür nur die Zahl `verborgen`; ein Client baut den Satz selbst mit der Beschriftung des Felds in seiner Sprache (`label` bzw. `beschriftungen.<sprache>.label`), nie mit einem allgemeinen „Einträge“.
- **Zusammengesetzt** (dms #1050): `typ: zusammengesetzt` mit `vorlage` (Pflicht, höchstens 300 Zeichen) – Platzhalter und Filter wie `titelVorlage`, aus Feldern desselben Typs der Arten text, zahl, betrag, prozent, datum, zeitraum, janein, auswahl und referenz; gern mit `eindeutig: true` für eine Kombination. Beispiel aus dem Entwurf Compliance: `- { key: kennung, label: Kennung, typ: zusammengesetzt, vorlage: "{bereich} · {zeitraum}", eindeutig: true }`, aus Rechnungen „Rechnungsnummer je Absender“: `vorlage: "{von} · {rechnungsnummer}"`. Nie `pflicht`, nie `berechnet`, kein `standard`; `vorlage` an einer anderen Feldart lehnt Ablago ab, ebenso unbekannte oder ungeeignete Platzhalter. **Die Kennung setzt das Paket nicht:** Ablago berechnet den Wert bei jedem Speichern (auch über die Schnittstelle) aus den Teilen und übergeht, was ein Paket dafür schickt; nicht in `beispiele.yaml`. Gespeichert wird ein Schlüssel ohne Sprache (Datum `JJJJ-MM-TT`, Auswahl als fester Wert, Verweise als Mappen-Id, nie ein Titel); bei Doppelung antwortet `POST`/`PUT /api/v1/mappen` mit **422**, die Meldung steht in `details.felder` am ersten beteiligten Feld. Wer liest, bekommt den Schlüssel in `werte` und baut den Text aus `vorlage`, den Werten und `bezuege`. Paket braucht `dms: ">=0.239.0"` (`DMS_ZUSAMMENGESETZT_AB`; ältere lehnen die Feldart ab). Ein Update, das die Vorlage ändert, rechnet die Mappen neu; gleiche Kombinationen passen danach nicht (ohne Rückfrage, wie beim Einschalten von `eindeutig`).
- **Sortierung der Trefferliste** (dms #2649): `sortierung` am Mappentyp, neben `trefferliste` – höchstens zwei Einträge mit `spalte` (Kennung eines Felds oder `_titel`, `_erstellt`, `_geaendert`, `_erstelltVon`, `_geaendertVon`) und `absteigend` (`true` oder `false`, fehlt = `false`). Der zweite gilt bei gleichen Werten. Beispiel, neueste zuerst: `sortierung: [{ spalte: beginn, absteigend: true }, { spalte: name }]`. Das Feld muss nicht in `trefferliste` stehen; nach Verweisen, langen Texten, Passwörtern und Tabellen lässt sich nicht sortieren, solche und unbekannte Spalten lehnt Ablago beim Lesen ab. Fehlt die Angabe, gilt der Titel. Ein Update setzt sie nur, solange die Verwaltung die Sortierung nicht selbst geändert hat; ohne die Angabe lässt es sie, wie sie ist. Ältere Ablago ignorieren sie (die Mindestversion steigt nicht); „Paket erstellen“ übernimmt sie.
- **In der allgemeinen Suche zeigen** (dms #1220): `inSuche: false` am Mappentyp für reine Auswahllisten (z. B. `vertragsart` im Paket Verträge) – ihre Mappen fehlen dann in der Suche über die Kopfzeile (erweiterte Suche ohne gewählten Typ) und als Quelle von „Frag deine Ablage“; mit gewähltem Typ, in der eigenen Ansicht und in Auswahl- und Verweisfeldern bleiben sie. Fehlt = ja. Beim ersten Installieren gilt die Angabe, bei einem Update nur, solange die Verwaltung den Haken nicht selbst eingestellt hat. Ältere Ablago ignorieren sie (die Mindestversion steigt nicht); „Paket erstellen“ übernimmt `inSuche: false`.
- **Ist Teil einer anderen Mappe** (dms #1031): `gehoertZu: <feld>` am Mappentyp – die Kennung des Verweisfelds dieses Typs, über das jede Mappe zu ihrer übergeordneten gehört (Schreibweise wie im Entwurf des Pakets Rechnungen, dort `gehoertZu: rechnung` an der Rechnungsposition). Das Feld ist ein Verweis mit genau einem Ziel (`ziel` ohne Liste, ohne `zielOptional`), ohne `mehrfach`, mit `pflicht: true` und ohne `anzeigen`; zeigt es auf einen Typ dieses Pakets, darf der nicht selbst `gehoertZu` haben (keine Ketten). Solche Mappen (Teile) erscheinen nur an der übergeordneten Mappe – meist über eine Tabelle – und über direkte Links, nicht in Ansichten, Suche, „+ Neu“ und *Wohin gehört das?*; Funde in ihnen zählen als Treffer der übergeordneten Mappe. Ausblenden ist kein Schutz: Über die Schnittstelle, den Export und direkte Links bleiben Teile erreichbar – Rechte setzt die Verwaltung. Ablago prüft `gehoertZu` beim Lesen und beim Installieren (wie die Einstellung in der Werkbank); beim ersten Installieren setzt es sie, sobald das Feld angelegt ist, bei einem Update nur, wenn der Typ noch eigenständig ist (ausschalten kann nur die Verwaltung). Ältere Ablago ignorieren `gehoertZu` – dort stehen die Teile in den Ansichten. „Paket erstellen“ übernimmt die Einstellung und hebt die Mindestversion (`DMS_TEILE_AB`).
- **Archivmodus** (dms #1051): `archiv: { jahre, jahreBeruflich?, stichtag?, leererStichtag? }` am Mappentyp, Schreibweise wie im Entwurf des Pakets Compliance (`archiv: { jahre: 2, jahreBeruflich: 10, stichtag: abgeloest_am, leererStichtag: laeuftNicht }`). `jahre` und `jahreBeruflich` sind ganze Zahlen von 1 bis 30, `jahreBeruflich` gilt mit dem Merkmal „beruflich genutzt“ (dms #1032) und ist nicht kürzer als `jahre`; `stichtag` nennt ein Datumsfeld dieses Typs (ohne: Anlagedatum); `leererStichtag` ist `anlage` (Vorgabe) oder `laeuftNicht` – dann läuft die Frist erst, wenn der Stichtag gefüllt ist, und die Mappe bleibt bis dahin gesperrt; nur mit `stichtag`. Es ist eine **Vorgabe für Typen, die das Paket neu anlegt:** Die Vorschau beim Installieren zeigt sie, danach ändert sie die Verwaltung am Mappentyp. **Vorhandene Typen ändert ein Paket nie** – weder die Installation noch ein Update setzt, verkürzt, lockert oder schaltet den Archivmodus eines vorhandenen Typs aus, auch nicht eines Typs desselben Pakets; was die Verwaltung eingestellt hat, bleibt. Ablago prüft `archiv` beim Lesen wie `pruefen.py` (unbekannte Angaben, Zahlen, Stichtag, `leererStichtag` nur mit `stichtag`); ein Fehler verhindert die Installation. Ältere Ablago ignorieren `archiv`. „Paket erstellen“ übernimmt den Archivmodus (ohne `jahreBeruflich`, das gibt es am Typ nicht) und hebt die Mindestversion (`DMS_ARCHIV_PAKET_AB`).
- **Aus Dokument füllen** (`erkennung`, dms #336/#391; bis 0.216 „Für die Erkennung nutzen“): `erkennung: {}` markiert ein Feld, das „Aus Dokument ausfüllen“ füllen darf; optional `art` (`name`, `vorname`, `nachname`, `funktion`, `nummer`, `iban`, `ustid`, `email`, `internet`, `telefon`, `mobil`, `fax`, `strasse`, `hausnummer`, `plz`, `ort`, `datum`, `betrag`, `zeitraum`, `prozent`, `verweis`, `auswahl`, `woerter`, `code`, `steuerangabe` – passend zur Feldart) und `hinweis` (höchstens 300 Zeichen, z. B. „Muster 100-####“). **`steuerangabe`** (dms #1905, ab 0.355.0) an Text und Langtext: die Steuerangaben einer Rechnung in einem Wert, für Prüfungen wie die der Pflichtangaben nach § 14 UStG – erste USt-IdNr., erste Steuernummer (nur mit Beschriftung wie „Steuernummer“, „St.-Nr.“), ab 0.357.0 die Steuersätze (`satz: 19`, der höchste zuerst), dann die Hinweise `befreiung` („steuerfrei“, „§ 4 Nr. … UStG“, „innergemeinschaftliche Lieferung“), `reverse-charge` („Steuerschuldnerschaft des Leistungsempfängers“, „§ 13b UStG“) und `kleinunternehmer` („§ 19 UStG“), in dieser Reihenfolge mit `; ` getrennt, z. B. `ustid: DE123456789; steuernummer: 123/456/78901; reverse-charge`. Der Wert ist maschinenlesbar und hängt nicht von der Sprache ab; gedacht für ein verstecktes Feld. Ob die Angabe zum Aussteller gehört, prüft die Erkennung nicht. Ältere Ablago ignorieren die Art. **`leistungszeit`** (dms #1905, ab 0.357.0) an Text und Langtext: wann geliefert oder geleistet wurde – ein Tag, ein Zeitraum oder ein Monat hinter „Leistungsdatum“, „Lieferdatum“, „Leistungszeitraum“ u. ä., z. B. `12.11.2026`, `01.11.2026 – 30.11.2026` oder `November 2026`; „Leistungsdatum entspricht Rechnungsdatum“ wird zu „wie Rechnungsdatum“. Bei einer E-Rechnung aus dem Lieferdatum. **`code`** (dms #1723, ab 0.337.0) an Text und Langtext: der Inhalt eines QR-Codes oder Barcodes, den ein Paket mit [`dms:codes`](pakete-code.md#codes) auf dem Dokument gelesen hat – nie aus dem Text. Dazu optional `muster` – ein regulärer Ausdruck, der auf den **ganzen** Inhalt passen muss, mit denselben Grenzen wie das Prüfmuster an Textfeldern (höchstens 200 Zeichen, keine verschachtelten Wiederholungen, keine Rückverweise und Lookarounds, Inhalte bis 1000 Zeichen; ein unsicheres Muster lehnt die Prüfung ab), z. B. `erkennung: { art: code, codeart: qr, muster: 'https://www\.kba-online\.de/dub/#/zugriffsdaten/.+' }` – und `codeart`, ein kurzer Bezeichner aus Kleinbuchstaben und Ziffern (z. B. `qr`, `ean13`, `itf`, `aztec`). Eine feste Liste gibt es im Kern nicht: Die Namen sind die, die das Paket liefert, das Codes liest (z. B. *Barcodes*); verglichen wird ohne Groß- und Kleinschreibung und Satzzeichen. Ohne beide passt jeder Code. Passen mehrere, gewinnt der auf der früheren Seite; passt keiner, bleibt das Feld leer. Der Code geht als Vorschlag mit hoher Sicherheit und der Fundstelle „QR-Code auf Seite 1“ vor Text, Erkennung per Paket und Gelerntem; aus dem Text oder von einer KI bekommt ein solches Feld nie einen Wert. Ohne Paket mit `dms:codes` bleibt das Feld leer; ältere Ablago ignorieren `code`. Seit dms #1728 (ab 0.338.0) zählt ein Feld mit `muster` auch für *Wohin gehört das?*: Passt ein gemerkter Code darauf, ist das ein eigener Weg `code` mit starker Stimme für den Mappentyp („Erkannt an QR-Code auf Seite 1“) – ein Muster, das nur auf eine Art von Dokument passt, erkennt sie so ohne Text. **`woerter`** (dms #1689) an einem Textfeld einer Auswahlliste (Typ mit `ausPost: false`, ohne Felder zum Wiederfinden, z. B. Vertragsart): Erkennungswörter, mit Komma getrennt; jedes zählt einzeln als ganzes Wort, Groß- und Kleinschreibung egal, ab 3 Zeichen. Steht ein Eintrag (Name oder Erkennungswort) im Dokument, ist das ein schwacher Beleg für die Typen, die auf die Liste verweisen („Versicherungsschein“ → Vertrag, Vertragsart Versicherung), und füllt deren Verweisfeld vor, wenn genau ein Eintrag passt. Das Feld selbst füllt „Aus Dokument ausfüllen“ nie; ein Feld mit Kennung oder Bezeichnung „Erkennungswörter“ bekommt die Art auch ohne Angabe. Die Auswahlliste wird nie als Typ vorgeschlagen, ein Verweis darauf bekommt nie „neu anlegen“. Nur bei text, langtext, zahl, betrag, datum, auswahl, referenz, zeitraum und prozent; ältere Ablago ignorieren die Angabe. Bei einem Update übernimmt Ablago die Markierung an vorhandenen Feldern, an denen die Verwaltung nichts eingestellt hat.
- **Erkennungswörter am Feld** (`erkennung.woerter`, dms #1714, ab 0.335.0): ein gemeinsamer Eintrag für Wörter vor dem Wert und Wörter je Option – nicht zu verwechseln mit der Art `woerter` (#1689) an Auswahllisten. Gesetzt wird immer der feste Wert. Ältere Ablago ignorieren den Eintrag.
    - `vor`: Wörter, hinter denen der Wert **in derselben Zeile** steht („(4)“, „km-Stand“, „Kd.-Nr.“, „Vertragskonto“). Ganze Wörter, Groß- und Kleinschreibung egal; mehrere hintereinander zählen wie eines („(4) km-Stand: 65884 km“), ein kurzer Vorspann bis zum Doppelpunkt auch („(8) Nächste HU / Plakette: 15.10.2028“). Die erste Stelle mit passendem Wert gewinnt mit Sicherheit hoch – vor dem Briefdatum, dem Gesamtbetrag, Zeiträumen und Nummern weiter oben; nur ein Erkennungshinweis mit Muster geht vor. An allen Feldarten der Erkennung außer Verweis. Gelesen wird je Art: Datum (TT.MM.JJJJ, „15. Oktober 2028“, ISO), Betrag, Zeitraum, Prozent, Option eines Auswahlfelds, bei Zahlfeldern eine Zahl, bei Textfeldern eine Nummer (mit Ziffer, 3 bis 40 Zeichen). Ein Zahl- oder Textfeld ohne erkennbare Art wird mit `vor` füllbar (als Nummer). **Der Wert muss passen:** Steht direkt hinter der Zahl ein Wort, muss es die Einheit des Felds sein – es kommt in Bezeichnung, Kennung oder den Wörtern vor („km“ in „km-Stand“) oder ist eine bekannte Abkürzung („km“ – Kilometer, „h“ – Stunde, „kWh“, „kg“, „l“, „m³“). „(4) km-Stand: 8867 Betriebsstunden“ ergibt darum keinen Kilometerstand, „(4) km-Stand: –“ auch nicht. Ein Monat ohne Tag („nächste HU fällig April 2028“) ergibt in einem tagesgenauen Datumsfeld kein Datum; ein Feld mit `genauigkeit: monat` (#1722, siehe unten) nimmt ihn. Stehen die Wörter nur vor solchen Werten, bleibt das Feld leer, statt einen gleichartigen Wert von anderswo zu nehmen. **Seit #2009/#2010 (ab 0.355.0):** Eine Nummer darf einzelne Leerzeichen haben, wenn die weiteren Teile nur aus Großbuchstaben und Ziffern bestehen und mit einer Ziffer enden („AF-MW 714“, „G 214/2010“, „99 220481 W 999“); ein Wort wie „vom“ oder „EUR“ und ein Datum beenden sie, und es gilt die längste Lesart, die zu Muster und Länge des Felds passt. Stehen die Wörter **nicht** im Text, rät Ablago bei Datum, Zeitraum und Prozent nicht mehr anderswo: kein Briefdatum (ein anderes Datumsfeld ohne `vor` bekommt es dann), kein erster Zeitraum irgendwo im Text – lieber leer. Neben der eigenen Bezeichnung sucht Ablago weiter.
    - `jeOption` (nur `typ: auswahl`): je fester Option weitere Wörter, an denen sie erkannt wird. Optionen, die das Feld nicht hat, lässt Ablago weg (`pruefen.py` lehnt sie ab).
    - `fundort` (dms #1716, ab 0.355.0): wo die Angabe auf dem Papier steht – `kopf` (Seite 1 oben), `ende` (letzte Seite unten), `erste` (Seite 1) oder `ueberall` (ohne Vorzug). Eine **Rangfolge, kein Filter**: Stehen mehrere passende Werte im Dokument (zweimal „Kundennummer“, zweimal „Gesamtbetrag“), gewinnt der am bevorzugten Ort; einer in der Fußzeile oder unter „Erläuterungen“, „Hinweise“ oder Bedingungen zählt weniger (außer bei `ueberall`). Fehlt die Angabe, gilt je Art: Datum und Nummer `kopf`, Betrag `ende`, Auswahl `erste`. Die Lage kommt aus dem Text (Seitenvorschub, Zeile auf der Seite) – für die Textebene wie für die Texterkennung gleich.
    - `ueberschrift: true` (nur `typ: auswahl`, dms #1901, ab 0.352.0; steht neben `woerter`, nicht darin): Eine Option zählt nur, wenn eins ihrer Wörter aus `jeOption` als **Überschrift auf der ersten Seite** steht – am Zeilenanfang oder nach „Betreff:“, wie der Mappentyp bei *Wohin gehört das?*. Der Name der Option allein zählt dann nicht. Für Angaben, deren Wörter im Fließtext anderes meinen: die Mahnstufe („1. Mahnung“, „Zahlungserinnerung“ – aber nicht „sonst erhalten Sie eine Mahnung“), Sicherheit mittel. Ältere Ablago ignorieren die Angabe und zählen auch Namen und Wörter im Fließtext – darum mit `dms: ">=0.352.0"`.
    - `standard: { feld, wenn?: { feld, wert } }` (nur Verweisfelder mit genau einem Zieltyp, dms #1903, ab 0.352.0): Bleibt das Feld sonst leer – kein Treffer im Text oder Abgleich, nichts aus *Beim Auswählen übernehmen* –, schlägt Ablago die Mappe des Zieltyps vor, an der das Ja/Nein-Feld `feld` gesetzt ist, Sicherheit niedrig. Für wen eine solche Mappe gilt, sagen ihre Verweisfelder auf Personen (Zieltyp mit Nachname oder E-Mail, etwa `inhaber_verweis`; nicht die Bank). Steht eine Person des Haushalts im Anschriftfeld, nimmt Ablago die Mappe, die für sie gilt – bei mehreren die mit den wenigsten Personen (ihr eigenes Konto vor dem gemeinsamen). Sonst die des Haushalts: die einzige, sonst die eine ohne Personen, sonst die eine für die meisten Personen; bei Gleichstand keine. Ab 0.355.0 gibt es je Personenkreis **einen** Standard: Wird das Ja/Nein-Feld an einer Mappe gesetzt, nimmt Ablago es an den anderen Mappen desselben Typs mit denselben Personen weg (nur an Mappen, die die Person bearbeiten darf, mit Eintrag in der Historie). `wenn`: nur, wenn das Feld `wenn.feld` dieses Typs den Wert `wenn.wert` hat oder vorgeschlagen bekommt. Beispiel: `konto` an der Rechnung mit `standard: { feld: standard_ueberweisung, wenn: { feld: zahlweise, wert: Überweisung } }`. Ältere Ablago ignorieren die Angabe.
    - **Grenzen:** je Liste höchstens 20 Wörter mit 3 bis 60 Zeichen (`ERKENNUNGSWOERTER_MAX`, `ERKENNUNGSWORT_MIN`, `ERKENNUNGSWORT_MAX`); kürzere, längere und doppelte fallen weg. Kürzel wie „GM“ zählen darum nicht – „(7)“ schon.
    - **Auswahlfelder allgemein** (seit 0.335.0): Kommen mehrere Optionen im Text vor, gewinnt die **früheste Stelle**, nicht die Reihenfolge in `optionen`; an derselben Stelle der längere Text. Die Seiten stehen im Volltext hintereinander, eine Stelle auf Seite 1 schlägt also jede spätere. Stellen in bedingten Sätzen („Weist … aus“, „Wurden … festgestellt, …“, „Wenn“, „Falls“, „Sofern“) zählen nicht.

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
- **Zum Wiederfinden nutzen** (`wiederfinden`, dms #938): `wiederfinden: true` an Text-, Zahl- und Verweisfeldern – über diese Werte findet Ablago vorhandene Mappen in Dokumenten wieder (Kundennummer am Vertragspartner, Vertragsnummer und Vertragspartner am Vertrag, Rechnungsnummer an der Rechnung, Kennzeichen am Fahrzeug); unabhängig von `eindeutig`. **Fehlt die Angabe**, leitet Ablago sie wie bisher ab: an bei Feldern mit `erkennung`, deren Art ein Merkmal ist (Nummer, IBAN, USt-IdNr., E-Mail, Internet, Telefon, Mobil, Fax, Name). Wer das nicht will, schreibt `wiederfinden: false`. Eine IBAN oder Nummer findet Ablago auch **gekürzt** wieder (dms #1731, ab 0.352.0): „DE12 #### #### #### ##34 56“, „DE12 **** 3456“, auch mit „XXXX“ oder „•“ und über einen Zeilenumbruch – bei einer IBAN mit Länderkennzeichen, Prüfziffer und mindestens den letzten 4 Zeichen, sonst mit mindestens 6 sichtbaren Zeichen, und nur, wenn genau eine Mappe passt; dann mit Sicherheit mittel. Bei einem Update setzt Ablago den Haken an vorhandenen Feldern nur bei ausdrücklichem `true` und nur, wo er noch fehlt. Ältere Ablago ignorieren die Angabe.
- **Abschnitte im Feldregister** (`abschnitte`, dms #890): an einem Register mit `art: felder` eine Liste `[{ vor: <feld>, titel?, eingeklappt?, beschriftungen? }]`. Ab dem Feld `vor` (ein Feld dieses Registers, je Feld höchstens ein Abschnitt) beginnt eine neue Zeile; mit `titel` (höchstens 80 Zeichen, Übersetzungen unter `beschriftungen.<sprache>.titel`) zeigt die Mappe eine Überschrift, mit `eingeklappt: true` ist der Abschnitt beim Öffnen zu (nur mit `titel`). Ohne `titel` nur ein Zeilenumbruch. Beispiel: `abschnitte: [{ vor: geburtstag }, { vor: iban, titel: Bankverbindung, eingeklappt: true, beschriftungen: { en: { titel: Bank details } } }]`. Nur Darstellung – die Feldliste bleibt. Ungültige Einträge (Feld fehlt, doppelt) lässt Ablago weg. Bei einem Update übernimmt Ablago Abschnitte nur an Registern, die noch keine haben; die Vorschau nennt sie. Ältere Ablago ignorieren die Angabe; „Paket erstellen“ übernimmt sie.
- **Ausblenden** (`ausgeblendet`, dms #655): `ausgeblendet: true` an einem Feld oder Register (nicht bei `art: dokumente`, nicht bei Registern mit Systemfeldern) – die Mappe zeigt es nicht, Werte bleiben, ein ausgeblendetes Feld ist nie Pflicht. Gilt nur beim **ersten Installieren**: Ein Update ändert das Ausblenden vorhandener Felder und Register nicht, und was ein Update neu bringt, ist sichtbar. „Paket erstellen“ übernimmt es. Ältere Ablago ignorieren die Angabe.
- **Verweise** (`ziel` bei Verweisfeldern, `quellen[].typ` bei Verknüpfungsregistern): `schluessel` für einen Mappentyp dieses Pakets, `<paket>:<schluessel>` für den Mappentyp eines anderen Pakets. Das andere Paket steht dann unter `abhaengigkeiten`. Mappentypen eines Pakets dürfen auch im Kreis aufeinander verweisen.
- **Mehrere Zieltypen** (dms #1036): `ziel` darf eine **Liste** sein – `ziel: [vertrag, fahrzeuge:fahrzeug]`; ein einzelner Typ bleibt ein Text wie bisher. Mit `mehrfach: true` hält `gleicherTyp: true` alle gewählten Mappen beim selben Typ. `aus_text` geht nur mit genau einem Zieltyp. Ältere Ablago lehnen eine Liste als ungültigen Verweis ab; setze `dms:` auf die Version, mit der mehrere Zieltypen kamen (siehe Neuigkeiten), damit sie es verständlich ablehnen.
- **Optionale Zieltypen** (`zielOptional`, dms #1036): Typen eines anderen Pakets, von denen dieses Paket **nicht** abhängt, als `<paket>:<schluessel>` – etwa die Rechnung, die auch ein Fahrzeug *betrifft*, wenn das Paket Fahrzeuge da ist (Fahrzeuge hängt selbst von Rechnungen ab). Ablago nimmt jeden davon in die Zieltypen auf, sobald es ihn gibt – beim Installieren und später, wenn das andere Paket installiert wird; fehlt er, bleibt das Feld ohne ihn (nie ein Fehler, keine Abhängigkeit). Ein Verweisfeld darf **nur** `zielOptional` haben (z. B. *Steuerjahr* im Haushalt); dann sagt das Formular, dass die Typen mit einem anderen Paket kommen. Eigene Typen und `dms:` gehören unter `ziel`. Ein Update ergänzt `zielOptional` an vorhandenen Feldern (nie gekürzt); neue feste `ziel` an vorhandenen Feldern übernimmt es nicht. „Paket erstellen“ schreibt optionale Ziele wieder als `zielOptional`. Beispiel:

    ```yaml
    - { key: betrifft, label: betrifft, typ: referenz, mehrfach: true, ziel: [vertrag], zielOptional: [fahrzeuge:fahrzeug, wohnen:wohnung] }
    ```

    In Anzeige-Bedingungen („zeigt auf eine Mappe vom Typ …“, `art: verweistyp` und `op: zeigtAufTyp`) darf ein Ziel aus `zielOptional` stehen, auch wenn sein Paket fehlt (dms #1122): Das ist kein Fehler, die Bedingung trifft dann nie zu (mit `nicht: true` immer). Kommt das Paket später, gilt sie ab dann. `zeigtAufTyp` geht mit `zielOptional` auch, solange erst ein Zieltyp da ist. Ein Typ, der weder unter `ziel` noch unter `zielOptional` des Felds steht, bleibt ein Fehler.

    Die Reihenfolge der Mappentypen im Paket und der Pakete untereinander spielt beim Installieren keine Rolle (dms #1122): Verweise, Tabellen, Anzeige-Bedingungen und Quellen von Verknüpfungsregistern, die auf etwas zeigen, das erst später entsteht, legt Ablago im zweiten Durchgang an – Quellen über `zielOptional` (etwa *Fahrzeug → Rechnungen* über *Betrifft* der Rechnung) erst, wenn das Feld des anderen Pakets auf den neuen Typ zeigt. Was sich am Ende nicht anlegen lässt, etwa eine Quelle über ein Feld, das nicht auf diesen Typ zeigt, bricht die Installation mit Mappentyp, Register und Quelle ab – nichts fällt still weg.
- **Reihenfolge der Auswahl** (`auswahlReihenfolge`, dms #1671): an einem Verweisfeld `{ feld, absteigend? }` – `feld` ein Feld des Zieltyps (nur bei genau einem Zieltyp, sortierbar wie in der Trefferliste) oder `_titel`, `_erstellt`, `_geaendert`. Beispiel Steuerjahr: `auswahlReihenfolge: { feld: jahr, absteigend: true }`. Fehlt sie, gilt Titel aufsteigend mit Zahlen der Größe nach. Ältere Ablago ignorieren die Angabe; ein Feld, das es im Zieltyp nicht gibt, lehnt das Installieren ab.
- **Vorschläge in die verknüpfte Mappe** (`uebernehmen`, dms #1717, ab 0.355.0): an einem Verweisfeld mit genau einem Zieltyp `uebernehmen: { felder: { hier: dort, … }, pruefen?: { hier: dort }, datum?: feld }` – Kurzform `uebernehmen: { kennzeichen: kennzeichen }` (nur Felder). `felder`: Felder dieser Mappe, die auf Felder des Ziels wirken (gleiche Feldart wie bei `vorbelegen`, nie in berechnete Felder oder Passwörter); `pruefen`: Felder, die nur warnen, wenn sie nicht zum Ziel passen (etwa die FIN; Leerzeichen, Bindestriche, Punkte egal); `datum`: Datumsfeld dieser Mappe – gibt es eine andere lesbare Mappe dieses Typs mit neuerem Datum, die auf dasselbe Ziel zeigt, schlägt Ablago nichts vor (nur das jüngste Papier zählt). Das Formular zeigt über der Speicherleiste, was sich am Ziel ändern würde: leere Zielfelder angehakt, andere Werte als „Neuer Wert laut … vom …“ nicht angehakt, bei einer Warnung nichts angehakt. Geändert wird nach dem Speichern, nur Angehaktes, mit den Rechten der Person am Ziel; nie still überschrieben. Vorschau für eigene Oberflächen: `POST /api/mappen/uebernahme` mit `{ typId, feldKey, werte, mappe? }`. Beispiel Zulassungsbescheinigung: `uebernehmen: { felder: { kennzeichen: kennzeichen, naechste_hu: hu_faellig }, pruefen: { fin: fin }, datum: ausgestellt_am }`. Ältere Ablago ignorieren die Angabe.
- **Amtliche Feldkennung** (`erkennung.kennung`, dms #1717, ab 0.355.0): Formulare wie Zulassungsbescheinigung Teil I/II oder CoC tragen Kennungen vor ihren Feldern. `kennung: K` (oder eine Liste von Alternativen, etwa ältere und neuere CoC-Nummerierung, höchstens 5) – Ablago nimmt den Wert rechts neben oder unter der Kennung, in ihrer Spalte (Text in Zeilen, wie `pdftotext -layout` bzw. die Texterkennung ihn liefert). Steht die Kennung im Text, gilt ihr Kästchen, Sicherheit hoch – auch wenn es leer ist oder nur „-“ enthält; sonst die übliche Erkennung. Eine Beschreibung neben der Kennung („A Amtliches Kennzeichen“) überspringt Ablago; nach einem Doppelpunkt zählt der Wert daneben („I Datum: 09.03.2022“). Zusammengesetzte Werte mit `teil` (ab 1): getrennt an „/“, sonst an Leerzeichen – `P.2/P.4` „85/6000“ mit `teil: 1` = 85 kW, `2.2` „KCA00012 4“ mit `teil: 1` ohne Prüfziffer. Gilt nur, wenn der Mappentyp feststeht (kurze Kennungen wie „K“ sind nur im Zusammenhang eindeutig); die Kennungen aller Felder des Typs grenzen die Kästchen gegeneinander ab – je mehr das Paket nennt, desto sicherer. Nicht an Verweisfeldern. Ältere Ablago ignorieren die Angabe. Beispiel: `- { key: typgenehmigung, label: Typgenehmigung, typ: text, erkennung: { kennung: K } }`.
- **Abgleich „steht im Dokument“** (`abgleich`, dms #1717, ab 0.355.0): an einem Auswahlfeld `abgleich: { verweis, felder, werte? }` – `verweis` ein Verweisfeld dieses Typs mit genau einem Zieltyp, `felder` bis zu 5 Text- oder Zahlenfelder des Ziels, `werte` die drei Optionen für gefunden, nicht gefunden und nicht geprüft (fehlt = die ersten drei Optionen). Beim Ausfüllen aus dem Dokument sucht Ablago die Werte der verknüpften Mappe (vorgeschlagen oder schon gesetzt, mit den Rechten der Person, nie an ein KI-Paket) im Text: Leerzeichen, `*`, Punkte, `/` und Bindestriche zählen nicht, Groß- und Kleinschreibung auch nicht, Werte ab 4 Zeichen; ein zusammengesetzter Wert („9911/KCA“) zählt auch, wenn jeder Teil als eigenes Wort dasteht. Nur „gefunden“ ist sicher; „nicht gefunden“ heißt selbst prüfen, „nicht geprüft“: keine Mappe oder keine Werte. Beispiel ABE: `- { key: passt, label: Passt zum Fahrzeug, typ: auswahl, optionen: [gefunden, nicht gefunden, nicht geprüft], abgleich: { verweis: fahrzeug, felder: [typgenehmigung, hsn_tsn] } }`. Auch für „Steht die Vertragsnummer im Brief?“.
- **Beim Auswählen übernehmen** (`vorbelegen`, dms #1037): an einem Verweisfeld eine Liste von Paaren `[{ von, nach }]` – `von` ein Feld des Zieltyps, `nach` ein Feld dieses Typs. Wählt man eine Mappe, schlägt Ablago deren Werte in **leeren** Feldern vor (markiert „vorgeschlagen aus …“, änderbar, nie überschrieben; auch bei „Aus Dokument ausfüllen“ und „Dokument übernehmen“). Beispiel aus dem Entwurf Verträge:

    ```yaml
    - key: art
      typ: referenz
      ziel: vertragsart
      vorbelegen:
        - { von: kuendigungsfrist, nach: kuendigungsfrist }
        - { von: kuendigung_zum, nach: kuendigung_zum }
    ```

    Beim Lesen prüft Ablago: nur an `typ: referenz`; nur die Schlüssel `von` und `nach`; jedes `nach` einmal, ein Feld dieses Typs, nicht das Verweisfeld selbst, kein Passwort, keine Tabelle, nicht `berechnet`; für Zieltypen aus diesem Paket gibt es `von` dort, es ist kein Passwort und passt (gleiche Feldart, Text auch in Langtext, Mehrfachwerte nur in `mehrfach`-Felder, bei Auswahl jede Option auch im Ziel, bei Verweisen jedes Ziel). Zieltypen aus Abhängigkeiten prüft Ablago beim Anlegen des Mappentyps genauso; mit mehreren Zieltypen gilt ein Paar für jeden, der das Feld hat. Ein Update bringt die Paare an vorhandene Verweisfelder, an denen die Verwaltung keine eingestellt hat (in der Vorschau „Beim Auswählen übernehmen: …“). „Paket erstellen“ nimmt sie mit. Paket braucht `dms: ">=0.234.0"` – ältere Ablago übergehen die Angabe (der Verweis funktioniert, nur ohne Vorschläge). Die Werte holt Ablago immer mit den Rechten der Person, nie mit dem Konto eines Pakets, und gibt sie nie an ein KI-Paket.
- **Je nach Mappe anders** (`abweichungen`, dms #2655): an einem Feld eine Liste (höchstens 10) aus `{ wenn, label?, hilfe?, oben?, pflicht?, verbergen?, beschriftungen? }`. `wenn` ist eine Regel wie `anzeigen` (auch mit `art: vorgabe`) und nennt mindestens eine Bedingung. Trifft sie zu, zeigt das Formular den anderen Namen oder Hilfetext, das Feld am Anfang des ersten Feldregisters (`oben: 1` vor `oben: 2`, höchstens 9), als Pflicht oder gar nicht (`verbergen: true`, ein Wert bleibt gespeichert); treffen mehrere zu, gilt je Angabe die erste. Kennung, Wert, Listen, Suche, Export und Schnittstelle bleiben beim allgemeinen `label`. Einträge ohne Bedingung oder ohne Wirkung sind ein Fehler. Ein Update ergänzt die Liste an vorhandenen Feldern, die noch keine haben. Braucht `dms: ">=0.359.0"` (`DMS_ABWEICHUNGEN_AB`); ältere Ablago übergehen die Angabe. Beispiel:

    ```yaml
    - key: anbieter
      label: Anbieter
      typ: referenz
      ziel: [organisation, person]
      abweichungen:
        - wenn: { modus: alle, bedingungen: [{ art: vorgabe, feld: art, vorgabe: [miete] }] }
          label: Vermieter
          oben: 1
          beschriftungen: { en: { label: Landlord } }
    ```
- **Gegenseite** (`gegenseite`, dms #2654): am Verweisfeld mit dem Aussteller die Kennung des Verweisfelds mit dem Empfänger. Titelvorlagen dürfen dann `{gegenseite}` nutzen, Trefferlisten die Spalte `_gegenseite`: der Empfänger, wenn der Aussteller zur eigenen Organisation oder zum Haushalt gehört, sonst der Aussteller. Höchstens ein Feld je Mappentyp, beide `typ: referenz`; ein Feld mit der Kennung `gegenseite` geht dann nicht. Ein Update ergänzt die Angabe auch an Feldern, die die Verwaltung geändert hat, sofern dort noch keine steht. Braucht `dms: ">=0.359.0"` (`DMS_GEGENSEITE_AB`). Beispiel:

    ```yaml
    titelVorlage: "{rechnungsnummer} – {gegenseite}"
    felder:
      - { key: von, label: Von, typ: referenz, ziel: [organisation, person], gegenseite: kunde }
      - { key: kunde, label: Kunde, typ: referenz, ziel: [organisation, person] }
    ```
- **Berechnet** (`berechnet: true`, dms #1034): Den Wert schreibt nur der Code dieses Pakets – in Ablago ist das Feld nur lesbar („berechnet von …“), jeder andere Schreiber bekommt 400 mit dem Paketnamen. Nur an Feldern eines Typs, den das Paket mitbringt; braucht Code mit `code.rechte.schreiben` auf diesen Typ, nie zusammen mit `pflicht`, nie bei `passwort` – sonst lehnt Ablago das Paket beim Installieren ab. Ein Update kann ein vorhandenes Feld neu berechnen oder es mit `berechnet: false` (bzw. ohne Angabe) wieder freigeben; der letzte Wert bleibt. Wie das Paket schreibt (schon beim Anlegen, Hinweise, Historie): [Berechnete Felder und Hinweise](pakete-code.md#berechnet-und-hinweise). Braucht `dms: ">=0.231.0"`. Beispiel:

    ```yaml
    - { key: kuendigen_bis, label: Kündigen bis, typ: datum, berechnet: true }
    ```
- **Eigene Organisation** (`merkmal: eigeneOrganisation`, `schreibschutz: verwaltung`, dms #995): Ein Ja/Nein-Feld mit `merkmal: eigeneOrganisation` sagt Ablago, welche Mappen die **eigene Organisation** sind (Paket Basis ab 1.7.0, Feld „Eigene Organisation“) – höchstens ein solches Feld je Mappentyp, nur `typ: janein`. `schreibschutz: verwaltung` (an jedem Feld außer Passwort und Tabelle) heißt: ändern nur im Verwaltungsmodus mit dem Bereich „Eigene Organisation“ oder mit einer dort freigegebenen Rolle; jeder andere Schreiber bekommt 403 – auch über die Schnittstelle, Pakete und Automatisierungen. Beides bringt nur das Paket mit; über die Werkbank lässt es sich weder setzen noch entfernen. Ablago liest die Angaben der eigenen Organisation **über die Bedeutung der Felder**, nicht über ihre Kennung: je Bedeutung (Name, Straße, Hausnummer, PLZ, Ort, E-Mail, Telefon; bei Personen Vor- und Nachname) das **erste** Textfeld mit `erkennung` und dieser Art in Registerreihenfolge – darum steht `name` vor `kuerzel` (auch Kürzel trägt `art: name`). Dazu die Verweisfelder mit den Kennungen `verantwortlicher` und `datenschutzbeauftragter` (eine Mappe, Person oder Organisation). Mehr liest Ablago mit Systemrechten nicht. Für Anzeige-Bedingungen gibt es `{ art: eigeneOrganisation, feld }` – ein Verweisfeld zeigt auf eine eigene Organisation (z. B. Abschnitt „Ausgangsrechnung“, wenn „Von“ wir sind). Braucht `dms: ">=0.238.0"` (`DMS_ORGANISATION_AB`). Beispiel aus Basis 1.7.0:

    ```yaml
    - { key: eigene_organisation, label: Eigene Organisation, typ: janein, standard: false, merkmal: eigeneOrganisation, schreibschutz: verwaltung }
    ```
- **Verweise auf Mappentypen von Ablago** (seit 0.75.0): `dms:benutzer` und `dms:rolle` (z. B. für „Verantwortlich“). Erlaubt in `ziel`, `quellen[].typ` und `typen` einer Ansicht. Andere Typen von Ablago (z. B. Post) gehen nicht; die Id `dms` ist für Pakete gesperrt. Ein Paket mit solchen Verweisen gibt im Manifest `dms: ">=0.75.0"` an; ein älteres Ablago lehnt es mit einer verständlichen Meldung ab. Die Vorschau zeigt die Typen als „Benutzer (aus Ablago)“.
- **Ablageort** (seit 0.212, Issue #883): Den Mappentyp bringt das Paket Basis ab 1.6.0 mit – Verweise heißen `basis:ablageort`, das Paket nennt `basis: ">=1.6.0"` unter `abhaengigkeiten` (z. B. für das Feld `verbleib_original` „Verbleib Originaldokumente“). Das frühere `dms:ablageort` gilt als **Alias** weiter und zeigt auf denselben Mappentyp (den von Basis bzw. den früheren Ablageort einer älteren Ablage); Vorschau und `pruefen.py` geben einen Hinweis „veraltet“. Der Alias entfällt mit Ablago 1.0. Gibt es keinen Ablageort, lehnt die Vorschau das Paket mit dem Hinweis auf Basis ab.
- **Ansichten:** `eltern` ist die lokale Kennung einer anderen Ansicht des Pakets oder, (dms #1517), `paket:kennung` einer Ansicht aus einem Paket unter `abhaengigkeiten`, etwa `eltern: "basis:fristen"`. Gibt es diese Ansicht beim Installieren nicht mehr (gelöscht), kommt die Ansicht auf die oberste Ebene, mit Hinweis in der Vorschau. Eine Ansicht **ohne `typen`** ist ein **Ordner**: Ein Klick zeigt die Liste aller Unteransichten zusammen und klappt den Ordner auf; ohne Unteransichten erscheint er nicht. Entfernt man ein Paket, gehen nur seine eigenen Ansichten, ein Ordner aus Basis bleibt. `oben: true` (dms #1518) setzt eine **neu angelegte** Ansicht an den Anfang ihrer Ebene, nach „Neue Post“ und „Favoriten“. **Ein Update verschiebt keine vorhandene Ansicht:** Eltern und Position bleiben, auch wenn sich `eltern`, `oben` oder die Reihenfolge im Paket geändert haben, und auch beim Ersetzen durch die neue Fassung. Ältere Ablago-Versionen übergehen `oben`; für `paket:kennung` und Ordner gehört die Mindestversion aus dem Änderungsprotokoll nach `dms:`.

  Beispiel „Fristen“: Basis bringt `- { schluessel: fristen, name: Fristen, symbol: alarm-clock, oben: true }`, Verträge hängt darunter `- { schluessel: kuendigen_bald, name: Kündigen bald, eltern: "basis:fristen", typen: [vertrag], bedingungen: [...] }`.

  `bedingungen` sind `{ feld, operator, wert }` mit den Operatoren der Werkbank (`gleich`, `enthaelt`, `kleiner`, `groesser`, `zwischen`, `ausserhalb`, `imZeitraum`, `einerVon`, `zeigtAuf`, `zeigtAufTyp`, `leer`, `nichtLeer`, `ja`, `nein`); bei `zwischen` und `ausserhalb` ist `wert` eine Liste mit zwei Werten. `zeigtAufTyp` (dms #1036) nimmt eine Liste von Typverweisen (`wert: [fahrzeuge:fahrzeug]`) und geht nur bei Verweisfeldern mit mehreren Zieltypen; Typen eines nicht installierten Pakets fallen weg.

  `vorbelegung` (dms #2651, ab 0.359.0) sind die Werte, mit denen eine in der Ansicht angelegte Mappe beginnt: Kennung des Felds und Wert wie in einem Beispiel, ein Verweis auf eine mitgelieferte Mappe als `{ vorgabe: kennung }` oder `{ vorgabe: "paket:kennung" }`. Beispiel: `- { schluessel: miete, name: Miete, typen: [vertrag], bedingungen: [...], vorbelegung: { art: { vorgabe: miete }, verlaengerung: automatisch } }`. Eindeutige Bedingungen (`gleich`, `ja`, `nein`, `zeigtAuf` mit einer Mappe) füllen das Feld schon von selbst und brauchen keinen Eintrag. Felder, die es am Mappentyp nicht gibt, Passwörter, Tabellen und berechnete Felder lehnt Ablago beim Lesen ab. Ältere Ablago übergehen die Angabe; „Paket erstellen“ übernimmt sie, außer Verweisen auf Mappen, die keine Vorgabe eines Pakets sind.

  `je_feld` (dms #2652, ab 0.359.0) macht daraus eine dynamische Ansicht: Kennung eines Auswahl- oder Verweisfelds, nach dessen Werten die Ablage darunter Einträge zeigt. Beispiel: `- { schluessel: je_art, name: Verträge je Art, typen: [vertrag], je_feld: art }`. Die Ansicht hat dafür genau einen Mappentyp; ein Feld, das es dort nicht gibt oder das weder Auswahl noch Verweis ist, lehnt Ablago beim Lesen ab. Ältere Ablago zeigen die Ansicht ohne Einträge; „Paket erstellen“ übernimmt die Angabe.
- **Bedingungen werden streng geprüft** (dms #1108): Anzeige-Bedingungen (`anzeigen` an Feldern und Abschnitten), Bedingungen von Ansichten und die Und-Karten von Automatisierungen liest Ablago beim Lesen und Installieren gegen das Format. Ist eine falsch geschrieben – unbekannte `art`, unbekannter Operator, ungültiger Wert, mehr als zehn Bedingungen an einer Stelle –, lehnt Ablago das Paket ab und nennt Typ, Feld bzw. Abschnitt (`register.vor`), die Nummer der Bedingung und den Grund, z. B. `mappentypen[1] „vertrag“: „verlaengerung_um“: anzeigen, Bedingung 1: In bedingung fehlt art: feld.` Bisher fiel so eine Bedingung still weg (das Feld war dann immer zu sehen). Eine Feldbedingung in `anzeigen` braucht das `art: feld` zweimal: `{ art: feld, bedingung: { art: feld, feld: verlaengerung, op: einerVon, wert: { art: fest, wert: [endet] } } }`; Ansichten schreiben `operator`, nicht `op`. Ob das genannte Feld zum Typ passt, prüft wie bisher das Anlegen des Mappentyps. Eingaben in der Werkbank betrifft das nicht – ihr Editor erzeugt nur gültige Bedingungen.
- **Beispiele:** `{ typ, werte }`; Beträge dürfen als Zahl stehen. Ab Ablago 0.79.0 (#347) zusätzlich:
    - `schluessel` (optional, Kleinbuchstaben, Ziffern, `_`; eindeutig im Paket) – damit andere Beispiele auf diese Mappe zeigen können.
    - Ein Verweisfeld darf `{ beispiel: strom }` sein (bei `mehrfach` auch eine Liste davon), auf ein Beispiel einer **Abhängigkeit** mit Präfix: `{ beispiel: "basis:stadtwerke" }`.
    - Ablago legt die Beispiele so an, dass Ziele vorher da sind; die Reihenfolge in der Datei ist egal. Kreise (A → B → A), unbekannte Schlüssel und Präfixe, die nicht unter `abhaengigkeiten` stehen, lehnt es beim Lesen ab.
    - Werden die Beispiele installiert, kommen auch die der Abhängigkeiten mit, die dabei neu installiert werden. Ist eine Abhängigkeit schon **ohne** Beispiele installiert, bleiben Verweise darauf leer; die Vorschau sagt das. Ablago merkt sich die Mappen der Beispiele mit Schlüssel am installierten Paket (`beispiele`).
    - Beim Update entstehen keine Beispiele – wie bisher.
- **Beispiel-Dokumente** (dms #878, dms-registry #137, ab 0.223.0): Ein Beispiel darf unter `dokumente` Dateien nennen, die im Paket unter `inhalt/beispiele/` liegen:

    ```yaml
    - typ: vertrag
      schluessel: heizung_wartung
      werte: { bezeichnung: Wartungsvertrag Heizung, partner: { beispiel: heizungsbau } }
      dokumente:
        - { datei: beispiele/heizung/wartungsvertrag.pdf, titel: Wartungsvertrag, datum: "2023-04-01" }
        - { datei: beispiele/heizung/rechnung-2026.png, register: rechnungen }
    ```

    - `datei` (Pflicht) ist relativ zu `inhalt/` und beginnt mit `beispiele/`; Ordner und Namen nur aus Buchstaben, Ziffern, `.`, `-` und `_`. Erlaubt sind **PDF, PNG und JPEG** – erkannt am Inhalt, die Endung muss passen (`.pdf`, `.png`, `.jpg`, `.jpeg`). Je Datei höchstens so groß wie ein hochgeladenes Dokument (100 MB); alle Dateien unter `inhalt/beispiele/` zusammen höchstens `PAKET_MAX` (128 MB). Sie zählen nicht zur Grenze von 20 MB für die übrigen Inhalte.
    - `titel` (optional, bis 200 Zeichen) ist der Name des Dokuments in Ablago; fehlt die Endung, hängt Ablago die der Datei an. Ohne `titel` gilt der Dateiname.
    - `datum` (optional, `JJJJ-MM-TT`) wird „hochgeladen am“. Ohne Datum gilt der Zeitpunkt der Installation.
    - `register` (optional) ist die Kennung eines Dokumentenregisters des Mappentyps; ohne Angabe das erste. Bei eigenen Mappentypen prüft Ablago das schon beim Lesen, bei Typen anderer Pakete beim Anlegen.
    - Ablago legt die Dokumente **wie beim Hochladen** an (`DokumenteDienst.ladeHoch`, Herkunft `paket`): Vorschau, Volltext und Archivfassung nach den Einstellungen der Ablage; PDFs liest nur der Arbeiter über `ladePdf()`. Mappen-Ereignisse und Automatisierungen bleiben still (`ohneEreignisse`, Frage 71); Pakete, die Dateien verarbeiten (`dokument.hochgeladen`, `volltext.fertig`), bekommen sie. Scheitert ein Dokument, ist das ganze Paket zurückgenommen – samt Dateien.
    - Am installierten Paket steht `beispielMappen`: je Beispiel Id, Prüfwert der Feldwerte und die Dokumente (`Id:sha256`). **Unverändert** ist ein Beispiel mit gleichen Feldwerten, denselben Dokumenten, ohne Notizen und ohne Verweis aus einer Mappe, die kein Beispiel ist. Nur solche entfernen „Beispiele entfernen“ (`POST /api/werkbank/pakete/{id}/beispiele/entfernen`) und das Entfernen des Pakets endgültig samt Dateien; geänderte bleiben und stehen in der Antwort bzw. in den Gründen.
    - Ältere Ablago übergehen `dokumente`; Pakete damit verlangen `dms: ">=0.223.0"`. Nur erfundene Inhalte – Persona-Namen, Beispiel-Domains (`example.org`), ungültige Beispielwerte für IBAN, Steuer- und Versichertennummern; `pruefen.py` prüft Pfade, Dateiarten und Größen (dms-registry #137).
    - Pakete, die das nutzen, verlangen im Manifest `dms: ">=0.79.0"`.
- **Vorgaben** (dms #1038): `inhalt.vorgaben` nennt eine Datei mit Mappen, die das Paket **zum Behalten** mitbringt – anders als Beispiele immer, ohne Haken, und sie bleiben. Schreibweise wie das Paket Verträge:

    ```yaml
    # inhalt/vorgaben.yaml
    - kennung: miete                 # fest, eindeutig im Paket
      typ: vertragsart               # eigener Typ oder paket:schluessel einer Abhängigkeit
      werte: { name: Miete, kuendigungsfrist: { anzahl: 3, einheit: monate }, kuendigung_zum: Monatsende }
      beschriftungen: { en: { name: Rent } }
      vorlagen:
        - { datei: vorlagen/kuendigung-miete.md, titel: Kündigung Mietvertrag, register: vorlagen }
    # Vorgabe eines anderen Pakets ergänzen: nur Vorlagen anhängen
    - ergaenzt: vertraege:miete
      vorlagen: [{ datei: vorlagen/garage.md, titel: Stellplatz kündigen }]
    ```

    - **Feste Kennung:** In Ablago heißt die Vorgabe `paket:<id>:<kennung>` (Spalte `vorgabe` der Mappe). Die Paket-Id gehört dazu: Ein Paket findet nur seine eigenen Vorgaben wieder, nie eine Mappe der Verwaltung oder die Vorgabe eines anderen Pakets – auch bei gleicher Kennung. Kennung wie ein Schlüssel (Kleinbuchstaben, Ziffern, `_`, bis 60 Zeichen), einmal vergeben nie umbenennen: Eine neue Kennung ist eine neue Vorgabe. Höchstens 200 Einträge.
    - **`typ`:** ein eigener Mappentyp oder `paket:schluessel` eines Pakets **unter `abhaengigkeiten`** (Fahrzeuge → Vertragsart „Pkw-Kaufvertrag“ in Verträge); nie `dms:`. Die Vorgabe bekommt die Rechte des Zieltyps wie jede Mappe.
    - **`werte`:** wie bei Beispielen (Beträge als Zahl, Zeiträume als `{ anzahl, einheit }`); keine Passwortfelder, keine Verweise auf Beispiele. Verweise auf Vorgaben gehen mit `{ vorgabe: miete }` bzw. `{ vorgabe: "vertraege:miete" }` – auch in `beispiele.yaml` (dort statt einer festen Id).
    - **`beschriftungen`:** Sprache → Feld → Text. Ablago legt die Vorgabe in der **Sprache der Installation** an (Felder ohne Übersetzung bleiben Deutsch); Werte sind Daten, sie wechseln nicht mit der Sprache der Person.
    - **`vorlagen`:** Text-Vorlagen unter `inhalt/vorlagen/` (Kleinbuchstaben, Ziffern, `-`, `_`, höchstens zwei Ordner, Endung `.md`), je Eintrag `datei` (Pflicht), `titel` (Name des Dokuments) und `register` (Dokumentenregister; ohne: `vorlagen`, sonst das erste). Höchstens 20 je Vorgabe. Platzhalter wie bei Automatisierungen (`{vertragsnummer}`, `{von.name}`); ausgefüllt werden sie mit „Text setzen“ (dms #1040, siehe [Text-Vorlagen schreiben](#text-vorlagen-schreiben)).
    - **Was eine Vorlage sein darf** (`server/src/pakete/vorlagen.ts`, dieselben Regeln in `pruefen.py`): UTF-8-Text ohne Steuerzeichen, höchstens `VORLAGE_MAX` (256 KB, `server/src/grundlagen/grenzen.ts`); **kein HTML** – auch keine Kommentare `<!-- -->` –, **keine Bilder** (`![…]`), Links nur `https://` (in `[Text](…)`, `[x]: …` und `<https://…>`; `http:`, `mailto:`, `javascript:`, `data:` stehen nirgends im Text); kein Platzhalter nennt ein **Passwortfeld**. Ablago prüft das beim Lesen und beim Installieren noch einmal (dann gegen die Passwortfelder aller Mappentypen).
    - **`ergaenzt: paket:kennung`:** An die Vorgabe eines Pakets unter `abhaengigkeiten` darf ein Paket **nur Vorlagen anhängen** – jede andere Angabe (`werte`, `beschriftungen`, Rechte …) lehnt Ablago ab. Gibt es die Vorgabe nicht (gelöscht), kommen die Vorlagen nicht; die Vorschau sagt es.
    - **Installieren:** ohne Ereignisse (Frage 71), Ersteller ist das Dienstkonto des Pakets (Historie: „Paket …“). Die Vorschau (`vorgaben`, `ergaenzungen`) zeigt je Vorgabe den Zustand; Vorgaben in fremden Typen und Ergänzungen stehen zusätzlich im Kasten „Ergänzt Mappen anderer Pakete“.
    - **Update:** Am installierten Paket steht je Kennung (`vorgaben`) die Mappe, der Prüfwert der Werte nach dem letzten Schreiben (`stand`) und der der Werte im Paket (`fassung`). Gleicht die Mappe `stand`, bekommt sie eine neue Fassung; sonst hat die Verwaltung sie geändert und sie bleibt (Vorschau: neue Fassung im Paket). Fehlt die Mappe, war sie gelöscht und bleibt es (`geloescht`). Vorlagen ersetzt ein Update nur, solange Vorgabe und Dokument unverändert sind; neue kommen dazu.
    - **Entfernen:** Benutzte Vorgaben (Verweise, Notizen, fremde Dokumente) bleiben; unbenutzte in eigenen Typen gehen mit, in fremden fragt Ablago (`409` mit `vorgaben`, dann `DELETE …?vorgaben=entfernen|behalten`). Vorlagen an Vorgaben anderer Pakete (`ergaenzungen`) gehen mit – nur sie. Was bleibt, behält die Kennung; eine neue Installation nimmt es wieder auf.
    - **Zur Laufzeit** ändert und löscht ein Paket (Dienstkonto) keine Vorgabe eines anderen Pakets und löscht keine Dokumente daran (403) – auch nicht mit Schreibrecht am Mappentyp.
    - **Anzeigen, wenn … zeigt auf die Vorgabe** (dms #1033): An Feldern und Abschnitten nennt `{ art: vorgabe, feld: art, vorgabe: [miete], nicht?: true }` eine bestimmte mitgelieferte Mappe über ihre Kennung (eigene oder `paket:kennung` einer Abhängigkeit); `feld` ist ein Verweisfeld. Beim Installieren macht Ablago daraus „zeigt auf“ mit der Id der Vorgabe; gelöschte zählen nicht. „Paket erstellen“ schreibt eine solche Bedingung wieder mit Kennung und trägt das Paket der Vorgabe als Abhängigkeit ein.
    - Ältere Ablago übergehen `inhalt.vorgaben`; Pakete damit verlangen `dms: ">=0.236.0"` (`DMS_VORGABEN_AB`).
- **Wortlisten** (dms #356, ab 0.127.0): `inhalt.wortlisten` nennt eine Datei mit Gruppen gleichbedeutender Wörter für die Suche – wer eines sucht, findet auch die anderen. Jede Gruppe ist `{ woerter: [Kfz, Auto, PKW] }` mit 2 bis 20 verschiedenen Wörtern (je 2 bis 60 Zeichen; Groß-/Kleinschreibung und Umlaute zählen beim Vergleich nicht); höchstens 1000 Gruppen je Paket. Ablago legt sie beim Installieren an, ersetzt sie beim Update durch die des Pakets und entfernt sie mit dem Paket; in der Werkbank unter **Gleichbedeutende Wörter** stehen sie zum Ansehen (wer verwaltet, kann sie dort abschalten oder als eigene Gruppe übernehmen; abgeschaltet bleiben sie auch nach einem Update, #2314). Pakete mit Wortlisten verlangen `dms: ">=0.127.0"` – ältere Ablago übergehen den Abschnitt stillschweigend. Beispiel:

    ```yaml
    # inhalt/wortlisten.yaml
    - woerter: [Kfz, Auto, PKW, Fahrzeug]
    - woerter: [Nebenkosten, Betriebskosten]
    ```

- **Automatisierungen** (dms #712, dms-registry #108, ab 0.177.0): `inhalt.automatisierungen` nennt eine Datei mit vorgefertigten [Automatisierungen](https://help.ablago.app/admin/aktuell/automatisierungen/) – je Eintrag `schluessel` (fest, wie bei Typen), `name`, optional `beschreibung`, genau eine Wenn-Karte `wenn`, optional `und`, mindestens eine Karte in `dann`. Karten und Werte wie im Editor; Mappentypen als eigener Schlüssel oder `paket:typ` einer Abhängigkeit, seit 0.257.0 (#1001) dazu `dms:post` für die Post von Ablago – mit `wenn: { art: mappe.geaendert, typ: "dms:post", felder: [an, stand], angelegt: true }` und einer Aufgabe an `{ art: feld, feld: an }` entsteht eine Aufgabe „Post für dich“ (je Post und Person eine, steht dort eine Rolle eine für alle Mitglieder, #2245; `{fuer_wen}` im Text wird zu „dich“ oder zum Namen der Rolle; erledigt sich, sobald die Post nicht mehr neu ist oder an jemand anderen geht; so im Paket Benachrichtigungen). Die Karte `favoriten` kennt `vorgabe: false`; Rollen gibt es dort in Paketen nicht. **Feste Personen gibt es nicht** – Empfänger sind ein Feld (`{ art: feld, feld: verantwortlich, sonst: ersteller }`), oder der Ersteller der Mappe. Die [Werkbank-Karten](https://help.ablago.app/admin/aktuell/automatisierungen/#werkbank-karten) (Wenn `fehler.gemeldet`, `protokoll.meldung`, `version.neu`, Dann `sicherung`, #677) und den [Aufruf von außen](https://help.ablago.app/admin/aktuell/automatisierungen/#aufruf-von-aussen) (Wenn `aufruf`, #679) gibt es nur in der Werkbank, ebenso die [Karten nach außen](https://help.ablago.app/admin/aktuell/automatisierungen/#nach-aussen) (Dann `url` und `email`, #671 – wohin Daten gehen, entscheidet die Verwaltung selbst) – ein Paket damit lehnt Ablago ab; einen Sonst-Zweig (`sonst`) liest Ablago in Paketen nicht. Nach der Installation sind sie **aus**; beim Installieren fragt Ablago, welche gleich eingeschaltet werden. Seit 0.233.0 (#1082) kennzeichnet `eingeschaltet: true` die, die mit gesetztem Haken angeboten werden (abwählbar); nennt ein Paket `eingeschaltet` an keiner, sind wie bisher alle vorausgewählt. Ohne Angabe beim Installieren (API, Abhängigkeiten) gelten die mit `eingeschaltet: true`. An/aus einer schon installierten Automatisierung ändert kein Update. Die Dann-Karte `{ art: paket, aufgabe: … }` (*Paket nach Zeitplan ausführen*) ruft das Paket selbst – siehe [Nach Zeitplan rechnen](pakete-code.md#nach-zeitplan). Ein Update ersetzt nur unveränderte Automatisierungen, beim Entfernen des Pakets gehen unveränderte, ausgeschaltete mit. Ältere Ablago übergehen den Abschnitt; Pakete damit verlangen `dms: ">=0.177.0"`. Beispiel:

    ```yaml
    # inhalt/automatisierungen.yaml
    - schluessel: hu_bald
      name: HU wird bald fällig
      beschreibung: Einen Monat vor der Hauptuntersuchung bekommt der Verantwortliche eine Frist.
      wenn: { art: datum, typ: fahrzeug, feld: hu_faellig, vorlauf: 1, einheit: monate, uhrzeit: "07:00" }
      dann:
        - { art: aufgabe, als: aufgabe, empfaenger: [{ art: feld, feld: verantwortlich, sonst: ersteller }], text: "Für {kennzeichen} wird bald die HU fällig: {datum}." }
    ```

    Am Datumsfeld bleibt nur `frist` („ist eine Frist“: steht unter *Zu erledigen*, im Kalender und löst *Datum erreicht* aus). Seit 0.177.0 legt das Feld **keine Aufgaben mehr selbst an**; `frist.vorlauf`, `einheit`, `wiederholung` und `text` dienen nur noch als Vorgabe – erinnern soll eine mitgelieferte Automatisierung mit derselben Vorlaufzeit.

    **Feld in verknüpfter Mappe setzen** (dms #1557, Dann-Karte `feld_verknuepft`): setzt Felder der Mappe, auf die ein Verweisfeld der auslösenden Mappe zeigt – bei `mehrfach` in jeder. `ueber` ist das Verweisfeld, `werte` sind Felder des Zieltyps (fest oder mit Platzhaltern wie bei `feld`; ein Platzhalter allein wie `"{naechste_hu}"` übernimmt den Wert unverändert, dafür müssen die Feldarten gleich sein), `nur_wenn` ist `immer` (Vorgabe), `leer`, `spaeter` oder `frueher` (die beiden letzten nur bei Datum und Zahl). Geschrieben wird mit den Rechten des Systemkontos „Automatisierung“; darf es die Zielmappe nicht ändern, bleibt sie unverändert und der Lauf vermerkt es. `pakete-pruefen` prüft das Verweisfeld und die Zielfelder (Feld existiert, Feldart passt, nicht berechnet), wenn Auslöser und Ziel Typen des Pakets sind; Zieltypen anderer Pakete prüft Ablago erst beim Installieren (die Automatisierung zeigt dann ein Problem). Pakete damit verlangen `dms: ">=<Version>"` – die Version nennt das Änderungsprotokoll unter #1557; ältere Ablago verwerfen die unbekannte Karte (ohne andere Dann-Karte läuft die Automatisierung dort nicht). Beispiel (dms-registry #227):

    ```yaml
    # inhalt/automatisierungen.yaml im Paket fahrzeuge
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

    **Auskunftsanfrage melden** (dms #669, Dann-Karte `auskunft`): meldet eine Anfrage nach Art. 15 DSGVO an Werkbank → Datenschutz-Auskünfte. `was` ist `melden` (Vorgabe) oder `zurueckziehen`, `person` das Verweisfeld mit der betroffenen Person, `eingang` ein Datumsfeld (leer = heute), `kanal` ein beliebiges Feld (sein Wert steht in der Aufgabe). Ablago legt an der Person die Antwortfrist (Eingang + 1 Monat) als Aufgabe für die Administratoren an – höchstens eine offene je meldender Mappe; `zurueckziehen` erledigt sie, solange es für die Person noch keine Auskunft gibt. Zurück kommt nur der Zustand: Wenn-Karte `auskunft.zustand` (an der meldenden Mappe, mit `typ`) und der Platzhalter `{auskunft_zustand}` – ein Paket sieht nie Inhalte der Auskunft und braucht dafür keinen Code. Pakete damit verlangen `dms: ">=<Version>"` – die Version nennt das Änderungsprotokoll unter #669. Beispiel (dms-registry #107):

    ```yaml
    - schluessel: anfrage_melden
      name: Auskunftsanfrage melden
      eingeschaltet: true
      wenn: { art: mappe.angelegt, typ: auskunftsersuchen }
      dann:
        - { art: auskunft, was: melden, person: person, eingang: eingang, kanal: kanal }
    - schluessel: zustand_uebernehmen
      name: Zustand der Auskunft übernehmen
      eingeschaltet: true
      wenn: { art: auskunft.zustand, typ: auskunftsersuchen }
      dann:
        - { art: feld, werte: { zustand: "{auskunft_zustand}" } }
    ```

- **Abhängigkeiten** (`abhaengigkeiten: { <paket>: "<bereich>" }`): Pakete, die vorher installiert sein müssen. Beim Installieren kommen fehlende Abhängigkeiten im selben Ablauf mit – seit Ablago 0.151.0 (#405) auch solche **mit Code**: Die Verwaltung sieht die Rechte aller Pakete auf einer Seite und bestätigt sie einmal; jedes Paket behält sein eigenes Dienstkonto und seine eigenen Rechte. Ein Update, das die Rechte ändert, braucht wie bisher eine neue Bestätigung.
- **Ergänzungen** (`ergaenzt`, dms #405, ab 0.151.0): Ein Paket, das ein anderes erweitert – etwa eine Zusatzsprache der Texterkennung –, sagt das mit `ergaenzt`. Das ergänzte Paket muss auch unter `abhaengigkeiten` stehen. Die Installation zeigt Ergänzungen als **Häkchen unter dem ergänzten Paket** (beim ersten Installieren, im Einrichtungsassistenten, aus einer Sammeldatei und nachträglich am installierten Paket), gruppiert nach `gruppe` – ohne Gruppe unter „Ergänzungen“. Die Gruppe ist eine kurze Frage ohne Fragezeichen (höchstens 40 Zeichen), Ablago hängt „?“ an. Jede Ergänzung bleibt ein eigenes Paket mit eigener Version und eigenem Update. Ältere Ablago ignorieren das Feld; ein Paket braucht dafür kein höheres `dms`. Ohne `ergaenzt` erscheint ein abhängiges Paket nur als normales Paket in der Liste.

    ```yaml
    # manifest.yaml einer Zusatzsprache
    abhaengigkeiten:
      texterkennung: ">=2.0.0"
    ergaenzt: { paket: texterkennung, gruppe: Weitere Sprachen }   # oder kurz: ergaenzt: texterkennung
    # Seit #1084 mit Punkt in der Id (id: texterkennung.fra) und – beim Umzug – der früheren Id:
    ersetzt: texterkennung_fra
    ```

    Im Katalog steht die Angabe je Version (`versionen[].ergaenzt`, immer als `{ paket, gruppe }`). Ein Sammelpaket „alle Sprachen“ ohne eigenen Inhalt braucht es dafür nicht.
- **Kurzanleitung** (`kurzanleitung`, dms #1047, dms-registry #164): drei bis fünf kurze Schritte „So nutzt du es“ je Sprache, z. B. `kurzanleitung: { de: [Lege unter „+ Neu“ einen Mietvertrag an., Trage das Ende ein.], en: [...] }`. Ablago zeigt sie einmal direkt nach der Installation und danach auf der Paketseite unter „Was mitkommt“ – in der Sprache der Oberfläche, sonst Deutsch. Höchstens 8 Schritte zu je 300 Zeichen, nur Text (kein `<`, `>`); Ungültiges übergeht Ablago still, ältere Versionen das ganze Feld. Kein Handbuch im Paket – große Themen erklärt ein Rundgang.
- **Versionen:** `dms` und `abhaengigkeiten` nehmen Bereiche: `>=1.2.0`, `>1.2.0`, `1.2.0` bzw. `=1.2.0`, `^1.2.0` (gleiche Hauptversion), `~1.2.0` (gleiche Nebenversion), optional mit Obergrenze ` <2.0.0`. Bei `0.x` heißt `^` gleiche Nebenversion: `^0.63.0` passt nur zu 0.63.x. Für die Ablago-Version deshalb `>=0.63.0` (bzw. die eigene Mindestversion) schreiben.

Bei einem **Update** ergänzt Ablago nur: neue Mappentypen, Felder, Register und Ansichten. Felder oder Register zu entfernen oder umzubenennen hat auf installierte Ablago keine Wirkung – plane das Format deshalb vorher. Mappentypen und Ansichten, die die Verwaltung gelöscht hat, legt ein Update nicht neu an.

**Ansichten mit Prüfwert** (dms #1125, wie Vorgaben #1038): Ablago merkt sich je Ansicht eines Pakets, wie es sie geschrieben hat (Name, Beschreibung, Elternansicht, Mappentypen, Bedingungen, Trefferliste, Symbol – nicht Reihenfolge, Rechte an der Ansicht und Beschriftungen), und die Fassung im Paket. Bringt ein Update eine **neue Fassung** einer Ansicht mit, gilt:

| Ansicht in Ablago | Update |
|---|---|
| unverändert | wird durch die neue Fassung ersetzt – gleiche Ansicht (Id, Links, Rechte, Position), neuer Inhalt; den Namen behält sie, wenn es ihn unter derselben Elternansicht schon gibt |
| von der Verwaltung geändert | bleibt; die Vorschau sagt es und bietet „Trotzdem durch die Fassung im Paket ersetzen“ an (`sichtenErsetzen` mit den Schlüsseln) |
| vor 0.248 installiert (ohne Prüfwert) | entspricht sie der neuen Fassung, bekommt sie einen Prüfwert; sonst bleibt sie wie „geändert“ (mit derselben Wahl) |
| gelöscht | bleibt gelöscht |

Ändert ein Umbau (dms #1041) eine Ansicht, zieht ihr Prüfwert mit – sie gilt weiter als unverändert. Eine neue Fassung lohnt sich also, wenn sich Mappentypen oder Bedingungen einer Ansicht ändern (etwa nach einem Umbau); Umbenennen einer Ansicht erreicht so ebenfalls installierte Ablago, solange sie niemand geändert hat.

## Automatisierungsvorlagen { #automatisierungsvorlagen }

Ein Paket kann **Automatisierungsvorlagen** mitbringen (dms #1044, ab Ablago 0.256.0): Abläufe, die man im Menü „Mappe“ an einer Mappe anwendet, z. B. „Wiedervorlage in 6 Monaten“. Im Manifest `inhalt.ablaufvorlagen: inhalt/ablaufvorlagen.yaml` und `dms: ">=0.256.0"`.

```yaml
- schluessel: wiedervorlage
  name: Wiedervorlage
  beschreibung: In sechs Monaten steht die Mappe wieder bei dir unter „Zu erledigen“.
  wann: { art: in, anzahl: 6, einheit: monate }   # oder { art: sofort } bzw. { art: datum }
  fragen: []                                      # empfaenger, datum (Pflicht bei art: datum; bei art: in = änderbarer Vorschlag, #1180), text
  karten:
    - { art: aufgabe, als: aufgabe, empfaenger: [{ art: selbst }], text: "Wiedervorlage: {titel}" }
```

- **Nur die Karte `aufgabe`** (Aufgabe oder Benachrichtigung, `als`). Jede andere Karte – E-Mail, Adresse aufrufen, Felder ändern – macht das Paket ungültig, auch in einem Update. Die Rechte-Vorschau nennt jede Vorlage mit ihren Karten.
- **Empfänger:** `frage` (die beim Anwenden gewählte Person oder Rolle, braucht `fragen: [empfaenger]`), `selbst` (wer anwendet), `ersteller` (wer die Mappe angelegt hat) oder `feld` (Verweisfeld auf Benutzer; nur mit `typen`). Feste Personen oder Rollen gibt es nicht.
- **Text** mit Platzhaltern wie beim Mappentitel, dazu `{eingabe}` (Antwort auf „Text“), `{person}`, `{empfaenger}`. Ablago füllt sie mit den Rechten des Empfängers.
- `typen` (optional): Mappentypen des Pakets oder `paket:typ` einer Abhängigkeit, an denen die Vorlage im Menü steht; ohne: bei allen.
- `ersetzt: aufgabe_vergeben` bzw. `ersetzt: erinnern` überlagert die Vorlage von Ablago (höchstens ein Paket je Vorlage; eine vom Admin geänderte bleibt). Entfernt man das Paket, gilt wieder die von Ablago.
- Nach der Installation **an**; ein Update ersetzt nur Unverändertes. Beim Entfernen gehen die Vorlagen mit – außer solchen, an denen noch geplante Abläufe hängen (sie bleiben als eigene).
- Ein Ablauf läuft immer mit den Rechten der Person, die ihn angelegt hat – geprüft, wenn er läuft – nie mit denen des Pakets.
- `tests/erwartung.yaml` nennt die Zahl: `ablaufvorlagen: 3`.

## Einstellungen beschreiben

Braucht dein Paket (mit Code) Einstellungen, beschreibst du sie im Manifest unter `code.einstellungen` – eine eigene Oberfläche bringt ein Paket nicht mit. Ablago zeigt das Formular, prüft und speichert die Werte (Teil der Sicherung) und gibt sie dem Paket.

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

- Höchstens **zwei Ebenen**: Abschnitte (`abschnitt`, `hilfe`, `felder`) und Listen (`liste`, `name`, `eintrag`, `hilfe`, `sortierbar`, `felder`).
- **Typen:** `text`, `mehrzeilig`, `zahl` (`min`/`max`, optional `schritt` und `vorschlaege`, siehe unten), `janein`, `datum`, `auswahl` und `mehrfachauswahl` (`optionen`), `geheim`, Verweise `mappentyp`, `feld` (mit `mappentyp:`), `benutzer`, `rolle`, `sicht`, und seit Ablago 0.124.0 `adresse` – die Dienst-Adresse, zu der allein das Paket ins Netz darf (ohne `standard`, höchstens mit `beispiel`; siehe [Pakete mit Code](pakete-code.md#im-manifest)).
- **Zahlen mit Vorschlägen** (#657): Eine `zahl` nimmt nur Ziffern (ggf. mit Komma) innerhalb von `min`/`max` an – geprüft im Formular und beim Speichern („Bitte eine Zahl zwischen 150 und 400.“). `schritt: 1` erlaubt nur ganze Zahlen. Mit `vorschlaege` zeigt Ablago eine Auswahl mit Beschriftung statt eines Zahlenfelds; „Eigener Wert …“ öffnet das Zahlenfeld. Jeder Vorschlag liegt in `min`/`max`, `standard` muss einer davon sein. Ältere Ablago-Versionen ignorieren `schritt` und `vorschlaege` und zeigen ein Textfeld.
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
- **Typen:** `text`, `mehrzeilig`, `zahl` (`min`/`max`), `janein`, `datum`, `auswahl` und `mehrfachauswahl` (`optionen`), `geheim`, Verweise `mappentyp`, `feld` (mit `mappentyp:`), `benutzer`, `rolle`, `sicht`, und seit Ablago 0.124.0 `adresse` – die Dienst-Adresse, zu der allein das Paket ins Netz darf (ohne `standard`, höchstens mit `beispiel`; siehe [Pakete mit Code](pakete-code.md#im-manifest)).
- **Mehrfachauswahl für Verweise** (ab Ablago 0.179.0, #658): `mehrfach: true` an `mappentyp`, `benutzer`, `rolle` oder `sicht` zeigt das Feld wie ein Verweisfeld mit Mehrfachauswahl (suchen, Auswahl unter dem Feld, „Entfernen“); der Wert ist eine Liste von Ids. `schliesst_aus: <schlüssel>` nennt ein zweites Feld desselben Verweistyps im Abschnitt: Was in dem einen gewählt ist, bietet Ablago im anderen nicht an, und der Server lehnt dieselbe Id in beiden ab (z. B. „Nur diese Mappentypen“ ↔ „Diese Mappentypen ausschließen“). Eine **Liste mit genau einem Verweisfeld** (z. B. `liste: typen` mit `eintrag: Mappentyp`) zeigt Ablago ebenfalls so, ohne dass das Paket sich ändern muss – gespeichert bleibt die Liste. Macht ein Update aus so einer Liste ein Feld mit `mehrfach: true` unter demselben Schlüssel, übernimmt Ablago die gewählten Ids.
- **Mehrere Sprachen** (#1815): Abschnitte, Listen, Felder und Aktionen dürfen `beschriftungen` je Sprache mitbringen, aufgebaut wie bei den [Angeboten](pakete-code.md#angebote). Ablago zeigt die Texte, die zur Sprache der Oberfläche passen; fehlt eine Sprache oder ein Text, gilt der Text wie bisher.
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
  | bei | Texte unter `beschriftungen.<sprache>` |
  |---|---|
  | Abschnitt | `abschnitt`, `hilfe` |
  | Liste | `name`, `eintrag`, `hilfe` |
  | Feld | `name`, `hilfe`, `meldung`, `optionen` (fester Wert → Text), `vorschlaege` (Wert → Text, z. B. `"300": normal – recommended`) |
  | Aktion | `name`, `hilfe` |

  Gespeichert wird bei Optionen immer der **feste Wert** aus `optionen` – die Sprache ändert nie, was das Paket bekommt. Die Beschriftung einer Option ist die der Sprache, sonst die deutsche (`de.optionen`), sonst der feste Wert selbst. Sprachen wie bei Mappentypen (`en`, `tr`, `pt-BR`; höchstens 30), Texte bis 500 Zeichen; `optionen` und `vorschlaege` nennen nur Werte, die das Feld hat. Ältere Ablago-Versionen ignorieren `beschriftungen` und zeigen den Text wie bisher.
- **Pflicht:** `pflicht: true` verlangt einen Wert – im Formular und beim Speichern. Markiert wird das Gegenteil: Felder ohne `pflicht` zeigt Ablago mit „(optional)“ hinter dem Namen (nicht bei `janein`, ein Haken ist immer an oder aus); Pflichtfelder bekommen kein Sternchen.
- **Werte**, wie das Paket sie bekommt: Abschnittsfelder unter ihrer Kennung, Listen als Liste von Objekten (mit `_id` je Eintrag). Verweise sind Ids (bei `feld`: `{ typ, feld }`), Geheimnisse im Klartext – nur für das eigene Paket.
- Zu `code` gehören außerdem `sprache`, `quelle`, `ereignisse`, `rechte` und `netz` (siehe [Pakete mit Code](pakete-code.md#im-manifest)); das Beispiel oben zeigt nur Einstellungen und Aktionen.
- `code.aktionen` sind Knöpfe in den Einstellungen des Pakets (für die Verwaltung). Aktionen für das Menü **Mappe ▾** an Mappen stehen getrennt unter `mappenaktionen` (siehe [Aktionen im Menü „Mappe“](pakete-code.md#aktionen-im-menue-mappe)).
- **Zugangsdaten nur als `geheim`**, nie als `text` und nie mit `standard`.
- Bei einem **Update** bekommen neue Felder ihre Vorgabe, vorhandene Werte bleiben, wegfallende werden entfernt.

`werkzeuge/pruefen.py` prüft Kennungen, Vorgaben, Optionen, Geheimnisse und Verweise. Zum Ausprobieren eignet sich der Expertenmodus mit **Paket hochladen**.

### Einstellungen je Benutzer { #einstellungen-je-benutzer }

Manche Pakete brauchen Werte, die **jede Person für sich** einträgt, etwa die Zugangsdaten zum eigenen Kalender. Sie stehen unter `code.benutzereinstellungen` und erscheinen in **Mein Konto → Schnittstellen**, nie in der Werkbank:

```yaml
code:
  benutzereinstellungen:
    name: Kalender                       # Name des Bereichs in Mein Konto (höchstens 60 Zeichen)
    hilfe: Fristen und Aufgaben in deinem eigenen Kalender.
    beschriftungen: { en: { name: Calendar, hilfe: Deadlines and tasks in your own calendar. } }
    einstellungen:
      - abschnitt: Verbindung
        felder:
          - { schluessel: url, name: Adresse des Kalenders, typ: text, pflicht: true }
          - { schluessel: kennwort, name: App-Kennwort, typ: geheim, pflicht: true }
    aktionen:
      - { schluessel: pruefen, name: Verbindung prüfen }
```

- Felder, Listen, Aktionen und `beschriftungen` wie unter `code.einstellungen`, aber **ohne** die Typen, die die Ablage betreffen (`mappentyp`, `feld`, `benutzer`, `rolle`, `sicht`), und ohne Feldarten des Kerns.
- **Adresse je Benutzer** (`typ: adresse`, höchstens eine): Bei einer Aktion für diese Person darf das Paket zu ihr ins Netz, und zwar zum **Host mit Port** (nicht nur zum Pfad darunter) und zu Hosts **derselben registrierbaren Domain** mit demselben Port (`caldav.icloud.com` → `p42-caldav.icloud.com`; nach der eingebauten Public Suffix List, nicht unter privaten Endungen wie `github.io`). Nur `https://`, jede aufgelöste Adresse wird beim Verbinden geprüft, Weiterleitungen folgt der Läufer nicht. Ins Heimnetz nur Hosts, die die Verwaltung beim Paket freigibt. Dienst-Adressen der Verwaltung gelten in solchen Aufrufen nicht; das Protokoll nennt Host und Benutzer-Id, nie den Pfad.
- Nur die Person selbst sieht und ändert ihre Werte; die Verwaltung sieht in der Werkbank nur, **wer** verbunden ist, und legt fest, wer das Paket nutzen darf (Vorgabe: alle Benutzer, sonst ausgewählte Rollen). Geheimnisse werden wie sonst einzeln verschlüsselt.
- Eine Aktion bekommt `{ "aktion": "<schluessel>", "einstellungen": { … }, "benutzer": { "id", "sprache", "zeitzone", "ablago" } }`: die Werte **dieser** Person im Klartext. `ablago` ist die gepflegte **Adresse von Ablago** (Werkbank, „E-Mail und Adresse“) für Links (etwa `https://ablago.example.org`, ohne `/` am Ende), sonst `null`; Aufträge wie `kalender.abgleich` bekommen `einstellungen` und `benutzer` genauso. Der zurückgegebene Text steht danach als Stand in Mein Konto.
- **Lesen mit den Rechten der Person:** In einer solchen Aktion fragt das Paket nicht mit seinem Dienstkonto, sondern mit der Schnittmenge aus dem, was die Person lesen darf, und den Mappentypen, die das Paket bei der Installation bekommen hat. Erlaubt sind nur zwei Anfragen, alles andere ist 403:
  - `GET /termine?von=JJJJ-MM-TT&bis=JJJJ-MM-TT` (optional `&favoriten=1`): Fristen, Erinnerungen und Aufgaben wie in *Zu erledigen → Monat*, höchstens 400 Tage.
  - `GET /aufgaben?empfaenger=ich&offen=1`: die eigenen offenen Aufgaben.

  Beide liefern Art, Datum und Ids. Titel und Mappennamen (`text`, `mappeTitel`) kommen nur mit, wenn die Person das Ja/Nein-Feld angehakt hat, das `titelFeld` nennt (`"titelFeld": "titel"`); ohne `titelFeld` nie. Wer gemeint ist, steht im Aufruf auf dem Server, nicht in der Anfrage: Ein Paket kann nicht im Namen eines anderen fragen. Die Sperre für KI-Dienste gilt hier nicht, denn was jemand in Ablago sieht, darf er sich in den eigenen Kalender holen. Für deaktivierte Personen antwortet Ablago mit 403. Den eigenen Speicher darf das Paket in diesen Aufrufen nur lesen.
- **Stand nach einem Auftrag** (`kalender.abgleich`, #2166): Antwortet das Paket mit `{"stand": {"ok": true, "text": "14 Einträge"}}`, steht der Text als Stand in Mein Konto. Mit `"ruhen": true` (etwa nach „Anmeldung abgelehnt“ oder „Speicher voll“) stellt Ablago dieser Person keine Abgleiche mehr zu, bis sie ihre Einstellungen speichert, und sagt es ihr einmal. Gibt Ablago einen Auftrag nach den Wiederholungen auf, steht der Fehler als Stand da.
- Trennt jemand die Verbindung, wird die Person deaktiviert oder gelöscht oder darf sie das Paket nicht mehr nutzen, sind ihre Werte weg; beim Entfernen des Pakets die Werte aller. Abonniert das Paket `kalender.aufraeumen`, legt Ablago sie bis nach dem Aufräumen beiseite ([Aufträge](pakete-code.md)).

## Einstellungen und Anzeigen beschreiben { #einstellungen-und-anzeigen }

**Das Paket beschreibt, Ablago stellt dar** (#996): Die Seite eines Pakets ist bei allen Paketen gleich aufgebaut – der Reiter **Übersicht** liest nur, der Reiter **Einstellungen** enthält alles, was man ändern kann. Kein Paket bringt eine eigene Einstellungs- oder Übersichtsseite mit.

**Prüfregeln** je Feld – im Formular und beim Speichern mit derselben Meldung geprüft:

| Angabe | bei | Bedeutung |
|---|---|---|
| `pflicht: true` | allen außer Feldarten des Kerns | ein Wert ist nötig |
| `min`, `max`, `schritt` | `zahl` | kleinste und größte Zahl, Schrittweite |
| `laenge_min`, `laenge_max` | `text`, `mehrzeilig` | Länge in Zeichen (ganze Zahl ab 0) |
| `muster`, `meldung` | `text` | regulärer Ausdruck für den **ganzen** Wert (höchstens 300 Zeichen) und die Meldung, wenn er nicht passt (höchstens 200 Zeichen) |

```yaml
- { schluessel: kennung, name: Kundennummer, typ: text, pflicht: true, laenge_max: 12, muster: "[A-Z]{2}-\\d+", meldung: "Bitte wie „AB-12“." }
```

**Prüffunktion des Pakets:** Mit `code.einstellungen_pruefen: true` ruft Ablago vor dem Speichern – nach den Regeln oben – die Aktion `einstellungen_pruefen` des Pakets auf (`dms_aktion`, Eingabe `{ "aktion": "einstellungen_pruefen", "einstellungen": {…} }` mit allen Werten im Klartext). Sie läuft höchstens 10 Sekunden und **ohne Schreibrechte**: kein Dienstkonto, keine Mappe, keine Dokumente, eigener Speicher nur lesen. Die Antwort `{"fehler": {"kennung": "Dieses Konto kennt der Dienst nicht."}}` zeigt Ablago am Feld und speichert nicht; `{}` oder `{"fehler": {}}` heißt: passt. Läuft das Paket nicht, gilt nur die Prüfung von Ablago.

**Feldarten des Kerns:** Was nur Ablago weiß, gibt es als eigene Feldart. Ein Paket nennt sie in einem Abschnitt (ohne `standard`, ohne `pflicht`, je höchstens einmal); den Wert hält Ablago, das Paket bekommt ihn nicht unter seinen Einstellungen.

| Typ | Abschnitt in Ablago | Wer ihn bekommt, auch ohne Angabe |
|---|---|---|
| `ki_mappentypen` | Was an Dienste im Netz gehen darf (alle Bereiche außer den ausgenommenen; gilt für alle KI-Pakete, in der Oberfläche „Pakete mit Netz“) | KI-Pakete (siehe [KI-Pakete](pakete-code.md#ki-pakete)) |
| `fragen_grenzen` | Frag deine Ablage: Höchstmenge je Frage | Pakete mit `dms:antworten` |
| `erkennung_standard` | Aus Dokument ausfüllen: als Standard nutzen | Pakete mit `dms:erkennen` |
| `mappenaktionen` | Aktionen im Menü „Mappe“ an oder aus | Pakete mit `mappenaktionen` |

Nennt ein Paket eine dieser Feldarten nicht, hängt Ablago sie als eigenen Abschnitt **nach** den Feldern des Manifests an. Ein Paket ohne eigene Felder hat damit trotzdem den Reiter „Einstellungen“.

```yaml
code:
  einstellungen:
    - abschnitt: Datenschutz
      hilfe: Ausgenommene Mappentypen gehen nicht an den Dienst.
      felder:
        - { schluessel: typen, name: Mappentypen, typ: ki_mappentypen }
```

**Anzeigen:** `code.anzeigen` beschreibt Kennzahlen und Zustände, die das Paket meldet (höchstens 12). Ablago zeigt sie in der Übersicht unter **Meldet das Paket**, gleich bei allen Paketen. Die Werte schreibt das Paket mit `speicher_schreiben` in seinen eigenen Speicher unter `anzeige.<schluessel>` – nur Werte, keine Oberfläche:

| `art` | Wert im Speicher | Darstellung |
|---|---|---|
| `zahl` | `1234` | Zahl |
| `anteil` | `1234/1300` | „1.234 von 1.300“ mit Balken |
| `text` | beliebig (höchstens 200 Zeichen) | Text |
| `zustand` | `ok`, `warnung` oder `fehler`, optional `: Text` | Chip „in Ordnung“, „Hinweis“, „Fehler“ mit Text |

```yaml
code:
  anzeigen:
    - { schluessel: vektoren, name: Dokumente mit Vektor, art: anteil }
    - { schluessel: modell, name: Modell, art: zustand, hilfe: Lädt beim ersten Start. }
```

Fehlt ein Wert oder passt er nicht zur Art, steht „noch nicht gemeldet“. Ältere Ablago-Versionen ignorieren `code.anzeigen`, `code.einstellungen_pruefen` und die neuen Angaben an Feldern.

Was das Paket mit den Einstellungen macht und welche Rechte es braucht, beschreibt [Pakete mit Code](pakete-code.md).

## Text-Vorlagen schreiben { #text-vorlagen-schreiben }

Aus einer Text-Vorlage macht Ablago mit **Text setzen** (dms #1040) einen Brief als PDF – in der Oberfläche über **Mappe ▾ → Brief aus Vorlage …**, für Pakete und Skripte über die API. Wie Vorlagen ins Paket kommen, steht oben unter *Vorgaben* (`vorlagen` an einer Vorgabe bzw. Ergänzung); was eine Vorlage sein darf, ebenda.

```markdown
# Kündigung Vertrag {vertragsnummer}

Sehr geehrte Damen und Herren,

hiermit kündige ich den Vertrag **{bezeichnung}** zum nächstmöglichen Termin, das ist der {kuendigen_bis}.
Kundennummer: {von.kundennummer}

Bitte bestätigen Sie mir die Kündigung schriftlich.

Mit freundlichen Grüßen



Muster ohne Gewähr, keine Rechtsberatung – im Zweifel fachlich prüfen lassen.
```

- **Aufbau des Briefs:** Briefkopf, Anschrift, Ort und Datum setzt Ablago – die Vorlage enthält nur Betreff und Text. Die **erste Überschrift** (`# …`) wird zum **Betreff** (fett, und der Titel des PDFs); ohne sie heißt das PDF wie die Vorlage. Der **Briefkopf** kommt von der Mappe im Verweisfeld `an` (Kunde; Person oder Organisation), sonst von der eigenen Organisation (#995, nur Name, Anschrift, Telefon, E-Mail); die **Anschrift** von der Mappe im Verweisfeld `von` (Gegenseite). Nimm darum die [gleichen Kennungen](#paketarten) `von` und `an`.
- **Markdown:** Überschriften (`#`, `##`, `###`), Absätze, Listen (`-`, `1.`), Zitate (`>`), **fett**, *kursiv*, `Code`. Ein einfacher Zeilenumbruch bleibt ein Zeilenumbruch (Grußformel, Anschrift im Text); **zwei und mehr Leerzeilen** lassen Platz, z. B. für die Unterschrift. Links erscheinen als Text mit der Adresse in Klammern – im PDF ist nichts anklickbar.
- **Platzhalter** wie bei Automatisierungen: `{feld}` für ein Feld der Mappe, `{verweis.feld}` für ein Feld der Mappe dahinter (bis drei Stufen, z. B. `{von.kundennummer}`), dazu `{heute}`, `{titel}` und `{mappentyp}`. Werte stehen im Format ihrer Feldart in der **Sprache der Vorlage** (Datum `31.12.2026`, Betrag `650,00 €`, Zeitraum `3 Monate`, Auswahl mit ihrer Beschriftung); Verweise als Titel der Mappe. **Freie Formate oder Ausdrücke gibt es nicht** (etwa `{datum:TT.MM.JJJJ}`) – nur die feste Liste der Feldarten.
- **Werte sind Text:** Ablago zerlegt erst die Vorlage und setzt dann die Werte ein – in einem Durchgang. Ein Feldwert wie `**fett**`, `[Link](…)` oder `{anderes_feld}` erscheint so, wie er ist. Im ausgefüllten Text (`.md` neben dem PDF) sind solche Zeichen mit `\` maskiert.
- **Lücken:** Fehlt ein Wert, darf die Person ihn nicht lesen (Mappe oder verwiesene Mappe; beim Herunterladen zusätzlich ohne Exportrecht E) oder nennt der Platzhalter ein Feld, das es nicht gibt, steht **[Beschriftung]** im Brief, z. B. „[Vertragsnummer]“. Passwortfelder sind als Platzhalter verboten – beim Installieren und vor jedem Satz geprüft.
- **Sprache:** die des Volltexts der Vorlage, wenn Ablago sie kennt, sonst die der Installation – nie die der Oberfläche. Sie steht als `/Lang` im PDF.
- **Grenzen** (`server/src/grundlagen/grenzen.ts`): ausgefüllter Text höchstens 512 KB (`TEXTSATZ_TEXT_MAX`), PDF höchstens 30 Seiten und 4 MB (`TEXTSATZ_SEITEN`, `TEXTSATZ_PDF_MAX`), Satz höchstens 30 Sekunden im Arbeiter (`TEXTSATZ_ZEIT_MS`). Darüber: 413.

**Für Pakete (API):** `GET /api/v1/mappen/{id}/vorlagen` nennt die Vorlagen einer Mappe (an ihr selbst und an Mappen, auf die sie verweist) mit dem Stand ihrer Platzhalter; `POST /api/v1/mappen/{id}/vorlagen/{dokument}/setzen` mit `{ "ziel": "ablegen", "register": "dokumente" }` legt PDF und ausgefüllten Text als neue Dokumente ab (Antwort: beide Dokumente und die Lücken), mit `{ "ziel": "herunterladen" }` kommt das PDF als Antwort. Das Dienstkonto braucht Lesen an der Mappe, für die Liste `dokumente: lesen`, zum Setzen `dokumente: schreiben` und Bearbeiten an der Mappe. Das PDF nennt in den Metadaten (Betreff) Paket und Vorlage. Mindestversion: `dms: ">=0.242.0"` (`DMS_TEXTSATZ_AB` in `shared/src/textsatz.ts`).

## Sprachpakete { #sprachpakete }

Weitere Sprachen für Ablago kommen als **Sprachpaket** (#731, ab Ablago 0.203.0): aus dem Katalog, über die Sammeldatei oder hochgeladen – wie jedes andere Paket, mit derselben Signatur und Herkunftsprüfung und derselben Größengrenze (128 MB, #644). Ein Sprachpaket bringt **nur Texte**: kein Code, keine Mappentypen, kein HTML.

```
sprache_fr/
  manifest.yaml
  README.md  LICENSE  CHANGELOG.md  tests/erwartung.yaml
  texte/<bereich>.json          Texte der Oberfläche, Meldungen und E-Mails – wie shared/src/sprachen/<sprache>/
  beschriftungen/<paket>.yaml   Beschriftungen der Standardpakete (optional)
```

```yaml
schema: 1
id: sprache_fr
name: Français
version: 1.0.0
beschreibung: Ablago auf Französisch.
autor: { name: Thomas Meissner, github: motom001 }
lizenz: Apache-2.0
dms: ">=0.203.0"
sprache:
  kennung: fr               # Sprachkennung wie fr oder pt-BR; Deutsch und Englisch sind eingebaut
  gebietsschema: fr-FR      # Datum, Zahlen, Beträge (fehlt: die Kennung)
  ablago: 0.203.0           # Ablago-Version, für die die Texte gemacht sind
  maschinell: true          # maschinell übersetzt → Hinweis in Mein Konto und im Katalog
  # geprueft_von: "@github-name"   # wer die Übersetzung geprüft hat (statt des Hinweises)
inhalt: {}
```

**Texte** (`texte/<bereich>.json`): flach wie die eingebauten Sprachdateien, dieselben Bereiche, Schlüssel und Platzhalter wie `shared/src/sprachen/de/` – am bequemsten übersetzt man die englischen Dateien (`en/`). Geteilte Bereiche (#1279, z. B. `en/werkbank/*.json`) ergeben im Paket zusammen eine Datei (`texte/werkbank.json`). Mehrzahl nach den Regeln der Sprache (`_one`, `_few`, `_many`, `_other` …); immer die vertraute Anrede (du, tu, je, ty …), eine förmliche Fassung gibt es nicht. Beim Installieren prüft Ablago jeden Text:

- **abgelehnt** wird das Paket bei Texten, die keine Zeichenkette sind, bei Steuerzeichen, bei mehr als 4000 Zeichen je Text oder 4 MB für alle Texte und bei **spitzen Klammern**, wo der deutsche Text keine hat – also bei HTML. Ablago setzt Texte nie als HTML, die Prüfung ist eine zweite Sicherung.
- **übergangen** werden Bereiche und Schlüssel, die es in dieser Version nicht gibt, und Texte mit Platzhaltern, die der deutsche Text nicht hat. An ihrer Stelle erscheint Englisch, die Vorschau nennt die Zahl. So bleibt ein Paket für eine ältere Version installierbar.
- **Dateien:** Nur `manifest.yaml`, README, LICENSE, NOTICE, CHANGELOG, `tests/`, `texte/*.json` und `beschriftungen/*.yaml`. Alles andere (`code/`, Bilder, Skripte) lehnt Ablago ab, ebenso `code`, `inhalt`-Einträge, `abhaengigkeiten` und `ergaenzt` im Manifest.

**Rückfall:** Fehlt ein Text, erscheint er auf Englisch, sonst auf Deutsch. Werkbank → Sprache und Region zeigt je Sprachpaket „Übersetzung 94 % vollständig“ (Anteil der deutschen Schlüssel dieser Version, Mehrzahlformen zählen einmal), für welche Version es gemacht ist und wie viele Personen es gewählt haben.

**Beschriftungen der Standardpakete** (`beschriftungen/<paket>.yaml`) – in der Sprache des Pakets, mit den Schlüsseln des Pakets (ohne Präfix):

```yaml
mappentypen:
  organisation:
    name: Organisme
    beschreibung: Entreprise, administration, cabinet médical …
    felder:
      name: { label: Nom }
      art: { label: Type, optionen: { Bank: Banque, Versicherung: Assurance } }   # fester Wert → Text
    register:
      stammdaten: { name: Données de base }
sichten:
  organisationen: { name: Organismes }
```

Ablago übernimmt sie beim Installieren des Sprachpakets für alle installierten Pakete und später beim Installieren oder Aktualisieren eines Pakets – nur, was dort in dieser Sprache noch fehlt (wie beim [Update eines Pakets](#paketformat-verbindlich), #728). Was die Verwaltung selbst beschriftet hat, bleibt. Ein Paket darf seine Beschriftungen auch selbst mitbringen (`beschriftungen` an Typ, Feld, Register und Ansicht); dann ergänzt das Sprachpaket nur, was fehlt.

**Im Kern:** `liesPaket()` liest den Abschnitt `sprache` (`server/src/pakete/verwaltung/lesen.ts`), die Regeln stehen in `shared/src/sprachpaket.ts`. Texte und Beschriftungen stehen in der Tabelle `paket_sprachen` (Migration 082, Spalten `texte` und `paketbeschriftungen`), der Paketeintrag in `pakete` mit `daten.sprache`. `server/src/sprache/sprachpakete.ts` trägt sie in jedem Prozess ein (beim Start, nach dem Installieren sofort, sonst mit der Einstellung `sprachen` jede Minute); die Oberfläche holt sie mit `GET /api/sprache/texte/<sprache>` (nur erlaubte Sprachen, auch vor der Anmeldung). **Entfernen** fragt nach, wenn jemand die Sprache gewählt hat oder sie die Sprache der Installation ist: Die Betroffenen sehen danach die Sprache der Installation (Deutsch, wenn es deren Sprache war); ihre Wahl bleibt gespeichert, Mein Konto weist sie darauf hin.

### Eine Sprache beitragen { #eine-sprache-beitragen }

Sprachpakete liegen wie alle Pakete in [motom001/dms-registry](https://github.com/motom001/dms-registry) unter `pakete/sprache_<kennung>/`. Die erste Welle ist **maschinell übersetzt** (`maschinell: true`) – jede Verbesserung hilft:

1. Issue „Übersetzung verbessern“ in der Registry öffnen (Vorlage) oder gleich einen Pull Request: Text in `texte/<bereich>.json` ändern, Version erhöhen (Patch), Eintrag im `CHANGELOG.md`.
2. Hast du eine Sprache durchgesehen, trägst du dich unter `sprache.geprueft_von` ein (GitHub-Name). Dann zeigen Ablago und der Katalog „Geprüft von …“ statt des Hinweises auf die maschinelle Übersetzung.
3. Neue Texte einer neuen Ablago-Version: `python3 werkzeuge/sprachen.py` in der Registry nennt je Sprache, was fehlt; `sprache.ablago` auf die neue Version setzen, wenn alles übersetzt ist.

Die CI der Registry prüft Schlüssel, Platzhalter und HTML wie Ablago und meldet je Sprache die Abdeckung gegen die neueste Ablago-Version.

## Regionspakete { #regionspakete }

Was je Land Daten braucht und sich ändern kann, gehört in ein **Regionspaket** statt in den Kern (dms #1696, Paket „Region Deutschland“: dms-registry #244). Ab **Ablago 0.333.0** (`DMS_REGIONSPAKETE_AB` in `shared/src/regionspaket.ts`) bringt ein Paket dafür eine Datei mit – rein beschreibend, ohne Code, das Paket bleibt auf der Stufe `vorlagen`. Ältere Ablago übergehen `inhalt.region`; Pakete damit verlangen `dms: ">=0.333.0"`. Datum, Uhrzeit und Zahlen bleiben im Kern (`Intl`).

```yaml
# manifest.yaml
inhalt:
  region: inhalt/region.yaml
```

| Angabe | Bedeutung |
| --- | --- |
| `land` | Land nach ISO 3166-1, zwei Großbuchstaben (`DE`) – passt zu Werkbank → Sprache und Region → Land |
| `regionen` | Liste `{ id, name }`: `id` 1–3 Großbuchstaben oder Ziffern (ISO 3166-2 ohne Land, z. B. `SN`), eindeutig; höchstens 60 |
| `feiertage` | Liste von Regeln, höchstens 80; bei gleichem Tag gewinnt die spätere Regel |
| `feiertage[].name` | Name je Sprache, `de` Pflicht (`en` empfohlen), je höchstens 80 Zeichen; Ablago zeigt die Sprache der Person, sonst Englisch, sonst Deutsch |
| `datum` | fester Tag `MM-TT` (kein `02-29`) |
| `ostern` | Tage relativ zu Ostersonntag (`-2` Karfreitag, `50` Pfingstmontag), -80 bis 250; die Osterformel (gregorianisch) bleibt im Kern |
| `vorDatum` | `{ wochentag: 0–6, datum: MM-TT }`: der letzte Wochentag **vor** dem Tag (0 = Sonntag; Buß- und Bettag = Mittwoch vor dem 23.11.) |
| `regionen` | nur in diesen Regionen (jede steht unter `regionen`); fehlt: im ganzen Land |
| `ab`, `bis` | gilt ab bzw. bis zu diesem Jahr (einschließlich), 1583–9999 |
| `jahre` | gilt nur in diesen Jahren (höchstens 30), z. B. Reformationstag 2017 bundesweit |
| `werbung` | optional (ab Ablago 0.355.0, `DMS_REGION_WERBUNG_AB`, dms #1694): **Hinweise auf Werbung** in der Sprache des Landes, z. B. `Newsletter abbestellen`, `Gutscheincode`, `Angebot gültig bis` – je 3 bis 60 Zeichen, keiner doppelt, höchstens 200 |

Je Regel genau eine Angabe aus `datum`, `ostern` und `vorDatum`; die Bedingungen gelten zusammen. Unbekannte Angaben, falsche Tage, Regionen ohne Eintrag und zu lange Listen lehnt Ablago beim Installieren und Aktualisieren ab – mit Dateiname, Stelle und Grund (de/en), z. B. `inhalt/region.yaml: feiertage[5]: genau eine Angabe aus datum, ostern und vorDatum.` Die Datei darf höchstens 64 KB groß sein. Dieselbe Prüfung macht [`pakete-pruefen`](#pakete-mit-ablago-pruefen) (echter Installer).

**Hinweise auf Werbung (#1694):** „Wohin gehört das?“ sucht die Hinweise aus `werbung` aller installierten Regionspakete als ganze Wörter im Dokument (Groß- und Kleinschreibung und Satzzeichen egal, `werbungImText` in `shared/src/klassifizierung.ts`). Ab zwei verschiedenen Treffern (`WERBUNG_AB`) spricht das gegen jeden Mappentyp: ein Gegenanzeichen, kein Typ ist dann *sicher*, und die Post wird nie automatisch zugeordnet (`sichereZuordnung`). Ein einzelner Treffer zählt nicht – auch echte Rechnungen tragen „Newsletter abbestellen“ im Fuß. Liegt danach kein Typ über der Schwelle, liefert `POST /api/klassifizieren` `keinTyp: { grund: 'werbung', werbung: <Anzahl> }` (sonst `grund: 'belege'`). Der Kern selbst kennt keine Hinweise; ohne Regionspaket mit `werbung` bleibt es bei den übrigen Gegenanzeichen. Wähle Wendungen, die in echter Post kaum vorkommen.

Auszug der deutschen Regeln (vollständig: `shared/regionen/de.yaml`, liefert für alle 16 Bundesländer 1990–2100 genau dasselbe wie der eingebaute Rechner `shared/src/feiertage.ts` – Test `server/test/regionspaket.test.ts`):

```yaml
land: DE
regionen:
  - { id: BY, name: { de: Bayern, en: Bavaria } }
  - { id: SN, name: { de: Sachsen, en: Saxony } }
  # … alle 16 Bundesländer
feiertage:
  - { name: { de: Neujahr, en: New Year’s Day }, datum: '01-01' }
  - { name: { de: Internationaler Frauentag, en: International Women’s Day }, datum: '03-08', regionen: [BE], ab: 2019 }
  - { name: { de: Karfreitag, en: Good Friday }, ostern: -2 }
  - { name: { de: Fronleichnam, en: Corpus Christi }, ostern: 60, regionen: [BW, BY, HE, NW, RP, SL] }
  - { name: { de: Reformationstag, en: Reformation Day }, datum: '10-31', regionen: [HB, HH, NI, SH], ab: 2018 }
  - { name: { de: Reformationstag, en: Reformation Day }, datum: '10-31', jahre: [2017] }
  - { name: { de: Buß- und Bettag, en: Day of Repentance and Prayer }, vorDatum: { wochentag: 3, datum: '11-23' }, regionen: [SN] }
```

**Im Kern:** `liesPaket()` liest und prüft die Datei (`pruefeRegionsregeln`), die Paketverwaltung speichert sie am installierten Paket (`daten.region` in `pakete`); ein Update ohne die Datei nimmt sie weg. `shared/src/feiertagsquelle.ts` ist die einzige Quelle der Feiertage – Kalender in „Zu erledigen“, Zeitpläne „nicht an Feiertagen“ (Tägliche Zusammenfassung), Vorschau in Werkbank → Sprache und Region: Gibt es ein Regionspaket für das Land der Ablage, das die gewählte Region kennt, gelten seine Regeln (`feiertageAusRegeln`); sonst rechnet der Kern wie bisher. Ohne gewählte Region gibt es keine Feiertage. Bei mehreren Regionspaketen für dasselbe Land gilt das erste nach Id. Werkbank → Sprache und Region nennt das Paket, aus dem die Feiertage kommen; die Liste der Regionen (dort und im Einrichtungsassistenten) kommt aus dem Paket.

**Die gewählte Region bleibt eine Einstellung des Kerns** (Werkbank → Sprache und Region, Einstellung `region`, Feld `bundesland`). Das Paket liefert nur Regeln und Regionen. Nutzt es dieselben Kennungen wie bisher (DE: `BW` … `TH`), bleibt die Wahl beim Installieren erhalten, ohne Umzug.

**Ausblick:** Muster für Feldwerte (PLZ, Telefon, IBAN, Anschrift), Werktage und Vorwahlen kennt das Format noch nicht – sie folgen, wenn der Kern sie nutzt (Plausibilität der Felder, dms #1693). Bis dahin lehnt Ablago `muster` als unbekannte Angabe ab.

**Beigelegt:** „Region Deutschland“ liegt als Archiv in `server/beigelegt/` (dms #2333), damit bestehende Installationen es ohne Internet bekommen. Version und Prüfsumme stehen in `server/src/pakete/regionspaket.ts`; für eine neue Fassung das Archiv aus dem Release der dms-registry ablegen und beides anpassen. Installiert zählt es wie aus dem offiziellen Katalog, Updates kommen also von dort. Der eingebaute Feiertagsrechner bleibt als Rückfall, wenn das Paket fehlt.

## Steckbriefe für Standardbriefe { #steckbriefe }

Verbreitete Briefe wie der Rentenbescheid sehen bei allen gleich aus. Ein Paket kann sie genau beschreiben (dms #2331). Passt ein Steckbrief, schlägt Ablago seinen Mappentyp als **sicher** vor, auch wenn es noch keine Mappe dieses Typs gibt, und füllt die Felder nach seinen Angaben.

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

| Angabe | Bedeutung |
|---|---|
| `schluessel`, `name` | Kennung (einmalig im Paket) und Name des Briefs; der Name steht unter „Wie sicher ist Ablago?“ |
| `typ` | Mappentyp dieses Pakets, in einer Ergänzung auch einer des ergänzten Pakets als `paket:schluessel` (dms #2441) |
| `titel` | einer davon muss als Überschrift auf der ersten Seite stehen, nicht nur im Satz |
| `aussteller` | einer davon muss im Text stehen; weglassen, wenn jede Gemeinde den Brief schicken kann |
| `merkmale`, `mindestens` | typische Formulierungen und wie viele davon im Text stehen müssen: mit `aussteller` mindestens 2, ohne mindestens 3 |
| `ohne` | steht eine davon im Text, passt der Steckbrief nicht |
| `werte` | feste Werte für Auswahlfelder |
| `woerter` | je Feld die Wörter, hinter denen der Wert steht; sie gehen vor `erkennung.woerter.vor` des Felds |
| `offen` | Felder, die leer bleiben, weil im Brief mehrere Werte stehen, etwa bisheriger und neuer Betrag |

Groß- und Kleinschreibung, Satzzeichen und Trennungen am Zeilenende sind egal. Je Liste 1 bis 30 Texte mit 3 bis 100 Zeichen, höchstens 60 Steckbriefe je Paket.

**Im Zweifel nicht sicher:** Passen Steckbriefe verschiedener Mappentypen, zählt keiner. Fehlt der Wert eines Pflichtfelds oder sieht der Brief nach Werbung aus, bleibt es bei „wahrscheinlich“. Wähle Merkmale, die in Briefen **über** den Standardbrief (Widerspruch, Rückfrage) nicht vorkommen, und nie Namen oder Nummern von Personen.

**Im Kern:** `shared/src/steckbriefe.ts` prüft und vergleicht, `daten.steckbriefe` am installierten Paket speichert; ein Update ohne die Datei nimmt sie weg. Ablago vor 0.357.0 übergeht die Angabe still.

## Zusätze und Länderteile { #typzusaetze }

Ein Bescheid ist überall ein Bescheid, nur Ämter, Begriffe und Fristen sind je Land andere. Ein Paket wie „Ämter & Papiere“ enthält deshalb, was überall gilt; je Land kommt ein **Länderteil** dazu (dms #2441, #2442, [Konzept](https://github.com/motom001/dms/blob/main/docs/konzept/andere-laender-andere-ordner.md)).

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

| Angabe | Bedeutung |
|---|---|
| `typ` | Mappentyp des **ergänzten** Pakets, `paket:schluessel` |
| `erkennbarAn` | weitere Wörter für „Woran man ihn erkennt“; sie kommen in die Aufzählung vor „mit“. Was nicht mehr in 300 Zeichen passt, entfällt |
| `felder[].key` | Feld des Mappentyps; gibt es ihn oder das Feld nicht, sagt es die Vorschau, der Rest wird installiert |
| `optionen`, `vor` | weitere Auswahlwerte, vor dem genannten Wert, sonst am Ende |
| `woerter` | Erkennungswörter vor dem Wert (`vor`) und je Auswahlwert (`jeOption`) |
| `hilfe` | Satz hinter dem Hilfetext des Felds |
| `beschriftungen` | `hilfe` und `optionen` je Sprache |

**Nur dazu, nie weg:** Ein Zusatz kann nichts entfernen und nichts umbenennen; Unbekanntes lehnt Ablago ab. Mehrere Länderteile vertragen sich, ihre Zusätze stehen in der Reihenfolge der Paket-Ids. Was jemand am Mappentyp selbst geändert hat, bleibt.

**Ein Länderteil** ist eine Ergänzung mit `laender` und ohne Code. Für das Land unter *Sprache und Region* kommt er mit seinem Hauptpaket mit, beim Installieren und bei dessen Update; für andere Länder steht er zur Auswahl. Mit dem Hauptpaket geht er auch wieder. Entfernt man nur den Länderteil, gehen seine Zusätze; Auswahlwerte, die eine Mappe benutzt, bleiben.

**Deutsche Angaben auslagern:** Verliert ein Paket beim Update Auswahlwerte, die der Länderteil im selben Schritt mitbringt, merken bestehende Installationen nichts davon.

**Recht und Fristen:** Jede solche Angabe nennt im Paket (`quellen.yaml`) ihre amtliche Quelle und wann sie geprüft wurde.

**Im Kern:** `shared/src/pakete/typzusatz.ts` prüft die Angaben, `server/src/pakete/verwaltung/typ-zusatz.ts` rechnet sie ein, `laenderteileFuer` in `shared/src/pakete/versionen.ts` findet die Teile eines Landes. `daten.typzusaetze` steht am Länderteil, `daten.typGrund` am Hauptpaket: was ohne Zusätze gilt. Ablago vor 0.357.0 übergeht die Angabe still, deshalb verlangt ein Paket damit `dms: ">=0.357.0"`.

**Land an der Mappe (#2641):** `mappen.land` steht nur an Mappen aus einem anderen Land als dem der Ablage (`PUT /api/mappen/:id/land`). `GET /api/typen` nennt an Mappentypen mit Länderteilen `laender`: das Land der Ablage und je Teil, was von ihm stammt. Daraus rechnet `typFuerLand` (`shared/src/laenderteile.ts`) das Formular: Hinweise fremder Teile fallen weg, ihre Auswahlwerte stehen in einer eigenen Gruppe. Im Kennenlernen holt `paketeMitTeilen` die Teile zu Mappen aus einem anderen Land.

## Notfall-Übersicht { #notfall }

An der Mappe einer Person steht im Menü **Mappe** die Seite **Im Notfall** (dms #2279, dms-registry #372): was Angehörige im Ernstfall brauchen, aus allen Paketen gesammelt. Was ein Paket dazu beiträgt, sagt es in `inhalt/notfall.yaml` – ab **Ablago 0.355.0** (`DMS_NOTFALL_AB` in `shared/src/notfalluebersicht.ts`), rein beschreibend, ohne Code. Ältere Ablago übergehen `inhalt.notfall`; Pakete damit verlangen `dms: ">=0.355.0"`. Die Seite ist nicht das Notfallblatt der Werkbank (Schlüssel und Sicherung).

```yaml
# inhalt/notfall.yaml – je eigenem Mappentyp eine Angabe, höchstens 10
- typ: verfuegung                 # Schlüssel eines eigenen Mappentyps
  person: [fuer]                  # Verweisfelder auf die Person, um die es geht (Pflicht)
  felder: [art, erstellt_am, form, verbleib_original, kennt_ort]   # was die Seite zeigt, 1–12, in dieser Reihenfolge
  kontakte: [kennt_ort]           # Verweisfelder: deren Telefon und E-Mail stehen unter „Wen anrufen“
  ohne: [aufgehoben_am]           # ausgefüllt = gilt nicht mehr, fehlt auf der Seite
  nur: { feld: art, werte: [Organspendeausweis, Notfallausweis] }  # nur diese Auswahlwerte
  hinweis: "Muster beim [Bundesjustizministerium](https://www.bmj.de/…). Keine Rechtsberatung."
  beschriftungen: { en: { hinweis: "Templates from the …" } }
```

| Angabe | Bedeutung |
| --- | --- |
| `typ` | ein eigener Mappentyp, jeder höchstens einmal |
| `person` | 1–5 Verweisfelder des Typs; zeigt eines auf die Person, gehört die Mappe auf ihre Seite. Die Seite steht an jeder Mappe, auf deren Typ eines dieser Felder zeigen kann (meist die Person aus Basis) |
| `felder` | 1–12 Felder des Typs; Passwörter und Tabellen nie. Leere Felder lässt die Seite weg |
| `kontakte` | optional, 1–5 Verweisfelder; von den Mappen, auf die sie zeigen, stehen die Felder mit dem Format Telefon oder E-Mail unter „Wen anrufen“ |
| `ohne` | optional, 1–5 Felder; ist eines ausgefüllt, gilt die Mappe nicht mehr |
| `nur` | optional: ein Auswahlfeld und 1–20 seiner Optionen |
| `hinweis` | optional, höchstens 400 Zeichen; Links als Markdown, nur `https`. Steht am Bildschirm über der Gruppe, nicht auf dem Ausdruck; weitere Sprachen unter `beschriftungen.<sprache>.hinweis` |

Ablago prüft die Datei beim Installieren und Aktualisieren gegen die eigenen Mappentypen und lehnt Fehler mit Stelle und Grund ab (de/en), z. B. `inhalt/notfall.yaml: [0]: person: „art“ ist kein Verweisfeld.` Dieselbe Prüfung macht [`pakete-pruefen`](#pakete-mit-ablago-pruefen).

**Im Kern:** `liesPaket()` liest die Datei (`pruefeNotfall`), die Paketverwaltung speichert die Angaben am installierten Paket (`daten.notfall`, Typen als `paket:schluessel`); ein Update ohne die Datei nimmt sie weg. `GET /api/mappen/:id/notfall` sammelt über alle Pakete die Mappen, die über ein Personenfeld auf die Mappe zeigen und noch gelten – nur lesbare, von den anderen nur die Anzahl –, mit den Titeln der Verweise (nicht lesbare ohne Titel) und den Kontakten (`server/src/mappen/notfall.ts`). Drucken darf, wer die Person als PDF exportieren darf.

## Kennenlernen { #kennenlernen }

Beim Einstieg stellt Ablago ein paar Fragen und bereitet danach passend vor (dms #2518). Die Fragen bringt ein Paket als reine Daten mit, je Land und Nutzung eines (`kennenlernen_privat_de`), für alle übrigen Länder `kennenlernen_privat_welt` und `kennenlernen_beruflich_welt` ohne Regeln eines Landes (#2677): `inhalt/kennenlernen.yaml` – ab **Ablago 0.357.0** (`DMS_KENNENLERNEN_AB` in `shared/src/kennenlernen.ts`, dms #2519), ohne Code. Das Gespräch selbst führt Ablago. Ältere Ablago übergehen `inhalt.kennenlernen`; Pakete damit verlangen `dms: ">=0.357.0"`.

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

| Angabe | Bedeutung |
| --- | --- |
| `fuer` | `privat` (zu Hause) oder `beruflich` (Betriebe) |
| `vorstellung`, `dank` | Begrüßung (`titel`, `text`, `bitte`) und Abschluss (`titel`, `text`) |
| `seiten` | 1–12 Seiten in dieser Reihenfolge, jede mit `schluessel`, `titel`, `wozu` (warum Ablago fragt) und 1–12 `fragen` (Varianten je Antwort über `wenn` zählen einzeln) |
| `titel_mehrere`, `wozu_mehrere` | optional: gelten, sobald noch jemand im Haushalt genannt ist |
| `teil` | `alle` (Vorgabe) betrifft den ganzen Haushalt oder Betrieb, `ich` nur die Person, die antwortet |
| `je` | optional: `kind` oder `erwachsen` – eine Seite je Kind bzw. je weiterem Erwachsenen, Texte mit `{person}` |
| `mehr` | optional: „Es gibt noch ein weiteres …“ (`text`) wiederholt die Seite; ihr `titel` dann mit `{nr}` |
| `mappe` einer Seite | optional: Auf der Seite entsteht diese Mappe (wie bei `folgt`, dazu `reiter` = Name des Mappentyps und `leer` = Name, solange keiner dasteht); rechts neben den Fragen füllt sie sich |
| `themen` | optional: bis zu 20 [Themen zum Vertiefen](#kennenlernen-themen) |
| `andere` | optional, nur mit `teil: ich`: Die Seite lässt sich auch für andere Erwachsene im Haushalt beantworten; `titel` und `wozu` mit `{person}` |
| `weiter` | optional: Die Seite lässt sich an jemanden weitergeben, der mehr weiß (ab Ablago 0.358.0, dms #2523). `kurz` nennt das Thema („Fahrrad“), `ueber` ergänzt „Erzählst du mir etwas über …?“ („euer Fahrrad“); dazu `beschriftungen`. Bedingungen an Fragen und Folgen und die Platzhalter dürfen dann keine andere Seite nennen, denn die andere Person sieht nur diese. Nicht mit `je`, der Frage `haushalt`, in vertraulichen Themen oder bei `teil: ich` ohne `andere` |
| `rechte` | optional: `true` zeigt hinter `wozu` den Verweis **So legst du es fest** auf die Hilfe [Wer darf was sehen?](https://help.ablago.app/admin/aktuell/fuenf-schritte/#wer-darf-was) (ab Ablago 0.358.0, dms #2592). Passt, wo der Text vom Sehen-Dürfen spricht |
| `art` einer Frage | `auswahl` (mit 1–40 `antworten`; `mehrere: true` für mehrere, `dicht: true` für lange Listen, `aus` statt `antworten` nimmt die Zeilen früherer Listen), `eingabe` (Text), `zahl`, `haushalt` (Menschen mit Vor- und Nachname, Erwachsener oder Kind; vorgeschlagen ist der eigene Nachname), `datum` (`genau: monat` oder `monatsanfang`: nur Monat und Jahr, gespeichert wird der letzte bzw. erste Tag; `monat` ist eine Frist, `monatsanfang` ein Beginn, danach richtet sich die Rückfrage bei ungewöhnlichen Angaben), `liste` (freie Zeilen; `plus` = Name des Knopfs), `personen` (Menschen aus dem Haushalt; `mehrere`, `wen: alle` auch mit Kindern) oder `zeilen` (je Antwort der Fragen in `aus`, wer sich kümmert, dazu Anbieter und Nummer; `nummer` = Name dieses Felds, `weitere` = Name des Knopfs für einen weiteren, etwa „Weiteren Zähler hinzufügen“, `extra` = weitere Wahl wie „Läuft über die Miete“). An `eingabe` und `datum` zeigt `nachsehen: true` den Knopf „Weiß ich gerade nicht“, für Angaben, für die man aufstehen müsste |
| `ich` einer `eingabe` | `vorname` oder `nachname`, je einmal: Hier bestätigt die Person ihren eigenen Namen (dms #2625). Vorbelegt ist der Name ihres Kontos; danach gelten `{name}`, `{vorname}` und `{nachname}` so, wie bestätigt. Nur bei den kurzen Fragen und auf einer Seite ohne `je`, `andere`, `mehr` und `weiter` |
| `neben`, `schmal` einer `eingabe` | `neben: true` stellt das Feld in eine Zeile mit dem davor, `schmal: true` macht es so breit wie eine Hausnummer |
| `kurz`, `still` einer Frage | Wort vor der Antwort auf dem Spickzettel; `still: true` lässt sie dort weg |
| `leer`, `voll` einer Frage | Zeile in der Mappe auf der Seite, solange nichts dasteht und danach mit `{wert}` |
| `text`, `beispiel`, `hinweis` einer Frage | Zwischenfrage bzw. Name des Felds, Beispiel im leeren Feld, Hilfe darunter; bei der ersten Frage einer Seite darf `text` fehlen |
| `bild` einer Antwort | Gegenstand, den die Figur auf den Tisch legt: `auto`, `becher`, `blume`, `hammer`, `haus`, `helme`, `karten`, `karton`, `koffer`, `lupe`, `rad`, `rechner`, `schild`, `schluessel`, `stapel`, `tasse`, `uhr` |
| `sagt`, `allein` einer Antwort | kurze Erwiderung der Figur; `allein: true` schließt alle anderen Antworten aus („Nichts davon“) |
| `wenn` | an Thema, Seite, Frage, Antwort oder Folge: eine Bedingung oder bis zu 5, die zusammen gelten – siehe unten |
| `folgt` | an Antwort oder Frage: 1–20 Folgen – siehe unten |
| `beschriftungen` | überall, wo Texte stehen: dieselben Texte je weiterer Sprache (`en: { titel: … }`) |

**Bedingungen** nennen eine **frühere** Frage und genau eine Prüfung: `eine_von` oder `keine_von` (Antworten einer Auswahl), `ab` (Zahl mindestens so groß; bei `haushalt` die Anzahl der Menschen, mit `art: kind` oder `art: erwachsen` nur diese; bei `liste` und `personen` die Einträge), `gefuellt: true` oder bei `personen` `andere: true` bzw. `false` (kümmert sich jemand anderes als die Person, für die die Seite gilt?). An einer Folge darf es auch eine spätere Frage sein, denn Folgen rechnet Ablago am Schluss. Ist eine Frage nicht mehr dran, weil jemand eine frühere Antwort ändert, zählt ihre alte Antwort nicht.

**Folgen** sind je Eintrag genau eines davon:

| Folge | Bedeutung |
| --- | --- |
| `paket: vertraege` | Dieses Paket passt |
| `mappe: { typ: "haus:immobilie", name: Unser Haus, werte: { … } }` | Mappe mit Werten vorbereiten; `name` steht im Vorschlag, die Werte nennen am besten alle Pflichtfelder, sonst landet sie unter „Fehlt noch“; das Paket des Mappentyps gilt damit auch als passend |
| `fehlt: Mietvertrag` | Papier, das noch fehlt; `zu: wohnung` dazu nennt die `kennung` der Mappe, zu der es gehört |
| `naechstes: …` | nächster Schritt; `wohin: postfaecher` dazu zeigt **Öffnen** neben dem Punkt und führt zur Seite *Postfächer* der Werkbank (nur für Leute, die sie sehen dürfen) |
| `notiz: …` | Ablago merkt sich den Satz |

Pakete und Mappentypen dürfen noch nicht installiert sein, denn gefragt wird vorher. In den Texten und Werten einer Folge stehen `{wert}` (die Antwort selbst, bei `haushalt` der Vorname), `{person}` (für wen die Seite gilt) und der Schlüssel jeder Frage, z. B. `{vermieter}`. Ist ein Platzhalter leer, lässt Ablago den Satz bzw. den Wert weg. In Titeln und Texten der Seiten geht `{name}`, der Vorname der Person. Dazu kommen `{vorname}`, `{nachname}` und `{jahr}` (das laufende), in den Folgen von `zeilen` außerdem `{zeile}`, `{wer}`, `{anbieter}` und `{nummer}`. Diese Namen sind keine Schlüssel für Fragen.

**Menschen** sind Mappen `basis:person`. Eine Folge mit `kennung: person` ergänzt die Person, für die die Seite gilt (bei `haushalt` jede genannte), und legt keine zweite an:

```yaml
folgt:
  - mappe:
      typ: "basis:person"
      kennung: person
      gleich: [vorname, nachname]
      name: "{vorname} {nachname}"
      werte: { vorname: "{vorname}", nachname: "{nachname}", strasse: "{strasse}" }
```

**Werte einer Mappe** sind Text, Zahl, Ja/Nein oder ein Verweis:

| Wert | Bedeutung |
| --- | --- |
| `{ person: person }` | der Mensch, für den die Seite gilt; statt `person` auch der Schlüssel einer Frage `personen` oder in `zeilen` `wer` |
| `{ personen: auto_wer }` | alle Gewählten, für Felder mit mehreren Verweisen |
| `{ konto: auto_wer }` | der Benutzer dieses Menschen, für Felder mit `ziel: "dms:benutzer"` wie „Verantwortlich“ (ab 0.359.0): das eigene Konto, das beim Weitergeben zugeordnete oder das eine mit demselben Namen. Ohne eindeutigen Benutzer bleibt das Feld leer |
| `{ mappe: { … } }` | eine weitere Mappe, die dabei entsteht, z. B. der Anbieter (nur eine Ebene tief) |
| `{ vorgabe: "paket:schluessel" }` | eine Vorgabe |

`kennung` an einer Mappe verbindet Angaben aus mehreren Folgen: erst „Auto“, im Thema dann Name und Kennzeichen. `gleich` nennt die Felder, an denen Ablago erkennt, ob es die Mappe schon gibt; sonst zählen alle Werte. Gibt es sie, ergänzt Ablago nur leere Felder.

**Was fehlt, je Mappe** (dms #2657): Bringt das Paket eine [Automatisierungsvorlage](#automatisierungsvorlagen) mit dem Schlüssel `vervollstaendigen` mit, wendet Ablago sie nach dem Einrichten einmal je Mappe an, mit allem, was dort fehlt, als `{eingabe}`:

```yaml
# inhalt/ablaufvorlagen.yaml
- schluessel: vervollstaendigen
  name: Bitte vervollständigen
  wann: { art: sofort }
  fragen: [empfaenger, text]
  karten:
    - { art: aufgabe, als: benachrichtigung, empfaenger: [{ art: frage }], text: "Bitte vervollständigen: {eingabe}" }
```

- **Mappe:** die aus `zu`, sonst die in derselben Liste `folgt`, sonst die der Seite, sonst die der Person, für die die Seite gilt. Gibt es keine davon, bleibt der Punkt auf der Startseite.
- **Empfänger:** wer an der Mappe als `konto` steht, sonst wer in der Zeile gewählt ist, sonst wer geantwortet hat. Ohne Benutzer bekommt es, wer geantwortet hat, und der Text beginnt mit „für …“.
- **Noch einmal eingerichtet:** Ein offener Hinweis bekommt den neuen Text, ein abgehakter kommt nur für Neues wieder.
- Fehlt die Vorlage, ist sie abgeschaltet oder passt sie nicht zur Mappe, steht alles wie bisher auf der Startseite.

**Firmen und Personen vorschlagen** (dms #2658): Landet eine Antwort unverändert im Feld `name` einer `basis:organisation` oder im Feld `nachname` einer `basis:person`, schlägt das Feld vor, wen die Person in der Ablage sehen darf und wen sie im Gespräch schon genannt hat. Das gilt für `eingabe`, `liste` und den Anbieter bei `zeilen`; das Paket muss dafür nichts angeben. Steht in den Werten der Organisation eine feste `art`, z. B. `art: Bank`, kommen Organisationen dieser Art zuerst.

### Themen zum Vertiefen { #kennenlernen-themen }

Nach den kurzen Fragen kann die Person Themen in beliebiger Reihenfolge wählen (dms #2522), auch Tage später. Die Seiten eines Themas haben dieselbe Form wie oben.

```yaml
themen:
  - schluessel: t_fahrzeuge
    titel: Fahrzeuge
    kurz: Kennzeichen, HU und wer fährt      # Stichworte, solange nichts notiert ist
    minuten: 2                               # ungefähre Dauer, sonst geschätzt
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

Dazu gibt es `teil` (`alle` oder `ich`), `kennt` (Schlüssel einer kurzen Frage, deren Antwort hier schon als notiert steht) und `vertraulich: true`: Dann steht auf Spickzettel und Übersicht nur, dass etwas notiert ist.

Ablago prüft die Datei beim Installieren und Aktualisieren und lehnt Fehler mit Stelle und Grund ab (de/en), z. B. `inhalt/kennenlernen.yaml: seiten[1].fragen[1]: wenn: „wohnort“ ist keine frühere Frage.` Dieselbe Prüfung macht [`pakete-pruefen`](#pakete-mit-ablago-pruefen).

**Im Kern:** `pruefeKennenlernen` (`shared/src/kennenlernen-pruefen.ts`) prüft, die Paketverwaltung speichert die Fragen am installierten Paket (`daten.kennenlernen`); ein Update ohne die Datei nimmt sie weg. `Durchgang` (`kennenlernen-ablauf.ts`) rechnet, welche Seiten dran sind, `folgenAus` (`kennenlernen-folgen.ts`), was aus den Antworten folgt – ohne etwas anzulegen, für Server und Oberfläche gleich.

## Prüfen

```sh
pip install pyyaml jsonschema
python3 werkzeuge/pruefen.py pakete/mein_paket      # Schema, Pflichtdateien, Verweise, Lizenz, Changelog
python3 werkzeuge/katalog.py --probe /tmp/katalog    # lässt sich der Katalog bauen?
```

Dieselben Prüfungen laufen im Pull Request. Ein veröffentlichtes Paket ändert sich nie: Jede Änderung braucht eine höhere Version und einen Eintrag im `CHANGELOG.md`.

## Pakete mit Ablago prüfen { #pakete-mit-ablago-pruefen }

`pruefen.py` prüft das Format; ob Ablago ein Paket wirklich installiert, zeigt erst der Installer. Den gibt es als Befehl `pakete-pruefen` im Image jeder Ablago-Version: Er liest die Paketordner (wie `liesPaket` beim Hochladen), packt sie wie die Registry und installiert sie mit dem echten Installer dieser Version in eine leere Ablage im Arbeitsspeicher – ohne Datenbank-Server, ohne Netz, ohne Konto.

```sh
docker run --rm -v "$PWD/pakete:/pakete:ro" ghcr.io/motom001/dms:<version> pakete-pruefen /pakete/basis /pakete/vertraege
docker run --rm -v "$PWD/pakete:/pakete:ro" ghcr.io/motom001/dms:<version> pakete-pruefen /pakete    # alle Pakete
```

- **Reihenfolge:** Die Ordner dürfen in beliebiger Reihenfolge stehen; Ablago installiert erst die Abhängigkeiten. Ein Ordner ohne `manifest.yaml`, aber mit Paketordnern darin (z. B. `pakete/`), steht für alle – im Container löst keine Shell ein `*` auf.
- **Update alt → neu:** Steht dieselbe Id in mehreren Versionen da, installiert Ablago die älteste und aktualisiert danach Version für Version; ein Paket mit `ersetzt` gilt als Update der ersetzten Id (Umzug). Dieselbe Version zweimal mit gleichem Inhalt zählt einmal, mit anderem Inhalt ist sie ein Fehler (Version erhöhen).
- **Ausgabe:** je Paket `OK` oder `FEHLER` mit den Gründen – dieselben Texte, die die Vorschau in Ablago zeigt –, darunter die Hinweise der Vorschau (sie machen nichts rot). Exit-Code 0, wenn alles in Ordnung ist, 1 bei mindestens einem Fehler, 2 bei einem falschen Aufruf.
- **Optionen:** `--ablago <version>` prüft die Angabe `dms` im Manifest gegen eine andere Version, `--ohne-beispiele` lässt die Beispiele weg (sonst installiert Ablago sie mit, wie das Häkchen in der Oberfläche), `--json` bzw. `--ergebnis <datei>` liefern das Ergebnis als JSON, `--sprache en` gibt alles auf Englisch aus.

Was der Befehl **nicht** prüft: die Herkunft (die Pakete stehen in einem Katalog im Arbeitsspeicher, der als offizieller gilt – Signatur und Bestätigungen entfallen), den Code (`code/modul.wasm` wird gespeichert, aber nicht ausgeführt; ohne gebautes Modul gibt es nur einen Hinweis) und Regeln, die nur PostgreSQL kennt. Die Ablage im Arbeitsspeicher ist dieselbe wie in den Server-Tests von Ablago; dort laufen die Installationen dieses Befehls zum Vergleich auch gegen PostgreSQL.

**In der CI von dms-registry** – Pakete einer festen Ablago-Version, im Pull Request auch das Update vom Stand auf `main` (unveränderte Pakete zählen einmal):

```yaml
      - name: Pakete mit Ablago prüfen
        run: |
          git worktree add -q "$RUNNER_TEMP/main" origin/main
          docker run --rm -v "$RUNNER_TEMP/main/pakete:/alt:ro" -v "$PWD/pakete:/neu:ro" \
            ghcr.io/motom001/dms:<version> pakete-pruefen /alt /neu
```

Ohne Docker, im Repo von Ablago: `npm ci && npm run build`, dann `node server/dist/pakete-pruefen.js <ordner…>` (oder während der Entwicklung `node --import tsx server/src/pakete-pruefen.ts <ordner…>`). Ablago selbst prüft so in jedem Pull Request alle Pakete aus `dms-registry` `main` gegen den eigenen Stand (Job `katalog-pakete`, nur Warnungen) – damit eine strengere Prüfung im Kern Katalog-Pakete nicht unbemerkt bricht.

## Pull Request und Katalog

1. Pull Request mit `Closes #…`; jeder Commit trägt ein `Signed-off-by:` (`git commit -s`).
2. Nach dem Merge baut die CI je Paketversion ein Archiv `<id>-<version>.zip` und den Katalog `katalog.json` mit SHA-256, signiert den Katalog (`katalog.sig`, siehe unten) und legt alles auf den Branch `gh-pages`. Ablago findet das Paket beim nächsten **Katalog abrufen**.

## Signierter Katalog { #signierter-katalog }

Ab Ablago 0.141.0 prüft Ablago, **woher** ein Katalog stammt (#594, Registry: motom001/dms-registry#74). Die Prüfsumme je Archiv belegt nur, dass ein Paket unterwegs nicht kaputtging; die Signatur über `katalog.json` belegt, dass der ganze Katalog – und damit jede Prüfsumme darin – vom Ablago-Projekt kommt.

- **Verfahren:** Ed25519 über die **exakten Bytes** von `katalog.json`. Ablago prüft mit `crypto.verify` aus Node, ohne weitere Abhängigkeit (`server/src/pakete/katalogsignatur.ts`).
- **`katalog.sig`** liegt neben `katalog.json`, getrennt, damit ältere Ablago-Versionen den Katalog unverändert lesen:

    ```json
    { "format": 1, "verfahren": "ed25519", "schluessel": "6d868387314e64df", "signatur": "<64 Bytes, Base64>", "erstellt": "2026-11-02T10:00:00Z" }
    ```

- **Kennung und Fingerabdruck** eines Schlüssels: SHA-256 über die 32 Bytes des öffentlichen Schlüssels, hexadezimal. Die Kennung sind die ersten 16 Zeichen, der Fingerabdruck alle 64 in Vierergruppen. `werkzeuge/signieren.py fingerabdruck <datei.pub>` in der Registry rechnet genauso.
- **Zwei Projektschlüssel:** Signierschlüssel (Secret in der CI der Registry) und Reserveschlüssel (offline beim Maintainer). Beide öffentlichen Schlüssel stehen fest in Ablago; gültig ist eine Signatur mit einem der beiden.
- **`erstellt`:** Ablago merkt sich je Katalog den neuesten gültig signierten Stand (Einstellung `paket_katalog_staende`, Teil der Sicherung) und lehnt online einen älteren ab – so lässt sich kein alter Katalog mit einer inzwischen behobenen Paketversion unterschieben. Eine Sammeldatei (ohne Internet) zeigt nur „Stand vom …“ und warnt ab 90 Tagen.
- **Nur gültig signiert offiziell (#1351):** Fehlt die Signatur des offiziellen Katalogs (404/410), lässt sie sich nicht abrufen (`nichtgeprueft`) oder ist sie ungültig, zählt er wie eine fremde Quelle: Die Herkunft muss bestätigt werden, das Protokoll vermerkt es, und Pakete daraus bekommen nie den Herausgeber `app.ablago`. Ältere Stände als der zuletzt gültig signierte lehnt Ablago auch dann ab; gemerkt wird nur ein gültig signierter Stand. `pakete-pruefen` signiert seinen Katalog im Arbeitsspeicher mit einem Schlüssel nur für den Lauf.
- **Weiterleitungen:** Beim Holen von Katalog, Signatur, Schlüssel und Archiven folgt Ablago Weiterleitungen nur auf `https://`-Adressen (höchstens fünf).

### Projektschlüssel austauschen { #projektschluessel-austauschen }

Die öffentlichen Schlüssel stehen an **einer** Stelle: `server/src/pakete/projektschluessel.ts`. Dort stehen die echten Schlüssel des Maintainers (`signier.pub` und `reserve.pub` aus motom001/dms-registry#74, `test: false`); ihre Fingerabdrücke stehen in `SECURITY.md`. Ablago 0.141.0 bis 0.144.1 hatten an dieser Stelle noch Testschlüssel.

| Schlüssel | Kennung | Fingerabdruck |
| --- | --- | --- |
| Signierschlüssel | `6d868387314e64df` | `6d86 8387 314e 64df 715c a3bd 9856 58d5 f888 c0ea 7cab ac91 a43f 9b99 6052 e728` |
| Reserveschlüssel | `4543c81b5ccf522d` | `4543 c81b 5ccf 522d f5a3 5e76 6660 8774 5f6c ae42 4722 3b6d 91c9 63cc 34b0 3954` |

Der Fingerabdruck ist SHA-256 über die **32 Bytes** des Schlüssels, nicht über die ganze DER-Datei (die 44 Bytes, die `openssl pkey -pubin -outform der` ausgibt). Wer `sha256sum` über die DER-Datei rechnet, bekommt einen anderen Wert.

**Tests** signieren nie mit den eingebauten Schlüsseln. Sie geben eigene Testschlüssel mit: `TEST_PROJEKT` aus `server/test/katalogschluessel.ts` als Option `projektSchluessel` an die `Paketverwaltung` bzw. an `projektSchluessel(TEST_PROJEKT)`. Diese Option setzt nur Code; im Betrieb gibt es dafür **keine** Umgebungsvariable und keine Einstellung – sonst ließe sich ein fremder Schlüssel als „Ablago-Projekt“ einschmuggeln. Mit Testschlüsseln zeigt die Vorschau „prüft noch mit Testschlüsseln“ (`test: true`). Der Test „Projektschlüssel“ prüft, dass die eingebauten Schlüssel keine Testschlüssel sind, dass ihre Fingerabdrücke genau so in `SECURITY.md` und `SECURITY.en.md` stehen und dass ein mit Testschlüsseln signierter Katalog im Betrieb als ungültig gilt.

So werden die Schlüssel ausgetauscht (neues Paar, z. B. nach Verlust des Signierschlüssels):

1. Der Maintainer erzeugt das Schlüsselpaar auf seinem eigenen Rechner (Anleitung in der README der Registry, Abschnitt „Katalog signieren“) und veröffentlicht den öffentlichen Schlüssel.
2. In `server/src/pakete/projektschluessel.ts` den PEM-Text ersetzen (`test` bleibt `false`).
3. Fingerabdrücke ausrechnen (`python3 werkzeuge/signieren.py fingerabdruck signier.pub` in der Registry) und in `SECURITY.md`, `SECURITY.en.md`, im Test „Projektschlüssel“ und in der Tabelle oben eintragen; in der Registry den öffentlichen Schlüssel unter `schluessel/` ablegen und die Fingerabdrücke in `README.md` und `README.en.md` eintragen.

Fällt der Signierschlüssel aus (verloren oder bekannt geworden), signiert die Registry mit dem Reserveschlüssel weiter; Ablago nimmt das ohne Update an. Danach kommt ein neues Paar (neuer Reserveschlüssel) mit einem Release von Ablago.

## Eigener Katalog mit eigenem Schlüssel { #eigener-katalog-mit-eigenem-schluessel }

Wer selbst einen Katalog betreibt (siehe unten, „Eigenes Paket testen“), kann ihn ebenfalls signieren. Ablago behandelt den Schlüssel wie SSH beim ersten Kontakt:

1. **Schlüsselpaar erzeugen** – auf deinem Rechner, nicht auf dem Webserver:

    ```sh
    openssl genpkey -algorithm ed25519 -out katalog.pem
    openssl pkey -in katalog.pem -pubout -out katalog.schluessel
    ```

2. **Signieren** nach jedem Bau des Katalogs, mit dem Werkzeug der Registry:

    ```sh
    python3 werkzeuge/katalog.py <ordner>
    python3 werkzeuge/signieren.py signieren <ordner> --schluessel katalog.pem --oeffentlich katalog.schluessel
    ```

    Es schreibt `<ordner>/katalog.sig` und prüft sie gleich mit dem öffentlichen Schlüssel.
3. **Veröffentlichen:** `katalog.json`, `katalog.sig` und `katalog.schluessel` liegen im selben Ordner auf einem HTTPS-Server. `katalog.pem` bleibt bei dir.
4. **Fingerabdruck nennen:** `python3 werkzeuge/signieren.py fingerabdruck katalog.schluessel` – schreib ihn auf deine Webseite. Wer deinen Katalog in Ablago hinzufügt, sieht den Fingerabdruck und soll ihn damit vergleichen. Ablago übernimmt den Schlüssel erst nach dieser Bestätigung.

Danach verlangt Ablago für diesen Katalog eine **gültige Signatur**: Fehlt sie oder passt sie nicht, nimmt es den Katalog nicht (und vermerkt das im Protokoll). Dafür muss beim Installieren niemand mehr die Herkunft bestätigen. Auch hier gilt: Ein älterer `erstellt` als zuletzt gesehen wird abgelehnt.

**Schlüssel wechseln:**

- **Geordnet:** Signiere den neuen öffentlichen Schlüssel mit dem bisherigen und leg die Signatur als `katalog.schluessel.sig` daneben (Format wie `katalog.sig`):

    ```sh
    openssl genpkey -algorithm ed25519 -out neu.pem
    openssl pkey -in neu.pem -pubout -out neu.schluessel
    python3 werkzeuge/signieren.py signieren-datei neu.schluessel --schluessel katalog.pem --ziel katalog.schluessel.sig
    mv neu.schluessel katalog.schluessel   # danach den Katalog mit neu.pem signieren
    ```

    Ablago übernimmt den neuen Schlüssel ohne Rückfrage, zeigt einen Hinweis und vermerkt den Wechsel im Protokoll. Lass `katalog.schluessel.sig` eine Weile liegen (etwa ein halbes Jahr): Ein Ablago, das den Katalog erst später wieder abruft, braucht den Nachweis auch noch.
- **Ohne den alten Schlüssel** (verloren): Ablago **sperrt** den Katalog mit deutlicher Warnung, bis ein Admin den neuen Fingerabdruck bestätigt. Sag deinen Nutzern Bescheid und nenne den neuen Fingerabdruck auf deiner Webseite.

Ein Katalog **ohne** `katalog.schluessel` bleibt wie bisher: Er geht, aber jede Installation daraus verlangt die Bestätigung der Herkunft.

## Eigenes Paket testen

Bevor dein Paket in den Katalog kommt, probierst du es im eigenen Ablago aus – am besten in einem Test-DMS (z. B. mit [Demo-Daten](https://help.ablago.app/admin/aktuell/demodaten/)):

1. **Werkbank → Pakete → ▸ Expertenmodus** aufklappen.
2. Den Paketordner als ZIP packen, z. B. `cd pakete/mein_paket && zip -r ../../mein_paket.zip .`, und unter **Paket hochladen** wählen. Ein Ordner vor `manifest.yaml` (z. B. `mein_paket/manifest.yaml`) stört nicht. Ablago prüft das Paket wie ein Katalogpaket und zeigt die Vorschau; Fehler im Format stehen dort gesammelt.
    - **Grenzen:** höchstens **128 MB** als ZIP (dieselbe Grenze im Katalog, beim Hochladen, in der Sammeldatei und beim Paket erstellen; `pruefen.py` und `katalog.py` der Registry lehnen größere Pakete ab), entpackt höchstens 20 MB ohne `code/` (für `code/` gelten ebenfalls 128 MB) und 500 Dateien. Ein hochgeladenes Paket bleibt 30 Minuten zum Installieren bereit; danach erneut hochladen.
3. Installieren (Herkunft bestätigen), ansehen, ändern. Für ein Update die **Version erhöhen** und erneut hochladen – Ablago aktualisiert wie bei einem Update aus dem Katalog (nur ergänzen). Zum Neuanfang das Paket entfernen (geht, solange es keine Mappen seiner Mappentypen gibt).

Ob Ablago dein Paket installiert – auch als Update und zusammen mit seinen Abhängigkeiten –, prüfst du schneller ohne eigenes Ablago mit [`pakete-pruefen`](#pakete-mit-ablago-pruefen).

Mehrere Pakete testest du auch als eigenen Katalog: `python3 werkzeuge/katalog.py <ordner>` baut `katalog.json` und die Archive; leg den Ordner auf einen HTTPS-Server und trage die Adresse von `katalog.json` im Expertenmodus unter **Weitere Quellen** ein.

## Ausblick

- **Rundgänge und Tipps aus Paketen** (#831, #832): `inhalt.rundgaenge` und `inhalt.tipps` liest Ablago – siehe [Rundgänge](entdecken.md#paket-rundgaenge) und [Tipps aus Paketen](entdecken.md#paket-tipps); die Prüfung in der Registry kommt mit [dms-registry #132](https://github.com/motom001/dms-registry/issues/132).
- **Pakete mit Code** gibt es seit 0.88.0: WebAssembly-Module, die auf Ereignisse reagieren und mit bestätigten Rechten über die API arbeiten – siehe [Pakete mit Code](pakete-code.md), mit der Übersicht der [Schnittstellen des Kerns](pakete-code.md#schnittstellen) (Vektoren, Antworten, Erkennung, Texterkennung, [Dateien umwandeln](pakete-code.md#dateien-umwandeln), [Volltext liefern](pakete-code.md#volltext-liefern)).
