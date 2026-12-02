/**
 * Pfadparameter sind in OpenAPI immer Pflicht (Fund des Web-Scanners, #1841): GET /mappen/{id}/tabelle/{feld}
 * stand mit `required: false` da – ZAP und andere Werkzeuge lehnten die Beschreibung deshalb als ungültig ab.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openapi } from '../src/http/api-v1';

describe('openapi.json: Pfadparameter (#1841)', () => {
  it('jeder Pfadparameter ist required und steht im Pfad', () => {
    const o = openapi('0.0.0') as {
      paths: Record<string, Record<string, { parameters?: { name: string; in: string; required?: boolean }[] }>>;
    };
    let gezaehlt = 0;
    for (const [pfad, ops] of Object.entries(o.paths)) {
      for (const [methode, op] of Object.entries(ops)) {
        for (const p of op.parameters ?? []) {
          if (p.in !== 'path') continue;
          gezaehlt++;
          assert.equal(p.required, true, `${methode.toUpperCase()} ${pfad}: Pfadparameter ${p.name} ohne required`);
          assert.ok(pfad.includes(`{${p.name}}`), `${methode.toUpperCase()} ${pfad}: ${p.name} fehlt im Pfad`);
        }
      }
    }
    assert.ok(gezaehlt > 10, `nur ${gezaehlt} Pfadparameter gefunden`);
  });
});
