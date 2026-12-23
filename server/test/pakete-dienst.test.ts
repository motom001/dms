/**
 * Anbieter und Kosten eines Dienstes im Internet (#2431): von der Vorschau über das Installieren bis zum Update, das
 * Kosten dazubringt oder den Anbieter wechselt.
 */
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { dms, installiere, manifest, plane } from './hilfe-pakete-planen';

const WASM = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01]);
const FREI = 'dienst: { anbieter: Beispielamt, ort: Deutschland, kosten: [kostenlos], datenschutz: "https://example.org/d" }\n';
const ABO =
  'dienst: { anbieter: Beispielamt, ort: Deutschland, kosten: [abo], preise: "https://example.org/p", datenschutz: "https://example.org/d" }\n';
const abruf = (version: string, dienst: string) => ({
  'manifest.yaml': manifest(
    'abruf',
    'Abruf',
    version,
    `${dienst}code:\n  sprache: c\n  quelle: code/\n  ereignisse: [dokument.hochgeladen]\n  rechte: { lesen: ["*"] }\n  netz: ["https://api.example.org"]\n`,
  ),
  'code/modul.wasm': WASM,
});

describe('Paket mit Dienst im Internet (#2431)', () => {
  const x = dms();

  it('ohne Angaben sagt es die Vorschau; Kosten sind beim Installieren zu bestätigen', async () => {
    const ohne = (await plane(x, abruf('1.0.0', ''))) as { paket: Record<string, unknown> };
    assert.equal(ohne.paket.dienstFehlt, true);
    const frei = (await plane(x, abruf('1.0.0', FREI))) as { paket: Record<string, unknown>; laeufer: Record<string, unknown> };
    assert.equal((frei.paket.dienst as { anbieter: string }).anbieter, 'Beispielamt');
    assert.equal(frei.paket.dienstFehlt, undefined);
    assert.equal(frei.laeufer.dienstNeu, undefined);
    const abo = (await plane(x, abruf('1.0.0', ABO))) as { laeufer: Record<string, unknown> };
    assert.equal(abo.laeufer.dienstNeu, true);
  });

  it('ungültige Angaben lehnt Ablago ab', async () => {
    await assert.rejects(async () => plane(x, abruf('1.0.0', ABO.replace('preise: "https://example.org/p", ', ''))));
  });

  describe('installiert, kostenlos', () => {
    before(() => installiere(x, abruf('1.0.0', FREI)));

    it('merkt sich die Angaben', async () => {
      const p = (await x.d.kern.repo.listePakete()).find((y) => y.id === 'abruf')!;
      assert.deepEqual(p.dienst?.kosten, ['kostenlos']);
    });

    it('Update ohne Änderung fragt nicht, mit Kosten oder neuem Anbieter schon', async () => {
      const laeufer = async (d: string) => ((await plane(x, abruf('1.1.0', d))) as { laeufer: Record<string, unknown> }).laeufer;
      assert.equal((await laeufer(FREI)).bestaetigen, false);
      for (const d of [ABO, FREI.replace('Beispielamt', 'Andere GmbH')]) {
        const l = await laeufer(d);
        assert.equal(l.bestaetigen, true, d);
        assert.equal(l.dienstNeu, true, d);
      }
    });
  });
});
