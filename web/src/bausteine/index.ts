/**
 * Bausteine der Oberfläche (#967): die Tür nach außen. Seiten importieren Bausteine nur von hier, nie aus den
 * Unterordnern – so bleibt das Innere eines Bausteins änderbar. Übersicht und Regeln: README.md in diesem Ordner und
 * Entwicklerhandbuch „Gestaltung und Bausteine“. Die Musterseite (muster.tsx) gehört nicht dazu: Sie lädt nur
 * start.tsx, und nur im Entwicklungsmodus und im Testbau.
 */
export {
  Feld,
  FeldGruppe,
  HakenFeld,
  NurLesenFeld,
  beschriftungVon,
  type FeldEingabe,
  type FeldGruppeProps,
  type FeldProps,
  type FeldVerknuepfung,
  type NurLesenFeldProps,
} from './feld/Feld';
export { DatumEingabe } from './datum/Datum';
export { ProzentEingabe, ZeitraumEingabe, type ProzentEingabeProps, type ZeitraumEingabeProps, type ZeitraumRoh } from './einheit/Einheit';
export {
  abfangen,
  ErgebnisBlock,
  Knopf,
  KnopfLink,
  fehlerText,
  istKnopfErgebnis,
  knopfAussehen,
  sperreAus,
  type GefahrRueckfrage,
  type KnopfArt,
  type KnopfErgebnis,
  type KnopfGroesse,
  type KnopfLinkProps,
  type KnopfProps,
  type KnopfSperre,
} from './knopf/Knopf';
export { Rueckfragen } from './rueckfrage/Rueckfrage';
export { Fenster, FensterSchritt, FensterSchritte } from './fenster/Fenster';
export { Auswahl, type AuswahlEintrag, type AuswahlGruppe } from './auswahl/Auswahl';
export { LandAuswahl } from './auswahl/LandAuswahl';
export { Kartenfluss, Kartenkatalog } from './kartenfluss/Kartenfluss';
export {
  Speicherleiste,
  useEntwurf,
  useEntwurfsVersion,
  useGespeichertNachziehen,
  type Entwurf,
  type SpeicherleisteLoeschen,
  type SpeicherleisteProps,
} from './speicherleiste/Speicherleiste';
export { Schalter, type SchalterProps } from './schalter/Schalter';
export { Aufklapper } from './aufklapper/Aufklapper';
export { Schrittleiste } from './schrittleiste/Schrittleiste';
export { Knopfleiste, useSchrittAnfang } from './schrittleiste/Knopfleiste';
export { Etikett, etikettArt, type EtikettArt } from './etikett/Etikett';
export { Kachel, Kacheln } from './kachel/Kachel';
export { Zahl, ZahlWarte } from './zahl/Zahl';
export { PaketChip, type PaketChipProps, type PaketHerkunft } from './paketchip/PaketChip';
export { flaecheId, Reiter, ReiterFlaeche, type ReiterProps, type ReiterWahl } from './reiter/Reiter';
export { Mehrfachauswahl, type GewaehlterEintrag, type Vorschlag } from './mehrfachauswahl/Mehrfachauswahl';
export { Menue, type MenueProps, type MenuePunkt, type MenueSteuerung } from './menue/Menue';
export { Wahlhaken, type WahlhakenProps } from './wahlhaken/Wahlhaken';
export { Tabelle, type TabelleProps, type TabelleSpalte, type TabelleZeile } from './tabelle/Tabelle';
export {
  FilterHaken,
  Fundstellen,
  Hervorgehoben,
  KeineTreffer,
  ListenSuche,
  PaketFilter,
  Suchfeld,
  useListenSuche,
  type ListenSucheOptionen,
  type ListenSucheProps,
  type ListenSucheZustand,
  type PaketFilterProps,
  type SuchfeldProps,
} from './suche/Suche';
export { KopfSuche, type KopfSucheBereich, type KopfSucheProps } from './suche/KopfSuche';
export { Umschalter, type UmschalterProps, type UmschalterWahl } from './umschalter/Umschalter';
export {
  Bereich,
  fehlerBereiche,
  liesOffen,
  merkeOffen,
  SPRUNGLEISTE_AB,
  useBereiche,
  type BereicheOptionen,
  type BereicheZustand,
  type BereichListe,
  type Klappe,
} from './bereiche/Bereiche';
export { Fassungen, GeloeschteEintraege, type FassungenProps, type FassungenQuelle } from './fassungen/Fassungen';
export { Eintragsliste, type Listeneintrag } from './fassungen/Eintragsliste';
export {
  Platzhalter,
  usePlatzhalterEinsetzen,
  type PlatzhalterEintrag,
  type PlatzhalterGruppe,
  type PlatzhalterProps,
} from './platzhalter/Platzhalter';
