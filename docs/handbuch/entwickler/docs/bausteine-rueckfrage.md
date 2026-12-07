# Rückfrage

`Rueckfragen` (#355, aus Bausteinen seit #1210) ist das Fenster, das vor einem Schritt nachfragt oder einen Hinweis zeigt – statt `confirm()` und `alert()` des Browsers. Titel als Frage, ein oder zwei Sätze zu den Folgen, auf dem Bestätigungsknopf das Verb. Gestellt wird sie von überall mit `rueckfrage()` und `hinweis()` aus `web/src/rueckfrage.tsx`, angezeigt im einen Baustein `Rueckfragen`, den `start.tsx` einmal einbindet. Ein [Gefahr-Knopf](bausteine-knopf.md#rueckfrage) stellt seine Rückfrage selbst.

## Wofür { #wofuer }

- **Vor Gefährlichem:** Löschen, Sperren, Abmelden, alles, bei dem Gespeichertes verloren geht oder jemand ausgesperrt wird. Den Weg dahin geht fast immer ein [Knopf](bausteine-knopf.md) der Art `gefahr` oder ein Gefahr-Punkt im [Menü](bausteine-menue.md) – beide stellen die Rückfrage selbst.
- **Vor einem Schritt mit Folgen ohne Gefahr:** „Neue Adresse erzeugen?“ – die bisherige Adresse nimmt danach keine Post mehr an. Bestätigungsknopf blau.
- **Beim Verlassen mit ungespeicherten Änderungen** und bei Esc im Formular fragt die [Speicherleiste](bausteine-speicherleiste.md) mit einer Rückfrage nach.
- **Als Hinweis** mit nur einem Knopf (`hinweis()`), wo etwas gelesen werden muss, bevor es weitergeht – etwa ein Fehler ohne andere Stelle (`abfangen`, siehe [Asynchrone Handler](bausteine-knopf.md#asynchron)).

**Nicht verwenden** für etwas, das sich rückgängig machen lässt (Zeile vor dem Speichern entfernen, Verweis aus einem Feld nehmen), und nicht für „Verwerfen“ per Knopf – der ist eindeutig beschriftet. Ein Ergebnis gehört an den Knopf ([Ergebnis am Knopf](bausteine-knopf.md#ergebnis)), nicht in ein Hinweisfenster.

**Passende Muster im Musterkatalog:** [B4 Rückfragen im eigenen Dialog](https://help.ablago.app/grundsaetze/musterkatalog/#b4), [B3 Meldungen sagen, warum und was zu tun ist](https://help.ablago.app/grundsaetze/musterkatalog/#b3), [C14 Knopfarten (Leitsatz 5: rot gefüllt nur im Moment der Entscheidung)](https://help.ablago.app/grundsaetze/musterkatalog/#c14), [D3 Sätze, die stimmen](https://help.ablago.app/grundsaetze/musterkatalog/#d3).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Der Bestätigungsknopf führt den Schritt aus, „Abbrechen“ schließt ohne etwas zu tun. Verlangt die Rückfrage ein Wort zum Eintippen, bleibt der Bestätigungsknopf gesperrt, bis es passt. |
| **Tastatur** | Das Fenster hält den Fokus (modal). **Bei Gefahr startet der Fokus auf „Abbrechen“**, damit Enter nichts zerstört; sonst auf dem Bestätigungsknopf; mit Wort zum Eintippen im Eingabefeld. Tab wechselt zwischen den Knöpfen, **Esc bricht ab**. |
| **Finger** | Die Knöpfe haben die Tippfläche eines [Knopfs](bausteine-knopf.md) (44 × 44 px). |

Mehrere Rückfragen kommen nacheinander, nie übereinander.

## Was es bedeutet { #bedeutung }

- **Rot gefüllt** ist der Bestätigungsknopf nur bei Gefahr – der Moment der Entscheidung (Leitsatz 5). Sonst gibt es auf keiner Seite rot Gefülltes; die Rauchtests prüfen das.
- **Blau** ist der Bestätigungsknopf einer Rückfrage ohne Gefahr.
- **„Abbrechen“** ist ein Knopf mit Rand (Art Neben) und tut nie etwas.
- **Der Titel ist eine Frage** („Notiz löschen?“), der Bestätigungsknopf nennt das **Verb** („Löschen“), nie „OK“ oder „Ja“. Der Text sagt in ein oder zwei Sätzen, was danach anders ist („Das lässt sich nicht rückgängig machen.“).
- **Ein Wort zum Eintippen** (`bestaetigeMit`) nur für sehr Gefährliches – es bremst bewusst.
- **Mit Grund** (`mitGrund`) fragt beim Löschen nach dem Grund fürs Löschprotokoll (#470): Auswahl und optional ein kurzer Text, ohne Personenbezug, weil das Protokoll bleibt, wenn die Daten weg sind.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| Gefahr | `gefahr: true` bzw. `Knopf art="gefahr"` | Bestätigungsknopf rot gefüllt, Fokus auf „Abbrechen“ |
| ohne Gefahr | `rueckfrage({ titel, ja })` | Bestätigungsknopf blau |
| Wort zum Eintippen | `bestaetigeMit` | Eingabefeld „Zum Bestätigen „…“ eintippen“, Bestätigungsknopf gesperrt, bis das Wort passt |
| mit Grund fürs Löschprotokoll | `mitGrund` am Gefahr-Knopf | Auswahl „Grund“ und freiwillige Anmerkung unter dem Text |
| nur ein Hinweis | `hinweis({ titel, text })` | nur ein Knopf („Verstanden“) |

![Bereich „Rückfrage“ der Musterseite: Gefahr, ohne Gefahr, Wort zum Eintippen, mit Grund fürs Löschprotokoll, nur ein Hinweis](bilder/muster-rueckfrage.png){ loading=lazy }

![Bereich „Rückfrage“ dunkel](bilder/muster-rueckfrage-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- Ein `<dialog>` mit `role="alertdialog"` und `aria-modal="true"`, geöffnet mit `showModal()` – die Seite dahinter ist für Tastatur und Screenreader gesperrt (Fokusfalle).
- `aria-labelledby` auf den Titel, `aria-describedby` auf den Text: Screenreader lesen beim Öffnen Frage und Folgen.
- Esc (`cancel`) bricht ab und gilt als „Abbrechen“.
- Der Fokus startet bei Gefahr auf dem sicheren Knopf, sonst auf dem Bestätigungsknopf, mit Wort zum Eintippen im Feld; das Feld steht in einem [Feld](bausteine-feld.md) mit Beschriftung.
- Der auslösende Gefahr-Knopf trägt `aria-haspopup="dialog"`.

## Code { #code }

```tsx
import { hinweis, rueckfrage } from '../rueckfrage';

// Rückfrage ohne Gefahr: true = bestätigt.
if (!(await rueckfrage({ titel: t('…neue-adresse-frage'), text: t('…alte-adresse-geht-nicht-mehr'), ja: t('…erzeugen') }))) return;

// Gefahr außerhalb eines Knopfs (selten – meist stellt der Knopf art="gefahr" die Rückfrage selbst):
if (!(await rueckfrage({ titel: t('…alles-loeschen-frage'), ja: t('…alles-loeschen'), gefahr: true, bestaetigeMit: 'LÖSCHEN' }))) return;

// Nur ein Hinweis mit einem Knopf (statt alert()):
await hinweis({ titel: t('…gespeichert'), text: t('…gilt-ab-sofort') });
```

| Angabe (`Rueckfrage`) | Bedeutung |
| --- | --- |
| `titel` | Was passiert? Als Frage: „Notiz löschen?“ |
| `text` | Folgen in einem Satz oder zwei; Text (Absätze mit Leerzeile) oder eigener Inhalt |
| `ja` | Bestätigungsknopf mit Verb: „Löschen“, „Abmelden“ … |
| `nein` | sicherer Knopf; Vorgabe „Abbrechen“ |
| `gefahr` | Bestätigungsknopf rot gefüllt, Fokus zuerst auf dem sicheren Knopf |
| `bestaetigeMit` | nur für sehr Gefährliches: dieses Wort muss eingetippt werden |

| Funktion | Wann |
| --- | --- |
| `rueckfrage(r)` | Rückfrage stellen; liefert `true`, wenn bestätigt |
| `hinweis({ titel, text?, ok? })` | Hinweis mit einem Knopf (Vorgabe „Verstanden“) |
| `mitGrund(r, vorschlag?)` | Rückfrage mit Grund fürs Löschprotokoll (`Loeschgrund.tsx`); liefert den Anlass oder `null`. Am Gefahr-Knopf über `rueckfrage.mitGrund` |
| `Rueckfragen` | der Baustein, der alle Rückfragen anzeigt – einmal in `start.tsx` |
| `RueckfrageVorschau` | dieselbe Rückfrage stehend ohne Fenster, nur für die Musterseite |

Die Funktionen gehen überall, auch außerhalb von Komponenten. `web/src/rueckfrage.tsx` hält nur die Warteschlange – so hängt der Baustein `Knopf` (Art Gefahr ruft die Rückfrage selbst auf) nicht über das Fenster an sich selbst.

### Richtig und falsch { #richtig-falsch }

| Richtig | Falsch |
| --- | --- |
| `<Knopf art="gefahr" symbol="geloescht" rueckfrage={{ titel: 'Notiz löschen?', ja: 'Löschen' }}>` | `if (confirm('Wirklich?')) …` |
| Titel „Notiz löschen?“, Knopf „Löschen“ | Titel „Achtung“, Knöpfe „OK“ und „Abbrechen“ |
| `await hinweis({ titel: 'Gespeichert', … })` | `alert('Gespeichert')` |
| Ergebnis am Knopf ([Ergebnis am Knopf](bausteine-knopf.md#ergebnis)) | ein Hinweisfenster nach jedem Speichern |
| „Entfernen“ einer Zeile vor dem Speichern ohne Rückfrage | Rückfrage für alles, was sich rückgängig machen lässt |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/rueckfrage/Rueckfrage.tsx` (Fenster `Rueckfragen`, `RueckfrageVorschau`), Grund fürs Löschprotokoll: `Loeschgrund.tsx`, Aussehen: `.rueckfrage` in `web/src/stile/bausteine.css` und `Rueckfrage.module.css`
- Warteschlange und Aufruf: `web/src/rueckfrage.tsx` (`rueckfrage`, `hinweis`)
- Musterseite: `web/src/bausteine/rueckfrage/muster.tsx` – Bereich **Rückfrage**: Gefahr, ohne Gefahr, Wort zum Eintippen, mit Grund, nur ein Hinweis; dazu die Rückfrage des Gefahr-Knopfs im Bereich **Knopf**
- Tests: `web/test/baustein-knopf.test.ts` (Gefahr öffnet die Rückfrage); Rauchtests in `web/rauchtest/bereiche/bausteine-und-knoepfe.mjs` (Gefahr mit Rückfrage, rot gefüllt nur in einer Rückfrage)
