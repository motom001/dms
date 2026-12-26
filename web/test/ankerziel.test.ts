import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { LEISTEN_BEREICHE } from '../../shared/src/werkbankansicht';

(globalThis as { CSS?: unknown }).CSS ??= { escape: (x: string) => x };
const { ankerSelektor, ankerUm } = await import('../src/entdecken/ankerziel');

describe('targets of tours and tips', () => {
  it('finds areas of the Workbench under their public name', () => {
    assert.equal(ankerSelektor('mappe.reiter'), '[data-anker="mappe.reiter"]');
    assert.match(ankerSelektor('werkbank.bereich:typen'), /, \[data-anchor="workbench\.area:typen"\]$/);
    assert.match(ankerSelektor('werkbank.bereich:uebersicht'), /, \[data-anchor="workbench\.area:overview"\]$/);
  });

  it('names a chosen area as tours and packages write it', () => {
    const element = (dataset: Record<string, string>) => {
      const el = { dataset };
      return { closest: () => el } as unknown as Element;
    };
    for (const { pfad } of LEISTEN_BEREICHE)
      assert.equal(ankerUm(element({ anchor: `workbench.area:${pfad}` }))?.anker, `werkbank.bereich:${pfad}`);
    assert.equal(ankerUm(element({ anchor: 'workbench.area:overview' }))?.anker, 'werkbank.bereich:uebersicht');
    assert.equal(ankerUm(element({ anker: 'mappe.reiter' }))?.anker, 'mappe.reiter');
    assert.equal(ankerUm(element({ anchor: 'workbench.area:unknown' })), null);
  });
});
