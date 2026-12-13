/**
 * Ersatzschriften in der Breite des Originals (#1697): Bettet ein PDF eine Schrift nicht ein und ist dort die „1“ viel
 * schmaler als in der Ersatzschrift, überdeckte sie den folgenden Punkt („0107.2012“). Die Kopie zum Rendern zeichnet
 * jede Glyphe in der Breite aus `/Widths`. Testdatei selbst erzeugt (`hilfen-ersatzbreiten.ts`), ohne echte Daten.
 */
import { NUR_LINUX } from './plattform';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { einpassen, leseToUnicode, passeErsatzBreitenAn } from '../src/pdf/ersatzbreiten';
import { breitenAbweichung, ersatzDateien, probePdf, renderKopie } from '../src/dateien/ersatzschriften';
import { graubild } from '../src/dateien/graubild';
import { schmaleEinsPdf, ZEILEN } from './hilfen-ersatzbreiten';

const da = (cmd: string, args = ['-v']) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' });
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ENOENT';
  }
};
const hatPoppler = da('pdftoppm') && da('pdftotext');

/** Ohne fontconfig oder Liberation lässt sich nichts anpassen – dann überspringen. */
async function mitSchriften(t: { skip: (g: string) => void }) {
  const d = await ersatzDateien();
  if (!d['sans-normal']) t.skip('Liberation Sans über fontconfig nicht gefunden');
  return d;
}

/** Je Code der Type-3-Schrift: Breite aus /Widths und Kasten aus `d1`. */
async function glyphenkaesten(pdf: Uint8Array) {
  const doc = await PDFDocument.load(pdf);
  const fonts = doc.context
    .enumerateIndirectObjects()
    .map(([, o]) => o)
    .filter((o): o is PDFDict => o instanceof PDFDict && o.get(PDFName.of('Subtype'))?.toString() === '/Type3');
  assert.equal(fonts.length, 1);
  const f = fonts[0];
  const erster = (f.get(PDFName.of('FirstChar')) as PDFNumber).asNumber();
  const breiten = f.lookup(PDFName.of('Widths'), PDFArray);
  const procs = f.lookup(PDFName.of('CharProcs'), PDFDict);
  return procs.entries().map(([n, ref]) => {
    const code = Number(n.decodeText().slice(1));
    const text = Buffer.from(decodePDFRawStream(doc.context.lookup(ref) as PDFRawStream).decode()).toString('latin1');
    const [w, , x1, , x2] = text.split('d1')[0].trim().split(/\s+/).map(Number);
    return { code, w, x1, x2, soll: (breiten.lookup(code - erster, PDFNumber) as PDFNumber).asNumber() };
  });
}

/** Getrennte dunkle Spalten in einem Streifen des Graustufenbilds (PGM): eine je Zeichen, wenn sich nichts überdeckt. */
function zeichenImStreifen(pgm: Buffer, von: number, bis: number): number {
  const kopf = pgm.toString('latin1', 0, 40).split(/\s+/);
  const [breite] = [Number(kopf[1])];
  const daten = pgm.subarray(pgm.length - breite * Number(kopf[2]));
  let n = 0,
    vorher = false;
  for (let x = 0; x < breite; x++) {
    let dunkel = false;
    for (let y = von; y < bis && !dunkel; y++) dunkel = daten[y * breite + x] < 128;
    if (dunkel && !vorher) n++;
    vorher = dunkel;
  }
  return n;
}

describe('Ersatzschriften in der Breite des Originals (#1697)', { skip: NUR_LINUX }, () => {
  it('ToUnicode lesen: bfchar und bfrange', () => {
    const m = leseToUnicode('2 beginbfchar <01> <0030> <02> <00E4> endbfchar 1 beginbfrange <10> <12> <0041> endbfrange');
    assert.deepEqual(
      [...m],
      [
        [1, 0x30],
        [2, 0xe4],
        [0x10, 0x41],
        [0x11, 0x42],
        [0x12, 0x43],
      ],
    );
  });

  it('einpassen: passt das Bild der Glyphe, nur mittig setzen; sonst stauchen; nah an der Breite nichts ändern', () => {
    // „1“ der Ersatzschrift: Vorschub 556, Bild von 110 bis 380 (270 breit) passt in 300 · 0,9 = 270 – nur mittig gesetzt.
    assert.deepEqual(einpassen(556, 110, 380, 300), { sx: 1, dx: 15 - 110 });
    const g = einpassen(556, 50, 500, 300);
    assert.ok(Math.abs(g.sx - 0.6) < 1e-9);
    assert.ok(Math.abs(g.dx + 50 * g.sx - 15) < 1e-9, 'Bild mittig in der Breite');
    assert.deepEqual(einpassen(556, 50, 500, 550), { sx: 1, dx: 0 });
    assert.deepEqual(einpassen(556, 50, 500, 0), { sx: 1, dx: 0 });
  });

  it('Kopie: die nicht eingebettete Schrift wird Type 3, jede Glyphe bleibt in der Breite aus /Widths', async (t) => {
    const d = await mitSchriften(t);
    const r = await passeErsatzBreitenAn(schmaleEinsPdf({ toUnicode: true }), d);
    assert.deepEqual(r?.schriften, ['RFont0']);
    const kaesten = await glyphenkaesten(r!.pdf!);
    assert.equal(kaesten.length, 8);
    for (const k of kaesten) {
      assert.equal(k.w, k.soll, `Code ${k.code}: Breite wie im Original`);
      assert.ok(k.x1 >= 0 && k.x2 <= k.soll, `Code ${k.code}: Glyphe ragt über ihre Breite (${k.x1}…${k.x2} von ${k.soll})`);
    }
  });

  it('Zeichen ohne Glyphe in der Ersatzschrift: Schrift bleibt, wie sie ist – sonst fehlte das Zeichen ganz', async (t) => {
    const d = await mitSchriften(t);
    const r = await passeErsatzBreitenAn(schmaleEinsPdf({ fantasie: true }), d);
    assert.deepEqual(r, { pdf: null, schriften: [], ausgelassen: [{ schrift: 'RFont0', ohneGlyphe: 1 }] });
    assert.deepEqual(await breitenAbweichung(schmaleEinsPdf({ fantasie: true })), []);
    const pdf = schmaleEinsPdf({ fantasie: true });
    assert.equal(await renderKopie(pdf), pdf);
  });

  it('nichts zu tun: Standardschriften ohne /Widths, eingebettete Schriften, kaputte Dateien', async (t) => {
    const d = await mitSchriften(t);
    assert.equal(await passeErsatzBreitenAn(probePdf(), d), null);
    const doc = await PDFDocument.create();
    doc.addPage().drawText('01.07.2012');
    assert.equal(await passeErsatzBreitenAn(await doc.save(), d), null, 'Standardschrift ohne /Widths');
    assert.equal(await passeErsatzBreitenAn(Buffer.from('%PDF-1.4 kaputt'), d), null);
    assert.deepEqual(await breitenAbweichung(probePdf()), []);
    assert.deepEqual(await breitenAbweichung(schmaleEinsPdf()), ['RFont0']);
  });

  it('renderKopie: ohne Schriften das Original; mit zu breitem Ersatz eine Kopie, einmal gerechnet', async (t) => {
    await mitSchriften(t);
    const scan = Buffer.from('%PDF-1.4\n1 0 obj << /Type /XObject /Subtype /Image >> endobj\n');
    assert.equal(await renderKopie(scan), scan);
    const pdf = schmaleEinsPdf();
    const a = await renderKopie(pdf);
    assert.notEqual(a, pdf);
    assert.equal(await renderKopie(Buffer.from(pdf)), a, 'gleicher Inhalt: aus dem Zwischenspeicher');
  });

  it('gerendert: jedes Zeichen von „01.07.2012“ steht für sich, die Textebene bleibt', { skip: !hatPoppler }, async (t) => {
    await mitSchriften(t);
    // Die Ersatzschrift DejaVu Sans hat eine breite „1“ – ohne Anpassung „0107.2012“ (8 statt 10 Zeichen).
    const pdf = schmaleEinsPdf({ toUnicode: true, schrift: 'DejaVuSans' });
    const bild = await graubild(pdf, 1, 100);
    // Erste Zeile: Grundlinie 220 pt von unten auf einer 280 pt hohen Seite, Schrift 40 pt.
    assert.equal(zeichenImStreifen(bild, 30, 90), ZEILEN[0].length);
    const text = execFileSync('pdftotext', ['-', '-'], { input: await renderKopie(pdf) }).toString();
    assert.deepEqual(text.trim().split('\n'), ZEILEN);
  });
});
