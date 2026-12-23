/**
 * Ausführliche Suche der Werkbank (#2409): Einträge aus den Daten des Servers, Treffer je Gruppe und Bereich, Zeilen der
 * Liste. Gesucht wird in shared/src/werkbank-detailsuche.ts (eigene Tests).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { verstehe } from '../../shared/src/werkbank-detailsuche';
import type { WerkbankSucheDaten } from '../../shared/src/werkbank-suche';
import { detailEintraege } from '../src/werkbank/suche/detaileintraege';
import { detailtreffer, gruppenlisten } from '../src/werkbank/suche/detailtreffer';

const BEREICHE = ['benutzer', 'betrieb', 'pakete', 'postfaecher'].map((pfad) => ({ pfad, name: pfad }));
const DATEN: WerkbankSucheDaten = {
  benutzer: Array.from({ length: 200 }, (_, i) => ({
    id: `u${i}`,
    name: `Person ${i}`,
    email: `person${i}@example.org`,
    aktiv: true,
    verwaltet: false,
    rollen: [],
    abwesenheit: null,
  })),
  pakete: [
    {
      id: 'beispiel',
      name: 'Beispielpaket',
      abschnitte: [
        {
          titel: 'Verbindung',
          felder: [
            { name: 'Adresse', art: 'text', wert: 'http://192.0.2.20', hilfe: 'Wo der Dienst im Heimnetz läuft.' },
            { name: 'Schlüssel', art: 'geheim', wert: { gesetzt: true } },
          ],
        },
      ],
    },
  ],
  postfaecher: [
    {
      id: 'p1',
      name: 'Familie',
      aktiv: true,
      server: 'imap.example.org',
      port: 993,
      benutzer: 'familie@example.org',
      passwort: true,
      ordner: 'INBOX',
      abstand: 15,
    },
  ],
  einstellungen: { mail: { aktiv: false, server: 'smtp.example.org', port: 587, benutzer: '', passwort: true, absender: '' } },
};
const EINTRAEGE = detailEintraege({ bereiche: BEREICHE, daten: DATEN, typen: [], sichten: [] });
const HANDBUCH = [
  {
    welches: 'admin' as const,
    abschnitte: [
      { adresse: 'e-mail-versand/', titel: 'E-Mail-Versand', seite: 'E-Mail-Versand', istSeite: true, text: 'So verschickt Ablago Mails.' },
      { adresse: 'pakete/#heimnetz', titel: 'Dienste im Heimnetz', seite: 'Pakete', istSeite: false, text: 'Adresse eintragen.' },
    ],
  },
];
const suche = (s: string, bereich: string | null = null) =>
  detailtreffer(EINTRAEGE, HANDBUCH, s, verstehe(s, ['nicht', 'kommen', 'an']), bereich);

describe('Ausführliche Werkbank-Suche (#2409)', () => {
  it('„Eingeschaltet“ steht als Abschnitt mit seinem Wert da, daneben die übrigen Felder', () => {
    const [versand] = suche('versand').gruppen.einstellungen;
    assert.equal(versand.name, 'E-Mail-Versand');
    assert.equal(versand.aus, true);
    assert.equal(versand.ziel, '/werkbank/betrieb#mail');
    assert.ok(versand.felder.includes('Server') && !versand.felder.includes('Eingeschaltet'));
    assert.equal(versand.hilfe, 'werkbank.mail');
  });

  it('findet in der Erklärung und im Wert; Geheimnisse nur am Namen', () => {
    assert.equal(suche('heimnetz').gruppen.einstellungen[0].name, 'Adresse');
    assert.equal(suche('192.0.2.20').gruppen.einstellungen[0].wert, 'http://192.0.2.20');
    const [geheim] = suche('schlüssel beispielpaket').gruppen.einstellungen;
    assert.equal(geheim.geheim, true);
    assert.equal(geheim.wert, 'gesetzt');
    assert.equal(suche('gesetzt').anzahl, 0);
  });

  it('im Bereich nur das Eigene und seine Handbuchseiten, der Rest als Zahl', () => {
    const r = suche('mail', 'postfaecher');
    assert.ok(r.anzahl > 0 && r.ausserhalb > 0);
    assert.ok([...r.gruppen.einstellungen, ...r.gruppen.eintraege].every((x) => x.ziel?.startsWith('/werkbank/postfaecher')));
    assert.equal(r.gruppen.handbuch.length, 0);
    assert.equal(suche('heimnetz', 'pakete').gruppen.handbuch.length, 1);
  });

  it('Handbuch: Füllwörter allein treffen nichts, ein Satz als Überschrift steht zuerst', () => {
    const abschnitte = [
      { adresse: 'a/', titel: 'Andere Dateitypen', seite: 'Andere Dateitypen', istSeite: true, text: 'Mails kommen hier nicht an.' },
      { adresse: 'b/', titel: 'E-Mail-Versand', seite: 'E-Mail-Versand', istSeite: true, text: 'So richtest du ihn ein.' },
      { adresse: 'c/', titel: 'E-Mails kommen nicht an', seite: 'Hilfe', istSeite: false, text: 'Prüfe den Server.' },
      { adresse: 'd/', titel: 'Anlagen', seite: 'Anlagen', istSeite: true, text: 'Dateien anhängen.' },
    ];
    const s = 'mails kommen nicht an';
    const r = detailtreffer([], [{ welches: 'admin', abschnitte }], s, verstehe(s, ['nicht', 'kommen', 'an']), null);
    assert.deepEqual(
      r.gruppen.handbuch.map((x) => x.name),
      ['E-Mails kommen nicht an', 'E-Mail-Versand', 'Andere Dateitypen'],
    );
  });

  it('viele Treffer: zuerst fünf und „Alle … zeigen“, mit Filter höchstens hundert Zeilen', () => {
    const r = suche('abwesenheit');
    assert.equal(r.gruppen.einstellungen.length, 200);
    const [kurz] = gruppenlisten(r, 'alles');
    assert.equal(kurz.zeilen.length, 6);
    assert.deepEqual(kurz.zeilen.at(-1), { art: 'mehr', gruppe: 'einstellungen', anzahl: 200 });
    assert.equal(gruppenlisten(r, 'einstellungen')[0].zeilen.length, 100);
    assert.deepEqual(gruppenlisten(r, 'handbuch'), []);
  });
});
