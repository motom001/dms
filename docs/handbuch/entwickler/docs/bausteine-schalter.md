# Schalter

`Schalter` ist der Baustein für alles, was **an oder aus** ist – eine Funktion, ein Dienst, eine Automatisierung (#1188). Überall derselbe Schiebeschalter, daneben die Beschriftung **ohne Verb** („WebDAV-Laufwerk“, „Eingangsordner“) und der Zustand als Wort („An“/„Aus“), damit er nicht nur an der Farbe hängt.

## Wofür { #wofuer }

Für etwas, das läuft oder nicht läuft. Für eine Auswahl oder Option bleibt der Haken ([Feld](bausteine-feld.md), `HakenFeld`).

### Schalter oder Haken? { #regel }

| | Wofür | Beispiele |
| --- | --- | --- |
| **Schalter** (`Schalter`) | etwas ist an oder aus | WebDAV-Laufwerk, Eingangsordner, E-Mail-Versand, Automatischer Abruf eines Postfachs, Automatische Sicherung, Automatisierungen und Ablaufvorlagen, Expertenmodus |
| **Haken** (`HakenFeld`) | eine Auswahl oder Option | „Nur lesend“, „auch beruflich genutzt“, „Original-Mail als .eml ablegen“, Bestätigungen („Ich habe … gesichert“) |

**Passende Muster im Musterkatalog:** [A7 Schalter oder Haken](https://help.ablago.app/grundsaetze/musterkatalog/#a7), [C5 Speichern über die Speicherleiste](https://help.ablago.app/grundsaetze/musterkatalog/#c5) (nicht gemischt mit Sofort-Schaltern), [C9 Ein Zustand an genau einer Stelle](https://help.ablago.app/grundsaetze/musterkatalog/#c9).

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Ein Klick auf den Schalter **oder seine Beschriftung** schaltet um. Beim Darüberfahren bekommt die Spur einen zarten Ring. |
| **Tastatur** | Tab erreicht den Schalter; Leertaste und Enter schalten. |
| **Finger** | Der Schalter ist mindestens 44 px hoch, die Beschriftung schaltet mit ([Am Handy](bausteine.md#handy)). |

Ein Schalter wirkt entweder **mit dem Speichern** (Teil eines Formulars) oder **sofort** (`setze` liefert ein Promise): Dann ist er beschäftigt, bis der Server geantwortet hat, und ein Fehler steht darunter.

## Was es bedeutet { #bedeutung }

**Grün und „An“** heißt: Es läuft. **Grau und „Aus“** heißt: Es läuft nicht. An ist Grün, weil Grün ein Zustand ist ([Leitsatz 2](bausteine.md#leitsaetze)); aus ist der Rand der Eingaben (3:1). Die Beschriftung nennt, *was* an oder aus ist, nie ein Verb („Einschalten“).

**Keine doppelte Zustandsanzeige:** Wo oben ein Schalter steht, wiederholt „Stand“ den Zustand nicht („Zustand: eingeschaltet“ fällt weg). Stand zeigt nur, was der Schalter nicht zeigt – seit wann, letzte Nutzung, Fehler.

## Zustände { #zustaende }

| Zustand | So entsteht er | So sieht er aus |
| --- | --- | --- |
| an | `an` | Spur grün (`--gruen`), Griff rechts, „An“ |
| aus | `an={false}` | Spur in `--rand-eingabe`, Griff links, „Aus“ |
| Maus darüber | – | zarter Ring um die Spur (`--akzent-zart`) |
| Tastaturfokus | – | Ring 2 px in `--akzent` um Schalter und Beschriftung |
| beschäftigt | `setze` liefert ein Promise, das noch läuft | Mauszeiger „läuft“, `aria-busy`; ein zweiter Klick wirkt nicht |
| Fehler | das Promise scheitert | Meldung in `--schlecht` unter dem Schalter |
| gesperrt | `gesperrt` | blass, nicht schaltbar |

![Bereich „Schalter“ der Musterseite: an, aus, gesperrt, Maus darüber, Fokus, Regel, Ausprobieren](bilder/muster-schalter.png){ loading=lazy }

![Bereich „Schalter“ dunkel](bilder/muster-schalter-dunkel.png){ loading=lazy }

## Barrierefreiheit { #barrierefreiheit }

`<button role="switch" aria-checked>`: Screenreader sagen „Schalter, WebDAV-Laufwerk, an“. Das Wort „An/Aus“ daneben ist `aria-hidden` (der Zustand steckt in `aria-checked`). Der Hinweis und ein Fehler sind über `aria-describedby` verknüpft, beschäftigt über `aria-busy`. An ist Grün, aus ist der Rand der Eingaben (3:1). Am Handy ist der Schalter mindestens 44 px hoch. Tastatur: Leertaste und Enter schalten.

## Code { #code }

```tsx
import { Schalter } from '../bausteine';

// Teil eines Formulars: wirkt mit dem Speichern.
<Schalter id="webdav-aktiv" an={e.aktiv} setze={(an) => setE({ ...e, aktiv: an })} beschriftung={t('werkbank.webdav.schalter')}
  hinweis={t('…ausgeschaltet-antwortet-mit-nicht')} />

// Sofort wirksam: setze liefert ein Promise – solange es läuft, ist der Schalter beschäftigt; ein Fehler steht darunter.
<Schalter an={s.unscharf} beschriftung={t('suche.werkbank.unscharf.schalter')} setze={(an) => api.sucheSetze({ unscharf: an })} />
```

| Eigenschaft | Bedeutung |
| --- | --- |
| `an`, `setze` | Zustand und Umschalten; `setze` darf ein Promise liefern |
| `beschriftung` | was an oder aus ist, ohne Verb; Name für Screenreader |
| `hinweis` | Erklärung darunter (z. B. was „aus“ bedeutet), über `aria-describedby` verknüpft |
| `beschriftungVerbergen` | Beschriftung nur für Screenreader – wenn sie schon daneben steht (Kopf einer Automatisierung) |
| `gesperrt`, `id`, `className` | gesperrt (blass); feste `id`; zusätzliche Klasse |

### Umgestellt (#1188) { #umgestellt }

WebDAV-Laufwerk (ohne „Zustand“ unter Stand), Eingangsordner, E-Mail-Versand, Postfach (Automatischer Abruf), Automatische Sicherung und wöchentliche Probe, Neue PDFs automatisch verkleinern, „Übersetzung anzeigen“ für alle, „Meine Daten exportieren“ für alle Benutzer, Ähnliche Schreibweisen (Suche), Anmeldung über einen Anbieter (OIDC), Expertenmodus, Automatisierungen (vorher eigener Schalter in `Automatisierungen.tsx`) und Ablaufvorlagen (vorher Knopf „Einschalten/Ausschalten“).

### Dateien und Tests { #dateien }

- Baustein: `web/src/bausteine/schalter/Schalter.tsx`, Aussehen: `Schalter.module.css`
- Musterseite: `web/src/bausteine/schalter/muster.tsx`
- Test: `web/test/baustein-schalter.test.ts` (Baustein und die umgestellten Stellen)
