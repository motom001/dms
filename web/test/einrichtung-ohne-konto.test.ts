/**
 * Einrichtungsassistent ohne Konto (#881): Der Assistent steht vor dem `KontoProvider` (web/src/konto.tsx). Alles, was
 * er zeichnet – auch die Bausteine aus der Werkbank (Pakete mit Herkunft, Rechten und Einstellungen, E-Mail,
 * Zwei-Faktor) –, muss ohne Konto auskommen. Sonst wirft `useKonto()` („KontoProvider fehlt“) und die Seite bleibt
 * weiß. Gezeichnet wird hier mit react-dom/server, ohne Browser; die nötigsten Browser-Globals sind nachgebildet.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React, { createElement as h, createRef, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Browser-Globals, die die Module der Oberfläche schon beim Laden brauchen.
const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
};
g.location = new URL('http://127.0.0.1/');
g.localStorage = speicher();
g.sessionStorage = speicher();
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.dispatchEvent = () => true;
g.window = globalThis;
g.document = {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};

// Die Module der Oberfläche über einen berechneten Pfad laden: Der Server-Typcheck kennt weder JSX noch das DOM, die
// Oberfläche prüft ihr eigener Typcheck. tsx übersetzt JSX hier klassisch (React.createElement) – darum React global.
g.React = React;
const WEB = new URL('../../web/src/', import.meta.url).href;
const lade = (pfad: string): Promise<any> => import(WEB + pfad); // eslint-disable-line @typescript-eslint/no-explicit-any -- Module der Oberfläche, je Pfad ein anderes
const { Hilfe, useHandbuch } = await lade('Hilfe.tsx');
const { Rahmen, Sammelassistent } = await lade('assistent/Schritte.tsx');
const { ablauf, setzeAntworten } = await lade('assistent/stand.ts');
const { uebernimmFrueherenStand } = await lade('assistent/frueherer-stand.ts');
const { leereAntworten, leereSammlung, inDieAblage, planAus, besuchtAus, sammlungAus, technikVonAblago } =
  await lade('assistent/sammlung.ts');
const { Einrichtungsassistent } = await lade('einrichtung.tsx');
const { PaketApiKontext } = await lade('werkbank/PaketAblauf.tsx');
const { Fragen } = await lade('werkbank/paket-ablauf/fragen.tsx');
const { SammeldateiAnsicht } = await lade('werkbank/PaketeDazuholen.tsx');
const { HerkunftZeile } = await lade('werkbank/Herkunft.tsx');
const { MailSammeln } = await lade('werkbank/MailVersand.tsx');
const { ZweifaktorEinrichten } = await lade('profil/Zweifaktor.tsx');
const { Fehlergrenze, FehlerAnzeige, fehlerAngaben } = await lade('Fehlergrenze.tsx');

/** Ausschnitte der Typen aus web/src/api/ bzw. shared/src/pakete/ – nur, was die Beispiele brauchen. */
type Pruefung = import('../../shared/src/pakete').HerkunftPruefung;
type Vorschau = Record<string, unknown>;

const zeichne = (e: ReactElement) => renderToStaticMarkup(e);
const nichts = () => {};
/** Der Assistent von vorn, mit diesen Antworten. */
const beginne = (antworten: Record<string, unknown>, sammlung: Record<string, unknown> = {}) => {
  ablauf.clear();
  setzeAntworten(() => ({ ...leereAntworten(), spracheGewaehlt: true, ...antworten, sammlung: { ...leereSammlung(), ...sammlung } }));
};
const leerePromise = () => new Promise<never>(() => {});
const ohneNetz = { stand: leerePromise, katalog: leerePromise, plan: leerePromise };

const herkunft: Pruefung = { art: 'unsigniert', offiziell: false, bestaetigen: true };
const vorschau = (o: Partial<Vorschau> = {}): Vorschau => ({
  paket: {
    id: 'haushalt',
    name: 'Haushalt',
    version: '1.0.0',
    beschreibung: 'Beispielpaket',
    lizenz: 'MIT',
    autor: { name: 'Lena', github: 'lena' },
    dms: '>=0.1.0',
    abhaengigkeiten: {},
    readme: null,
    changelog: null,
    quelle: null,
  },
  dmsVersion: '0.209.0',
  dmsOk: true,
  installiert: null,
  update: false,
  herkunft: null,
  pruefung: herkunft,
  abhaengigkeiten: [],
  typen: [],
  sichten: [],
  beispiele: 2,
  probleme: [],
  hinweise: [],
  einstellungen: null,
  automatisierungen: [{ schluessel: 'erinnern', name: 'Erinnern', beschreibung: '', neu: true }],
  laeufer: {
    rechte: [
      {
        text: 'Darf Dienst-Adressen aufrufen',
        hilfe: 'pakete.recht.adresse',
        unter: [{ text: 'example.org', hilfe: 'pakete.recht.adresse' }],
      },
    ],
    bestaetigen: true,
  },
  ...o,
});
const plan = {
  pakete: [
    {
      schluessel: 'haushalt',
      id: 'haushalt',
      name: 'Haushalt',
      version: '1.0.0',
      gewaehlt: true,
      fuer: [],
      ergaenzt: null,
      vorschau: vorschau(),
      einstellungen: [
        { schluessel: 'dienst', name: 'Dienst-Adresse', typ: 'adresse', pflicht: true, beispiel: 'http://dienst.example.org' },
        { schluessel: 'name', name: 'Name', typ: 'text', pflicht: true },
      ],
    },
  ],
  probleme: [],
  herkunft,
  herkunftBestaetigen: true,
  rechte: { bestaetigen: true, stand: 'x' },
  auswahl: { typen: [], benutzer: [], rollen: [], sichten: [] },
};

describe('Einrichtungsassistent ohne KontoProvider (#881)', () => {
  it('Hilfe und useHandbuch werfen nicht, sondern zeigen aufs aktuelle Handbuch', () => {
    const html = zeichne(h(Hilfe, { ort: 'werkbank.pakete.ablauf' }));
    assert.match(html, /class="hilfesymbol"/);
    assert.match(html, /href="\/hilfe\/admin\/[^"]*pakete\/#mehrere-pakete-in-einem-schritt-installieren"/);
    function Link() {
      return h('a', { href: (useHandbuch() as (x: string) => string)('benutzer') }, 'Handbuch');
    }
    assert.match(zeichne(h(Link)), /href="\/hilfe\/benutzer\//);
  });

  for (const ansicht of ['ablage', 'konto', 'darf', 'pakete', 'optional', 'summary'] as const) {
    it(`Schritt „${ansicht}“ zeichnet ohne Konto`, () => {
      const mail = {
        aktiv: true,
        host: 'mail.example.org',
        port: 587,
        verbindung: 'starttls',
        benutzer: 'lena',
        absender: 'ablago@example.org',
        selbstsigniert: false,
        mitPasswort: false,
      };
      beginne({ neu: true }, { optional: { ...leereSammlung().optional, mail } });
      ablauf.open(ansicht);
      const html = zeichne(
        h(PaketApiKontext.Provider, { value: ohneNetz }, h(Sammelassistent, { zurWahl: nichts, abschliessen: async () => {} })),
      );
      assert.ok(html.length > 200, html);
      if (ansicht === 'pakete') {
        // #2635: Fähigkeiten statt Pakete, alle Schalter aus.
        assert.match(html, /Was soll Ablago im Hintergrund können\?/);
        assert.equal((html.match(/role="switch"/g) ?? []).length, 4);
        assert.doesNotMatch(html, /aria-checked="true"/);
        assert.doesNotMatch(html, /land-auswahl/, 'Das Land fragt nur der erste Schritt');
      }
      if (ansicht === 'darf') {
        // #2385: gleich die beiden Fragen, die empfohlenen Antworten gewählt; keine Wahl davor.
        assert.equal((html.match(/type="radio"/g) ?? []).length, 0);
        assert.equal((html.match(/aria-checked="true"/g) ?? []).length, 2);
        assert.match(html, /gelten die Rechte innerhalb deiner Antwort als erteilt/);
        assert.match(html, /Was darf Ablago\?/);
      }
    });
  }

  it('„Was darf Ablago?“ mit eigenen Antworten: beide Fragen, der Satz nur unter der gewählten', () => {
    for (const sammlung of [{ darf: { pakete: 'lokal', selbst: 'alles' } }, { werkbank: 'alles' }]) {
      beginne({ neu: true }, sammlung);
      ablauf.open('darf');
      const html = zeichne(
        h(PaketApiKontext.Provider, { value: ohneNetz }, h(Sammelassistent, { zurWahl: nichts, abschliessen: async () => {} })),
      );
      {
        // Zwei Knopfreihen (#2385), die Vorgaben gewählt und als „Empfohlen“ markiert, der Satz nur unter der gewählten.
        assert.match(html, /Welche Pakete darf Ablago nutzen\?/);
        assert.match(html, /Wie viel soll Ablago von sich aus tun\?/);
        assert.equal((html.match(/role="radio"/g) ?? []).length, 7);
        assert.equal((html.match(/aria-checked="true"/g) ?? []).length, 2);
        assert.match(html, /was-ablago-darf\/#was-passt"/, 'Weg zur Entscheidungshilfe (#2385)');
        assert.equal((html.match(/>Empfohlen</g) ?? []).length, 2, 'Marken an beiden Vorgaben');
        assert.match(html, /Nichts verlässt Ablago\./, 'Satz unter „Auch Helfer, die nur hier arbeiten“');
        assert.doesNotMatch(html, /Sicherung an ein entferntes Ziel/, 'kein Satz unter nicht gewählten Antworten');
      }
    }
  });

  it('Pakete knapp (#1997): Rechte in der Grenze und Automatisierungen als je eine Zeile, ohne eigene Schritte', () => {
    const lokal = {
      ...plan,
      herkunft: { art: 'projekt', offiziell: true, bestaetigen: false },
      herkunftBestaetigen: false,
      pakete: [
        {
          ...plan.pakete[0],
          einstellungen: [],
          vorschau: vorschau({
            laeufer: { rechte: [{ text: 'Darf Mappen lesen', hilfe: 'pakete.recht.lesen' }], bestaetigen: true },
          }),
        },
      ],
    };
    const knapp = { kopf: h('p', null, 'Ablagos Auswahl'), losText: 'Weiter', zurueckText: 'Zurück' };
    const zeichneFragen = (p: unknown) =>
      zeichne(
        h(
          PaketApiKontext.Provider,
          { value: ohneNetz },
          h(Fragen, {
            plan: p,
            eingabe: () => ({ pakete: ['haushalt'] }),
            zurueck: nichts,
            neuerPlan: nichts,
            fertig: nichts,
            sammeln: nichts,
            knapp,
          }),
        ),
      );
    let html = zeichneFragen(lokal);
    assert.match(html, /Ablagos Auswahl/, 'Auswahl darüber');
    assert.doesNotMatch(html, /ba-steps/, 'keine Schrittleiste – nichts mehr zu fragen');
    assert.match(html, /liegen in der Grenze/);
    assert.match(html, /Rechte ansehen/);
    assert.doesNotMatch(html, /Darf Mappen lesen/, 'Rechte zugeklappt');
    assert.match(html, /1 Erinnerung oder Prüfung ist an\./);
    assert.match(html, /Ansehen und ändern/);
    assert.doesNotMatch(html, /Mit „Weiter“ erlaubst du diese Rechte/);
    assert.match(html, />Weiter</);
    // Heikles (hier: eine Dienst-Adresse) behält seinen Schritt mit eigenem Haken.
    html = zeichneFragen({ ...lokal, pakete: [{ ...lokal.pakete[0], vorschau: vorschau() }] });
    assert.match(html, /pakete-heikel|Rechte der Pakete mit Code/);
    assert.doesNotMatch(html, /liegen in der Grenze/);
  });

  it('Einstieg, Fortschritt und Abschluss zeichnen ohne Konto', async () => {
    beginne({ neu: false });
    assert.match(
      zeichne(
        h(Einrichtungsassistent, {
          status: { einrichtungNoetig: true, einrichtung: { phase: 'konto', code: false } },
          fertig: async () => {},
        }),
      ),
      /Neu einrichten<\/strong>/,
    );
    const zeichneAssistent = () => zeichne(h(Sammelassistent, { zurWahl: nichts, abschliessen: async () => {} }));
    // Ohne Passwort im Speicher (Seite neu geladen) hält schon die erste Stufe an und sagt, was zu tun ist.
    await ablauf.run();
    let html = zeichneAssistent();
    assert.match(html, /Etwas hat nicht geklappt/);
    assert.match(html, /ist nach dem Neuladen nicht mehr da/);
    assert.match(html, />Ändern</);
    assert.match(html, />Erneut versuchen</);
    // Alles durch (hier ohne Server: jede Stufe ausgelassen): der Abschluss.
    beginne({ neu: true });
    const fetch = g.fetch;
    g.fetch = async () => new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
    await ablauf.resume([]);
    g.fetch = fetch;
    html = zeichneAssistent();
    assert.match(html, /ist eingerichtet/);
    assert.match(html, /Notfallblatt herunterladen/);
    ablauf.clear();
  });

  it('Schrittleiste (#1996): übersprungene Schritte fehlen in Leiste und Zählung', () => {
    const wahl = (technisch?: { code: boolean; datenbank: boolean }) => {
      beginne({ technisch });
      return zeichne(h(Rahmen, { aktiv: 'wahl', titel: 'Neu oder Sicherung' }, 'Inhalt'));
    };
    const schritte = (html: string) => [...html.matchAll(/<span class="ba-steps__name">([^<]*)<\/span>/g)].map((m) => m[1]);
    // Zeitfenster und schon angebundene Datenbank: weder Code noch Datenbank.
    let html = wahl({ code: false, datenbank: false });
    assert.match(html, /Einrichtung · Schritt 2 von 10/);
    assert.match(html, /aria-label="Schritt 2 von 10: Neu oder Sicherung"/);
    assert.deepEqual(schritte(html).slice(0, 3), ['Sprache und Land', 'Neu oder Sicherung', 'Ablage']);
    assert.match(html, /<span class="ba-steps__nr" aria-hidden="true">10<\/span><span class="ba-steps__name">Fertig/, 'Nummern ohne Lücke');
    // Nur der Code fällt weg (Zeitfenster, Datenbank im Assistenten).
    html = wahl({ code: false, datenbank: true });
    assert.match(html, /aria-label="Schritt 3 von 11: Neu oder Sicherung"/);
    assert.deepEqual(schritte(html).slice(0, 3), ['Sprache und Land', 'Datenbank', 'Neu oder Sicherung']);
    // Ohne Angabe (Stand aus einer älteren Version): alle zwölf wie bisher.
    html = wahl(undefined);
    assert.match(html, /aria-label="Schritt 4 von 12: Neu oder Sicherung"/);
    // Am PC (#2484): auch ohne „Neu oder Sicherung“ und „Dein Konto“.
    beginne({ technisch: { code: false, datenbank: false, pc: true } });
    html = zeichne(h(Rahmen, { aktiv: 'ablage', titel: 'Willkommen' }, 'Inhalt'));
    assert.deepEqual(schritte(html).slice(0, 3), ['Sprache und Land', 'Ablage', 'Nutzung']);
    assert.deepEqual(ablauf.notVisited(), ['ablage', 'nutzung', 'darf', 'pakete', 'optional']);
    ablauf.clear();
  });

  it('Neuladen (#804, #2563): Antworten bleiben im Browser, Passwörter und Einstellungen der Pakete nie', () => {
    const sitzung = g.sessionStorage as Storage;
    beginne({ neu: true }, { ablage: 'Familie Becker' });
    ablauf.setSecrets({ konto: 'geheim-konto', mail: 'geheim-mail' });
    const wahl = { eingabe: { pakete: ['haushalt'], einstellungen: { haushalt: { schluessel: 'geheim-paket' } } }, pakete: [] };
    setzeAntworten((x: { sammlung: object }) => ({ ...x, sammlung: { ...x.sammlung, pakete: wahl } }));
    const text = sitzung.getItem('dms:assistent') ?? '';
    assert.match(text, /Familie Becker/);
    assert.doesNotMatch(text, /geheim-/);
    ablauf.clear();
    assert.equal(sitzung.getItem('dms:assistent'), null);
  });

  it('eine Einrichtung, die vor dem Update auf #2563 begann, geht mit ihren Antworten weiter', () => {
    const sitzung = g.sessionStorage as Storage;
    const frueher = {
      spracheGewaehlt: true,
      neu: true,
      technisch: { code: false, datenbank: false },
      sammlung: {
        ...leereSammlung(),
        ablage: 'Familie Becker',
        besucht: ['ablage', 'konto'],
        ansicht: 'zusammenfassung',
        zurZusammenfassung: true,
        probleme: { konto: ['Bitte ein Passwort'] },
      },
      lauf: null,
      aendern: null,
      dateiFehler: [],
    };
    sitzung.setItem('dms:assistent', JSON.stringify(frueher));
    uebernimmFrueherenStand('dms:assistent', sitzung);
    const x = JSON.parse(sitzung.getItem('dms:assistent')!);
    assert.equal(x.answers.sammlung.ablage, 'Familie Becker');
    assert.equal(x.answers.neu, true);
    assert.deepEqual(
      [x.view, x.visited, x.toSummary, x.problems],
      ['summary', ['ablage', 'konto'], true, { konto: ['Bitte ein Passwort'] }],
    );
    assert.equal(x.run, null);
    // Ein Stand von heute bleibt, wie er ist.
    uebernimmFrueherenStand('dms:assistent', sitzung);
    assert.deepEqual(JSON.parse(sitzung.getItem('dms:assistent')!), x);
    // Auch ein stecken gebliebenes „Jetzt einrichten“ (#2618) geht an seiner Stelle weiter.
    const lauf = { stufen: { ablage: { zustand: 'fertig' }, darf: { zustand: 'fehler', meldung: 'Nein' } }, laeuft: false, fertig: false };
    sitzung.setItem('dms:assistent', JSON.stringify({ ...frueher, lauf: { ...lauf, passkey: 'spaeter' }, aendern: 'darf' }));
    uebernimmFrueherenStand('dms:assistent', sitzung);
    const y = JSON.parse(sitzung.getItem('dms:assistent')!);
    assert.deepEqual(y.run, { stages: { ablage: { state: 'done' }, darf: { state: 'failed', message: 'Nein' } }, finished: false });
    assert.deepEqual([y.changing, y.answers.abschluss], ['darf', { passkey: 'spaeter' }]);
    ablauf.clear();
  });

  it('Konfigurationsdatei: ohne Paketwahl „offen“, nach dem Schritt „keine“', () => {
    assert.equal(planAus(leereSammlung(), []).pakete, null);
    assert.deepEqual(planAus(leereSammlung(), ['pakete']).pakete, []);
  });

  it('Konfigurationsdatei (#2635): Fähigkeiten statt Paketliste, hin und zurück; „nach-aussen“ bestätigt immer ein Mensch', () => {
    const s = { ...leereSammlung(), paketeAuswahl: 'ablago' as const, faehigkeiten: ['uebersetzen' as const] };
    const plan = planAus(s, ['pakete']);
    assert.deepEqual([plan.pakete, plan.faehigkeiten], [null, ['uebersetzen']]);
    const zurueck = sammlungAus(plan, []);
    assert.deepEqual([zurueck.paketeAuswahl, zurueck.faehigkeiten], ['ablago', ['uebersetzen']]);
    assert.ok(besuchtAus(plan).includes('pakete'));
    assert.ok(!besuchtAus({ ...plan, faehigkeiten: ['nach-aussen'] }).includes('pakete'));
  });

  it('„Keine“ Pakete (#2647): der Schritt sagt es und bietet nichts an, „Jetzt einrichten“ lässt die Stufe aus', () => {
    beginne({ neu: true }, { darf: { pakete: 'keine', selbst: 'vorschlag' }, paketeAuswahl: 'ablago' });
    ablauf.open('pakete');
    const html = zeichne(h(Sammelassistent, { zurWahl: nichts, abschliessen: async () => {} }));
    assert.match(html, /lädt deshalb nichts aus dem Internet/);
    assert.doesNotMatch(html, /role="switch"/);
    assert.equal(technikVonAblago(ablauf.get().answers.sammlung), false);
    ablauf.clear();
  });

  it('nach dem Abschluss (#1999): zu Hause als Einsteiger in die Ablage, sonst in die Werkbank', () => {
    assert.equal(inDieAblage({ nutzung: 'privat' }), true, 'Vorgabe zu Hause: Einsteiger');
    assert.equal(inDieAblage({ nutzung: 'privat', werkbank: 'einsteiger' }), true);
    assert.equal(inDieAblage({ nutzung: 'privat', werkbank: 'haushalt' }), false, 'Haushalt sieht mehr Werkbank');
    assert.equal(inDieAblage({ nutzung: 'beruflich' }), false);
    assert.equal(inDieAblage({ nutzung: 'beides', werkbank: 'einsteiger' }), false);
    assert.equal(inDieAblage({ nutzung: null }), false, 'ohne Antwort wie bisher');
  });

  it('Pakete in Schritten (#1515): Leiste, erster Schritt Herkunft und „Weiter: Einstellungen“ zeichnen ohne Konto', () => {
    const html = zeichne(
      h(
        PaketApiKontext.Provider,
        { value: ohneNetz },
        h(Fragen, { plan, eingabe: () => ({ pakete: ['haushalt'] }), zurueck: nichts, neuerPlan: nichts, fertig: nichts, sammeln: nichts }),
      ),
    );
    assert.match(html, /class="herkunft klein warn"/, 'Herkunft');
    assert.match(html, /class="hilfesymbol"/, 'Hilfe bei der Herkunft');
    assert.match(html, /class="ba-steps"/, 'Schrittleiste');
    assert.match(html, /aria-current="step"/);
    assert.match(html, /Übersicht/, 'zuletzt die Übersicht mit den Rechten (#2646)');
    assert.match(html, /Weiter: Einstellungen/, 'Knopf nennt den nächsten Schritt');
    assert.doesNotMatch(html, /pa-einstellungen/, 'Einstellungen erst in ihrem Schritt');
  });

  it('Pakete aus einer Sammeldatei: Herkunft und Auswahl zeichnen ohne Konto', () => {
    const sammeldatei = {
      datei: {
        sha256: 'ab'.repeat(32),
        groesse: 1000,
        erstellt: '2026-11-01T10:00:00Z',
        quelle: 'https://katalog.example.org',
        katalog: 'offiziell',
        dms: '0.209.0',
        pruefung: { art: 'projekt', offiziell: true, bestaetigen: false } as Pruefung,
        nichtImKatalog: [],
      },
      pakete: [
        {
          upload: 'u1',
          id: 'haushalt',
          name: 'Haushalt',
          version: '1.0.0',
          gewaehlt: true,
          abhaengigkeiten: {},
          katalog: 'gleich' as const,
          stand: 'neu' as const,
          installiert: null,
          vorschau: vorschau(),
        },
      ],
    };
    const html = zeichne(
      h(SammeldateiAnsicht, { s: sammeldatei, datei: 'pakete.zip', dms: '0.209.0', installiert: [], fertig: nichts, abbrechen: nichts }),
    );
    assert.match(html, /class="herkunft klein gut"/);
    assert.match(html, /hilfesymbol/);
    assert.match(zeichne(h(HerkunftZeile, { p: herkunft })), /hilfesymbol/);
  });

  it('E-Mail und Zwei-Faktor zeichnen ohne Konto', () => {
    const mail = zeichne(
      h(MailSammeln, { wert: null, passwort: '', email: 'lena@example.org', ablage: 'Familie', griff: createRef() as never }),
    );
    assert.match(mail, /<input/);
    const zf = zeichne(h(ZweifaktorEinrichten, { fertig: nichts, abbrechen: nichts }));
    assert.ok(zf.length > 50, zf);
  });
});

describe('Fehlergrenze (#881)', () => {
  it('fängt einen Fehler beim Zeichnen ab (Zustand) und zeigt Meldung, „Neu laden“ und „Fehler melden“', () => {
    assert.equal(Fehlergrenze.getDerivedStateFromError(new Error('KontoProvider fehlt')).fehler.message, 'KontoProvider fehlt');
    assert.equal(Fehlergrenze.getDerivedStateFromError('Text').fehler.message, 'Text');
    const html = zeichne(h(FehlerAnzeige, { fehler: new Error('KontoProvider fehlt') }));
    assert.match(html, /role="alert"/);
    assert.match(html, /Hier ist etwas schiefgegangen/);
    assert.match(html, />Neu laden</);
    assert.match(html, />Fehler melden</);
    assert.match(html, /KontoProvider fehlt/);
  });

  it('ohne Fehler zeichnet sie einfach den Inhalt', () => {
    assert.equal(zeichne(h(Fehlergrenze, null, h('p', null, 'Inhalt'))), '<p>Inhalt</p>');
  });

  it('die Angaben zum Kopieren enthalten Meldung, Seite und Browser', () => {
    const e = new Error('kaputt');
    const text = fehlerAngaben(e, '/einrichtung', 'Testbrowser');
    assert.match(text, /^Meldung: kaputt$/m);
    assert.match(text, /^Seite: \/einrichtung$/m);
    assert.match(text, /^Browser: Testbrowser$/m);
  });
});
