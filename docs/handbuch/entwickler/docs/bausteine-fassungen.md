# Fassungen

`Fassungen` und `GeloeschteEintraege` (#1006) zeigen, **wer wann was** an einem Eintrag der Werkbank geändert hat: Liste wie die Historie einer Mappe, zwei Fassungen vergleichen, eine frühere wiederherstellen. Jeder Editor mit Fassungen nutzt denselben Baustein – Mappentyp, Ansicht, Nummernkreis, Stempel-Vorlage, Postfach, Paket-Einstellungen, Automatisierung.

## Wofür { #wofuer }

Für jeden Eintrag der Werkbank, der Fassungen hat: als letzter [Bereich](bausteine-bereiche.md) im Editor, dazu `GeloeschteEintraege` unter der Liste der Einträge. Die Historie einer Mappe in der Ablage und die Verläufe von Automatisierungen und Ablaufvorlagen nutzen dieselbe Liste (`Eintragsliste`).

**Passende Muster im Musterkatalog:** [E3 Sichtbarkeit schafft Vertrauen](https://help.ablago.app/grundsaetze/musterkatalog/#e3), [E2 Updates ändern nichts heimlich](https://help.ablago.app/grundsaetze/musterkatalog/#e2), [B4 Rückfragen im eigenen Dialog](https://help.ablago.app/grundsaetze/musterkatalog/#b4), [D3 Sätze, die stimmen](https://help.ablago.app/grundsaetze/musterkatalog/#d3).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf eine Fassung klappt sie auf: alle Änderungen und die Knöpfe „Zum Vergleich wählen“ und „Diese Fassung wiederherstellen“. Zwei gewählte Fassungen zeigt der Vergleich über der Liste. „Alle aufklappen“ / „Alle zuklappen“ wirken auf die ganze Liste. Wiederherstellen fragt erst nach ([Rückfrage](bausteine-rueckfrage.md)) und zeigt, was sich ändert. |
| **Tastatur** | Tab erreicht jede Fassung; Enter oder Leertaste klappen sie auf. Die Knöpfe darin folgen mit Tab. |
| **Finger** | Die Knöpfe sind kleine [Knöpfe](bausteine-knopf.md) mit 44 × 44 px Tippfläche; eine Fassung klappt mit einem Tippen auf. |

### Verhalten { #verhalten }

- **Liste:** je Fassung Zeitpunkt, wer (lesbar vom Server, z. B. „Paket Haushalt 1.4.0 (durch Markus)“), die ersten Änderungen; **Aktuell**, **Gelöscht** bzw. **aus Fassung n** als [Etikett](bausteine-etikett.md). Aufgeklappt alle Änderungen und die Knöpfe.
- **Vergleichen:** zwei Fassungen wählen; über der Liste steht, was sich von der älteren zur neueren geändert hat.
- **Wiederherstellen:** erst die Vorschau (`GET …/fassungen/:nr`) – die Rückfrage nennt Änderungen gegenüber jetzt und Hinweise (Felder mit Werten, Mappen, die nicht mehr passen). Dann `POST …/fassungen/:nr/wiederherstellen` mit dem Stand der Vorschau (Konfliktschutz). Antwortet der Server mit einer Rückfrage des normalen Speicherns (`details.niemand`, `details.zusammengesetzt`, `details.adresse`), fragt der Baustein nach und schickt die Bestätigung mit.
- Die **Änderungen** schreibt der Server in der Sprache der Person (`shared/src/fassungsvergleich.ts`); die Oberfläche rechnet nichts selbst.

## Was es bedeutet { #bedeutung }

Jede Zeile ist ein Stand des Eintrags, die neueste oben. **Aktuell** (grün) ist der Stand, der gerade gilt; **Gelöscht** (rot) heißt, der Eintrag wurde danach gelöscht; **aus Fassung n** heißt, dieser Stand ist eine Wiederherstellung. Die Änderungen stehen als Sätze („„Betrag“ ist kein Pflichtfeld mehr“), nicht als technische Unterschiede. Wiederherstellen legt eine **neue** Fassung an – nichts geht verloren.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| Liste | Fassungen vorhanden | je Zeile Zeit, wer, erste Änderung und Etikett |
| aufgeklappt | Klick auf eine Fassung | alle Änderungen, „Zum Vergleich wählen“ und „Diese Fassung wiederherstellen“ |
| gewählt | „Zum Vergleich wählen“ | Knopf gedrückt (`aria-pressed`), „Nicht mehr vergleichen“ |
| Vergleich | zwei Fassungen gewählt | Änderungen von der älteren zur neueren über der Liste |
| leer | noch keine Fassung | ein ruhiger Satz („Noch keine Fassung.“) |
| gelöschte Einträge | `GeloeschteEintraege` | Liste der gelöschten Einträge unter den Einträgen |

![Bereich „Fassungen“ der Musterseite: drei Fassungen, eine leere Liste und gelöschte Einträge](bilder/muster-fassungen.png){ loading=lazy }

![Bereich „Fassungen“ dunkel](bilder/muster-fassungen-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- Jede Fassung ist ein `<details>` mit `<summary>` – Tastatur und Screenreader kennen es als aufklappbar.
- „Zum Vergleich wählen“ ist ein Knopf mit `aria-pressed`; der Vergleich ist eine Region mit Namen („Von Fassung 2 zu Fassung 3“).
- Ergebnis und Fehler des Wiederherstellens stehen als `role="status"` bzw. `role="alert"` unter der Liste und werden angesagt.
- Die Etiketten „Aktuell“ und „Gelöscht“ sagen es in Worten, nicht nur in Farbe.

## Code { #code }

### Benutzen { #benutzen }

```tsx
import { Fassungen, GeloeschteEintraege } from '../bausteine';

// Im Editor, als letzter Bereich (in der BereichListe: ['fassungen', t('oberflaeche.fassungen.titel')], erst nach dem Anlegen):
{gespeichert && <Fassungen art="typ" eintrag={gespeichert.id} stand={gespeichert.geaendert} nachher={() => d.neuLaden()} klappe={klappe('fassungen')} />}

// Unter der Liste der Einträge:
<GeloeschteEintraege art="typ" />
```

| Angabe | Wofür |
| --- | --- |
| `art`, `eintrag` | Gegenstand (`FassungArt` aus `shared/src/fassungen.ts`) und Id bzw. Kennung des Eintrags |
| `klappe` | wie bei jedem [Bereich](bausteine-bereiche.md); ohne Sprungleiste `{ offen: true, umschalten() {}, fest: true }` |
| `stand` | ändert sich mit jedem Speichern (`geaendert`, `version` …) – dann lädt die Liste neu |
| `nachher` | nach dem Wiederherstellen: den Eintrag neu laden. Der Editor übernimmt den neuen Stand mit `useGespeichertNachziehen` (`Speicherleiste.tsx`), solange im Entwurf nichts geändert ist |
| `quelle` | woher die Fassungen kommen; Vorgabe die API. Musterseite und Tests reichen eine feste Quelle herein (`FassungenQuelle`) |

### Einen neuen Gegenstand anschließen { #neuer-gegenstand }

1. Art in `FASSUNG_ARTEN`, `FASSUNG_BEREICH` und `FASSUNG_PFAD` (`shared/src/fassungen.ts`) und im `CHECK` der Tabelle `fassungen` (Migration) ergänzen.
2. Beschreibung in `shared/src/fassungsvergleich.ts` (`beschreibeAenderungen`) – Sätze, kein JSON. Geheimnisse nie in den Stand.
3. Auf dem Server einen `Gegenstand` registrieren (`dienst.fassungen.registriere`): `stand`, `alle`, `stelleHer` über das normale Speichern, gern `hinweise` und `kontext`.
4. Nach jedem Speichern `kern.fassungen.halte(art, id)`, beim Löschen `kern.fassungen.geloescht(art, id, loesche)` – außer der Gegenstand liegt im Repo und steht in der Hülle (`server/src/fassungen/huelle.ts`).
5. Im Editor den Bereich einbauen, unter der Liste `GeloeschteEintraege`; Handbuch (Admin) nachziehen.

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/fassungen/Fassungen.tsx`, Liste: `Eintragsliste.tsx`, Aussehen: `Fassungen.module.css`
- Musterseite: `web/src/bausteine/fassungen/muster.tsx`
- Logik: `shared/src/fassungen.ts`, `shared/src/fassungsvergleich.ts`; Server: `server/src/fassungen/`
