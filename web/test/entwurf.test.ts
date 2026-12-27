/**
 * Werkbank-Formulare (#370): alle nutzen Entwurf und Speicherleiste. Vergleich, Verwerfen und Esc prüft @basis-app/ui
 * (`useDraft`, #2464), Beschriftung und Zustand der Knöpfe baustein-speicherleiste.test.ts.
 */
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

describe('Entwurf in Werkbank-Formularen (#370)', () => {
  it('alle Werkbank-Formulare nutzen die gemeinsame Speicherleiste', () => {
    const wb = fileURLToPath(new URL('../../web/src/werkbank', import.meta.url));
    const erwartet = [
      'Nummernkreise',
      'Benutzer',
      'Postfaecher',
      'Eingangsordner',
      'Anmeldeschutz',
      'Sicherung',
      // Grenzen und Warnungen (#1603): die Editoren stehen in Speicherplatz, Datenbank und ExterneDienste.
      'Grenzen',
      'PaketEinstellungen',
      'Sichten',
      'Designs',
      'Betrieb',
      'Ansicht',
      'DatenEinstellungen',
    ];
    const TEILE: Record<string, string> = { Postfaecher: 'postfach', Sicherung: 'sicherung', Sichten: 'sichten' };
    const DAZU: Record<string, string[]> = { Grenzen: ['Speicherplatz', 'Datenbank', 'ExterneDienste'] };
    const dateien = new Set(readdirSync(wb).map((d) => d.replace(/\.tsx$/, '')));
    for (const f of erwartet) {
      assert.ok(dateien.has(f), f);
      // Türen (#1279): die Teile stehen im Unterordner.
      const ordner = TEILE[f];
      const teile = ordner ? readdirSync(join(wb, ordner)).map((d) => readFileSync(join(wb, ordner, d), 'utf8')) : [];
      const dazu = (DAZU[f] ?? []).map((d) => readFileSync(join(wb, `${d}.tsx`), 'utf8'));
      const q = [readFileSync(join(wb, `${f}.tsx`), 'utf8'), ...teile, ...dazu].join('\n');
      // Seiten aus mehreren kleinen Editoren (Grenzen und Warnungen, #1290, #1603) haben eine Sammelleiste – die eine Speicherleiste unten.
      assert.match(q, /<(Speicherleiste|Sammelleiste)\b/, `${f}.tsx ohne <Speicherleiste>`);
      // „Werkbank anpassen“ (#2550) und „Sicherung“ (#2565): Den Entwurf führen `CustomiseForm` und `BackupPage` aus
      // @basis-app/workbench, die Wache bleibt Ablagos.
      const vonBasis: Record<string, RegExp> = {
        Ansicht: /<CustomiseForm\b[^]*useUngespeichert\(draft\.changed\)/,
        Sicherung: /<BackupPage\b[^]*useUngespeichert\(draft\.changed\)/,
      };
      const entwurf = vonBasis[f] ?? /useEntwurf\(/;
      assert.match(q, entwurf, `${f}.tsx ohne useEntwurf`);
    }
    // Die Aufbewahrung des Papierkorbs steht seit #1197 auf DatenEinstellungen.
    for (const f of ['../einrichtung/Einrichtung.tsx']) assert.match(readFileSync(join(wb, f), 'utf8'), /<Speicherleiste\b/, f);
  });
});
