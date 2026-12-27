import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { LISTE, LEISTEN_BEREICHE } from '../../shared/src/werkbankansicht';
import { WORKBENCH_TEXTS } from '../src/werkbank/rahmen/texte';

/** Parts of `@basis-app/workbench` that Ablago shows; their keys must all have words of Ablago. */
const PARTS = ['web/Navigation.js', 'web/PageHead.js', 'web/Overview.js', 'web/Customise.js'];
/**
 * Keys in these files that Ablago does not show: it has page heads of its own (`Kopf.tsx`, `Listenkopf`), counts are only
 * numbers, and there is one navigation for everyone, changed by everyone who manages.
 */
const UNUSED = [
  /^workbench\.(name|customise|head\..*|count\.(todo|hint|notice)|area\..*)$/,
  /^workbench\.overview\.(lead|reload.*|checking|checked-at|problem.*|stale|suggestion.*|action-failed)$/,
  /^workbench\.customise\.(hidden.*|show-hidden|hide-hidden|nothing-off|lead|not-set|full-admin-only|mine.*|like-everyone|everyone|me|show-for-me|item|save-failed)$/,
];

describe('words for the parts from @basis-app/workbench', () => {
  it('has a word for every key these parts use', () => {
    for (const part of PARTS) {
      const code = readFileSync(new URL(`./${part}`, import.meta.resolve('@basis-app/workbench')), 'utf8');
      const keys = [...code.matchAll(/"(workbench\.[a-z.-]+[a-z])"/g)].map((m) => m[1]).filter((k) => !UNUSED.some((u) => u.test(k)));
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
