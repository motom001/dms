# Bereiche

`useBereiche` und `Bereich` (#1000, aus `@basis-app/ui`: `useSections`, `SectionJumps`, `Section`) bauen das Muster **„Editor rechts: Sprungleiste + Bereiche“**: oben die Sprungleiste mit allen Bereichen und **Alle aufklappen / Alle zuklappen**, darunter die Bereiche zum Auf- und Zuklappen. Es begann beim Mappentyp (#144) und bei den Ansichten (#148); seit #1000 haben es auch Nummernkreise, Automatisierungen, Benutzer, Stempel, Postfächer und die Datenschutz-Auskünfte.

## Wofür { #wofuer }

Für einen Editor rechts mit drei oder mehr Bereichen (Grunddaten, Verbindung, Stand …). Ein einzelner Abschnitt zum Auf- und Zuklappen ist ein [Aufklapper](bausteine-aufklapper.md); verschiedene Inhalte an derselben Stelle sind [Reiter](bausteine-reiter.md). Gespeichert wird mit einer [Speicherleiste](bausteine-speicherleiste.md) für den ganzen Editor.

**Passende Muster im Musterkatalog:** [C15 Editor rechts: Sprungleiste + Bereiche](https://help.ablago.app/grundsaetze/musterkatalog/#c15), [C1 Dreiteilung](https://help.ablago.app/grundsaetze/musterkatalog/#c1), [C5 Speichern über die Speicherleiste](https://help.ablago.app/grundsaetze/musterkatalog/#c5), [C13 Sonderfälle als eingeklappte Gruppe](https://help.ablago.app/grundsaetze/musterkatalog/#c13).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf den Kopf eines Bereichs klappt ihn auf oder zu. Ein Sprung in der Sprungleiste öffnet seinen Bereich und rollt dorthin. „Alle aufklappen“ / „Alle zuklappen“ wirken auf alle Bereiche. |
| **Tastatur** | Tab erreicht die Sprünge und die Köpfe der Bereiche; Enter oder Leertaste klappen. Nach einem Sprung steht der Fokus auf dem Kopf des Bereichs, Tab geht danach im Bereich weiter. Ein **Anker in der Adresse** (`…#verbindung`) öffnet seinen Bereich und springt hin. |
| **Finger** | Sprünge und der Kopf eines Bereichs sind mindestens 44 px hoch; die Leiste bricht um und rollt mit ([Am Handy](#handy)). |

### Verhalten { #verhalten }

- **Neu** (`id` ist `null`): alles offen, nichts wird gemerkt.
- **Bestehend:** wie zuletzt auf diesem Gerät (`localStorage`, je Editor die zuletzt bearbeiteten 200 Einträge); ohne Gedächtnis zugeklappt. **Editoren ohne Speichern** (nur Ansehen und Sofortaktionen, z. B. die Datenschutz-Auskunft) übergeben `{ offen: true }` und starten offen, solange das Gerät nichts gemerkt hat. Bereiche in `{ immerOffen: [...] }` stehen bei jedem Anzeigen offen, zusätzlich zu den gemerkten – etwa „Aussehen“ beim Stempel, damit jede Änderung in der Vorschau sofort sichtbar ist. `{ marken: { uebernommen: 'stand' } }` nennt weitere Anker und den Bereich, in dem sie stehen: `#uebernommen` öffnet „Stand“ und springt zur Stelle. Mappentypen und Ansichten behalten ihre bisherigen Speicherorte (`dms.typeditor.offen`, `dms.sichteditor.offen`), alle anderen heißen `dms.<editor>editor.offen`.
- **Anker in der Adresse** (`…/werkbank/postfaecher/<id>#verbindung`) öffnet seinen Bereich und springt hin.
- **Sprungleiste:** jeder Sprung öffnet seinen Bereich, rollt dorthin und setzt den Fokus auf den Kopf des Bereichs (`focus({ preventScroll: true })`) – mit der Tastatur geht Tab danach im Bereich weiter; ein Bereich mit Fehler ist rot und trägt „!“. Am Desktop bleibt die Leiste unter dem Seitenkopf stehen, am Handy (bis 700 px) rollt sie mit.
- **Unter drei Bereichen** (`SPRUNGLEISTE_AB`) gibt es weder Leiste noch Klappen: Die Bereiche stehen fest offen, nur mit ihrem Titel.
- **Eingeklappt** bleibt der Inhalt im Dokument (nur verborgen) – Eingaben, Ergebnisse und laufende Abfragen gehen nicht verloren. Die Kurzinfo (`kurz`) steht dann unter dem Titel.

### Am Handy { #handy }

Sprünge und der Kopf eines Bereichs sind bei `(pointer: coarse)` mindestens 44 px hoch ([Am Handy](bausteine.md#handy)); „Alle aufklappen“ sieht aus wie ein kleiner `Knopf` (Neben). Die Leiste bricht um und rollt mit.

## Was es bedeutet { #bedeutung }

Der **Pfeil** am Kopf zeigt, ob ein Bereich offen ist; zugeklappt steht eine **Kurzinfo** unter dem Titel, damit man ohne Aufklappen sieht, was darin steht. **Rot mit „!“** in der Sprungleiste heißt: In diesem Bereich ist beim Speichern etwas schiefgegangen.

### Regeln { #regeln }

- **Ein Speichern für den ganzen Editor.** Unten steht eine `Speicherleiste` (`web/src/Speicherleiste.tsx`) für alles, was gespeichert wird. Liegen Bereiche mit eigenen Sofortaktionen dazwischen oder dahinter (eigene kleine Formulare, z. B. „Zählerstand setzen“), stehen sie **außerhalb** des Formulars – Formulare dürfen nicht ineinander stecken – und die Leiste verbindet sich über `formular="<id>"` mit ihm.
- **Sofortaktionen bleiben sofort:** Testen, Abrufen, Zurücksetzen, Abmelden, Sperren – alles, was eine eigene Handlung ist und nicht zum Entwurf gehört.
- **Fehler öffnen ihren Bereich.** Prüft die Oberfläche selbst (z. B. ein unbekannter Platzhalter), markiert `klappe(k, true)` den Bereich schon beim Tippen. Was erst der Server findet, nennt er als `details.orte` (`Fachfehler(422, text, { orte: ['verbindung'] })`); `fehlerBereiche` liest es, `oeffne(orte)` klappt auf und springt hin.
- **Bereichsnamen kurz und gleich:** *Grunddaten* zuerst, dann in der Reihenfolge, in der man den Eintrag einrichtet; Ausprobieren, Stand und Verlauf ans Ende.
- **Überschriften:** Der Bereich trägt die `h2`; Abschnitte darin nehmen `h3` (`className="h4"`), nicht noch ein `blatt` oder einen Kasten mit derselben Überschrift.
- **Rot heißt Fehler.** Bereiche werden nicht als Gefahrenzone gefärbt – Rot bedeutet im Editor „hier ist beim Speichern etwas schiefgegangen“. Gefährliches zeigen der rote Knopf (`art="gefahr"`) und die Rückfrage.
- **Verweise auf einen anderen Bereich** („wähle einen im Bereich *Vertretung*“) sind ein Sprung: ein `Knopf` (Neben), der `oeffne([k], true, true)` ruft.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| mit Sprungleiste | drei oder mehr Bereiche | Leiste mit allen Bereichen und „Alle aufklappen“ |
| offen | `klappe(k)`, Sprung, Anker | Pfeil nach unten, Inhalt sichtbar |
| zugeklappt | Gedächtnis, Klick | Pfeil nach rechts, Kurzinfo unter dem Titel |
| mit Fehler | `klappe(k, true)` | Sprung rot mit „!“ |
| unter drei Bereichen | weniger als `SPRUNGLEISTE_AB` | ohne Leiste und Klappen, fest offen |

![Bereich „Bereiche“ der Musterseite: mit Sprungleiste und einem Bereich mit Fehler, zugeklappt mit Kurzinfo, unter drei Bereichen ohne Leiste](bilder/muster-bereiche.png){ loading=lazy }

![Bereich „Bereiche“ dunkel](bilder/muster-bereiche-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Der Kopf eines Bereichs ist ein Knopf mit `aria-expanded`, der seinen Inhalt steuert, und trägt die Überschrift `h2`. Ein Sprung setzt den Fokus auf diesen Kopf (`focus({ preventScroll: true })`), damit Tastatur und Screenreader dort weitermachen. Die Sprungleiste ist eine Navigation (`nav`) mit Namen (`leiste(fehler, beschriftung)`). Ein Bereich mit Fehler ist in der Sprungleiste nicht nur rot, sondern trägt „!“ mit einem Namen für Screenreader („mit Fehler“). Eingeklappte Inhalte bleiben im Dokument, sind aber verborgen und werden nicht vorgelesen.

## Code { #code }

### Benutzen { #benutzen }

```tsx
import { Bereich, fehlerBereiche, useBereiche, type BereichListe } from '../bausteine';

type PfBereich = 'grunddaten' | 'verbindung' | 'abholen' | 'stand';
const liste: BereichListe<PfBereich> = [['grunddaten', t('…grunddaten')], ['verbindung', t('…verbindung')], …];

const b = useBereiche(liste, 'postfach', neu ? null : id);
const hatFehler = (k: PfBereich) => fehlerOrte.has(k);

<div className="editorform">
  <Kopf … />
  {b.leiste(hatFehler, t('…bereiche-des-postfachs'))}
  <form id="pf-formular" className="editorform" onSubmit={…} onKeyDown={ent.tasten}>
    <Bereich id="grunddaten" titel={t('…grunddaten')} klappe={b.klappe('grunddaten', hatFehler('grunddaten'))} kurz={e.name}>
      …
    </Bereich>
    …
  </form>
  <Bereich id="stand" titel={t('…stand')} klappe={b.klappe('stand')}>…Sofortaktionen…</Bereich>
  <Speicherleiste ent={ent} gegenstand={t('…postfach')} formular="pf-formular" />
</div>
```

| Teil | Wofür |
| --- | --- |
| `useBereiche(liste, editor, id, optionen?)` | Zustand: `auf`, `klappe(k, fehler?)`, `oeffne(ks, springen?, fokus?)`, `leiste(fehler?, beschriftung?)`, `merke(neueId)`, `mitLeiste`; `optionen.offen` für Editoren ohne Speichern, `optionen.immerOffen` für Bereiche, die bei jedem Anzeigen offen stehen, `optionen.marken` für Anker innerhalb eines Bereichs |
| `Bereich` | `id` (zugleich Anker), `titel`, `klappe`; dazu `hilfe` (Hilfesymbol hinter dem Titel), `kurz` (Kurzinfo zugeklappt), `beschreibung` (Satz über dem Inhalt), `className` |
| `fehlerBereiche(fehler, liste, ersatz)` | Bereiche eines Fehlers beim Speichern: `details.orte` der Antwort des Servers, nur bekannte; sonst `ersatz` |
| `liesOffen`, `merkeOffen` | das Gedächtnis direkt, z. B. für Tests |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/bereiche/Bereiche.tsx`, Aussehen: `Bereiche.module.css`
- Musterseite: `web/src/bausteine/bereiche/muster.tsx` – Bereich **Bereiche**: mit Sprungleiste (ein Bereich mit Fehler), zugeklappt mit Kurzinfo und unter drei Bereichen
- Test: `web/test/baustein-bereiche.test.ts`
