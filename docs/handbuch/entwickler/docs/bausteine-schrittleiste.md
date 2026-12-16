# Schrittleiste

`Schrittleiste` ist die Leiste über einem **Ablauf in Schritten** (#1515): je Schritt Nummer und Name, ein Haken bei erledigten Schritten, der aktuelle markiert. Einrichtungsassistent, „Paket erstellen“ und „Paket installieren“ nutzen genau diesen Baustein.

## Wofür { #wofuer }

Für einen Ablauf in mehreren Schritten, den man der Reihe nach durchgeht (Assistent). Gibt es nur einen Schritt, entfällt sie. Verschiedene Inhalte zum freien Wechseln sind [Reiter](bausteine-reiter.md).

**Regeln:**

- Ein Ablauf in Schritten nimmt diese Leiste, keine eigene. Gibt es nur einen Schritt, entfällt sie.
- Die Knöpfe stehen unten an derselben Stelle: links „Zurück“, rechts der Hauptknopf, der den nächsten Schritt nennt („Weiter: Rechte“), im letzten Schritt die Handlung selbst („Installieren“).
- Nach vorn springt die Leiste nur zu Schritten, die schon zu sehen waren und vor denen nichts mehr fehlt.

**Passende Muster im Musterkatalog:** [C3 Assistenten Schritt für Schritt mit Zurück](https://help.ablago.app/grundsaetze/musterkatalog/#c3), [C12 Hauptknopf unten](https://help.ablago.app/grundsaetze/musterkatalog/#c12), [C14 Knopfarten (Leitsatz 6: gesperrt mit Grund)](https://help.ablago.app/grundsaetze/musterkatalog/#c14).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf einen erledigten Schritt führt dorthin zurück (`klick`). Ein Klick auf einen gesperrten Schritt zeigt den Grund unter der Leiste. Vorwärts geht es mit dem Hauptknopf unten („Weiter: Rechte“). |
| **Tastatur** | Tab erreicht die anklickbaren und gesperrten Schritte als Knöpfe; Enter oder Leertaste lösen aus. Nicht anklickbare Schritte sind kein Halt. |
| **Finger** | Anklickbare Schritte haben die Tippfläche eines [Knopfs](bausteine-knopf.md). |

## Was es bedeutet { #bedeutung }

**Haken** – dieser Schritt ist erledigt. **Markiert** – hier bist du gerade. **Nummer ohne Haken** – kommt noch. Ein gesperrter Schritt sagt auf Klick, warum es dort noch nicht weitergeht (Leitsatz 6). „Fertig“ ist kein eigener Schritt.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| aktuell | `aktiv` | markiert, `aria-current="step"` |
| erledigt | `erledigt` (ohne Angabe alle vor dem aktuellen) | Haken statt Nummer |
| anklickbar | `klick(i)` liefert eine Handlung | als Knopf, führt zum Schritt |
| gesperrt | `gesperrt(i)` liefert einen Grund | auf Klick der Grund unter der Leiste |
| am Anfang | `aktiv={0}` | erster Schritt markiert, keiner erledigt |

![Bereich „Schrittleiste“ der Musterseite: mitten im Ablauf und am Anfang](bilder/muster-schrittleiste.png){ loading=lazy }

![Bereich „Schrittleiste“ dunkel](bilder/muster-schrittleiste-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Screenreader hören an der Leiste „Schritt 2 von 3: Rechte“. Der aktuelle Schritt trägt `aria-current="step"`; die Nummern sind nur Schmuck (`aria-hidden`). Der Grund eines gesperrten Schritts erscheint als `role="status"` unter der Leiste und wird angesagt.

## Code { #code }

```tsx
import { Schrittleiste } from '../bausteine';

<Schrittleiste
  schritte={['Herkunft', 'Rechte', 'Einstellungen']}
  aktiv={aktiv}
  klick={(i) => (i < aktiv ? () => setAktiv(i) : null)}
  gesperrt={(i) => (i > aktiv ? t('pakete.ablauf.gesperrt', { name: schritte[aktiv] }) : null)}
/>
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `schritte` | Namen der Schritte, je ein kurzes Wort; „fertig“ ist kein eigener Schritt |
| `aktiv` | Nummer des aktuellen Schritts (ab 0), mit `aria-current="step"` |
| `erledigt` | Welche Schritte einen Haken bekommen; ohne Angabe alle vor dem aktuellen |
| `klick` | Was ein Klick auf Schritt `i` tut, oder `null` (nicht anklickbar). Üblich: erledigte Schritte führen zurück |
| `gesperrt` | Grund, warum Schritt `i` gesperrt ist – erscheint auf Klick unter der Leiste (Leitsatz 6) |
| `ausgelassen` | Schritt `i` kommt in diesem Ablauf nicht vor (#1996): Er fehlt in der Leiste, in den Nummern und in „Schritt x von y“. Die Einrichtung lässt so „Code“ und „Datenbank“ weg, wenn sie nicht gezeigt werden |

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/schrittleiste/Schrittleiste.tsx`, Aussehen: `.assistent-schritte` in `web/src/stile/gemeinsam-seiten.css`
- Musterseite: `web/src/bausteine/schrittleiste/muster.tsx`
- Schritte von „Paket installieren“: `web/src/werkbank/paket-ablauf/schritte.ts`, Test `web/test/paket-ablauf-schritte.test.ts`
