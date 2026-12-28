/** Mappen (#1074) – die einzige Tür: Dienst und Fachordner importieren nur von hier. */
export { MappenDienst, type MappenAnschluss, type MappenTeile } from './mappen.dienst';
export { bereinigeWerte, MappenEingaben, type MappenEingabenAnschluss } from './eingaben';
export { MappenTitel } from './titel';
export { HISTORIE_SEITE_MAX, HISTORIE_STANDARD_TAGE, MappenHistorie } from './historie';
export { lesbarerText, verweiseIn } from './historie-titel';
export { keinSchluessel, Passwortfelder, type PasswortfelderAnschluss } from './passwortfelder';
export {
  ARCHIV_PRAEFIX,
  archivnummerAus,
  liesDateienErgebnis,
  MappenArchiv,
  type DateienPruefOptionen,
  type DateienPruefstand,
  type MappenArchivAnschluss,
} from './archiv';
export { MappenNotizen, type NotizenAnschluss } from './notizen';
export { geaenderteBerechnete, pruefeBerechnete, type BerechnetAbgelehnt } from './berechnet';
export {
  darfSchreibschutz,
  geaenderteGeschuetzte,
  gesperrteSchreibfelder,
  organisationsNotizen,
  pruefeSchreibschutz,
  type SchreibschutzAbgelehnt,
} from './schreibschutz';
export { traegtNamen } from './eigene-frage';
export { MappenHinweise } from './hinweise';
export { ablageortVorschlaege } from './ablageorte';
export { mitGekuerztenVerweisen } from './verknuepfungen';
