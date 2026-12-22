/**
 * Schlechter Text vom Scanner (#2335): Güte je Seite, nur gescannte Seiten, das Paket liest sie neu, der bessere Text bleibt.
 * Alle Briefe sind erfunden.
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { deflateSync } from 'node:zlib';
import { bessererText, schlechtGelesen, textguete } from '../../shared/src/scantext';
import { gruendeVon } from '../../shared/src/postdiagnose';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { INFO_TEXTEBENE, scantextAusInfo } from '../../shared/src/volltext';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { speicherRepo } from '../src/repo/speicher';
import { bildseitenAus, pruefeWerkzeuge, textebeneEngine, Texterkennung, type Engine } from '../src/volltext/texterkennung';
import { pdfMitText } from './hilfen';

const GUT = `Ihre Renteninformation. Sehr geehrte Frau Beispiel, in dieser Renteninformation haben wir für Sie die vom
01.09.1998 bis zum 31.12.2025 gespeicherten Daten ausgewertet. Ihre Regelaltersrente würde am 01.05.2041 beginnen.
Mit freundlichen Grüßen Ihre Beispielversicherung`;
const SCHLECHT = `lhre Renteni nformation. Sehr geehrte Frau Beispiel, in d1eser Rentenin formation haben wir für Sie die vom
01.09.1998 bis zum 31.12.2025 gespe1cherten Daten ausgewertet. lhre Regelaltersrente würde am 01.05.2041 beginnen.
Mit freundlichen Grüßen lhre Beispielversicherung`;

describe('Güte eines Seitentexts (#2335)', () => {
  it('saubere Briefe gelten nie als schlecht', () => {
    assert.equal(schlechtGelesen(GUT), false);
    assert.equal(
      schlechtGelesen('Your contract. In this letter we have the information that is needed for your next step. I am here.'),
      false,
    );
    // Rechnung mit Abkürzungen, IBAN, Adresse und Tabelle.
    assert.equal(
      schlechtGelesen(
        'Rechnung Nr. R-2026-0101\nPos. Bezeichnung Menge\n|---|---:|\n1 Schrauben M8x20 bzw. vgl. Anlage 12,50 €\nMwSt 19 %\nIBAN DE02 1203 0000 0000 2020 51\nwww.beispiel.example · info@beispiel.example ↑',
      ),
      false,
    );
  });
  it('Lesefehler des Scanners: lhre, zerrissene Wörter, Ziffern im Wort, Zeichensalat', () => {
    assert.equal(schlechtGelesen(SCHLECHT), true);
    assert.equal(schlechtGelesen(GUT.replace('Ihre Regel', 'lhre Regel')), true, 'ein „lhre“ genügt');
    assert.equal(schlechtGelesen(GUT.replace('Daten', 'D4ten')), false, 'ein einzelner Ausrutscher genügt nicht');
    assert.equal(schlechtGelesen(`${GUT}\n¥ ~|_· ¦¬ ¶¤`), true);
  });
  it('andere Sprachen und Schriften: nur Zeichensalat zählt', () => {
    assert.equal(
      schlechtGelesen('To jest pismo w sprawie umowy, która nie jest ważna, ale się do Państwa wszystko zgłosi, żeby wszcząć i wznowić'),
      false,
    );
    assert.equal(textguete('Это письмо о вашем договоре и о том, что он не действует'), null);
  });
  it('der bessere Text bleibt', () => {
    assert.equal(bessererText(SCHLECHT, GUT), 'neu');
    assert.equal(bessererText(GUT, SCHLECHT), 'alt');
    assert.equal(bessererText(SCHLECHT, 'lhre Rente'), 'alt', 'ein Bruchstück ersetzt keine Seite');
  });
});

describe('Gescannte Seiten erkennen (#2335)', () => {
  const kopf = 'page   num  type   width height color comp bpc  enc interp  object ID x-ppi y-ppi size ratio\n----\n';
  const masse = 'Page    1 size: 595 x 842 pts (A4)\nPage    2 size: 595 x 842 pts (A4)\nPage    3 size: 595 x 842 pts (A4)\n';
  it('ganzes Bild oder Streifen über die ganze Seite; ein Logo zählt nicht', () => {
    const z = (seite: number, b: number, h: number, art = 'image') =>
      `   ${seite}     0 ${art}    ${b}  ${h}  gray    1   8  jpeg   no         7  0   200   200  100K 5.0%\n`;
    const liste = `${kopf}${z(1, 1653, 2339)}${z(2, 400, 200)}${z(3, 1653, 1200)}${z(3, 1653, 1139)}${z(2, 1653, 2339, 'smask')}`;
    assert.deepEqual([...bildseitenAus(liste, masse)], [1, 3]);
  });

  /** Erfundener Scan: ein graues Bild über die ganze Seite, darüber unsichtbarer Text wie von einem Scanner. */
  const scanPdf = (text: string, ganzseitig = true) => {
    const b = 166;
    const h = 234;
    const bild = deflateSync(Buffer.alloc(b * h, 240));
    const [x, y] = ganzseitig ? [595, 842] : [100, 60];
    const inhalt = Buffer.from(
      `q ${x} 0 0 ${y} 0 0 cm /B Do Q BT 3 Tr /F1 9 Tf 40 760 Td ${text
        .split('\n')
        .map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj 0 -14 Td`)
        .join(' ')} ET`,
      'latin1',
    );
    const objekte: Buffer[] = [
      Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
      Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
      Buffer.from(
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> /XObject << /B 6 0 R >> >> >>',
      ),
      Buffer.concat([Buffer.from(`<< /Length ${inhalt.length} >>\nstream\n`), inhalt, Buffer.from('\nendstream')]),
      Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
      Buffer.concat([
        Buffer.from(
          `<< /Type /XObject /Subtype /Image /Width ${b} /Height ${h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${bild.length} >>\nstream\n`,
        ),
        bild,
        Buffer.from('\nendstream'),
      ]),
    ];
    const teile = [Buffer.from('%PDF-1.4\n')];
    const ab: number[] = [];
    let n = teile[0].length;
    for (const [i, o] of objekte.entries()) {
      ab.push(n);
      const t = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), o, Buffer.from('\nendobj\n')]);
      teile.push(t);
      n += t.length;
    }
    teile.push(
      Buffer.from(
        `xref\n0 7\n0000000000 65535 f \n${ab.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${n}\n%%EOF\n`,
      ),
    );
    return Buffer.concat(teile);
  };

  it('Textebene mit poppler: schlecht nur auf der gescannten Seite', async (t) => {
    const werkzeuge = await pruefeWerkzeuge();
    if (!werkzeuge.pdftotext) return t.skip('poppler fehlt');
    const ordner = await mkdtemp(join(tmpdir(), 'scantext-'));
    try {
      const lies = async (inhalt: Buffer) => {
        const pfad = join(ordner, 'a.pdf');
        await writeFile(pfad, inhalt);
        return textebeneEngine(pfad, 'application/pdf', { maxSeiten: 5, werkzeuge });
      };
      assert.deepEqual((await lies(scanPdf(SCHLECHT))).schlecht, [1]);
      assert.deepEqual((await lies(scanPdf(GUT))).schlecht, [], 'guter Text vom Scanner bleibt');
      assert.deepEqual((await lies(scanPdf(SCHLECHT, false))).schlecht, [], 'PDF aus einem Programm (nur ein Logo) bleibt');
    } finally {
      await rm(ordner, { recursive: true, force: true });
    }
  });
});

/** Aufbau mit Ersatz für die Textebene; das Paket spielt der Test selbst. */
async function aufbau(mitPaket: boolean) {
  const repo = speicherRepo();
  const dateien = speicherDateien();
  const einstellungen = speicherEinstellungen();
  const d = new Dienst(repo, dateien, { einstellungen });
  const engine: Engine = async () => ({
    text: SCHLECHT,
    seiten: 1,
    info: INFO_TEXTEBENE,
    ohneText: [],
    schlecht: [1],
    seitenTexte: [SCHLECHT],
  });
  const t = new Texterkennung(repo, dateien, einstellungen, engine, async () => ({ pdftotext: true, pdftoppm: true }));
  d.dokumente.verbindeTexterkennung(t);
  t.paket = () => d.volltexte.texterkennungPaket();
  const gemeldet: Array<number[] | undefined> = [];
  t.nachher = (_dok, _e, k) => void gemeldet.push(k.seitenOhneText);
  const installiere = () =>
    repo.speicherePaket({
      id: 'texterkennung',
      name: 'Texterkennung',
      version: '2.5.6',
      typen: {},
      sichten: {},
      abhaengigkeiten: {},
      laeufer: { sprache: 'c', ereignisse: ['volltext.fertig'], rechte: { schnittstellen: ['dms:texterkennung'] }, netz: [] },
    } as unknown as InstalliertesPaket);
  if (mitPaket) await installiere();
  const stand = async (id: string) => (await repo.holeDokument(id))!.ocr!;
  const fertig = async (id: string) => {
    for (let i = 0; i < 500 && ['wartet', 'laeuft'].includes((await stand(id)).stand); i++) await new Promise((r) => setTimeout(r, 20));
    return stand(id);
  };
  const hoch = async (name: string) => {
    const m = await d.post.legePostAn({ betreff: name }, { id: 'p', name: 'Lena Muster' });
    const id = (await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name, typ: 'application/pdf' }, pdfMitText([name]), null))
      .dokument.id;
    return { id, stand: await fertig(id) };
  };
  const schreibe = (id: string, text: string) =>
    d.volltexte.schreibeVolltext(
      id,
      { text, seiten: 1, seitensprachen: [['deu']] },
      { id: 'konto', herkunft: 'Texterkennung 2.5.6', paket: true },
    );
  return { d, repo, gemeldet, installiere, hoch, fertig, stand, schreibe };
}

describe('Schlechten Text vom Scanner neu lesen (#2335)', () => {
  it('mit Paket: die Seite geht ans Paket, der bessere Text ersetzt den alten, das Dokument sagt warum', async () => {
    const { d, gemeldet, hoch, schreibe } = await aufbau(true);
    const a = await hoch('a.pdf');
    assert.equal(a.stand.stand, 'paket');
    assert.deepEqual(gemeldet, [[1]]);
    const vorher = await d.volltexte.volltext(a.id);
    assert.equal(vorher.seiten?.length, 1, 'das Paket ersetzt die Seite, statt anzuhängen');
    const ocr = (await schreibe(a.id, GUT)).ocr!;
    assert.equal(ocr.stand, 'fertig');
    assert.equal(scantextAusInfo(ocr.info), 'neu');
    assert.equal((await d.volltexte.volltext(a.id)).text, GUT);
  });
  it('liest das Paket schlechter, bleibt der Text vom Scanner', async () => {
    const { d, hoch, schreibe } = await aufbau(true);
    const a = await hoch('a.pdf');
    const ocr = (await schreibe(a.id, 'lhre R3nte')).ocr!;
    assert.equal(scantextAusInfo(ocr.info), 'bleibt');
    assert.equal((await d.volltexte.volltext(a.id)).text, SCHLECHT);
  });
  it('ohne Paket bleibt der Text mit Hinweis; kommt das Paket, prüft Ablago „Neue Post“ einmal', async () => {
    const { d, hoch, installiere, fertig } = await aufbau(false);
    const a = await hoch('a.pdf');
    assert.equal(a.stand.stand, 'fertig');
    assert.equal(scantextAusInfo(a.stand.info), 'schlecht');
    assert.equal(await d.volltexte.scantextNachlauf(), null, 'wartet auf das Paket');
    await installiere();
    assert.equal(await d.volltexte.scantextNachlauf(), 1);
    assert.equal((await fertig(a.id)).stand, 'paket');
    assert.equal(await d.volltexte.scantextNachlauf(), null, 'nur einmal');
  });
  it('Diagnose nennt den Grund, solange der Typ nicht sicher ist', () => {
    const roh = {
      dokumente: 1,
      mitText: 1,
      textSchlecht: true,
      schwelle: 0.3,
      sicherAb: 0.75,
      typen: [],
      katalog: [],
      nummern: [],
      direktesZiel: false,
      absender: 'bekannt' as const,
      pflichtFehlt: 0,
      felderUnsicher: 0,
    };
    assert.equal(gruendeVon(roh)[0], 'text-schlecht');
    assert.deepEqual(gruendeVon({ ...roh, typen: [{ typ: 'x', sicherheit: 0.9 }] }), ['bereit']);
  });
});
