/**
 * Ansichten aus Paketen (#1517, #1518): ein Ordner „Fristen“ aus Basis (ohne Mappentypen, `oben: true`), Ansichten
 * anderer Pakete darunter (`eltern: basis:fristen`), und ein Update verschiebt keine vorhandene Ansicht. Mit Personas
 * (Lena) und reservierten Beispieladressen.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type Katalog } from '../../shared/src/pakete';
import { kinderVon } from '../../shared/src/sichten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { fremderSichtName } from '../src/pakete/verwaltung/hilfen';
import { liesPaket, liesZip, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { zipPuffer } from '../src/formate/zip';

const ICH = { id: '00000000-0000-4000-8000-0000000000ab', email: 'admin@example.org' };

const manifest = (id: string, name: string, version: string, extra = '') =>
  `schema: 1\nid: ${id}\nname: ${name}\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Lena Beispiel, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.230.0"\nherausgeber: org.example\n${extra}`;
const zip = (d: Record<string, string>) =>
  zipPuffer(
    Object.entries(d).map(([name, inhalt]) => ({ name, daten: Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );

const TYP = (k: string, name: string) =>
  `- schluessel: ${k}\n  name: ${name}\n  titelVorlage: "{name}"\n  felder:\n    - { key: name, label: Name, typ: text }\n  register:\n    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }\n`;

const basis = (
  version = '1.0.0',
  sichten = '- { schluessel: fristen, name: Fristen, oben: true }\n- { schluessel: basis, name: Basis, typen: [organisation] }\n',
) => ({
  'manifest.yaml': manifest('basis', 'Basis', version, 'inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n'),
  'inhalt/mappentypen.yaml': TYP('organisation', 'Organisation'),
  'inhalt/sichten.yaml': sichten,
});
const vertraege = (
  sichten = '- { schluessel: vertraege, name: Verträge, typen: [vertrag] }\n- { schluessel: kuendigen, name: Kündigen bald, eltern: "basis:fristen", typen: [vertrag] }\n',
) => ({
  'manifest.yaml': manifest(
    'vertraege',
    'Verträge',
    '1.0.0',
    'abhaengigkeiten:\n  basis: ">=1.0.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n',
  ),
  'inhalt/mappentypen.yaml': TYP('vertrag', 'Vertrag'),
  'inhalt/sichten.yaml': sichten,
});
const garten = (version: string, sichten: string) => ({
  'manifest.yaml': manifest(
    'garten',
    'Garten',
    version,
    'inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n',
  ),
  'inhalt/mappentypen.yaml': TYP('pflanze', 'Pflanze'),
  'inhalt/sichten.yaml': sichten,
});

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const p = new Paketverwaltung(d, {
    version: () => '0.340.0',
    katalogUrl: 'https://katalog.test/katalog.json',
    abruf: async () => {
      throw new Error('ohne Netz');
    },
    dienstkonto: async () => '00000000-0000-4000-8000-0000000000de',
  });
  const hoch = async (dateien: Record<string, string>) => p.hochladen(zip(dateien), ICH);
  const installiere = async (dateien: Record<string, string>, mehr: Record<string, unknown> = {}) =>
    p.installiere({ upload: (await hoch(dateien)).upload, bestaetigt: true, ...mehr }, ICH);
  const sichten = () => d.sichtenVerwaltung.listeSichten();
  /** Namen der obersten Ebene (bzw. unter `eltern`) in ihrer Reihenfolge. */
  // Ansichten von Ablago selbst (Neue Post, Favoriten, Systemtypen) zählen hier nicht mit.
  const ablago = new Set(['Neue Post', 'Favoriten', 'Rolle', 'Benutzer', 'Post']);
  const ebene = async (eltern: string | null = null) =>
    kinderVon(await sichten(), eltern)
      .map((s) => s.name)
      .filter((n) => !ablago.has(n));
  return { d, p, hoch, installiere, sichten, ebene };
}

describe('Ansichten aus Paketen: Ordner, Eltern aus Abhängigkeit, oben (#1517, #1518)', () => {
  it('„Fristen“ aus Basis ist ein Ordner ganz oben, Verträge hängt „Kündigen bald“ darunter', async () => {
    const x = await aufbau();
    // Lena hat schon eine eigene Ansicht, bevor Basis kommt.
    await x.d.sichtenVerwaltung.legeSichtAn({ name: 'Meine Sachen', typen: ['*'], bedingungen: [] });
    const b = await x.installiere(basis());
    const fristen = (await x.sichten()).find((s) => s.id === b.sichten.fristen)!;
    assert.deepEqual(fristen.typen, [], 'ein Ordner ohne eigene Liste');
    assert.equal((await x.ebene())[0], 'Fristen', 'oben: vor der vorhandenen Ansicht');
    assert.deepEqual((await x.ebene()).slice(1), ['Meine Sachen', 'Basis'], 'die übrigen behalten ihre Reihenfolge');

    const v = await x.installiere(vertraege());
    assert.equal((await x.sichten()).find((s) => s.id === v.sichten.kuendigen)?.elternId, fristen.id);
    assert.deepEqual(await x.ebene(fristen.id), ['Kündigen bald']);
    assert.equal((await x.ebene())[0], 'Fristen', 'Verträge legt seine Ansicht ans Ende, Fristen bleibt oben');

    // Entfernen nimmt nur die eigenen Ansichten mit; der Ordner aus Basis bleibt.
    await x.p.entferne('vertraege', ICH);
    assert.ok((await x.sichten()).some((s) => s.id === fristen.id));
    assert.deepEqual(await x.ebene(fristen.id), []);
  });

  it('Neuinstallation von Basis: „Fristen“ kommt wieder nach oben', async () => {
    const x = await aufbau();
    await x.installiere(basis());
    await x.installiere(garten('1.0.0', '- { schluessel: garten, name: Garten, typen: [pflanze] }\n'));
    await x.p.entferne('basis', ICH);
    assert.deepEqual(await x.ebene(), ['Garten']);
    await x.installiere(basis());
    assert.deepEqual(await x.ebene(), ['Fristen', 'Garten', 'Basis']);
  });

  it('nach „Neue Post“ und „Favoriten“', async () => {
    const x = await aufbau();
    await x.d.systemsichten.sichereFavoritenSicht();
    const fav = await x.d.systemsichten.favoritenSicht();
    assert.ok(fav);
    await x.installiere(basis());
    const post = await x.d.systemsichten.neuePostSicht();
    const oben = kinderVon(await x.sichten(), null);
    const i = oben.findIndex((s) => s.name === 'Fristen');
    assert.ok(i >= 1, 'nach „Favoriten“');
    assert.ok(
      oben.slice(0, i).every((s) => s.id === fav || s.id === post),
      'davor nur die festen Einträge',
    );
  });

  it('Update verschiebt nichts: andere Eltern und oben im Paket ändern die vorhandene Ansicht nicht', async () => {
    const x = await aufbau();
    const g1 = await x.installiere(
      garten('1.0.0', '- { schluessel: garten, name: Garten, typen: [pflanze] }\n- { schluessel: beete, name: Beete, typen: [pflanze] }\n'),
    );
    await x.d.sichtenVerwaltung.legeSichtAn({ name: 'Meine Sachen', typen: ['*'], bedingungen: [] });
    const vorher = await x.sichten();
    // Version 2 möchte „Beete“ unter „Garten“ und „Garten“ ganz oben – und bringt „Kräuter“ neu mit, oben.
    const g2 = await x.installiere(
      garten(
        '1.1.0',
        '- { schluessel: garten, name: Garten, oben: true, typen: [pflanze] }\n- { schluessel: beete, name: Beete, eltern: garten, typen: [pflanze] }\n- { schluessel: kraeuter, name: Kräuter, oben: true, typen: [pflanze] }\n',
      ),
    );
    const nachher = await x.sichten();
    for (const k of ['garten', 'beete']) {
      const a = vorher.find((s) => s.id === g1.sichten[k])!,
        b = nachher.find((s) => s.id === g2.sichten[k])!;
      assert.equal(b.elternId ?? null, a.elternId ?? null, `${k}: gleiche Eltern`);
    }
    assert.deepEqual(await x.ebene(), ['Kräuter', 'Garten', 'Beete', 'Meine Sachen'], 'nur die neue kommt nach oben');

    // Auch „durch die neue Fassung ersetzen“ verschiebt nichts.
    const g3 = await x.installiere(
      garten(
        '1.2.0',
        '- { schluessel: garten, name: Garten, oben: true, typen: [pflanze] }\n- { schluessel: beete, name: Beete, eltern: garten, typen: [pflanze], beschreibung: Neu. }\n- { schluessel: kraeuter, name: Kräuter, oben: true, typen: [pflanze] }\n',
      ),
      { sichtenErsetzen: ['beete'] },
    );
    assert.equal((await x.sichten()).find((s) => s.id === g3.sichten.beete)?.elternId ?? null, null);
    assert.deepEqual(await x.ebene(), ['Kräuter', 'Garten', 'Beete', 'Meine Sachen']);
  });

  it('Ordner „Fristen“ gelöscht: Die Ansicht kommt nach oben, mit Hinweis in der Vorschau, ohne Abbruch', async () => {
    const x = await aufbau();
    const b = await x.installiere(basis());
    await x.d.sichtenVerwaltung.loescheSicht(b.sichten.fristen);
    const { vorschau } = await x.hoch(vertraege());
    assert.deepEqual(vorschau.probleme, []);
    assert.ok(
      vorschau.hinweise.some((h: string) => h.includes('Kündigen bald') && !h.includes('fristen') && h.includes('Basis')),
      vorschau.hinweise.join('\n'),
    );
    const v = await x.installiere(vertraege());
    assert.equal((await x.sichten()).find((s) => s.id === v.sichten.kuendigen)?.elternId ?? null, null);
  });

  it('Hinweis nennt den Namen der Ansicht aus dem Katalog, nie die Kennung', () => {
    const v = (version: string, sichten: Array<{ schluessel: string; name: string }>) =>
      ({
        version,
        dms: '>=0.230.0',
        abhaengigkeiten: {},
        inhalt: { mappentypen: [], sichten, beispiele: 0 },
        code: false,
        archiv: '',
      }) as const;
    const katalog = {
      pakete: [
        {
          id: 'basis',
          versionen: [v('2.0.0', [{ schluessel: 'fristen', name: 'Termine' }]), v('1.0.0', [{ schluessel: 'fristen', name: 'Fristen' }])],
        },
      ],
    } as unknown as Katalog;
    assert.equal(fremderSichtName(katalog, { id: 'basis', version: '1.0.0' }, 'fristen'), 'Fristen', 'installierte Version zuerst');
    assert.equal(fremderSichtName(katalog, { id: 'basis', version: '0.9.0' }, 'fristen'), 'Termine');
    assert.equal(fremderSichtName(katalog, { id: 'basis', version: '1.0.0' }, 'weg'), null);
    assert.equal(fremderSichtName(undefined, { id: 'basis', version: '1.0.0' }, 'fristen'), null);
  });

  it('Eltern aus einem Paket, das nicht unter abhaengigkeiten steht: verständlicher Fehler beim Lesen', () => {
    const falsch = vertraege('- { schluessel: kuendigen, name: Kündigen bald, eltern: "haushalt:fristen", typen: [vertrag] }\n');
    assert.throws(
      () => liesPaket(liesZip(zip(falsch))),
      (e: unknown) =>
        e instanceof Fachfehler && JSON.stringify(e.details ?? e.message).includes('„haushalt“ steht nicht unter abhaengigkeiten'),
    );
    const oben = vertraege('- { schluessel: vertraege, name: Verträge, oben: ja, typen: [vertrag] }\n');
    assert.throws(
      () => liesPaket(liesZip(zip(oben))),
      (e: unknown) => e instanceof Fachfehler,
    );
    // Eigene Id vor der Kennung zählt wie ohne.
    const eigen = liesPaket(
      liesZip(
        zip(
          vertraege(
            '- { schluessel: a, name: A, typen: [vertrag] }\n- { schluessel: b, name: B, eltern: "vertraege:a", typen: [vertrag] }\n',
          ),
        ),
      ),
    );
    assert.equal(eigen.sichten.find((s) => s.schluessel === 'b')?.eltern, 'a');
  });
});
