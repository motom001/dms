/**
 * E-Rechnung über den Zusatzdienst (#2140): ohne Adresse nichts Neues; mit Adresse erkennt Ablago E-Rechnungen (XML),
 * fragt den Dienst, merkt sich das Ergebnis, zeigt die Ansicht ohne Skripte. Antworten des Dienstes werden geprüft;
 * ist er nicht erreichbar, gibt es einen Satz statt eines Fehlers. Der HTTP-Teil gegen einen kleinen Server.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { ERechnungDienst, Zusatzdienst, ZusatzdienstFehler } from '../src/erechnung';
import { speicherRepo } from '../src/repo/speicher';
import { bereicheDerRoute } from '../src/werkbank/verwaltungsbereiche';
import type { Pruefung } from '../../shared/src/erechnung-pruefung';

const XML = await readFile(new URL('../../shared/leistungen/testdateien/rechnung.xml', import.meta.url));
const PRUEFUNG: Pruefung = {
  ergebnis: 'fehler',
  regelwerk: 'EN16931 (CII)',
  konfiguration: 'Validator Configuration XRechnung 3.0.2',
  meldungen: [{ stufe: 'fehler', code: 'BR-CO-10', text: 'Summe passt nicht' }],
  weitereMeldungen: 0,
  am: new Date().toISOString(),
};

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const aufrufe: string[] = [];
  const e = new ERechnungDienst(d.kern, {
    eingebettet: async () => null,
    dienst: (adresse) => ({
      status: async () => ({
        validator: '1.6.3',
        konfiguration: 'XRechnung 3.0.2',
        konfigurationStand: '2026-08-31',
        visualisierung: 'v2026-12-03',
      }),
      pruefe: async (xml) => {
        aufrufe.push(`pruefe ${adresse} ${xml.length}`);
        return PRUEFUNG;
      },
      zeige: async (_xml, sprache) => {
        aufrufe.push(`zeige ${sprache}`);
        return `<html lang="${sprache}"><head><script>alert(1)</script></head><body><div class="divHide">x</div></body></html>`;
      },
    }),
  });
  const typ = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    felder: [{ key: 'nr', label: 'Nr', typ: 'text', pflicht: true }],
    register: [
      { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr'] },
      { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
    ],
  });
  const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: 'R-1' } });
  const hoch = async (name: string, inhalt: Buffer, typAngabe: string) =>
    (await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name, typ: typAngabe }, inhalt, null)).dokument.id;
  return { d, e, aufrufe, hoch };
}

describe('E-Rechnung über den Zusatzdienst (#2140)', () => {
  it('ohne Adresse: nur „kein Dienst“, ohne die Datei zu lesen', async () => {
    const { e, aufrufe, hoch } = await aufbau();
    const id = await hoch('rechnung.xml', XML, 'application/xml');
    assert.deepEqual(await e.stand(id), { dienst: false, erechnung: false });
    await assert.rejects(e.ansicht(id, 'de'), (x) => x instanceof Fachfehler && x.status === 404);
    assert.deepEqual(aufrufe, []);
  });

  it('mit Adresse: XML-E-Rechnung geprüft und gemerkt; andere XML-Datei ist keine', async () => {
    const { e, aufrufe, hoch } = await aufbau();
    assert.deepEqual(await e.setze({ adresse: 'e-rechnung:8080/' }), { adresse: 'http://e-rechnung:8080' });
    const id = await hoch('rechnung.xml', XML, 'application/xml');
    const s = await e.stand(id);
    assert.equal(s.erechnung, true);
    assert.equal(s.pruefung?.ergebnis, 'fehler');
    assert.equal((await e.stand(id)).pruefung?.meldungen[0]?.code, 'BR-CO-10');
    assert.equal(aufrufe.filter((x) => x.startsWith('pruefe')).length, 1, 'zweites Mal aus dem Gedächtnis');
    const anderes = await hoch('liste.xml', Buffer.from('<?xml version="1.0"?><liste><a/></liste>'), 'application/xml');
    assert.deepEqual(await e.stand(anderes), { dienst: true, erechnung: false });
    await assert.rejects(e.ansicht(anderes, 'de'), (x) => x instanceof Fachfehler && x.status === 422);
  });

  it('lesbare Ansicht: ohne Skripte, alle Reiter sichtbar, in der gewünschten Sprache', async () => {
    const { e, hoch } = await aufbau();
    await e.setze({ adresse: 'http://e-rechnung:8080' });
    const id = await hoch('rechnung.xml', XML, 'application/xml');
    const a = await e.ansicht(id, 'en');
    const html = a.html.toString('utf8');
    assert.match(a.name, /^rechnung \(.+\)\.html$/);
    assert.doesNotMatch(html, /<script/i);
    assert.match(html, /\.divHide\{display:block!important\}/);
    assert.match(html, /lang="en"/);
  });

  it('leere Adresse schaltet ab; ungültige Adresse wird abgelehnt', async () => {
    const { e } = await aufbau();
    await e.setze({ adresse: 'http://e-rechnung:8080' });
    assert.deepEqual(await e.setze({ adresse: '' }), { adresse: '' });
    assert.deepEqual(await e.einstellung(), { adresse: '' });
    await assert.rejects(e.setze({ adresse: 'ftp://x' }), (x) => x instanceof Fachfehler && x.status === 422);
    await assert.rejects(e.teste({}), (x) => x instanceof Fachfehler && x.status === 422);
  });

  it('Routen der Werkbank gehören zum Bereich „pakete“', () => {
    assert.deepEqual(bereicheDerRoute('PUT', '/api/werkbank/erechnung'), ['pakete']);
    assert.deepEqual(bereicheDerRoute('POST', '/api/werkbank/erechnung/test'), ['pakete']);
  });
});

describe('Zusatzdienst über HTTP (#2140)', () => {
  const server: Server = createServer((q, r) => {
    let rumpf = '';
    q.on('data', (c) => (rumpf += c));
    q.on('end', () => {
      if (q.url === '/status') {
        r.setHeader('content-type', 'application/json');
        r.end(
          JSON.stringify({
            dienst: 'ablago-e-rechnung',
            validator: '1.6.3',
            konfiguration: 'XRechnung',
            konfigurationStand: 'x',
            visualisierung: 'y',
          }),
        );
      } else if (q.url === '/pruefen') {
        r.setHeader('content-type', 'application/json');
        r.end(
          JSON.stringify({
            ergebnis: rumpf.includes('kaputt') ? 'fehler' : 'gueltig',
            regelwerk: 'EN16931 (CII)',
            konfiguration: 'k',
            meldungen: [{ stufe: 'unbekannt', code: 'X', text: 'a\u0000b', zeile: 3 }, { stufe: 'fehler', text: '' }, 'unsinn'],
            weitereMeldungen: 2,
          }),
        );
      } else if (q.url?.startsWith('/anzeigen')) {
        r.setHeader('content-type', 'text/html; charset=utf-8');
        r.end(`<html lang="${q.url.endsWith('en') ? 'en' : 'de'}"></html>`);
      } else if (q.url === '/gross') {
        r.setHeader('content-type', 'application/json');
        r.end('x'.repeat(2 * 1024 * 1024));
      } else {
        r.statusCode = 422;
        r.end('{}');
      }
    });
  });
  const bereit = new Promise<string>((ok) =>
    server.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)),
  );
  after(() => server.close());

  it('Status, Prüfen (Antwort geprüft und bereinigt), Anzeigen', async () => {
    const z = new Zusatzdienst(await bereit);
    assert.equal((await z.status()).validator, '1.6.3');
    const p = await z.pruefe('<x>kaputt</x>');
    assert.equal(p.ergebnis, 'fehler');
    assert.deepEqual(p.meldungen, [{ stufe: 'hinweis', code: 'X', text: 'a b', zeile: 3 }]);
    assert.equal(p.weitereMeldungen, 2);
    assert.equal(await z.zeige('<x/>', 'en'), '<html lang="en"></html>');
  });

  it('nicht erreichbar, falsche Antwort, zu groß: ZusatzdienstFehler mit Art', async () => {
    const art = (a: string) => (x: unknown) => x instanceof ZusatzdienstFehler && x.art === a;
    await assert.rejects(new Zusatzdienst('http://127.0.0.1:1').status(), art('nicht-erreichbar'));
    const z = new Zusatzdienst(await bereit, (u, i) => fetch(u.replace('/status', '/gross'), i));
    await assert.rejects(z.status(), art('antwort'));
    const abgelehnt = new Zusatzdienst(await bereit, (u, i) => fetch(u.replace('/pruefen', '/anders'), i));
    await assert.rejects(abgelehnt.pruefe('<x/>'), art('abgelehnt'));
  });
});
