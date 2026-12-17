// Reihenfolge im Gesamtlauf (#1775): 417
/**
 * Rauchtests: Teilen → Ablago (#2002). Android schickt geteilte Dateien als Formular an /teilen; hier schickt die Seite
 * selbst so ein Formular. Der Service Worker nimmt es an, die Seite „Geteilt an Ablago“ zeigt die Datei, und erst
 * „In Neue Post legen“ legt ab – die neue Post öffnet sich.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/teilen.mjs [fehlerordner] [musterordner]
 */
import '../einrichtung.mjs';
import { BASIS, beispielPdf, LENA, MUSTERORDNER, rauchtest } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';
import assert from 'node:assert/strict';

rauchtest('Teilen → Ablago: geteilte Datei erst nach Tipp in Neue Post (#2002)', { als: LENA }, async (s) => {
  await s.goto(`${BASIS}/ablage`);
  // Der Service Worker ist angemeldet und steuert die Seite.
  await s.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', () => ok(), { once: true }));
  });
  // Wie Android: ein Formular mit der Datei an /teilen (multipart/form-data, Feld „dateien“).
  const pdf = Array.from(beispielPdf('Rechnung Dezember'));
  await Promise.all([
    s.waitForURL(/\/teilen\?geteilt=1$/),
    s.evaluate((bytes) => {
      const f = document.createElement('form');
      f.method = 'post';
      f.action = '/teilen';
      f.enctype = 'multipart/form-data';
      const e = document.createElement('input');
      e.type = 'file';
      e.name = 'dateien';
      const d = new DataTransfer();
      d.items.add(new File([new Uint8Array(bytes)], 'Rechnung Dezember.pdf', { type: 'application/pdf' }));
      e.files = d.files;
      f.append(e);
      document.body.append(f);
      f.submit();
    }, pdf),
  ]);
  await s.getByRole('heading', { name: 'Geteilt an Ablago' }).waitFor();
  await s.getByText('Rechnung Dezember.pdf').waitFor();
  assert.deepEqual(await axePruefen(s, ['.rumpf']), []);
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/teilen.png` });
  await s.getByRole('button', { name: 'In Neue Post legen' }).click();
  await s.waitForURL(/\/ablage\/[^/]+\/[0-9a-f-]{36}$/);
  await s.getByText('Rechnung Dezember', { exact: false }).first().waitFor();
  // Danach liegt nichts mehr zum Teilen bereit.
  await s.goto(`${BASIS}/teilen`);
  await s.getByText(/Hier liegt gerade nichts/).waitFor();
});
