/**
 * Paket-Vorschau (#1278, #1774): Umzug auf eine neue Id (`ersetzt`) – Quelle, Vertrauen und Herausgeber. Die Fälle bauen
 * aufeinander auf und laufen in dieser Reihenfolge. Gemeinsames in hilfe-pakete-planen.ts.
 */
import { before, describe, it } from 'node:test';
import { aendere, ausKatalog, basis, dms, extra, hochgeladen, installiere, plane, pruefe, pruefung } from './hilfe-pakete-planen';

describe('Paket-Vorschau: Umzug', () => {
  const x = dms();
  const neu = (h = '') => extra('neu_extra', '2.0.0', `ersetzt: [alt_extra]\n${h}`);
  const quelle = (herkunft: typeof hochgeladen, p = {}) => ({ quelle: { herkunft, pruefung: pruefung(p) } });

  before(async () => {
    await installiere(x, basis('1.0.0', 'herausgeber: org.example\n'));
    await installiere(x, extra('alt_extra'));
  });

  it('ohne Angabe der Quelle', async () => {
    pruefe(await plane(x, neu()), {
      umzug: 'alt_extra',
      probleme: [
        '„neu_extra“ würde das installierte Paket „alt_extra“ übernehmen, kommt aber aus einer anderen Quelle. Ein Umzug auf eine neue Id geht nur aus derselben Quelle (demselben Katalog bzw. wieder hochgeladen).',
      ],
      fehlercodes: ['umzug-quelle'],
      hinweise: [],
    });
  });

  it('aus einer anderen Quelle', async () => {
    pruefe(await plane(x, neu(), undefined, undefined, {}, {}, quelle(ausKatalog)), {
      umzug: 'alt_extra',
      probleme: [
        '„neu_extra“ würde das installierte Paket „alt_extra“ übernehmen, kommt aber aus einer anderen Quelle. Ein Umzug auf eine neue Id geht nur aus derselben Quelle (demselben Katalog bzw. wieder hochgeladen).',
      ],
      fehlercodes: ['umzug-quelle'],
      hinweise: [],
    });
  });

  it('ohne Herausgeber', async () => {
    pruefe(await plane(x, neu(), undefined, undefined, {}, {}, quelle(hochgeladen)), {
      umzug: 'alt_extra',
      probleme: [
        '„neu_extra“ würde das installierte Paket „alt_extra“ übernehmen. Das geht nur, wenn beide nachweislich vom selben Herausgeber stammen – hier ist er verschieden oder unbekannt. Ablago lehnt das ab.',
      ],
      fehlercodes: ['umzug-herausgeber'],
      hinweise: [],
    });
  });

  describe('installiertes Paket von org.example', () => {
    before(() => aendere(x, 'alt_extra', (p) => ({ ...p, herausgeber: 'org.example' })));

    it('anderer Herausgeber', async () => {
      pruefe(await plane(x, neu('herausgeber: org.other\n'), undefined, undefined, {}, {}, quelle(hochgeladen)), {
        umzug: 'alt_extra',
        probleme: [
          'Ein anderes Paket „alt_extra“ von org.example ist schon installiert (Extra). Dieses stammt von org.other – Ablago ersetzt das installierte Paket nicht. Willst du wechseln, entferne zuerst das installierte.',
          '„neu_extra“ würde das installierte Paket „alt_extra“ übernehmen. Das geht nur, wenn beide nachweislich vom selben Herausgeber stammen – hier ist er verschieden oder unbekannt. Ablago lehnt das ab.',
          'Die Abhängigkeit „basis“ ist installiert, stammt aber von org.example – weder vom Herausgeber dieses Pakets noch vom Ablago-Projekt. Sie zählt nicht.',
        ],
        fehlercodes: ['anderer-herausgeber', 'umzug-herausgeber', 'abhaengigkeit-herausgeber'],
        hinweise: [],
      });
    });

    it('derselbe Herausgeber: Umzug', async () => {
      pruefe(await plane(x, neu('herausgeber: org.example\n'), undefined, undefined, {}, {}, quelle(hochgeladen)), {
        umzug: 'alt_extra',
        probleme: [],
        fehlercodes: [],
        hinweise: [
          'Das Paket heißt jetzt „neu_extra“ (bisher „alt_extra“). Das Update zieht die Installation um – Mappentypen, Einstellungen und Daten bleiben, es entsteht kein zweites Paket.',
        ],
      });
    });

    it('weniger Vertrauen als die installierte Quelle', async () => {
      await aendere(x, 'alt_extra', (p) => ({ ...p, herkunft: ausKatalog }));
      pruefe(await plane(x, neu('herausgeber: org.example\n'), undefined, undefined, {}, {}, quelle(ausKatalog, { art: 'unsigniert' })), {
        umzug: 'alt_extra',
        herkunft: { art: 'katalog', url: 'https://katalog.test/katalog.json' },
        probleme: [
          '„neu_extra“ würde das installierte Paket „alt_extra“ übernehmen, kommt aber aus einer anderen Quelle. Ein Umzug auf eine neue Id geht nur aus derselben Quelle (demselben Katalog bzw. wieder hochgeladen).',
        ],
        fehlercodes: ['umzug-quelle'],
        hinweise: [],
      });
    });
  });
});
