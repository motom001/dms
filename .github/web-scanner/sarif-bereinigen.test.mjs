import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bereinigen, ortAusAdresse } from './sarif-bereinigen.mjs';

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
  assert.equal(s.runs[0].results[1].locations[0].physicalLocation.artifactLocation.uri, 'web-scanner/');
});

test('Adressen werden zu relativen Pfaden (Code Scanning lehnt http ab)', () => {
  assert.equal(ortAusAdresse('http://127.0.0.1:3000'), 'web-scanner/');
  assert.equal(ortAusAdresse('http://127.0.0.1:3000/api/benutzer?suche=x#a'), 'web-scanner/api/benutzer');
  assert.equal(ortAusAdresse('https://example.org/hilfe/'), 'web-scanner/hilfe/');
  assert.equal(ortAusAdresse('src/datei.ts'), 'src/datei.ts');
  const f = fund();
  f.locations[0].physicalLocation.artifactLocation.uriBaseId = 'ZIEL';
  f.relatedLocations = [{ physicalLocation: { artifactLocation: { uri: 'http://127.0.0.1:3000/a' } } }];
  const s = bereinigen({
    runs: [
      {
        originalUriBaseIds: { ZIEL: { uri: 'http://127.0.0.1:3000/' } },
        artifacts: [{ location: { uri: 'http://127.0.0.1:3000/b' } }],
        results: [f],
      },
    ],
  });
  const text = JSON.stringify(s);
  assert.doesNotMatch(text, /https?:\/\/127/);
  assert.equal(s.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uriBaseId, undefined);
  assert.equal(s.runs[0].results[0].relatedLocations[0].physicalLocation.artifactLocation.uri, 'web-scanner/a');
  assert.equal(s.runs[0].artifacts[0].location.uri, 'web-scanner/b');
});

test('bricht ab, wenn die Sitzung an anderer Stelle steht', () => {
  const f = fund();
  f.message.text = 'Cookie: dms_sitzung=geheim';
  assert.throws(() => bereinigen({ runs: [{ results: [f] }] }), /Sitzung/);
});
