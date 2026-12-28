/**
 * Paketverwaltung (#1278, vorher `server/src/pakete.ts`): Kataloge und ihre Signatur, Hochladen, Vorschau,
 * Installieren, Updates, Paket-Einstellungen, Entfernen. Sie bekommt den ganzen Dienst und steht damit über ihm – daher
 * eine eigene Tür neben `pakete/index.ts`, das der Dienst selbst einbindet (sonst liefe ein Kreis über `dienst.ts`).
 */
export { ARCHIV_MAX, liesZip } from './zip-lesen';
export { beispielDateiart, beispielName, beispielWerte, istBeispielVerweis } from './beispiele';
export { berechnetAenderung, beschriftungenNeu, formatNeu } from './update-neu';
export { holeDaten } from './abruf';
export { KLEIN_MAX, liesSammelVerzeichnis, SAMMEL_MAX, type Sammeldatei } from './sammeldatei';
// Der Test prüft den Katalogleser von außen (#2514).
export { liesKatalog } from './katalog-lesen';
export { liesPaket } from './lesen';
export { neueKennung, type Manifest, type PaketAutomatisierung } from './format';
export { Paketverwaltung } from './paketverwaltung';
// Einstellungen je Benutzer (#2163) – der Test prüft sie von außen.
export { PaketBenutzer, type BenutzerImPaket } from './benutzer-einstellungen';
export { BenutzerAbgleich } from './benutzer-abgleich';
export { ABGLEICH, AUFRAEUMEN, abgleichPaket, festeId } from './je-benutzer-auftraege';
export { type AufrufBenutzer, type Handelnder, type PaketLaeufer, type SprachpaketHaken } from './optionen';
export { type InstallierenEingabe, type UmbauEingabe } from './plan';
// Zeitpunkte in Meldungen der Paketverwaltung (#1451: in der Zone der Region; der Test prüft das von außen).
export { fremderSichtName, zeitText } from './hilfen';
// Dienste im Netz (#1635): wer was bekommt – die Vorschau prüft der Test von außen.
export { diensteImNetz } from './dienste-im-netz';
// Neue Register beim Update an ihrer Stelle (#1719) – der Test prüft das von außen.
export { fuegeRegisterEin } from './typ-update';
export { Bedarfspakete } from './bedarfspakete';
export { Paketangebote } from './paketangebote';
export { erkennbarMit } from './typ-zusatz';
/** Stand einer laufenden Installation und kurz gemerkte Archive (#2622). */
export { liesFortschritt, mitFortschritt, vergissErgebnis, type Fortschritt } from './fortschritt';
/** Installation im Hintergrund (#2646). */
export { starteLauf } from './installationslauf';
export { machbar, type Machbar } from './machbar';
export { Archivspeicher } from './archivspeicher';
