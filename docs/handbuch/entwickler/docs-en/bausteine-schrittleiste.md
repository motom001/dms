# Step bar

`Schrittleiste` is the bar above a **flow in steps** (#1515): number and name per step, a tick on finished steps, the current one highlighted. The setup assistant, “Create package” and “Install package” all use exactly this component.

![“Step bar” section of the pattern page: in the middle of a flow and at the start](bilder/muster-schrittleiste.png){ loading=lazy }

```tsx
import { Schrittleiste } from '../bausteine';

<Schrittleiste
  schritte={['Origin', 'Permissions', 'Settings']}
  aktiv={aktiv}
  klick={(i) => (i < aktiv ? () => setAktiv(i) : null)}
  gesperrt={(i) => (i > aktiv ? t('pakete.ablauf.gesperrt', { name: schritte[aktiv] }) : null)}
/>
```

| Property | Meaning |
| --- | --- |
| `schritte` | Names of the steps, one short word each; “done” is not a step of its own |
| `aktiv` | Index of the current step (from 0), with `aria-current="step"` |
| `erledigt` | Which steps get a tick; by default all before the current one |
| `klick` | What a click on step `i` does, or `null` (not clickable). Usually finished steps lead back |
| `gesperrt` | Why step `i` is locked – shown below the bar on click (principle 6) |

Screen readers announce the bar as “Step 2 of 3: Permissions”.

**Rules:**

- A flow in steps uses this bar, never one of its own. With only one step there is no bar.
- The buttons stay at the bottom in the same place: “Back” on the left, on the right the main button naming the next step (“Next: Permissions”), in the last step the action itself (“Install”).
- Forward, the bar only jumps to steps that have already been shown and with nothing missing before them.

## Code { #code }

- Component: `web/src/bausteine/schrittleiste/Schrittleiste.tsx`, look: `.assistent-schritte` in `web/src/stile/gemeinsam-seiten.css`
- Pattern page: `web/src/bausteine/schrittleiste/muster.tsx`
- Steps of “Install package”: `web/src/werkbank/paket-ablauf/schritte.ts`, test `web/test/paket-ablauf-schritte.test.ts`
