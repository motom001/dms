# Speicherleiste

`Speicherleiste` ist die Leiste unten in jedem Formular zum Anlegen und Bearbeiten (#370, aus Bausteinen seit #1210). Sie bleibt beim Rollen sichtbar und zeigt überall dasselbe: **links „… löschen“**, in der Mitte den Stand („Ungespeicherte Änderungen“), **rechts „Verwerfen“ und den blauen Hauptknopf** mit dem Gegenstand im Namen – alle auf einer Linie.

## Wofür { #wofuer }

Für jedes Formular, das man speichert: einen Eintrag anlegen oder bearbeiten, in Ablage und Werkbank. Was sofort wirkt (Testen, Abrufen, ein [Schalter](bausteine-schalter.md) mit Sofortwirkung), gehört nicht in die Leiste, sondern an seine Stelle. In Editoren mit [Bereichen](bausteine-bereiche.md) steht eine Leiste für den ganzen Editor.

**Passende Muster im Musterkatalog:** [C5 Speichern über die Speicherleiste](https://help.ablago.app/grundsaetze/musterkatalog/#c5), [C12 Hauptknopf unten](https://help.ablago.app/grundsaetze/musterkatalog/#c12), [C14 Knopfarten](https://help.ablago.app/grundsaetze/musterkatalog/#c14), [B3 Meldungen sagen, warum und was zu tun ist](https://help.ablago.app/grundsaetze/musterkatalog/#b3).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Der blaue Hauptknopf speichert, „Verwerfen“ nimmt die Änderungen zurück – ohne Rückfrage, er ist eindeutig beschriftet. „… löschen“ links fragt erst nach ([Rückfrage](bausteine-rueckfrage.md)). Wer das Formular mit ungespeicherten Änderungen verlassen will, wird gefragt. |
| **Tastatur** | Tab erreicht alle Knöpfe der Leiste; Enter in einem Feld schickt das Formular ab. **Esc** im Formular verwirft – mit Rückfrage, wenn etwas verloren ginge. Während des Speicherns behält der Hauptknopf den Fokus. |
| **Finger** | Alle Knöpfe stehen in einer Zeile und haben die Tippfläche des [Knopfs](bausteine-knopf.md) (44 × 44 px); „… löschen“ zeigt nur sein Symbol. |

## Was es bedeutet { #bedeutung }

### Aufbau { #aufbau }

| Platz | Was | Baustein |
| --- | --- | --- |
| links | „… löschen“ (`loeschen`): ein [Gefahr-Knopf](bausteine-knopf.md#arten) in **normaler Größe** mit Symbol und Rückfrage; gesperrt aus einem Grund gestrichelt mit Schloss und ⓘ | `Knopf art="gefahr"` |
| Mitte | Stand oder Meldung (`meldung`), `role="status"` | – |
| rechts | weitere Knöpfe (`weitere`), **„Verwerfen“** (Art Neben, ohne Symbol, ohne Rückfrage), der **Hauptknopf** (Art Haupt, blau) | `Knopf`, `Knopf art="haupt"` |

Ohne Änderung sind „Verwerfen“ und der Hauptknopf **blass** – nichts zu tun, ohne Erklärung (Leitsatz 6). Beim Anlegen heißt „Verwerfen“ „Entwurf verwerfen“ und führt zurück zur Liste. Während des Speicherns zeigt der Hauptknopf „läuft“ mit „Speichere …“ und behält den Tastaturfokus. Esc im Formular verwirft – mit Rückfrage, wenn etwas verloren ginge; der Knopf „Verwerfen“ selbst fragt nicht (er ist eindeutig beschriftet).

Für die Person heißt das: **Blau** speichert genau das, was im Namen steht („Nummernkreis speichern“). **Blass** heißt „noch nichts geändert“. Der Stand in der Mitte sagt, ob etwas ungespeichert ist. **Rot** wird „… löschen“ erst unter der Maus oder dem Fokus, gefüllt rot erst in der Rückfrage.

### Am Handy { #handy }

Am Handy (bis 600 px) steht alles in einer Zeile; „… löschen“ zeigt dann nur sein Symbol (der Name bleibt für Screenreader), der Stand fällt weg. „Verwerfen“ bricht nie um (#1291); der Hauptknopf nimmt den Rest und bricht nur zwischen Wörtern um – passt nicht einmal sein längstes Wort daneben (etwa „Automatisierung speichern“ in der schmalen Spalte am iPad hoch), rückt er in eine eigene Zeile darunter.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| nichts geändert | Entwurf gleich dem gespeicherten Stand | „Verwerfen“ und Hauptknopf blass |
| geändert | Entwurf weicht ab | Stand „Ungespeicherte Änderungen“, beide Knöpfe aktiv |
| neu | `useEntwurf(…, { neu: true })` | Hauptknopf „… anlegen“, „Entwurf verwerfen“ führt zurück zur Liste |
| speichert | `sendet` | Hauptknopf „läuft“ mit „Speichere …“ |
| legt an | `sendet` und neu | Hauptknopf „läuft“ mit „Lege an …“; die Felder sind gesperrt (`inert`), bis der neue Eintrag offen ist – sonst ginge verloren, was man dabei tippt (#2497) |
| ungültig | `ungueltig` | Hauptknopf blass |
| Löschen gesperrt aus einem Grund | `loeschen.gesperrt` | „… löschen“ gestrichelt mit Schloss und ⓘ, Erklärung auf Klick |
| nur lesen | `nurLesen` | nur „… löschen“ und der Stand |

![Bereich „Speicherleiste“ der Musterseite: nichts geändert, geändert, Löschen gesperrt aus einem Grund, neu](bilder/muster-speicherleiste.png){ loading=lazy }

![Bereich „Speicherleiste“ dunkel](bilder/muster-speicherleiste-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Der Stand in der Mitte ist ein Bereich mit `role="status"` – eine neue Meldung wird angesagt. Alle Knöpfe sind [Knöpfe](bausteine-knopf.md#barrierefreiheit) mit deren `aria`: „… löschen“ öffnet seine Rückfrage (`aria-haspopup="dialog"`), gesperrt aus einem Grund bleibt er erreichbar und nennt den Grund; der Hauptknopf behält beim Speichern den Fokus (`aria-busy`). Am Handy zeigt „… löschen“ nur das Symbol, der Name bleibt für Screenreader.

## Code { #code }

```tsx
import { Speicherleiste, useEntwurf } from '../bausteine';

const ent = useEntwurf(gespeichert, e, { neu, zuruecksetzen: () => setE(gespeichert), liste: '/werkbank/nummernkreise' });
<form onSubmit={…} onKeyDown={ent.tasten}>
  …
  <Speicherleiste ent={ent} gegenstand={t('…nummernkreis')} sendet={sendet}
    loeschen={!neu ? {
      text: t('…nummernkreis-loeschen'),
      rueckfrage: { titel: t('…nummernkreis-loeschen-frage'), text: t('…folgen'), ja: t('…loeschen') },
      gesperrt: k.verwendet.length > 0 && t('…wird-noch-verwendet'),
      onClick: loeschen,
    } : undefined} />
</form>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `ent` | der Entwurf aus `useEntwurf` (neu, geändert, verwerfen, Esc) |
| `gegenstand` | steht im Hauptknopf: „Nummernkreis speichern“ bzw. „… anlegen“ |
| `loeschen` | `{ text, rueckfrage, onClick, gesperrt?, symbol? }` – der feste Platz links; `onClick` läuft erst nach „Ja“ |
| `sendet`, `ungueltig`, `speicherbar` | Hauptknopf läuft, ist gesperrt (ungültig) bzw. auch ohne Änderung aktiv |
| `speichern` | Handler statt Absenden des Formulars |
| `formular` | `id` des Formulars, wenn die Leiste außerhalb steht (Editoren mit [Bereichen](bausteine-bereiche.md)) |
| `weitere` | weitere Knöpfe vor „Verwerfen“ (z. B. „Als Standard festlegen“) |
| `meldung`, `haupttext` | Meldung statt des Stands; eigene Beschriftung des Hauptknopfs (selten, z. B. „Mappe speichern“ auch für eine neue Mappe) |
| `nurLesen` | nur „… löschen“ und der Stand, ohne „Verwerfen“ und Hauptknopf – etwa eine Mappe ohne Recht zum Bearbeiten |

`loeschen.rueckfrage` darf `mitGrund` tragen (siehe [Knopf](bausteine-knopf.md) und [Rückfrage](bausteine-rueckfrage.md)); `loeschen.onClick` bekommt dann den gewählten Anlass. Nach erfolgreichem Speichern mit anschließendem Seitenwechsel vorher `loeseWache()` aufrufen, sonst fragt die Warnung beim Verlassen nach.

Bleibt der Editor nach dem Speichern offen, soll er zeigen, was der Server gespeichert hat – der entfernt etwa Leerzeichen am Ende (#2470). `useGespeichertNachziehen(gespeichert, e, setE)` liefert dafür `sichere`: `await sichere(e, async () => …)` umschließt das Speichern; die Funktion setzt den gespeicherten Stand aus der Antwort des Servers (nicht erst aus einem Nachladen, das scheitern kann). Wer inzwischen weitergetippt hat, behält seine Eingabe.

Holt der Editor den Stand regelmäßig neu und prüft der Server beim Speichern eine Version, schickt er die Version mit, auf der der **Entwurf** beruht, nicht die zuletzt geladene (#2496). `useEntwurfsVersion(gespeichert, e, version)` merkt sie sich: `gilt()` liefert sie zum Mitschicken, `gespeichert(inhalt, version)` setzt sie nach dem eigenen Speichern. Hat inzwischen jemand anderes gespeichert, antwortet der Server mit 409, statt dass dessen Änderung verloren geht.

### Bestand { #bestand }

Die Mappe hat noch eine eigene Leiste in `MappeFormular.tsx` (grünes „Speichern“, „Mappe löschen“ als Link); sie zieht in #1211 auf diesen Baustein um. Alle Formulare der Werkbank nutzen `loeschen` (#1210: Mappentyp, Ansicht, Nummernkreis, Stempel, Design, Postfach, Automatisierung, Ablaufvorlage, Gleichbedeutende Wörter, Client-Secret im Anmeldeschutz); den früheren freien Platz `links` gibt es nicht mehr. `web/src/Speicherleiste.tsx` leitet auf den Baustein weiter, damit die Formulare ihren Import behalten.

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/speicherleiste/Speicherleiste.tsx`, Aussehen: `Speicherleiste.module.css` (Grundform `.speicherleiste` in `web/src/stile/gemeinsam-grundformen.css`), Vergleich mit dem gespeicherten Stand, Verwerfen, Esc und Zustand der Knöpfe: `useDraft` und `saveBarState` aus `@basis-app/ui` (#2464)
- Musterseite: `web/src/bausteine/speicherleiste/muster.tsx`
- Tests: `web/test/baustein-speicherleiste.test.ts`, `web/test/entwurf.test.ts`
