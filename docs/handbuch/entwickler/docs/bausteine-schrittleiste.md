# Schrittleiste

`Schrittleiste` ist die Leiste über einem **Ablauf in Schritten** (#1515): je Schritt Nummer und Name, ein Haken bei erledigten Schritten, der aktuelle markiert. Einrichtungsassistent, „Paket erstellen“ und „Paket installieren“ nutzen genau diesen Baustein.

## Wofür { #wofuer }

Für einen Ablauf in mehreren Schritten, den man der Reihe nach durchgeht (Assistent). Gibt es nur einen Schritt, entfällt sie. Verschiedene Inhalte zum freien Wechseln sind [Reiter](bausteine-reiter.md).

**Regeln:**

- Ein Ablauf in Schritten nimmt diese Leiste, keine eigene. Gibt es nur einen Schritt, entfällt sie.
- Die Knöpfe stehen in der [Knopfleiste](#knopfleiste): ganz rechts der Hauptknopf, der den nächsten Schritt nennt („Weiter: Rechte“), im letzten Schritt die Handlung selbst („Installieren“), links davon „Zurück“.
- Jeder Schritt beginnt oben (`useSchrittAnfang`).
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

## Knopfleiste { #knopfleiste }

`Knopfleiste` trägt die Knöpfe eines Schritts oder eines Fensters, **immer an derselben Stelle** (#2644). Sie steht unten fest, der Inhalt rollt darüber, darunter ist nichts mehr zu sehen. Sie gilt für jedes Fenster und jeden Schritt; eine eigene Leiste baut niemand.

- **Reihenfolge:** Zurück oder Abbrechen, weitere Wege, **zuletzt der Hauptknopf** – er steht damit ganz rechts.
- **Im Fenster:** `Fenster` hat dieselbe Leiste (`knoepfe`, `hinweis`). Liegen die Knöpfe tiefer im Inhalt, etwa in einem Schritt, füllt eine `Knopfleiste` von dort den Fuß des Fensters. Auf einer Seite klebt sie unten an der Spalte.
- **Was fehlt** (`fehlt`, `bereich`): steht über den Knöpfen, mit **Dorthin** zur ersten Stelle, die in `bereich` das Merkmal `data-fehlt` trägt.
- **Zahlen:** Nennt der Knopf eine andere Zahl als die Überschrift, sagt der Hinweis darüber, warum („2 Pakete kommen dazu, weil deine Auswahl sie braucht.“).
- **Anfang:** `useSchrittAnfang(schritt)` rollt beim Wechsel nach oben und setzt den Fokus dorthin.

Kleine Rückfragen haben ihre Knöpfe im [Fenster der Rückfrage](bausteine-rueckfrage.md), Formulare, die speichern, die [Speicherleiste](bausteine-speicherleiste.md).

```tsx
const anfang = useSchrittAnfang<HTMLDivElement>(schritt);

<div ref={anfang} tabIndex={-1} className="schrittanfang">
  …
  <Knopfleiste fehlt={offen} bereich={anfang}>
    <Knopf onClick={zurueck}>Zurück</Knopf>
    <Knopf art="haupt" gesperrt={offen.length > 0} onClick={weiter}>
      Weiter: Rechte
    </Knopf>
  </Knopfleiste>
</div>
```

Ein Knopf mit `type="submit"` steht im Fenster außerhalb seines Formulars und braucht `form={id}`.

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

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/schrittleiste/Schrittleiste.tsx`; Verhalten und Aussehen kommen aus `@basis-app/ui` (`StepBar`). Die Einrichtung bekommt dieselbe Leiste mit ihrem Rahmen (`SetupFrame`), ihre Schritte stehen in `web/src/assistent/rahmen.tsx`
- Knopfleiste: `web/src/bausteine/schrittleiste/Knopfleiste.tsx`, aus `@basis-app/ui` (`StepActions`, `useStepStart`)
- Musterseite: `web/src/bausteine/schrittleiste/muster.tsx`
- Schritte von „Paket installieren“: `web/src/werkbank/paket-ablauf/schritte.ts`, Test `web/test/paket-ablauf-schritte.test.ts`
