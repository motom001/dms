/**
 * Automatisierungen als Karten (#2310): Jede Karte liest sich in jeder Sprache als ganzer Satz, und Karten lassen sich
 * einfügen, verschieben, duplizieren und entfernen – auch in Gruppen und zwischen Dann und Sonst.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import './dom-ersatz';
import { WENN_EREIGNISSE, type DannKarte, type Kontextdaten, type UndKarte } from '../../shared/src/automatisierung';
import type { Mappentyp } from '../../shared/src/model';
import { setzeSprache } from '../../shared/src/sprache';
import de from '../../shared/src/sprachen/de/automatisierung.json';
import en from '../../shared/src/sprachen/en/automatisierung.json';

const { dupliziere, entferne, ersetze, fuegeEin, kartenProblem, verschiebe, wennProblem } =
  await import('../src/werkbank/automatisierungen/ablauf-zustand');
const { LEER, vorratMit } = await import('../src/werkbank/automatisierungen/hilfen');
const { neueDann, neueUnd, neueWenn } = await import('../src/werkbank/automatisierungen/neu');
const { dannSatz } = await import('../src/werkbank/automatisierungen/saetze/dann');
const { undKarte } = await import('../src/werkbank/automatisierungen/saetze/und');
const { wennSatz } = await import('../src/werkbank/automatisierungen/saetze/wenn');
type Teil = ReturnType<typeof wennSatz>[number];

const vertrag = {
  id: 'vertrag',
  name: 'Vertrag',
  felder: [
    { key: 'name', label: 'Name', typ: 'text' },
    { key: 'ende', label: 'Kündigung bis', typ: 'datum' },
    { key: 'status', label: 'Status', typ: 'auswahl', optionen: ['offen', 'erledigt'] },
    { key: 'partner', label: 'Partner', typ: 'referenz', ziel: 'vertrag' },
  ],
} as unknown as Mappentyp;
const k: Kontextdaten = {
  typen: [vertrag],
  sichten: [{ id: 's1', name: 'Alle Verträge', typen: ['vertrag'] }] as Kontextdaten['sichten'],
  benutzer: [{ id: 'b1', name: 'Lena Beispiel' }],
  rollen: [{ id: 'r1', name: 'Eltern' }],
  pakete: [],
  ziele: [],
};
const angelegt = { art: 'mappe.angelegt', typ: 'vertrag' } as const;
const umfeld = { wenn: angelegt, typ: vertrag, k, titel: {}, titelVon: (id: string) => id, merke: () => undefined };
const text = (satz: readonly Teil[]) => satz.map((x) => (typeof x === 'string' ? x : x.text)).join('');
const nichts = () => undefined;

const LESBAR = /^\p{Lu}.*[.]$/u;
function istSatz(satz: readonly Teil[], wo: string) {
  const s = text(satz);
  assert.match(s, LESBAR, `${wo}: „${s}“ ist ein ganzer Satz`);
  assert.doesNotMatch(s, /automatisierung\.|undefined|\{/, `${wo}: „${s}“`);
  // Je Karte eindeutig, sonst öffnen sich zwei kleine Fenster zugleich.
  const ids = satz.flatMap((x) => (typeof x === 'string' ? [] : [x.id]));
  assert.equal(new Set(ids).size, ids.length, `${wo}: Werte ${ids.join(', ')}`);
}

describe('Karten als Sätze (#2310)', () => {
  afterEach(() => setzeSprache('de'));

  for (const sprache of ['de', 'en'] as const)
    it(`${sprache}: jede neue Karte liest sich als Satz`, () => {
      setzeSprache(sprache);
      for (const art of [...WENN_EREIGNISSE, 'datum', 'zeitplan', 'aufruf'])
        istSatz(wennSatz(neueWenn(art, angelegt, vertrag, k), k, vertrag, nichts), `Wenn ${art}`);
      const vorrat = vorratMit(k);
      for (const v of vorrat.filter((x) => x.bereich === 'und'))
        istSatz(undKarte(neueUnd(v.art, vertrag), umfeld, nichts).sentence, `Und ${v.art}`);
      for (const v of vorrat.filter((x) => x.bereich === 'dann'))
        istSatz(dannSatz(neueDann(v.art, angelegt, k), umfeld, nichts), `Dann ${v.art}`);
    });

  it('hat in beiden Sprachen dieselben Sätze mit denselben Werten', () => {
    const werte = (x: string) => [...x.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const a = de as Record<string, string>;
    const b = en as Record<string, string>;
    const schluessel = Object.keys(a).filter((x) => /^(satz|katalog)\./.test(x));
    assert.ok(schluessel.length > 100);
    for (const s of schluessel) assert.deepEqual(werte(b[s] ?? ''), werte(a[s]), s);
  });

  it('nennt die Werte beim Namen', () => {
    const karte: DannKarte = {
      id: 'a',
      art: 'aufgabe',
      als: 'aufgabe',
      empfaenger: [{ art: 'person', id: 'b1' }],
      text: 'Prüfen: {name}',
      faellig: 7,
    };
    assert.equal(text(dannSatz(karte, umfeld, nichts)), 'Gib Lena Beispiel die Aufgabe „Prüfen: {Name}“, fällig in 7 Tagen.');
    const feld: DannKarte = { id: 'f', art: 'feld', werte: { name: 'geprüft', status: 'erledigt' } };
    assert.equal(text(dannSatz(feld, umfeld, nichts)), 'Setze Name auf geprüft, Status auf erledigt + Feld.');
  });

  it('tauscht ein Feld an derselben Stelle', () => {
    let neu: DannKarte | undefined;
    const satz = dannSatz({ id: 'f', art: 'feld', werte: { name: 'x', status: 'offen' } }, umfeld, (d) => (neu = d));
    const wert = satz.find((x) => typeof x === 'object' && x.id === 'feld-name') as Extract<Teil, object>;
    const zu = wert.edit!(nichts) as { props: { children: Array<{ props: { onPick(id: string): void } }> } };
    zu.props.children[0].props.onPick('ende');
    assert.deepEqual(Object.entries((neu as Extract<DannKarte, { art: 'feld' }>).werte), [
      ['ende', ''],
      ['status', 'offen'],
    ]);
  });
});

describe('Ablauf: Karten bewegen (#2310)', () => {
  const ansicht = (sicht: string): UndKarte => ({ art: 'ansicht', sicht });
  const stopp = (id: string): DannKarte => ({ id, art: 'stopp' });
  const e = {
    ...LEER,
    name: 'Test',
    wenn: angelegt,
    und: {
      modus: 'alle' as const,
      karten: [ansicht('a'), { art: 'gruppe', modus: 'eine', karten: [ansicht('g')] } as UndKarte, ansicht('b')],
    },
    dann: [stopp('d1'), stopp('d2')],
    sonst: [] as DannKarte[],
  };

  it('von Dann nach Sonst und zurück', () => {
    const x = verschiebe(e, { lane: 'dann', index: 0 }, { lane: 'sonst', index: 0 });
    assert.deepEqual([x.e.dann.map((c) => c.id), x.e.sonst.map((c) => c.id)], [['d2'], ['d1']]);
    assert.deepEqual(x.stelle, { lane: 'sonst', index: 0 });
  });

  it('in eine Gruppe: Sie rückt nach, die Stelle stimmt trotzdem', () => {
    const x = verschiebe(e, { lane: 'und', index: 0 }, { lane: 'und.1', index: 1 });
    assert.deepEqual(x.e.und.karten, [{ art: 'gruppe', modus: 'eine', karten: [ansicht('g'), ansicht('a')] }, ansicht('b')]);
    assert.deepEqual(x.stelle, { lane: 'und.0', index: 1 });
  });

  it('eine Gruppe behält ihre Karten, wenn sie selbst verschoben, geändert oder kopiert wird', () => {
    const verschoben = verschiebe(e, { lane: 'und', index: 1 }, { lane: 'und', index: 0 }).e;
    assert.deepEqual(verschoben.und.karten[0], e.und.karten[1]);
    const alle = ersetze(e, { lane: 'und', index: 1 }, { ...(e.und.karten[1] as Extract<UndKarte, { art: 'gruppe' }>), modus: 'alle' });
    assert.deepEqual(alle.und.karten[1], { art: 'gruppe', modus: 'alle', karten: [ansicht('g')] });
    const kopiert = dupliziere(e, { lane: 'und', index: 1 });
    assert.deepEqual(kopiert.und.karten[2], e.und.karten[1]);
    assert.deepEqual(fuegeEin(kopiert, 'und.1', ansicht('neu')).und.karten[2], e.und.karten[1], 'die Kopie ist eigenständig');
  });

  it('eine Kopie in Dann hat eine eigene Kennung; Entfernen nimmt nur die eine Karte', () => {
    const x = dupliziere(e, { lane: 'dann', index: 0 });
    assert.equal(new Set(x.dann.map((c) => c.id)).size, 3);
    assert.deepEqual(entferne(x, { lane: 'dann', index: 1 }).dann, e.dann);
    assert.deepEqual(entferne(e, { lane: 'und.1', index: 0 }).und.karten[1], { art: 'gruppe', modus: 'eine', karten: [] });
  });

  it('Probleme stehen an der Karte, die sie hat', () => {
    const leer = neueDann('feld', angelegt, k);
    assert.notEqual(kartenProblem(e, k, { dann: leer }), '');
    assert.equal(kartenProblem(e, k, { dann: stopp('x') }), '');
    assert.notEqual(kartenProblem(e, k, { und: ansicht('gibt-es-nicht') }), '');
    assert.equal(wennProblem(e, k), '');
    assert.notEqual(wennProblem({ ...e, wenn: neueWenn('datum', angelegt, vertrag, k) }, k), '');
  });
});
