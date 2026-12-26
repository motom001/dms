/**
 * Fragen eines Pakets in einem Aufruf für einen Benutzer (#2165, Kalender): Das Paket liest nicht mit seinem
 * Dienstkonto, sondern mit der Schnittmenge aus den Rechten der Person und den bestätigten Rechten des Pakets
 * (`benutzerImPaket`). Wer gemeint ist, steht im Lauf auf dem Server – das Paket kann nicht im Namen eines anderen
 * fragen. Erlaubt sind nur zwei Lese-Anfragen:
 *
 * - `GET /termine?von=&bis=[&favoriten=1]` – dieselbe Rechnung wie „Zu erledigen → Monat“,
 * - `GET /aufgaben?empfaenger=ich&offen=1` – die eigenen offenen Aufgaben.
 *
 * Beide nur mit Id, Datum, Art und Mappe; Titel und Mappennamen nur, wenn die Person sie mitschicken lässt. Alles andere
 * 403. Der eigene Speicher des Pakets bleibt wie sonst (null = wie sonst beantworten).
 */
import type { Termin } from '../../../shared/src/fristen';
import type { Dienst } from '../dienst/dienst';
import { t as tx } from '../sprache/sprache';
import type { Hostantwort } from './hostanfrage';
import type { VomLaeufer } from './prozess';

/** Wer im Lauf gemeint ist und ob Titel mitgehen dürfen. */
export interface BenutzerLauf {
  paket: string;
  benutzer: string;
  titel: boolean;
  /** Aufräumen (#2166): nichts aus der Ablage lesen – nur den eigenen Speicher. */
  nurAufraeumen?: boolean;
}

type Frage = Extract<VomLaeufer, { art: 'frage' }>['anfrage'];

const json = (status: number, x: unknown): Hostantwort => ({ status, body: new TextEncoder().encode(JSON.stringify(x)) });
const verboten = () => json(403, { fehler: tx('meldungen.paketaktionen.benutzer-verboten') });

/** Nur genau diese Parameter (Wert egal: null), sonst null. */
function parameter(u: URL, erlaubt: Record<string, string | null>, pflicht: string[]): Record<string, string> | null {
  const p: Record<string, string> = {};
  for (const [k, v] of u.searchParams) {
    if (!(k in erlaubt) || k in p || (erlaubt[k] !== null && erlaubt[k] !== v)) return null;
    p[k] = v;
  }
  return pflicht.every((k) => k in p) ? p : null;
}

export async function benutzerFrage(
  o: { dienst: Dienst; konten: { listeBenutzer(): Promise<ReadonlyArray<{ id: string; aktiv: boolean }>> } },
  lauf: BenutzerLauf,
  paket: string,
  q: Frage,
): Promise<Hostantwort | null> {
  if (lauf.paket !== paket) return verboten();
  if (q.art === 'speicher_lesen' || q.art === 'speicher_schreiben') return null;
  if (q.art !== 'api' || lauf.nurAufraeumen) return verboten();
  let a: { methode?: string; pfad?: string };
  try {
    a = JSON.parse(q.json);
  } catch {
    return json(400, { fehler: 'Ungültige Anfrage (JSON).' });
  }
  const pfad = String(a.pfad ?? '');
  if (String(a.methode ?? 'GET').toUpperCase() !== 'GET' || !/^\/[^\s]*$/.test(pfad) || pfad.includes('..')) return verboten();
  const u = new URL(pfad, 'http://paket.invalid');
  // Deaktivierte oder gelöschte Personen: nichts mehr lesen (Aufräumen braucht keine Termine).
  const b = (await o.konten.listeBenutzer()).find((x) => x.id === lauf.benutzer);
  if (!b?.aktiv) return verboten();
  if (u.pathname === '/termine') {
    const p = parameter(u, { von: null, bis: null, favoriten: null }, ['von', 'bis']);
    if (!p) return verboten();
    const z = await o.dienst.rechtepruefung.benutzerImPaket(lauf.benutzer, paket);
    const r = await o.dienst.fristen.termine(z, { von: p.von, bis: p.bis, favoriten: p.favoriten });
    const lesbar = await o.dienst.rechtepruefung.lesbare(
      z,
      r.eintraege.map((e) => e.mappeId),
    );
    return json(200, {
      heute: r.heute,
      von: r.von,
      bis: r.bis,
      eintraege: r.eintraege.filter((e) => lesbar.has(e.mappeId)).map((e) => terminFuerPaket(e, lauf.titel)),
    });
  }
  if (u.pathname === '/aufgaben') {
    if (!parameter(u, { empfaenger: 'ich', offen: '1' }, ['empfaenger', 'offen'])) return verboten();
    const z = await o.dienst.rechtepruefung.benutzerImPaket(lauf.benutzer, paket);
    const liste = (await o.dienst.vertretung.meineAufgaben({ id: lauf.benutzer, rolle: 'mitglied' }, z)).filter(
      (x) => (x.empfaengerId === lauf.benutzer || x.fuerMich) && !('verborgen' in x && x.verborgen),
    );
    const lesbar = await o.dienst.rechtepruefung.lesbare(
      z,
      liste.map((x) => x.mappeId),
    );
    return json(
      200,
      liste
        .filter((x) => lesbar.has(x.mappeId))
        .map((x) => ({
          id: x.id,
          art: x.art,
          datum: x.datum ?? null,
          mappeId: x.mappeId,
          ...(lauf.titel ? { text: x.text, mappeTitel: x.mappeTitel } : {}),
        })),
    );
  }
  return verboten();
}

/** Ein Termin für das Paket: Art, Datum, Ids – Text und Mappentitel nur mit „Titel mitschicken“. */
export function terminFuerPaket(e: Termin, titel: boolean) {
  return {
    art: e.art,
    datum: e.datum,
    mappeId: e.mappeId,
    typId: e.typId,
    faellig: e.faellig,
    ...(e.feldKey ? { feldKey: e.feldKey } : {}),
    ...(e.erinnerungId ? { erinnerungId: e.erinnerungId } : {}),
    ...(e.folgetermin ? { folgetermin: true } : {}),
    ...(titel ? { text: e.text, mappeTitel: e.mappeTitel } : {}),
  };
}
