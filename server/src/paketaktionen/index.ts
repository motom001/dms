/** Paket-Aktionen im Menü „Mappe“ (#1039) – die einzige Tür: Dienst und Fachordner importieren nur von hier. */
export {
  PaketAktionen,
  AKTIONEN_EINSTELLUNG,
  DIALOGE_MAX,
  beantworteZugang,
  type AktionsDatei,
  type AktionsLaeufer,
  type DokumentLeser,
  type Handelnde,
  type PaketAktionenAnschluss,
  type Probedatei,
  type Zugang,
  type Zugangsanfrage,
} from './paketaktionen.dienst';
export {
  liesAntwort,
  liesDialog,
  liesErgebnis,
  pruefeAntworten,
  reinerText,
  AntwortFehler,
  type PaketAntwort,
  type PaketErgebnis,
} from './dialog';
export { liesMappenaktionen } from './manifest';
export { AusfuellAngebote } from './angebote';
