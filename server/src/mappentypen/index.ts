/** Mappentypen (#1073) – die einzige Tür: Dienst und Fachordner importieren nur von hier. */
export { MappentypenDienst, type MappentypenAnschluss } from './mappentypen.dienst';
export { behalteBerechnet, behalteBeschriftungen, behalteOrganisation, bereinigeFeld, bereinigeTyp, liesStand, TYP_TEILE } from './eingabe';
export { gekuerzt, kenntAufbau } from './nur-name';
export { Passung, type PassungAnschluss } from './passung';
export { ARCHIV_KREIS, Nummernkreise, type NummernkreiseAnschluss } from './nummernkreise';
export { MODUSSPUR_MINUTEN, Systemtypen, type Benutzerspiegel, type SystemtypenAnschluss } from './systemtypen';
export { TypPakete, type TypPaketeAnschluss } from './pakete-am-typ';
export { KI_ALLE, KiTypen, kiErlaubt, kiWert, liesKiStand, setzeKi, type KiStand } from './ki-typen';
export { ZUORDNEN_ALLE, ZUORDNEN_EINSTELLUNG } from './zuordnen-typen';
export { protokolliereKennungsUmzug, UMZUG_SCHLUESSEL } from './kennungen-umzug';
