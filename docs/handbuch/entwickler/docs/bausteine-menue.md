# Menü

`Menue` (#1211, #1212) ist ein Knopf, der eine Liste von Handlungen öffnet: **Mappe ▾** im Kopf einer Mappe und **⋯** an jeder Dokumentzeile. Alle Menüs sehen gleich aus und bedienen sich gleich.

## Wofür { #wofuer }

Für mehrere Handlungen zu einem Gegenstand, die nicht alle als Knopf dastehen sollen – an einer Zeile, an einer Liste, im Kopf einer Mappe. Eine einzelne Handlung ist ein [Knopf](bausteine-knopf.md); eine Auswahl aus Werten eine Auswahlliste im [Feld](bausteine-feld.md) oder eine [Mehrfachauswahl](bausteine-mehrfachauswahl.md). Ein Menü, das nur Neues anfängt („+ Neu“ in der Kopfzeile), ist ein Menü der Art `anlegen`.

**Passende Muster im Musterkatalog:** [C18 Lage von Menüs](https://help.ablago.app/grundsaetze/musterkatalog/#c18), [C14 Knopfarten](https://help.ablago.app/grundsaetze/musterkatalog/#c14), [B4 Rückfragen im eigenen Dialog](https://help.ablago.app/grundsaetze/musterkatalog/#b4), [D6 Am Handy](https://help.ablago.app/grundsaetze/musterkatalog/#d6).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf den Knopf öffnet die Liste, ein Klick auf einen Punkt führt ihn aus. Ein Klick daneben schließt. Ein Punkt mit Gefahr fragt erst nach ([Rückfrage](bausteine-rueckfrage.md)). |
| **Tastatur** | Nach WAI-ARIA (Menü-Knopf): Enter, Leertaste oder Pfeil runter öffnen und setzen den Fokus auf den ersten Punkt; Pfeiltasten, Pos1 und Ende wandern; Esc schließt und gibt den Fokus an den Knopf zurück. |
| **Finger** | Am Handy öffnet das Menü als Blatt von unten; jeder Punkt ist mindestens 48 px hoch. |

## Was es bedeutet { #bedeutung }

- **„▾“** hinter der Beschriftung oder **„⋯“** heißt: Hier gibt es mehrere Handlungen. Ein grüner Knopf mit „+“ ohne Pfeil fängt nur Neues an.
- **Gruppen** mit Überschrift halten Zusammengehöriges beisammen (an Dokumenten: Ansehen, Herunterladen, Bearbeiten, Ordnen). Punkte ohne Symbol behalten den Platz, damit die Texte untereinander stehen.
- **Gesperrte Punkte** stehen leise da, der Grund klein **unter** dem Punkt, nicht nur im Tooltip (Leitsatz 6).
- **Gefahr** steht abgesetzt am Ende und ist in Ruhe nicht rot; rot wird es erst unter der Maus oder dem Fokus, gefüllt rot erst in der Rückfrage.

### Lage { #lage }

**Lage (#1488):** Die offene Liste liegt fest im Fenster (`position: fixed`), unter dem Knopf, wenn sie dort Platz hat – der Platz des Assistenten unten rechts (`--platz-begleiter`) zählt nicht als Platz –, sonst darüber. Passt sie nirgends ganz, nimmt sie die Seite mit mehr Platz und rollt in sich. So verlängert ein Menü keine Spalte und erzeugt keine Rollleiste der Seite. Beim Rollen und bei neuer Fenstergröße rückt sie mit. Waagerecht (#1556) steht sie bündig mit der gewünschten Kante des Knopfs (rechts, mit `links` links), wenn sie dort ganz ins Fenster passt, sonst bündig mit der anderen Kante; passt beides nicht, mit 8 px Abstand zum Fensterrand. Das Muster steht in `web/src/bausteine/menue/lage.ts` (`aufklapplage`, `legeFest`) – für alles, was aufklappt, auch den Kalender des [Datums](bausteine-datum.md).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| zu | – | Knopf mit „▾“ oder „⋯“ ([Knopf](bausteine-knopf.md), Art Neben) |
| offen | Klick, Enter, Pfeil runter | Liste unter oder über dem Knopf, am Handy als Blatt von unten |
| Punkt unter Maus oder Fokus | – | Fläche `--senke`, beim Fokus innen ein Ring in `--akzent` |
| mit Gruppen | `gruppe` | Überschrift je Gruppe, Trennlinie dazwischen |
| gesperrter Punkt | `gesperrt` | leise, Grund klein darunter |
| Gefahr | `gefahr` | abgesetzt am Ende; unter Maus und Fokus Schrift, Symbol und Ring in `--schlecht` |
| Anlegen | `art="anlegen"` | grüner Knopf mit „+“, ohne Pfeil |

![Bereich „Menü“ der Musterseite: Gruppen, gesperrter Punkt, Gefahr](bilder/muster-menue.png){ loading=lazy }

![Bereich „Menü“ dunkel](bilder/muster-menue-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- Der Knopf hat `aria-haspopup="menu"`, `aria-expanded` und `aria-controls`; mit `nurSymbol` ist `beschriftung` sein Name („Weitere Handlungen für Rechnung.pdf“).
- Die Liste ist `role="menu"` mit Namen, jeder Punkt `role="menuitem"`, Gruppen `role="group"` mit Namen und Trennern (`role="separator"`).
- Gesperrte Punkte sind `aria-disabled` und werden beim Öffnen übersprungen; Gefahr-Punkte haben `aria-haspopup="dialog"` – sie öffnen eine Rückfrage.
- Symbole sind `aria-hidden`. **Fehler** aus `tu` (abgelehntes Promise) kommen als Hinweisfenster.

## Code { #code }

```tsx
import { Menue } from '../bausteine';

<Menue beschriftung={t('ablage.dokumente.mehr', { name: d.name })} nurSymbol punkte={[
  { key: 'tab', gruppe: t('…gruppe.ansehen'), symbol: 'extern', inhalt: t('…in-neuem-tab-oeffnen'), tu: oeffnen },
  { key: 'weg', symbol: 'geloescht', inhalt: t('…mappe-mit-verknuepften'), tu: loeschen,
    gefahr: { titel: t('…frage'), ja: t('…loeschen'), mitGrund: true } },
]} />
```

| Angabe | Wofür |
| --- | --- |
| `beschriftung` | Text des Knopfs („Mappe“); mit `nurSymbol` der Name für Bildschirmleser („Weitere Handlungen für Rechnung.pdf“) |
| `nurSymbol` | nur „⋯“ zeigen |
| `art` | `neben` (Vorgabe) oder `anlegen`: grüner Anlege-Knopf ohne Pfeil für ein Menü, das nur Neues anfängt – „+ Neu“ in der Kopfzeile (#1269); die Beschriftung beginnt mit „+“ |
| `punkte` | die Handlungen, siehe unten |
| `groesse` | `klein` (Vorgabe) oder `normal` |
| `links` | Liste linksbündig unter dem Knopf statt rechtsbündig |
| `titel`, `anker` | Tooltip des Knopfs; Sprungziel für Rundgänge und Tipps (`data-anker`) |

Ein Punkt (`MenuePunkt`) hat `key`, `inhalt` und `tu(anlass?)`, dazu wahlweise:

- `symbol` – Symbol aus `Symbol.tsx`; Punkte ohne Symbol behalten den Platz, damit die Texte untereinander stehen.
- `gruppe` – Überschrift der Gruppe; Punkte derselben Gruppe stehen beisammen (an Dokumenten: Ansehen, Herunterladen, Bearbeiten, Ordnen).
- `gesperrt` – Grund als Text; er steht klein **unter** dem Punkt, nicht nur im Tooltip (Leitsatz 6).
- `gefahr` – eine Rückfrage wie beim [Knopf](bausteine-knopf.md) (`titel`, `text`, `ja`, wahlweise `mitGrund`). Solche Punkte stehen abgesetzt am Ende, in Ruhe nicht rot; `tu` läuft erst nach „Ja“ und bekommt den gewählten Grund.
- `titel` – kurze Erklärung als Tooltip, zusätzlich zum Text.

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/menue/Menue.tsx`, Aussehen: `Menue.module.css`, Lage: `lage.ts`
- Musterseite: `web/src/bausteine/menue/muster.tsx` – Bereich **Menü**: mit Gruppen, gesperrtem Punkt und Gefahr
- Test: `web/test/baustein-menue-lage.test.ts`
