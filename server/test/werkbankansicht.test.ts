/** Ansicht der Werkbank (#281, #987, #1957): fünf Stufen, Abweichungen, Reihenfolge der Leiste für alle, Speichern. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  navigationOrder,
  parseLocation,
  phoneAreasHref,
  phoneBack,
  storedOrder,
  viewFrom,
  type PhoneStep,
} from '@basis-app/workbench/areas';
import {
  abschnittUmleitung,
  ANBIETER_RECHT,
  anbieterSeite,
  anzahlInVorlage,
  bereichWeg,
  darfPaketseite,
  darfSeite,
  LEISTEN_BEREICHE,
  bereichPasst,
  BEREICHE,
  bereichName,
  fuerAlle,
  GRUPPEN,
  GRUPPEN_VORGABE,
  hatMitte,
  inVorlage,
  liesAnsicht,
  OHNE_EINSTELLUNG,
  STUFEN,
  vorlageFuer,
  wartungsPlakette,
  werkbankEbene,
  werkbankUmleitung,
  HANDY_SCHWERPUNKT,
  HANDY_BEQUEMER,
  einDatentraeger,
  kennung,
  LISTE,
  alsSicht,
  ausSicht,
  type Vorlage,
  type WerkbankAnsicht,
} from '../../shared/src/werkbankansicht';
import { NUTZUNGEN, vorlageZurNutzung } from '../../shared/src/einrichtungsplan';
import { EINGEBAUTE_ANBIETER } from '../../shared/src/leistungen';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { speicherRepo } from '../src/repo/speicher';

/** What `@basis-app/workbench` answers for Ablago's list and for what Ablago stores (German names). */
const order = (a: WerkbankAnsicht) => navigationOrder(LISTE, alsSicht(a));
const gruppenFolge = (a: WerkbankAnsicht) => order(a).groups;
const bereicheIn = (a: WerkbankAnsicht, g: string) => order(a).areas[g];
const ansichtAus = (vorlage: Vorlage, an: Iterable<string>) => ausSicht(viewFrom(LISTE, vorlage, an));
const ordnungAus = (groups: readonly string[], folge: Record<string, readonly string[]>) =>
  storedOrder(LISTE, navigationOrder(LISTE, { groups, order: folge }));

const ICH = { id: 'admin-1', email: 'admin@example.org' };

/** Weg zurück am Handy (#1204), aus der Liste der Bereiche. */
const zurueck = (bereich: string, schritt: PhoneStep) => phoneBack(LISTE, kennung(bereich), schritt);

describe('Werkbank-Ansicht: Regeln', () => {
  it('fünf Stufen (#987): jede enthält die vorige, Einsteiger ist schlank, Alles alles', () => {
    const je = STUFEN.map((v) => BEREICHE.filter((b) => inVorlage(v, b.pfad)).map((b) => b.pfad));
    for (let i = 1; i < je.length; i++)
      assert.ok(
        je[i - 1].every((p) => je[i].includes(p)),
        `${STUFEN[i]} enthält ${STUFEN[i - 1]}`,
      );
    const [e, h, s, b] = je;
    assert.deepEqual(e, ['benutzer', 'pakete', 'demodaten', 'sicherung', 'papierkorb']);
    assert.ok(
      h.includes('automatisierungen') &&
        h.includes('texterkennung') &&
        h.includes('protokoll') &&
        h.includes('anmeldeschutz') &&
        !h.includes('nummernkreise'),
    );
    assert.deepEqual(
      s.filter((p) => !h.includes(p)),
      ['aufbewahrung', 'nummernkreise', 'auskuenfte', 'loeschkonzept', 'loeschprotokoll'],
    );
    assert.deepEqual(
      b.filter((p) => !s.includes(p)),
      ['rundgaenge', 'designs'],
    );
    assert.deepEqual(
      BEREICHE.filter((x) => !inVorlage('organisation', x.pfad)).map((x) => x.pfad),
      ['anbindung'],
    );
    assert.equal(BEREICHE.filter((x) => inVorlage('alles', x.pfad)).length, BEREICHE.length);
    // Anzahl der Einträge in der Leiste samt Übersicht – so im Handbuch und im Rauchtest. Seit #1570 ohne „Suche und
    // Volltext“ (steht unter Pakete → Von Ablago mitgeliefert), seit #2305 und #2308 Benutzer und Sprache je eine Seite.
    assert.deepEqual(STUFEN.map(anzahlInVorlage), [6, 29, 34, 36, 37]);
    assert.deepEqual(BEREICHE.find((x) => x.pfad === 'stempel')?.in, ['haushalt', 'selbstaendig', 'organisation']);
  });

  it('Übersicht ist immer da; Abweichungen von der Vorlage zählen', () => {
    const a = { vorlage: 'einsteiger' as const, ein: ['protokoll'], aus: ['papierkorb'] };
    assert.equal(fuerAlle(a, 'uebersicht'), true);
    assert.equal(fuerAlle(a, 'protokoll'), true);
    assert.equal(fuerAlle(a, 'papierkorb'), false);
    assert.equal(fuerAlle(a, 'anbindung'), false);
  });

  it('ansichtAus speichert nur Abweichungen', () => {
    const an = BEREICHE.filter((b) => inVorlage('haushalt', b.pfad))
      .map((b) => b.pfad)
      .filter((p) => p !== 'vollexport');
    assert.deepEqual(ansichtAus('haushalt', [...an, 'anbindung']), { vorlage: 'haushalt', ein: ['anbindung'], aus: ['vollexport'] });
  });

  it('liest nur bekannte Bereiche und gültige Vorlagen', () => {
    assert.equal(liesAnsicht(null), null);
    assert.deepEqual(liesAnsicht({ vorlage: 'quatsch', ein: ['anbindung', 'gibtsnicht', 'anbindung', 3], aus: 'x' }), {
      vorlage: 'alles',
      ein: ['anbindung'],
      aus: [],
    });
    for (const v of STUFEN) assert.equal(liesAnsicht({ vorlage: v, ein: [], aus: [] })?.vorlage, v);
  });

  it('Vorgabe zur Nutzung (#1032, #987): privat Einsteiger, beruflich Selbständig', () => {
    assert.equal(vorlageFuer({ beruflich: false }), 'einsteiger');
    assert.equal(vorlageFuer({ beruflich: true }), 'selbstaendig');
    // Im Assistenten (#2414): nur beruflich → Betrieb; ohne Antwort zählt das Merkmal.
    assert.deepEqual(
      [...NUTZUNGEN, null].map((n) => vorlageZurNutzung(n)),
      ['einsteiger', 'organisation', 'selbstaendig', 'einsteiger'],
    );
    assert.equal(vorlageZurNutzung(undefined, true), 'selbstaendig');
  });
});

describe('Werkbank-Ansicht: Reihenfolge der Leiste für alle (#1957)', () => {
  it('ohne Einstellung wie mitgeliefert', () => {
    assert.deepEqual(gruppenFolge(OHNE_EINSTELLUNG), [...GRUPPEN_VORGABE]);
    assert.deepEqual(
      bereicheIn(OHNE_EINSTELLUNG, 'ablage'),
      LEISTEN_BEREICHE.filter((b) => b.gruppe === 'ablage').map((b) => b.pfad),
    );
    assert.deepEqual(ordnungAus(GRUPPEN_VORGABE, {}), {}, 'nichts zu speichern');
  });

  it('Gruppen umsortiert, Bereiche nur innerhalb ihrer Gruppe', () => {
    const a = liesAnsicht({
      vorlage: 'alles',
      ein: [],
      aus: [],
      gruppen: ['ablage', 'benutzer'],
      // „benutzer“ gehört nicht zu „Ablage aufbauen“ und fällt weg; fehlende kommen wie mitgeliefert ans Ende.
      folge: { ablage: ['demodaten', 'pakete', 'benutzer', 'gibtsnicht'] },
    })!;
    const gruppen = gruppenFolge(a);
    assert.deepEqual(gruppen.slice(0, 2), ['ablage', 'benutzer']);
    assert.deepEqual([...gruppen].sort(), [...GRUPPEN_VORGABE].sort(), 'jede Gruppe genau einmal');
    const ablage = bereicheIn(a, 'ablage');
    assert.deepEqual(ablage.slice(0, 2), ['demodaten', 'pakete']);
    assert.ok(!ablage.includes('benutzer'));
    assert.deepEqual([...ablage].sort(), [...bereicheIn(OHNE_EINSTELLUNG, 'ablage')].sort(), 'Zusammensetzung bleibt');
    assert.deepEqual(bereicheIn(a, 'benutzer'), bereicheIn(OHNE_EINSTELLUNG, 'benutzer'), 'andere Gruppen unverändert');
    // Rang: Gruppe für Gruppe, so sortieren Leiste und Handy.
    const alle = gruppen.flatMap((g) => bereicheIn(a, g));
    const rang = (pfad: string) => alle.indexOf(pfad);
    assert.ok(rang('demodaten') < rang('pakete'));
    assert.ok(rang('pakete') < rang('benutzer'));
  });

  it('gespeichert wird nur, was abweicht; alte Kennungen werden umgeschrieben', () => {
    const vorgabe = bereicheIn(OHNE_EINSTELLUNG, 'post');
    assert.deepEqual(ordnungAus(GRUPPEN_VORGABE, { post: vorgabe }), {});
    const a = liesAnsicht({ vorlage: 'haushalt', ein: [], aus: [], gruppen: GRUPPEN_VORGABE, folge: { post: vorgabe } })!;
    assert.equal(a.gruppen, undefined);
    assert.equal(a.folge, undefined);
    // Umgezogene Bereiche (#1570) stehen nicht in der Leiste und haben keinen Platz in der Reihenfolge.
    assert.ok(!bereicheIn(OHNE_EINSTELLUNG, 'post').includes('texterkennung'));
    assert.deepEqual(liesAnsicht({ vorlage: 'alles', ein: [], aus: [], folge: { wartung: ['speicherplatz'] } })!.folge, undefined);
  });
});

describe('Werkbank-Ansicht: Dienst', () => {
  const neu = () => new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });

  it('ohne Einstellung bleibt alles sichtbar', async () => {
    const s = await neu().werkbank.werkbankAnsicht();
    assert.deepEqual(s.installation, OHNE_EINSTELLUNG);
    assert.equal(s.eingestellt, false);
    assert.ok(!('eigene' in s), 'keine eigene Auswahl mehr (#1957)');
  });

  it('Installation samt Reihenfolge gilt für alle (#1957)', async () => {
    const d = neu();
    await d.werkbank.setzeWerkbankAnsicht(ICH, {
      installation: { vorlage: 'haushalt', ein: [], aus: [], gruppen: ['ablage'], folge: { ablage: ['demodaten'] } },
      eigene: { ein: ['protokoll'], vorlage: 'alles' },
    });
    const s = await d.werkbank.werkbankAnsicht();
    assert.equal(s.eingestellt, true);
    assert.equal(s.installation.vorlage, 'haushalt');
    assert.equal(gruppenFolge(s.installation)[0], 'ablage');
    assert.equal(bereicheIn(s.installation, 'ablage')[0], 'demodaten');
    // „eigene“ von älteren Oberflächen wird nicht mehr gespeichert.
    assert.equal(fuerAlle(s.installation, 'protokoll'), true, 'Protokoll steckt ohnehin in Haushalt');
    assert.equal(fuerAlle(s.installation, 'anbindung'), false);
  });

  it('lehnt Unbrauchbares ab', async () => {
    await assert.rejects(
      neu().werkbank.setzeWerkbankAnsicht(ICH, { installation: 'haushalt' }),
      (e: unknown) => e instanceof Fachfehler && e.status === 422,
    );
  });
});

describe('Werkbank: mittlere Spalte für Sammlungen zum Anlegen und Bearbeiten (#366, #990)', () => {
  it('Sammlungen behalten die Mitte, Seiten sind zweiteilig', () => {
    for (const b of [
      'typen',
      'sichten',
      'benutzer',
      'pakete',
      'postfaecher',
      'papierkorb',
      'protokoll',
      'automatisierungen',
      'auskuenfte',
      'stempel',
    ])
      assert.ok(hatMitte(b), b);
    for (const b of [
      'betrieb',
      'grenzen',
      'verschluesselung',
      'texterkennung',
      'wartung',
      'sicherung',
      'systemzustand',
      'anbindung',
      'eingangsordner',
      'anmeldeschutz',
      'aufbewahrung',
      'vollexport',
      'ansicht',
      'webdav',
      'region',
      'loeschkonzept',
    ])
      assert.ok(!hatMitte(b), b);
    // Jeder Bereich der Leiste ist eingeordnet; neue Bereiche sind ohne Zutun zweiteilig.
    assert.ok(BEREICHE.every((b) => typeof hatMitte(b.pfad) === 'boolean'));
  });

  it('am Handy keine leere Zwischenstufe', () => {
    assert.equal(werkbankEbene('systemzustand'), 'mappe');
    assert.equal(zurueck('systemzustand', 'page')?.href, '/werkbank?bereiche');
    assert.equal(werkbankEbene('typen'), 'liste');
    assert.equal(werkbankEbene('typen', 'x'), 'mappe');
    assert.deepEqual(zurueck('typen', 'page'), { kind: 'list', href: '/werkbank/typen' });
    // Pakete: ohne Auswahl die Liste (Katalog abrufen, installierte Pakete), mit Installations-Link rechts.
    assert.equal(werkbankEbene('pakete'), 'liste');
    assert.equal(werkbankEbene('pakete', undefined, true), 'mappe');
    assert.equal(werkbankEbene('systemzustand', undefined, true), 'mappe');
  });

  it('Werkbank am Handy (#1292): „Am Rechner oder Tablet bequemer“ nur auf Seiten zum Aufbauen, nie im Schwerpunkt', () => {
    for (const p of HANDY_BEQUEMER) {
      assert.ok(
        BEREICHE.some((b) => b.pfad === p),
        p,
      );
      assert.equal(LISTE.get(p)?.onTheGo, undefined, `${p} steht im Schwerpunkt und wäre am Handy „bequemer am Rechner“`);
      assert.ok(LISTE.get(p)?.easierOnDesk, p);
    }
    // Pakete installieren muss am Handy gehen (#1291), die Übersicht und Einstellungen wie die Region sind nicht mühsam.
    for (const p of ['pakete', 'benutzer', 'region']) assert.equal(LISTE.get(p)?.easierOnDesk, false, p);
  });

  it('Werkbank am Handy (#1204): Schwerpunkt vorn, Weg zurück zur Gruppe, zu den Bereichen oder zur Liste', () => {
    // Die Handgriffe aus #1291 – alle sind Bereiche der Leiste (oder die Übersicht), keiner doppelt.
    assert.equal(HANDY_SCHWERPUNKT[0], 'uebersicht');
    assert.equal(new Set(HANDY_SCHWERPUNKT).size, HANDY_SCHWERPUNKT.length);
    for (const p of HANDY_SCHWERPUNKT.slice(1))
      assert.ok(
        BEREICHE.some((b) => b.pfad === p),
        p,
      );
    assert.deepEqual(LISTE.onTheGo(), HANDY_SCHWERPUNKT.map(kennung));
    // Übersicht: kein Weg zurück (dort geht es nach vorn in die Bereiche).
    assert.equal(zurueck('uebersicht', 'list'), null);
    // Schwerpunkt: zu den Bereichen oben – als Liste (Benutzer) und als Seite (Sicherung).
    assert.deepEqual(zurueck('benutzer', 'list'), { kind: 'areas', href: '/werkbank?bereiche' });
    assert.deepEqual(zurueck('sicherung', 'page'), { kind: 'areas', href: '/werkbank?bereiche' });
    // Übrige Bereiche: zu ihrer Gruppe, als Liste (Mappentypen) und als Seite (Region).
    assert.deepEqual(zurueck('typen', 'list'), { kind: 'group', href: '/werkbank?bereiche=ablage', group: 'ablage' });
    assert.deepEqual(zurueck('region', 'page'), { kind: 'group', href: '/werkbank?bereiche=einstellungen', group: 'einstellungen' });
    // Ein Eintrag (rechts) zur Liste, auch im Schwerpunkt; Seiten ohne Gruppe (Werkbank anpassen) zu den Bereichen.
    assert.deepEqual(zurueck('benutzer', 'page'), { kind: 'list', href: '/werkbank/benutzer' });
    assert.deepEqual(zurueck('ansicht', 'page'), { kind: 'areas', href: '/werkbank?bereiche' });
    assert.equal(phoneAreasHref(LISTE, 'post'), '/werkbank?bereiche=post');
    assert.equal(parseLocation(LISTE, '/werkbank', '?bereiche=post').group, 'post');
    assert.equal(parseLocation(LISTE, '/werkbank', '?bereiche').group, null);
    assert.equal(parseLocation(LISTE, '/werkbank', '?bereiche=gibtsnicht').group, null);
  });

  it('Stempel (#990): Vorlagen in der Mitte, alte Links führen auf die Vorlage rechts', () => {
    assert.ok(hatMitte('stempel'));
    assert.equal(werkbankEbene('stempel'), 'liste');
    assert.equal(werkbankEbene('stempel', 'kopie'), 'mappe');
    assert.deepEqual(zurueck('stempel', 'page'), { kind: 'list', href: '/werkbank/stempel' });
    // Früher klappte ?offen=… die Vorlage rechts auf; jetzt steht sie unter /werkbank/stempel/:id.
    assert.equal(werkbankUmleitung('stempel', undefined, '?offen=kopie'), '/werkbank/stempel/kopie');
    assert.equal(werkbankUmleitung('stempel', undefined, '?offen=a%20b'), '/werkbank/stempel/a%20b');
    assert.equal(werkbankUmleitung('stempel', 'kopie'), null, '/werkbank/stempel/:id gilt direkt');
    // #1603: „Daten sichern → Einstellungen“ aufgelöst – die Aufbewahrung im Papierkorb, der eigene Export
    // seit #2305 unter Einstellungen → Benutzer.
    assert.equal(werkbankUmleitung('daten'), '/werkbank/papierkorb#aufbewahrung');
    assert.equal(abschnittUmleitung('daten', 'papierkorb'), '/werkbank/papierkorb#aufbewahrung');
    assert.equal(abschnittUmleitung('daten', 'benutzer-duerfen'), '/werkbank/benutzerregeln#benutzer-duerfen');
    assert.equal(werkbankUmleitung('stempel'), null);
    assert.equal(werkbankUmleitung('stempel', undefined, '?x=1'), null);
  });

  it('alte Direktlinks führen auf die Seite', () => {
    // Lange Datenbankzugriffe stehen seit #725 im Systemzustand.
    assert.equal(werkbankUmleitung('anbindung', '42'), '/werkbank/systemzustand?offen=42#datenbank');
    assert.equal(werkbankUmleitung('region', 'irgendwas'), '/werkbank/region');
    assert.equal(werkbankUmleitung('anbindung'), null);
    assert.equal(werkbankUmleitung('typen', 'abc'), null);
  });

  it('#407: „Wartung und Fehlersuche → Datenbank“ ist umgezogen nach „Einstellungen → Datenbank-Anbindung“', () => {
    assert.ok(!BEREICHE.some((b) => b.pfad === 'datenbank'));
    assert.equal(BEREICHE.find((b) => b.pfad === 'anbindung')?.gruppe, 'einstellungen');
    assert.equal(werkbankUmleitung('datenbank'), '/werkbank/anbindung');
    assert.equal(werkbankUmleitung('datenbank', undefined, '?offen=7'), '/werkbank/anbindung?offen=7');
    assert.equal(
      werkbankUmleitung('datenbank', '42'),
      '/werkbank/systemzustand?offen=42#datenbank',
      'alter Direktlink auf einen langen Zugriff',
    );
    // Gespeicherte Ansichten übernehmen die neue Kennung.
    // Die frühere Seite „Lasttest-Daten“ (#1919) fällt aus gespeicherten Ansichten heraus.
    assert.deepEqual(liesAnsicht({ vorlage: 'haushalt', ein: ['datenbank', 'demo'], aus: [] }), {
      vorlage: 'haushalt',
      ein: ['anbindung'],
      aus: [],
    });
  });

  it('#2305, #2308: Benutzer und Sprache an einer Stelle, alte Adressen führen auf den Abschnitt', () => {
    assert.equal(werkbankUmleitung('benutzerprofile'), '/werkbank/benutzerregeln#profil');
    assert.equal(werkbankUmleitung('sprachen'), '/werkbank/region#sprachen');
    assert.equal(bereichWeg('sprachen'), '/werkbank/region#sprachen');
    assert.equal(abschnittUmleitung('benutzer', 'aufgaben-empfaenger'), '/werkbank/benutzerregeln#aufgaben-empfaenger');
    assert.equal(abschnittUmleitung('benutzer', 'benutzer-duerfen'), '/werkbank/benutzerregeln#benutzer-duerfen');
    assert.equal(abschnittUmleitung('anmeldeschutz', 'anmeldeart'), '/werkbank/benutzerregeln#anmeldeart');
    assert.equal(abschnittUmleitung('benutzerprofile', 'profilbilder'), '/werkbank/benutzerregeln#profil');
    // Die Seite und die Sprachen stehen beide ab Haushalt da (#2413).
    assert.ok(!inVorlage('einsteiger', 'region') && inVorlage('haushalt', 'region') && inVorlage('haushalt', 'sprachen'));
  });

  it('#417: Anmeldeschutz steht unter Einstellungen', () => {
    const b = BEREICHE.find((x) => x.pfad === 'anmeldeschutz');
    assert.equal(b?.gruppe, 'einstellungen');
    assert.equal(werkbankUmleitung('anmeldeschutz'), null, 'Pfad bleibt, alte Links gelten weiter');
  });

  it('#354, #717, #725, #1170, #1184, #1947: Gruppen nach Aufgaben, je etwa 7 Bereiche, oben das Häufigste', () => {
    // #1947: Benutzer und Sicherheit zuerst, die Pakete am Ende von „Ablage aufbauen“ – oben steht, was man nach der
    // Einrichtung am häufigsten braucht.
    assert.deepEqual(Object.values(GRUPPEN), [
      'Benutzer und Sicherheit',
      'Ablage aufbauen',
      'Datenschutz',
      'Post und Eingänge',
      'Daten sichern',
      'Einstellungen',
      'Wartung und Fehlersuche',
    ]);
    // Nur, was in der Leiste steht: Teile anderer Seiten (#2305, #2308) zählen nicht mit.
    const je = (g: string) => LEISTEN_BEREICHE.filter((x) => x.gruppe === g).map((x) => x.pfad);
    // Nutzung (#1032) steht seit #1170 auf „Eigene Organisation“ unter Einstellungen.
    assert.deepEqual(je('ablage'), [
      'typen',
      'sichten',
      'nummernkreise',
      'automatisierungen',
      'ablaufvorlagen',
      'rundgaenge',
      'tipps',
      'pakete',
      'demodaten',
    ]);
    assert.deepEqual(je('benutzer'), ['benutzer', 'verschluesselung', 'aufbewahrung', 'stempel']);
    assert.deepEqual(je('datenschutz'), ['auskuenfte', 'loeschkonzept', 'loeschprotokoll']);
    assert.deepEqual(je('post'), ['postfaecher', 'eingangsordner', 'webdav', 'woerter']);
    assert.deepEqual(je('sichern'), ['sicherung', 'vollexport', 'papierkorb']);
    assert.deepEqual(je('einstellungen'), [
      'betrieb',
      'grenzen',
      'region',
      'organisation',
      'benutzerregeln',
      'anmeldeschutz',
      'designs',
      'anbindung',
    ]);
    assert.deepEqual(je('wartung'), ['systemzustand', 'protokoll', 'fehlermeldungen', 'wartung', 'aufgaben']);
    // 7 ± 2: Einstellungen hat acht, „Ablage aufbauen“ mit der Beispiel-Ablage (#988)
    // neun – Einsteiger sehen davon nur wenige (Pakete und Beispiel-Ablage, E-Mail und Adresse, Grenzen, Region).
    for (const g of Object.keys(GRUPPEN)) assert.ok(je(g).length <= (g === 'ablage' ? 9 : 8), g);
    assert.equal(bereichName('texterkennung'), 'Text aus PDF und Texterkennung');
    assert.equal(bereichName('aufbewahrung'), 'Aufbewahrung abgelaufen');
    // Übersicht zum Weitergeben unter Wartung (#2305), Kennung bleibt „aufgaben“.
    assert.equal(bereichName('aufgaben'), 'Benutzer-Aufgaben');
    assert.equal(bereichName('uebersicht'), 'Übersicht');
    // Jeder Bereich hat Name und „wann“ aus der Sprachdatei.
    for (const b of BEREICHE) assert.ok(b.name && !b.name.startsWith('werkbank.') && b.wann && !b.wann.startsWith('werkbank.'), b.pfad);
    // Gespeicherte Auswahl bestehender Installationen bleibt gültig (es werden nur Bereiche gespeichert).
    const alt = { vorlage: 'haushalt', ein: ['nummernkreise', 'protokoll', 'anmeldeschutz'], aus: ['aufgaben', 'papierkorb'] };
    assert.deepEqual(liesAnsicht(alt), alt);
    for (const p of ['aufgaben', 'verschluesselung', 'papierkorb', 'webdav']) assert.equal(werkbankUmleitung(p), null, p);
    // Haushalt (#987): was er vorher zeigte, dazu der frühere Expertenmodus und Post, Protokoll, Wartung.
    assert.deepEqual(
      BEREICHE.filter((b) => inVorlage('haushalt', b.pfad))
        .map((b) => b.pfad)
        .sort(),
      [
        'ablaufvorlagen',
        'anmeldeschutz',
        'aufgaben',
        'automatisierungen',
        'benutzer',
        'benutzerprofile',
        'benutzerregeln',
        'betrieb',
        'demodaten',
        'eingangsordner',
        'fehlermeldungen',
        'grenzen',
        'organisation',
        'pakete',
        'papierkorb',
        'postfaecher',
        'protokoll',
        'region',
        'sicherung',
        'sichten',
        'sprachen',
        'stempel',
        'systemzustand',
        'texterkennung',
        'tipps',
        'typen',
        'verschluesselung',
        'vollexport',
        'wartung',
        'webdav',
        'woerter',
      ],
    );
  });

  it('#1170: Nutzung und Eigene Organisation auf einer Seite unter Einstellungen, alte Adresse leitet um', () => {
    assert.equal(
      BEREICHE.some((x) => x.pfad === 'nutzung'),
      false,
      'kein eigener Bereich mehr',
    );
    const b = BEREICHE.find((x) => x.pfad === 'organisation');
    assert.equal(b?.gruppe, 'einstellungen');
    assert.equal(b?.ab, 'haushalt', 'der Haken „beruflich“ ist auch im Haushalt erreichbar');
    assert.equal(werkbankUmleitung('nutzung'), '/werkbank/organisation#nutzung');
    assert.deepEqual(liesAnsicht({ vorlage: 'haushalt', ein: ['nutzung'], aus: [] }), {
      vorlage: 'haushalt',
      ein: ['organisation'],
      aus: [],
    });
  });

  it('#1183: Vorgaben der Auskünfte auf „Eigene Organisation“, der alte Weg leitet um', () => {
    assert.equal(werkbankUmleitung('auskuenfte', 'einstellungen'), '/werkbank/organisation#auskunft-vorgaben');
    assert.equal(werkbankUmleitung('auskuenfte', 'neu'), null);
  });

  it('#668, #1184: Auskünfte, Löschkonzept und Löschprotokoll in der Gruppe „Datenschutz“, alte Adressen leiten um', () => {
    for (const pfad of ['auskuenfte', 'loeschkonzept', 'loeschprotokoll']) {
      const b = BEREICHE.find((x) => x.pfad === pfad);
      assert.equal(b?.gruppe, 'datenschutz');
      assert.equal(GRUPPEN[b!.gruppe], 'Datenschutz');
      assert.equal(b?.ab, 'selbstaendig', 'ab Selbständig (#987)');
    }
    assert.equal(werkbankUmleitung('datenschutz'), '/werkbank/auskuenfte', 'alte Links führen zu den Auskünften');
    assert.equal(
      abschnittUmleitung('loeschkonzept', 'loeschprotokoll'),
      '/werkbank/loeschprotokoll',
      'früherer Abschnitt des Löschkonzepts',
    );
    assert.equal(abschnittUmleitung('loeschkonzept', 'personendaten'), null);
    // #1190: „Neue PDFs automatisch verkleinern“ stand beim Speicherplatz im Systemzustand, seit #1570 bei „PDF bearbeiten“.
    assert.equal(abschnittUmleitung('texterkennung', 'automatisch-verkleinern'), '/werkbank/pakete/ablago.pdf#automatisch-verkleinern');
    assert.equal(abschnittUmleitung('texterkennung', 'warteschlange'), null);
    // #1319: Datenschutz nur an der Stufe – ab Selbständig, sonst nur mit eigener Einblendung; das Merkmal zählt nicht.
    assert.equal(inVorlage('haushalt', 'auskuenfte'), false);
    assert.equal(inVorlage('selbstaendig', 'auskuenfte'), true);
    assert.equal(fuerAlle({ vorlage: 'haushalt', ein: ['auskuenfte'], aus: [] }, 'auskuenfte'), true);
    assert.equal(fuerAlle({ vorlage: 'selbstaendig', ein: [], aus: ['auskuenfte'] }, 'auskuenfte'), false);
    assert.deepEqual(liesAnsicht({ vorlage: 'haushalt', ein: ['datenschutz'], aus: [] }), {
      vorlage: 'haushalt',
      ein: ['auskuenfte'],
      aus: [],
    });
    // Verschlüsselung bleibt unter Benutzer und Sicherheit, WebDAV unter Post und Eingänge.
    assert.equal(BEREICHE.find((x) => x.pfad === 'verschluesselung')?.gruppe, 'benutzer');
    assert.equal(BEREICHE.find((x) => x.pfad === 'webdav')?.gruppe, 'post');
  });

  it('#408: „Speicherplatz“ heißt „Systemzustand“ und steht unter Wartung und Fehlersuche', () => {
    assert.ok(!BEREICHE.some((b) => b.pfad === 'speicherplatz'));
    const b = BEREICHE.find((x) => x.pfad === 'systemzustand');
    assert.equal(b?.gruppe, 'wartung');
    assert.equal(b?.name, 'Systemzustand');
    assert.ok(inVorlage('haushalt', 'systemzustand'), 'wie bisher schon im Haushalt');
    assert.ok(!hatMitte('systemzustand'));
    assert.equal(werkbankUmleitung('speicherplatz'), '/werkbank/systemzustand');
    assert.equal(werkbankUmleitung('speicherplatz', 'x'), '/werkbank/systemzustand');
    assert.deepEqual(liesAnsicht({ vorlage: 'haushalt', ein: [], aus: ['speicherplatz'] }), {
      vorlage: 'haushalt',
      ein: [],
      aus: ['systemzustand'],
    });
  });

  it('Plakette Wartungsmodus: angekündigt, dann an', () => {
    const jetzt = Date.parse('2026-11-01T01:25:00Z');
    assert.equal(wartungsPlakette('aus', null, jetzt), undefined);
    assert.equal(wartungsPlakette('angekuendigt', '2026-11-01T01:33:00Z', jetzt), 'angekündigt');
    assert.equal(wartungsPlakette('angekuendigt', '2026-11-01T01:20:00Z', jetzt), 'an', 'Zeitpunkt erreicht');
    assert.equal(wartungsPlakette('aktiv', '2026-11-01T01:20:00Z', jetzt), 'an');
  });
});

describe('Speicherplatz: ein Balken für einen Datenträger (#366)', () => {
  it('nur wenn alle Ordner gemessen sind und auf demselben Gerät liegen', () => {
    const o = (geraet: string | null, gesamt: number | null = 100) => ({ geraet, gesamt });
    assert.ok(einDatentraeger([o('8:1'), o('8:1'), o('8:1')]));
    assert.ok(!einDatentraeger([o('8:1'), o('8:2'), o('8:1')]));
    assert.ok(!einDatentraeger([o('8:1'), o('8:1', null)]), 'ein Ordner nicht messbar');
    assert.ok(!einDatentraeger([o(null), o(null)]), 'Gerät unbekannt');
    assert.ok(!einDatentraeger([o('8:1')]), 'nur ein Ordner');
  });
});

describe('Werkbank neu geordnet (#717, #725)', () => {
  it('alte Bereiche leiten auf den neuen Ort weiter, samt Abschnitt', () => {
    assert.equal(werkbankUmleitung('darfweg'), '/werkbank/aufbewahrung');
    assert.equal(werkbankUmleitung('suche'), '/werkbank/pakete/ablago.text#suche');
    assert.equal(werkbankUmleitung('wiederherstellung'), '/werkbank/sicherung#wiederherstellen');
    assert.equal(werkbankUmleitung('technik'), '/werkbank/systemzustand#version');
    assert.equal(werkbankUmleitung('wartungsmodus'), '/werkbank/wartung#wartungsmodus');
    for (const p of ['darfweg', 'suche', 'wiederherstellung', 'technik', 'wartungsmodus'])
      assert.ok(!BEREICHE.some((b) => b.pfad === p), p);
  });

  it('gespeicherte Ansichten übernehmen die neuen Kennungen, zusammengelegte erben die weiteste Sichtbarkeit', () => {
    assert.deepEqual(
      liesAnsicht({ vorlage: 'haushalt', ein: ['darfweg', 'wartungsmodus', 'wartung'], aus: ['technik', 'wiederherstellung'] }),
      { vorlage: 'haushalt', ein: ['aufbewahrung', 'wartung'], aus: ['systemzustand', 'sicherung'] },
    );
    // Seit #987 ab Haushalt (vorher dort Expertenmodus bzw. nur im Betrieb).
    assert.equal(BEREICHE.find((b) => b.pfad === 'texterkennung')!.ab, 'haushalt');
    assert.equal(BEREICHE.find((b) => b.pfad === 'wartung')!.ab, 'haushalt');
  });

  it('die Werkbank-Suche findet Bereiche unter neuem und altem Namen', () => {
    const finde = (s: string) => BEREICHE.filter((b) => bereichPasst(b.pfad, s)).map((b) => b.pfad);
    assert.ok(finde('darf weg').includes('aufbewahrung'));
    assert.ok(finde('Aufbewahrung abgelaufen').includes('aufbewahrung'));
    assert.ok(finde('technik').includes('systemzustand'));
    assert.ok(finde('wiederherstellen').includes('sicherung'));
    // Gleichbedeutende Wörter haben seit #992 einen eigenen Bereich.
    assert.ok(finde('gleichbedeutende').includes('woerter'));
    assert.ok(finde('Synonyme').includes('woerter'));
    assert.ok(finde('wartungsmodus').includes('wartung'));
    assert.ok(finde('STEMPEL').includes('stempel'));
    // Notfallblatt (#993): nur noch unter Verschlüsselung.
    assert.ok(finde('Notfallblatt').includes('verschluesselung'));
    assert.ok(!finde('Notfallblatt').includes('sicherung'));
    assert.ok(finde('notfallcode').includes('verschluesselung'));
    assert.equal(finde('').length, BEREICHE.length);
  });
});

describe('Umzug unter Pakete → Von Ablago mitgeliefert (#1570)', () => {
  it('„Suche und Volltext“ verlässt die Leiste; Kennung und Verwaltungsrecht bleiben', () => {
    assert.ok(
      BEREICHE.some((b) => b.pfad === 'texterkennung'),
      'Recht an Personen bleibt gültig',
    );
    assert.ok(!LEISTEN_BEREICHE.some((b) => b.pfad === 'texterkennung'));
    assert.deepEqual(
      BEREICHE.filter((b) => !b.leiste)
        .map((b) => b.pfad)
        .sort(),
      ['benutzerprofile', 'sprachen', 'texterkennung'],
    );
    assert.equal(bereichWeg('texterkennung'), '/werkbank/pakete/ablago.text');
    assert.equal(bereichWeg('pakete'), '/werkbank/pakete');
    assert.equal(bereichWeg('uebersicht'), '/werkbank');
    // Gespeicherte Ansichten mit dem alten Bereich bleiben lesbar; Speichern nimmt ihn nicht mehr auf.
    assert.deepEqual(liesAnsicht({ vorlage: 'einsteiger', ein: ['texterkennung'], aus: [] })?.ein, ['texterkennung']);
    assert.ok(!ansichtAus('einsteiger', ['texterkennung', 'pakete']).ein.includes('texterkennung'));
    assert.ok(!ansichtAus('haushalt', []).aus.includes('texterkennung'));
  });

  it('alte Adressen führen auf die Seite des mitgelieferten Teils, samt Suche und Sprungmarke', () => {
    assert.equal(werkbankUmleitung('texterkennung'), '/werkbank/pakete/ablago.text?reiter=einstellungen');
    assert.equal(werkbankUmleitung('texterkennung', undefined, '?x=1', 'warteschlange'), '/werkbank/pakete/ablago.text?x=1#warteschlange');
    assert.equal(werkbankUmleitung('texterkennung', 'irgendwas'), '/werkbank/pakete/ablago.text?reiter=einstellungen');
    assert.equal(werkbankUmleitung('suche'), '/werkbank/pakete/ablago.text#suche');
    assert.equal(abschnittUmleitung('texterkennung', 'archivfassung'), '/werkbank/pakete/ablago.archiv#archivfassung');
    assert.equal(abschnittUmleitung('texterkennung', 'umwandlung'), '/werkbank/pakete/ablago.umwandeln#umwandlung');
    assert.equal(abschnittUmleitung('systemzustand', 'automatisch-verkleinern'), '/werkbank/pakete/ablago.pdf#automatisch-verkleinern');
    assert.equal(abschnittUmleitung('systemzustand', 'verkleinern'), null, 'Große PDFs verkleinern bleibt im Systemzustand');
    assert.equal(werkbankUmleitung('pakete'), null);
    assert.equal(werkbankUmleitung('pakete', 'ablago.text'), null);
    assert.equal(anbieterSeite('ablago.pdf'), '/werkbank/pakete/ablago.pdf');
  });

  it('die Werkbank-Suche findet die alten Namen', () => {
    const finde = (s: string) => BEREICHE.filter((b) => bereichPasst(b.pfad, s)).map((b) => b.pfad);
    for (const s of ['Suche und Volltext', 'Texterkennung', 'OCR', 'Archivfassung', 'automatisch verkleinern', 'Tippfehler'])
      assert.ok(finde(s).includes('texterkennung'), s);
  });

  it('Recht: die Seiten öffnet „Pakete“ oder das Recht des umgezogenen Bereichs', () => {
    assert.ok(darfPaketseite(['pakete'], 'ablago.text'));
    assert.ok(darfPaketseite(['texterkennung'], 'ablago.text'));
    assert.ok(darfPaketseite(['texterkennung'], 'ablago.pdf'));
    assert.ok(!darfPaketseite(['texterkennung'], 'ablago.briefsatz'));
    assert.ok(!darfPaketseite(['texterkennung'], undefined), 'die Liste der Pakete nur mit „Pakete“');
    assert.ok(!darfPaketseite(['texterkennung'], 'basis'));
    assert.ok(darfPaketseite(null, 'ablago.erechnung'));
    for (const r of Object.values(ANBIETER_RECHT)) assert.ok(r && darfSeite([r], r));
    // Nur Kennungen, die es gibt (die Liste kennt sie nur als Muster, damit kein Kreis über die Leistungen entsteht).
    for (const k of [...Object.keys(ANBIETER_RECHT), bereichWeg('texterkennung').split('/').pop()!])
      assert.ok(Object.hasOwn(EINGEBAUTE_ANBIETER, k), k);
  });
});
