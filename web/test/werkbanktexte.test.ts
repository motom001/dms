import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LISTE, LEISTEN_BEREICHE } from '../../shared/src/werkbankansicht';
import { WORKBENCH_TEXTS } from '../src/werkbank/rahmen/texte';

/** Parts of `@basis-app/workbench` that Ablago shows; their keys must all have words of Ablago. */
const PARTS = ['web/Navigation.js', 'web/PageHead.js'];
/** Keys of parts in these files that Ablago does not show: `PageHead` has its own (`Kopf.tsx`), counts are only numbers. */
const UNUSED = ['workbench.name', 'workbench.head.', 'workbench.count.todo', 'workbench.count.hint', 'workbench.count.notice'];

describe('words for the parts from @basis-app/workbench', () => {
  it('has a word for every key these parts use', () => {
    for (const part of PARTS) {
      const code = readFileSync(new URL(`./${part}`, import.meta.resolve('@basis-app/workbench')), 'utf8');
      const keys = [...code.matchAll(/"(workbench\.[a-z.-]+[a-z])"/g)].map((m) => m[1]).filter((k) => !UNUSED.some((u) => k.startsWith(u)));
      assert.ok(keys.length > 2, part);
      for (const k of keys) assert.ok(WORKBENCH_TEXTS.has(k), k);
    }
    for (const k of ['done', 'done.title', 'failed', 'failed.title']) assert.ok(WORKBENCH_TEXTS.has(`workbench.job.${k}`), k);
  });

  it('names every group and area of the list', () => {
    for (const g of LISTE.groups) assert.doesNotMatch(LISTE.groupName(g, WORKBENCH_TEXTS), /^workbench\./, g);
    for (const { pfad } of LEISTEN_BEREICHE) assert.doesNotMatch(LISTE.shortName(pfad, WORKBENCH_TEXTS), /^workbench\./, pfad);
    assert.equal(LISTE.name('overview', WORKBENCH_TEXTS), 'Übersicht');
  });
});
