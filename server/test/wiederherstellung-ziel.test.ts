/**
 * Aus einem Ziel außer Haus holen (#2270): Auf dem frischen System installiert Ablago das offizielle Sicherungsziel nur
 * vorübergehend, speichert die eingetragene Adresse als bestätigt, listet und holt über die entfernten Sicherungen
 * (#976) und räumt beim Abbrechen bzw. Neu-Einrichten das Paket samt Einstellungen wieder weg.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import type { Einstellungsbeschreibung } from '../../shared/src/paketeinstellungen';
import { WiederherstellungsZiel, ZIEL_EINSTELLUNG, type ZielDeps } from '../src/sicherung/wiederherstellung-ziel';
import type { EntferntStand } from '../src/sicherung/sicherung-entfernt';
import type { Lauf } from '../src/sicherung/sicherung-hilfen';

const beschreibung: Einstellungsbeschreibung = {
  bloecke: [
    {
      art: 'abschnitt' as const,
      titel: 'Ziel',
      felder: [
        { schluessel: 'adresse', name: 'Adresse', typ: 'adresse' as const, pflicht: true },
        { schluessel: 'ordner', name: 'Ordner', typ: 'text' as const, standard: 'Ablago-Sicherung' },
      ],
    },
  ],
  aktionen: [],
};

function umgebung(o: { holen?: boolean; bereitNach?: number; fehler?: string } = {}) {
  const installiert: InstalliertesPaket[] = [];
  const speicher: Record<string, unknown> = {};
  const gespeichert: Array<{ id: string; eingabe: unknown }> = [];
  const geholt: Array<{ name: string; paket: unknown }> = [];
  const aufrufe: string[] = [];
  let bereitZaehler = 0;
  const paket = (id: string) =>
    ({
      id,
      name: id === 'sicherung_s3' ? 'Sicherungsziel S3-kompatibel' : 'Sicherungsziel WebDAV',
      version: '1.1.0',
      laeufer: { rechte: { schnittstellen: o.holen === false ? ['dms:sicherung-lesen'] : ['dms:sicherung-lesen', 'dms:sicherung-holen'] } },
    }) as unknown as InstalliertesPaket;
  const stand: EntferntStand = {
    nur: [
      {
        name: '2026-12-19_1144-manuell',
        datei: '2026-12-19_1144-manuell.dms-sicherung',
        paket: 'sicherung_s3',
        paketName: 'Sicherungsziel S3-kompatibel',
        ziel: 'S3 https://s3.example.org/ablago/Ablago-Sicherung',
        groesse: 1234,
        sha256: 'a'.repeat(64),
        beginn: '2026-12-19T10:44:00.000Z',
        holbar: true,
      },
      {
        name: '2026-12-01_0300-automatisch',
        datei: '2026-12-01_0300-automatisch.dms-sicherung',
        paket: 'sicherung_s3',
        paketName: 'Sicherungsziel S3-kompatibel',
        ziel: null,
        groesse: 99,
        sha256: null,
        beginn: null,
        holbar: false,
        grund: 'ohne-pruefsumme',
      },
    ],
    ausgeblendet: [],
    auchAmZiel: {},
    fehler: o.fehler ? [{ paket: 'sicherung_s3', paketName: 'S3', grund: o.fehler }] : [],
  };
  const d: ZielDeps = {
    pakete: {
      vorschau: async ({ id }) => ({
        paket: { name: paket(id).name, version: '1.1.0' },
        laeufer: { rechte: [{ text: 'Netz nur zur Adresse' }] },
      }),
      installiere: async (e, von) => {
        aufrufe.push(`installiere ${e.id} ${String(e.rechteBestaetigt)} ${String(von.id)}`);
        assert.ok(!('bestaetigt' in e), 'ohne Bestätigung der Herkunft: nur signiert aus dem offiziellen Katalog');
        const p = paket(e.id);
        installiert.push(p);
        return p;
      },
      entferne: async (id) => {
        aufrufe.push(`entferne ${id}`);
        installiert.splice(
          installiert.findIndex((p) => p.id === id),
          1,
        );
        return {};
      },
      einstellungen: async () => ({ beschreibung }),
      speichereEinstellungen: async (id, eingabe) => {
        gespeichert.push({ id, eingabe });
        return {};
      },
      installierte: async () => installiert,
    },
    einstellungen: {
      lies: async (k) => speicher[k] ?? null,
      schreibe: async (k, v) => {
        speicher[k] = v;
      },
    },
    entfernt: () => ({
      stand: async () => stand,
      hole: async (name, paket) => {
        geholt.push({ name, paket });
        return { art: 'holen', status: 'laeuft' } as Lauf;
      },
    }),
    bereit: () => ++bereitZaehler > (o.bereitNach ?? 0),
    warte: async () => {},
  };
  return { z: new WiederherstellungsZiel(d), installiert, speicher, gespeichert, geholt, aufrufe };
}

describe('Aus einem Ziel außer Haus holen (#2270)', () => {
  it('Auswahl: WebDAV und S3 mit Version und Rechten aus dem Katalog', async () => {
    const { z } = umgebung();
    const a = await z.auswahl();
    assert.deepEqual(
      a.map((x) => [x.id, x.version]),
      [
        ['sicherung_webdav', '1.1.0'],
        ['sicherung_s3', '1.1.0'],
      ],
    );
    assert.deepEqual(a[0].rechte, ['Netz nur zur Adresse']);
  });

  it('vorbereiten: installiert vorübergehend aus dem Katalog, merkt es sich, gibt die Felder mit Vorgaben zurück', async () => {
    const u = umgebung();
    const v = await u.z.vorbereiten('sicherung_s3');
    assert.deepEqual(u.aufrufe, ['installiere sicherung_s3 true null']);
    assert.deepEqual(u.speicher[ZIEL_EINSTELLUNG], ['sicherung_s3']);
    assert.deepEqual(
      v.felder.map((f) => f.schluessel),
      ['adresse', 'ordner'],
    );
    assert.equal(v.werte.ordner, 'Ablago-Sicherung');
    // Zweiter Versuch: nicht noch einmal installieren.
    await u.z.vorbereiten('sicherung_s3');
    assert.equal(u.aufrufe.length, 1);
  });

  it('vorbereiten: andere Pakete abgewiesen; Version ohne dms:sicherung-holen wird wieder entfernt', async () => {
    const u = umgebung();
    await assert.rejects(u.z.vorbereiten('basis'), /gibt es hier nicht/);
    const alt = umgebung({ holen: false });
    await assert.rejects(alt.z.vorbereiten('sicherung_s3'), /kann Sicherungen noch nicht zurückholen/);
    assert.deepEqual(alt.aufrufe, ['installiere sicherung_s3 true null', 'entferne sicherung_s3']);
    assert.equal(alt.installiert.length, 0);
  });

  it('auflisten: nur nach dem Vorbereiten; speichert die Adresse als bestätigt, wartet auf den Läufer, nur dieses Ziel', async () => {
    const u = umgebung({ bereitNach: 3 });
    await assert.rejects(u.z.auflisten('sicherung_s3', {}), /zuerst das Sicherungsziel wählen/);
    await u.z.vorbereiten('sicherung_s3');
    const werte = { adresse: 'https://s3.example.org', ordner: 'Ablago-Sicherung' };
    const l = await u.z.auflisten('sicherung_s3', werte);
    assert.deepEqual(u.gespeichert, [{ id: 'sicherung_s3', eingabe: { werte, adresseBestaetigt: true } }]);
    assert.equal(l.ziel, 'S3 https://s3.example.org/ablago/Ablago-Sicherung');
    assert.deepEqual(
      l.sicherungen.map((s) => [s.name, s.holbar]),
      [
        ['2026-12-19_1144-manuell', true],
        ['2026-12-01_0300-automatisch', false],
      ],
    );
    assert.ok(l.sicherungen[1].grund, 'Grund in Worten');
  });

  it('auflisten: Fehler des Ziels (z. B. falscher Schlüssel) kommt verständlich zurück', async () => {
    const u = umgebung({ fehler: 'Der Secret Key ist falsch.' });
    await u.z.vorbereiten('sicherung_s3');
    await assert.rejects(u.z.auflisten('sicherung_s3', {}), /Secret Key ist falsch/);
  });

  it('holen: über die entfernten Sicherungen, nur beim vorbereiteten Paket', async () => {
    const u = umgebung();
    await assert.rejects(u.z.hole('sicherung_s3', 'x'), /zuerst/);
    await u.z.vorbereiten('sicherung_s3');
    const l = await u.z.hole('sicherung_s3', '2026-12-19_1144-manuell');
    assert.equal(l.art, 'holen');
    assert.deepEqual(u.geholt, [{ name: '2026-12-19_1144-manuell', paket: 'sicherung_s3' }]);
  });

  it('aufräumen: entfernt nur die vorübergehend installierten Pakete samt Merker', async () => {
    const u = umgebung();
    await u.z.vorbereiten('sicherung_s3');
    await u.z.vorbereiten('sicherung_webdav');
    assert.deepEqual((await u.z.aufraeumen()).sort(), ['sicherung_s3', 'sicherung_webdav']);
    assert.equal(u.installiert.length, 0);
    assert.equal(u.speicher[ZIEL_EINSTELLUNG], null);
    assert.deepEqual(await u.z.aufraeumen(), [], 'zweimal schadet nicht');
  });
});
