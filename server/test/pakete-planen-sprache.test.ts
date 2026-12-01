/**
 * Paket-Vorschau (#1278, #1774): Sprachpakete – eines je Sprache, übergangene Texte, ältere Ablago-Version, Update.
 * `abdeckung.gesamt` (alle deutschen Texte) prüft hilfe-pakete-planen.ts gegen den Stand und schreibt dafür „GESAMT“
 * (#1665): Sonst müsste jeder neue Sprachschlüssel diesen Test ändern.
 */
import { describe, it } from 'node:test';
import { dms, installiere, plane, pruefe, sprache } from './hilfe-pakete-planen';

describe('Paket-Vorschau: Sprachpaket', () => {
  const x = dms();

  it('neu', async () => {
    pruefe(await plane(x, sprache('sprache_fr', '0.290.13', {})), {
      sprache: {
        kennung: 'fr',
        gebietsschema: 'fr-FR',
        ablago: '0.290.13',
        maschinell: true,
        abdeckung: { vorhanden: 1, gesamt: 'GESAMT', prozent: 0 },
        uebergangen: 0,
        pakete: ['basis'],
      },
      probleme: [],
      hinweise: [],
    });
  });

  it('für die Sprache gibt es schon eines; übergangener Text, ältere Ablago-Version', async () => {
    await installiere(x, sprache('sprache_fr', '0.290.13', {}));
    pruefe(await plane(x, sprache('sprache_fr2', '0.203.0', { 'gibt.es.nicht': 'Rien' })), {
      sprache: {
        kennung: 'fr',
        gebietsschema: 'fr-FR',
        ablago: '0.203.0',
        maschinell: true,
        abdeckung: { vorhanden: 1, gesamt: 'GESAMT', prozent: 0 },
        uebergangen: 1,
        pakete: ['basis'],
      },
      probleme: ['Für die Sprache „fr“ ist schon das Sprachpaket „Français“ installiert. Entferne es zuerst.'],
      fehlercodes: ['sprache-schon-da'],
      hinweise: [
        'Ein Text passt nicht zu dieser Ablago-Version und wird übergangen; an seiner Stelle erscheint Englisch.',
        'Die Texte sind für Ablago 0.203.0 gemacht, diese Installation hat 0.290.13. Neuere Texte erscheinen auf Englisch.',
      ],
    });
  });

  it('Update desselben Sprachpakets', async () => {
    const p = sprache('sprache_fr', '0.290.13', {});
    pruefe(await plane(x, { ...p, 'manifest.yaml': p['manifest.yaml'].replace('version: 1.0.0', 'version: 1.0.1') }), {
      installiert: '1.0.0',
      update: true,
      sprache: {
        kennung: 'fr',
        gebietsschema: 'fr-FR',
        ablago: '0.290.13',
        maschinell: true,
        abdeckung: { vorhanden: 1, gesamt: 'GESAMT', prozent: 0 },
        uebergangen: 0,
        pakete: ['basis'],
      },
      probleme: [],
    });
  });
});
