# Platzhalter

`Platzhalter` (#1177) zeigt die Platzhalter eines Texts zum Anklicken – überall gleich: in der Titel-Vorlage und bei „Zusammengesetzt“ im Mappentyp, in den Karten der Automatisierungen (Aufgabe, Feld ändern, URL aufrufen, E-Mail senden) und in den Ablaufvorlagen. Niemand muss `{feld}`-Namen aus einer langen Zeile abschreiben.

## Wofür { #wofuer }

Unter jedem Eingabefeld, das Platzhalter wie `{titel}` annimmt. Die Platzhalter erscheinen mit ihrem verständlichen Namen, gruppiert nach „Allgemein“ und Mappentyp.

**Passende Muster im Musterkatalog:** [D2 Keine internen Kürzel](https://help.ablago.app/grundsaetze/musterkatalog/#d2), [D5 Begriffe aus dem Glossar](https://help.ablago.app/grundsaetze/musterkatalog/#d5), [C10 Gleiches gleich](https://help.ablago.app/grundsaetze/musterkatalog/#c10).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick setzt den Platzhalter im **zuletzt benutzten Feld an der Schreibmarke** ein (eine Markierung ersetzt er) und setzt die Marke dahinter. War noch kein Feld dran, kommt er ans Ende des zuletzt angemeldeten. Beim Darüberfahren zeigt der Tooltip den technischen Platzhalter (`{key}`). |
| **Tastatur** | Tab erreicht jeden Platzhalter als kleinen Knopf; Enter oder Leertaste setzen ihn ein. Danach steht die Schreibmarke im Feld hinter dem Platzhalter. |
| **Finger** | Die Knöpfe sind kleine `Knopf` (Art Neben); **am Handy** haben sie die unsichtbare Tippfläche von 44 × 44 px. |

## Was es bedeutet { #bedeutung }

Jeder Knopf steht für einen Wert, der beim Ausführen eingesetzt wird – benannt so, wie die Person das Feld kennt („Kündigung bis“), nicht mit dem technischen Namen. Davor steht der Name der Gruppe („Allgemein“, „Vertrag“); ein kurzer Zusatz („nur bei Vertrag“) sagt, wann der Wert gefüllt ist.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| eine Gruppe | `eintraege` | Zeile mit „Platzhalter einsetzen“ davor |
| gruppiert | `gruppen` | je Gruppe eine Zeile mit ihrem Namen; leere Gruppen fallen weg |
| mit Zusatz | `zusatz` | kurzer leiser Text hinter dem Namen |
| Maus, Fokus | – | wie beim [Knopf](bausteine-knopf.md#zustaende), Art Neben, klein |

![Bereich „Platzhalter“ der Musterseite: Text mit Platzhaltern, gruppiert nach „Allgemein“ und Mappentyp](bilder/muster-platzhalter.png){ loading=lazy }

![Bereich „Platzhalter“ dunkel](bilder/muster-platzhalter-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Die Platzhalter stehen in einer Gruppe (`role="group"`) mit Namen (`beschriftung`, Vorgabe „Platzhalter einsetzen“), jede benannte Gruppe ist eine eigene Gruppe mit ihrem Namen. Jeder Platzhalter ist ein Knopf mit seinem verständlichen Namen; der technische Platzhalter steht nur im Tooltip.

## Code { #code }

**Einsetzen an der Schreibmarke:** `usePlatzhalterEinsetzen()` liefert `feld(name, wert, setze)` und `einsetzen(key)`. `feld(…)` hängt man an jede Eingabe, die Platzhalter annimmt:

```tsx
const ein = usePlatzhalterEinsetzen();
<textarea {...ein.feld('text', karte.text, (x) => setze({ ...karte, text: x }))} value={karte.text} onChange={…} />
<Platzhalter einsetzen={ein.einsetzen} gruppen={…} />
```

| Angabe | Wofür |
| --- | --- |
| `gruppen` | `{ name?, eintraege }[]` – je Gruppe eine Zeile mit Namen davor, z. B. „Allgemein“ und je Mappentyp eine; leere Gruppen fallen weg |
| `eintraege` | `{ key, text, zusatz?, titel? }[]`: `key` ohne Klammern, `text` verständlich (Feldbeschriftung), `zusatz` kurz dahinter (z. B. „nur bei Vertrag“), `titel` als Tooltip (Vorgabe: der technische Platzhalter `{key}`) |
| `einsetzen` | wird mit dem `key` aufgerufen – meist `einsetzen` aus `usePlatzhalterEinsetzen` |
| `beschriftung` | Name der Gruppe für Bildschirmleser und sichtbar davor; Vorgabe „Platzhalter einsetzen“ |

Mit `usePlatzhalterEinsetzen({ trenner: ' · ' })` steht der Trenner davor, wenn am Ende eines nicht leeren Texts eingesetzt wird (so bei „Zusammengesetzt“).

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/platzhalter/Platzhalter.tsx`, Aussehen: `Platzhalter.module.css`
- Musterseite: `web/src/bausteine/platzhalter/muster.tsx` – Bereich **Platzhalter**
