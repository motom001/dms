/**
 * Daten für die Werkbank-Suche (#2204): Benutzer, Einstellungen der Pakete und eine Auswahl der Einstellungen des
 * Haushalts, je mit aktuellem Wert. Nur, was die Person verwalten darf; Geheimnisse nie, nur ob eins gesetzt ist.
 * Die Oberfläche baut daraus die Einträge und sucht selbst (`shared/src/werkbank-suche.ts`).
 */
import { istPerson, type Benutzer } from '../../../shared/src/model';
import { mitKern } from '../../../shared/src/paketkern';
import {
  beschreibungInSprache,
  istKernFeld,
  optionName,
  type EinstellungFeld,
  type EinstellungTyp,
} from '../../../shared/src/paketeinstellungen';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import type {
  FeldArt,
  SuchePaket,
  SuchePaketFeld,
  SuchePostfach,
  SucheEinstellungen,
  SuchWert,
  WerkbankSucheDaten,
} from '../../../shared/src/werkbank-suche';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import type { Einstellungsbeschreibung } from '../../../shared/src/paketeinstellungen';
import { leise } from '../protokoll/protokoll';

type Name = { id: string; name: string };

/** Woher die Suche ihre Daten holt – der Routenkontext reicht sie herein (werkbank.routen.ts). */
export interface SucheQuellen {
  benutzer(): Promise<Benutzer[]>;
  /** Weitere Rollen je Benutzer (Ids) und die Namen der Rollen. */
  weitereRollen(): Promise<Map<string, string[]>>;
  rollen(): Promise<Name[]>;
  pakete(): Promise<InstalliertesPaket[]>;
  paketEinstellungen(id: string): Promise<{
    beschreibung: Einstellungsbeschreibung;
    werte: Record<string, unknown>;
    auswahl: { typen: Array<Name & { felder: Array<{ key: string; label: string }> }>; benutzer: Name[]; rollen: Name[]; sichten: Name[] };
  }>;
  region(): Promise<{
    region: { land: string; bundesland: string | null; zeitzone: string };
    laender: Record<string, string>;
    bundeslaender: Record<string, string>;
  }>;
  sicherungsplan: (() => Promise<{ aktiv: boolean; uhrzeit: string }>) | null;
  mail(): { aktiv: boolean; host: string; port: number; benutzer: string; passwortGesetzt: boolean; absender: string };
  webdav: (() => Promise<{ aktiv: boolean; nurLesend: boolean; aufbau: 'ansichten' | 'zugehoerigkeit' }>) | null;
  papierkorbTage(): Promise<number>;
  postfaecher: (() => Promise<Array<Omit<SuchePostfach, 'passwort'> & { passwortGesetzt: boolean }>>) | null;
}

const ART: Partial<Record<EinstellungTyp, FeldArt>> = {
  janein: 'schalter',
  zahl: 'zahl',
  datum: 'datum',
  auswahl: 'auswahl',
  mehrfachauswahl: 'auswahl',
  geheim: 'geheim',
  mappentyp: 'verweis',
  feld: 'verweis',
  benutzer: 'verweis',
  rolle: 'verweis',
  sicht: 'verweis',
};

type Namen = Map<string, string>;

/** Zugangsdaten in einer Adresse („http://name:passwort@server“) gehören nicht in die Suche (#2409). */
const ohneZugang = (s: string) => s.replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^/\s]*@/gi, '$1…@');

/** Wert eines Felds aus den Paket-Einstellungen, wie die Suche ihn zeigt (Verweise mit Namen, Optionen beschriftet). */
export function paketWert(f: EinstellungFeld, v: unknown, namen: Namen): SuchWert {
  if (v === undefined || v === null || v === '' || istKernFeld(f)) return null;
  if (f.typ === 'geheim') return { gesetzt: !!v && typeof v === 'object' && (v as { gesetzt?: unknown }).gesetzt === true };
  if (f.typ === 'janein') return v === true;
  if (f.typ === 'zahl') return typeof v === 'number' ? v : null;
  const liste = Array.isArray(v) ? v.map(String) : [String(v)];
  const text = liste.map((x) =>
    f.typ === 'auswahl' || f.typ === 'mehrfachauswahl' ? optionName(f, x) : ART[f.typ] === 'verweis' ? (namen.get(x) ?? x) : ohneZugang(x),
  );
  return Array.isArray(v) ? text : (text[0] ?? null);
}

async function pakete(q: SucheQuellen): Promise<SuchePaket[]> {
  const erg: SuchePaket[] = [];
  for (const p of await q.pakete()) {
    if (!mitKern(p.einstellungen, p)) continue;
    const e = await q.paketEinstellungen(p.id).catch(leise('Einstellungen des Pakets für die Suche', 'pakete'));
    if (!e) continue;
    const namen: Namen = new Map(
      [...e.auswahl.typen, ...e.auswahl.benutzer, ...e.auswahl.rollen, ...e.auswahl.sichten].map((x) => [x.id, x.name]),
    );
    for (const t of e.auswahl.typen) for (const f of t.felder) namen.set(f.key, f.label);
    const feld = (f: EinstellungFeld, w: unknown): SuchePaketFeld => ({
      name: f.name,
      art: ART[f.typ] ?? 'text',
      wert: paketWert(f, w, namen),
      ...(f.hilfe ? { hilfe: f.hilfe } : {}),
    });
    const abschnitte = beschreibungInSprache(e.beschreibung).bloecke.map((b) =>
      b.art === 'abschnitt'
        ? { titel: b.titel, felder: b.felder.map((f) => feld(f, e.werte[f.schluessel])) }
        : { titel: b.name, felder: b.felder.map((f) => feld(f, undefined)) },
    );
    erg.push({ id: p.id, name: p.name, abschnitte });
  }
  return erg;
}

async function benutzer(q: SucheQuellen) {
  const alle = (await q.benutzer()).filter((b) => istPerson(b));
  const rollen = await q.weitereRollen();
  const rollenNamen = new Map((await q.rollen()).map((r) => [r.id, r.name]));
  const name = (id: string | null) => (id ? (alle.find((x) => x.id === id)?.name ?? null) : null);
  return alle.map((b) => ({
    id: b.id,
    name: b.name,
    email: b.email,
    aktiv: b.aktiv,
    verwaltet: !!b.verwaltung?.length,
    rollen: (rollen.get(b.id) ?? []).map((r) => rollenNamen.get(r) ?? r),
    abwesenheit: b.abwesenheit
      ? { an: b.abwesenheit.an, von: b.abwesenheit.von, bis: b.abwesenheit.bis, vertreter: name(b.abwesenheit.vertreterId) }
      : null,
  }));
}

/** Postfächer: nur diese Felder – Passwort und Token bleiben auf dem Server. */
async function postfaecher(q: SucheQuellen): Promise<SuchePostfach[]> {
  return ((await q.postfaecher?.()) ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    aktiv: p.aktiv,
    server: p.server,
    port: p.port,
    benutzer: p.benutzer,
    passwort: p.passwortGesetzt,
    ordner: p.ordner,
    abstand: p.abstand,
  }));
}

async function einstellungen(q: SucheQuellen, darf: (bereich: string) => boolean): Promise<SucheEinstellungen> {
  const e: SucheEinstellungen = {};
  if (darf('region')) {
    // Namen wie auf der Seite Region: Länder und Bundesländer samt denen aus Regionspaketen.
    // Ohne eingerichtete Region (Tests, Teilaufbau) fehlt sie in der Suche; der Bereich selbst bleibt auffindbar.
    const s = await Promise.resolve()
      .then(() => q.region())
      .catch(leise('Region für die Werkbank-Suche', 'werkbank'));
    if (s)
      e.region = {
        land: s.laender[s.region.land] ?? s.region.land,
        bundesland: s.region.bundesland ? (s.bundeslaender[s.region.bundesland] ?? s.region.bundesland) : null,
        zeitzone: s.region.zeitzone,
      };
  }
  if (darf('sicherung') && q.sicherungsplan) {
    const p = await q.sicherungsplan();
    e.sicherung = { aktiv: p.aktiv, uhrzeit: p.uhrzeit || null };
  }
  if (darf('betrieb')) {
    const m = q.mail();
    e.mail = {
      aktiv: m.aktiv,
      server: m.host,
      port: m.port || null,
      benutzer: m.benutzer,
      passwort: m.passwortGesetzt,
      absender: m.absender,
    };
  }
  if (darf('webdav') && q.webdav) {
    const w = await q.webdav();
    e.webdav = { aktiv: w.aktiv, nurLesend: w.nurLesend, aufbau: w.aufbau };
  }
  if (darf('papierkorb')) e.papierkorb = { tage: await q.papierkorbTage() };
  return e;
}

/** Antwort von `GET /api/werkbank/sucheintraege` für die Person `wer`. */
export async function werkbankSucheDaten(q: SucheQuellen, wer: Benutzer): Promise<WerkbankSucheDaten> {
  const darf = (bereich: string) => darfBereich(wer, bereich);
  return {
    benutzer: darf('benutzer') ? await benutzer(q) : undefined,
    pakete: darf('pakete') ? await pakete(q) : undefined,
    postfaecher: darf('postfaecher') ? await postfaecher(q) : undefined,
    einstellungen: await einstellungen(q, darf),
  };
}
