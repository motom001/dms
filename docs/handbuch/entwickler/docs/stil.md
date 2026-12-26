# Stil und Abhängigkeiten

Zwei Werkzeuge prüfen den Code, bevor er nach `main` kommt (#899): **OXLint** (seit #1844, vorher ESLint) für typische Programmierfehler und zu große Funktionen, **dependency-cruiser** für die Richtung der Importe zwischen Server, Oberfläche und gemeinsamem Code. Beide laufen in der CI im Job **stil**, parallel zu den Tests, und beide kennen den **Bestand**: Was beim Einführen schon gegen eine Regel verstieß, steht in einer Liste und meldet sich nicht. Neuer Code ist dagegen voll streng – jeder Verstoß ist ein Fehler.

## Befehle { #befehle }

| Befehl | Was |
| --- | --- |
| `npm run format` | alle Dateien [formatieren](#formatierung) (Prettier; zwei Durchgänge, weil Prettier lange Methodenketten manchmal erst im zweiten fertig umbricht; zusammen gut zwei Minuten) |
| `npm run format:pruefen` | nur prüfen, ob alles formatiert ist – genau die Prüfung der CI |
| `npm run lint` | OXLint über Server, Tests, Oberfläche, `shared` und Werkzeuge (mit Typinformation, rund zehn Sekunden), Bestand abgezogen; nur Fehler |
| `npm run lint:hinweise` | dazu die Hinweise (Komplexität über 15) |
| `node .github/werkzeuge/lint.mjs server/src/dienst/dienst.ts` | nur einzelne Dateien |
| `npm run lint:abh` | Abhängigkeiten prüfen (dependency-cruiser, wenige Sekunden) |
| `npm run lint:zaehlen` | Bestandslisten gegen `main` zählen – genau die Prüfung der CI |
| `npm run lint:umtragen` | nach einem Umzug: Bestand neu schreiben, Verwaistes streichen, dann zählen |
| `npm run lint:aufraeumen` | Einträge ohne Fund streichen ([Aufräumen](#aufraeumen)) |
| `npm run lint:farben` | [keine festen Farben](#farben) außerhalb von `tokens.css` |
| `npm run lint:klassen` | [jede Klasse einmal und beim Besitzer](#klassen), keine ungenutzten Klassen, `z-index` nur als Stufe |
| `npm run lint:seiten` | [Anfang und Ende statt links und rechts](#anfang-ende) in neuer Gestaltung |
| `npm run lint:tot` | [toter Code](#toter-code): ungenutzte Dateien, Exporte und Abhängigkeiten (knip, wenige Sekunden) |
| `node .github/werkzeuge/fachordner-pruefen.mjs` | jeder Fachordner mit `*.dienst.ts` hat `index.ts` und `README.md` (#1072) |
| `npm run abhaengigkeitsbild` | [Abhängigkeitsbild](#abhaengigkeitsbild) neu erzeugen |

Die Werkzeuge sind feste Versionen (ohne `^`) unter `devDependencies` im Wurzelordner und kommen nicht ins Image: Dort installiert `npm ci --omit=dev --workspace server` nur die Laufzeit-Pakete des Servers.

## Formatierung { #formatierung }

Wie der Code aussieht – Einrückung, Umbrüche, Anführungszeichen, Kommas –, entscheidet **Prettier** (#1280), nicht der Autor. Reviews drehen sich so um den Inhalt. Prettier ist eine feste Version unter `devDependencies`; die CI prüft im Job **stil** mit `npm run format:pruefen`, ob jede Datei so aussieht, wie Prettier sie schreibt.

- **Einstellungen** in `.prettierrc.json`: Zeilenlänge 140, Einrückung 2 Leerzeichen, einfache Anführungszeichen (in JSX doppelte), Semikolons, Komma nach dem letzten Eintrag mehrzeiliger Listen. Vorlagen-Texte (`` `…` ``) bleiben unangetastet, auch eingebettetes CSS oder HTML.
- **Ausnahmen** in `.prettierignore`: Markdown, YAML, HTML und CSS (CSS bleibt bei „eine Regel je Zeile“, weil die [Farbprüfung](#farben) zeilenweise arbeitet), `package-lock.json`, erzeugte Dateien wie die Bestandslisten und Test-Fixtures, deren Bytes zählen (Signaturen, Prüfsummen, rohe PDF-Körper). Neue Fixtures dieser Art dort eintragen.
- **Sprachdateien** formatiert Prettier mit; `shared/test/sprachdateien-format.test.ts` stellt sicher, dass dabei jeder Wert gleich bleibt.
- **Editor**: In VS Code die Erweiterung *Prettier – Code formatter* (`esbenp.prettier-vscode`) mit `"editor.formatOnSave": true` und `"prettier.requireConfig": true`; sie nimmt das Prettier aus `node_modules`. In JetBrains-IDEs unter *Languages & Frameworks → Prettier* „Automatic Prettier configuration“ und „Run on save“. Ohne Editor-Anbindung vor dem Commit `npm run format`.
- **`git blame`**: Der eine Commit, der alles formatiert hat, steht in `.git-blame-ignore-revs` (Abschnitt „Formatierer“). GitHub überspringt ihn von selbst, lokal einmal `git config blame.ignoreRevsFile .git-blame-ignore-revs`.
- **Nachprüfbar**: Ein Formatier-Commit enthält nur die Ausgabe von Prettier. `bash .github/werkzeuge/formatierung-nachpruefen.sh <commit>` lässt Prettier auf dem Stand davor laufen und vergleicht – der Unterschied muss leer sein. Die CI macht das für jeden neuen Eintrag im Abschnitt „Formatierer“ (Bedingung aus der Sicherheitsdurchsicht). Ein späterer Formatier-Commit (etwa nach einem Update von Prettier) kommt genauso in diesen Abschnitt.

## Regeln und Werte { #regeln }

Die Einstellungen stehen in `oxlint.config.ts`. Grundlage sind die Regeln, die vorher als `recommended` von ESLint und `typescript-eslint` galten – mit denselben Namen, so bleiben Bestand und Ausnahmen im Code gleich. OXLint bringt die Typinformation selbst mit (`oxlint-tsgolint`, TypeScript 7). Dazu kommen:

| Regel | Wert | Ziel |
| --- | --- | --- |
| `max-params` | 5 | 4 |
| `complexity` | 20 (Fehler) | 10 |
| `ablago/komplexitaet-hinweis` | 15 (nur Warnung) | – |
| `max-lines-per-function` | 105; in `*.tsx` 260; in `*.routen.ts` je Handler 105 | – |
| `max-lines` | 700 je Datei | – |
| `max-depth` | 4 | – |
| `@typescript-eslint/no-floating-promises` | an | – |
| `@typescript-eslint/no-misused-promises` | an | – |
| `@typescript-eslint/no-explicit-any` | an | – |
| `@typescript-eslint/no-unused-vars` | an; ungenutzt erlaubt nur mit `_` (siehe unten), ohne Bestand | – |
| `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps` | an (Oberfläche) | – |
| `ablago/bausteine` | an (`web/src/**/*.tsx` außer `web/src/bausteine/`) | – |
| `ablago/knopf-farben` | an (`web/src/**/*.tsx`) | – |
| `ablago/gemerkte-formate` | an (`server/src/`, `shared/src/` außer `shared/src/region.ts`) | – |
| `ablago/ausnahme-begruenden` | an: Ausnahmen im Code mit Regel und Grund | – |

Längen zählen ohne Leerzeilen und Kommentare – Erklärungen im Code sollen nichts kosten.

- **Zwei Schwellen für die Komplexität:** Eine Regel hat nur eine Stufe. `complexity` steht in `oxlint.config.ts` auf 15; `.github/werkzeuge/lint.mjs` macht aus jedem Fund einen Hinweis (`ablago/komplexitaet-hinweis`) und aus einem über 20 zusätzlich einen Fehler (`complexity`). Die CI zeigt die Hinweise nur für die Dateien, die ein Pull Request ändert, als Anmerkung an der Zeile. Lokal zeigt `npm run lint` nur Fehler; die Hinweise zeigt `npm run lint:hinweise` (#1779).
- **Eigene Regeln** stehen in `.github/werkzeuge/lint-ablago.mjs`, ein JS-Plugin für OXLint mit der Schnittstelle von ESLint; Tests in `lint-ablago.test.mjs`. JS-Plugins sind bei OXLint noch als Alpha gekennzeichnet; unsere Regeln brauchen keine Typinformation und laufen damit.
- **Routendateien (`*.routen.ts`, #960):** Gemessen wird jeder Handler für sich. Ausgenommen ist nur die äußere Registrierfunktion – eine exportierte Funktion auf oberster Ebene, die die Handler einträgt. Stehen die Routen als Liste auf Modulebene, zählt ohnehin jeder Handler einzeln.
- **Tests (`server/test/`, `web/test/`, `shared/test/`):** ohne `max-lines` und `max-lines-per-function`, sonst dieselben Regeln. `test()`, `describe()` und `it()` aus `node:test` gelten nicht als „nicht abgewartet“.
- **Werkzeug-Skripte** (`.github/werkzeuge/*.mjs`, `server/test/*.mjs`, `web/test/*.mjs`, `web/rauchtest/**/*.mjs`): nur die Grundregeln (`recommended` von ESLint), ohne Typinformation; die Rauchtests zusätzlich mit `max-lines` 700 je Datei (#1234). Für die Gestaltung begrenzt `npm run lint:farben` jede CSS-Datei unter `web/src/` auf 400 Zeilen, ebenfalls ohne Leerzeilen und Kommentare.
- **Bausteine (`ablago/bausteine`, #968):** In der Oberfläche ist ein rohes `<button>` ein Fehler – dafür gibt es `Knopf`. `<input>`, `<select>` und `<textarea>` sind es, wenn sie nicht in `Feld`, `HakenFeld` oder `FeldGruppe` stehen. Ausgenommen sind unsichtbare Eingaben (`type="hidden"`, `type="file"`) und die Bausteine selbst unter `web/src/bausteine/`. Für Fälle, die die Bausteine bewusst nicht abdecken (Suchfeld ohne sichtbare Beschriftung, Eingabe in einer Tabellenzelle, siehe [Feld](bausteine-feld.md#wann)), gilt eine Ausnahme mit Begründung im Code. Der Bestand beim Einschalten steht in `lint-bestand.json`.
- **Farbe am Knopf (`ablago/knopf-farben`, #1210):** Farbklassen über `className` an `Knopf`, `KnopfLink` und `knopfAussehen()` – `gefahr`, `gefahr-rand`, `gruen`, `primaer` – sind ein Fehler; die Farbe kommt aus der Art ([Leitsätze](bausteine.md#leitsaetze)). Geprüft werden alle festen Texte im Wert, auch in Bedingungen und Vorlagen-Texten. Der Bestand beim Einschalten (11 Stellen) stand in der Bestandsliste und ist in #1211–#1215 abgebaut. Test: `.github/werkzeuge/lint-ablago.test.mjs`.
- **Gemerkte Formate (`ablago/gemerkte-formate`, #1335):** Auf dem Server und im gemeinsamen Code ist `toLocaleString(…, {…})` mit Optionen ein Fehler (ebenso `toLocaleDateString` und `toLocaleTimeString`), dazu `new Intl.DateTimeFormat` und `new Intl.NumberFormat`. Jeder solche Aufruf baut ein neues Format außerhalb der Halde; in einer Schleife (Export, Titel, Auskunft) wächst so der Speicher ([Leistung](leistung.md), #970). Dafür gibt es die gemerkten Formate aus `shared/src/region.ts`: `datumsformat`, `zahlformat`, `zeitText` (wie `Date.toLocaleString`, in der Zeitzone der Region) und `tagIn`. Ohne Optionen (`n.toLocaleString(gebietsschema())`) merkt sich V8 das Format selbst; das bleibt erlaubt. Der Bestand beim Einschalten (19 Stellen, meist einmal je Anfrage oder Meldung) steht in `lint-bestand.json`; wer eine davon anfasst, stellt sie um.
- **Ungenutzte Variablen (`no-unused-vars`, #1273):** Was niemand liest, kommt weg – ein Import, eine Variable, ein Feld beim Auspacken. Absichtlich ungenutzt ist nur dreierlei, und es beginnt mit `_`: ein Parameter, den die Signatur verlangt (`(_a, b) => b`), ein Feld, das beim Auspacken mit `...rest` wegfallen soll (`const { geheim: _g, ...rest } = x`), und `_` allein als Schleifenvariable, die einen Strom nur leert (`for await (const _ of strom) {}`). Einen Bestand gibt es für diese Regel nicht mehr.
- **Promises in der Oberfläche:** `onClick={async () => …}` meldet `no-misused-promises`, denn React wartet nicht auf das Promise und ein Fehler bliebe unbemerkt. Besser: `onClick={() => void speichern()}` mit eigenem `try`/`catch` in `speichern`.
- **Fehler nicht verschlucken (`ablago/fehler-nicht-verschlucken`, #1782):** Im Server ist ein leerer Fehlerbehandler ein Fehler – `.catch(() => {})`, `.catch(() => undefined)` oder ein leeres zweites Argument von `.then`. Ein so verschluckter Fehler hinterlässt keine Spur, auch nicht bei der Suche nach einer Ursache. Ist der Fehler für den Ablauf wirklich unwichtig, dann `.catch(leise('Postfach abrufen', 'post'))` aus `protokoll/protokoll.ts`: Das schreibt ihn mit dem Grund auf Stufe `debug` ins Protokoll. Nur wo selbst das nicht passt (Aufräumen nach einem anderen Fehler), steht der Grund als Kommentar im Block: `.catch(() => { /* Datei war schon weg */ })`. Wichtige Fehler (etwa Dateirechte geheimer Dateien) gehören mit `warn` ins Protokoll. Der Bestand beim Einschalten (256 Stellen) steht in `lint-bestand.json`; wer eine davon anfasst, stellt sie um.

### Ausnahmen im Code { #ausnahmen-im-code }

Muss eine Regel an einer Stelle wirklich weichen, dann mit Begründung nach `--`:

```ts
}, [fehlend]); // eslint-disable-line react-hooks/exhaustive-deps -- Namen nur nachladen, wenn sich die Liste ändert
```

Ohne Begründung, ohne Regelname (`/* eslint-disable */`) oder ohne Wirkung ist die Ausnahme selbst ein Fehler (`ablago/ausnahme-begruenden`, unnötige Ausnahmen meldet OXLint selbst). OXLint versteht `eslint-disable…` wie `oxlint-disable…`; im Code steht bisher durchweg die erste Form. Kann [Prettier](#formatierung) die Stelle auf mehrere Zeilen umbrechen, besser ein Paar `/* eslint-disable regel -- Grund */` … `/* eslint-enable regel */` um die Anweisung – eine `-line`-Ausnahme gilt nur für ihre eine Zeile.

## Bestand: umtragen ja, hinzufügen nein { #bestand }

Beim Einführen standen rund 700 Verstöße im Code – vor allem zu komplexe Funktionen, unbenutzte Variablen und `async` in Ereignissen der Oberfläche. Sie stehen in **`lint-bestand.json`** (Datei → Regel → Anzahl; bis #1844 `eslint-suppressions.json` von ESLint, im selben Format). OXLint selbst kennt keinen Bestand; `.github/werkzeuge/lint.mjs` zieht ihn ab: Eine Datei meldet sich nicht, solange sie nicht mehr Verstöße einer Regel hat als eingetragen. Hat sie mehr, melden sich alle Verstöße dieser Regel in der Datei – welcher neu ist, weiß niemand. Ebenso standen die Kreisläufe, die es schon gab, in **`.dependency-cruiser-known-violations.json`** – seit #1278 (Schritt 5) ist dort keiner mehr; die Liste bleibt für andere Verstöße gegen die Regeln der Abhängigkeiten.

Für beide Listen – und für `knip-bestand.json` ([Toter Code](#toter-code)) – gilt: **Die Gesamtzahl darf nie steigen.** Die CI zählt sie im Pull Request gegen den Stand der Basis (`.github/werkzeuge/ausnahmen-zaehlen.mjs`) und scheitert, wenn eine Zahl wächst.

- **Umtragen ist erlaubt.** Zieht eine Funktion in eine andere Datei um (etwa beim Teilen von `routen.ts`), wandert ihr Eintrag mit: `npm run lint:umtragen` schreibt die Listen neu und streicht, was nicht mehr vorkommt. Die Summe bleibt gleich – die Prüfung ist grün.
- **Hinzufügen nicht.** Neuer oder geänderter Code, der eine Regel verletzt, wird korrigiert, nicht eingetragen. `lint:umtragen` würde ihn zwar aufnehmen, aber dann wächst die Zahl, und die CI meldet, bei welcher Regel.
- **Neue Regel einschalten.** Wer eine Regel neu einführt, friert ihren Bestand mit `npm run lint:umtragen` ein – die übrigen Einträge bleiben dabei, wie sie sind, solange der Code stimmt. Die Gesamtzahl steigt dabei, ohne dass Code schlechter wird; `ausnahmen-zaehlen.mjs` rechnet die neue Regel deshalb heraus und zeigt ihren Bestand als „neue Regel … (Ausgangspunkt)“. Neu ist eine Regel, wenn sie in der Basis keinen Eintrag hat **und** ihr Name (`'regel'`) in `oxlint.config.ts` neu dazukommt – so steht sie sichtbar im Pull Request, und eine längst eingeschaltete Regel ohne Bestand lässt sich nicht still einfrieren. Ab dem nächsten Stand zählt ihr Bestand wie jeder andere.
- **Grenze ändern.** Ändert sich der Wert einer Regel in `oxlint.config.ts` (so mit dem [Formatierer](#formatierung) die Längen ×1,75, #1280), gilt ihr Bestand ebenfalls neu: `ausnahmen-zaehlen.mjs` rechnet die Regel heraus und zeigt „Grenze von … geändert (neuer Ausgangspunkt)“. Geändert heißt: Die Zeilen, die die Regel nennen, unterscheiden sich ohne Kommentare und Leerraum von der Basis.
- **Weniger räumt der Pull Request gleich mit ab.** Wer eine Funktion vereinfacht, streicht ihren Eintrag im selben Pull Request: `npm run lint:aufraeumen` (siehe unten).

### Aufräumen im Pull Request { #aufraeumen }

Seit #1754 räumt der Pull Request auf, der einen Eintrag überflüssig macht – einen Bot-PR auf `main` gibt es nicht mehr. Der Job `stil` scheitert, wenn eine der beiden Listen einen Eintrag hat, der im Code nicht mehr vorkommt:

- **Lint:** `npm run lint` (in der CI ebenso) meldet „Bestand erlaubt … es gibt …“ für jeden Eintrag ohne Fund.
- **dependency-cruiser:** Der Schritt „Bestandslisten ohne Überbleibsel“ schreibt die Liste neu und vergleicht.

Abhilfe in beiden Fällen: **`npm run lint:aufraeumen`** ausführen (streicht in `lint-bestand.json`, was nicht mehr vorkommt, schreibt die Liste von dependency-cruiser neu, mit Zeilenumbruch am Ende) und die geänderten Listen mit einchecken. Eine eigene Release-Notiz braucht das nicht.

## Farben aus Tokens { #farben }

Farben stehen nur in **`web/src/tokens.css`** (#966) – als Variablen mit sprechenden Namen, hell im Block `:root` und dunkel im Block `@media (prefers-color-scheme: dark)`. Der Dunkelmodus hat damit genau eine Stelle; auch die Designs (Werkbank → Designs, `web/src/design.ts`) lesen beide Blöcke aus dieser Datei und setzen nur ihre eigenen Primär- und Sekundärfarben darüber. In `web/src/stile/*.css`, `basis.css` und im Code der Oberfläche steht nie ein Farbwert, sondern immer `var(--name)`; halbtransparente Abstufungen entstehen mit `color-mix(in srgb, var(--name) 16%, transparent)`.

| Token | Wofür |
| --- | --- |
| `--grund`, `--flaeche`, `--senke`, `--tinte`, `--leise`, `--linie`, `--linie-stark` | Seite, Flächen, Schrift und Linien (`--linie-stark` für Trennlinien und Kartenränder) |
| `--rand-eingabe` | Rand von Eingaben, Auswahllisten und Farbwahl – mindestens 3:1 gegen `--flaeche` und `--senke` (WCAG 1.4.11, #1026) |
| `--akzent`, `--gruen`, `--schlecht`, `--warn` mit `-zart` und `-tinte` | Farbe, zarter Hintergrund, Schrift auf der vollen Farbe |
| `--verwaltung`, `--verwaltung-tinte` | roter Balken im Verwaltungsmodus |
| `--schatten-zart`, `--schatten`, `--schatten-stark`, `--schleier`, `--schleier-stark` | Schatten schwebender Flächen, Schleier hinter Dialogen |
| `--papier`, `--papier-auswahl`, `--papier-wort`, `--schwaerzung`, `--markierung-1` … `-6` | Dokumente und Markierungen darauf – bleiben auch im Dunkeln wie auf Papier |

Ein neuer Token bekommt immer einen hellen **und** einen dunklen Wert (oder bewusst denselben, wie beim Papier). Schrift auf ihrer Fläche muss in beiden Modi mindestens 4,5:1 erreichen, der Rand von Eingaben (`--rand-eingabe`) mindestens 3:1 gegen `--flaeche` und `--senke` – auch bei hohem Kontrast; `web/test/tokens.test.ts` rechnet das für die Paare nach.

**Prüfung:** `npm run lint:farben` (`.github/werkzeuge/farben-pruefen.mjs`) sucht in `web/src/**/*.css` außer `tokens.css` nach Hex-Werten, `rgb()`/`hsl()` & Co. und benannten Farben wie `white`, in `*.ts(x)` nach Farbwerten in Zeichenketten. Die CI führt sie im Job **stil** aus; jeder Fund ist ein Fehler. Ausnahmen brauchen einen Grund in derselben Zeile – `/* farbe-erlaubt: Druck ist immer schwarz auf weiß */` – oder, für ganze Dateien, einen Eintrag mit Grund in `AUSNAHMEN` im Skript (heute: `design.ts` mit den Werten für hohen Kontrast, die Beispielbelege der Stempel-Vorschau).

**Bausteine:** Wie Felder, Knöpfe und andere Teile der Oberfläche aussehen und sich verhalten, legen die Bausteine unter `web/src/bausteine/` fest – Seiten setzen sie zusammen, statt Abstände, Farben oder `aria`-Attribute selbst zu schreiben. Mehr unter [Gestaltung und Bausteine](bausteine.md).

## Klassen einmal und beim Besitzer { #klassen }

Jede Klasse der Gestaltung steht **auf oberster Ebene in genau einer Datei**, der ihres Besitzers (#1270): Eine Klasse, die nur ein Bereich setzt, steht in dessen Datei (`web/src/ablage/ablage-*.css`, `web/src/werkbank/werkbank*.css`, `web/src/einrichtung/einrichtung.css` …), samt ihrer Handy-Regeln; eine Klasse, die mehrere Bereiche setzen, in `web/src/stile/gemeinsam-*.css`; eine Klasse eines Bausteins in seinem Modul. „Auf oberster Ebene“ heißt: Sie ist die erste Klasse eines Selektors – `.kachel:hover` gehört `.kachel`, `.blatt .kachel` gehört `.blatt`. So überschreibt niemand unbemerkt eine Regel an anderer Stelle. Globale Knopf-Klassen gibt es nicht mehr: Eine Umgebung passt einen Knopf über `[data-knopf="…"]` an, ein Etikett über `[data-etikett]`.

`z-index` hat **Stufen** in `tokens.css` (`--ebene-innen`, `--ebene-leiste`, `--ebene-kopf`, `--ebene-menue`, `--ebene-blatt`, `--ebene-panel` …); ein Teil, das über seiner eigenen Stufe liegen muss, schreibt `calc(var(--ebene-blatt) + 1)`.

**Prüfung:** `npm run lint:klassen` (`.github/werkzeuge/klassen-pruefen.mjs`) meldet eine Klasse in mehr als einer Datei, eine Klasse, die die Oberfläche nirgends setzt (kein Wort in einer Zeichenkette unter `web/src` oder im Code von `@basis-app/*`, bei Modulen kein `s.name`), und jeden `z-index` außer einer Stufe, `0`, `-1` und `auto`. Die CI führt sie im Job **stil** aus.

## Anfang und Ende statt links und rechts { #anfang-ende }

Neue Gestaltung nennt die **Leserichtung** statt einer festen Seite (#2437). Für Arabisch oder Hebräisch lässt sich die Oberfläche dann spiegeln, ohne jede Regel anzufassen; bei Deutsch und Englisch sieht alles gleich aus.

| Statt | besser |
| --- | --- |
| `margin-left`, `padding-right` | `margin-inline-start`, `padding-inline-end` |
| `border-left`, `border-right-color` | `border-inline-start`, `border-inline-end-color` |
| `left: 0`, `right: 0` | `inset-inline-start: 0`, `inset-inline-end: 0` |
| `border-top-left-radius`, `border-bottom-right-radius` | `border-start-start-radius`, `border-end-end-radius` |
| `text-align: left`, `float: right` | `text-align: start`, `float: inline-end` |
| `padding: 0 8px 0 4px` | `padding-block: 0; padding-inline: 4px 8px` |

**Prüfung:** `npm run lint:seiten` (`.github/werkzeuge/seiten-pruefen.mjs`, auch in `npm run pruefen` und im Job **stil**) zählt solche Angaben je Datei unter `web/src`. Die Zahlen von heute stehen in `seiten-bestand.json`; kommt in einer Datei eine dazu, ist das ein Fehler, und die Summe darf nicht steigen. Nach einem Umzug oder wenn es weniger geworden sind, schreibt `npm run lint:seiten -- --umtragen` die Liste neu. Was wirklich an einer Seite hängt, etwa eine Marke auf einer Dokumentseite, bekommt in derselben Zeile einen Grund: `/* seite-fest: Marke auf der Dokumentseite */`.

## Toter Code (knip) { #toter-code }

**knip** (#1286) sucht Dateien, die nirgends eingebunden sind, Exporte und Typen, die niemand importiert, und Pakete, die genutzt werden, aber nicht in der `package.json` ihres Bereichs stehen (oder umgekehrt). `npm run lint:tot` startet es über `.github/werkzeuge/knip-pruefen.mjs`; die CI macht dasselbe im Job **stil**.

- **Einstellung** in `knip.jsonc`: die Bereiche (Wurzel mit Werkzeugen, Handbuch-Skripten und `shared/`, `server`, `web`, `web/rauchtest`) mit ihren Einstiegspunkten. Was knip nicht selbst findet – ein Skript, das eine HTML-Seite lädt, eine Datei, die nur `tsc` prüft –, steht dort als Einstiegspunkt **mit Begründung**. Ebenso jede Ausnahme (`ignoreDependencies`, `ignoreBinaries`, etwa die Programme aus poppler und qpdf).
- **Dateien und Abhängigkeiten** haben keinen Bestand: Jeder Fund ist ein Fehler. Ein Paket, das ein Bereich nutzt, gehört mit genauer Version in seine eigene `package.json` – nicht „zufällig“ über ein anderes Paket.
- **Exporte und Typen** von heute stehen in **`knip-bestand.json`** (je Datei die Namen) und melden sich nicht. Ein neuer ungenutzter Export ist ein Fehler. Für die Liste gilt dasselbe wie oben: Die Zahl darf nicht steigen (`lint:zaehlen`); `npm run lint:tot -- --umtragen` schreibt sie nach einem Umzug neu. Einträge ohne Fund meldet der Lauf als Hinweis.
- Bevor du einen Export löschst, den knip meldet: kurz suchen, ob ihn das Handbuch, eine Vorlage oder ein Anker (`shared/entdecken/anker.yaml`) nennt. Die Merker `DMS_…_AB` (ab welcher Version ein Manifest-Feld gilt) bleiben, auch wenn der Code sie nicht liest.

## Abhängigkeiten zwischen den Teilen { #abhaengigkeiten-pruefen }

`.dependency-cruiser.cjs` legt fest, wer wen importieren darf (`npm run lint:abh`):

- **Keine Kreisläufe** zwischen Dateien (`kein-kreislauf`) – ein Kreis ist ein Fehler, er steht nicht im Bestand. Es zählen auch reine Typ-Importe (`import type`, `import('…').Typ`) – in `shared/src/` und `web/src/` seit #1278 (Schritt 5a), in `server/src/` seit Schritt 5b: Auch ein Kreis nur über Typen verklebt die Dateien – keine lässt sich ohne die andere lesen oder verschieben. Tests sind ausgenommen. Wie man einen Kreis auflöst:
    - **Form nach unten:** Typen, die mehrere Dateien teilen, in eine Datei, die nichts zurück einbindet – die Datei, die sie auswertet, holt sie von dort und reicht sie weiter, wo andere sie bisher von ihr holten. Beispiele: Die Angaben am Feld und am Mappentyp (Frist, „folgt aus“, Erkennung, Format, Aufbewahrung …) liegen in `shared/src/model/angaben.ts`, das Regelwerk in `model/regelwerk.ts`, die Beschriftungen in `model/beschriftungen.ts`; die Form der Automatisierungen in `shared/src/automatisierung-typen.ts`; die Rechte an einer Sicht bei der Sicht (`sichten/baum.ts`). Im Server die Form der Routen in `http/routen-typen.ts` (siehe unten), die IMAP-Verbindung in `post/postfach-typen.ts`, der Plan des Notfallblatts in `pdf/notfallblatt.ts`, Dateiname und Texterkennung der Dokumente in `dokumente/gemeinsam.ts` und der Anschluss eines Fachordners in seiner `anschluss.ts` (`aufgaben/`, `loeschen/`, `datenschutz/`).
    - **Zweite Tür:** Teile, die das Fachmodell selbst einbindet (Prüfregeln, Werte und Systemmappentypen nutzen etwa `beschriftung.ts`, `folgtaus.ts`, `tabelle.ts`, `verweisziele.ts`), nehmen das Modell aus `model/basis.ts` – der Form von Feld, Mappentyp und Mappe ohne Prüfregeln –, nicht aus `model/index.ts`. Alles aus `basis.ts` gibt es auch über `index.ts`.
    - **Schmaler Anschluss statt der ganzen Klasse:** Bekommt ein Teil seinen Besitzer herein (`new Historie(this)` im Kern), beschreibt er mit einer kleinen Schnittstelle, was er davon braucht (`HistorieAnschluss` in `server/src/kern/historie.ts`), statt die Klasse einzubinden. Ebenso nehmen Erkennung, Übersetzung, Fragen an die Ablage und die Postfächer nicht den ganzen `Dienst`, sondern je eine Schnittstelle mit den Teilen, die sie rufen (`ErkennungDienst` in `erkennung/erkennung-basis.ts`, `PostfachDienst` …; `Pick<Klasse, 'methode'>`).
    - **Teile beschreiben statt einbinden:** Rufen die Klassen eines Fachordners einander über `teile`, nennt jede nur die Teile, die sie ruft (`Pick<Klasse, …>` für Klassen weiter unten). Ruft eine Klasse fast alle anderen und rufen die anderen sie, beschreibt eine eigene Datei, was die anderen von ihr brauchen, und die Klasse erfüllt das (`aufgaben/vertretung-teil.ts`, `class AufgabenVertretung implements VertretungTeil`). Die volle Liste, die der Dienst zusammensetzt, steht ganz oben (`aufgaben/aufgaben-teile.ts`), den Anschluss hat der Ordner in `anschluss.ts`.
    - **Zustand neben die Oberfläche:** Hooks und Zustand, die Teile einer Seite teilen, in eine eigene Datei (`web/src/werkbank/paketeZustand.ts`, `betriebZustand.ts`, `web/src/erreichbarkeit.ts`); ein Kind beschreibt selbst, was es vom Elternteil bekommt (`PostfachStand.tsx`).
    - Gegenprobe: `npm run lint:abh` nennt den Kreis mit allen Dateien darauf.
- **`shared/`** importiert weder `server/` noch `web/` – der Code läuft in beiden.
- **`web/`** importiert nie `server/`, **`server/`** nie `web/` – auch die Tests unter `server/test/` nicht; Tests der Oberfläche stehen unter `web/test/` (#1282). Ausnahme: `shared/test/` prüft Sprachdateien und Gemeinsames über alle Teile hinweg.
- **Technik nur über `index.ts`:** die [PDF-Stelle](pdf.md#pdf-stelle) `server/src/pdf/` (außer für `arbeit/vorgaenge.ts`, das die Vorgänge im Arbeiter-Faden ausführt) und `server/src/arbeit/`; das Repo `server/src/repo/` nur über seine drei `index.ts` (Schnittstelle, `pg/`, `speicher/`; `repo-nur-ueber-index`, #1278). Ebenso die Ordner in `shared/src/`, die früher eine Datei waren – das Fachmodell `model/`, `erkennung/`, `pakete/` und `sichten/` –, nur über ihre `index.ts` (`shared-ordner-nur-ueber-index`, #1278, Liste `SHARED_ORDNER`); die Importe heißen wie früher `…/shared/src/model` usw. Das Fachmodell hat eine zweite Tür, `model/basis.ts` (siehe oben, #1278, Schritt 5). Drei Ausnahmen, damit über die Tür kein Kreis entsteht: `feldformate.ts` holt die IBAN-Prüfung aus `erkennung/angaben.ts`, das Fachmodell den Typ `Feldbedingung` aus `sichten/bedingungen.ts` und die Bedingungen die Feldart aus `model/feldtypen.ts`.
- **Fachordner** (#1072, eine Regel `fachordner` für alle, vorher je Ordner zwei): von außen nur über ihre `index.ts` – auch aus Tests –, und [Schichten](aufbau.md#schichten) nur abwärts. Die Schichten stehen zentral in `SCHICHTEN` (Kern 0, `zugriff` 1, `mappentypen`/`mappen`/`dokumente`/`berechtigungen`/`ereignisse` 2, alle übrigen 3, auch künftige), die Ordner ohne Fachlogik in `TECHNIK`. Der Kern importiert nur sich selbst, `shared/` und die Basis (`BASIS` in der Datei: Repo, Datenbank, Protokoll, Texte, Einstellungen, Dateien, Zähler, Fehler, Grenzen); höhere Schichten dazu tiefere Fachordner und die Werkzeuge (`WERKZEUGE`: `messung.ts`, `vektoren.ts`, seit #1075 die Technik der Dateien – `hochladen.ts`, `verkleinern.ts`, `dateiumwandlung.ts`, `archivfassung.ts`, `entsperren.ts`, `paketvolltext.ts` –, seit #1077 die Technik für Post, Ausgang und PDF bearbeiten – `pdfseiten.ts`, `graubild.ts`, `schwaerzen.ts`, `ausgabe.ts`, `export.ts`, `xlsx.ts`, `zip.ts`, `mail.ts` –, seit #1078 die Technik für Löschen und Datenschutz – `baum.ts`, `schriftstueck.ts`, `auskunft.ts`, `vollexport.ts`, `abruf.ts`, `passwort.ts`, `tresor.ts` –, `pdf/`, `arbeit/`) – nie `dienst.ts`. Routen (`*.routen.ts`) sind ausgenommen: `routen.ts` holt sie direkt, und sie dürfen den Dienst und ihren eigenen Fachordner einbinden. Siehe [Kern](fachbereiche.md#kern), [Rechte prüfen](fachbereiche.md#zugriff).
- **Über dem Dienst** (#1278): Paketverwaltung und Paketerstellung (`pakete/verwaltung/`, `pakete/erstellung/`) und der Motor der Automatisierungen (`automatisierung/motor/`) bekommen den ganzen Dienst, und der Dienst bindet `pakete/index.ts` ein. Damit kein Kreis über `dienst.ts` entsteht, hat jeder dieser Unterordner eine eigene `index.ts` als Tür (`UEBER_DEM_DIENST`). Sie binden `dienst.ts` nur als Typ ein (`ueber-dem-dienst-typ`) und dürfen bis zu deren eigenem Umzug `katalogsignatur.ts`, `projektschluessel.ts`, `entdecken.ts`, `entdecken-werkbank.ts` und `lizenztexte.ts` direkt einbinden, der Motor außerdem `zeitplan.ts`, `system.ts`, `aufgabenmail.ts` und `automatisierung-werkbank.ts`.
- **Ohne Tür** (#1278, `OHNE_TUER`): Die Dateien, die bis Schritt 4a direkt in `server/src/` lagen, liegen jetzt in ihren Ordnern, aber noch nicht hinter deren `index.ts`. Für die Regeln gelten sie wie vorher: Jeder darf sie direkt einbinden, sie selbst prüfen die Schichten nicht, und Fachordner dürfen von ihnen nur die, die eine Liste nennt (Basis, Werkzeuge, Nachbarn, Teile über dem Dienst). Die Listen nennen Pfade ab `server/src/` (etwa `datenbank/db`). Wer eine Datei hinter die Tür bringt, nimmt sie aus `OHNE_TUER`. Teile, in die Schritt 4b eine solche Datei aufgeteilt hat (`dienst/bauteile.ts`, `webdav/webdav-*.ts`, `post/postfach-typen.ts` aus Schritt 5b, `sicherung/sicherung-*.ts`, `sicherung/wiederherstellung-*.ts`, `erkennung/erkennung-*.ts`, `export/vollexport-*.ts`), stehen mit ihr dort.
- **Nachbarn** (#1278, `NACHBARN`): Dateien ohne Tür, die ein Fachordner zusätzlich einbinden darf – `konten/` die Dateien `anmeldung/anmeldesperre.ts`, `konten/konto-repo.ts`, `anmeldung/zweifaktor.ts`, `anmeldung/passkeys.ts` und `anmeldung/oidc.ts`.
- **Start nur aus `ablago.ts`** (#1278, `start-nur-aus-ablago`): Die Abschnitte des Starts in `server/src/start/` (technischer Ordner wie `http/`) bindet nur `ablago.ts` ein.
- **Neue Routen anmelden** (#960, #1278 Schritt 5b): Die Routen eines Fachbereichs stehen in `<ordner>/<ordner>.routen.ts` als Funktion `(k: RoutenKontext) => Route[]`. Die Form (`Route`, `Anfrage`, `Antwort`, `Datei`, `Zugang`) kommt aus `http/routen-typen.ts`, der Kontext aus `http/routen-kontext.ts`, Hilfen aus `http/routen-hilfen.ts` – nie aus `http/routen.ts`. Angemeldet wird die Funktion in der Liste `BEREICHE` in `http/routen.ts`; die Reihenfolge der Liste ist die Registrierreihenfolge (Routenliste, Fastify, OpenAPI), eine neue Funktion kommt ans Ende, wenn nichts anderes nötig ist. `http/routen.ts` ist die einzige Datei, die Fachrouten einbindet, und keine Fachdatei bindet `http/routen.ts` ein – so entsteht kein Kreis. Was der Start an Routen und Kontext übergibt, beschreibt `RoutenExtras` in `http/routen-extras.ts`; die Kopfzeilen ausgelieferter Dateien baut `http/datei-koepfe.ts`. Für Tests sind `Anfrage`, `Antwort`, `Datei`, `Route` und `dateiKoepfe` weiter auch über `http/routen.ts` erreichbar.
- **Hilfen der HTTP-Schicht nur in Routen** (#961, `routen-hilfen-nur-in-routen`): `http/routen-hilfen.ts` und `http/routen-kontext.ts` importieren nur `*.routen.ts` und `routen.ts`. Fachlogik bekommt den Benutzer übergeben, statt ihn selbst aus der Anfrage zu lesen (etwa mit `ich(a)`).
- **Tür und Beschreibung:** Jeder Fachordner mit `*.dienst.ts` braucht `index.ts` und eine von Hand geschriebene `README.md` (`.github/werkzeuge/fachordner-pruefen.mjs`, Job **stil**). Was in der README steht, prüft niemand; einen erzeugten Teil gibt es nicht.

### Abhängigkeitsbild { #abhaengigkeitsbild }

Das Bild zeigt die Importe auf **Ordner-Ebene**; die Zahl an einem Pfeil ist die Zahl der Importe. Dateien direkt unter `src/` stehen als „(Wurzel)“. `npm run abhaengigkeitsbild` erzeugt die Quelle `grafiken/abhaengigkeiten.mmd` neu und, wenn die Mermaid-CLI (`mmdc`) installiert ist, auch das Bild.

![Abhängigkeiten auf Ordner-Ebene: server/src mit arbeit, laeufer und pdf; web/src mit ablage, assistent, einrichtung, entdecken, profil und werkbank; alle nutzen shared/src mit den Sprachdateien](grafiken/abhaengigkeiten.png){ loading=lazy }
