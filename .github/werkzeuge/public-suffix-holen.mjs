/**
 * Eingebaute Kopie der Public Suffix List (#2164) erneuern: liest die Liste im Format von publicsuffix.org und schreibt
 * `server/src/grundlagen/public-suffix-liste.ts` (Regeln in ASCII, je Abschnitt ICANN und PRIVATE).
 *
 *   curl -sSO https://publicsuffix.org/list/public_suffix_list.dat
 *   node .github/werkzeuge/public-suffix-holen.mjs public_suffix_list.dat [Stand]
 *
 * Stand (JJJJ-MM-TT) ist das Datum der Liste; ohne Angabe heute. Die Liste steht unter der Mozilla Public License 2.0.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { domainToASCII } from 'node:url';
import { join } from 'node:path';

const [datei, stand = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!datei) {
  console.error('Aufruf: node .github/werkzeuge/public-suffix-holen.mjs public_suffix_list.dat [JJJJ-MM-TT]');
  process.exit(1);
}

const abschnitte = { icann: [], private: [] };
let teil = null;
for (const roh of readFileSync(datei, 'utf8').split('\n')) {
  const zeile = roh.trim();
  if (zeile.includes('===BEGIN ICANN DOMAINS===')) teil = 'icann';
  else if (zeile.includes('===BEGIN PRIVATE DOMAINS===')) teil = 'private';
  else if (zeile.includes('===END')) teil = null;
  if (!teil || !zeile || zeile.startsWith('//')) continue;
  const regel = zeile.split(/\s/)[0];
  const vorne = regel.startsWith('!') ? '!' : '';
  const ascii = regel
    .slice(vorne.length)
    .split('.')
    .map((l) => (l === '*' ? l : domainToASCII(l)))
    .join('.');
  if (!ascii || ascii.split('.').some((l) => !l)) throw new Error(`Regel nicht lesbar: ${regel}`);
  abschnitte[teil].push(vorne + ascii.toLowerCase());
}
if (abschnitte.icann.length < 1000 || abschnitte.private.length < 500)
  throw new Error(`Liste zu kurz (ICANN ${abschnitte.icann.length}, PRIVATE ${abschnitte.private.length}) – richtige Datei?`);

const ziel = join(import.meta.dirname, '../../server/src/grundlagen/public-suffix-liste.ts');
writeFileSync(
  ziel,
  `/**
 * Public Suffix List (https://publicsuffix.org), eingebaute Kopie für den Paket-Läufer (#2164). Erzeugt von
 * .github/werkzeuge/public-suffix-holen.mjs – nicht von Hand ändern. Stand der Liste: ${stand}.
 *
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
 * distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
export const PSL_ICANN = \`
${abschnitte.icann.join('\n')}
\`;
export const PSL_PRIVAT = \`
${abschnitte.private.join('\n')}
\`;
`,
);
console.log(`${ziel}: ICANN ${abschnitte.icann.length}, PRIVATE ${abschnitte.private.length}, Stand ${stand}`);
