# Auswahl

`Auswahl` ist das gemeinsame Auswahlfeld: ein Eintrag aus einer langen Liste, überall gleich (#2192, #2193, #2206). Verhalten und Aussehen kommen aus `@basis-app/ui` (`Picker`, basis-app #414), Ablago gibt nur seine Texte und Farben dazu – wie beim [Fenster](bausteine-fenster.md).

## Wofür { #wofuer }

| Passt | Stellen |
| --- | --- |
| sehr gut | eine Ansicht für die Startseite, die Person einer Datenschutz-Auskunft, ein Verweis auf eine Organisation |
| **nicht** | wenige feste Werte (dafür ein [Umschalter](bausteine-umschalter.md) oder ein `select`), mehrere gewählte Einträge mit Chips (dafür die [Mehrfachauswahl](bausteine-mehrfachauswahl.md)) |

## So bedient man es { #bedienung }

| Mit | So geht es |
| --- | --- |
| **Maus** | Tippen filtert sofort, ein Klick wählt. Klappliste: Sie öffnet sich beim Klick ins Feld und schließt sich nach der Wahl. |
| **Tastatur** | ↓/↑ wandern (über Überschriften und gesperrte Einträge hinweg), Enter wählt, Esc schließt und leert danach die Suche. |
| **Finger** | Zeilen von 44 px, das Feld zoomt nicht (16 px). |

## Was es bedeutet { #bedeutung }

- **Suche oben:** Groß-/Kleinschreibung und Akzente sind egal, jedes Wort muss in Name, Zusatz oder Stichwort vorkommen.
- **Gruppen** mit Überschrift in Kapitälchen wie in der Navigation; `depth` rückt Unteransichten ein, ein Treffer behält seine Eltern (leise) als Orientierung. `icon` setzt das Symbol der Navigation davor.
- **Vorschläge** (`vorschlaege`) stehen oben, solange nichts getippt ist, und verschwinden beim Suchen, damit nichts doppelt steht.
- **„+ … anlegen“** (`onCreate`) ist die letzte Zeile, wenn nichts passt (`create="always"`: immer).
- **Eigene letzte Zeilen** (`actions`): stehen zuletzt, was auch getippt ist, und kommen über `waehle`, etwa „+ Vertragspartner anlegen …“ je Mappentyp am Verweisfeld (#2192). Sie zählen nicht als Treffer, deshalb steht `nichts` („Vertragspartner „xyz“ nicht gefunden“) über ihnen.
- **Nach unten oder oben:** unter dem Feld, darüber, wenn unten kein Platz ist (Ende einer Seite oder eines Fensters).
- **Gesperrt** (`disabled`): sichtbar, aber nicht wählbar, etwa „schon auf der Startseite“.

## Einsatz { #einsatz }

```tsx
import { Auswahl } from '../bausteine';

<Auswahl
  inline
  beschriftung={t('ablage.startseite.anpassen.ansicht-wahl')}
  gruppen={[{ title: 'Ablage', items: [{ id: 'v', label: 'Verträge', icon: <AnsichtSymbol name="vertrag" /> }] }]}
  vorschlaege={zuletzt}
  waehle={(e) => dazu(e.id)}
/>;
```

In einem [Feld](bausteine-feld.md) nennt sich das Auswahlfeld nach dessen sichtbarer Beschriftung: `labelledBy={beschriftungVon(id)}` (die id der Beschriftung); `beschriftung` springt dann nur ein, wo keine steht. Ohne `labelledBy` nennt `beschriftung` das Feld. Sucht der Server (`filter={false}`), geben `query`/`onQueryChange`, `busy` und `foot` („… insgesamt – tippe, um einzugrenzen“) den Stand wieder.
