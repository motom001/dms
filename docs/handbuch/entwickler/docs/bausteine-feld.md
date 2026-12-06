# Feld

`Feld` ist der Rahmen um jedes Eingabeelement (#967). Er setzt Beschriftung, Hinweis, Fehlermeldung und Hilfesymbol und verknüpft sie für Screenreader – damit jedes Feld gleich aussieht und gleich sagt, was falsch ist und wo es Hilfe gibt.

## Wofür { #wofuer }

Überall, wo jemand etwas eingibt oder auswählt: Text, Zahl, Datum, Auswahlliste, mehrzeiliger Text, Passwort, Haken. Die Eingabe selbst kann ein Baustein sein, der im Rahmen steht ([Datum](bausteine-datum.md), [Eingaben mit Einheit](bausteine-einheit.md), [Mehrfachauswahl](bausteine-mehrfachauswahl.md)).

### Wann verwenden, wann nicht { #wann }

**Verwenden** für jedes neue Eingabeelement in einem Formular – auch für ein einzelnes Feld in einem Dialog. Bestehende Formulare stellt um, wer sie ohnehin ändert (bisher: Paket-Einstellungen und die Einstellungen beim Installieren eines Pakets).

**Nicht verwenden**

- für Suchfelder in einer Werkzeugleiste ohne sichtbare Beschriftung (dort `aria-label` am Feld; für Listen gibt es die [Suche](bausteine-suche.md));
- für Eingaben in Tabellenzellen (Spaltenkopf ist die Beschriftung);
- für reine Anzeigen ohne Eingabe – dafür gibt es Eigenschaftslisten (`<dl class="eigenschaften">`);
- als Rahmen um mehrere unabhängige Felder – jedes Feld bekommt seinen eigenen Rahmen; zusammengehörige Eingaben unter einer Beschriftung sind eine `FeldGruppe`;
- für etwas, das an oder aus ist (eine Funktion, ein Dienst) – das ist ein [Schalter](bausteine-schalter.md); der Haken bleibt für Auswahl und Optionen ([Musterkatalog A7](https://help.ablago.app/grundsaetze/musterkatalog/#a7)).

**Passende Muster im Musterkatalog:** [A3 Positiv formulieren](https://help.ablago.app/grundsaetze/musterkatalog/#a3), [A4 Was jemand eingibt, bleibt so](https://help.ablago.app/grundsaetze/musterkatalog/#a4), [A5 Zahlen- und Auswahlfelder prüfen sofort](https://help.ablago.app/grundsaetze/musterkatalog/#a5), [A6 Pflicht nur, wenn wirklich nötig](https://help.ablago.app/grundsaetze/musterkatalog/#a6), [A7 Schalter oder Haken](https://help.ablago.app/grundsaetze/musterkatalog/#a7), [B6 Ruhige Fehlermeldungen](https://help.ablago.app/grundsaetze/musterkatalog/#b6), [C4 Formularzeilen](https://help.ablago.app/grundsaetze/musterkatalog/#c4), [C7 Hilfe „?“](https://help.ablago.app/grundsaetze/musterkatalog/#c7).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf die Beschriftung setzt den Fokus in die Eingabe; beim Haken schaltet die Beschriftung ihn mit. Das „?“ hinter der Beschriftung öffnet die passende Stelle im Handbuch in einem neuen Tab. |
| **Tastatur** | Tab führt von Eingabe zu Eingabe, in der sichtbaren Reihenfolge; das „?“ ist ein eigener Halt. Ein Haken schaltet mit der Leertaste. Was falsch ist, hört man beim Betreten der Eingabe (Fehler, dann Hinweis). |
| **Finger** | Eingaben und Auswahllisten sind mindestens 44 px hoch, die ganze Zeile eines Hakens ebenso; das „?“ hat eine unsichtbare Tippfläche von 44 × 44 px ([Am Handy](bausteine.md#handy)). Zahlenfelder holen mit `inputMode` die passende Bildschirmtastatur. |

## Was es bedeutet { #bedeutung }

### Aufbau { #aufbau }

Jedes Feld belegt dieselben Reihen (Grundregel „Formularzeilen“ im [Musterkatalog](https://help.ablago.app/grundsaetze/musterkatalog/#c4), #801):

1. **Beschriftung** – kurz, ohne Doppelpunkt; dahinter bei Bedarf **„(optional)“** und das **Hilfesymbol** „?“.
2. **Eingabe** – Textfeld, Auswahlliste, mehrzeiliges Feld …; ein Haken steht mit seiner Beschriftung in dieser Reihe.
3. **Fehler** – was falsch ist und wie es richtig wird, in der Fehlerfarbe mit Warnsymbol. Er steht direkt unter der Eingabe, wo der Blick ist: Ein langer Hinweis schiebt ihn so nicht weg – am Handy nicht unter die Tastatur –, und die sichtbare Reihenfolge ist dieselbe wie die vorgelesene.
4. **Hinweis** – ständige Erklärung, leise gesetzt. Bei einem Haken steht seine Beschreibung hier.

Für die Person heißt das: **Rot** ist ein Fehler, der sagt, wie es richtig wird. **Gestrichelt** heißt „lässt sich hier nicht ändern“ – nur lesen, berechnet, zusammengesetzt oder geschützt; darunter steht, warum. **Blass** heißt gesperrt. **„(optional)“** heißt freiwillig; alles andere ist Pflicht.

### Verhalten { #verhalten }

- **Pflicht ist der Normalfall** und wird nicht markiert; freiwillige Felder bekommen `optional`. Das gilt auch für die Paket-Einstellungen: Felder ohne `pflicht` im Manifest zeigen „(optional)“, ein Sternchen gibt es nicht.
- **Fehler erst zeigen, wenn sie stimmen:** nach dem Speichern oder sobald die Eingabe sicher falsch ist – nicht schon beim ersten Tastendruck in ein leeres Feld.
- **Die Meldung sagt, wie es richtig wird:** „Bitte genau fünf Ziffern eingeben.“ statt „Ungültig“.
- **Der Hinweis bleibt stehen,** auch wenn ein Fehler dazukommt; der Fehler steht darüber, direkt unter der Eingabe (Zustand „Fehler mit Hinweis“ auf der Musterseite).
- **Das Hilfesymbol öffnet die passende Stelle im Handbuch** der installierten Version in einem neuen Tab (Komponente `Hilfe`).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| leer, gefüllt | Wert der Eingabe | Rahmen in `--rand-eingabe` (mindestens 3:1, #1026) |
| Maus darüber | – | Rahmen in `--leise` (nicht bei gesperrt und nur lesen) |
| Tastaturfokus | – | Rahmen und Fokusring in `--akzent` |
| Fehler | `fehler` gesetzt | Rahmen und Meldung in `--schlecht`, Warnsymbol; Fokusring dann ebenfalls in `--schlecht` |
| Fehler mit Hinweis | `fehler` und `hinweis` gesetzt | Meldung direkt unter der Eingabe, der Hinweis darunter |
| gesperrt | `disabled` an der Eingabe | Fläche `--senke`, Schrift `--leise`, schwächerer Rahmen `--linie-stark`, kein Hover |
| nur lesen | `readOnly` an der Eingabe | Fläche `--senke`, gestrichelter Rahmen, Schrift gut lesbar und markierbar |
| berechnet, zusammengesetzt, geschützt | `NurLesenFeld` mit `herkunft` | wie „nur lesen“ (Fläche `--senke`, gestrichelter Rahmen in `--rand-eingabe`), darunter die Herkunft mit Symbol in `--leise` – ein Aussehen, nur der Satz unterscheidet sich („berechnet von Verträge“, „nicht mehr berechnet …“, „setzt sich zusammen aus …“) |
| optional | `optional` | „(optional)“ in `--leise` hinter der Beschriftung |

![Bereich „Feld“ der Musterseite: leer, gefüllt, mit Hinweis und Hilfe, optional, Fehler, Fehler mit Hinweis, gesperrt, nur lesen, Auswahlliste, mehrzeilig, Haken, Gruppe](bilder/muster-feld.png){ loading=lazy }

![Bereich „Feld“ dunkel](bilder/muster-feld-dunkel.png){ loading=lazy }

![Maus über dem Feld „Ort“, Tastaturfokus im Feld „Straße“ – hell](bilder/muster-feld-fokus.png){ loading=lazy }
![Dasselbe dunkel](bilder/muster-feld-fokus-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Der Rahmen setzt automatisch:

- `id` an der Eingabe und `htmlFor` an der Beschriftung – ein Klick auf die Beschriftung setzt den Fokus, Screenreader lesen den Namen;
- `aria-describedby` an der Eingabe: erst die Fehlermeldung, dann der Hinweis (eigene Werte der Eingabe bleiben davor erhalten);
- `aria-invalid="true"`, solange ein Fehler gesetzt ist;
- einen Fehlerbereich mit `aria-live="polite"`, der immer im Dokument steht (leer, ohne Höhe). Eine neue Meldung wird so angesagt, ohne die Person zu unterbrechen. Bewusst **kein** `role="alert"`: Nach dem Speichern mit mehreren Fehlern würde sonst jedes Feld einzeln dazwischenrufen;
- „(optional)“ als Teil des Namens („Telefon (optional)“);
- das Hilfesymbol **neben**, nicht in `<label>` – sonst hieße das Feld „Telefon Hilfe zu …“;
- bei `FeldGruppe` `role="group"` mit `aria-labelledby` auf die Beschriftung, Hinweis und Fehler über `aria-describedby` an der Gruppe.

Fehler stehen nie nur in Farbe: Die Meldung ist Text, davor ein Warnsymbol. Hover und Tastaturfokus sind hell und dunkel sichtbar. Die Musterseite prüft das in den Rauchtests mit axe-core.

## Code { #code }

```tsx
import { Feld, HakenFeld, FeldGruppe } from '../bausteine';

<Feld beschriftung={t('…plz')} hinweis={t('…plz.hinweis')} fehler={plzFehler} hilfe="einrichtung.konto">
  <input type="text" inputMode="numeric" value={plz} onChange={(e) => setPlz(e.target.value)} />
</Feld>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `beschriftung` | sichtbarer Name des Felds (Pflicht) |
| `hinweis` | Erklärung unter der Eingabe; eine Liste ergibt mehrere Zeilen |
| `fehler` | Fehlermeldung; leer (`null`, `undefined`, `''`) heißt: kein Fehler |
| `hilfe` | Stelle im Handbuch aus `shared/src/hilfe.ts` – das „?“ hinter der Beschriftung |
| `optional` | kennzeichnet ein freiwilliges Feld mit „(optional)“ |
| `id` | Id der Eingabe; ohne Angabe die des Elements, sonst eine erzeugte |
| `beschriftungVerbergen` | Beschriftung nur für Bildschirmleser – wo die Zeile schon sagt, worum es geht (z. B. Archivnummer an einem Dokument) |
| `kopfZusatz` | etwas klein rechts neben der Beschriftung, z. B. die Verweisart eines Verweisfelds |
| `anker` | Sprungziel für Rundgänge und Tipps (`data-anker`), auch an `HakenFeld` und `FeldGruppe` |

Die Eingabe kann auch eine Funktion sein: `<Feld …>{(v) => <input {...v} />}</Feld>` – `v` bringt `id` und `aria-describedby`, für Eingaben in eigenen Komponenten. Text, Zahl, Datum und Auswahlliste (ohne `multiple`) sind gleich hoch.

### Varianten { #varianten }

| Variante | Wann | Eingabe |
| --- | --- | --- |
| `Feld` | Text, Zahl, Datum, Auswahlliste, mehrzeilig, Passwort | genau ein Element |
| `HakenFeld` | ein einzelner Haken (Ja/Nein) | `<input type="checkbox">` – steht vor der Beschriftung |
| `FeldGruppe` | mehrere Eingaben unter einer Beschriftung: Haken einer Mehrfachauswahl, Optionsknöpfe, gesetztes Geheimnis mit Knöpfen | beliebig viele, jede mit eigener Beschriftung |
| `NurLesenFeld` | ein Wert, der sich hier nicht ändern lässt: berechnet von einem Paket (#1034), zusammengesetzt (#1050), geschützt | keine – der Wert als Inhalt, die Herkunft (`herkunft`, mit `symbol`) darunter |

Braucht die Eingabe die Verknüpfung nicht als Props (eine eigene Komponente, die sie an ein inneres Element weitergibt), übergibt man eine Funktion: `<Feld …>{(v) => <ZahlEingabe v={v} … />}</Feld>`. `v` enthält `id`, `aria-describedby` und `aria-invalid`.

### Richtig und falsch { #richtig-falsch }

| Richtig | Falsch |
| --- | --- |
| `<Feld beschriftung="Name"><input …/></Feld>` | `<label>Name</label><input …/>` ohne `htmlFor` und `id` |
| `<Feld beschriftung="Telefon" optional>` | „Telefon*“ an allen anderen Feldern |
| `hilfe="einrichtung.konto"` – das „?“ an der Beschriftung | ein „?“ unter dem Feld oder in der Meldung |
| `fehler="Bitte genau fünf Ziffern eingeben."` | `fehler="Ungültig"` oder nur ein roter Rahmen |
| `<HakenFeld beschriftung="Erinnerung per E-Mail" hinweis="Am Tag vor dem Termin.">` | Beschreibung des Hakens in die Beschriftung schreiben |
| `<FeldGruppe beschriftung="Wochentage">` mit je einem `<label className="haken">` | eine `<label htmlFor>` für mehrere Haken |
| neue Variante im Baustein, wenn etwas fehlt | Abstände oder Farben des Rahmens auf einer Seite überschreiben |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/feld/Feld.tsx`, Aussehen: `Feld.module.css`
- Musterseite: `web/src/bausteine/feld/muster.tsx`
- Test: `web/test/baustein-feld.test.ts` (zeichnet mit react-dom/server und prüft `id`, `htmlFor`, `aria-describedby`, `aria-invalid`)
- Erste Nutzer: `Eingabe` in `web/src/werkbank/PaketEinstellungen.tsx` (Werkbank → Pakete → Einstellungen und beim Installieren)
