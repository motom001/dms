/**
 * Kopfsuche und Archivnummer (#2209): Die Kopfsuche fragt jedes Wort mit Ziffer als Archivnummer ab. Mit
 * `?ohneTreffer=leer` antwortet die Route ohne Treffer mit 204 statt 404, damit die Browser-Konsole sauber bleibt;
 * ohne den Parameter bleibt es bei 404 (API v1).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen, type Anfrage } from '../src/http/routen';

describe('Archivnummer in der Kopfsuche (#2209)', () => {
  it('ohne Treffer 204 mit ?ohneTreffer=leer, sonst 404; mit Treffer das Dokument', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    const { benutzer: anna } = await konten.einrichten({ email: 'anna@example.org', name: 'Anna', passwort: 'ein-langes-passwort' });
    const typ = await d.mappentypen.legeTypAn({
      name: 'Beleg',
      titelVorlage: '{nr}',
      felder: [{ key: 'nr', label: 'Nr', typ: 'text' }],
      register: [
        { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr'] },
        { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
      ],
    });
    const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: 'Rechnung' } }, anna.id);
    const dok = (await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name: 'a.pdf' }, Buffer.from('%PDF-1.4 a'), anna.id)).dokument;
    await d.mappenArchiv.setzeArchivnummer(dok.id, 'A-000007', anna.id);

    const route = routen(d, konten, {}).find((r) => r.methode === 'GET' && r.pfad === '/api/archivnummern/:nr')!;
    const frage = (nr: string, query: Record<string, string> = {}) =>
      route.handler({ body: {}, params: { nr }, query, ip: '127.0.0.1', benutzer: anna } as Anfrage);

    const treffer = await frage('A-000007', { ohneTreffer: 'leer' });
    assert.equal((treffer.body as { dokument: { id: string } }).dokument.id, dok.id);
    assert.equal((await frage('2024', { ohneTreffer: 'leer' })).status, 204);
    await assert.rejects(frage('2024'), (e) => e instanceof Fachfehler && e.status === 404);
  });
});
