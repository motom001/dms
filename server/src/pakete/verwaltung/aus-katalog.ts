/**
 * Ein Paket nur aus dem Katalog (#2646), zum Planen vor „Installieren“: Rechte, Einstellungen, Automatisierungen und
 * Namen stehen im signierten Katalog (`fragen`), das Archiv lädt Ablago erst zum Installieren. Es liest die Angaben mit
 * denselben Schritten wie das Archiv – und vergleicht beim Installieren, ob das Archiv genau das enthält.
 */
import { isDeepStrictEqual } from 'node:util';
import type { KatalogFragen, KatalogPaket, KatalogVersion } from '../../../../shared/src/pakete';
import type { Paket, PaketSicht, PaketTyp } from './format';
import type { Vorschau } from './plan';
import { liesAutomatisierungen } from './lesen-inhalt';
import { liesCodeTeil, WASM_KOPF } from './lesen-code';
import { neuerLeseLauf } from './lesen-lauf';

const AUTOMATISIERUNGEN = 'inhalt/automatisierungen.yaml';

const typenAus = (v: KatalogVersion, f: KatalogFragen): PaketTyp[] =>
  v.inhalt.mappentypen.map((x) => ({
    schluessel: x.schluessel,
    name: x.name,
    beschreibung: '',
    felder: (f.felder?.[x.schluessel] ?? []).map((y) => ({ ...y, typ: 'text' as const })),
    register: [],
  }));

const sichtenAus = (v: KatalogVersion, f: KatalogFragen): PaketSicht[] =>
  v.inhalt.sichten.map((s) => ({
    schluessel: s.schluessel,
    name: s.name,
    ...(f.eltern?.[s.schluessel] ? { eltern: f.eltern[s.schluessel] } : {}),
  }));

/**
 * Das Paket, soweit der Katalog es kennt; null, wenn er zu wenig sagt (ältere oder fremde Kataloge, ältere Versionen,
 * Regionspakete) oder die Angaben sich nicht lesen lassen – dann plant Ablago wie früher mit dem Archiv.
 */
export function paketAusKatalog(kp: KatalogPaket, v: KatalogVersion): Paket | null {
  const f = v.fragen;
  if (!f) return null;
  const m = {
    id: kp.id,
    code: f.code,
    mappenaktionen: f.mappenaktionen,
    abhaengigkeiten: v.abhaengigkeiten,
    inhalt: f.automatisierungen ? { automatisierungen: AUTOMATISIERUNGEN } : {},
  };
  const dateien = new Map<string, Buffer>();
  // JSON ist auch YAML: So lesen dieselben Schritte die Angaben wie aus einem Archiv.
  if (f.automatisierungen) dateien.set(AUTOMATISIERUNGEN, Buffer.from(JSON.stringify(f.automatisierungen)));
  if (f.modul) dateien.set('code/modul.wasm', WASM_KOPF);
  const typen = typenAus(v, f);
  const inhalt = neuerLeseLauf(dateien, [], m);
  // Was an einer Automatisierung nicht stimmt, sagt die Prüfung des Archivs; hier fehlen ihr die Einzelheiten der Felder.
  const { automatisierungen, zeitplanKarten } = liesAutomatisierungen(inhalt, typen);
  const code = neuerLeseLauf(dateien, [], m);
  const { einst, ma, code: teil } = liesCodeTeil(code, typen, zeitplanKarten);
  if (code.fehler.length) return null;
  return {
    manifest: {
      id: kp.id,
      name: kp.name,
      version: v.version,
      beschreibung: kp.beschreibung,
      autor: kp.autor,
      lizenz: kp.lizenz,
      dms: v.dms,
      abhaengigkeiten: v.abhaengigkeiten,
      ...(v.code ? { code: f.code ?? {} } : {}),
      ...(v.ergaenzt ? { ergaenzt: v.ergaenzt } : {}),
      ...((v.darf?.herausgeber ?? kp.herausgeber) ? { herausgeber: v.darf?.herausgeber ?? kp.herausgeber } : {}),
      ...(v.dienst ? { dienst: v.dienst } : {}),
      ...(kp.laender ? { laender: kp.laender } : {}),
      ...(kp.ersetzt ? { ersetzt: kp.ersetzt } : {}),
    },
    typen,
    sichten: sichtenAus(v, f),
    beispiele: [],
    wortlisten: [],
    automatisierungen,
    readme: '',
    einstellungen: einst.beschreibung,
    code: teil,
    ...(ma.aktionen.length ? { mappenaktionen: ma.aktionen } : {}),
  };
}

/** Was der Plan zusätzlich aus dem Katalog weiß: wie viele Beispiele es gibt – ihr Inhalt kommt erst mit dem Archiv. */
export function mitBeispielzahl(vorschau: Vorschau, v: KatalogVersion): Vorschau {
  const beispielDokumente = v.fragen?.beispieldokumente ?? { anzahl: 0, bytes: 0 };
  return { ...vorschau, beispiele: v.inhalt.beispiele, beispielDokumente };
}

/** Alles, wonach Ablago vor dem Installieren fragt oder was es dort zusichert – aus einem gelesenen Paket. */
const zugesichert = (p: Paket) =>
  JSON.parse(
    JSON.stringify({
      code: p.manifest.code !== undefined,
      rechte: p.code?.info ?? null,
      dienst: p.manifest.dienst ?? null,
      einstellungen: p.einstellungen,
      mappenaktionen: p.mappenaktionen ?? [],
      automatisierungen: p.automatisierungen,
      typen: p.typen.map((t) => [t.schluessel, t.name, t.felder.filter((f) => f.berechnet === true).map((f) => f.label)]),
      sichten: p.sichten.map((s) => [s.schluessel, s.name, s.eltern ?? null]),
    }),
  ) as unknown;

/** Enthält das Archiv genau das, was der Katalog vor dem Installieren gezeigt hat (#2646)? Ohne solche Angaben: ja. */
export function haeltKatalogEin(paket: Paket, kp: KatalogPaket, v: KatalogVersion): boolean {
  const gezeigt = paketAusKatalog(kp, v);
  return !gezeigt || isDeepStrictEqual(zugesichert(gezeigt), zugesichert(paket));
}
