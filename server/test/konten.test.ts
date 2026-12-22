import assert from 'node:assert/strict';
import { imModus } from './hilfen';
import { describe, it } from 'node:test';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import type { Mailer } from '../src/mail/mail';

const wirft = (p: Promise<unknown>, status: number) => assert.rejects(p, (e: unknown) => e instanceof Fachfehler && e.status === status);
const linkSchluessel = (link: string) => link.split('/passwort/')[1];

function postfach() {
  const mails: Array<{ an: string; betreff: string; text: string }> = [];
  const mailer: Mailer = {
    async sende(an, betreff, text) {
      mails.push({ an, betreff, text });
    },
  };
  return { mails, mailer };
}

describe('Konten', () => {
  it('erlaubt die Einrichtung genau einmal', async () => {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    assert.equal(await k.einrichtungNoetig(), true);
    await wirft(k.einrichten({ email: 'admin@example.org', passwort: 'kurz' }), 422);
    const { benutzer, schluessel } = await k.einrichten({ email: 'admin@example.org', name: 'Thomas', passwort: 'ein-langes-passwort' });
    assert.deepEqual(
      [benutzer.rolle, benutzer.verwaltung],
      ['mitglied', ['*']],
      'kein Konto „Administrator“: eine Person mit „Gesamte Verwaltung“ (#818)',
    );
    assert.ok((await k.anmeldungZu(schluessel))?.sitzung.verwaltungSeit, 'gleich im Verwaltungsmodus für den Einrichtungsassistenten');
    assert.equal((await k.benutzerZu(schluessel))?.id, benutzer.id);
    await wirft(k.einrichten({ email: 'zweiter@example.org', passwort: 'ein-langes-passwort' }), 409);
  });

  it('meldet an, bremst Fehlversuche und meldet ab', async () => {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    await wirft(k.anmelden({ email: 'admin@example.org', passwort: 'falsch-falsch' }, '1.2.3.4'), 401);
    const { schluessel } = await k.anmelden({ email: 'ADMIN@example.org', passwort: 'ein-langes-passwort' }, '1.2.3.4');
    assert.ok(await k.benutzerZu(schluessel));
    await k.abmelden(schluessel);
    assert.equal(await k.benutzerZu(schluessel), undefined);
    for (let i = 0; i < 5; i++) await wirft(k.anmelden({ email: 'admin@example.org', passwort: 'falsch-falsch' }, '9.9.9.9'), 401);
    await wirft(k.anmelden({ email: 'admin@example.org', passwort: 'ein-langes-passwort' }, '9.9.9.9'), 429);
  });

  it('gleichzeitige Fehlversuche kommen nicht an der Grenze vorbei (#956)', async () => {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    const r = await Promise.allSettled(
      Array.from({ length: 20 }, () => k.anmelden({ email: 'admin@example.org', passwort: 'falsch-falsch' }, '7.7.7.7')),
    );
    const status = r.map((x) => (x.status === 'rejected' ? (x.reason as Fachfehler).status : 200));
    assert.equal(status.filter((s) => s === 401).length, 5, 'nur so viele Passwörter geprüft, wie die Grenze erlaubt');
    assert.equal(status.filter((s) => s === 429).length, 15);
    await wirft(k.anmelden({ email: 'admin@example.org', passwort: 'ein-langes-passwort' }, '7.7.7.7'), 429);
    // Eine andere Adresse ist nicht betroffen, und eine richtige Anmeldung setzt den Zähler zurück.
    assert.ok(await k.anmelden({ email: 'admin@example.org', passwort: 'ein-langes-passwort' }, '8.8.8.8'));
    await wirft(k.anmelden({ email: 'admin@example.org', passwort: 'falsch-falsch' }, '8.8.8.8'), 401);
  });

  it('lädt ohne Mailserver per Link ein, der genau einmal funktioniert', async () => {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000/');
    await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    const r = await k.legeBenutzerAn({ email: 'sabine@example.org', name: 'Sabine' });
    assert.equal(r.mailVerschickt, false);
    assert.match(r.link!, /^http:\/\/nas:3000\/passwort\/[\w-]{40,}$/);
    await wirft(k.legeBenutzerAn({ email: 'SABINE@example.org' }), 409);
    await wirft(k.anmelden({ email: 'sabine@example.org', passwort: 'irgendwas-langes' }, 'x'), 401);
    const s = linkSchluessel(r.link!);
    assert.equal((await k.linkPruefen(s)).zweck, 'einladung');
    const gesetzt = await k.passwortSetzen({ schluessel: s, passwort: 'sabines-passwort' });
    assert.equal(gesetzt.benutzer.hatPasswort, true);
    await wirft(k.passwortSetzen({ schluessel: s, passwort: 'noch-ein-passwort' }), 410);
    assert.ok(await k.anmelden({ email: 'sabine@example.org', passwort: 'sabines-passwort' }, 'x'));
  });

  it('verschickt Einladung und Passwort-vergessen per Mail', async () => {
    const { mails, mailer } = postfach();
    const k = new Konten(speicherKontoRepo(), mailer, 'http://nas:3000');
    await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    const r = await k.legeBenutzerAn({ email: 'sabine@example.org', name: 'Sabine' });
    assert.equal(r.mailVerschickt, true);
    assert.equal(r.link, undefined);
    assert.equal(mails[0].an, 'sabine@example.org');
    assert.match(mails[0].text, /Anmeldung mit: sabine@example.org/);

    await k.passwortVergessen({ email: 'gibt-es-nicht@example.org' });
    assert.equal(mails.length, 1);
    await k.passwortVergessen({ email: 'admin@example.org' });
    assert.equal(mails.length, 2);
    assert.match(mails[1].betreff, /zurücksetzen/);
    const s = mails[1].text.match(/passwort\/([\w-]+)/)![1];
    await k.passwortSetzen({ schluessel: s, passwort: 'ganz-neues-passwort' });
    await wirft(k.anmelden({ email: 'admin@example.org', passwort: 'ein-langes-passwort' }, 'y'), 401);
  });

  it('Links in Mails nur mit gepflegter Adresse, nie aus dem Host-Kopf der Anfrage', async () => {
    const { mails, mailer } = postfach();
    // Die Adresse der Anfrage bestimmt der Absender (Host-Kopf): hier die eines Angreifers.
    let gepflegt = '';
    const k = new Konten(speicherKontoRepo(), mailer, () => 'https://boese.example');
    k.verbindeMailAdresse(() => gepflegt);
    const admin = imModus((await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' })).benutzer);
    const protokolliert: string[] = [];
    // Ohne gepflegte Adresse: „Passwort vergessen“ verschickt nichts, antwortet aber gleich.
    await k.passwortVergessen({ email: 'admin@example.org' }, (m) => protokolliert.push(m));
    assert.equal(mails.length, 0);
    assert.match(protokolliert.join('\n'), /nicht gepflegt/);
    // Neue Person: keine Mail, die Verwaltung bekommt den Link angezeigt (aus ihrer eigenen Anfrage) und einen Hinweis.
    const r = await k.legeBenutzerAn({ email: 'sabine@example.org', name: 'Sabine' }, admin.id);
    assert.equal(r.mailVerschickt, false);
    assert.ok(r.link && r.mailFehler);
    assert.equal(mails.length, 0);
    // Mit gepflegter Adresse: der Link in der Mail zeigt dorthin, egal welcher Host-Kopf kam.
    gepflegt = 'https://ablage.example.org/';
    await k.passwortVergessen({ email: 'admin@example.org' });
    assert.equal(mails.length, 1);
    assert.match(mails[0].text, /https:\/\/ablage\.example\.org\/passwort\/[\w-]+/);
    assert.ok(!mails[0].text.includes('boese.example'));
  });

  it('schützt die letzte Person mit „Gesamte Verwaltung“ und deaktiviert Sitzungen (#818)', async () => {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const admin = imModus((await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' })).benutzer);
    await wirft(k.setzeVerwaltung(admin, admin.id, []), 409);
    await wirft(k.setzeVerwaltung(admin, admin.id, ['benutzer']), 409);
    await wirft(k.loescheBenutzer(admin, admin.id), 409);
    const r = await k.legeBenutzerAn({ email: 'b@example.org' });
    const { schluessel } = await k.passwortSetzen({ schluessel: linkSchluessel(r.link!), passwort: 'passwort-von-b' });
    assert.ok(await k.benutzerZu(schluessel));
    await wirft(k.aendereBenutzer(admin, r.benutzer.id, { aktiv: false }), 409);
    await k.setzeAbwesenheit(admin, r.benutzer.id, { vertreterId: admin.id });
    await k.aendereBenutzer(admin, r.benutzer.id, { aktiv: false });
    assert.equal(await k.benutzerZu(schluessel), undefined);
    await k.aendereBenutzer(admin, r.benutzer.id, { aktiv: true });
    await k.setzeVerwaltung(admin, r.benutzer.id, ['*']);
    await k.setzeVerwaltung(admin, admin.id, []); // jetzt hat eine andere Person „Gesamte Verwaltung“
  });
});

describe('Profil', () => {
  it('ändert Name, E-Mail und Passwort nur mit dem aktuellen Passwort', async () => {
    const { mails, mailer } = postfach();
    const k = new Konten(speicherKontoRepo(), mailer, 'http://nas:3000');
    const { benutzer: ich, schluessel: alteSitzung } = await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    assert.equal((await k.aendereProfil(ich, { name: 'Thomas' })).name, 'Thomas');
    await wirft(k.aendereEmail(ich, { email: 'neu@example.org', passwort: 'falsch-falsch' }), 403);
    const r = await k.legeBenutzerAn({ email: 'belegt@example.org' });
    assert.ok(r);
    await wirft(k.aendereEmail(ich, { email: 'BELEGT@example.org', passwort: 'ein-langes-passwort' }), 409);
    const neu = await k.aendereEmail(ich, { email: 'neu@example.org', passwort: 'ein-langes-passwort' });
    assert.equal(neu.email, 'neu@example.org');
    assert.equal(mails.at(-1)!.an, 'admin@example.org'); // Hinweis an die alte Adresse

    await wirft(k.aenderePasswort(neu, { passwortAlt: 'falsch-falsch', passwortNeu: 'noch-ein-passwort' }), 403);
    await wirft(k.aenderePasswort(neu, { passwortAlt: 'ein-langes-passwort', passwortNeu: 'kurz' }), 422);
    const p = await k.aenderePasswort(neu, { passwortAlt: 'ein-langes-passwort', passwortNeu: 'noch-ein-passwort' });
    assert.equal(await k.benutzerZu(alteSitzung), undefined); // andere Sitzungen beendet
    assert.ok(await k.benutzerZu(p.schluessel));
    assert.ok(await k.anmelden({ email: 'neu@example.org', passwort: 'noch-ein-passwort' }, 'x'));
    assert.match(mails.at(-1)!.betreff, /Passwort/);
  });
});

describe('Sitzungen und Vertretung', () => {
  async function zwei() {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const admin = await k.einrichten(
      { email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' },
      { ip: '10.0.0.1', geraet: 'Mozilla/5.0 (Windows NT 10.0) Firefox/130.0' },
    );
    const neu = await k.legeBenutzerAn({ email: 'sabine@example.org', name: 'Sabine' });
    const s = await k.passwortSetzen(
      { schluessel: linkSchluessel(neu.link!), passwort: 'sabines-passwort' },
      { ip: '10.0.0.2', geraet: 'Mozilla/5.0 (iPhone) Safari/604.1' },
    );
    return { k, admin, sabine: s };
  }

  it('zeigt Sitzungen mit Gerät und letzter Aktivität und beendet sie gezielt', async () => {
    const { k, sabine } = await zwei();
    const zweite = await k.anmelden(
      { email: 'sabine@example.org', passwort: 'sabines-passwort' },
      '10.0.0.3',
      'Mozilla/5.0 (Macintosh; Mac OS X) Chrome/129.0',
    );
    const liste = await k.sitzungenVon(sabine.benutzer.id);
    assert.equal(liste.length, 2);
    assert.ok(liste.every((s) => s.zuletztAktiv && s.geraet && s.ip));
    const benutzer = (await k.listeBenutzer()).find((b) => b.id === sabine.benutzer.id)!;
    assert.ok(benutzer.zuletztAktiv, 'zuletzt aktiv');
    assert.ok(benutzer.letzteAnmeldung, 'letzte Anmeldung');
    const iphone = liste.find((s) => s.geraet.includes('iPhone'))!;
    await k.beendeSitzung(sabine.benutzer.id, iphone.id);
    assert.equal(await k.benutzerZu(sabine.schluessel), undefined, 'iPhone abgemeldet');
    assert.ok(await k.benutzerZu(zweite.schluessel), 'Mac bleibt angemeldet');
    assert.deepEqual(await k.beendeAlleSitzungen(sabine.benutzer.id), { beendet: 1 });
    assert.equal(await k.benutzerZu(zweite.schluessel), undefined);
  });

  it('lässt den Admin als Benutzer agieren und zurückkehren; der Benutzer erfährt davon', async () => {
    const { k, admin, sabine } = await zwei();
    await wirft(k.vertrete(sabine.benutzer, sabine.schluessel, admin.benutzer.id, { ip: '', geraet: '' }), 403);
    const v = await k.vertrete(imModus(admin.benutzer), admin.schluessel, sabine.benutzer.id, { ip: '10.0.0.1', geraet: 'Firefox' });
    assert.equal(await k.benutzerZu(admin.schluessel), undefined, 'Admin-Sitzung beendet');
    const a = (await k.anmeldungZu(v.schluessel))!;
    assert.equal(a.benutzer.id, sabine.benutzer.id);
    assert.deepEqual((await k.vertretungZu(a.sitzung))?.adminName, 'Admin');
    assert.equal((await k.hinweise(sabine.benutzer.id)).length, 1);
    const zurueck = await k.vertretungBeenden(v.schluessel, { ip: '10.0.0.1', geraet: 'Firefox' });
    assert.equal(zurueck.benutzer?.id, admin.benutzer.id);
    assert.equal(await k.benutzerZu(v.schluessel), undefined);
    assert.equal((await k.benutzerZu(zurueck.schluessel!))?.id, admin.benutzer.id);
    await wirft(k.vertretungBeenden(zurueck.schluessel!, { ip: '', geraet: '' }), 409);
    const h = await k.hinweise(sabine.benutzer.id);
    assert.equal(h.length, 1);
    assert.ok(h[0].ende, 'Ende vermerkt');
    await k.hinweiseGesehen(sabine.benutzer.id);
    assert.equal((await k.hinweise(sabine.benutzer.id)).length, 0);
  });
});

describe('Persönliche Einstellungen', () => {
  it('speichert, liest und löscht Einstellungen je Benutzer', async () => {
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const { benutzer } = await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    await k.setzeEinstellung(benutzer, 'sortierung:eingang', { spalte: '_erstellt', absteigend: true });
    assert.deepEqual(await k.einstellungen(benutzer), { 'sortierung:eingang': { spalte: '_erstellt', absteigend: true } });
    await wirft(k.setzeEinstellung(benutzer, '../böse', 1), 422);
    await wirft(k.setzeEinstellung(benutzer, 'gross', 'x'.repeat(5000)), 422);
    await k.setzeEinstellung(benutzer, 'sortierung:eingang', null);
    assert.deepEqual(await k.einstellungen(benutzer), {});
  });
});

describe('Designs', () => {
  it('legt an, prüft Farben und schützt das Standard-Design', async () => {
    const { Designs, speicherDesignRepo } = await import('../src/oberflaeche/designs');
    const d = new Designs(speicherDesignRepo());
    const { designs, standard } = await d.liste();
    assert.equal(designs.length, 4);
    await wirft(d.lege({ name: 'kontrast', grundlage: 'hell', primaer: '#000000', sekundaer: '#FFFFFF' }), 409);
    await wirft(d.lege({ name: 'Neu', grundlage: 'hell', primaer: '#12345', sekundaer: '#FFFFFF' }), 422);
    const neu = await d.lege({ name: 'Neu', grundlage: 'hell', primaer: '#aa0000', sekundaer: '#00aa00' });
    await wirft(d.loesche(standard!), 409);
    await d.setzeStandard(neu.id);
    await d.loesche(standard!);
    assert.equal((await d.liste()).standard, neu.id);
  });
});

describe('API-Schlüssel und OpenAPI', () => {
  it('erzeugt Schlüssel, zeigt danach nur den Anfang und prüft Ablauf', async () => {
    const { ApiSchluesselDienst, speicherApiSchluesselRepo } = await import('../src/anmeldung/apischluessel');
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const { benutzer: admin } = await k.einrichten({ email: 'admin@example.org', passwort: 'ein-langes-passwort' });
    const { benutzer } = await k.legeBenutzerAn({ email: 'scanner@example.org', name: 'Scanner' });
    const d = new ApiSchluesselDienst(speicherApiSchluesselRepo());
    // #818: Auch Personen mit Verwaltungsrecht haben Schlüssel – sie bekommen nie Verwaltungsrechte (pruefeZugang).
    assert.ok((await d.lege(imModus(admin), { name: 'Eigener Scanner' })).schluessel);
    await wirft(d.lege(benutzer, { name: '' }), 422);
    await wirft(d.lege(benutzer, { name: 'Alt', ablauf: '2000-01-01' }), 422);
    const s = await d.lege(benutzer, { name: 'Scanner Büro', recht: 'schreiben' });
    assert.match(s.schluessel, /^dms_[\w-]{40}$/);
    assert.equal(s.praefix, `${s.schluessel.slice(0, 10)}…`);
    const liste = await d.liste(benutzer);
    assert.ok(!JSON.stringify(liste).includes(s.schluessel), 'Schlüssel nicht mehr lesbar');
    assert.equal((await d.pruefe(`Bearer ${s.schluessel}`))?.id, s.id);
    assert.ok(liste[0].zuletztBenutzt === null);
    assert.equal(await d.pruefe(undefined), undefined);
    await wirft(d.pruefe('Bearer dms_falsch'), 401);
    await wirft(d.pruefe('Bearer abc'), 401);
    const geaendert = await d.aendere(benutzer, s.id, { name: 'Scanner', recht: 'lesen' });
    assert.equal(geaendert.recht, 'lesen');
    await d.loesche(benutzer, s.id);
    await wirft(d.pruefe(`Bearer ${s.schluessel}`), 401);
  });

  it('„zuletzt benutzt“ höchstens einmal je Minute und Schlüssel – auch über mehrere Prozesse (#2316)', async () => {
    const { ApiSchluesselDienst, speicherApiSchluesselRepo } = await import('../src/anmeldung/apischluessel');
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const { benutzer } = await k.einrichten({ email: 'lena@example.org', passwort: 'ein-langes-passwort' });
    const repo = speicherApiSchluesselRepo();
    let geschrieben = 0;
    const gezaehlt = {
      ...repo,
      benutzt: async (...a: Parameters<typeof repo.benutzt>) => {
        geschrieben++;
        await repo.benutzt(...a);
      },
    };
    // Zwei Dienste auf derselben Ablage: wie zwei Prozesse.
    const [eins, zwei] = [new ApiSchluesselDienst(gezaehlt), new ApiSchluesselDienst(gezaehlt)];
    const s = await eins.lege(benutzer, { name: 'Anzeige im Flur' });
    for (let i = 0; i < 20; i++) await eins.pruefe(`Bearer ${s.schluessel}`);
    for (let i = 0; i < 20; i++) await zwei.pruefe(`Bearer ${s.schluessel}`);
    assert.equal(geschrieben, 1);
    assert.ok((await eins.liste(benutzer))[0].zuletztBenutzt);
  });

  it('beschreibt jede Route von /api/v1 in OpenAPI', async () => {
    const { openapi, V1_TABELLE, v1Routen } = await import('../src/http/api-v1');
    const { routen } = await import('../src/http/routen');
    const { Dienst } = await import('../src/dienst/dienst');
    const { speicherRepo } = await import('../src/repo/speicher');
    const { speicherDateien } = await import('../src/dateien/dateispeicher');
    const alle = routen(new Dienst(speicherRepo(), speicherDateien()), new Konten(speicherKontoRepo(), null, 'x'));
    // Die Beschreibung selbst (openapi.json) nimmt API-Schlüssel an (#1067), steht aber nicht in der Tabelle.
    const v1 = alle.filter((r) => r.pfad.startsWith('/api/v1/') && r.api && r.pfad !== '/api/v1/openapi.json');
    assert.equal(v1.length, V1_TABELLE.length);
    assert.ok(v1Routen(alle.filter((r) => !r.api)).length > 0);
    const doc = openapi('0.0.0') as { paths: Record<string, Record<string, unknown>>; components: { schemas: Record<string, unknown> } };
    const anzahl = Object.values(doc.paths).reduce((n, p) => n + Object.keys(p).length, 0);
    assert.equal(anzahl, V1_TABELLE.length);
    // Jede Referenz zeigt auf ein vorhandenes Schema.
    for (const m of JSON.stringify(doc).matchAll(/"#\/components\/schemas\/(\w+)"/g)) assert.ok(doc.components.schemas[m[1]], m[1]);
  });
});
