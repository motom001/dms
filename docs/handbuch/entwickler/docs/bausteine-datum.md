# Datum

`DatumEingabe` (#1496) ist das Datumsfeld von Ablago: Getippt wird wie gewohnt im Datumsfeld des Browsers, gewählt in einem eigenen Kalender, der vor jeder Woche die **Kalenderwoche** nach ISO 8601 zeigt – so lässt sich „Ende KW 50“ schnell eintragen. Es steht in einem [Feld](bausteine-feld.md) und nimmt dessen Verknüpfung an (`id`, `aria-describedby`, `aria-invalid` gehen an die Eingabe).

## Wofür { #wofuer }

Für jedes Datum, das jemand eingibt, auch nur Monat und Jahr (`nurMonat`). Ein Zeitraum („3 Monate“) ist eine [Eingabe mit Einheit](bausteine-einheit.md).

**Wo es steht:** überall, wo ein Datum eingegeben wird (#1532) – Datumsfelder der Mappe, Paket-Aktionen (z. B. „Als bezahlt markieren“), die Fenster „Aufgabe vergeben“ und „Erinnern“, in der Werkbank (u. a. Löschprotokoll, Auskunft, Feldeinstellungen und Standardwert im Mappentyp, Bedingungen einer Ansicht, Einstellungen eines Pakets) und im Profil (API-Schlüssel, Abwesenheit). Ein eigenes `<input type="date">` außerhalb des Bausteins gibt es nicht; ein Test (`baustein-datum.test.ts`) achtet darauf. Datum mit Uhrzeit (Wartungsmodus) bleibt ein Feld des Browsers.

**Passende Muster im Musterkatalog:** [A8 Datumsfeld mit Kalender und Kalenderwoche](https://help.ablago.app/grundsaetze/musterkatalog/#a8), [C18 Lage von Menüs](https://help.ablago.app/grundsaetze/musterkatalog/#c18), [C4 Formularzeilen](https://help.ablago.app/grundsaetze/musterkatalog/#c4).

## So bedient man es { #bedienung }

**Entscheidung (#1496): Der Kalender geht beim Klick ins Feld auf, die Tastatur bleibt direkt.**

| Mit | So geht es |
| --- | --- |
| **Maus** | **Ein Klick** in Tag, Monat oder Jahr öffnet den Kalender, **ohne den Fokus zu nehmen**: Wer danach tippt, tippt ins Feld, und der Kalender folgt dem getippten Datum. Ein Klick auf einen Tag wählt ihn; „Heute“ wählt den heutigen Tag. Ein Klick daneben schließt. |
| **Tastatur** | Es öffnet sich nichts von selbst; Tab wandert weiter und schließt einen offenen Kalender. **Alt + Pfeil runter** oder der **Kalenderknopf** rechts im Feld öffnen ihn mit dem Fokus auf dem Tag: Pfeiltasten wandern, Pos1/Ende springen an den Anfang bzw. das Ende der Woche, Bild auf/ab blättern einen Monat (mit Umschalt ein Jahr), Enter wählt, Esc schließt und gibt den Fokus ans Feld zurück. |
| **Finger** | Ein Tippen ins Feld öffnet wie bisher die Auswahl des Systems; den Kalender mit Kalenderwochen öffnet der Kalenderknopf (44 × 44 px). Schmal erscheint der Kalender als Blatt von unten. |

Das Kalendersymbol des Browsers ist in Chromium und Safari ausgeblendet; an seiner Stelle steht der eigene Knopf.

## Was es bedeutet { #bedeutung }

Im Kalender ist der **gewählte Tag** blau gefüllt, **heute** hervorgehoben, Tage **außerhalb der Grenzen** (`min`, `max`) durchgestrichen und nicht wählbar, Tage des Nachbarmonats leise. Vor jeder Woche steht die **Kalenderwoche**.

**Kalenderwoche:** `kalenderwoche(iso)` in `shared/src/kalender.ts` – Wochen beginnen am Montag, Woche 1 enthält den ersten Donnerstag des Jahres (der 29.12.2025 liegt in KW 1, der 01.01.2027 in KW 53). Die Spalte heißt „KW“ (englisch „Wk“), für Screenreader „Kalenderwoche 50“.

### Lage { #lage }

**Lage wie bei den Menüs** (#1532, #1556, `web/src/bausteine/menue/lage.ts`, siehe [Menü](bausteine-menue.md)): Der Kalender öffnet unter dem Feld, wenn dort Platz ist, sonst darüber – nie über dem Assistenten unten rechts. Waagerecht steht er linksbündig mit dem Feld, wenn er dort ganz ins Fenster passt, sonst rechtsbündig; passt beides nicht, mit 8 px Abstand zum Fensterrand. Er liegt fest im Fenster und verlängert keine Spalte. Am Handy bleibt das Blatt von unten.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| leer, gefüllt | `wert` | Datumsfeld wie ein Feld, rechts der Kalenderknopf |
| Kalender offen | Klick ins Feld, Kalenderknopf, Alt + Pfeil runter | Kalender mit Monat, Kalenderwochen und „Heute“ unter oder über dem Feld |
| gewählter Tag | `wert` | blau gefüllt (`--akzent`) |
| Tag unter der Maus | – | Fläche `--senke` |
| Tag mit Tastaturfokus | – | Ring 2 px in `--akzent` |
| Tag außerhalb der Grenzen | `min`, `max` | leise und durchgestrichen, nicht wählbar |
| nur Monat | `nurMonat` | Textfeld „MM/JJJJ“, gleicher Kalenderknopf |
| gesperrt | `disabled` | Feld und Kalenderknopf gesperrt |

![Bereich „Datum“ der Musterseite: leer, gefüllt, Kalender offen, gesperrt](bilder/muster-datum.png){ loading=lazy }

![Bereich „Datum“ dunkel](bilder/muster-datum-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- Die Eingabe bekommt `id`, `aria-describedby` und `aria-invalid` aus dem Feldrahmen; ohne sichtbare Beschriftung braucht sie `aria-label`.
- Der Kalenderknopf hat `aria-haspopup="dialog"` und `aria-expanded`; der Kalender ist ein `role="dialog"` mit Namen, die Tage stehen in einem `role="grid"` mit dem Monat als Namen.
- Jeder Tag hat das volle Datum als Namen, der gewählte `aria-selected`, heute `aria-current="date"`, gesperrte Tage `aria-disabled`.
- Der Monat beim Blättern wird angesagt (`aria-live="polite"`); die Kalenderwoche heißt für Screenreader „Kalenderwoche 50“.

## Code { #code }

```tsx
import { DatumEingabe, Feld } from '../bausteine';

<Feld beschriftung={t('…faellig')}>
  <DatumEingabe wert={datum} setze={setDatum} />
</Feld>

// Im Feldrahmen als Funktion, wenn die Verknüpfung weitergereicht wird:
<Feld beschriftung={feldLabel(f)}>{(v) => <DatumEingabe {...v} wert={roh} setze={setze} min={heute} />}</Feld>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `wert` | `JJJJ-MM-TT` oder leer – wie beim Datumsfeld des Browsers |
| `setze` | bekommt den neuen Wert (auch leer, wenn die Person das Feld leert) |
| `min`, `max` | Grenzen; Tage außerhalb sind im Kalender gesperrt (durchgestrichen) |
| `disabled` | gesperrt: Feld und Kalenderknopf |
| `aria-label` | Name, wenn keine sichtbare Beschriftung auf die Eingabe zeigt |
| `nurMonat` | nur Monat und Jahr (#1722, Datumsfeld mit `genauigkeit: monat`): ein Textfeld „MM/JJJJ“ statt des Datumsfelds des Browsers, gleicher Kalenderknopf; ein Tag im Kalender wählt seinen Monat. `setze` bekommt den Monatsletzten (`2028-04-30`) oder – solange sich der Text nicht lesen lässt – den Text, damit die Prüfung ihn meldet |
| `nurJahr` | nur das Jahr (#1715, `genauigkeit: jahr`): ein Textfeld „JJJJ“, gleicher Kalenderknopf; ein Tag im Kalender wählt sein Jahr. `setze` bekommt den 31.12. (`2031-12-31`) |
| `monatstag` | mit `nurMonat` oder `nurJahr` (#1715): `erster` – `setze` bekommt den Ersten (`2026-11-01`, `2031-01-01`) statt des Letzten |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/datum/Datum.tsx`, Aussehen: `Datum.module.css`; Kalenderwoche: `shared/src/kalender.ts`; Lage: `web/src/bausteine/menue/lage.ts`
- Musterseite: `web/src/bausteine/datum/muster.tsx`
- Test: `web/test/baustein-datum.test.ts`
