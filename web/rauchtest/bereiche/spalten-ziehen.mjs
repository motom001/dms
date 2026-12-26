// Reihenfolge im Gesamtlauf (#1775): 410
/**
 * Rauchtests: Spaltenbreite an der ganzen Trennlinie ziehen (#1949). Nicht nur der kleine Griff, auch die Linie über
 * die volle Höhe ändert die Breite; die Breite wird je Person gemerkt, Doppelklick setzt zurück, der Griff ist mit der
 * Tastatur bedienbar (Pfeile, Umschalt+Pfeil, Pos1, Ende), ein kurzer Klick auf die Linie klappt nichts ein. In der
 * Werkbank gleich; am Handy weder Griff noch Linie.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/spalten-ziehen.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, LENA, rauchtest, verwalten } from '../hilfen.mjs';

/** Griffe und Trennlinien kommen aus @basis-app/ui; die Linie steht direkt vor ihrem Griff. */
const GRIFF = { links: '.ba-grip--left', rechts: '.ba-grip--right' };
const LINIE = { links: '.ba-divider:has(+ .ba-grip--left)', rechts: '.ba-divider:has(+ .ba-grip--right)' };

/** Breite einer Spalte der Dreiteilung (gerundet). */
const breite = (s, wahl) => s.locator(wahl).evaluate((e) => Math.round(e.getBoundingClientRect().width));

/** Die Linie weit unterhalb des Griffs fassen und um `dx` ziehen. */
async function linieZiehen(s, seite, dx) {
  const b = await s.locator(LINIE[seite]).boundingBox();
  assert.ok(b && b.height > 300, `Linie ${seite} reicht über die Höhe (${b?.height} px)`);
  const x = b.x + 3,
    y = b.y + b.height - 60;
  await s.mouse.move(x, y);
  await s.mouse.down();
  await s.mouse.move(x + dx / 2, y, { steps: 4 });
  await s.mouse.move(x + dx, y, { steps: 4 });
  await s.mouse.up();
}

rauchtest('Ablage: Spaltenbreite an der ganzen Trennlinie ziehen, gemerkt, per Tastatur (#1949)', { als: LENA }, async (s) => {
  await s.setViewportSize({ width: 1366, height: 800 });
  await s.goto(BASIS + '/ablage/start');
  await s.locator(GRIFF.links).waitFor();
  // Frisch: Standardbreiten (gemerkte Breiten aus anderen Tests weg).
  await s.locator(LINIE.links).dblclick({ position: { x: 3, y: 500 } });
  const vorher = await breite(s, '.spalte.sichten');

  await linieZiehen(s, 'links', 80);
  const nachher = await breite(s, '.spalte.sichten');
  assert.ok(Math.abs(nachher - (vorher + 80)) <= 2, `Ansichten nach dem Ziehen 80 px breiter (${vorher} → ${nachher})`);
  assert.equal(await s.locator('.ba-tab--left').count(), 0, 'Ziehen an der Linie klappt nichts ein');

  // Ein kurzer Klick auf die Linie klappt nichts ein (das tut nur der Griff).
  await s.locator(LINIE.links).click({ position: { x: 3, y: 500 } });
  assert.equal(await s.locator('.ba-tab--left').count(), 0, 'Klick auf die Linie klappt nicht ein');

  // Gemerkt je Person: nach dem Neuladen gleich breit.
  await s.reload();
  await s.locator(GRIFF.links).waitFor();
  assert.equal(await breite(s, '.spalte.sichten'), nachher, 'Breite nach dem Neuladen gemerkt');

  // Tastatur am Griff: Pfeil 20 px, Umschalt+Pfeil 80 px, Ende = größte, Pos1 = Standard.
  const griff = s.locator(GRIFF.links);
  assert.equal(await griff.getAttribute('role'), 'separator');
  assert.equal(await griff.getAttribute('aria-valuemin'), '140');
  assert.equal(await griff.getAttribute('aria-valuemax'), '420');
  await griff.focus();
  await s.keyboard.press('ArrowLeft');
  assert.equal(Number(await griff.getAttribute('aria-valuenow')), nachher - 20, 'Pfeil links: 20 px schmaler');
  await s.keyboard.press('Shift+ArrowLeft');
  assert.equal(Number(await griff.getAttribute('aria-valuenow')), nachher - 100, 'Umschalt+Pfeil: 80 px schmaler');
  await s.keyboard.press('End');
  assert.equal(await griff.getAttribute('aria-valuenow'), '420', 'Ende: größte Breite');
  await s.keyboard.press('Home');
  assert.equal(Number(await griff.getAttribute('aria-valuenow')), vorher, 'Pos1: Standardbreite');

  // Doppelklick auf die Linie setzt zurück.
  await linieZiehen(s, 'links', -40);
  assert.equal(await breite(s, '.spalte.sichten'), vorher - 40);
  await s.locator(LINIE.links).dblclick({ position: { x: 3, y: 500 } });
  assert.equal(await breite(s, '.spalte.sichten'), vorher, 'Doppelklick auf die Linie: Standardbreite');

  // Am Handy weder Griff noch Linie.
  await s.setViewportSize({ width: 390, height: 800 });
  await s.waitForFunction(() => !document.querySelector('.ba-grip'));
  assert.equal(await s.locator('.ba-divider').count(), 0, 'Am Handy keine Trennlinie zum Ziehen');
});

/**
 * Was liegt auf halber Höhe des Griffs an der Trennlinie? Links davon (Bildlaufleiste, bis 20 px) darf nichts vom Griff
 * sein, rechts davon muss er zu fassen sein, und er bleibt im freien Rand der rechten Spalte (16 px).
 */
async function griffNebenLeiste(s, seite, spalte) {
  await s.locator(GRIFF[seite]).waitFor();
  const lage = await s.evaluate(
    ([wahl, spalte]) => {
      const griff = document.querySelector(wahl);
      const g = griff.getBoundingClientRect();
      const kante = document.querySelector(spalte).getBoundingClientRect().right;
      const y = g.top + g.height / 2;
      const trifft = (x) => !!document.elementFromPoint(x, y)?.closest('.ba-grip, .ba-divider');
      return {
        links: g.left - kante,
        breit: g.width,
        leiste: [2, 6, 11, 16, 20].filter((d) => trifft(kante - d)),
        griff: trifft(kante + 8),
      };
    },
    [GRIFF[seite], spalte],
  );
  assert.ok(lage.links >= -0.5, `Griff ${seite} beginnt an der Trennlinie (${lage.links} px)`);
  assert.ok(lage.links + lage.breit <= 16.5, `Griff ${seite} bleibt im Rand der rechten Spalte (${lage.breit} px breit)`);
  assert.deepEqual(lage.leiste, [], `Griff ${seite}: die Bildlaufleiste links davon ist frei`);
  assert.ok(lage.griff, `Griff ${seite} ist rechts der Linie zu fassen`);
}

rauchtest('Früher gemerkte Breiten gelten weiter (#2542)', { als: LENA }, async (s) => {
  await s.setViewportSize({ width: 1366, height: 800 });
  await s.goto(BASIS + '/ablage/start');
  await s.locator(GRIFF.links).waitFor();
  // Bis 0.356 stand der Stand unter eigenem Namen; der neue Schlüssel nennt die Person genauso.
  await s.locator(LINIE.links).dblclick({ position: { x: 3, y: 500 } });
  await s.evaluate(() => {
    const neu = Object.keys(localStorage).find((k) => k.startsWith('ablago:columns:ablage:'));
    localStorage.removeItem(neu);
    localStorage.setItem(
      neu.replace('ablago:columns:', 'dms:bereiche:'),
      JSON.stringify({ l: 301, m: 340, linksZu: false, rechtsZu: false }),
    );
  });
  await s.reload();
  await s.locator(GRIFF.links).waitFor();
  assert.equal(await breite(s, '.spalte.sichten'), 301, 'Breite von vor dem Umzug');
  assert.deepEqual(await s.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('dms:bereiche:ablage'))), []);
  await s.locator(LINIE.links).dblclick({ position: { x: 3, y: 500 } });
});

rauchtest('Griffe lassen die Bildlaufleiste links davon frei (#2393)', { als: LENA }, async (s) => {
  await s.setViewportSize({ width: 1366, height: 800 });
  await s.goto(BASIS + '/werkbank/pakete');
  await verwalten(s);
  await griffNebenLeiste(s, 'links', '.spalte.sichten');
  await griffNebenLeiste(s, 'rechts', '.spalte.liste');
  await s.goto(BASIS + '/ablage/start');
  await griffNebenLeiste(s, 'links', '.spalte.sichten');
});

rauchtest('Werkbank: Trennlinie zieht die Leiste genauso (#1949)', { als: LENA }, async (s) => {
  await s.setViewportSize({ width: 1366, height: 800 });
  await s.goto(BASIS + '/werkbank');
  await verwalten(s);
  await s.locator(LINIE.links).waitFor();
  await s.locator(LINIE.links).dblclick({ position: { x: 3, y: 500 } });
  const vorher = await breite(s, '.spalte.sichten');
  await linieZiehen(s, 'links', 60);
  assert.ok(Math.abs((await breite(s, '.spalte.sichten')) - (vorher + 60)) <= 2, 'Werkbank: Leiste 60 px breiter');
  await s.locator(LINIE.links).dblclick({ position: { x: 3, y: 500 } });
  assert.equal(await breite(s, '.spalte.sichten'), vorher, 'Werkbank: Doppelklick setzt zurück');
});
