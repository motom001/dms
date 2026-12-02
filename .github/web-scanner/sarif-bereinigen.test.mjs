import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bereinigen } from './sarif-bereinigen.mjs';

const fund = () => ({
  ruleId: '10055',
  message: { text: 'style-src includes unsafe-inline.' },
  locations: [{ physicalLocation: { artifactLocation: { uri: 'http://127.0.0.1:3000' } } }],
  webRequest: { method: 'GET', headers: { Cookie: 'dms_sitzung=geheim' } },
  webResponse: { statusCode: 200, body: { text: '<html>Mappe von Lena</html>' } },
});

test('entfernt Anfrage und Antwort, lässt Regel und Fundort stehen', () => {
  const s = bereinigen({ runs: [{ results: [fund(), fund()] }] });
  const text = JSON.stringify(s);
  assert.doesNotMatch(text, /dms_sitzung|Mappe von Lena|webRequest|webResponse/);
  assert.equal(s.runs[0].results[0].ruleId, '10055');
  assert.equal(s.runs[0].results[1].locations[0].physicalLocation.artifactLocation.uri, 'http://127.0.0.1:3000');
});

test('bricht ab, wenn die Sitzung an anderer Stelle steht', () => {
  const f = fund();
  f.message.text = 'Cookie: dms_sitzung=geheim';
  assert.throws(() => bereinigen({ runs: [{ results: [f] }] }), /Sitzung/);
});
