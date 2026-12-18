/** Sicherheits-Header (#239). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { einbettenAus, hilfeNachgeladenCsp, sicherheitsKoepfe } from '../src/http/koepfe';

describe('Sicherheits-Header (#239)', () => {
  const ohne = einbettenAus(undefined);
  it('schützt die Oberfläche mit CSP und gegen Einbetten', () => {
    const k = sicherheitsKoepfe({ pfad: '/ablage', https: false, html: true, csp: false }, ohne);
    assert.equal(k['x-frame-options'], 'SAMEORIGIN');
    assert.equal(k['x-content-type-options'], 'nosniff');
    assert.equal(k['referrer-policy'], 'same-origin');
    assert.match(k['content-security-policy'], /script-src 'self'/);
    assert.match(k['content-security-policy'], /frame-ancestors 'self'$/);
    assert.equal(k['strict-transport-security'], undefined, 'ohne HTTPS kein HSTS');
  });
  it('HSTS bei HTTPS, Hilfe mit eigener CSP, vorhandene CSP bleibt', () => {
    assert.equal(
      sicherheitsKoepfe({ pfad: '/', https: true, html: true, csp: false }, ohne)['strict-transport-security'],
      'max-age=31536000',
    );
    // Hilfe (#1841): Inline-Skripte erlaubt, sonst eng – mit Rückfall default-src und ohne fremde Server.
    const hilfe = sicherheitsKoepfe({ pfad: '/hilfe/admin/', https: false, html: true, csp: false }, ohne)['content-security-policy'];
    assert.match(hilfe, /^default-src 'self'; script-src 'self' 'unsafe-inline';/);
    assert.match(hilfe, /object-src 'none'/);
    assert.match(hilfe, /form-action 'self'/);
    assert.match(hilfe, /frame-ancestors 'self'$/);
    assert.doesNotMatch(hilfe, /https?:|\*/);
    // Nur /hilfe selbst und darunter, nicht etwa /hilfeX (das ist die Oberfläche).
    const nichtHilfe = sicherheitsKoepfe({ pfad: '/hilfeX', https: false, html: true, csp: false }, ohne)['content-security-policy'];
    assert.match(nichtHilfe, /script-src 'self';/);
    assert.equal(
      sicherheitsKoepfe({ pfad: '/api/dokumente/x', https: false, html: false, csp: true }, ohne)['content-security-policy'],
      undefined,
    );
  });
  it('erlaubt Einbetten nur für genannte Ursprünge', () => {
    const e = einbettenAus('https://ha.example.org, http://nas:8123/ quatsch');
    assert.deepEqual(e.urspruenge, ['https://ha.example.org', 'http://nas:8123']);
    assert.match(e.fehler ?? '', /quatsch/);
    const k = sicherheitsKoepfe({ pfad: '/', https: false, html: true, csp: false }, e);
    assert.equal(k['x-frame-options'], undefined);
    assert.match(k['content-security-policy'], /frame-ancestors 'self' https:\/\/ha\.example\.org http:\/\/nas:8123/);
  });
  it('nachgeladene Hilfe mit Bildern nur in der Sandbox, ohne eigenen Ursprung (#2115)', () => {
    const csp = hilfeNachgeladenCsp(einbettenAus('https://ha.example.org'));
    assert.match(csp, /; sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads$/);
    assert.doesNotMatch(csp, /allow-same-origin/);
    assert.match(csp, /frame-ancestors 'self' https:\/\/ha\.example\.org;/);
    assert.match(csp, /script-src 'self' 'unsafe-inline'/);
  });
});
