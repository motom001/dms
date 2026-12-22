import {
  istAufruf,
  istBetrieb,
  istPaketWenn,
  type DannKarte,
  type Kontextdaten,
  type UndKarte,
  type WennBetrieb,
  type WennKarte,
} from '../../../../shared/src/automatisierung';
import { istBetriebWenn } from '../../../../shared/src/ereignisse';
import type { Mappentyp } from '../../../../shared/src/model';
import { bedingungsfelder, OPERATOREN_JE_ART } from '../../../../shared/src/sichten';
import { grundArt, neueId, PAKET_KARTE } from './hilfen';

/** Neue Karten aus dem Katalog, mit sinnvollen Vorgaben (#675; seit #2310 getrennt von ihren Sätzen). */

const ZEITPLAN_NEU: WennKarte = { art: 'zeitplan', uhrzeit: '07:00', tage: [1, 2, 3, 4, 5], feiertage: false, jeBenutzer: false };
/** Neue Wenn-Karte; der Mappentyp bleibt, wo er passt. */
export function neueWenn(art: string, alt: WennKarte, typ: Mappentyp | null, k: Kontextdaten): WennKarte {
  if (art === 'datum')
    return {
      art: 'datum',
      typ: typ?.id ?? k.typen.find((x) => x.system !== 'benutzer' && x.system !== 'rolle')?.id ?? '',
      feld: '',
      vorlauf: 7,
      einheit: 'tage',
      uhrzeit: '07:00',
      wiederholung: null,
    };
  if (art === 'zeitplan') return { ...ZEITPLAN_NEU };
  // Werkbank-Karten (#677): ohne Mappentyp; „Protokollmeldung“ zunächst ab Fehler, alle Module.
  if (art === 'protokoll.meldung') return { art, stufe: 'error', modul: null, enthaelt: null };
  if (istBetriebWenn(art)) return { art } as WennBetrieb;
  // Aufruf von außen (#679): zunächst ohne Parameter; Adresse und Geheimnis nach dem Speichern.
  if (art === 'aufruf') return { art: 'aufruf', parameter: [] };
  if (art.startsWith('paket:')) return paketWennNeu(art, k);
  return { art: art as never, typ: typBleibt(alt) };
}

/** Mappentyp, der beim Wechsel der Wenn-Karte bleibt: nur von Karten mit Mappentyp. */
const typBleibt = (alt: WennKarte) =>
  alt.art === 'zeitplan' || istBetrieb(alt) || istAufruf(alt) || istPaketWenn(alt)
    ? null
    : alt.art === 'datum'
      ? alt.typ
      : (alt.typ ?? null);

/** Wenn-Karte eines Pakets (#1318) aus dem Wert „paket:<Paket>:<Karte>“; Werte und Mappe wie angemeldet. */
function paketWennNeu(art: string, k: Kontextdaten): WennKarte {
  const [, paket = '', karte = ''] = art.split(':');
  const kk = paketWennKarte(k, paket, karte);
  const mappe = !!kk?.typen?.length;
  return { art: 'paket', paket, karte, werte: kk?.werte?.map((x) => x.schluessel) ?? [], mappe, ...(mappe ? { typ: null } : {}) };
}
export const paketWennKarte = (k: Kontextdaten, paket: string, karte: string) =>
  k.pakete?.find((p) => p.id === paket)?.wennKarten?.find((x) => x.schluessel === karte);

export function neueUnd(art: string, typ: Mappentyp | null): UndKarte {
  if (art === 'ansicht') return { art: 'ansicht', sicht: '' };
  if (art === 'favorit') return { art: 'favorit', von: { art: 'person', id: '' } };
  if (art === 'gruppe') return { art: 'gruppe', modus: 'eine', karten: [] };
  // Merkmal der Ablage (#1032): „Ablage wird beruflich genutzt“, umkehrbar über „nicht“.
  if (art === 'merkmal') return { art: 'bedingung', bedingung: { art: 'merkmal', merkmal: 'beruflich' } };
  const f = bedingungsfelder(typ ? [typ] : [])[0];
  return { art: 'bedingung', bedingung: { art: 'feld', feld: f.key, op: OPERATOREN_JE_ART[f.art][0] } };
}

/** „Paket nach Zeitplan ausführen“ – oder eine Karte aus einem Paket (#680): Paket und Aufgabe (= Schlüssel der Karte) stehen fest. */
function neuePaketKarte(art: string, k: Kontextdaten): DannKarte {
  const pk = PAKET_KARTE.exec(art);
  return pk
    ? { id: neueId(), art: 'paket', paket: pk[1], aufgabe: pk[2] }
    : { id: neueId(), art: 'paket', paket: (k.pakete ?? []).find((p) => p.zeitplan)?.id ?? '', aufgabe: null };
}

/** Im Katalog zwei Einträge für dieselbe Karte: „Aufgabe geben“ und „Benachrichtigen“. */
export const BENACHRICHTIGUNG = 'benachrichtigung';

export function neueDann(art: string, w: WennKarte, k: Kontextdaten): DannKarte {
  if (grundArt(art) === 'paket') return neuePaketKarte(art, k);
  if (art === 'feld') return { id: neueId(), art: 'feld', werte: {} };
  if (art === 'feld_verknuepft') return { id: neueId(), art: 'feld_verknuepft', ueber: '', werte: {} };
  if (art === 'auskunft')
    return { id: neueId(), art: 'auskunft', was: w.art === 'mappe.geloescht' ? 'zurueckziehen' : 'melden', person: '' };
  if (art === 'zusammenfassung' || art === 'favoriten' || art === 'sicherung') return { id: neueId(), art };
  // Nach außen (#671): Adresse vorbelegt mit dem ersten freigegebenen Ziel; Inhalt „nur Meldung“.
  if (art === 'url')
    return { id: neueId(), art: 'url', adresse: k.ziele?.[0]?.adresse ?? '', methode: 'POST', parameter: [], inhalt: 'meldung' };
  if (art === 'email') return { id: neueId(), art: 'email', an: [], betreff: '', text: '' };
  if (art === 'anmeldeschutz') return { id: neueId(), art: 'anmeldeschutz', was: w.art === 'benutzer.gesperrt' ? 'konto' : 'sammel' };
  if (art === 'aufgabe') return { id: neueId(), art: 'aufgabe', als: 'aufgabe', empfaenger: [], text: '', faellig: 7 };
  if (art === BENACHRICHTIGUNG) return { id: neueId(), art: 'aufgabe', als: 'benachrichtigung', empfaenger: [], text: '', faellig: null };
  return { id: neueId(), art: 'stopp' };
}
