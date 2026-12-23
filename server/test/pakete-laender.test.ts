/**
 * Pakete sagen, für welches Land sie gemacht sind (#2435): lesen, merken, Hinweis in der Vorschau – nie eine Sperre.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dms, installiere, manifest, plane } from './hilfe-pakete-planen';

const paket = (laender: string) => ({ 'manifest.yaml': manifest('amt', 'Amt', '1.0.0', laender) });
const hinweise = async (x: ReturnType<typeof dms>, laender: string) =>
  ((await plane(x, paket(laender))) as { hinweise: string[]; probleme: string[] }).hinweise.filter((h) => h.includes('anderes Land'));

describe('Paket mit Ländern (#2435)', () => {
  it('ohne Angabe und beim Land der Ablage gibt es keinen Hinweis', async () => {
    const x = dms();
    assert.deepEqual(await hinweise(x, ''), []);
    assert.deepEqual(await hinweise(x, 'laender: [DE]\n'), []);
    assert.deepEqual(await hinweise(x, 'laender: [AT, DE]\n'), []);
  });

  it('für ein anderes Land: ein Hinweis mit beiden Ländern, installieren geht', async () => {
    const x = dms();
    const v = (await plane(x, paket('laender: [AT, CH]\n'))) as { hinweise: string[]; probleme: string[] };
    assert.ok(v.hinweise.some((h) => h.includes('Österreich, Schweiz') && h.includes('Deutschland')));
    assert.deepEqual(v.probleme, []);
    await installiere(x, paket('laender: [AT, CH]\n'));
    const p = (await x.d.kern.repo.listePakete()).find((y) => y.id === 'amt')!;
    assert.deepEqual(p.laender, ['AT', 'CH']);
    assert.deepEqual(await hinweise(x, 'laender: [AT, CH]\n'), [], 'beim Update fragt Ablago nicht noch einmal');
  });

  it('richtet sich nach dem Land der Ablage', async () => {
    const x = dms();
    await x.d.kern.einstellungen!.schreibe('region', { land: 'AT', bundesland: null, zeitzone: 'Europe/Vienna' });
    assert.equal((await hinweise(x, 'laender: [DE]\n')).length, 1);
    assert.deepEqual(await hinweise(x, 'laender: [AT]\n'), []);
  });

  it('ungültige Länder lehnt Ablago ab', async () => {
    for (const l of ['laender: DE\n', 'laender: []\n', 'laender: [de]\n', 'laender: [XX]\n'])
      await assert.rejects(async () => plane(dms(), paket(l)), l);
  });
});
