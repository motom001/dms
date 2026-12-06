# Mehrfachauswahl

`Mehrfachauswahl` (#1211; vorher in `web/src/ablage/`) wählt einen oder mehrere Einträge: oben ein Suchfeld mit Lupe und Vorschlägen, darunter das Gewählte, jeder Eintrag mit einem kleinen Knopf ✕. So wählt man Mappen in einem Verweisfeld oder die Mappentypen der erweiterten Suche.

## Wofür { #wofuer }

Für die Wahl von Mappen, Personen, Organisationen oder anderen Einträgen aus einer längeren Liste – wie ein Verweisfeld: beim Tippen suchen, aus Vorschlägen wählen, auf Wunsch gleich anlegen. Wenige feste Wahlen sind eine Auswahlliste im [Feld](bausteine-feld.md) oder Haken einer `FeldGruppe`; die Suche in einer Liste ist die [Suche](bausteine-suche.md).

**Passende Muster im Musterkatalog:** [A1 Mappen, Personen, Organisationen auswählen = wie ein Verweisfeld](https://help.ablago.app/grundsaetze/musterkatalog/#a1), [A2 Mehrfachauswahl](https://help.ablago.app/grundsaetze/musterkatalog/#a2), [C18 Lage von Menüs](https://help.ablago.app/grundsaetze/musterkatalog/#c18), [C6 „+ …“ nur, wo man etwas anlegt](https://help.ablago.app/grundsaetze/musterkatalog/#c6).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ins Suchfeld tippen, aus den Vorschlägen darunter einen anklicken. „+ … anlegen“ steht als letzter Eintrag der Liste. Der ✕ an einem gewählten Eintrag nimmt ihn heraus. |
| **Tastatur** | Pfeiltasten wandern durch Vorschläge und Anlegen-Einträge (der Fokus bleibt im Suchfeld, `aria-activedescendant`), **Enter** wählt den markierten – ohne Markierung den ersten Vorschlag. **Esc** bei offener Liste schließt nur die Liste (#1311): Der Fokus bleibt im Feld, die Eingabe bleibt, und der Tastendruck geht nicht weiter – er verwirft keine Änderungen der Speicherleiste und schließt kein Fenster. Erst ein weiteres Esc bei geschlossener Liste wirkt wie überall (Speicherleiste: Verwerfen, Fenster: schließen). Nach dem ✕ steht der Fokus im Suchfeld. |
| **Finger** | Suchfeld, Vorschläge, Anlegen-Einträge und ✕ sind mindestens 44 px hoch. Die Vorschläge bleiben am Feld und rollen mit ihm (kein Blatt von unten, das Suchfeld bleibt sichtbar). |

## Was es bedeutet { #bedeutung }

- **Gewählte Einträge** stehen unter dem Feld, jeder mit einem kleinen Knopf ✕ – so bleiben Felder auf einer Höhe ([Musterkatalog A2](https://help.ablago.app/grundsaetze/musterkatalog/#a2)).
- **Anlegen** steht in der Liste, nicht als grüner Knopf unter dem Feld: Grün bleibt dem Anlegen der Seite vorbehalten (Leitsatz 2).
- **✕** ist ein kleiner Knopf nur mit Symbol (Art Neben), nicht rot: Das Feld ändert sich erst beim Speichern (Leitsatz 5). Sein Name für Bildschirmleser ist `entfernenText`, etwa „Halter entfernen“. Danach steht der Fokus im Suchfeld.
- **Ohne Treffer** sagt ein leiser Satz, was nicht gefunden wurde („Vertrag „xyz“ nicht gefunden“).

### Lage { #lage }

**Lage** (#1670, `mehrfachauswahl/lage.ts`): Die Vorschläge klappen nach der Regel der Menüs auf (`aufklapplage`): nach unten, wenn dort Platz ist, sonst nach oben – etwa bei einem Verweisfeld unten in der Mappe. Sie sind höchstens 280 px hoch und bleiben im sichtbaren Teil der Spalte; der Rest rollt in der Liste, nicht auf der Seite. Beim Rollen und bei neuer Fenstergröße liegen sie neu. Anders als das Menü bleiben sie am Feld (`position: absolute`) und rollen mit ihm, auch am Handy (kein Blatt von unten, das Suchfeld bleibt sichtbar).

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| leer | nichts gewählt | Suchfeld mit Lupe und Platzhalter |
| offen mit Treffern | `offen`, `vorschlaege` | Vorschläge unter oder über dem Feld, der markierte hervorgehoben, „+ … anlegen“ am Ende |
| lädt | `vorschlaege={null}` | Vorschlagsliste wartet |
| ohne Treffer | leere `vorschlaege` | `leerText` leise |
| gesetzt | ein Eintrag in `gewaehlt` | Eintrag mit ✕ unter dem Feld |
| mehrfach | mehrere Einträge | Einträge untereinander, je mit ✕ |

![Bereich „Mehrfachauswahl“ der Musterseite: leer, offen mit Treffern, ohne Treffer, gesetzt, mehrfach](bilder/muster-mehrfachauswahl.png){ loading=lazy }

![Bereich „Mehrfachauswahl“ dunkel](bilder/muster-mehrfachauswahl-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Das Suchfeld ist eine `combobox` (`aria-expanded`, `aria-controls`, `aria-autocomplete="list"`) und zeigt mit `aria-activedescendant` auf den markierten Vorschlag – der Fokus bleibt im Feld. Die Vorschläge sind eine `listbox` mit `option`s (`aria-selected`), Gruppen sind `group`s mit Namen. Liste der gewählten Einträge und Vorschläge haben `name` als Namen. Jeder ✕ hat `entfernenText` als Namen. Esc schließt erst die Liste und geht nicht an Speicherleiste oder Fenster weiter.

## Code { #code }

| Angabe | Wofür |
| --- | --- |
| `name` | Name der Liste der gewählten Einträge und der Vorschläge (für Bildschirmleser) |
| `platzhalter`, `eingabeLabel`, `id` | Platzhalter und Beschriftung des Suchfelds (oder `id` für ein `<label htmlFor>`) |
| `eingabe`, `setEingabe`, `offen`, `setOffen` | Text und Zustand der Vorschlagsliste – hält der Aufrufer, weil er davon abhängig Vorschläge lädt |
| `vorschlaege` | `{ id, text, gruppe? }[]`; `null` heißt: lädt noch |
| `leerText`, `fuss` | Satz ohne Vorschläge (leise, z. B. „Vertrag „xyz“ nicht gefunden“); etwas unter den Vorschlägen (z. B. „… insgesamt“) |
| `anlegen`, `legeAn` | Einträge zum Anlegen (#1288, `{ id, text }[]`), immer als letzte der Liste – auch mit Treffern; `legeAn` bekommt ihre id |
| `waehle`, `gewaehlt`, `entferne` | Wahl übernehmen; die gewählten Einträge (`{ id, inhalt, zusatz?, aktionen?, entfernenText }`); Eintrag entfernen |
| `ohneSuche`, `darunter`, `schliessen` | ohne Suchfeld (Einzelwahl mit Wert); etwas unter dem Gewählten; beim Schließen der Vorschläge |
| `imFluss` | Vorschläge immer unten, ohne eigene Lage – nur für die Musterseite und Bilder |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/mehrfachauswahl/Mehrfachauswahl.tsx`, Aussehen: `Mehrfachauswahl.module.css`, Lage: `lage.ts`
- Musterseite: `web/src/bausteine/mehrfachauswahl/muster.tsx` – Bereich **Mehrfachauswahl**: leer, offen mit Treffern, ohne Treffer, gesetzt und mehrfach
- Test: `web/test/baustein-mehrfachauswahl-lage.test.ts`
