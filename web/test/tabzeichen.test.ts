/**
 * Neues im Tab (#922, Stufe 1): Zahl im Titel des Tabs aus „Zu erledigen“ und „Neue Post“ – nur Zahlen, keine Inhalte.
 * Stufe 2: Benachrichtigung des Browsers nur auf Wunsch je Gerät und nur bei steigender Zahl im Hintergrund.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const g = globalThis as Record<string, unknown>;
g.location = new URL('http://127.0.0.1/');
const leer = { getItem: () => null, setItem() {}, removeItem() {}, clear() {}, key: () => null, length: 0 };
g.localStorage = leer;
g.sessionStorage = leer;
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.window = globalThis;
g.document = {
  title: '',
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
};
const { tabNeuesAn, tabTitel, tabZahl, HINTERGRUND_MS, TAB_NEUES, sollMelden, browserMeldungAn, browserMeldungErlaubnis } =
  await import('../src/tabzeichen');

describe('Neues im Tab (#922)', () => {
  it('zählt Zu erledigen und Neue Post', () => {
    assert.equal(tabZahl({ eingang: 1, neuePost: 'np', sichten: { np: 2, andere: 7 } }), 3);
    assert.equal(tabZahl({ eingang: 0, neuePost: null, sichten: { np: 2 } }), 0, 'ohne Ansicht „Neue Post“ nur Zu erledigen');
    assert.equal(tabZahl({ eingang: 0, neuePost: 'np' }), 0);
  });

  it('Titel: Zahl davor, ohne Neues unverändert, ab 100 „99+“', () => {
    assert.equal(tabTitel('Ablago – Ablage', 3), '(3) Ablago – Ablage');
    assert.equal(tabTitel('Ablago – Ablage', 0), 'Ablago – Ablage');
    assert.equal(tabTitel('Ablago – Werkbank', 120), '(99+) Ablago – Werkbank');
  });

  it('abschaltbar je Konto (#1625): Vorgabe an, nur ausdrücklich false schaltet ab', () => {
    assert.equal(tabNeuesAn({}), true);
    assert.equal(tabNeuesAn({ [TAB_NEUES]: null }), true);
    assert.equal(tabNeuesAn({ [TAB_NEUES]: false }), false);
    assert.equal(TAB_NEUES, 'tab_neues');
  });

  it('im Hintergrund höchstens einmal je Minute', () => {
    assert.equal(HINTERGRUND_MS, 60_000);
  });

  it('Stufe 2: meldet nur, wenn die Zahl im Hintergrund steigt', () => {
    assert.equal(sollMelden(null, 3, false), false, 'erster Stand: keine Meldung');
    assert.equal(sollMelden(2, 3, false), true);
    assert.equal(sollMelden(2, 3, true), false, 'im sichtbaren Tab nicht');
    assert.equal(sollMelden(3, 3, false), false, 'gleich bleibt still');
    assert.equal(sollMelden(4, 2, false), false, 'weniger bleibt still');
  });

  it('Stufe 2: ohne Notification-Schnittstelle oder Erlaubnis aus', () => {
    assert.equal(browserMeldungErlaubnis(), 'fehlt');
    assert.equal(browserMeldungAn('u1'), false);
    g.Notification = { permission: 'denied' };
    assert.equal(browserMeldungAn('u1'), false);
    g.Notification = { permission: 'granted' };
    assert.equal(browserMeldungAn('u1'), false, 'erlaubt, aber auf diesem Gerät nicht eingeschaltet');
    g.localStorage = { ...leer, getItem: (k: string) => (k === 'dms:browser-meldung:u1' ? 'an' : null) };
    assert.equal(browserMeldungAn('u1'), true);
    assert.equal(browserMeldungAn('u2'), false, 'je Person');
    delete g.Notification;
    g.localStorage = leer;
  });
});
