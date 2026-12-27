/**
 * Den nächsten Brief im Voraus laden (#2348): Während die Person „Neue Post“ Brief für Brief durchgeht, holt die
 * Oberfläche für den folgenden schon alles, was die Seite zeigt – Mappe, Vorschlag, Felder, Abgleich, Wörter und die
 * ersten Seitenbilder. Beim Weiterklicken steht er sofort da. Für den übernächsten rechnet nur der Server vor.
 *
 * Der Vorrat hält kurz und jede Antwort gilt einmal: Wer sie nimmt, bekommt sie ohne zweite Anfrage; fehlt sie, ist sie
 * alt oder fehlgeschlagen, fragt die Seite wie bisher. Entstand aus dem Brief eine neue Mappe, verfallen Felder und
 * Abgleich (`vergissTreffer`), weil sie ein Treffer für den nächsten sein kann; der Server prüft dann seinen vorberechneten
 * Stand. „Wohin gehört das?“ bleibt, wie auf dem Server.
 */
import type { AngebotBeimAusfuellen } from '../../../../shared/src/angebote';
import { kannAusPost, darfErstellen, type Mappentyp } from '../../../../shared/src/model';
import { kannSchwaerzen } from '../../../../shared/src/schwaerzen';
import { dokumenteApi, schwaerzBildUrl } from '../../api/dokumente';
import { mappenApi, type MappeDetails } from '../../api/mappen';
import { werkbankApi, type AngebotsAntwort } from '../../api/werkbank';
import { erkennungsDokumente, postDokumente } from './hilfen';

/** So lange gilt eine vorausgeladene Antwort. */
const GILT_MS = 3 * 60_000;
/** So lange eine von selbst abgerufene Antwort eines Pakets. */
const ANGEBOT_GILT_MS = 30 * 60_000;
/** So viele Seitenbilder des nächsten Briefs – mehr sieht man beim Öffnen nicht. */
const BILDER = 2;

interface Eintrag {
  bis: number;
  wert: Promise<unknown>;
  /** Sobald sie da ist: zum Zeigen ohne Umweg über ein Promise. */
  da?: unknown;
}
const vorrat = new Map<string, Eintrag>();

const gueltig = (key: string): Eintrag | undefined => {
  const e = vorrat.get(key);
  if (e && Date.now() > e.bis) {
    vorrat.delete(key);
    return undefined;
  }
  return e;
};

/** In den Vorrat holen, falls dort noch nichts Gültiges liegt; Fehlschläge bleiben nicht liegen. */
function hole<T>(key: string, laden: () => Promise<T>, gilt = GILT_MS): Promise<T> {
  const da = gueltig(key);
  if (da) return da.wert as Promise<T>;
  const e: Eintrag = { bis: Date.now() + gilt, wert: laden() };
  vorrat.set(key, e);
  e.wert.then(
    (w) => void (e.da = w),
    () => {
      if (vorrat.get(key) === e) vorrat.delete(key);
    },
  );
  return e.wert as Promise<T>;
}

/** Aus dem Vorrat nehmen (gilt einmal), sonst jetzt laden. */
export function ausVorrat<T>(key: string, laden: () => Promise<T>): Promise<T> {
  const e = gueltig(key);
  if (!e) return laden();
  vorrat.delete(key);
  return (e.wert as Promise<T>).catch(laden);
}

/** Die vorausgeladene Mappe, wenn sie schon da ist – ohne sie aus dem Vorrat zu nehmen. */
export const vorausMappe = (id: string) => gueltig(schluessel.mappe(id))?.da as MappeDetails | undefined;

/** Schlüssel im Vorrat; die Hooks der Seite fragen mit denselben. */
export const schluessel = {
  mappe: (id: string) => `mappe:${id}`,
  bereit: (id: string) => `bereit:${id}`,
  klass: (doks: string) => `klass:${doks}`,
  namen: (doks: string) => `namen:${doks}`,
  felder: (typId: string, doks: string) => `treffer:felder:${typId}:${doks}`,
  abgleich: (typId: string, doks: string) => `treffer:abgleich:${typId}:${doks}`,
  woerter: (x: { id: string; sha256: string }, archiv: boolean) => `woerter:${x.id}:${x.sha256}:${archiv}`,
};

/** Eine neue Mappe ist da: Felder und Abgleich neu fragen, sie kann dazugehören. */
function vergissTreffer() {
  for (const k of vorrat.keys()) if (k.startsWith('treffer:') || k.startsWith('bereit:')) vorrat.delete(k);
  // Fehlte für einen Verweis die Mappe, gibt es sie jetzt vielleicht; die übrigen Abrufe gelten weiter.
  for (const [k, e] of vorrat) if (k.startsWith('angebot:') && fehltMappe(e.da as AngebotsAntwort | undefined)) vorrat.delete(k);
}
const fehltMappe = (r: AngebotsAntwort | undefined) => !r || ('neu' in r && Object.keys(r.neu).length > 0);

/**
 * Angebot eines Pakets ohne Klick abrufen (#2349), nur wo der Server es erlaubt (`vonSelbst`). Anders als die übrigen
 * Antworten bleibt sie liegen: Wer den Brief noch einmal öffnet, löst keinen zweiten Abruf beim Dienst aus.
 */
export function angebotVonSelbst(typId: string, a: AngebotBeimAusfuellen, mappe?: string): Promise<AngebotsAntwort> {
  const key = ['angebot', typId, a.paket.id, a.schluessel, a.dokument, mappe ?? ''].join(':');
  return hole(key, () => werkbankApi.angebotAbrufen(typId, a, mappe ? { mappe } : {}), ANGEBOT_GILT_MS);
}

/** Reihe in „Neue Post“, wie sie zuletzt zu sehen war: Der nächste Brief kennt seinen Platz, bevor sie neu geladen ist. */
let reihe: { sicht: string; ids: string[] } | null = null;
export const gemerkteReihe = (sicht: string | null | undefined): string[] | null => (reihe && reihe.sicht === sicht ? reihe.ids : null);
export function merkeReihe(sicht: string, ids: string[]) {
  reihe = { sicht, ids };
}

/** Der Brief nach diesem; am Ende der Reihe wieder der erste. Steht er nicht (mehr) darin, der erste andere. */
export function folgender(ids: string[], id: string): string | undefined {
  const pos = ids.indexOf(id);
  return ids[pos + 1] ?? ids.find((x) => x !== id);
}

/** Dieser Brief ist erledigt: aus der Reihe nehmen und den nächsten nennen; undefined: Reihe unbekannt oder zu Ende. */
export function erledigtWeiter(sicht: string | null | undefined, id: string, neueMappe: boolean): string | undefined {
  if (neueMappe) vergissTreffer();
  vorrat.delete(schluessel.mappe(id));
  const ids = gemerkteReihe(sicht);
  if (!sicht || !ids) return undefined;
  const naechster = folgender(ids, id);
  merkeReihe(
    sicht,
    ids.filter((x) => x !== id),
  );
  return naechster === id ? undefined : naechster;
}

/** Alles, was die Seite für diesen Brief fragt – in der Reihenfolge, in der man es sieht. */
async function ladeVoraus(id: string, typen: Mappentyp[]) {
  const details = await hole(schluessel.mappe(id), () => mappenApi.mappe(id, true));
  for (const [i, x] of postDokumente(details).entries()) {
    const archiv = x.archivfassung?.stand === 'fertig';
    if (!kannSchwaerzen(x.mime) && !archiv) continue;
    const nurArchiv = !kannSchwaerzen(x.mime);
    const bild = (nr: number) => i === 0 && (new Image().src = schwaerzBildUrl(x, nr, archiv));
    bild(1);
    hole(schluessel.woerter(x, nurArchiv), () => dokumenteApi.wortpositionen(x.id, nurArchiv)).then(
      (w) => w.seiten.slice(1, BILDER).forEach((_, k) => bild(k + 2)),
      () => {},
    );
  }
  // Bei „Nichts von sich aus“ sagt der Server nein: Dann erkennt Ablago erst, wenn die Person den Brief öffnet.
  const { erkennen } = await hole(schluessel.bereit(id), () => mappenApi.vorbereiten(id));
  const doks = erkennungsDokumente(postDokumente(details)).map((x) => x.id);
  if (!erkennen || !doks.length) return;
  const key = doks.join(',');
  const klass = await hole(schluessel.klass(key), () => mappenApi.klassifizieren({ dokumente: doks }));
  hole(schluessel.namen(key), () => mappenApi.dokumentnamen(doks)).catch(() => {});
  hole(schluessel.abgleich('', key), () => mappenApi.abgleich({ dokumente: doks })).catch(() => {});
  const typ = typen.find((x) => x.id === klass.vorschlag?.typId && kannAusPost(x) && darfErstellen(x));
  if (!typ) return;
  hole(schluessel.felder(typ.id, key), () => werkbankApi.vorschlaege(typ.id, { dokumente: doks })).then(
    // Was Ablago ohne Klick abrufen darf (#2349), gleich mit: Auch darauf wartet dann niemand.
    (r) => r.angebote?.filter((a) => a.vonSelbst).forEach((a) => void angebotVonSelbst(typ.id, a).catch(() => {})),
    () => {},
  );
  hole(schluessel.abgleich(typ.id, key), () => mappenApi.abgleich({ dokumente: doks, typ: typ.id })).catch(() => {});
}

/** Den nächsten laden, danach den übernächsten auf dem Server vorrechnen lassen; Fehler bleiben still. */
export async function bereiteVor(naechster: string, danach: string | undefined, typen: Mappentyp[]) {
  try {
    await ladeVoraus(naechster, typen);
    if (danach) await hole(schluessel.bereit(danach), () => mappenApi.vorbereiten(danach));
  } catch {
    // Dann lädt die Seite beim Öffnen wie bisher.
  }
}
