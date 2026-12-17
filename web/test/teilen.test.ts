/** Teilen → Ablago (#2002): Manifest, Service Worker und Seite passen zusammen. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, it } from 'node:test';
import { geteilteDateien, TEILEN_SPEICHER } from '../src/ablage/teilen-speicher';

const oeffentlich = new URL('../public/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', oeffentlich), 'utf8')) as {
  share_target: { action: string; method: string; enctype: string; params: { files: Array<{ name: string; accept: string[] }> } };
};

/** Cache Storage im Kleinen: genug für den Service Worker und `geteilteDateien`. */
function speicherAttrappe() {
  const alle = new Map<string, Map<string, Response>>();
  const offen = (n: string) => {
    if (!alle.has(n)) alle.set(n, new Map());
    const m = alle.get(n)!;
    const url = (a: string | Request) => new URL(typeof a === 'string' ? a : a.url, 'https://ablago.example').href;
    return {
      put: async (a: string | Request, r: Response) => void m.set(url(a), r),
      keys: async () => [...m.keys()].map((u) => new Request(u)),
      match: async (a: string | Request) => m.get(url(a))?.clone(),
      delete: async (a: string | Request) => m.delete(url(a)),
    };
  };
  return { open: async (n: string) => offen(n), delete: async (n: string) => alle.delete(n), alle };
}

/** Lädt teilen-sw.js wie der Browser und gibt den fetch-Hörer zurück. */
function serviceWorker(caches: ReturnType<typeof speicherAttrappe>) {
  const hoerer = new Map<string, (e: unknown) => void>();
  const self = {
    location: new URL('https://ablago.example/teilen-sw.js'),
    addEventListener: (n: string, f: (e: unknown) => void) => hoerer.set(n, f),
  };
  // Im Browser löst Response.redirect relative Adressen gegen den Service Worker auf, in Node nicht.
  class R extends Response {
    static override redirect(u: string | URL, s?: number) {
      return Response.redirect(new URL(u, self.location).href, s);
    }
  }
  runInNewContext(readFileSync(new URL('teilen-sw.js', oeffentlich), 'utf8'), { self, caches, URL, String, Response: R });
  return async (anfrage: Request) => {
    let antwort: Promise<Response> | undefined;
    hoerer.get('fetch')!({ request: anfrage, respondWith: (p: Promise<Response>) => (antwort = p) });
    return antwort;
  };
}

function geteilt(dateien: File[], ziel = 'https://ablago.example/teilen') {
  const f = new FormData();
  for (const d of dateien) f.append(manifest.share_target.params.files[0].name, d);
  return new Request(ziel, { method: 'POST', body: f });
}

const g = globalThis as { caches?: unknown };
afterEach(() => {
  delete g.caches;
});

describe('Teilen → Ablago (#2002)', () => {
  it('das Manifest schickt PDFs, Bilder und Mails per POST an /teilen', () => {
    const z = manifest.share_target;
    assert.equal(z.action, '/teilen');
    assert.equal(z.method, 'POST');
    assert.equal(z.enctype, 'multipart/form-data');
    for (const typ of ['application/pdf', 'image/*', '.eml', '.msg']) assert.ok(z.params.files[0].accept.includes(typ), typ);
  });

  it('der Service Worker legt geteilte Dateien ab, die Seite findet sie mit Namen und Art wieder', async () => {
    const caches = speicherAttrappe();
    const antwort = await serviceWorker(caches)(
      geteilt([
        new File(['%PDF-1.7'], 'Rechnung März.pdf', { type: 'application/pdf' }),
        new File(['jpg'], 'brief.jpg', { type: 'image/jpeg' }),
      ]),
    );
    assert.equal(antwort?.status, 303);
    assert.equal(antwort?.headers.get('location'), 'https://ablago.example/teilen?geteilt=2');
    assert.ok(caches.alle.has(TEILEN_SPEICHER));
    g.caches = caches;
    const dateien = await geteilteDateien();
    assert.deepEqual(
      dateien.map((d) => [d.name, d.type, d.size]),
      [
        ['Rechnung März.pdf', 'application/pdf', 8],
        ['brief.jpg', 'image/jpeg', 3],
      ],
    );
  });

  it('neues Teilen ersetzt das alte; Liegengebliebenes nach einem Tag fällt weg', async () => {
    const caches = speicherAttrappe();
    const sw = serviceWorker(caches);
    await sw(geteilt([new File(['a'], 'alt.pdf'), new File(['b'], 'alt2.pdf')]));
    await sw(geteilt([new File(['c'], 'neu.pdf')]));
    g.caches = caches;
    assert.deepEqual(
      (await geteilteDateien()).map((d) => d.name),
      ['neu.pdf'],
    );
    assert.deepEqual(await geteilteDateien(Date.now() + 25 * 60 * 60 * 1000), []);
    assert.deepEqual(await geteilteDateien(), [], 'gelöscht, nicht nur ausgeblendet');
  });

  it('der Service Worker lässt alles andere durch: GET, andere Pfade, fremde Herkunft', async () => {
    const sw = serviceWorker(speicherAttrappe());
    assert.equal(await sw(new Request('https://ablago.example/teilen')), undefined);
    assert.equal(await sw(geteilt([new File(['x'], 'x.pdf')], 'https://ablago.example/api/post')), undefined);
    assert.equal(await sw(geteilt([new File(['x'], 'x.pdf')], 'https://fremd.example/teilen')), undefined);
  });

  it('ohne Cache Storage (kein sicherer Kontext): nichts', async () => {
    assert.deepEqual(await geteilteDateien(), []);
  });
});
