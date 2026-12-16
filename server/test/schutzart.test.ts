/**
 * Schutzart der Anmeldung (#1963, #1964): „Nur ein Passwort“ mit Kennworthinweis, Passwort bewusst abschalten, Wechsel
 * zurück beim zweiten Konto und der Verwaltungsmodus ohne erneute Anmeldung. Über `Konten` und – für Status und Hinweis
 * nach dem Fehlversuch – über HTTP (Fastify inject) wie im Betrieb.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Fachfehler } from '../src/grundlagen/fehler';
import { hinweisVerraetPasswort } from '../../shared/src/schutzart';
import { imModus } from './hilfen';

const PW = 'ein-langes-passwort';
const PW2 = 'noch-ein-langes-passwort';
const MIN = 60_000;
const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;

async function aufbau(schutzart: 'passwort' | 'voll' = 'passwort', hinweis = 'Lieblingsessen und Länge') {
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas');
  const { benutzer: ich } =
    schutzart === 'passwort'
      ? await konten.einrichten({ name: 'Hauptkonto', passwort: PW, schutzart, hinweis })
      : await konten.einrichten({ email: 'haupt@example.org', name: 'Hauptkonto', passwort: PW });
  return { konten, ich };
}

/** Zweites Konto ohne E-Mail-Adresse mit gesetztem Passwort (Link wie ohne Mailversand). */
async function zweitesKonto(konten: Konten, von: string) {
  const r = await konten.legeBenutzerAn({ name: 'Zweitkonto' }, von);
  assert.ok(r.link, 'ohne E-Mail-Adresse wird der Link angezeigt');
  await konten.passwortSetzen({ schluessel: r.link.split('/passwort/')[1], passwort: PW2 });
  return r.benutzer;
}

describe('Schutzart „Nur ein Passwort“ (#1963)', () => {
  it('Einrichten ohne E-Mail-Adresse: nie zustellbare Adresse, Schutzart gespeichert, Hinweis gemerkt', async () => {
    const { konten, ich } = await aufbau();
    assert.match(ich.email, /@konto\.invalid$/);
    assert.equal(ich.name, 'Hauptkonto');
    assert.equal(await konten.schutzart(), 'passwort');
    assert.equal(await konten.kennworthinweis(ich.id), 'Lieblingsessen und Länge');
  });

  it('ein Hinweis, der das Passwort enthält, wird abgelehnt – auch mit anderer Schreibweise', async () => {
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas');
    await assert.rejects(
      konten.einrichten({ name: 'Hauptkonto', passwort: PW, schutzart: 'passwort', hinweis: 'Es ist: Ein Langes Passwort' }),
      status(422),
    );
    assert.equal(await konten.einrichtungNoetig(), true, 'nichts angelegt');
    assert.equal(hinweisVerraetPasswort('mein EIN-LANGES-passwort!', PW), true);
    assert.equal(hinweisVerraetPasswort('Lieblingsessen', PW), false);
  });

  it('„Ohne Passwort“ gibt es beim Einrichten nicht: dann gilt die Vorgabe mit E-Mail-Adresse', async () => {
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas');
    await assert.rejects(konten.einrichten({ name: 'Hauptkonto', passwort: PW, schutzart: 'ohne' }), status(422));
    await konten.einrichten({ email: 'haupt@example.org', passwort: PW, schutzart: 'ohne' });
    assert.equal(await konten.schutzart(), 'voll');
  });

  it('Mindestlänge bleibt 10', async () => {
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas');
    await assert.rejects(konten.einrichten({ name: 'Hauptkonto', passwort: 'kurz', schutzart: 'passwort' }), status(422));
  });

  it('ein Konto: nur das Passwort; Hinweis erst nach einem Fehlversuch', async () => {
    const { konten, ich } = await aufbau();
    assert.deepEqual(await konten.anmeldeKonten(), [{ id: ich.id, name: '' }], 'eine Kachel ohne Namen = nur das Passwortfeld');
    const falsch = await konten.anmelden({ passwort: 'falsch-falsch-falsch' }, '10.0.0.5').catch((e: unknown) => e);
    assert.ok(falsch instanceof Fachfehler && falsch.status === 401);
    assert.deepEqual(falsch.details, { hinweis: 'Lieblingsessen und Länge' });
    const r = await konten.anmelden({ passwort: PW }, '10.0.0.5');
    assert.ok('schluessel' in r && r.schluessel);
  });

  it('ohne Hinweis kein Hinweis im Fehler', async () => {
    const { konten } = await aufbau('passwort', '');
    const falsch = await konten.anmelden({ passwort: 'falsch-falsch-falsch' }, '10.0.0.6').catch((e: unknown) => e);
    assert.ok(falsch instanceof Fachfehler);
    assert.equal(falsch.details, undefined);
  });

  it('mehrere Konten: Kacheln mit Namen, ohne Wahl kein Durchkommen, mit Wahl das Passwort des Kontos', async () => {
    const { konten, ich } = await aufbau();
    const zweit = await zweitesKonto(konten, ich.id);
    assert.deepEqual(
      (await konten.anmeldeKonten())?.map((k) => k.name),
      ['Hauptkonto', 'Zweitkonto'],
    );
    await assert.rejects(konten.anmelden({ passwort: PW2 }, '10.0.0.7'), status(401));
    await assert.rejects(konten.anmelden({ konto: zweit.id, passwort: PW }, '10.0.0.7'), status(401), 'Passwort eines anderen Kontos');
    const r = await konten.anmelden({ konto: zweit.id, passwort: PW2 }, '10.0.0.7');
    assert.ok('benutzer' in r && r.benutzer?.id === zweit.id);
  });

  it('Anmeldesperre bleibt: nach 5 Fehlversuchen ist das Konto gesperrt, auch mit richtigem Passwort', async () => {
    const { konten } = await aufbau();
    for (let i = 0; i < 5; i++) await assert.rejects(konten.anmelden({ passwort: `falsch-${i}-falsch` }, '10.0.0.8'), status(401));
    await assert.rejects(konten.anmelden({ passwort: PW }, '10.0.0.8'), (e: unknown) => e instanceof Fachfehler && e.status === 429);
  });

  it('volle Anmeldung: ohne E-Mail-Adresse kein Durchkommen, keine Kacheln, kein Hinweis', async () => {
    const { konten } = await aufbau('voll');
    assert.equal(await konten.anmeldeKonten(), null);
    const falsch = await konten.anmelden({ passwort: PW }, '10.0.0.9').catch((e: unknown) => e);
    assert.ok(falsch instanceof Fachfehler && falsch.status === 401);
    assert.equal(falsch.details, undefined);
    const r = await konten.anmelden({ email: 'haupt@example.org', passwort: PW }, '10.0.0.9');
    assert.ok('schluessel' in r && r.schluessel);
  });

  it('Kennworthinweis ändern: nur mit dem Passwort; ein neues Passwort, das im Hinweis steht, nimmt ihn weg', async () => {
    const { konten, ich } = await aufbau();
    await assert.rejects(konten.setzeKennworthinweis(ich, { hinweis: 'Garten', passwort: 'falsch-falsch-falsch' }), status(403));
    await assert.rejects(konten.setzeKennworthinweis(ich, { hinweis: `das ist ${PW}`, passwort: PW }), status(422));
    assert.deepEqual(await konten.setzeKennworthinweis(ich, { hinweis: 'Gartenzaun und Jahr', passwort: PW }), {
      hinweis: 'Gartenzaun und Jahr',
    });
    await konten.aenderePasswort(ich, { passwortAlt: PW, passwortNeu: 'gartenzaun und jahr' });
    assert.equal(await konten.kennworthinweis(ich.id), '', 'der Hinweis verriet das neue Passwort');
  });

  it('Verwaltungsmodus ohne erneute Anmeldung – bei der vollen Anmeldung bleibt sie', async () => {
    for (const art of ['passwort', 'voll'] as const) {
      const { konten } = await aufbau(art);
      const jetzt = { t: Date.now() };
      konten.uhr = () => jetzt.t;
      const r = await konten.anmelden(art === 'voll' ? { email: 'haupt@example.org', passwort: PW } : { passwort: PW }, '10.0.1.1');
      assert.ok('schluessel' in r && r.schluessel && r.benutzer);
      jetzt.t += 11 * 60 * MIN; // lange nach der Anmeldung, an einem neuen Tag zählt das nicht mehr als frisch
      const a = await konten.anmeldungZu(r.schluessel);
      assert.ok(a);
      a.sitzung.verwaltungBestaetigt = null;
      const versuch = konten.beginneVerwaltung(a.benutzer, r.schluessel, a.sitzung, {}, '10.0.1.1');
      if (art === 'passwort') assert.equal((await versuch).aktiv, true);
      else await assert.rejects(versuch, status(401));
    }
  });
});

describe('Passwort bewusst abschalten (#1964)', () => {
  it('bei genau einem Konto mit Warnung: danach Anmeldung ohne Passwort', async () => {
    const { konten, ich } = await aufbau();
    await assert.rejects(konten.passwortAbschalten(imModus(ich), {}), status(422), 'ohne bestätigte Warnung');
    const s = await konten.passwortAbschalten(imModus(ich), { verstanden: true });
    assert.equal(s.schutzart, 'ohne');
    const r = await konten.anmelden({}, '10.0.2.1');
    assert.ok('benutzer' in r && r.benutzer?.id === ich.id);
  });

  it('bei zwei Konten nicht möglich', async () => {
    const { konten, ich } = await aufbau();
    await zweitesKonto(konten, ich.id);
    await assert.rejects(konten.passwortAbschalten(imModus(ich), { verstanden: true }), status(409));
    assert.equal(await konten.schutzart(), 'passwort');
  });

  it('ein zweites Konto schaltet das Passwort wieder ein', async () => {
    const { konten, ich } = await aufbau();
    await konten.passwortAbschalten(imModus(ich), { verstanden: true });
    await konten.legeBenutzerAn({ name: 'Zweitkonto' }, ich.id);
    assert.equal(await konten.schutzart(), 'passwort');
    await assert.rejects(konten.anmelden({ konto: ich.id }, '10.0.2.2'), status(401));
    const r = await konten.anmelden({ konto: ich.id, passwort: PW }, '10.0.2.2');
    assert.ok('benutzer' in r && r.benutzer?.id === ich.id);
  });

  it('wieder einschalten – auf Wunsch mit neuem Passwort und Hinweis', async () => {
    const { konten, ich } = await aufbau();
    await konten.passwortAbschalten(imModus(ich), { verstanden: true });
    await assert.rejects(konten.passwortEinschalten(imModus(ich), { passwort: PW2, hinweis: PW2 }), status(422));
    const s = await konten.passwortEinschalten(imModus(ich), { passwort: PW2, hinweis: 'ein neuer Hinweis' });
    assert.equal(s.schutzart, 'passwort');
    assert.equal(s.hinweis, 'ein neuer Hinweis');
    await assert.rejects(konten.anmelden({ passwort: PW }, '10.0.2.3'), status(401));
    assert.ok('benutzer' in (await konten.anmelden({ passwort: PW2 }, '10.0.2.3')));
  });

  it('wer schon ein Passwort hat, kann es hier nicht ohne das bisherige ersetzen (#1995)', async () => {
    const { konten, ich } = await aufbau();
    await assert.rejects(konten.passwortEinschalten(imModus(ich), { passwort: PW2 }), status(409));
    await assert.rejects(konten.anmelden({ passwort: PW2 }, '10.0.2.4'), status(401));
    assert.ok('benutzer' in (await konten.anmelden({ passwort: PW }, '10.0.2.4')), 'das bisherige Passwort gilt weiter');
    // Ohne neues Passwort bleibt der Aufruf harmlos.
    assert.equal((await konten.passwortEinschalten(imModus(ich), {})).schutzart, 'passwort');
  });

  it('ein neues Passwort beim Einschalten beendet die anderen Sitzungen und meldet sich per Mail (#1995)', async () => {
    const mails: Array<{ an: string; betreff: string }> = [];
    const konten = new Konten(
      speicherKontoRepo(),
      { sende: async (an: string, betreff: string) => void mails.push({ an, betreff }) },
      'http://nas',
    );
    const { benutzer: ich } = await konten.einrichten({ email: 'haupt@example.org', name: 'Hauptkonto', passwort: PW });
    const hier = await konten.anmelden({ email: 'haupt@example.org', passwort: PW }, '10.0.2.5');
    await konten.anmelden({ email: 'haupt@example.org', passwort: PW }, '10.0.2.6');
    assert.ok('schluessel' in hier && hier.schluessel);
    const aktuelle = (await konten.anmeldungZu(hier.schluessel))!.sitzung.id;
    await konten.passwortAbschalten(imModus(ich), { verstanden: true });
    await konten.passwortEinschalten(imModus(ich), { passwort: PW2 }, aktuelle);
    const uebrig = await konten.sitzungenVon(ich.id);
    assert.deepEqual(
      uebrig.map((s) => s.id),
      [aktuelle],
      'nur die eigene Sitzung bleibt',
    );
    assert.equal(mails.length, 1);
    assert.equal(mails[0].an, 'haupt@example.org');
  });

  it('„E-Mail und Passwort“ nur, wenn jedes Konto eine E-Mail-Adresse hat', async () => {
    const { konten, ich } = await aufbau();
    await assert.rejects(konten.setzeSchutzart(imModus(ich), 'voll'), status(409));
    await konten.aendereEmail(ich, { email: 'haupt@example.org', passwort: PW });
    const neu = (await konten.benutzerMitId(ich.id))!;
    assert.equal((await konten.setzeSchutzart(imModus(neu), 'voll')).schutzart, 'voll');
    await assert.rejects(konten.setzeSchutzart(imModus(neu), 'ohne'), status(422));
  });
});

describe('Schutzart über HTTP (#1963)', () => {
  it('Status nennt Schutzart und Kacheln nur ohne Anmeldung; der Fehler trägt den Hinweis', async () => {
    const { Dienst } = await import('../src/dienst/dienst');
    const { speicherRepo } = await import('../src/repo/speicher');
    const { speicherDateien } = await import('../src/dateien/dateispeicher');
    const { speicherEinstellungen } = await import('../src/einstellungen/einstellungen');
    const { baueApp } = await import('../src/http/http');
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    d.verbindeKonten(konten.papierkorbHaken());
    await konten.einrichten({ name: 'Hauptkonto', passwort: PW, schutzart: 'passwort', hinweis: 'Gartenzaun' });
    const app = await baueApp(d, konten, {});
    try {
      const st = (await app.inject({ method: 'GET', url: '/api/konto/status', headers: { 'x-dms': '1' } })).json();
      assert.equal(st.schutzart, 'passwort');
      assert.equal(st.anmeldeKonten.length, 1);
      assert.equal(JSON.stringify(st).includes('Gartenzaun'), false, 'der Hinweis steht nie im Status');
      const falsch = await app.inject({
        method: 'POST',
        url: '/api/konto/anmelden',
        payload: { passwort: 'falsch-falsch-falsch' },
        headers: { 'x-dms': '1' },
      });
      assert.equal(falsch.statusCode, 401);
      assert.equal(falsch.json().details.hinweis, 'Gartenzaun');
      const r = await app.inject({ method: 'POST', url: '/api/konto/anmelden', payload: { passwort: PW }, headers: { 'x-dms': '1' } });
      assert.equal(r.statusCode, 200, r.body);
      const cookie = ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0].split(';')[0];
      const an = (await app.inject({ method: 'GET', url: '/api/konto/status', headers: { 'x-dms': '1', cookie } })).json();
      assert.equal(an.anmeldeKonten, null);
      assert.equal(an.verwaltungsmodus.frisch, true, 'kein erneutes Anmelden vor dem Verwaltungsmodus');
    } finally {
      await app.close();
    }
  });
});
