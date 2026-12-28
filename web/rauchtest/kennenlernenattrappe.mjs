// Attrappe eines Pakets mit Kennenlernen (#2520): Fragen für zu Hause und für Betriebe, gemerkt wird im Test.

const a = (text, sagt = '', mehr = {}) => ({ schluessel: text.toLowerCase().replace(/[^a-zäöüß]+/g, '_'), text, sagt, ...mehr });
const wahl = (schluessel, antworten, mehr = {}) => ({ schluessel, art: 'auswahl', antworten, ...mehr });

export const FRAGEN_PRIVAT = {
  fuer: 'privat',
  vorstellung: {
    titel: 'Hallo, ich bin Ablago!',
    text: 'Ich passe ab jetzt auf deine Papiere auf. Damit ich dir besser helfen kann, würde ich dich gern ein bisschen kennenlernen.',
    bitte: 'Hast du drei Minuten?',
  },
  dank: {
    titel: 'Danke, {name}! Jetzt habe ich einen ersten Eindruck.',
    text: 'Das waren die drei Minuten, die ich dir versprochen habe.',
  },
  seiten: [
    {
      schluessel: 'leute',
      teil: 'alle',
      titel: 'Wer gehört zu deinem Haushalt?',
      wozu: 'Dann weiß ich, wem ein Brief gehört. Vornamen genügen.',
      fragen: [{ schluessel: 'leute', art: 'haushalt' }],
    },
    {
      schluessel: 'wohnen',
      teil: 'alle',
      titel: 'Wie wohnst du?',
      titel_mehrere: 'Wie wohnt ihr?',
      wozu: 'Davon hängt ab, welche Papiere rund ums Wohnen bei dir ankommen.',
      wozu_mehrere: 'Davon hängt ab, welche Papiere rund ums Wohnen bei euch ankommen.',
      fragen: [
        wahl('wohnen', [
          a('Zur Miete', 'Zur Miete, gemerkt.', { bild: 'schluessel', folgt: [{ fehlt: 'Mietvertrag' }] }),
          a('In der eigenen Wohnung', 'Schön, die eigenen vier Wände.', { bild: 'haus' }),
          a('Im eigenen Haus', 'Ein Haus! Da kommt einiges an Papier.', { bild: 'haus', folgt: [{ fehlt: 'Grundsteuerbescheid' }] }),
          a('Etwas anderes', 'Auch gut.', { bild: 'schluessel' }),
        ]),
      ],
    },
    {
      schluessel: 'fahrt',
      teil: 'alle',
      titel: 'Womit bist du unterwegs?',
      titel_mehrere: 'Womit seid ihr unterwegs?',
      wozu: 'Für alles, was fährt, denke ich an Versicherung und Termine.',
      fragen: [
        wahl(
          'fahrt',
          [
            a('Auto', 'An die HU denke ich.', { bild: 'auto' }),
            a('Motorrad', 'Brumm.', { bild: 'auto' }),
            a('Wohnmobil', 'Da möchte ich mit.', { bild: 'auto' }),
            a('Anhänger', 'Der hat auch eine Plakette.', { bild: 'auto' }),
            a('Fahrrad oder E-Bike', 'Rahmennummer merken hilft.', { bild: 'rad' }),
            a('Nichts davon', 'Dann frage ich nicht weiter.', { allein: true }),
          ],
          { mehrere: true },
        ),
      ],
    },
    {
      schluessel: 'papier',
      teil: 'alle',
      titel: 'Wo liegt dein Papier heute?',
      titel_mehrere: 'Wo liegt euer Papier heute?',
      wozu: 'Dann schlage ich dir den bequemsten Weg vor, es hereinzuholen.',
      wozu_mehrere: 'Dann schlage ich euch den bequemsten Weg vor, es hereinzuholen.',
      fragen: [
        wahl(
          'papier',
          [
            a('Im Ordner', 'Ordentlich!', { bild: 'stapel' }),
            a('Im Karton', 'Den kriegen wir leer.', { bild: 'karton' }),
            a('Schon eingescannt', 'Das geht dann schnell.'),
            a('Im E-Mail-Postfach', 'Das können wir verbinden.'),
          ],
          { mehrere: true },
        ),
      ],
    },
    {
      schluessel: 'beruf',
      teil: 'ich',
      titel: 'Was machst du beruflich?',
      titel_mehrere: 'Was machst du selbst beruflich, {name}?',
      wozu: 'Daraus sehe ich, ob Gehaltszettel, Bescheide oder Rentenpost kommen.',
      andere: { titel: 'Was macht {person} beruflich?', wozu: 'Was du nicht weißt, überspringst du einfach.' },
      fragen: [
        wahl(
          'beruf',
          [
            a('Angestellt', 'Dann gibt es Gehaltszettel.', { bild: 'koffer', folgt: [{ fehlt: 'Arbeitsvertrag von {person}' }] }),
            a('Verbeamtet', 'Dann kommen Bezügemitteilungen.', { bild: 'koffer' }),
            a('Selbständig', 'Darüber reden wir gern extra.', { bild: 'koffer' }),
            a('In Ausbildung', 'Viel Erfolg dabei!', { bild: 'koffer' }),
            a('In Rente', 'Genieß es.'),
            a('Gerade nichts davon', 'Alles klar.', { allein: true }),
          ],
          { mehrere: true },
        ),
      ],
    },
    {
      schluessel: 'nerv',
      teil: 'ich',
      titel: 'Was nervt dich am Papierkram am meisten?',
      wozu: 'Damit fange ich an.',
      fragen: [
        wahl('nerv', [
          a('Ich verpasse Fristen', 'Ich sage dir rechtzeitig Bescheid.', { bild: 'uhr' }),
          a('Ich finde nichts wieder', 'Finden kann ich gut.', { bild: 'lupe' }),
          a('Die Steuer', 'Die sammeln wir zusammen.', { bild: 'rechner' }),
          a('Alles hängt an mir', 'Jetzt sind wir zu zweit.', { bild: 'uhr' }),
        ]),
      ],
    },
  ],
};

export const FRAGEN_BERUFLICH = {
  fuer: 'beruflich',
  vorstellung: {
    titel: 'Guten Tag, ich bin Ablago.',
    text: 'Ich bewerbe mich bei euch als Assistent fürs Büro. Ich sortiere Post, finde Unterlagen wieder und denke an Fristen. Buchen, Rechnungen schreiben und Löhne abrechnen kann ich nicht, das sage ich lieber gleich.',
    bitte: 'Darf ich euch ein paar Fragen stellen?',
  },
  dank: {
    titel: 'Danke für das Gespräch! Ich habe einen ersten Eindruck.',
    text: 'Damit kann ich anfangen. Mehr muss es heute nicht sein.',
  },
  seiten: [
    {
      schluessel: 'branche',
      teil: 'alle',
      titel: 'Was macht ihr?',
      wozu: 'Eine Tischlerei bekommt andere Papiere als ein Café. Danach richte ich mich.',
      fragen: [
        wahl('branche', [
          a('Handwerk', 'Dann geht es um Aufträge und Maschinen.', { bild: 'hammer', folgt: [{ fehlt: 'Handwerkskarte' }] }),
          a('Kreatives und Beratung', 'Dann geht es um Projekte und Rechte.', { bild: 'koffer' }),
          a('Handel', 'Dann geht es um Lieferanten.', { bild: 'koffer' }),
          a('Gastronomie', 'Dann geht es auch um Kasse und Hygiene.', { bild: 'becher' }),
          a('Vermietung', 'Dann lege ich je Objekt etwas an.', { bild: 'haus' }),
          a('Etwas anderes', 'Auch gut, wir finden es heraus.', { bild: 'koffer' }),
        ]),
      ],
    },
    {
      schluessel: 'team',
      teil: 'alle',
      titel: 'Wer arbeitet mit?',
      wozu: 'Je Bereich schlage ich eine Rolle vor. Wer was sehen darf, legen wir fest, bevor die erste Einladung hinausgeht.',
      fragen: [
        { schluessel: 'anzahl', art: 'zahl', text: 'Wie viele seid ihr?' },
        wahl(
          'bereiche',
          [
            a('Büro', 'Notiert.', { bild: 'helme' }),
            a('Werkstatt', 'Notiert.', { bild: 'helme' }),
            a('Montage', 'Notiert.', { bild: 'helme' }),
          ],
          {
            text: 'Welche Bereiche gibt es?',
            mehrere: true,
            wenn: [{ frage: 'anzahl', ab: 2 }],
          },
        ),
      ],
    },
    {
      schluessel: 'einkauf',
      teil: 'alle',
      titel: 'Wer liefert euch am meisten?',
      wozu: 'Dann erkenne ich Lieferscheine und Rechnungen von dort sofort.',
      fragen: [
        {
          schluessel: 'lieferant',
          art: 'eingabe',
          text: 'Name',
          beispiel: 'z. B. Holzhandel Ahornfeld',
          hinweis: 'Er steht auf jeder Rechnung und hilft mir am meisten beim Zuordnen.',
        },
      ],
    },
  ],
};

/** Zwei kurze Fragen und Themen zum Vertiefen (#2522) mit allen Arten von Fragen, die es nur dort gibt. */
const verweis = (f) => ({ person: f });
export const FRAGEN_THEMEN = {
  ...FRAGEN_PRIVAT,
  seiten: FRAGEN_PRIVAT.seiten.slice(0, 2),
  themen: [
    {
      schluessel: 't_autos',
      titel: 'Autos und Räder',
      kurz: 'Kennzeichen, HU und wer fährt',
      teil: 'alle',
      minuten: 2,
      seiten: [
        {
          schluessel: 'auto',
          teil: 'alle',
          titel: 'Euer Auto',
          wozu: 'Dann denke ich an die HU.',
          mehr: { text: 'Es gibt noch ein weiteres Auto', titel: 'Euer {nr}. Auto' },
          weiter: { kurz: 'Auto', ueber: 'euer Auto' },
          mappe: { typ: 'haushalt:fahrzeug', name: '{auto_name}', reiter: 'Fahrzeug', leer: 'Euer Auto', werte: { name: '{auto_name}' } },
          fragen: [
            { schluessel: 'auto_name', art: 'eingabe', text: 'Wie heißt es bei euch?', beispiel: 'z. B. Roter Kombi' },
            {
              schluessel: 'auto_hu',
              art: 'datum',
              text: 'Nächste HU',
              genau: 'monat',
              nachsehen: true,
              leer: 'HU: noch offen',
              voll: 'HU: {wert}',
            },
            { schluessel: 'auto_wer', art: 'personen', text: 'Wer fährt damit?', wen: 'erwachsene', mehrere: true },
          ],
        },
      ],
    },
    {
      schluessel: 't_vertraege',
      titel: 'Verträge',
      kurz: 'Strom, Internet und wer sich kümmert',
      teil: 'alle',
      seiten: [
        {
          schluessel: 'vertraege',
          teil: 'alle',
          titel: 'Welche Verträge gibt es?',
          wozu: 'Dann finde ich die Rechnungen dazu.',
          fragen: [
            wahl('vertrag', [a('Strom'), a('Internet')], { mehrere: true, dicht: true }),
            { schluessel: 'vertrag_mehr', art: 'liste', text: 'Noch andere?', beispiel: 'z. B. Zeitung', plus: 'Noch einer' },
          ],
        },
        {
          schluessel: 'kuemmert',
          teil: 'alle',
          titel: 'Wer kümmert sich darum?',
          wozu: 'Dann frage ich dich nur nach deinen.',
          wenn: [{ frage: 'vertrag', gefuellt: true }],
          fragen: [
            {
              schluessel: 'wer_vertrag',
              art: 'zeilen',
              aus: ['vertrag', 'vertrag_mehr'],
              extra: 'Läuft über die Miete',
              nummer: 'Zählernummer',
              weitere: 'Weiteren Zähler hinzufügen',
              folgt: [
                {
                  mappe: {
                    typ: 'vertraege:vertrag',
                    name: '{zeile}',
                    werte: { bezeichnung: '{zeile}', anbieter: '{anbieter}', inhaber: verweis('wer') },
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      schluessel: 't_gesundheit',
      titel: 'Gesundheit',
      kurz: 'nur, was du magst',
      teil: 'ich',
      vertraulich: true,
      seiten: [
        {
          schluessel: 'gesundheit',
          teil: 'ich',
          titel: 'Bei wem bist du in Behandlung, {name}?',
          wozu: 'Wer es sehen darf, bestimmst du allein.',
          rechte: true,
          fragen: [
            {
              schluessel: 'praxen',
              art: 'liste',
              text: 'Praxen',
              plus: 'Noch eine',
              folgt: [{ mappe: { typ: 'gesundheit:behandlungsfall', name: '{wert}', werte: { bezeichnung: '{wert}' } } }],
            },
          ],
        },
      ],
    },
  ],
};

const text = (schluessel, name, mehr = {}) => ({ schluessel, art: 'eingabe', still: true, text: name, ...mehr });
const PERSON = {
  typ: 'basis:person',
  kennung: 'person',
  name: '{vorname} {nachname}',
  werte: { vorname: '{vorname}', nachname: '{nachname}', strasse: '{strasse}' },
};
/** Name und Anschrift am Anfang (#2625), dahinter die üblichen Fragen. */
export const FRAGEN_NAME = {
  ...FRAGEN_PRIVAT,
  seiten: [
    {
      schluessel: 'ich',
      teil: 'alle',
      titel: 'Wie heißt du?',
      wozu: 'So, wie es auf Briefen steht: Daran erkenne ich deine Post. Deine Anschrift trage ich bei dir und deinem Zuhause ein. Alles hier ist freiwillig.',
      fragen: [
        wahl('anrede', [a('Frau'), a('Herr'), a('divers/keine')], { text: 'Anrede', dicht: true, still: true }),
        text('mein_vorname', 'Vorname', { ich: 'vorname' }),
        text('mein_nachname', 'Nachname', { ich: 'nachname', neben: true }),
        text('strasse', 'Straße', { folgt: [{ mappe: PERSON }] }),
        text('hausnummer', 'Hausnummer', { neben: true, schmal: true }),
        text('plz', 'Postleitzahl', { schmal: true }),
        text('ort', 'Ort', { neben: true }),
      ],
    },
    { ...FRAGEN_PRIVAT.seiten[0], fragen: [{ schluessel: 'leute', art: 'haushalt', folgt: [{ mappe: PERSON }] }] },
    ...FRAGEN_PRIVAT.seiten.slice(1),
  ],
};

/** Was jemand anderes gefragt wird (#2523): nur die Seite zum Auto. */
export const GEFRAGT = {
  paket: 'probe-fragen',
  von: { id: 'lena', name: 'Lena Becker' },
  fragen: { ...FRAGEN_PRIVAT, seiten: FRAGEN_THEMEN.themen[0].seiten },
  stand: { zustand: 'neu', antworten: {}, andere: {}, erzaehlt: [], abgegeben: [], abgelehnt: [] },
  leute: [{ name: 'Lena', art: 'erwachsen' }],
  sehen: ['Lena', 'Tom'],
  selbst: true,
};

/** Fragen nach Firmen (#2658): Schornsteinfeger, Versicherung und der Anbieter je Vertrag. */
export const FRAGEN_NAMEN = {
  ...FRAGEN_PRIVAT,
  seiten: [
    {
      schluessel: 'feger',
      teil: 'alle',
      titel: 'Wer kehrt den Schornstein?',
      wozu: 'Dann erkenne ich den Bescheid.',
      fragen: [
        {
          schluessel: 'feger',
          art: 'eingabe',
          text: 'Schornsteinfeger',
          beispiel: 'z. B. Kaminkehrerei Ahorn',
          folgt: [{ mappe: { typ: 'basis:organisation', name: '{wert}', gleich: ['name'], werte: { name: '{wert}', art: 'Handwerker' } } }],
        },
      ],
    },
    {
      schluessel: 'police',
      teil: 'alle',
      titel: 'Wo ist das Auto versichert?',
      wozu: 'Dann finde ich die Rechnung dazu.',
      fragen: [
        {
          schluessel: 'police',
          art: 'eingabe',
          text: 'Versichert bei',
          folgt: [
            { mappe: { typ: 'basis:organisation', name: '{wert}', gleich: ['name'], werte: { name: '{wert}', art: 'Versicherung' } } },
          ],
        },
      ],
    },
  ],
};

/** Ein Gespräch wie vom Server: `stand` ist, was gemerkt ist; `gemerkt` zählt die Aufrufe zum Merken. `mehr`: weitere Angaben der Antwort. */
export async function kennenlernenAttrappe(s, fragen, stand = {}, antwort = {}) {
  const x = { stand: { zustand: 'neu', antworten: {}, andere: {}, ...stand }, gemerkt: 0, scheitert: false, liste: [], ...antwort };
  await s.route('**/api/kennenlernen', (r) =>
    r.fulfill({
      json: {
        gespraech: fragen && { paket: 'probe-fragen', fragen, stand: x.stand },
        liste: x.liste,
        lauf: x.lauf ?? undefined,
        ...x.mehr,
      },
    }),
  );
  await s.route('**/api/kennenlernen/probe-fragen', (r) => {
    if (x.scheitert) return r.fulfill({ status: 500, json: { fehler: 'Attrappe' } });
    x.gemerkt++;
    x.stand = r.request().postDataJSON();
    return r.fulfill({ json: x.stand });
  });
  // Firmen und Personen zum Vorschlagen (#2658) aus `x.bekannte`.
  await s.route('**/api/kennenlernen/bekannte', (r) => r.fulfill({ json: x.bekannte ?? [] }));
  // Einrichten (#2521): Mappen aus `x.eingerichtet`, die Merkliste aus `x.merkliste`.
  await s.route('**/api/kennenlernen/probe-fragen/einrichten', (r) => {
    const ergebnis = { mappen: {}, liste: x.merkliste ?? [] };
    x.liste = ergebnis.liste.map((v) => ({ ...v, paket: 'probe-fragen' }));
    x.stand = { ...x.stand, zustand: 'fertig', ergebnis };
    return r.fulfill({ json: { mappen: x.eingerichtet ?? [], offen: x.offen ?? [], ergebnis } });
  });
  // Pakete dafür und das Einrichten im Hintergrund (#2656): `x.pakete` sagt, was fehlt; der Test stellt `x.lauf` weiter.
  await s.route('**/api/kennenlernen/probe-fragen/pakete', (r) =>
    r.fulfill({ json: { darf: true, grenze: 'lokal', land: 'DE', pakete: [], typen: {}, ...x.pakete } }),
  );
  await s.route('**/api/werkbank/pakete/kennenlernen/probe-fragen', (r) => {
    x.gestartet = r.request().postDataJSON();
    x.lauf = { paket: 'probe-fragen', zustand: 'laeuft' };
    return r.fulfill({ json: { lauf: 'probe' } });
  });
  // Themen auf der Startseite (#2637): `x.themen` ist das Angebot, `x.gestartet` die Auswahl.
  await s.route('**/api/kennenlernen/themen', (r) =>
    r.fulfill({ json: x.themen ?? { themen: [], wissen: { darf: false, grenze: 'lokal', land: 'DE', pakete: [], typen: {} } } }),
  );
  await s.route('**/api/werkbank/pakete/themen', (r) => {
    x.gestartet = r.request().postDataJSON();
    x.lauf = { paket: '', zustand: 'laeuft' };
    return r.fulfill({ json: { lauf: 'probe' } });
  });
  await s.route('**/api/kennenlernen/lauf', (r) => r.fulfill({ json: x.lauf ?? null }));
  await s.route('**/api/kennenlernen/lauf/gesehen', (r) => {
    x.lauf = null;
    return r.fulfill({ json: null });
  });
  await s.route('**/api/kennenlernen/probe-fragen/entfernen', (r) => {
    x.liste = x.liste.filter((v) => v.schluessel !== r.request().postDataJSON().schluessel);
    return r.fulfill({ json: null });
  });
  // Weitergegebene Fragen (#2523): `x.aufrufe` hält fest, was angekommen ist.
  x.aufrufe = [];
  await s.route(/\/api\/kennenlernen\/probe-fragen\/(gefragt|weiter|zuruecknehmen|konto)/, (r) => {
    const pfad = new URL(r.request().url()).pathname.replace('/api/kennenlernen/probe-fragen/', '');
    x.aufrufe.push([pfad, r.request().postDataJSON()]);
    x.dann?.(pfad);
    return r.fulfill({ json: { mappen: x.eingerichtet ?? [], offen: x.offen ?? [], ergebnis: { mappen: {}, liste: [] } } });
  });
  return x;
}
