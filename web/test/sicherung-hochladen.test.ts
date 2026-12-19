/**
 * Sicherung im Browser hochladen (#2270): in Stücken bis 8 MB mit SHA-256 je Stück; 409 → an der genannten Stelle
 * weiter; Netzfehler → nach der Stelle fragen und weiter; ein abgelehntes Stück ist endgültig; Abbrechen verwirft.
 * Ohne Browser und ohne Server – mit einer Nachbildung der vier Aufrufe.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { describe, it } from 'node:test';
import type { HochladenApi } from '../src/wiederherstellung/hochladen';

// anfrage.ts liest beim Laden Adresse und Speicher des Browsers.
const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  };
};
g.location = new URL('http://127.0.0.1/einrichtung');
g.localStorage = speicher();
g.sessionStorage = speicher();
g.addEventListener = () => {};
g.dispatchEvent = () => true;
const { ApiFehler } = await import('../src/api/anfrage');
const { inReihenfolge, ladeHoch, STUECK } = await import('../src/wiederherstellung/hochladen');

function nachbildung(stoerung: (n: number, versatz: number) => Error | null = () => null) {
  const s = { daten: Buffer.alloc(0), groesse: 0, fertig: false, verworfen: false, stuecke: [] as number[], n: 0 };
  const api: HochladenApi = {
    whHochladen: async (datei, groesse) => {
      if (groesse !== s.groesse) Object.assign(s, { daten: Buffer.alloc(0), groesse });
      return { datei, versatz: s.daten.length, groesse };
    },
    whHochladenStueck: async (datei, versatz, stueck, sha256) => {
      const f = stoerung(++s.n, versatz);
      if (f) throw f;
      const b = Buffer.from(await stueck.arrayBuffer());
      assert.ok(b.length <= STUECK);
      assert.equal(sha256, createHash('sha256').update(b).digest('hex'), 'Prüfsumme je Stück');
      if (versatz !== s.daten.length) throw new ApiFehler(409, 'Versatz', { versatz: s.daten.length });
      s.daten = Buffer.concat([s.daten, b]);
      s.stuecke.push(b.length);
      return { datei, versatz: s.daten.length, groesse: s.groesse };
    },
    whHochladenFertig: async () => {
      s.fertig = true;
      return null;
    },
    whHochladenVerwerfen: async () => {
      s.verworfen = true;
      return null;
    },
  };
  return { s, api };
}
const datei = (n: number, name = '2026-12-19_1144-manuell.dms-sicherung') => {
  const b = randomBytes(n);
  return { b, d: Object.assign(new Blob([b]), { name }) };
};

describe('Sicherung im Browser hochladen (#2270)', () => {
  it('in Stücken bis 8 MB, unverändert, dann abgeschlossen', async () => {
    const { s, api } = nachbildung();
    const { b, d } = datei(2 * STUECK + 777);
    const stand: number[] = [];
    assert.equal(await ladeHoch(api, d, { ab: false }, (x) => stand.push(x)), true);
    assert.ok(s.daten.equals(b));
    assert.deepEqual(s.stuecke, [STUECK, STUECK, 777]);
    assert.equal(s.fertig, true);
    assert.deepEqual(stand, [0, STUECK, 2 * STUECK, 2 * STUECK + 777]);
  });

  it('Netzfehler: fragt nach der Stelle und macht dort weiter; 409 setzt an der genannten Stelle an', async () => {
    const { s, api } = nachbildung((n) => (n === 2 ? new ApiFehler(0, 'nicht erreichbar') : null));
    const { b, d } = datei(STUECK + 10);
    assert.equal(await ladeHoch(api, d, { ab: false }, () => {}), true);
    assert.ok(s.daten.equals(b));
    // Ablago hat schon einen Teil (anderer Tab, Neuladen): weiter ab dort.
    const zweite = nachbildung();
    const x = datei(3000);
    zweite.s.groesse = 3000;
    zweite.s.daten = Buffer.from(x.b.subarray(0, 1000));
    assert.equal(await ladeHoch(zweite.api, x.d, { ab: false }, () => {}), true);
    assert.ok(zweite.s.daten.equals(x.b));
    assert.deepEqual(zweite.s.stuecke, [2000]);
  });

  it('abgelehnt (z. B. 403) ist endgültig; dauernde Netzfehler geben nach ein paar Versuchen auf; Abbrechen verwirft', async () => {
    const verboten = nachbildung(() => new ApiFehler(403, 'Nur mit dem Einrichtungscode'));
    await assert.rejects(
      ladeHoch(verboten.api, datei(100).d, { ab: false }, () => {}),
      /Einrichtungscode/,
    );
    assert.equal(verboten.s.n, 1);
    const weg = nachbildung(() => new ApiFehler(0, 'nicht erreichbar'));
    await assert.rejects(
      ladeHoch(weg.api, datei(100).d, { ab: false }, () => {}),
      /nicht erreichbar/,
    );
    assert.equal(weg.s.n, 5);
    const halt = { ab: false };
    const ab = nachbildung((n) => {
      if (n === 1) halt.ab = true;
      return null;
    });
    assert.equal(await ladeHoch(ab.api, datei(STUECK + 1).d, halt, () => {}), false);
    assert.equal(ab.s.verworfen, true);
    assert.equal(ab.s.fertig, false);
  });

  it('.json zuerst, damit Ablago die Sicherung gegen ihre Prüfsumme prüfen kann', () => {
    assert.deepEqual(
      inReihenfolge([{ name: 'a.dms-sicherung' }, { name: 'a.JSON' }, { name: 'b.zip' }]).map((x) => x.name),
      ['a.JSON', 'a.dms-sicherung', 'b.zip'],
    );
  });
});
