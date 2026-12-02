/**
 * Arbeiter der Fuzz-Tests der Erkennung: prüft einen Fall nach dem anderen und meldet je Fall „gut“ oder den Fehler.
 * Er läuft in einem eigenen Thread, damit der Test einen Hänger (etwa einen regulären Ausdruck mit Rückverfolgung)
 * beenden und als Fund melden kann – im selben Thread käme der Test nie wieder dran.
 *
 * Geprüft wird, was die Erkennung mit fremden Eingaben macht:
 * - **Text** (aus PDF, Texterkennung, E-Mail): Angaben, Zeiträume, Typ aus der Überschrift, Mappen wiederfinden,
 *   Abgleich, Vorschläge je Typ, Fundstellen. Nichts darf werfen; Vorschläge gehören zu Feldern des Typs, passen zu
 *   ihrem Format und überstehen die Prüfung, die auch Antworten von Paketen durchlaufen.
 * - **E-Rechnung** (XML): `liesERechnung` wirft nie; der XML-Leser wirft nur XmlFehler; Text und Vorschläge aus einer
 *   gelesenen E-Rechnung entstehen ohne Fehler.
 * - **Antwort eines Pakets** (JSON, Erkennung und Codes): die Prüfung wirft nie und lässt nur Passendes durch.
 */
import assert from 'node:assert/strict';
import { parentPort } from 'node:worker_threads';
import {
  findeAngaben,
  findeMappen,
  findeZeitraeume,
  gleicheAb,
  musterAusHinweis,
  pruefeVorschlaege,
  typAusText,
  vorschlaegeAus,
  type Vorschlaege,
} from '../../../shared/src/erkennung';
import { erechnungText, vorschlaegeAusERechnung } from '../../../shared/src/erechnung';
import { formatFehler } from '../../../shared/src/feldformate';
import { stehtImText } from '../../../shared/src/klassifizierung';
import { liesERechnung } from '../../src/erkennung/erechnung';
import { liesCodeAntwort } from '../../src/erkennung/codes';
import { liesXml, XmlFehler } from '../../src/formate/xml';
import { MAPPEN, TYPEN } from './erkennung-vorlagen';

export type Fall = { art: 'text' | 'xml' | 'antwort'; eingabe: string };
export type Ergebnis = { gut: true; ms: number } | { gut: false; ms: number; fehler: string };

const HEUTE = new Date('2026-12-02T12:00:00Z');
const IDS = new Set(MAPPEN.map((m) => m.id));

/**
 * Jeder Vorschlag gehört zu einem Feld des Typs. Was die Prüfung danach durchlässt (dieselbe wie für Antworten von
 * Paketen, der Server ruft sie nach jeder Erkennung), passt zum Format des Felds.
 */
function pruefeVorschlaegeVon(typ: (typeof TYPEN)[number], v: Vorschlaege, woher: string) {
  for (const [k, x] of Object.entries(v)) {
    assert.ok(
      typ.felder.some((y) => y.key === k),
      `${woher}: Vorschlag für unbekanntes Feld ${k} (Typ ${typ.id})`,
    );
    assert.equal(typeof x.fundstelle, 'string', `${woher}: Fundstelle von ${k} ist kein Text`);
  }
  durchgelassen(typ, v, woher);
}

/** Was `pruefeVorschlaege` durchlässt, gehört zu einem Feld und passt zu dessen Format. */
function durchgelassen(typ: (typeof TYPEN)[number], antwort: unknown, woher: string) {
  for (const [k, x] of Object.entries(pruefeVorschlaege(typ, antwort).vorschlaege)) {
    const f = typ.felder.find((y) => y.key === k);
    assert.ok(f, `${woher}: Prüfung lässt unbekanntes Feld ${k} durch (Typ ${typ.id})`);
    const fehler = formatFehler(f, x.wert, { felder: typ.felder, werte: {} });
    assert.equal(fehler, null, `${woher}: ${typ.id}.${k} passt nicht zum Feld: ${JSON.stringify(x.wert)}`);
  }
}

function pruefeText(text: string) {
  const angaben = findeAngaben(text);
  JSON.stringify(angaben);
  for (const z of findeZeitraeume(text)) assert.ok(z.von <= z.bis, `Zeitraum mit Beginn nach Ende: ${JSON.stringify(z)}`);
  for (const schwach of [false, true]) {
    const f = typAusText(text, TYPEN, { schwach });
    if (f)
      assert.ok(
        TYPEN.some((t) => t.id === f.typId),
        `Typ aus Text: unbekannter Typ ${f.typId}`,
      );
  }
  for (const t of findeMappen(text, TYPEN, MAPPEN)) assert.ok(IDS.has(t.mappeId), `findeMappen: unbekannte Mappe ${t.mappeId}`);
  for (const ziel of TYPEN) {
    const a = gleicheAb(text, TYPEN, MAPPEN, ziel);
    for (const t of [...a.treffer, ...a.doppelt, ...Object.values(a.verweise).flat()])
      assert.ok(IDS.has(t.mappeId), `gleicheAb: unbekannte Mappe ${t.mappeId}`);
    for (const k of Object.keys(a.verweise))
      assert.ok(
        ziel.felder.some((f) => f.key === k),
        `gleicheAb: Verweis auf unbekanntes Feld ${k}`,
      );
    pruefeVorschlaegeVon(ziel, vorschlaegeAus(ziel, text, angaben, { heute: HEUTE }), 'vorschlaegeAus');
  }
  // Fundstellen eines Pakets: der Abgleich mit dem Text wirft nie.
  stehtImText(text, text.slice(0, 200));
  stehtImText(text.slice(0, 200), text);
  musterAusHinweis(text.slice(0, 300));
}

function pruefeXml(xml: string) {
  try {
    liesXml(xml, { zeichen: 4 * 1024 * 1024, tiefe: 64, elemente: 200_000 });
  } catch (e) {
    assert.ok(e instanceof XmlFehler, `XML-Leser wirft ${(e as Error)?.name}: ${(e as Error)?.message}`);
  }
  const r = liesERechnung(xml);
  if (!r.er) return;
  const text = erechnungText(r.er);
  assert.equal(typeof text, 'string');
  JSON.stringify(r);
  for (const typ of TYPEN) pruefeVorschlaegeVon(typ, vorschlaegeAusERechnung(typ, r.er), 'vorschlaegeAusERechnung');
  // Der Text der E-Rechnung geht wie jeder Volltext in die Erkennung.
  pruefeText(text);
}

function pruefeAntwort(json: string) {
  let antwort: unknown;
  try {
    antwort = JSON.parse(json);
  } catch {
    antwort = json;
  }
  for (const typ of TYPEN) durchgelassen(typ, antwort, 'Antwort eines Pakets');
  liesCodeAntwort(json);
}

const PRUEFUNG: Record<Fall['art'], (s: string) => void> = { text: pruefeText, xml: pruefeXml, antwort: pruefeAntwort };

parentPort?.on('message', (f: Fall) => {
  const start = performance.now();
  try {
    PRUEFUNG[f.art](f.eingabe);
    parentPort!.postMessage({ gut: true, ms: performance.now() - start } satisfies Ergebnis);
  } catch (e) {
    const x = e as Error;
    parentPort!.postMessage({
      gut: false,
      ms: performance.now() - start,
      fehler: `${x?.name}: ${x?.message}\n${x?.stack ?? ''}`,
    } satisfies Ergebnis);
  }
});
