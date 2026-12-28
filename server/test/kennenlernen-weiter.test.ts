/**
 * Fragen weitergeben (#2523): was das Paket freigeben darf, was dann noch dran ist, wer gefragt wird, wer anlegt und was
 * die fragende Person davon sieht. Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Kennenlernen } from '../../shared/src/kennenlernen';
import { Durchgang } from '../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../shared/src/kennenlernen-folgen';
import { pruefeKennenlernen } from '../../shared/src/kennenlernen-pruefen';
import { bereinigeStand } from '../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappe } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { KennenlernenDienst } from '../src/entdecken/kennenlernen';
import { Fachfehler } from '../src/grundlagen/fehler';

const wahl = (schluessel: string, antworten: Array<Record<string, unknown>>, mehr = {}) => ({
  schluessel,
  art: 'auswahl',
  mehrere: true,
  antworten,
  ...mehr,
});
const ROH = {
  fuer: 'privat',
  vorstellung: { titel: 'Hallo', text: 'Ich bin Ablago.', bitte: 'Hast du Zeit?' },
  dank: { titel: 'Danke', text: 'Bis bald.' },
  seiten: [
    { schluessel: 'leute', titel: 'Wer?', wozu: 'Für Briefe.', fragen: [{ schluessel: 'leute', art: 'haushalt' }] },
    {
      schluessel: 'fahrt',
      titel: 'Womit?',
      wozu: 'Für Termine.',
      fragen: [
        wahl('fahrt', [
          {
            schluessel: 'rad',
            text: 'Fahrrad',
            folgt: [{ mappe: { typ: 'haushalt:ding', kennung: 'rad', name: 'Fahrrad', werte: { name: 'Fahrrad' } } }],
          },
          { schluessel: 'bus', text: 'Bus' },
        ]),
      ],
    },
    {
      schluessel: 'beruf',
      titel: 'Beruf?',
      wozu: 'Für Post.',
      teil: 'ich',
      andere: { titel: 'Und {person}?' },
      weiter: { kurz: 'Arbeit', ueber: 'deine Arbeit' },
      fragen: [wahl('beruf', [{ schluessel: 'angestellt', text: 'Angestellt', folgt: [{ fehlt: 'Arbeitsvertrag von {person}' }] }])],
    },
  ],
  themen: [
    {
      schluessel: 't_rad',
      titel: 'Räder',
      kurz: 'Rahmennummer',
      seiten: [
        {
          schluessel: 'rad',
          titel: 'Euer Fahrrad',
          wozu: 'Für die Versicherung.',
          wenn: { frage: 'fahrt', eine_von: ['rad'] },
          weiter: { kurz: 'Fahrrad', ueber: 'das Fahrrad', beschriftungen: { en: { kurz: 'Bicycle', ueber: 'the bicycle' } } },
          mappe: {
            typ: 'haushalt:ding',
            kennung: 'rad',
            name: '{rad_name}',
            reiter: 'Ding',
            leer: 'Fahrrad',
            werte: { name: '{rad_name}' },
          },
          fragen: [
            { schluessel: 'rad_name', art: 'eingabe', text: 'Name' },
            {
              schluessel: 'rad_beleg',
              art: 'auswahl',
              text: 'Rechnung da?',
              antworten: [{ schluessel: 'nein', text: 'Nein', folgt: [{ fehlt: 'Rechnung für {rad_name}' }] }],
            },
          ],
        },
      ],
    },
  ],
};
const kopie = () => structuredClone(ROH) as unknown as typeof ROH & Record<string, never>;
const lies = (roh: unknown = ROH): Kennenlernen => {
  const { gespraech, fehler } = pruefeKennenlernen(roh as Record<string, unknown>);
  assert.deepEqual(fehler, []);
  return gespraech!;
};
const fehlerAus = (aendere: (rad: Record<string, unknown>, roh: ReturnType<typeof kopie>) => void) => {
  const roh = kopie();
  aendere(roh.themen[0].seiten[0] as unknown as Record<string, unknown>, roh);
  return pruefeKennenlernen(roh as unknown as Record<string, unknown>).fehler.join('\n');
};

const LEUTE = [
  { name: 'Jonas', art: 'erwachsen' as const },
  { name: 'Mia', art: 'kind' as const },
];
const ANTWORTEN = { leute: LEUTE, fahrt: ['rad'], rad_name: 'geraten' };
const WEITER = { zustand: 'pause', antworten: ANTWORTEN, andere: {}, weiter: { rad: 'Jonas' }, konten: { Jonas: 'jonas' } };

describe('Verweis auf „Wer darf was sehen?“ (#2592)', () => {
  it('eine Seite nimmt rechte: true, sonst nur false', () => {
    const mit = (rechte: unknown) => {
      const roh = kopie();
      Object.assign(roh.themen[0].seiten[0], { rechte });
      return roh;
    };
    assert.equal(lies(mit(true)).themen![0].seiten[0].rechte, true);
    assert.equal(lies(mit(false)).themen![0].seiten[0].rechte, undefined);
    assert.match(
      fehlerAus((s) => (s.rechte = 'ja')),
      /rechte erwartet true oder false/,
    );
  });
});

describe('Weitergeben: was ein Paket freigeben darf (#2523)', () => {
  it('nimmt eine Seite, die ohne andere auskommt, samt Übersetzung', () => {
    assert.equal(lies().themen![0].seiten[0].weiter?.beschriftungen?.en.kurz, 'Bicycle');
  });
  it('lehnt Haushalt, Vertrauliches, Eigenes, „je“ und Verweise auf andere Seiten ab', () => {
    assert.match(
      fehlerAus((_, r) => Object.assign(r.seiten[0], { weiter: { kurz: 'Leute', ueber: 'euch' } })),
      /weiter geht nicht/,
    );
    assert.match(
      fehlerAus((_, r) => Object.assign(r.themen[0], { vertraulich: true })),
      /weiter geht nicht/,
    );
    assert.match(
      fehlerAus((s) => (s.teil = 'ich')),
      /weiter geht nicht/,
    );
    assert.match(
      fehlerAus((s) => (s.je = 'erwachsen')),
      /weiter geht nicht/,
    );
    assert.match(
      fehlerAus((s) => Object.assign((s.fragen as object[])[1], { wenn: { frage: 'fahrt', gefuellt: true } })),
      /keine andere Seite zeigen \(fahrt\)/,
    );
    assert.match(
      fehlerAus((s) => (s.weiter = { kurz: 'Rad' })),
      /ueber erwartet einen Text/,
    );
  });
});

describe('Weitergeben: im Gespräch (#2523)', () => {
  const g = (weiter: Record<string, string> = {}) => ({ ich: 'Lena', nachname: 'Muster', antworten: ANTWORTEN, weiter });

  it('die eigene Antwort und die Mappe dazu zählen nicht mehr, das Paket schon', () => {
    assert.deepEqual(
      folgenAus(lies(), g()).mappen.map((m) => m.name),
      ['geraten'],
    );
    const f = folgenAus(lies(), g({ rad: 'Jonas' }));
    assert.deepEqual([f.mappen, f.pakete], [[], ['haushalt']]);
    assert.equal(new Durchgang(lies(), g({ rad: 'Jonas' })).schritte.at(-1)?.an, 'Jonas');
  });

  it('gilt nur für Menschen aus dem Haushalt und freigegebene Seiten', () => {
    assert.equal(new Durchgang(lies(), g({ rad: 'Eva' })).schritte.at(-1)?.an, undefined);
    const x = bereinigeStand({ antworten: ANTWORTEN, weiter: { rad: 'Eva', fahrt: 'Jonas', 'rad#2': 'Jonas' } }, lies());
    assert.deepEqual(x.weiter, { 'rad#2': 'Jonas' });
  });
});

const LENA = { id: 'lena', name: 'Lena Muster', rolle: 'admin' } as Benutzer;
const TOM = { id: 'tom', name: 'Tom Muster', rolle: 'mitglied' } as unknown as Benutzer;
const JONAS = { id: 'jonas', name: 'Jonas Muster', rolle: 'mitglied' } as unknown as Benutzer;

describe('Weitergeben: fragen, antworten, bestätigen (#2523)', () => {
  let mappen: Mappe[];
  let d: KennenlernenDienst;
  const lage = { nutzer: [LENA, TOM, JONAS], installiert: true, darfAnlegen: ['lena', 'jonas'], blind: [] as string[], fragen: lies() };
  beforeEach(() => {
    mappen = [];
    Object.assign(lage, { nutzer: [LENA, TOM, JONAS], installiert: true, darfAnlegen: ['lena', 'jonas'], blind: [], fragen: lies() });
    const gemerkt: Record<string, Record<string, unknown>> = {};
    d = new KennenlernenDienst({
      einstellungen: async (b) => gemerkt[b.id] ?? {},
      setzeEinstellung: async (b, k, w) => void (gemerkt[b.id] = { ...gemerkt[b.id], [k]: structuredClone(w) }),
      pakete: async () =>
        [
          { id: 'zuhause', typen: {}, kennenlernen: lage.fragen },
          ...(lage.installiert ? [{ id: 'haushalt', typen: { ding: 't-ding' } }] : []),
        ] as unknown as InstalliertesPaket[],
      felder: async () => [],
      mappen: async (typId) => mappen.filter((m) => m.typId === typId),
      setzeLand: async () => undefined,
      legeAn: async (b, typId, werte) => {
        if (!lage.darfAnlegen.includes(b.id)) throw new Fachfehler(403, 'darfst du nicht');
        const m = { id: `m${mappen.length + 1}`, typId, werte, erstelltVon: b.id } as unknown as Mappe;
        mappen.push(m);
        return m;
      },
      aendere: async (_b, id, werte) => Object.assign(mappen.find((m) => m.id === id)!.werte, werte),
      wendeAn: async () => new Set(),
      benenne: async () => undefined,
      nutzer: async () => lage.nutzer,
      rechte: async (b) => ({
        lesen: new Set(lage.blind.includes(b.id) ? [] : ['t-ding']),
        anlegen: new Set(lage.darfAnlegen.includes(b.id) ? ['t-ding'] : []),
      }),
      lesbar: async (b, ids) => new Set(lage.blind.includes(b.id) ? [] : ids),
    });
  });
  const gibWeiter = async (stand: Record<string, unknown> = WEITER) => {
    await d.merke(LENA, 'zuhause', stand);
    await d.einrichten(LENA, 'zuhause');
  };
  const gefragt = async (b = JONAS) => (await d.stand(b)).gefragt;
  const erzaehle = (antworten: Record<string, unknown> = { rad_name: 'Rotes Rad', rad_beleg: ['nein'] }, mehr = {}) =>
    d.weiter.merke(JONAS, 'zuhause', 'lena', { zustand: 'pause', antworten, ...mehr });
  const zustaende = async () => (await d.stand(LENA)).weiter?.map((x) => x.zustand);

  it('gefragt wird erst nach „So einrichten“ und nur die richtige Person', async () => {
    await d.merke(LENA, 'zuhause', WEITER);
    assert.equal(await gefragt(), null);
    await d.einrichten(LENA, 'zuhause');
    assert.equal(mappen.length, 0, 'Lena legt die Mappe nicht an');
    assert.equal(await gefragt(TOM), null);
    const x = (await gefragt())!;
    assert.deepEqual(
      x.fragen.seiten.map((s) => [s.schluessel, s.wenn]),
      [['rad', undefined]],
    );
    assert.deepEqual([x.von.name, x.selbst, x.sehen], ['Lena Muster', true, ['Lena', 'Tom']]);
    assert.deepEqual(
      x.leute.map((m) => m.name),
      ['Lena', 'Mia'],
    );
    // Von Lenas Antworten erfährt Jonas nichts.
    assert.deepEqual(x.stand.antworten, {});
    assert.equal((await d.stand(JONAS)).gespraech, null);
    assert.equal((await d.stand(JONAS, { vertretung: true })).gefragt, undefined);
  });

  it('wer die Mappe sieht, kommt aus den Berechtigungen; ohne Paket bleibt es offen', async () => {
    lage.blind = ['tom'];
    await gibWeiter();
    assert.deepEqual((await gefragt())?.sehen, ['Lena']);
    lage.installiert = false;
    assert.equal((await gefragt())?.sehen, undefined);
  });

  it('Jonas legt selbst an; Lena sieht den Link nur, wenn sie die Mappe sehen darf', async () => {
    await gibWeiter();
    assert.deepEqual(await zustaende(), ['offen']);
    await erzaehle();
    const e = await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false);
    assert.deepEqual(e.mappen, [{ id: 'm1', text: 'Rotes Rad', typ: 'haushalt:ding', typId: 't-ding' }]);
    assert.equal((mappen[0] as unknown as { erstelltVon: string }).erstelltVon, 'jonas');
    const { weiter } = await d.stand(LENA);
    assert.deepEqual([weiter?.[0].zustand, weiter?.[0].mappen], ['erzaehlt', [{ id: 'm1', text: 'Rotes Rad' }]]);
    const jonas = await d.stand(JONAS);
    assert.equal(jonas.gefragt, null);
    assert.deepEqual(
      jonas.liste.map((v) => [v.text, v.von]),
      [['Rechnung für Rotes Rad', 'lena']],
    );
    await d.entferne(JONAS, 'zuhause', jonas.liste[0].schluessel, 'lena');
    assert.deepEqual((await d.stand(JONAS)).liste, []);
    lage.blind = ['lena'];
    assert.deepEqual((await d.stand(LENA)).weiter?.[0].mappen, []);
  });

  it('eine vorhandene Mappe bleibt, wie sie ist', async () => {
    await gibWeiter();
    mappen.push({ id: 'alt', typId: 't-ding', werte: { name: 'rotes rad' } } as unknown as Mappe);
    await erzaehle();
    assert.equal((await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false)).mappen[0].id, 'alt');
    assert.deepEqual(mappen[0].werte, { name: 'rotes rad' });
  });

  it('eine verborgene Mappe verrät Ablago nicht', async () => {
    await gibWeiter();
    mappen.push({ id: 'geheim', typId: 't-ding', werte: { name: 'Rotes Rad' } } as unknown as Mappe);
    lage.blind = ['jonas'];
    await erzaehle();
    assert.equal((await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false)).mappen[0].id, 'm2');
  });

  it('„Möchte ich nicht“: Der Hinweis ist weg, Lena sieht nur „noch offen“', async () => {
    await gibWeiter();
    await erzaehle();
    await d.weiter.lehneAb(JONAS, 'zuhause', 'lena');
    assert.equal(await gefragt(), null);
    assert.deepEqual(await zustaende(), ['offen']);
    assert.ok(!JSON.stringify(await d.stand(LENA)).includes('Rotes Rad'));
  });

  it('zurückgenommen, ohne Verwaltung oder ohne Zugang fragt niemand', async () => {
    await gibWeiter();
    await d.merke(LENA, 'zuhause', { ...WEITER, weiter: {} });
    assert.equal(await gefragt(), null);
    await assert.rejects(d.weiter.einrichten(JONAS, 'zuhause', 'lena', false), /gibt es nicht/);
    await gibWeiter();
    lage.nutzer = [{ ...LENA, rolle: 'mitglied' } as unknown as Benutzer, JONAS];
    assert.equal(await gefragt(), null);
    lage.nutzer = [LENA, TOM];
    assert.deepEqual(await zustaende(), ['zugang']);
  });

  it('darf Jonas nichts anlegen, bestätigt Lena seinen Vorschlag', async () => {
    lage.darfAnlegen = ['lena'];
    await gibWeiter();
    assert.equal((await gefragt())?.selbst, false);
    await erzaehle();
    await d.weiter.einrichten(JONAS, 'zuhause', 'lena', true);
    assert.equal(mappen.length, 0);
    const { vorschlaege } = await d.stand(LENA);
    assert.deepEqual(
      vorschlaege?.map((v) => [v.wer.name, v.angaben[0].kurz, v.liste.map((x) => x.text)]),
      [['Jonas Muster', 'Fahrrad', ['Rotes Rad', 'Rechnung für Rotes Rad']]],
    );
    await assert.rejects(d.weiter.uebernehmen(TOM, 'zuhause', 'jonas', []), /gibt es nicht/);
    await d.weiter.uebernehmen(LENA, 'zuhause', 'jonas', ['fehlt:Rechnung für Rotes Rad']);
    assert.equal(mappen.length, 1);
    assert.deepEqual(await zustaende(), ['erzaehlt']);
    assert.deepEqual((await d.stand(LENA)).vorschlaege, []);
    assert.deepEqual((await d.stand(JONAS)).liste, []);
  });

  it('fehlt das Paket, bleibt die Antwort gemerkt und geht später weiter', async () => {
    await gibWeiter();
    lage.installiert = false;
    await erzaehle();
    const e = await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false);
    assert.deepEqual(
      e.offen.map((x) => x.paket),
      ['haushalt'],
    );
    assert.equal((await gefragt())?.stand.antworten.rad_name, 'Rotes Rad');
    assert.deepEqual((await d.stand(JONAS)).liste, []);
    lage.installiert = true;
    await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false);
    assert.equal(mappen.length, 1);
    assert.equal(await gefragt(), null);
  });

  it('Seite für andere: Jonas antwortet für sich', async () => {
    await gibWeiter({ ...WEITER, andere: { beruf: ['Jonas'] }, weiter: { 'beruf@Jonas': 'Jonas' } });
    await erzaehle({ beruf: ['angestellt'] });
    await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false);
    assert.deepEqual(
      (await d.stand(JONAS)).liste.map((v) => v.text),
      ['Arbeitsvertrag von Jonas'],
    );
  });

  it('im Betrieb geht jede Antwort als Vorschlag zurück', async () => {
    lage.fragen = { ...lies(), fuer: 'beruflich' };
    await gibWeiter({ ...WEITER, weiter: { rad: 'Jonas Muster' }, konten: { 'Jonas Muster': 'jonas' } });
    assert.equal((await gefragt())?.selbst, false);
    await erzaehle();
    await assert.rejects(d.weiter.einrichten(JONAS, 'zuhause', 'lena', false), /Vorschlag/);
    await d.weiter.einrichten(JONAS, 'zuhause', 'lena', true);
    assert.deepEqual(await zustaende(), ['vorschlag']);
  });

  it('Lena nimmt eine Frage auf der Startseite zurück: Der Hinweis bei Jonas ist weg', async () => {
    await gibWeiter();
    await d.nimmZurueck(LENA, 'zuhause', 'gibtsnicht');
    assert.deepEqual(await zustaende(), ['offen']);
    await d.nimmZurueck(LENA, 'zuhause', 'rad');
    assert.equal(await gefragt(), null);
    assert.deepEqual(await zustaende(), []);
  });

  it('der Zugang lässt sich nachtragen, danach wird gefragt', async () => {
    lage.nutzer = [LENA, TOM];
    await gibWeiter({ ...WEITER, konten: {} });
    assert.deepEqual(await zustaende(), ['zugang']);
    lage.nutzer = [LENA, TOM, { ...JONAS, name: 'J. Muster' }];
    assert.deepEqual(await zustaende(), ['zugang'], 'Zugeordnet wird nie von selbst');
    await d.ordneZu(LENA, 'zuhause', 'Jonas', 7);
    await d.ordneZu(LENA, 'zuhause', 'Jonas', 'jonas');
    assert.deepEqual(await zustaende(), ['offen']);
    assert.equal((await gefragt())?.von.name, 'Lena Muster');
  });

  it('Erzähltes blendet Lena aus, ohne dass Jonas noch einmal gefragt wird', async () => {
    await gibWeiter();
    await erzaehle();
    await d.weiter.einrichten(JONAS, 'zuhause', 'lena', false);
    await d.entferne(LENA, 'zuhause', 'weiter:rad');
    assert.deepEqual(await zustaende(), []);
    assert.equal(await gefragt(), null);
    assert.equal(mappen.length, 1);
  });

  it('das Ergebnis und was erledigt ist, schreibt nur der Server', async () => {
    await gibWeiter({ ...WEITER, ergebnis: { mappen: {}, liste: [], weiter: { rad: 'Jonas' } } });
    await erzaehle({}, { erzaehlt: ['rad'], ergebnis: { mappen: { x: 'fremd' }, liste: [] } });
    const x = await gefragt();
    assert.deepEqual([x?.stand.erzaehlt, x?.stand.ergebnis], [[], undefined]);
  });
});
