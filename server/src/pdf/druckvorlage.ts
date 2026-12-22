/**
 * Druckvorlage eines Pakets als PDF (dms-registry #151), z. B. Trennblatt und Anlagen-Trennblatt: je Blatt eine Seite A4
 * mit Logo, großem Titel, Text und dem Barcode oben und unten – nur Schwarz auf Weiß, ohne gefüllte Flächen (wenig Toner).
 * Die Striche des Barcodes berechnet `grundlagen/code128.ts`.
 */
import { PDFDocument, rgb, type PDFPage } from 'pdf-lib';
import { pdfText, schriften } from './schrift';

export interface Druckblatt {
  titel: string;
  text: string;
  /** Klartext des Barcodes und die Breiten der Striche und Lücken (beginnt mit Strich). */
  barcode: { text: string; striche: number[] };
  rahmen: boolean;
}

const MM = 72 / 25.4;
const A4 = { breite: 210 * MM, hoehe: 297 * MM };
const SCHWARZ = rgb(0, 0, 0);
const RAND = 25 * MM;
/** Modulbreite: liest sich schon ab 150 dpi sicher; lange Barcodes werden schmaler. */
const MODUL_MAX = 0.6 * MM;
/** Hohe Striche: Auch auf einem schief eingezogenen Blatt kreuzt eine Abtastzeile alle Striche. */
const BARCODE_HOEHE = 28 * MM;
/** Ruhezone links und rechts, in Modulen. */
const RUHEZONE = 10;

/** Bildmarke als Strichzeichnung (docs/marke/): Kachel, Ablage und Blatt, einfarbig. */
function bildmarke(seite: PDFPage, x: number, oben: number, groesse: number) {
  const linie = { x, y: oben, scale: groesse / 96, borderColor: SCHWARZ, borderWidth: 3 };
  seite.drawSvgPath('M21 0H75A21 21 0 0 1 96 21V75A21 21 0 0 1 75 96H21A21 21 0 0 1 0 75V21A21 21 0 0 1 21 0Z', linie);
  seite.drawSvgPath('M12 60H28c4 8 11 12 20 12s16-4 20-12H84v16a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6Z', linie);
  // Blatt über der Ablage: Rechteck 30 × 40 um (48, 32) um −12° gedreht, unten von der Ablage verdeckt.
  seite.drawSvgPath('M35.4 59.4L29.2 15.6L58.5 9.3L66.8 48.5L62.5 62', linie);
}

/** Text in Zeilen, die in die Breite passen; Absätze bleiben. */
function umbrechen(text: string, breite: number, misst: (s: string) => number): string[] {
  return text.split(/\n+/).flatMap((absatz) => {
    const zeilen: string[] = [];
    let zeile = '';
    for (const wort of absatz.split(/\s+/).filter(Boolean)) {
      const mit = zeile ? `${zeile} ${wort}` : wort;
      if (zeile && misst(mit) > breite) {
        zeilen.push(zeile);
        zeile = wort;
      } else zeile = mit;
    }
    return zeile ? [...zeilen, zeile] : zeilen;
  });
}

export async function druckvorlagePdf(titel: string, blaetter: Druckblatt[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(titel);
  doc.setProducer('Ablago');
  doc.setCreator('Ablago');
  const { normal, fett } = await schriften(doc, ['normal', 'fett']);
  const innen = A4.breite - 2 * RAND;
  for (const b of blaetter) {
    const seite = doc.addPage([A4.breite, A4.hoehe]);
    if (b.rahmen)
      // Doppelter Rahmen statt schwarzer Fläche: im Papierstapel gut zu unterscheiden, kaum Toner.
      for (const [abstand, staerke] of [
        [8 * MM, 3],
        [11 * MM, 1],
      ])
        seite.drawRectangle({
          x: abstand,
          y: abstand,
          width: A4.breite - 2 * abstand,
          height: A4.hoehe - 2 * abstand,
          borderColor: SCHWARZ,
          borderWidth: staerke,
        });
    bildmarke(seite, RAND, A4.hoehe - 24 * MM, 16 * MM);
    seite.drawText('Ablago', { x: RAND + 20 * MM, y: A4.hoehe - 34.5 * MM, size: 20, font: fett, color: SCHWARZ });

    const module = b.barcode.striche.reduce((a, c) => a + c, 0) + 2 * RUHEZONE;
    const modul = Math.min(MODUL_MAX, (A4.breite - 28 * MM) / module);
    const klartext = pdfText(b.barcode.text, normal);
    const barcode = (y: number) => {
      let x = (A4.breite - module * modul) / 2 + RUHEZONE * modul;
      for (const [i, s] of b.barcode.striche.entries()) {
        if (i % 2 === 0) seite.drawRectangle({ x, y, width: s * modul, height: BARCODE_HOEHE, color: SCHWARZ });
        x += s * modul;
      }
      const w = normal.widthOfTextAtSize(klartext, 11);
      seite.drawText(klartext, { x: (A4.breite - w) / 2, y: y - 6 * MM, size: 11, font: normal, color: SCHWARZ });
    };
    barcode(A4.hoehe - 80 * MM);
    barcode(34 * MM);

    const kopf = pdfText(b.titel, fett);
    const gross = Math.min(64, (64 * innen) / fett.widthOfTextAtSize(kopf, 64));
    seite.drawText(kopf, {
      x: (A4.breite - fett.widthOfTextAtSize(kopf, gross)) / 2,
      y: 163 * MM,
      size: gross,
      font: fett,
      color: SCHWARZ,
    });
    let y = 143 * MM;
    for (const zeile of umbrechen(pdfText(b.text, normal), innen, (s) => normal.widthOfTextAtSize(s, 15))) {
      if (y < 74 * MM) break;
      seite.drawText(zeile, { x: (A4.breite - normal.widthOfTextAtSize(zeile, 15)) / 2, y, size: 15, font: normal, color: SCHWARZ });
      y -= 8 * MM;
    }
  }
  return Buffer.from(await doc.save());
}
