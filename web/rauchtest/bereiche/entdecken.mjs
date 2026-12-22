// Reihenfolge im Gesamtlauf (#1775): 247
/**
 * Rauchtests: „Ablago entdecken“ als Karteikasten im großen Fenster (#2405).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/entdecken.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, keineWaagerechteRolle, LENA, rauchtest, rundgaengeGesehen, schemaWechseln, sitzung } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

const kasten = (s) => s.getByRole('dialog', { name: 'Ablago entdecken' });
const themen = (s) => kasten(s).getByRole('complementary', { name: 'Themen' });
const karte = (s) => s.getByRole('region', { name: 'Karte' });

/** Lena kennt keinen Tipp (auch nach früheren Tests) und jeden Rundgang, damit keiner von selbst startet. */
async function vonVorn() {
  const cookie = await sitzung(LENA);
  await rundgaengeGesehen(cookie);
  const { tipps } = (await api('GET', '/api/entdecken', { cookie })).daten;
  for (const x of tipps.filter((y) => y.ausgeblendet))
    await api('POST', `/api/entdecken/tipps/${x.schluessel}`, { cookie, body: { aktion: 'einblenden' } });
  return tipps;
}

rauchtest('Ablago entdecken: großes Fenster, ✕ und Esc führen dorthin zurück, wo man war (#2405)', { als: LENA }, async (s) => {
  await vonVorn();
  await s.goto(BASIS + '/profil/darstellung/schrift');
  await s.getByRole('radiogroup', { name: 'Schriftgröße' }).waitFor();
  await s.goto(BASIS + '/entdecken/post');
  await kasten(s).getByRole('region', { name: 'Post' }).waitFor();
  await kasten(s).getByRole('button', { name: 'Schließen' }).click();
  await s.waitForURL(BASIS + '/profil/darstellung/schrift');
  // Aus der Ablage über den Assistenten; die Ablage bleibt darunter stehen, Zurück geht Schritt für Schritt.
  await s.goto(BASIS + '/ablage/post?probe=1');
  await s.getByRole('button', { name: /^Assistent öffnen/ }).click();
  await s.getByRole('radio', { name: /^Tipps/ }).click();
  await s.getByRole('link', { name: 'Alle Tipps und Rundgänge ›' }).click();
  await themen(s)
    .getByRole('link', { name: /^Mappen/ })
    .click();
  await s.waitForURL(BASIS + '/entdecken/mappen');
  await s.goBack();
  await kasten(s).getByRole('region', { name: 'Heute für dich' }).waitFor();
  await s.keyboard.press('Escape');
  await s.waitForURL(BASIS + '/ablage/post?probe=1');
  await kasten(s).waitFor({ state: 'detached' });
});

rauchtest('Ablago entdecken: „Verstanden“ und „Wieder zeigen“ ändern Liste und Fortschritt sofort (#2405)', { als: LENA }, async (s) => {
  const anzahl = (await vonVorn()).length;
  await s.goto(BASIS + '/entdecken/suche');
  const liste = kasten(s).getByRole('region', { name: 'Suche' });
  const titel = await karte(s).getByRole('heading', { level: 2 }).innerText();
  await kasten(s).getByText(`0 von ${anzahl} Tipps kennst du schon`).waitFor();
  await karte(s).getByRole('button', { name: 'Verstanden' }).click();
  await kasten(s).getByText(`1 von ${anzahl} Tipps kennst du schon`).waitFor();
  await liste.getByRole('heading', { name: 'Kenne ich schon' }).waitFor();
  // Die Karte bleibt liegen, bis man selbst weitergeht; „Weiter“ führt zur nächsten.
  await karte(s).getByText('Kenne ich schon').waitFor();
  assert.equal(await karte(s).getByRole('heading', { level: 2 }).innerText(), titel);
  await karte(s).getByRole('button', { name: 'Wieder zeigen' }).click();
  await kasten(s).getByText(`0 von ${anzahl} Tipps kennst du schon`).waitFor();
  assert.equal(await liste.getByRole('heading', { name: 'Kenne ich schon' }).count(), 0);
  await karte(s).getByRole('navigation', { name: 'Blättern' }).getByRole('link').click();
  await karte(s).getByText('Tipp 2 von ').waitFor();
});

rauchtest('Ablago entdecken: Schlagworte filtern, die Suche findet über alle Themen (#2405)', { als: LENA }, async (s) => {
  await vonVorn();
  await s.goto(BASIS + '/entdecken/post');
  const liste = kasten(s).getByRole('region', { name: 'Post' });
  const worte = kasten(s).getByRole('group', { name: 'Schlagworte' });
  await liste.getByRole('listitem').first().waitFor();
  const alle = await liste.getByRole('listitem').count();
  const handbuch = worte.getByRole('button', { name: /^Im Handbuch/ });
  const erwartet = Number(/\d+$/.exec((await handbuch.innerText()).trim())[0]);
  assert.ok(erwartet > 0 && erwartet < alle, `Im Handbuch: ${erwartet} von ${alle}`);
  assert.equal(await worte.getByRole('button', { name: /^Mit Rundgang/ }).count(), 0, 'ohne passenden Tipp kein Schlagwort');
  await handbuch.click();
  assert.equal(await handbuch.getAttribute('aria-pressed'), 'true');
  assert.equal(await liste.getByRole('listitem').count(), erwartet);
  await handbuch.click();
  assert.equal(await liste.getByRole('listitem').count(), alle);
  // Suche: ein Tipp aus einem anderen Thema; das Thema links setzt sie zurück.
  const suche = kasten(s).getByRole('searchbox', { name: 'Tipps durchsuchen' });
  await suche.fill('Schrift größer');
  await liste.getByRole('link', { name: /Schrift größer stellen/ }).click();
  await karte(s).getByRole('heading', { name: 'Schrift größer stellen' }).waitFor();
  await suche.fill('gibtesnicht');
  await kasten(s).getByText('Kein Tipp passt zu „gibtesnicht“.').waitFor();
  await themen(s)
    .getByRole('link', { name: /^Mappen/ })
    .click();
  assert.equal(await suche.inputValue(), '');
});

rauchtest('Handy: Ablago entdecken – Kacheln, Thema, Karte, Schritt für Schritt (#2405)', { als: LENA, handy: true }, async (s) => {
  await vonVorn();
  await s.goto(BASIS + '/entdecken');
  const start = themen(s);
  await start.getByText(/^0 von \d+ bekannt$/).waitFor();
  // „Verstanden“ legt die nächste Karte hin.
  const titel = start.getByRole('heading', { level: 2 }).first();
  const erster = await titel.innerText();
  await start.getByRole('button', { name: 'Verstanden' }).click();
  await start.getByText(/^1 von \d+ bekannt$/).waitFor();
  assert.notEqual(await titel.innerText(), erster);
  // Das längste Thema rollt im Fenster bis zum letzten Tipp.
  await start.getByRole('link', { name: /^Verwalten/ }).click();
  const liste = kasten(s).getByRole('region', { name: 'Verwalten' });
  const letzter = liste.getByRole('listitem').last();
  await letzter.scrollIntoViewIfNeeded();
  const lage = await letzter.boundingBox();
  assert.ok(lage.y + lage.height <= s.viewportSize().height, `letzter Tipp unten hinaus: ${JSON.stringify(lage)}`);
  await letzter.getByRole('link').click();
  await karte(s)
    .getByText(/^(\d+) von \1$/)
    .waitFor();
  await karte(s).getByRole('link', { name: 'Zurück' }).click();
  await karte(s).getByRole('link', { name: 'Weiter' }).waitFor();
  await karte(s).getByRole('link', { name: 'Verwalten' }).click();
  await liste.getByRole('link', { name: 'Themen' }).click();
  await s.waitForURL(BASIS + '/entdecken');
});

const SEITEN = ['', '/suche', '/post/teilen_an_ablago', '/rundgaenge/mappe'];
for (const handy of [false, true])
  rauchtest(
    `${handy ? 'Handy' : 'Rechner'}: Ablago entdecken – axe hell und dunkel, nichts läuft hinaus (#2405)`,
    { als: LENA, handy, timeout: 60_000 },
    async (s) => {
      await vonVorn();
      const funde = [];
      for (const schema of ['light', 'dark']) {
        await schemaWechseln(s, schema);
        for (const weg of SEITEN) {
          await s.goto(BASIS + '/entdecken' + weg);
          await kasten(s).getByRole('link').first().waitFor();
          await s.waitForLoadState('networkidle');
          await keineWaagerechteRolle(s);
          for (const v of await axePruefen(s, ['.kontofenster'])) funde.push(`${weg || '/'} (${schema}): ${v}`);
          if (handy) for (const v of await tippflaechenPruefen(s, ['.kontofenster'])) funde.push(`${weg || '/'}: ${v}`);
        }
      }
      assert.deepEqual(funde, [], funde.join('\n'));
    },
  );
