# Schrittleiste

`Schrittleiste` ist die Leiste über einem **Ablauf in Schritten** (#1515): je Schritt Nummer und Name, ein Haken bei erledigten Schritten, der aktuelle markiert. Einrichtungsassistent, „Paket erstellen“ und „Paket installieren“ nutzen genau diesen Baustein.

![Bereich „Schrittleiste“ der Musterseite: mitten im Ablauf und am Anfang](bilder/muster-schrittleiste.png){ loading=lazy }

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

Screenreader hören an der Leiste „Schritt 2 von 3: Rechte“.

**Regeln:**

- Ein Ablauf in Schritten nimmt diese Leiste, keine eigene. Gibt es nur einen Schritt, entfällt sie.
- Die Knöpfe stehen unten an derselben Stelle: links „Zurück“, rechts der Hauptknopf, der den nächsten Schritt nennt („Weiter: Rechte“), im letzten Schritt die Handlung selbst („Installieren“).
- Nach vorn springt die Leiste nur zu Schritten, die schon zu sehen waren und vor denen nichts mehr fehlt.

## Code { #code }

- Baustein: `web/src/bausteine/schrittleiste/Schrittleiste.tsx`, Aussehen: `.assistent-schritte` in `web/src/stile/gemeinsam-seiten.css`
- Musterseite: `web/src/bausteine/schrittleiste/muster.tsx`
- Schritte von „Paket installieren“: `web/src/werkbank/paket-ablauf/schritte.ts`, Test `web/test/paket-ablauf-schritte.test.ts`
