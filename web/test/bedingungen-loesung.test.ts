/** Bedingung, die nicht passt (#2386): Lösungsweg und Knopf darunter; passt sie, steht nichts da. */
import './dom-ersatz';
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Bedingung } from '../../shared/src/sichten';
import type { Mappentyp } from '../../shared/src/model';
import { BedingungsLoesung } from '../src/werkbank/sichten/BedingungsLoesung';

const typ = {
  id: 'b',
  name: 'Befund',
  felder: [{ key: 'wichtig', label: 'Wichtig', typ: 'janein' }],
  register: [],
} as unknown as Mappentyp;
const zeige = (b: Bedingung) => renderToStaticMarkup(h(BedingungsLoesung, { b, typen: [typ], setze: () => undefined }));

it('nennt Feldart und mögliche Vergleiche und bietet das Umstellen an', () => {
  const html = zeige({ art: 'feld', feld: 'wichtig', op: 'gleich', wert: { art: 'fest', wert: true } });
  assert.match(html, /Feld der Art „Ja\/Nein“/);
  assert.match(html, /<button[^>]*>.*Auf „Wichtig ja“ umstellen/);
});

it('ohne eindeutige Lösung nur der Text, ohne Problem nichts', () => {
  const html = zeige({ art: 'feld', feld: 'weg', op: 'ja' });
  assert.match(html, /gelöscht oder umbenannt/);
  assert.doesNotMatch(html, /<button/);
  assert.equal(zeige({ art: 'feld', feld: 'wichtig', op: 'ja' }), '');
});
