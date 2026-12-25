# Suche

Der Baustein **Suche** (#978, #994) ist das eine Suchfeld aller Listen – in den Trefferlisten der Ablage wie in der Mitte der Werkbank. Dazu gehört das Muster **„Liste in der Mitte: Suchfeld oben, Filter darunter“**: Suchfeld, darunter die Filter der Liste, darunter die Trefferzahl; jeder Treffer zeigt, wo er gefunden wurde. Oben in der Kopfzeile steht das Suchfeld `KopfSuche`.

## Wofür { #wofuer }

Für jede Liste, in der man etwas sucht, und für das Suchfeld der Kopfzeile. Eine Auswahl aus Vorschlägen beim Tippen ist eine [Mehrfachauswahl](bausteine-mehrfachauswahl.md); ein Eingabefeld mit Beschriftung im Formular ein [Feld](bausteine-feld.md).

| Teil | Wofür |
| --- | --- |
| `Suchfeld` | Das Feld selbst, aus `@basis-app/ui` (`SearchField`): Lupe, Platzhalter, „×“ zum Leeren (nur mit Inhalt), **Esc** leert ebenfalls (auch auf dem „×“), `onEnter` für eigene Wege (Archivnummer in der Ablage). Die `beschriftung` ist der Name für Bildschirmleser, sichtbar steht der `platzhalter`. Ohne Vorschläge des Browsers und Rechtschreibprüfung, die Bildschirmtastatur zeigt „Suchen“; `feldRef` gibt Zugriff auf die Eingabe (z. B. Fokus nach dem Umschalten auf der Startseite, #1002). |
| `ListenSuche` | Das Muster: Suchregion (`role="search"`) mit `Suchfeld`, den `filter` darunter (Gruppe „Filter“) und der Trefferzahl (`aria-live`): „12 Treffer“, solange Suche oder ein Filter aktiv ist (`aktiv`), sonst `anzahl` („30 Mappentypen“). Am Handy bleibt die Region beim Rollen oben. |
| `FilterHaken` | Ein Haken unter dem Suchfeld, z. B. „Nur offene zeigen“, „Erledigte zeigen“. |
| `PaketFilter` | Auswahl „Paket“: *Alle*, *Eigene (ohne Paket)*, die Pakete der Liste. Eingebaute Einträge bekommen als Herkunft `EINGEBAUT` (`shared/src/listensuche.ts`), `paketWahl` nennt sie „Ablago (eingebaut)“. Ohne Pakete in der Liste gibt es ihn nicht; `beschriftung` z. B. „Herkunft“. |
| `KeineTreffer` | Leerer Zustand, wenn Suche oder Filter alles ausblenden: Satz und Knopf „Suche und Filter zurücksetzen“ (beides anpassbar, z. B. „Keine offenen Auskünfte. Alle zeigen“). |
| `Hervorgehoben`, `Fundstellen` | Name mit hervorgehobenem Suchwort; darunter die ersten zwei Fundstellen („Feld „Kündigen bis“ · Hilfetext: … **kündigen** …“), dann „+ 3 weitere“. |
| `useListenSuche(eintraege, { quellen, herkunft?, varianten? })` | Zustand von Eingabe und Paketfilter, die passenden Einträge mit Fundstellen, `paketeDa`/`eigeneDa` für den Filter, `zuruecksetzen()`. |
| `KopfSuche` | Das Suchfeld oben in der Kopfzeile, siehe [unten](#kopfsuche). |

**Passende Muster im Musterkatalog:** [C16 Liste in der Mitte: Suchfeld oben, Filter darunter](https://help.ablago.app/grundsaetze/musterkatalog/#c16), [C1 Dreiteilung links · Mitte · rechts](https://help.ablago.app/grundsaetze/musterkatalog/#c1), [D1 Einzahl und Mehrzahl](https://help.ablago.app/grundsaetze/musterkatalog/#d1) (Trefferzahl).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ins Feld klicken und tippen – gesucht wird beim Tippen, ohne Knopf „Suchen“. Das „×“ leert das Feld. Filter darunter (Haken, Auswahl „Paket“) grenzen weiter ein. Ohne Treffer setzt „Suche und Filter zurücksetzen“ alles zurück. |
| **Tastatur** | Tab erreicht das Feld, danach die Filter. **Esc** leert das Feld; Enter führt einen eigenen Weg aus, wo es einen gibt (`onEnter`, z. B. Archivnummer). In der Kopfzeile springt die Taste **„/“** ins Suchfeld. |
| **Finger** | Das Feld ist so hoch wie ein [Feld](bausteine-feld.md), das „×“ ein Knopf nur mit Symbol, Auswahl „Paket“ und Haken sind mindestens 44 px hoch ([Am Handy](bausteine.md#handy)). Die Bildschirmtastatur zeigt „Suchen“. Beim Rollen bleibt die Suche oben. |

## Was es bedeutet { #bedeutung }

Unter dem Feld steht immer, **wie viele es sind**: ohne Suche die Menge („30 Mappentypen“), mit Suche oder Filter die Treffer („12 Treffer“). **Hervorgehoben** ist, was zum Suchwort passt, und darunter steht, **wo** es gefunden wurde. Ohne Treffer sagt ein Satz, dass nichts passt, und bietet den Weg zurück an.

Gesucht wird beim Tippen im Browser, in dem, was die Seite ohnehin geladen hat – ohne Anfrage an den Server. Die Logik steht ohne Oberfläche in `shared/src/listensuche.ts` (`durchsuche`, `ausschnitt`, `herkunftPasst`): ohne Groß- und Kleinschreibung, Akzente und mit Umlaut-Varianten (ü = u = ue, ß = ss); mehrere Wörter müssen alle vorkommen, jedes in irgendeiner Quelle des Eintrags.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| leer | kein Suchwort | Lupe, Platzhalter, darunter die Menge |
| gefüllt | Suchwort | „×“ zum Leeren, Trefferzahl, Treffer mit Fundstellen |
| Tastaturfokus | – | Ring 2 px in `--akzent` |
| mit Filtern | `filter` | Haken und Auswahl „Paket“ unter dem Feld |
| ohne Treffer | Suche oder Filter blenden alles aus | `KeineTreffer`: Satz und „Suche und Filter zurücksetzen“ |
| Kopfzeile ohne Bereich | `KopfSuche` | Feld mit Hinweis `/` |
| Kopfzeile mit Bereich | `bereich`, `suchenIn` | Chip „in: Verträge ×“ und „Suchen in ▾“ im Feld |

![Bereich „Suche“ der Musterseite: Kopfzeile ohne und mit Bereich, leer, gefüllt, Liste mit Filtern, ohne Treffer](bilder/muster-suche.png){ loading=lazy }

![Bereich „Suche“ dunkel](bilder/muster-suche-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

- Das Suchfeld hat einen Namen für Bildschirmleser (`beschriftung`); der Platzhalter allein ist kein Name.
- `ListenSuche` und `KopfSuche` sind eine Suchregion (`role="search"`); die Filter sind eine Gruppe „Filter“.
- Die Trefferzahl wird angesagt (`aria-live`), ohne den Fokus zu verlassen.
- Das „×“ ist ein `Knopf` nur mit Symbol und Namen.
- „Suchen in ▾“ ist eine aufklappende Gruppe mit Haken und Links, kein ARIA-Menü; Esc oder ein Klick daneben klappt zu.

## Code { #code }

```tsx
import { Fundstellen, Hervorgehoben, KeineTreffer, ListenSuche, PaketFilter, useListenSuche } from '../bausteine';

const z = useListenSuche(liste, {
  // Worin gesucht wird: der Name (titel) und die Fundquellen mit fertig übersetztem Bereich.
  quellen: (k) => [{ wo: '', text: k.name, titel: true }, { wo: t('…muster'), text: k.muster }],
  herkunft: (k) => paketVon(k), // Paket-Id oder null; ohne Angabe kein Paketfilter
});

<ListenSuche wert={z.eingabe} setze={z.setEingabe} beschriftung={t('…durchsuchen')} platzhalter={t('…suchen-in')}
  treffer={z.treffer.length} aktiv={z.aktiv} anzahl={t('…anzahl', { anzahl: liste.length })}
  filter={<PaketFilter wert={z.paket} setze={z.setPaket} pakete={paketWahl(z.paketeDa, pakete)} eigene={z.eigeneDa} />} />
{!z.treffer.length ? <KeineTreffer zuruecksetzen={z.zuruecksetzen} /> : z.treffer.map(({ eintrag, titel, funde }) => (
  <Link …><span className="titel"><Hervorgehoben teile={titel} text={eintrag.name} /></span><Fundstellen funde={funde} /></Link>
))}
```

- **Eigene Filter** einer Liste (z. B. „Nur offene zeigen“) filtert die Seite vor `useListenSuche` und rechnet sie bei `aktiv` dazu.
- **Worin die Werkbank-Listen suchen** (Mappentypen, Ansichten, Nummernkreise) steht in `web/src/werkbank/listensuche.ts`, ebenso, aus welchem Paket ein Eintrag stammt.
- **Varianten** (`varianten: (wort) => string[]`) geben je Suchwort weitere Wörter dazu – vorgesehen für die gleichbedeutenden Wörter (#992); markiert wird jede gefundene Form.
- **Am Handy** ist die Auswahl „Paket“ und jeder Haken mindestens 44 px hoch ([Am Handy](bausteine.md#handy)); das „×“ ist ein `Knopf` nur mit Symbol.

### Suchfeld in der Kopfzeile (`KopfSuche`) { #kopfsuche }

`KopfSuche` (#1218, [Musterkatalog C16](https://help.ablago.app/grundsaetze/musterkatalog/#c16)) ist das Suchfeld oben in der Kopfzeile, auf jeder Seite gleich. Die Ablage setzt es in `web/src/ablage/SucheOben.tsx` ein; die Werkbank füllt denselben Platz mit ihrer ausführlichen Suche (#2409, `web/src/werkbank/suche/Detailsuche.tsx`).

| Eigenschaft | Wofür |
| --- | --- |
| `wert`, `setze`, `beschriftung`, `platzhalter` | wie beim `Suchfeld`; die Beschriftung ist auch der Name der Suchregion (`role="search"`). |
| `onEnter` | Enter im Feld – in der Ablage: Archivnummer, sonst erweiterte Suche mit dem Begriff im Volltext. |
| `bereich` | Chip im Feld, z. B. „in: Verträge ×“. „×“ oder die **Rücktaste** im leeren Feld ruft `weg()`. |
| `suchenIn` | „Suchen in ▾“ rechts im Feld: klappt darunter Haken und Links auf (Gruppe, kein ARIA-Menü); Esc oder ein Klick daneben klappt zu. |
| `tastenkuerzel` | Taste **„/“** springt ins Feld (Vorgabe an) – nicht aus Eingabefeldern und nicht bei offenem Dialog. Im leeren Feld steht der Hinweis `/`. |
| `darunter` | Fenster unter der Kopfzeile, z. B. mit eigenen Treffern (#2409); `null` = zu. Bis 767 px über die volle Breite. |
| `kombi` | Gehört eine Trefferliste zum Feld: ihre Id, ob sie zu sehen ist, und der gewählte Treffer. Das Feld ist dann eine `combobox`, der Fokus bleibt darin. |
| `onTaste`, `onFokus`, `onDaneben` | Pfeile, Enter und Esc vor allem anderen (`true` = behandelt); Fokus im Feld; Klick oder Tab hinaus. |

- **Esc** leert das Feld; ist es leer und am Handy aufgeklappt, klappt es zu.
- **Am Handy** (bis 600 px) steht nur die Lupe (44 px). Sie klappt das Feld über die ganze Kopfzeile auf, mit Chip und „Suchen in“; „Suche schließen“ leert und schließt. Mit Text bleibt es offen.
- **Bereich und Liste** teilen sich in der Ablage einen Stand (`web/src/ablage/kopfsuche.ts`): Eine Liste meldet sich mit `useSucheImBereich({ schluessel, name, typ })` an und bekommt den Suchtext zurück – leer, sobald der Bereich weggenommen ist.
- Die Musterseite zeigt das Feld ohne Bereich und in einer Ansicht mit Chip und „Suchen in ▾“.

```tsx
<KopfSuche wert={text} setze={setText} beschriftung={t('…')} platzhalter={t('…')} onEnter={zurSuche}
  bereich={{ text: t('ablage.kopfsuche.chip', { name }), weg: bereichWeg }}
  suchenIn={{ text: t('ablage.kopfsuche.suchen-in'), inhalt: <>{/* HakenFeld …, Link „Mehr Filter …“ */}</> }} />
```

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/suche/Suche.tsx`, `KopfSuche.tsx`, Aussehen: `Suche.module.css`, `KopfSuche.module.css`; Logik ohne Oberfläche: `shared/src/listensuche.ts`
- Musterseite: `web/src/bausteine/suche/muster.tsx` – Bereich **Suche**: leer, gefüllt, als Liste mit Filtern zum Ausprobieren, ohne Treffer, dazu die Kopfzeile ohne und mit Bereich
- Tests: `web/test/listensuche.test.ts`, `web/test/baustein-kopfsuche.test.ts`
