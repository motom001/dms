/** Link zum Weitergeben (#1593): Code aus dem Fragment, der Rest des Fragments bleibt. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { codeAusFragment } from '../src/einrichtungslink';

describe('Einrichtungscode im Link (#1593)', () => {
  it('nimmt den Code aus dem Fragment und lässt den Rest stehen', () => {
    assert.deepEqual(codeAusFragment('#einrichtungscode=ABCD-EFGH-JKMN'), { code: 'ABCD-EFGH-JKMN', rest: '' });
    assert.deepEqual(codeAusFragment('#marke&einrichtungscode=abcd-efgh-jkmn'), { code: 'abcd-efgh-jkmn', rest: '#marke' });
    assert.deepEqual(
      codeAusFragment('#einrichtungscode=Ein%20langer%20eigener%20Code'),
      { code: '', rest: '' },
      'nur Buchstaben, Ziffern, Striche',
    );
  });

  it('ohne Code: null; ein zu kurzer oder kaputter Code wird trotzdem aus der Adresse genommen', () => {
    assert.equal(codeAusFragment(''), null);
    assert.equal(codeAusFragment('#notfallblatt'), null);
    assert.deepEqual(codeAusFragment('#einrichtungscode=ABC'), { code: '', rest: '' });
    assert.deepEqual(codeAusFragment('#einrichtungscode=%E0%A4%A'), { code: '', rest: '' });
  });
});
