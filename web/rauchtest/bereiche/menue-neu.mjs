// Reihenfolge im Gesamtlauf (#1775): 375 · Gruppe handy
/**
 * Rauchtests: Das Menü „+ Neu“ lässt sich bis zum letzten Mappentyp rollen – mit Rad, Finger, Pfeiltasten, Ende und
 * Buchstaben – und liegt über der Speicherleiste einer offenen Mappe (#2638).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/menue-neu.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, LENA, rauchtest, sitzung } from '../hilfen.mjs';
import { seiteRuhig } from '../muster.mjs';
import { rechnungAnlegen } from './spalten-und-leisten.mjs';

/** Eine Mappe mit Speicherleiste öffnen und darüber das Menü „+ Neu“. */
async function menueUeberMappe(s, nummer) {
  const { typ, mappe } = await rechnungAnlegen(await sitzung(LENA), nummer);
  await s.goto(`${BASIS}/ablage/${typ.id}/${mappe.id}`);
  await s.locator('.spalte.mappe .speicherleiste').waitFor();
  await seiteRuhig(s);
  await s.getByRole('button', { name: '+ Neu', exact: true }).first().click();
  const menue = s.getByRole('menu', { name: '+ Neu' });
  await menue.waitFor();
  return menue;
}

const lage = (menue) => menue.evaluate((m) => ({ oben: m.scrollTop, ende: m.scrollHeight - m.clientHeight }));

/** Punkte im sichtbaren Teil des Menüs, die von etwas anderem verdeckt sind. */
const verdeckte = (menue) =>
  menue.evaluate((m) => {
    const r = m.getBoundingClientRect();
    return [...m.querySelectorAll('[role="menuitem"]')].flatMap((p) => {
      const b = p.getBoundingClientRect();
      const y = b.top + b.height / 2;
      if (y < r.top || y > Math.min(r.bottom, innerHeight)) return [];
      const oben = document.elementFromPoint(b.left + b.width / 2, y);
      return m.contains(oben) ? [] : [`${p.textContent} unter ${oben?.className || oben?.tagName}`];
    });
  });

rauchtest('Menü „+ Neu“: Rad, Pfeiltasten, Ende und Buchstaben erreichen den letzten Punkt (#2638)', { als: LENA }, async (s) => {
  // Niedriges Fenster: Die Liste passt nicht ganz und rollt in sich.
  await s.setViewportSize({ width: 1366, height: 420 });
  const menue = await menueUeberMappe(s, 'RE-MENUE-1');
  const punkte = menue.getByRole('menuitem');
  const { ende } = await lage(menue);
  assert.ok(ende > 40, `Das Menü muss hier rollen (${ende} px)`);
  assert.deepEqual(await verdeckte(menue), [], 'nichts liegt über dem Menü');

  await menue.hover();
  await s.mouse.wheel(0, 2000);
  await s.waitForFunction((m) => m.scrollTop > 0, await menue.elementHandle());
  await seiteRuhig(s);
  assert.ok((await lage(menue)).oben >= ende - 1, 'mit dem Rad bis ans Ende, ohne zurückzuspringen');

  const fokus = () => s.evaluate(() => document.activeElement?.textContent ?? '');
  const texte = await punkte.allTextContents();
  await s.keyboard.press('Home');
  assert.equal(await fokus(), texte[0]);
  for (let i = 1; i < texte.length; i++) await s.keyboard.press('ArrowDown');
  assert.equal(await fokus(), texte.at(-1), 'Pfeiltasten bis zum letzten Punkt');
  await seiteRuhig(s);
  assert.ok((await lage(menue)).oben > 0, 'der letzte Punkt ist hereingerollt und bleibt es');
  await s.keyboard.press('Home');
  await s.keyboard.press('End');
  assert.equal(await fokus(), texte.at(-1));

  // Buchstabe: der erste Punkt nach dem Fokus, der so beginnt.
  await s.keyboard.press('Home');
  const buchstabe = texte.at(-1).trim()[0].toLowerCase();
  await s.keyboard.press(buchstabe);
  const erwartet = texte.slice(1).find((x) => x.trim().toLowerCase().startsWith(buchstabe));
  assert.equal(await fokus(), erwartet, `„${buchstabe}“ springt`);
});

rauchtest('Handy: Menü „+ Neu“ als Blatt über der Speicherleiste, rollt mit dem Finger (#2638)', { handy: true, als: LENA }, async (s) => {
  await s.setViewportSize({ width: 390, height: 420 });
  const menue = await menueUeberMappe(s, 'RE-MENUE-2');
  assert.deepEqual(await verdeckte(menue), [], 'nichts liegt über dem Blatt');
  const { ende } = await lage(menue);
  assert.ok(ende > 40, `Das Blatt muss hier rollen (${ende} px)`);
  const b = await menue.boundingBox();
  const cdp = await s.context().newCDPSession(s);
  const x = b.x + b.width / 2;
  const start = Math.min(b.y + b.height, 420) - 40;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: start }] });
  for (let weg = 20; weg <= 260; weg += 20)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: start - weg }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await seiteRuhig(s);
  const { oben } = await lage(menue);
  assert.ok(oben >= Math.min(ende, 200) - 1, `mit dem Finger gerollt, ohne zurückzuspringen (${oben} von ${ende} px)`);
  assert.deepEqual(await verdeckte(menue), []);
});
