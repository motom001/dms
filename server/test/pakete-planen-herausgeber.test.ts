/**
 * Paket-Vorschau (#1278, #1774): Herausgeber, Quelle und Schlüssel – offizieller Herausgeber mit und ohne Beleg, erstmals
 * ein Herausgeber, anderer Herausgeber oder Schlüssel, Abhängigkeiten und Ergänzungen mit Punkt in der Id. Die Fälle
 * bauen aufeinander auf und laufen in dieser Reihenfolge. Gemeinsames in hilfe-pakete-planen.ts.
 */
import { before, describe, it } from 'node:test';
import {
  aendere,
  ausKatalog,
  basis,
  dms,
  extra,
  hochgeladen,
  installiere,
  katalog,
  katalogVersion,
  manifest,
  plane,
  pruefe,
  pruefung,
} from './hilfe-pakete-planen';

const ANBIETER = { art: 'katalog', url: 'https://anbieter.example.org/katalog.json' } as const;
const vomAnbieter = (fingerabdruck: string, wechsel = false) => ({
  quelle: { herkunft: ANBIETER, pruefung: pruefung({ art: 'anbieter', fingerabdruck, ...(wechsel ? { wechsel } : {}) }) },
});

describe('Paket-Vorschau: Herausgeber', () => {
  const x = dms();
  before(() => installiere(x, basis()));

  it('app.ablago ohne Beleg aus dem offiziellen Katalog', async () => {
    const v = await plane(
      x,
      extra('offen', '1.0.0', 'herausgeber: app.ablago\n'),
      undefined,
      undefined,
      {},
      {},
      {
        quelle: { herkunft: hochgeladen, pruefung: pruefung({ art: 'unsigniert' }) },
      },
    );
    pruefe(v, {
      herausgeber: 'app.ablago',
      herausgeberGeprueft: false,
      herausgeberBestaetigen: null,
      herausgeberSchluessel: null,
      abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0' }],
      probleme: [
        'Das Paket nennt als Herausgeber app.ablago – so heißen nur die offiziellen Pakete. Es stammt aber nicht aus dem offiziellen Katalog; Ablago installiert es nicht.',
        'Die Abhängigkeit „basis“ ist installiert, stammt aber von einem unbekannten Herausgeber – weder vom Herausgeber dieses Pakets noch vom Ablago-Projekt. Sie zählt nicht.',
      ],
      fehlercodes: ['herausgeber-nicht-offiziell', 'abhaengigkeit-herausgeber'],
    });
  });

  it('app.ablago aus dem offiziellen Katalog', async () => {
    const v = await plane(
      x,
      extra('offen', '1.0.0', 'herausgeber: app.ablago\n'),
      undefined,
      undefined,
      {},
      {},
      {
        quelle: { herkunft: ausKatalog, pruefung: pruefung({ art: 'projekt', offiziell: true }) },
      },
    );
    pruefe(v, {
      herausgeber: 'app.ablago',
      herausgeberGeprueft: true,
      herausgeberBestaetigen: null,
      herausgeberSchluessel: null,
      abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0' }],
      probleme: [
        'Die Abhängigkeit „basis“ ist installiert, stammt aber von einem unbekannten Herausgeber – weder vom Herausgeber dieses Pakets noch vom Ablago-Projekt. Sie zählt nicht.',
      ],
      fehlercodes: ['abhaengigkeit-herausgeber'],
    });
  });

  it('fremder Herausgeber aus dem offiziellen Katalog ist geprüft (#2431)', async () => {
    const mit = (art: 'projekt' | 'ungueltig') => ({ quelle: { herkunft: ausKatalog, pruefung: pruefung({ art, offiziell: true }) } });
    const fremd = extra('fremd', '1.0.0', 'herausgeber: org.example\n');
    pruefe(await plane(x, fremd, undefined, undefined, {}, {}, mit('projekt')), {
      herausgeber: 'org.example',
      herausgeberGeprueft: true,
      herausgeberSchluessel: null,
    });
    pruefe(await plane(x, fremd, undefined, undefined, {}, {}, mit('ungueltig')), {
      herausgeber: 'org.example',
      herausgeberGeprueft: false,
    });
  });

  it('erstmals ein Herausgeber, geprüft über einen weiteren signierten Katalog', async () => {
    const v = await plane(x, basis('1.1.0', 'herausgeber: org.example\n'), undefined, undefined, {}, {}, vomAnbieter('AB:CD'));
    pruefe(v, {
      herausgeber: 'org.example',
      herausgeberGeprueft: true,
      herausgeberBestaetigen: 'org.example',
      herausgeberSchluessel: 'AB:CD',
      abhaengigkeiten: [],
      probleme: [],
      fehlercodes: [],
    });
  });

  describe('installiert von org.example mit Schlüssel AB:CD', () => {
    before(() => aendere(x, 'basis', (p) => ({ ...p, herausgeber: 'org.example', herausgeberSchluessel: 'AB:CD' })));

    it('anderer Herausgeber', async () => {
      pruefe(await plane(x, basis('1.1.0', 'herausgeber: org.other\n')), {
        herausgeber: 'org.other',
        herausgeberGeprueft: false,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: null,
        abhaengigkeiten: [],
        probleme: [
          'Ein anderes Paket „basis“ von org.example ist schon installiert (Basis). Dieses stammt von org.other – Ablago ersetzt das installierte Paket nicht. Willst du wechseln, entferne zuerst das installierte.',
        ],
        fehlercodes: ['anderer-herausgeber'],
      });
    });

    it('anderer Schlüssel', async () => {
      const v = await plane(x, basis('1.1.0', 'herausgeber: org.example\n'), undefined, undefined, {}, {}, vomAnbieter('EF:01'));
      pruefe(v, {
        herausgeber: 'org.example',
        herausgeberGeprueft: true,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: 'EF:01',
        abhaengigkeiten: [],
        probleme: [
          'Der Herausgeber org.example ist an den Schlüssel des Katalogs gebunden, aus dem das Paket installiert wurde. Dieser Katalog ist jetzt mit einem anderen Schlüssel signiert – Ablago nimmt das Update nicht.',
        ],
        fehlercodes: ['herausgeber-schluessel'],
      });
    });

    it('Schlüssel bestätigt gewechselt', async () => {
      const v = await plane(x, basis('1.1.0', 'herausgeber: org.example\n'), undefined, undefined, {}, {}, vomAnbieter('EF:01', true));
      pruefe(v, {
        herausgeber: 'org.example',
        herausgeberGeprueft: true,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: 'EF:01',
        abhaengigkeiten: [],
        probleme: [],
        fehlercodes: [],
      });
    });

    it('Abhängigkeit von einem anderen Herausgeber zählt nicht', async () => {
      pruefe(await plane(x, extra('nutzer', '1.0.0', 'herausgeber: org.other\n')), {
        herausgeber: 'org.other',
        herausgeberGeprueft: false,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: null,
        abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0' }],
        probleme: [
          'Die Abhängigkeit „basis“ ist installiert, stammt aber von org.example – weder vom Herausgeber dieses Pakets noch vom Ablago-Projekt. Sie zählt nicht.',
        ],
        fehlercodes: ['abhaengigkeit-herausgeber'],
      });
    });

    it('Abhängigkeit vom selben Herausgeber', async () => {
      pruefe(await plane(x, extra('nutzer', '1.0.0', 'herausgeber: org.example\n')), {
        herausgeber: 'org.example',
        herausgeberGeprueft: false,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: null,
        abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0', ok: true }],
        probleme: [],
        fehlercodes: [],
      });
    });

    it('Ergänzung mit Punkt von einem anderen Herausgeber', async () => {
      pruefe(await plane(x, extra('basis.extra', '1.0.0', 'ergaenzt: basis\nherausgeber: org.other\n')), {
        herausgeber: 'org.other',
        herausgeberGeprueft: false,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: null,
        abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0' }],
        probleme: [
          '„basis.extra“ ergänzt das Paket „basis“, stammt aber nicht von dessen Herausgeber (org.example). Ergänzungen mit Punkt in der Id nimmt Ablago nur vom selben Herausgeber.',
          'Die Abhängigkeit „basis“ ist installiert, stammt aber von org.example – weder vom Herausgeber dieses Pakets noch vom Ablago-Projekt. Sie zählt nicht.',
        ],
        fehlercodes: ['ergaenzung-herausgeber', 'abhaengigkeit-herausgeber'],
      });
    });

    it('Ergänzung mit Punkt vom selben Herausgeber', async () => {
      pruefe(await plane(x, extra('basis.extra', '1.0.0', 'ergaenzt: basis\nherausgeber: org.example\n')), {
        herausgeber: 'org.example',
        herausgeberGeprueft: false,
        herausgeberBestaetigen: null,
        herausgeberSchluessel: null,
        abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0', ok: true }],
        probleme: [],
        fehlercodes: [],
      });
    });
  });
});

describe('Paket-Vorschau: Ergänzung zu einem Paket im Katalog', () => {
  const x = dms();
  const k = (herausgeber?: string) =>
    katalog([{ id: 'haupt', name: 'Haupt', ...(herausgeber ? { herausgeber } : {}), versionen: [katalogVersion('1.0.0')] }]);
  const ergaenzung = (h: string) => ({
    'manifest.yaml': manifest(
      'haupt.extra',
      'Extra',
      '1.0.0',
      `abhaengigkeiten: { haupt: ">=1.0.0" }\nergaenzt: haupt\nherausgeber: ${h}\n`,
    ),
  });

  it('Hauptpaket von einem anderen Herausgeber', async () => {
    pruefe(await plane(x, ergaenzung('org.other'), undefined, k('org.example')), {
      herausgeber: 'org.other',
      herausgeberGeprueft: false,
      herausgeberBestaetigen: null,
      herausgeberSchluessel: null,
      abhaengigkeiten: [{ id: 'haupt', bereich: '>=1.0.0', verfuegbar: '1.0.0' }],
      probleme: [
        '„haupt.extra“ ergänzt das Paket „haupt“, stammt aber nicht von dessen Herausgeber (org.example). Ergänzungen mit Punkt in der Id nimmt Ablago nur vom selben Herausgeber.',
      ],
      fehlercodes: ['ergaenzung-herausgeber'],
    });
  });

  it('Hauptpaket aus dem offiziellen Katalog', async () => {
    const v = await plane(
      x,
      ergaenzung('org.other'),
      undefined,
      k(),
      {},
      {},
      {
        quelle: { herkunft: ausKatalog, pruefung: pruefung({ art: 'projekt', offiziell: true }) },
      },
    );
    pruefe(v, {
      herausgeber: 'org.other',
      herausgeberGeprueft: true,
      herausgeberBestaetigen: null,
      herausgeberSchluessel: null,
      abhaengigkeiten: [{ id: 'haupt', bereich: '>=1.0.0', verfuegbar: '1.0.0' }],
      probleme: [
        '„haupt.extra“ ergänzt das Paket „haupt“, stammt aber nicht von dessen Herausgeber (app.ablago). Ergänzungen mit Punkt in der Id nimmt Ablago nur vom selben Herausgeber.',
      ],
      fehlercodes: ['ergaenzung-herausgeber'],
    });
  });

  it('Hauptpaket hochgeladen: Herausgeber unbekannt', async () => {
    const v = await plane(
      x,
      ergaenzung('org.other'),
      undefined,
      k(),
      {},
      {},
      {
        quelle: { herkunft: hochgeladen, pruefung: pruefung({}) },
      },
    );
    pruefe(v, {
      herausgeber: 'org.other',
      herausgeberGeprueft: false,
      herausgeberBestaetigen: null,
      herausgeberSchluessel: null,
      abhaengigkeiten: [{ id: 'haupt', bereich: '>=1.0.0', verfuegbar: '1.0.0' }],
      probleme: [
        '„haupt.extra“ ergänzt das Paket „haupt“, stammt aber nicht von dessen Herausgeber (einem unbekannten Herausgeber). Ergänzungen mit Punkt in der Id nimmt Ablago nur vom selben Herausgeber.',
      ],
      fehlercodes: ['ergaenzung-herausgeber'],
    });
  });

  it('Hauptpaket nirgends', async () => {
    pruefe(await plane(x, ergaenzung('org.other'), undefined, katalog([])), {
      herausgeber: 'org.other',
      herausgeberGeprueft: false,
      herausgeberBestaetigen: null,
      herausgeberSchluessel: null,
      abhaengigkeiten: [{ id: 'haupt', bereich: '>=1.0.0' }],
      probleme: [],
      fehlercodes: [],
    });
  });
});
