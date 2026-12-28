/**
 * Betriebszustand (#1822): was ein Schlüssel der Stufe „Betriebszustand“ über die Installation erfährt – für Home
 * Assistant (Gerät „Ablago · System“, dms-clients #54) oder ein Monitoring-Werkzeug. Nur Codes und Zahlen, kein freier
 * Text: keine Fehlermeldungen, Pfade, Adressen, Namen von Personen, Ordnern oder Postfächern.
 *
 * Die Warnungen sind dieselben wie in der Übersicht der Werkbank (`web/src/werkbank/uebersicht/hinweise.tsx`), hier nur
 * mit Schlüssel und Schwere. Ein Test in `web/test` vergleicht beide Listen; wer dort eine Meldung ergänzt, ergänzt sie
 * hier auch. Nach außen fällt der Teil nach „:“ (Id eines Postfachs, Name eines Ordners) weg – Meldungen gleicher Art
 * zählen zusammen.
 */
import { ordneMeldungen, type Akzeptiert, type Meldung, type Schwere } from './meldungen';
import { variablenHinweis, type UeberfluessigeVariable } from './umgebungsvariablen';

/** Stufen nach außen: dieselben wie Rot, Gelb und Hinweis in der Übersicht. */
export type Stufe = 'kritisch' | 'warnung' | 'hinweis';
export const STUFE: Record<Schwere, Stufe> = { schlecht: 'kritisch', warn: 'warnung', info: 'hinweis' };

/** Zustand der Sicherung in einem Wort. */
export type Sicherungszustand = 'ok' | 'zu-alt' | 'fehlgeschlagen' | 'keine';

export interface Betriebszustand {
  ablago: { version: string };
  /** Installierte Pakete; `null`, wenn die Person die Pakete nicht verwaltet. `katalog`: Quelle für die neueste Version. */
  pakete: Array<{ id: string; name: string; version: string; katalog: string | null }> | null;
  /** `null`, wenn die Person die Sicherung nicht verwaltet. */
  sicherung: { zustand: Sicherungszustand; letzteErfolgreiche: string | null } | null;
  /** Offene Meldungen der Übersicht (ohne bewusst akzeptierte) in den Bereichen der Person. */
  warnungen: { kritisch: number; warnung: number; hinweis: number; codes: Array<{ code: string; stufe: Stufe; anzahl: number }> };
}

/* ---------- Eingabe: die Antwort der Übersicht (nur, was die Meldungen brauchen) ---------- */

interface SicherungsEingabe {
  letzte: { name: string; ende: string } | null;
  fehler: { am: string } | null;
  zuAlt: boolean;
  planAktiv: boolean;
  schluessel: boolean;
  notfallblatt: { aktuell: boolean; am?: string | null };
  ort: { volume: boolean | null; gleichePlatte: boolean | null };
  probe?: { ampel?: string } | null;
  extern?: { ziele: unknown[]; fehler?: unknown; zuAlt?: boolean } | null;
  nurNeueste?: { gesetzt: boolean; wirksam: boolean } | null;
  erste?: { status: string; sicherung?: string } | null;
}

/** Felder der Übersicht der Werkbank (`GET /api/werkbank/uebersicht`), die eine Meldung auslösen. */
export interface UebersichtEingabe {
  notfallzugaenge?: Array<{ id: string }> | null;
  notfallcodeBenutzt?: Array<{ id: string }> | null;
  speicherplatz?: { zustand?: string; wartungBeenden?: boolean } | null;
  proxyUnbestaetigt?: unknown;
  trustProxyNetz?: unknown;
  adresseOhneHttps?: unknown;
  kennungHinweis?: unknown;
  automatisierungen?: {
    angehalten: unknown[];
    umgezogen?: unknown;
    ohneBenachrichtigungen?: unknown;
    ohnePostFuerDich?: unknown;
    aufrufe?: Array<{ id: string }> | null;
    fehlgeschlagen?: unknown;
  } | null;
  ablaeufe?: { angehalten?: unknown[] } | null;
  empfohlenFehlt?: string[] | null;
  auslastung?: unknown[] | null;
  engpaesse?: unknown[] | null;
  erweiterungen?: unknown[] | null;
  wartung?: { stufe?: string } | null;
  tresor?: { zustand?: string; eingebunden?: boolean; betroffen?: number } | null;
  postfachAnmeldung?: Array<{ id: string; zustand?: string }> | null;
  eingangsordner?: { warnungen: string[]; ohnePerson: string[]; umbenennen: Array<{ neu: string }> } | null;
  sicherung?: SicherungsEingabe | null;
  exporte?: { imSicherungsordner?: boolean; umzug?: { uebrig?: number } | null } | null;
  anbindung?: { ohneVolume?: boolean; umgebung?: string; neustartNoetig?: boolean; md5?: boolean } | null;
  lasttestAbbruch?: unknown;
  demodaten?: number | null;
  paketeEinstellungen?: Array<{ id: string }> | null;
  paketBitten?: Array<{ paket: string }> | null;
  kiTypen?: { bisher?: unknown } | null;
  darf?: { pakete?: string; selbst?: string } | null;
  zuordnen?: { hinweis?: boolean; nie: unknown[]; bisherAn: unknown[] } | null;
  einrichtung?: { uebersprungen?: string[] } | null;
  zweitePerson?: boolean | null;
  variablen?: UeberfluessigeVariable[] | null;
  beschaedigt?: unknown[] | null;
  angehalten?: unknown[] | null;
  fehlerGehaeuft?: Array<{ id: string }> | null;
  darfNeu?: unknown;
  paketeBeiBedarf?: boolean;
  /** Neu seit der vorigen Version (#2384). */
  neuigkeiten?: unknown;
  regionspaket?: 'anbieten' | 'installieren' | 'installiert' | null;
  mail?: boolean;
  /** Ablago am PC, Zugriffsstufe 1 (#2484): Nur der eigene Windows-Benutzer kommt hinein. */
  nurHier?: boolean;
  ohnePasswort?: boolean;
  fehlermeldungen?: unknown;
  texterkennungPaket?: boolean | null;
  umstieg?: boolean | null;
  texterkennung?: { paket?: number; fehler?: unknown } | null;
  texterkennungZeitgrenze?: number | null;
  werkzeugeFehlen?: string[] | null;
  schriftenFehlen?: boolean;
  aufgabenEmpfaenger?: { benutzerId?: string | null; moeglich: number; ungueltig?: boolean } | null;
  /** Konfigurationsfehler im Bestand (#2306). */
  konfiguration?: Konfigurationsbefunde | null;
  dateienFehlen?: number | null;
  dateienBefund?: { am: string } | null;
  ohneLeserecht?: number | null;
  aufgaben?: { ohneEmpfaenger?: number } | null;
  unpassend?: number | null;
  akzeptiert?: Akzeptiert | null;
}

/**
 * Konfigurationsfehler im Bestand (#2306), je Art gesammelt: Ansichten mit Bedingungen ohne Wirkung, Ansichten mit
 * fehlerhaften Berechtigungen, Nummernkreise mit ungültigem Muster, fehlerhafte Stempel-Vorlagen und Mappentypen.
 */
export const KONFIGURATION_ARTEN = ['bedingungen', 'sichtrechte', 'nummernkreise', 'stempel', 'typen'] as const;
export type Konfigurationsart = (typeof KONFIGURATION_ARTEN)[number];
/** Eine Stelle, die jemand korrigieren soll; `id` wie in der Adresse der Werkbank. */
export interface Konfigurationsstelle {
  id: string;
  name: string;
}
export type Konfigurationsbefunde = Record<Konfigurationsart, Konfigurationsstelle[]>;

/* ---------- Meldungen wie in der Übersicht ---------- */

type Liste = Meldung[];
const m = (h: Liste, schluessel: string, art: Schwere) => h.push({ schluessel, art });

/** Erste Sicherung samt Probe (#1509), solange sie die neueste ist – wie `ersteAktuell` in der Oberfläche. */
function ersteAktuell(z: SicherungsEingabe) {
  const e = z.erste;
  if (!e) return null;
  if (e.status === 'offen' || e.status === 'laeuft' || !z.letzte) return e;
  return e.sicherung && z.letzte.name === `${e.sicherung}.dms-sicherung` ? e : null;
}

/** Letzte Sicherung: erste Sicherung gescheitert, fehlgeschlagen, keine oder zu alt; `ohneProbe`: die erste läuft oder scheiterte. */
function sicherungStand(z: SicherungsEingabe, h: Liste) {
  const erste = ersteAktuell(z);
  if (erste?.status === 'fehler') m(h, 'sicherung.erste-fehler', 'schlecht');
  else if (!erste || erste.status === 'ok') {
    if (z.fehler) m(h, 'sicherung.fehler', 'schlecht');
    if (!z.letzte) m(h, 'sicherung.keine', 'warn');
    else if (z.zuAlt) m(h, 'sicherung.alt', 'warn');
  }
  return { erste, ohneProbe: !!erste && erste.status !== 'ok' };
}

function sicherungsMeldungen(z: SicherungsEingabe, mitNotfallblatt: boolean, h: Liste) {
  if (!z.schluessel) return;
  const { erste, ohneProbe } = sicherungStand(z, h);
  const nb = z.notfallblatt;
  if (mitNotfallblatt && !nb.aktuell && (z.letzte || z.planAktiv || nb.am)) m(h, 'sicherung.notfallblatt', 'warn');
  if (!ohneProbe && z.probe?.ampel === 'rot') m(h, 'sicherung.probe-fehler', 'schlecht');
  else if (!ohneProbe && z.probe?.ampel === 'gelb' && z.letzte) m(h, 'sicherung.probe', 'info');
  sicherungOrt(z, h, !!z.erste && !!z.letzte && (!erste || erste.status === 'ok'));
}

/** Speicherort und Kopie außer Haus; `naechsterSchritt`: Kopie außer Haus nach der Neueinrichtung (#1509). */
function sicherungOrt(z: SicherungsEingabe, h: Liste, naechsterSchritt: boolean) {
  const ausserHaus = naechsterSchritt && !z.extern?.ziele.length;
  if (ausserHaus) m(h, 'sicherung.ausser-haus', z.ort.gleichePlatte ? 'warn' : 'info');
  if (z.ort.volume === false) m(h, 'sicherung.volume', 'warn');
  else if (z.ort.gleichePlatte && !ausserHaus) m(h, 'sicherung.gleiche-platte', 'info');
  if (z.nurNeueste?.gesetzt && !z.nurNeueste.wirksam) m(h, 'sicherung.nur-neueste', 'warn');
  if (z.extern?.fehler) m(h, 'sicherung.extern-fehler', 'schlecht');
  else if (z.extern?.zuAlt) m(h, 'sicherung.extern-alt', 'warn');
}

function sicherheitUndBetrieb(u: UebersichtEingabe, h: Liste) {
  for (const n of u.notfallzugaenge ?? []) m(h, `notfallzugang:${n.id}`, 'schlecht');
  for (const n of u.notfallcodeBenutzt ?? []) m(h, `notfallzugang.benutzt:${n.id}`, 'schlecht');
  const sp = u.speicherplatz;
  if (sp?.zustand === 'grenze') m(h, 'speicherplatz.grenze', 'schlecht');
  else if (sp?.zustand === 'warnung') m(h, 'speicherplatz.knapp', 'warn');
  if (u.proxyUnbestaetigt) m(h, 'proxy.unbestaetigt', 'warn');
  if (u.trustProxyNetz) m(h, 'proxy.netz', 'warn');
  if (u.adresseOhneHttps) m(h, 'adresse.ohne-https', 'info');
  if (u.kennungHinweis) m(h, 'kennung.puid', 'warn');
  if (u.ohnePasswort) m(h, 'anmeldung.ohne-passwort', 'warn');
}

function automatisierungen(u: UebersichtEingabe, h: Liste) {
  const au = u.automatisierungen;
  if (au?.angehalten.length) m(h, 'automatisierung.angehalten', 'schlecht');
  if (u.ablaeufe?.angehalten?.length) m(h, 'ablaeufe.angehalten', 'warn');
  if (au?.umgezogen) m(h, 'automatisierung.umgezogen', 'info');
  if (!u.empfohlenFehlt?.includes('benachrichtigungen')) {
    if (au?.ohneBenachrichtigungen) m(h, 'automatisierung.ohne-benachrichtigungen', 'info');
    else if (au?.ohnePostFuerDich) m(h, 'automatisierung.ohne-post-fuer-dich', 'info');
  }
  if (au?.aufrufe?.length)
    m(
      h,
      `automatisierung.aufrufe:${au.aufrufe
        .map((x) => x.id)
        .sort()
        .join(',')}`,
      'info',
    );
  if (au?.fehlgeschlagen) m(h, 'automatisierung.fehlgeschlagen', 'warn');
}

function lastUndWartung(u: UebersichtEingabe, h: Liste) {
  const sp = u.speicherplatz;
  if (u.auslastung?.length) m(h, 'auslastung', 'warn');
  if (u.engpaesse?.length) m(h, 'engpass', 'warn');
  if (u.erweiterungen?.length) m(h, 'erweiterungen', 'warn');
  if (sp?.wartungBeenden) m(h, 'speicherplatz.wartung-beenden', 'warn');
  if (u.wartung && u.wartung.stufe !== 'aus' && !sp?.wartungBeenden) m(h, 'wartung', 'warn');
}

function tresorUndPostfaecher(u: UebersichtEingabe, h: Liste) {
  const tr = u.tresor;
  if (tr?.zustand === 'fehlt') m(h, 'tresor.fehlt', 'warn');
  else if (tr?.zustand === 'verloren') m(h, 'tresor.verloren', 'schlecht');
  else if (tr?.zustand === 'falsch') m(h, 'tresor.falsch', 'schlecht');
  else if (tr && tr.eingebunden === false) m(h, 'tresor.volume', 'warn');
  else if (tr?.betroffen) m(h, 'tresor.betroffen', 'warn');
  for (const p of u.postfachAnmeldung ?? [])
    if (p.zustand === 'abgelaufen') m(h, `postfach.abgelaufen:${p.id}`, 'schlecht');
    else m(h, `postfach.anmelden:${p.id}`, 'warn');
}

function ablageUndAnbindung(u: UebersichtEingabe, h: Liste, mitNotfallblatt: boolean) {
  const eo = u.eingangsordner;
  if (eo) {
    for (const w of eo.warnungen) m(h, `eingangsordner.${w}`, 'warn');
    for (const o of eo.ohnePerson) m(h, `eingangsordner.ohne-person:${o}`, 'warn');
    for (const x of eo.umbenennen) m(h, `eingangsordner.umbenennen:${x.neu}`, 'warn');
  }
  if (u.sicherung) sicherungsMeldungen(u.sicherung, mitNotfallblatt, h);
  if (u.exporte?.imSicherungsordner) m(h, 'export.im-sicherungsordner', 'schlecht');
  if (u.exporte?.umzug) m(h, 'export.umzug', u.exporte.umzug.uebrig ? 'schlecht' : 'info');
  anbindung(u, h);
}

function anbindung(u: UebersichtEingabe, h: Liste) {
  if (u.anbindung?.ohneVolume) m(h, 'datenbank.ohne-volume', 'schlecht');
  if (u.anbindung?.umgebung === 'abweichend') m(h, 'anbindung.abweichend', 'warn');
  if (u.anbindung?.neustartNoetig) m(h, 'anbindung.neustart', 'warn');
  if (u.anbindung?.md5) m(h, 'datenbank.md5', 'warn');
  if (u.lasttestAbbruch) m(h, 'lasttest', 'warn');
  if (u.demodaten) m(h, 'demodaten', 'info');
}

function paketeUndEinrichtung(u: UebersichtEingabe, h: Liste) {
  for (const p of u.paketeEinstellungen ?? []) m(h, `paket-einstellungen:${p.id}`, 'warn');
  // Bitten um ein Paket (#1920): je Paket eine Meldung.
  for (const paket of new Set((u.paketBitten ?? []).map((b) => b.paket))) m(h, `paket.bitte:${paket}`, 'info');
  if (u.kiTypen?.bisher && u.darf?.pakete === 'netz') m(h, 'ki.typen', 'info');
  const z = u.zuordnen;
  if (z?.hinweis && (z.nie.length || (z.bisherAn.length > 0 && u.darf?.selbst !== 'alles'))) m(h, 'post.zuordnen', 'info');
  einrichtung(u, h);
}

function einrichtung(u: UebersichtEingabe, h: Liste) {
  const nachholen = new Set(u.empfohlenFehlt ? ['optional'] : ['optional', 'pakete']);
  for (const x of u.einrichtung?.uebersprungen ?? [])
    if (nachholen.has(x) && !(x === 'optional' && (u.mail || u.nurHier))) m(h, `einrichtung:${x}`, 'info');
  if (u.zweitePerson) m(h, 'verwaltung.zweite-person', 'info');
  if (u.neuigkeiten) m(h, 'version.neu', 'info');
  if (variablenHinweis(u.variablen ?? [])) m(h, 'variablen', 'info');
  paketeUndDarf(u, h);
}

function paketeUndDarf(u: UebersichtEingabe, h: Liste) {
  if (u.beschaedigt?.length) m(h, 'pakete.beschaedigt', 'warn');
  if (u.angehalten?.length) m(h, 'pakete.angehalten', 'warn');
  for (const p of u.fehlerGehaeuft ?? []) m(h, `paket-fehler:${p.id}`, 'warn');
  darfHinweise(u, h);
  if (u.regionspaket) m(h, u.regionspaket === 'installiert' ? 'region.installiert' : 'region.angebot', 'info');
}

/** Einmalige Hinweise zu „Was Ablago darf“ (#1562, #2389). */
function darfHinweise(u: UebersichtEingabe, h: Liste) {
  if (u.darfNeu) m(h, 'darf.neu', 'info');
  if (u.paketeBeiBedarf) m(h, 'pakete.bei-bedarf', 'info');
}

function mailUndTexterkennung(u: UebersichtEingabe, h: Liste) {
  if (!u.mail && !u.nurHier) m(h, 'mail', 'warn');
  const umstieg = u.texterkennungPaket === false && (u.umstieg ?? !u.empfohlenFehlt);
  const fehlt = u.empfohlenFehlt;
  const liste = fehlt ? (umstieg ? fehlt.filter((id) => id !== 'texterkennung') : fehlt) : [];
  if (liste.length) m(h, 'pakete.empfohlen', liste.includes('texterkennung') && u.texterkennung?.paket ? 'warn' : 'info');
  if (u.fehlermeldungen) m(h, 'fehlermeldungen', 'warn');
  if (umstieg) m(h, 'texterkennung.paket', u.texterkennung?.paket ? 'warn' : 'info');
  werkzeuge(u, h);
}

function werkzeuge(u: UebersichtEingabe, h: Liste) {
  for (const art of u.werkzeugeFehlen ?? (u.schriftenFehlen ? ['schriften'] : []))
    m(h, art === 'schriften' ? 'schriften.fehlen' : `werkzeug.fehlt:${art}`, art === 'poppler' ? 'schlecht' : 'warn');
  if (u.texterkennung?.fehler) m(h, 'texterkennung.fehler', 'warn');
  if ((u.texterkennungZeitgrenze ?? 0) > 0) m(h, 'texterkennung.zeitgrenze', 'warn');
}

function aufgabenUndMappen(u: UebersichtEingabe, h: Liste) {
  const ae = u.aufgabenEmpfaenger;
  if (ae?.ungueltig) m(h, 'konfiguration.aufgabenempfaenger', 'warn');
  else if (ae && !ae.benutzerId && ae.moeglich > 0) m(h, 'aufgabenempfaenger', 'info');
  for (const k of KONFIGURATION_ARTEN) if (u.konfiguration?.[k]?.length) m(h, `konfiguration.${k}`, 'warn');
  if (u.dateienFehlen) m(h, 'dateien.fehlen', 'schlecht');
  if (u.dateienBefund) m(h, `dateien.befund:${u.dateienBefund.am}`, 'schlecht');
  if (u.ohneLeserecht) m(h, 'aufgaben.ohne-leserecht', 'warn');
  if (u.aufgaben?.ohneEmpfaenger) m(h, 'aufgaben.ohne-empfaenger', 'info');
  if (u.unpassend) m(h, 'mappen.unpassend', 'info');
}

/** Meldungen der Übersicht mit Schlüssel und Schwere – dieselben Schlüssel wie `hinweiseAus` in der Oberfläche. */
export function meldungenAus(u: UebersichtEingabe, mitNotfallblatt: boolean): Meldung[] {
  const h: Liste = [];
  sicherheitUndBetrieb(u, h);
  automatisierungen(u, h);
  lastUndWartung(u, h);
  tresorUndPostfaecher(u, h);
  ablageUndAnbindung(u, h, mitNotfallblatt);
  paketeUndEinrichtung(u, h);
  mailUndTexterkennung(u, h);
  aufgabenUndMappen(u, h);
  return h;
}

/** Code nach außen: Schlüssel ohne den Teil nach „:“, wenn er eine Id oder einen Namen trägt (feste Werte bleiben). */
export function code(schluessel: string): string {
  const [art, rest] = schluessel.split(':', 2);
  return rest !== undefined && (art === 'werkzeug.fehlt' || art === 'einrichtung') ? `${art}:${rest}` : art;
}

/** Warnungen für den Betriebszustand: was die Übersicht offen zeigt (bewusst akzeptierte zählen nicht), je Code mit Stufe und Anzahl. */
export function warnungenAus(u: UebersichtEingabe, mitNotfallblatt: boolean): Betriebszustand['warnungen'] {
  const { offen } = ordneMeldungen(meldungenAus(u, mitNotfallblatt), u.akzeptiert ?? {});
  const je = new Map<string, { code: string; stufe: Stufe; anzahl: number }>();
  const zahl = { kritisch: 0, warnung: 0, hinweis: 0 };
  for (const x of offen) {
    const stufe = STUFE[x.art];
    zahl[stufe]++;
    const k = `${code(x.schluessel)}|${stufe}`;
    const e = je.get(k);
    if (e) e.anzahl++;
    else je.set(k, { code: code(x.schluessel), stufe, anzahl: 1 });
  }
  return { ...zahl, codes: [...je.values()] };
}

/** Zustand der Sicherung in einem Wort; `keine`, solange es keine Sicherung gibt oder kein Schlüssel eingerichtet ist. */
export function sicherungszustand(z: SicherungsEingabe): { zustand: Sicherungszustand; letzteErfolgreiche: string | null } {
  const letzte = z.letzte?.ende ?? null;
  const erste = ersteAktuell(z);
  if (erste?.status === 'fehler' || z.fehler) return { zustand: 'fehlgeschlagen', letzteErfolgreiche: letzte };
  if (!z.schluessel || !z.letzte) return { zustand: 'keine', letzteErfolgreiche: letzte };
  return { zustand: z.zuAlt ? 'zu-alt' : 'ok', letzteErfolgreiche: letzte };
}
