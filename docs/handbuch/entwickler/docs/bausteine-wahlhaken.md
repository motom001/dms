# Wahlhaken

`Wahlhaken` (#1211, #1212) ist der Haken, mit dem man Zeilen einer Liste auswählt – Mappen einer Ansicht, Dokumente einer Mappe, Einträge im Papierkorb. Er steht ohne sichtbare Beschriftung in der Zeile; die Zeile zeigt, worum es geht.

## Wofür { #wofuer }

Zum Auswählen von Zeilen, um danach etwas mit allen gewählten zu tun (verschieben, löschen, herunterladen). Für einen Haken mit sichtbarer Beschriftung – eine Option, eine Bestätigung – gibt es `HakenFeld` ([Feld](bausteine-feld.md)); für etwas, das an oder aus ist, den [Schalter](bausteine-schalter.md).

**Passende Muster im Musterkatalog:** [A2 Mehrfachauswahl](https://help.ablago.app/grundsaetze/musterkatalog/#a2), [A7 Schalter oder Haken](https://help.ablago.app/grundsaetze/musterkatalog/#a7), [D6 Am Handy](https://help.ablago.app/grundsaetze/musterkatalog/#d6).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick setzt oder nimmt den Haken. Mit gedrückter **Umschalttaste** wählt ein Klick alle Zeilen von der letzten Wahl bis hier. Ein Klick auf den Haken öffnet die Zeile nicht – auch wenn die ganze Zeile klickbar ist. Der Haken im Kopf der Liste wählt alle oder keine. |
| **Tastatur** | Tab erreicht den Haken, die Leertaste setzt oder nimmt ihn. |
| **Finger** | Tippfläche am Rechner mindestens 24 px, am Handy (`pointer: coarse`) 44 × 44 px um das Kästchen. |

## Was es bedeutet { #bedeutung }

**Haken** – diese Zeile ist gewählt. **Leer** – nicht gewählt. **Strich** im Kopf der Liste („teilweise“) – einige sind gewählt, nicht alle. **Blass** – diese Zeile lässt sich gerade nicht wählen (z. B. ein Dokument, das beim Speichern wegkommt).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| an | `an` | Haken gesetzt |
| aus | `an={false}` | leeres Kästchen |
| teilweise | `teilweise` | Strich statt Haken (`indeterminate`) |
| Maus darüber | – | zarter Ring (`--akzent-zart`) |
| Tastaturfokus | – | Ring 2 px in `--akzent` |
| gesperrt | `gesperrt` | blass, nicht wählbar |

![Bereich „Wahlhaken“ der Musterseite: an, aus, teilweise, gesperrt](bilder/muster-wahlhaken.png){ loading=lazy }

![Bereich „Wahlhaken“ dunkel](bilder/muster-wahlhaken-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Ein echtes `<input type="checkbox">`: Screenreader sagen „Kontrollkästchen, Mietvertrag auswählen, aktiviert“. Weil keine Beschriftung zu sehen ist, ist `beschriftung` Pflicht und nennt den Eintrag. „Teilweise“ wird als „gemischt“ angesagt (`indeterminate`). Gesperrt ist `disabled`.

## Code { #code }

```tsx
<Wahlhaken an={gewaehlt.has(x.id)} beschriftung={t('…auswaehlen', { name: x.name })}
  setze={(an, bereich) => waehle(x, an, bereich)} />
```

| Angabe | Wofür |
| --- | --- |
| `an` | gewählt oder nicht |
| `setze(an, bereich)` | neuer Zustand; `bereich` ist `true` bei gedrückter Umschalttaste (von der letzten Wahl bis hier) |
| `beschriftung` | Name für Bildschirmleser, der den Eintrag nennt („Mietvertrag auswählen“) |
| `teilweise` | „einige gewählt“ – für den Haken im Kopf einer Liste (`indeterminate`) |
| `gesperrt` | nicht wählbar (z. B. ein Dokument, das beim Speichern wegkommt) |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/wahlhaken/Wahlhaken.tsx`, Aussehen: `Wahlhaken.module.css`
- Musterseite: `web/src/bausteine/wahlhaken/muster.tsx` – Bereich **Wahlhaken**: an, aus, teilweise und gesperrt
