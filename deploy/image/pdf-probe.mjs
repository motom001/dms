// Probe im Bau des Images (#1399): Lädt pdf-lib und fontkit so, wie Ablago sie lädt (ESM-Import, Auflösung über
// "main"), bettet Noto Sans als Teilmenge ein, zeichnet ein PNG und liest das PDF wieder. Scheitert sie, fehlt nach
// deploy/image/abhaengigkeiten-verschlanken.sh etwas, das zur Laufzeit gebraucht wird – dann bricht der Bau ab.
// Aufruf: node --enable-source-maps pdf-probe.mjs /app/server/schriften/NotoSans-Regular.ttf
import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const pfad = process.argv[2];
if (!pfad) throw new Error('Pfad zur Schrift fehlt');
const doc = await PDFDocument.create();
doc.registerFontkit(fontkit);
const noto = await doc.embedFont(readFileSync(pfad), { subset: true });
const helvetica = await doc.embedFont(StandardFonts.Helvetica);
// 1×1 Pixel, PNG (über @pdf-lib/upng)
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const bild = await doc.embedPng(png);
const seite = doc.addPage([200, 100]);
seite.drawText('Ablago äöüß €', { x: 10, y: 60, size: 12, font: noto });
seite.drawText('Helvetica', { x: 10, y: 40, size: 12, font: helvetica });
seite.drawImage(bild, { x: 10, y: 10, width: 10, height: 10 });
const bytes = await doc.save();
const wieder = await PDFDocument.load(bytes);
if (wieder.getPageCount() !== 1) throw new Error('PDF nicht lesbar');
console.log(`pdf-probe: pdf-lib und fontkit geladen, PDF mit ${bytes.length} Byte`);
