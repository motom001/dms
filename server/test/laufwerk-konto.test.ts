/** Laufwerk unter Mein Konto (#720): nur bei eingeschaltetem Laufwerk, Adresse und Benutzername. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen } from '../src/http/routen';

describe('Laufwerk unter Mein Konto (#720)', () => {
  it('ausgeschaltet: kein Hinweis im Status, Bereich gibt 404; eingeschaltet: Adresse und Benutzername', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    await konten.einrichten({ email: 'anna@example.org', name: 'Anna', passwort: 'ein-langes-passwort' });
    const { benutzer: lena } = await konten.legeBenutzerAn({ email: 'lena@example.org', name: 'Lena' });
    let aktiv = false;
    let aufbau = 'ansichten';
    const webdav = {
      einstellung: async () => ({ aktiv }),
      stand: async () => ({
        einstellung: { aktiv, aufbau },
        adresse: 'https://ablage.example.org/webdav/',
        https: true,
        grenze: 0,
        anfragen: 0,
        zugriffe: [],
      }),
    };
    const r = routen(d, konten, { webdav: webdav as never });
    const rufe = (pfad: string) =>
      r.find((x) => x.methode === 'GET' && x.pfad === pfad)!.handler({ body: {}, params: {}, query: {}, ip: '1', benutzer: lena });
    assert.equal(((await rufe('/api/konto/status')).body as { laufwerk: boolean }).laufwerk, false);
    await assert.rejects(rufe('/api/konto/laufwerk'), (e) => e instanceof Fachfehler && e.status === 404);
    aktiv = true;
    assert.equal(((await rufe('/api/konto/status')).body as { laufwerk: boolean }).laufwerk, true);
    assert.deepEqual((await rufe('/api/konto/laufwerk')).body, {
      adresse: 'https://ablage.example.org/webdav/',
      https: true,
      benutzername: 'lena@example.org',
      verknuepfungen: false,
    });
    // Nach Zugehörigkeit (#2576) gibt es Verknüpfungen; dann bietet die Seite die Datei für das Ordnersymbol an (#2582).
    aufbau = 'zugehoerigkeit';
    assert.equal(((await rufe('/api/konto/laufwerk')).body as { verknuepfungen: boolean }).verknuepfungen, true);
  });
});
