/** Einstellungen je Benutzer für Pakete (#2163): Manifest, Speichern, Geheimnisse, Nutzung, Aufräumen. */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { benutzerSchluessel, liesBenutzereinstellungen, nutzungSchluessel } from '../../shared/src/benutzereinstellungen';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Tresor } from '../src/geheimnisse/tresor';
import { PaketBenutzer, type BenutzerImPaket, type PaketLaeufer } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';

const ROH = {
  name: 'Kalender',
  hilfe: 'Fristen und Aufgaben im eigenen Kalender.',
  beschriftungen: { en: { name: 'Calendar' } },
  einstellungen: [
    {
      abschnitt: 'Verbindung',
      felder: [
        { schluessel: 'adresse', name: 'Adresse des Kalenders', typ: 'adresse', pflicht: true },
        { schluessel: 'kennwort', name: 'App-Kennwort', typ: 'geheim', pflicht: true },
        { schluessel: 'titel', name: 'Volle Titel', typ: 'janein', standard: false },
      ],
    },
  ],
  aktionen: [{ schluessel: 'pruefen', name: 'Verbindung prüfen' }],
  titelFeld: 'titel',
};

const ANNA: BenutzerImPaket = { id: 'u-anna', email: 'anna@example.org', rollen: ['r-familie'] };
const BEN: BenutzerImPaket = { id: 'u-ben', email: 'ben@example.org', rollen: ['r-gast'] };

async function aufbau(laeufer?: PaketLaeufer) {
  const tresor = new Tresor(speicherEinstellungen(), join(await mkdtemp(join(tmpdir(), 'dms-pb-')), 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  const einst = speicherEinstellungen();
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst, tresor });
  const fehler: string[] = [];
  const benutzereinstellungen = liesBenutzereinstellungen(ROH, fehler)!;
  assert.deepEqual(fehler, []);
  const paket = { id: 'kalender', name: 'Kalender', laeufer: { benutzereinstellungen } } as unknown as InstalliertesPaket;
  const kern = { repo: { listePakete: async () => [paket] }, einstellungen: einst };
  const pb = new PaketBenutzer(
    {
      kern: kern as unknown as Dienst['kern'],
      verschluesselePaketGeheimnis: (v) => d.verschluesselePaketGeheimnis(v),
      entschluessele: (v) => d.entschluessele(v),
    },
    { laeufer },
  );
  return { pb, einst };
}

describe('Einstellungen je Benutzer (#2163)', () => {
  it('Manifest: Name und Abschnitt nötig, keine Feldtypen der Ablage und keine Dienst-Adresse', () => {
    const f: string[] = [];
    assert.equal(liesBenutzereinstellungen(undefined, f), null);
    assert.deepEqual(f, []);
    liesBenutzereinstellungen({ einstellungen: [] }, f);
    assert.match(f.join('\n'), /code\.benutzereinstellungen\.name/);
    assert.match(f.join('\n'), /mindestens ein Abschnitt/);
    for (const typ of ['mappentyp', 'benutzer', 'rolle', 'sicht']) {
      const g: string[] = [];
      liesBenutzereinstellungen(
        {
          name: 'X',
          einstellungen: [
            { abschnitt: 'A', felder: [{ schluessel: 'x', name: 'X', typ, ...(typ === 'adresse' ? { dienst: 'caldav' } : {}) }] },
          ],
        },
        g,
      );
      assert.ok(
        g.some((x) => x.startsWith('code.benutzereinstellungen')),
        `${typ}: ${g.join('; ')}`,
      );
    }
  });

  it('jeder speichert seine eigenen Werte; Geheimnisse verschlüsselt und nie zurück; Trennen löscht', async () => {
    const { pb, einst } = await aufbau();
    let a = await pb.mein(ANNA, 'kalender');
    assert.equal(a.verbunden, false);
    assert.equal(a.werte.titel, false, 'Vorgabe des Pakets');
    assert.deepEqual(a.fehlend.sort(), ['Adresse des Kalenders', 'App-Kennwort'].sort());

    await assert.rejects(
      pb.speichere(ANNA, 'kalender', { werte: { adresse: 'https://kalender.example.org/anna/' } }),
      (e: Error & { status?: number }) => {
        assert.equal(e.status, 422);
        return true;
      },
    );

    a = await pb.speichere(ANNA, 'kalender', { werte: { adresse: 'https://kalender.example.org/anna/', kennwort: 'geheim-1' } });
    assert.equal(a.verbunden, true);
    assert.deepEqual(a.werte.kennwort, { gesetzt: true });
    assert.deepEqual(a.fehlend, []);
    const roh = (await einst.lies(benutzerSchluessel('kalender'))) as Record<string, { werte: Record<string, unknown> }>;
    assert.match(String(roh[ANNA.id].werte.kennwort), /^dms1\$/);
    assert.ok(!JSON.stringify(roh).includes('geheim-1'));

    // Geheimnis bleibt, wenn die Oberfläche { behalten: true } schickt.
    await pb.speichere(ANNA, 'kalender', { werte: { ...a.werte, kennwort: { behalten: true }, titel: true } });
    assert.equal((await pb.fuerPaket('kalender', ANNA.id))?.kennwort, 'geheim-1');
    assert.equal((await pb.fuerPaket('kalender', ANNA.id))?.titel, true);

    // Ben sieht Annas Werte nicht.
    const b = await pb.mein(BEN, 'kalender');
    assert.equal(b.verbunden, false);
    assert.equal(b.werte.adresse, undefined);
    assert.equal(await pb.fuerPaket('kalender', BEN.id), null);

    await pb.speichere(BEN, 'kalender', { werte: { adresse: 'https://kalender.example.org/ben/', kennwort: 'geheim-2' } });
    await pb.trenne(ANNA, 'kalender');
    assert.equal(await pb.fuerPaket('kalender', ANNA.id), null);
    assert.equal((await pb.fuerPaket('kalender', BEN.id))?.kennwort, 'geheim-2');

    await pb.benutzerGeloescht(BEN.id);
    assert.equal(await einst.lies(benutzerSchluessel('kalender')), null);
  });

  it('Nutzung: Vorgabe alle, sonst nur die Rollen; Werkbank zeigt Namen, nie Werte', async () => {
    const { pb, einst } = await aufbau();
    assert.equal((await pb.meine(BEN)).length, 1);
    await assert.rejects(pb.setzeNutzung('kalender', { rollen: ['r-unbekannt'] }, { email: null }, ['r-familie', 'r-gast']), /Rolle/);
    assert.deepEqual(await pb.setzeNutzung('kalender', { rollen: ['r-familie'] }, { email: null }, ['r-familie', 'r-gast']), {
      rollen: ['r-familie'],
      heimnetz: [],
    });
    assert.equal((await pb.meine(BEN)).length, 0);
    await assert.rejects(pb.mein(BEN, 'kalender'), (e: Error & { status?: number }) => e.status === 403);
    await assert.rejects(pb.speichere(BEN, 'kalender', { werte: {} }), (e: Error & { status?: number }) => e.status === 403);

    await pb.speichere(ANNA, 'kalender', { werte: { adresse: 'https://kalender.example.org/anna/', kennwort: 'geheim-1' } });
    const w = await pb.werkbank('kalender', async () => new Map([[ANNA.id, 'Anna']]));
    assert.deepEqual(w.rollen, ['r-familie']);
    assert.equal(w.verbunden.length, 1);
    assert.equal(w.verbunden[0].name, 'Anna');
    assert.doesNotMatch(JSON.stringify(w), /anna\/|geheim/, 'keine Werte in der Werkbank, nur der Host');

    await pb.paketEntfernt('kalender');
    assert.equal(await einst.lies(benutzerSchluessel('kalender')), null);
    assert.equal(await einst.lies(nutzungSchluessel('kalender')), null);
  });

  it('Aktion bekommt nur die eigenen Werte im Klartext und den Benutzer; Stand wird gemerkt', async () => {
    const aufrufe: unknown[] = [];
    const { pb } = await aufbau({
      aktion: async () => '',
      benutzerAktion: async (paket, aktion, e, benutzer) => {
        aufrufe.push({ paket, aktion, e, benutzer: benutzer.id, titel: benutzer.titel });
        return 'Verbunden.';
      },
    } as PaketLaeufer);
    await assert.rejects(pb.aktion(ANNA, 'kalender', 'pruefen'), (e: Error & { status?: number }) => e.status === 422);
    await pb.speichere(ANNA, 'kalender', { werte: { adresse: 'https://kalender.example.org/anna/', kennwort: 'geheim-1', titel: false } });
    const r = await pb.aktion(ANNA, 'kalender', 'pruefen');
    assert.equal(r.ok, true);
    assert.equal(r.stand.stand?.text, 'Verbunden.');
    assert.deepEqual(aufrufe, [
      {
        paket: 'kalender',
        aktion: 'pruefen',
        e: { adresse: 'https://kalender.example.org/anna/', kennwort: 'geheim-1', titel: false },
        benutzer: ANNA.id,
        titel: false,
      },
    ]);
    // „Titel mitschicken“ (#2165): erst mit dem Haken gehen Titel an das Paket.
    await pb.speichere(ANNA, 'kalender', {
      werte: { adresse: 'https://kalender.example.org/anna/', kennwort: { behalten: true }, titel: true },
    });
    await pb.aktion(ANNA, 'kalender', 'pruefen');
    assert.equal((aufrufe.at(-1) as { titel: boolean }).titel, true);
    await assert.rejects(pb.aktion(ANNA, 'kalender', 'gibtsnicht'), (e: Error & { status?: number }) => e.status === 404);
  });

  it('Adresse (#2164): nur https und öffentlich beim Speichern, Heimnetz nur freigegeben, Werkbank sieht den Host', async () => {
    const aufrufe: unknown[] = [];
    const { pb } = await aufbau({
      aktion: async () => '',
      benutzerAktion: async (_p, _a, _e, benutzer) => {
        aufrufe.push(benutzer.netz);
        return 'ok';
      },
    } as PaketLaeufer);
    const speichere = (adresse: string) => pb.speichere(ANNA, 'kalender', { werte: { adresse, kennwort: 'geheim-1', titel: false } });
    for (const a of ['http://kalender.example.org/', 'https://nextcloud.fritz.box/dav/'])
      await assert.rejects(
        speichere(a),
        (e: Error & { details?: { felderFehler?: Record<string, string> } }) => !!e.details?.felderFehler?.adresse,
        a,
      );

    await assert.rejects(pb.setzeNutzung('kalender', { heimnetz: ['https://nextcloud.fritz.box/'] }, { email: null }, []), /Hostnamen/);
    assert.deepEqual((await pb.setzeNutzung('kalender', { heimnetz: ['NextCloud.fritz.box '] }, { email: null }, [])).heimnetz, [
      'nextcloud.fritz.box',
    ]);
    await speichere('https://nextcloud.fritz.box/dav/');
    await pb.aktion(ANNA, 'kalender', 'pruefen');
    assert.deepEqual(aufrufe.at(-1), { adresse: 'https://nextcloud.fritz.box/dav/', heimnetz: true });

    await speichere('https://caldav.icloud.com/annas-kalender/');
    await pb.aktion(ANNA, 'kalender', 'pruefen');
    assert.deepEqual(aufrufe.at(-1), { adresse: 'https://caldav.icloud.com/annas-kalender/', heimnetz: false });
    const w = await pb.werkbank('kalender', async () => new Map());
    assert.equal(w.adresse, true);
    assert.equal(w.verbunden[0].host, 'caldav.icloud.com');
    assert.deepEqual(w.heimnetz, ['nextcloud.fritz.box']);
    assert.doesNotMatch(JSON.stringify(w), /annas-kalender/, 'nie der Pfad');
  });
});
