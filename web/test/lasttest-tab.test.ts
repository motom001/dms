import assert from 'node:assert/strict';
import { it } from 'node:test';
import './dom-ersatz';
import { ebenZuEnde, lasttestTabTitel } from '../src/lasttestseite/tab';

it('Lasttest (#2320): Titel des Tabs mit Stufe und Restdauer, am Ende das Ergebnis', () => {
  const stand = { wahl: 'alle', stufe: 'mittel' } as const;
  assert.equal(lasttestTabTitel(stand, 'laeuft', [10, 14]), 'Lasttest · mittel · noch 12 min – Ablago');
  assert.equal(lasttestTabTitel(stand, 'laeuft', null), 'Lasttest · mittel · gleich fertig – Ablago');
  // Vor der ersten Stufe: die, mit der die Auswahl beginnt.
  assert.equal(lasttestTabTitel({ wahl: 'alle', stufe: null }, 'laeuft', [60, 60]), 'Lasttest · klein · noch 60 min – Ablago');
  assert.equal(lasttestTabTitel(stand, 'fertig', null), '✓ Lasttest fertig – Ablago');
  assert.equal(lasttestTabTitel(stand, 'abbruch', null), '✗ Lasttest abgebrochen – Ablago');
});

it('Lasttest (#2320): melden nur, wenn der Test gerade eben zu Ende ging', () => {
  assert.equal(ebenZuEnde('laeuft', 'fertig'), true);
  assert.equal(ebenZuEnde('laeuft', 'fehler'), true);
  assert.equal(ebenZuEnde(undefined, 'fertig'), false, 'Seite erst danach geöffnet');
  assert.equal(ebenZuEnde('fertig', 'beendet'), false, 'selbst beendet');
});
