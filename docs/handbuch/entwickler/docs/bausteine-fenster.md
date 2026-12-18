# Fenster

`Fenster` ist das große Fenster über der Seite für einen Ablauf mit Schritten und einer Entscheidung (#2213). Es ist der erste Baustein, der aus der gemeinsamen Basis kommt: Verhalten und Aussehen stehen in `@basis-app/ui` (`Dialog`, basis-app #413), Ablago gibt nur seine Texte und Farben dazu. Ein Fehler wird so einmal in basis-app behoben und erreicht alle Apps der Familie.

## Wofür { #wofuer }

| Passt | Abläufe |
| --- | --- |
| sehr gut | alle Pakete aktualisieren, aus einem Hinweis installieren, ein Paket aktualisieren oder installieren, Neuaufbau bestätigen, Demodaten |
| gut | vollständiger Export, Auskunft ausliefern, Wartung in Mengen |
| `groesse="gross"` | Mein Konto, Dokumentansicht |
| **nicht** | Wiederherstellen (läuft lange, eigene Seite), Einstellungsseiten (die haben die [Speicherleiste](bausteine-speicherleiste.md)), eine einzelne Ja/Nein-Frage (die ist eine [Rückfrage](bausteine.md)) |

Faustregel: Ein Fenster ist für etwas, das endet.

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | ✕ oben rechts schließt; die Seite darunter ist verschwommen und nicht bedienbar. |
| **Tastatur** | Esc schließt, Tab bleibt im Fenster, danach steht der Fokus wieder auf dem Knopf, der es geöffnet hat. Der Fokus beginnt beim ersten Bedienelement im Inhalt, nie beim Hauptknopf. |
| **Finger** | Am Handy füllt das Fenster den Bildschirm, die Knöpfe teilen sich die Breite; die Zurück-Taste schließt es. |

## Was es bedeutet { #bedeutung }

Oben Titel und ein Satz, was geschieht. In der Mitte die Schritte (`FensterSchritte`): erledigt mit Haken, läuft, wartet, fehlgeschlagen, und **eine Karte mit Nummer** für das, was nur die Person entscheiden kann. Gefragt wird nur, was „Was Ablago darf“ nicht schon erlaubt. Unten bleibt der Fuß stehen: ein Hinweis in eigener Zeile, darunter rechts die Knöpfe, der Hauptknopf zuletzt.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| mittel | Vorgabe | höchstens 640 px breit, mittig |
| groß | `groesse="gross"` | fast das ganze Fenster |
| nicht schließbar | ohne `schliessen` | kein ✕, Esc tut nichts – nur solange etwas läuft |
| eigene Adresse | `adresse` | die Adresszeile zeigt sie, solange es offen ist |
| Schritt | `FensterSchritt zustand=…` | `fertig`, `laeuft`, `wartet`, `fehler`; `frage` als Karte mit Nummer |

![Das Fenster offen über der Musterseite](bilder/muster-fenster.png){ loading=lazy }

![Das Fenster dunkel](bilder/muster-fenster-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

Ein modales `<dialog>`, benannt nach dem Titel und beschrieben vom Satz darunter. Das ✕ heißt „Schließen“. Jeder Schritt sagt seinen Zustand auch in Worten (für Screenreader). Bewegung (der drehende Schritt) hält bei „Bewegung reduzieren“ an.

## Code { #code }

```tsx
import { Fenster, FensterSchritt, FensterSchritte, Knopf } from '../bausteine';

{offen && (
  <Fenster
    titel={t('…titel', { anzahl: 14 })}
    einleitung={t('…einleitung')}
    schliessen={() => setOffen(false)}
    hinweis={t('…hinweis')}
    knoepfe={<>
      <Knopf onClick={() => setOffen(false)}>{t('…abbrechen')}</Knopf>
      <Knopf art="haupt" onClick={los}>{t('…los')}</Knopf>
    </>}
  >
    <FensterSchritte>
      <FensterSchritt zustand="fertig" titel={t('…ohne-rueckfrage', { anzahl: 13 })} />
      <FensterSchritt zustand="frage" nr={1} titel={t('…zustimmung')}>…</FensterSchritt>
    </FensterSchritte>
  </Fenster>
)}
```

Nur einhängen, solange es offen ist: Es öffnet sich beim Einhängen und schließt sich beim Aushängen.

| Eigenschaft | Bedeutung |
| --- | --- |
| `titel`, `einleitung` | Kopf des Fensters |
| `schliessen` | ✕, Esc und Zurück; weglassen, solange etwas läuft |
| `groesse` | `mittel` (Vorgabe) oder `gross` |
| `hinweis`, `knoepfe` | Fuß: eine Zeile, dann die Knöpfe, Hauptknopf zuletzt |
| `adresse`, `verlauf` | eigene Adresse; ob die Zurück-Taste schließt (Vorgabe: ja) |

## Bausteine aus basis-app einbinden { #basis-app }

`@basis-app/ui` ist eine Abhängigkeit von `web` mit fester Version. Das Aussehen kommt aus dem Paket (`@import '@basis-app/ui/dialog.css'` in `web/src/stile/index.css`); davor ordnet `web/src/stile/basis-app.css` die Farben von basis-app (`--ba-*`) Ablagos Tokens zu, nur mit `var(--…)`, damit hell, dunkel und jedes Design stimmen. Ein Baustein aus basis-app bekommt in `web/src/bausteine` einen Ordner, der ihn mit Ablagos Namen und Texten weiterreicht – kein kopierter Code. Was in basis-app fehlt, wird dort ergänzt, nicht hier.
