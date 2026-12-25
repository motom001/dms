/**
 * Startseite am PC (#2484): Der Starter zeigt im Browser, was beim Start passiert, und gibt am Ende den Einmal-Link her –
 * nur an das Fenster, das er selbst geöffnet hat.
 */
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, describe, it } from 'node:test';
import { PcStartseite, START_KOPF } from '../src/pc';

const offen: PcStartseite[] = [];
after(() => offen.forEach((s) => s.schliesse()));

async function neu(browserMs = 200) {
  let links = 0;
  const s = await new PcStartseite(async () => `http://127.0.0.1:41230/pc/anmelden#link-${++links}`, browserMs).starte();
  offen.push(s);
  const [url, wert] = s.neueAdresse().split('/#');
  return { s, url, wert, kopf: { [START_KOPF]: wert } };
}

/** Der Browser liest den Stand Zeile für Zeile. */
async function verfolge(url: string, headers: Record<string, string>) {
  const leser = (await fetch(`${url}/stand`, { headers })).body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  return {
    async naechster(): Promise<{ zustand: string; phase: number; text: string; anteil: number | null }> {
      while (!rest.includes('\n')) rest += (await leser.read()).value ?? '';
      const i = rest.indexOf('\n');
      const zeile = rest.slice(0, i);
      rest = rest.slice(i + 1);
      return JSON.parse(zeile);
    },
    zu: () => leser.cancel(),
  };
}

describe('Startseite des Starters (#2484)', () => {
  it('zeigt den Fortschritt und gibt genau einmal den Einmal-Link', async () => {
    const { s, url, kopf } = await neu();
    s.setze({ schritt: 'pg-anlegen' });
    const v = await verfolge(url, { ...kopf, 'accept-language': 'de' });
    const erster = await v.naechster();
    assert.deepEqual([erster.zustand, erster.phase, erster.anteil], ['startet', 0, null]);
    assert.match(erster.text, /Datenbank wird angelegt/);
    s.setze({ schritt: 'migration', nr: 51, von: 200 });
    const zweiter = await v.naechster();
    assert.deepEqual([zweiter.phase, zweiter.anteil], [1, 25]);
    assert.match(zweiter.text, /Schritt 51 von 200/);
    const weiter = () => fetch(`${url}/weiter`, { method: 'POST', headers: kopf });
    assert.equal((await weiter()).status, 409, 'noch nicht bereit');
    s.setze({ zustand: 'bereit' });
    assert.equal((await v.naechster()).phase, 2);
    const antworten = await Promise.all([weiter(), weiter()]);
    assert.deepEqual(antworten.map((a) => a.status).sort(), [200, 403], 'nur eines von zwei gleichzeitigen');
    const gut = antworten.find((a) => a.status === 200)!;
    assert.match(((await gut.json()) as { adresse: string }).adresse, /#link-1$/);
    await v.zu();
    // Das Fenster ist schon bei Ablago: Der Starter öffnet kein zweites.
    assert.equal(await s.wirdAngesehen(), true);
  });

  it('ohne den Wert weder Stand noch Einmal-Link; fremder Host abgewiesen (DNS-Rebinding)', async () => {
    const { s, url, wert } = await neu();
    s.setze({ zustand: 'bereit' });
    const status = async (pfad: string, method: string, headers: Record<string, string>) =>
      (await fetch(`${url}${pfad}`, { method, headers })).status;
    for (const h of [{}, { [START_KOPF]: '' }, { [START_KOPF]: `${wert}x` }] as Array<Record<string, string>>) {
      assert.equal(await status('/stand', 'GET', h), 403);
      assert.equal(await status('/weiter', 'POST', h), 403);
    }
    assert.equal(await status('/anderes', 'GET', {}), 404);
    // Der Wert steht nie in der Seite.
    const seite = await fetch(`${url}/`);
    assert.equal(seite.status, 200);
    assert.ok(!(await seite.text()).includes(wert));
    assert.match(seite.headers.get('content-security-policy') ?? '', /default-src 'none'/);
    const fremd = await new Promise<number>((ok, nein) => {
      const r = request(`${url}/`, { headers: { host: 'boese.example' } }, (a) => (a.resume(), ok(a.statusCode ?? 0)));
      r.on('error', nein);
      r.end();
    });
    assert.equal(fremd, 421);
  });

  it('merkt, ob jemand zusieht: Fenster offen, noch im Öffnen oder zu', async () => {
    const { s, url, kopf } = await neu(150);
    const spaet = s.wirdAngesehen();
    const v = await verfolge(url, kopf);
    await v.naechster();
    assert.equal(await spaet, true, 'der Browser kommt gleich');
    await v.zu();
    await new Promise((ok) => setTimeout(ok, 200));
    assert.equal(await s.wirdAngesehen(), false, 'Fenster zu');
  });

  it('Seite in der Sprache des Browsers; Fehler und Ende kommen an', async () => {
    const { s, url, kopf } = await neu();
    const en = { 'accept-language': 'en' };
    assert.match(await (await fetch(`${url}/`, { headers: en })).text(), /<html lang="en">[\s\S]*Prepare the database/);
    const v = await verfolge(url, { ...kopf, ...en });
    await v.naechster();
    s.setze({ zustand: 'fehler', fehler: 'Port belegt' });
    assert.deepEqual([(await v.naechster()).text], ['Port belegt']);
    s.setze({ zustand: 'ende' });
    assert.equal((await v.naechster()).zustand, 'ende');
    await v.zu();
  });
});
