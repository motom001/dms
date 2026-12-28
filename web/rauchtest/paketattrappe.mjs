/** Werkbank → Pakete ohne Internet: Katalog, installierte Pakete, Vorschau und Update als Attrappe für die Rauchtests. */

/** Ein Paket im Katalog der Attrappe: Versionen neueste zuerst; mehr: Angaben je Version (abhaengigkeiten, ergaenzt, sprache …). */
export function katalogPaket(id, name, versionen, mehr = {}, jeVersion = {}) {
  return {
    id,
    name,
    beschreibung: `${name} für die Ablage. Ein zweiter Satz.`,
    autor: { name: 'Ablago-Projekt', github: '' },
    lizenz: 'Apache-2.0',
    aktuell: versionen[0],
    herausgeber: 'app.ablago',
    ...mehr,
    versionen: versionen.map((version) => ({
      version,
      dms: '>=0.0.0',
      abhaengigkeiten: {},
      inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
      code: false,
      archiv: `${id}.zip`,
      sha256: '0'.repeat(64),
      groesse: 2048,
      veroeffentlicht: '2026-11-01T00:00:00Z',
      quelle: '',
      readme: '',
      changelog: '',
      ...jeVersion,
    })),
  };
}
/** Ein installiertes Paket der Attrappe (Herkunft: offizieller Katalog). */
export function installiertesPaket(id, name, version, mehr = {}) {
  return {
    id,
    name,
    version,
    beschreibung: `${name} für die Ablage.`,
    lizenz: 'Apache-2.0',
    autor: { name: 'Ablago-Projekt', github: '' },
    herausgeber: 'app.ablago',
    herausgeberGeprueft: true,
    herkunft: { art: 'katalog', url: '' },
    installiert: '2026-10-01T08:00:00Z',
    installiertVon: null,
    aktualisiert: null,
    aktualisiertVon: null,
    typen: {},
    sichten: {},
    abhaengigkeiten: {},
    ...mehr,
  };
}
/** Vorschau eines Updates in der Attrappe – nur, was die Seite braucht; mehr: Rechte, Probleme, Abhängigkeiten … */
export function updateVorschau(p, version, mehr = {}) {
  return {
    paket: {
      id: p.id,
      name: p.name,
      version,
      beschreibung: p.beschreibung,
      lizenz: p.lizenz,
      autor: p.autor,
      dms: '>=0.0.0',
      abhaengigkeiten: {},
      readme: null,
      changelog: null,
      quelle: null,
      herausgeber: 'app.ablago',
      herausgeberGeprueft: true,
    },
    dmsVersion: 'rauchtest',
    dmsOk: true,
    installiert: p.version,
    update: true,
    herkunft: p.herkunft,
    umzug: null,
    herausgeberBestaetigen: null,
    pruefung: null,
    abhaengigkeiten: [],
    typen: [],
    sichten: [],
    beispiele: 0,
    beispielDokumente: { anzahl: 0, bytes: 0 },
    vorgaben: [],
    ergaenzungen: [],
    umbau: [],
    probleme: [],
    fehlercodes: [],
    namenskonflikte: [],
    hinweise: [],
    automatisierungen: [],
    einstellungen: null,
    laeufer: null,
    sprache: null,
    ...mehr,
  };
}

/** Der Lauf auf dem Server (#2646): Mit fertig(lauf, ergebnis) ist er gleich zu Ende; „gesehen“ räumt ihn weg. */
export async function laufAttrappe(s) {
  let stand = null;
  await s.route('**/api/werkbank/pakete/ablauf/fortschritt', (r) => r.fulfill({ json: stand }));
  await s.route('**/api/werkbank/pakete/ablauf/gesehen', (r) => {
    stand = null;
    return r.fulfill({ json: { ok: true } });
  });
  const grund = { art: 'pakete', phase: 'installieren', nr: 1, anzahl: 1, fertig: 1, von: 2, sekunden: 1 };
  return {
    laeuft: (lauf, name) => {
      stand = { ...grund, lauf, name, laeuft: true };
    },
    fertig: (lauf, ergebnis) => {
      stand = { ...grund, lauf, name: null, laeuft: false, ergebnis };
    },
  };
}

/**
 * Pakete ohne Internet: Die Rauchtests haben keinen Katalog – Katalog, installierte Pakete, Vorschau und Update kommen
 * aus dieser Attrappe. Der Rest der Seite (Selbst erstellt, Menü „Mappe“ …) ist echt. Liefert den Zustand: installierte
 * Pakete (ändern sich mit jedem Update) und die Reihenfolge der Updates. scheitert: Ids, deren Update 409 meldet;
 * nichtErlaubt: Id und Grund nach „Was Ablago darf“ (#2645); sprachen: Sprachen der Dokumente beim Abruf (#2382); halt: hält ein Update an, bis sein Versprechen erfüllt ist.
 */
export async function paketeAttrappe(
  s,
  { installiert = [], katalog = [], vorschau = {}, scheitert = [], empfohlen, sprachen, halt, nichtErlaubt = {} },
) {
  const z = {
    installiert: installiert.map((p) => ({ ...p })),
    updates: [],
    anfragen: [],
    katalogUrl: '',
    nichtErlaubt: { ...nichtErlaubt },
  };
  await s.route('**/api/werkbank/pakete', async (r) => {
    if (r.request().method() !== 'GET') return r.fallback();
    const echt = await (await r.fetch()).json();
    z.katalogUrl = echt.katalogUrl;
    for (const p of z.installiert) if (!p.herkunft.url) p.herkunft = { art: 'katalog', url: echt.katalogUrl };
    await r.fulfill({ json: { ...echt, installiert: z.installiert } });
  });
  await s.route('**/api/werkbank/pakete/stufen', (r) =>
    r.fulfill({
      json: {
        signiert: true,
        pakete: katalog.map((p) => ({
          id: p.id,
          stufe: 'vorlagen',
          erlaubt: !(p.id in z.nichtErlaubt),
          grund: z.nichtErlaubt[p.id],
          netz: [],
          adressen: [],
        })),
      },
    }),
  );
  await s.route('**/api/werkbank/pakete/katalog', (r) =>
    r.fulfill({
      json: {
        kataloge: [
          {
            url: z.katalogUrl,
            offiziell: true,
            katalog: {
              format: 1,
              erstellt: '2026-11-14T08:00:00Z',
              quelle: 'https://github.com/motom001/dms-registry',
              pakete: katalog,
              ...(empfohlen ? { empfohlen } : {}),
            },
            fehler: null,
            pruefung: null,
          },
        ],
        abgerufen: new Date().toISOString(),
        ...(sprachen ? { sprachen } : {}),
      },
    }),
  );
  await s.route('**/api/werkbank/pakete/vorschau', (r) => {
    const { id, version } = r.request().postDataJSON();
    const p = z.installiert.find((x) => x.id === id);
    return r.fulfill({ json: (vorschau[id] ?? ((x) => updateVorschau(x, version)))(p, version) });
  });
  // Die Paketseite fragt nach Umwandlungen (#534) – die Pakete der Attrappe haben keine.
  await s.route('**/api/werkbank/pakete/*/umwandlungen', (r) => r.fulfill({ json: { felder: [], vorgaenge: [] } }));
  await s.route('**/api/werkbank/pakete/*/aktualisieren', async (r) => {
    const id = decodeURIComponent(new URL(r.request().url()).pathname.split('/').at(-2));
    await halt?.(id);
    const { version } = r.request().postDataJSON();
    z.updates.push(id);
    z.anfragen.push({ id, ...r.request().postDataJSON() });
    if (scheitert.includes(id)) return r.fulfill({ status: 409, json: { fehler: 'Das Archiv lässt sich nicht laden.' } });
    const p = z.installiert.find((x) => x.id === id);
    Object.assign(p, { version, aktualisiert: new Date().toISOString() });
    return r.fulfill({ json: p });
  });
  // Mehrere auf einmal (#2486): Plan ohne Fragen; Installieren legt an, was nicht in scheitert steht.
  const teile = (ids) => ids.map((id) => katalog.find((p) => p.id === id));
  await s.route('**/api/werkbank/pakete/ablauf/plan', (r) =>
    r.fulfill({
      json: {
        pakete: teile(r.request().postDataJSON().pakete).map((p) => ({
          schluessel: p.id,
          id: p.id,
          name: p.name,
          version: p.aktuell,
          gewaehlt: true,
          fuer: [],
          ergaenzt: null,
          einstellungen: [],
          vorschau: updateVorschau({ ...p, version: null, herkunft: null }, p.aktuell, {
            update: false,
            ...(z.nichtErlaubt[p.id] ? { fehlercodes: ['darf'], probleme: [z.nichtErlaubt[p.id]] } : {}),
          }),
        })),
        probleme: [],
        herkunft: null,
        herkunftBestaetigen: false,
        rechte: { bestaetigen: false, stand: 'leer' },
        auswahl: { typen: [], benutzer: [], rollen: [], sichten: [] },
      },
    }),
  );
  const lauf = await laufAttrappe(s);
  await s.route('**/api/werkbank/pakete/ablauf/starten', (r) => {
    const e = r.request().postDataJSON();
    z.anfragen.push(e);
    const [gut, schlecht] = [false, true].map((x) => teile(e.pakete).filter((p) => scheitert.includes(p.id) === x));
    z.installiert.push(...gut.map((p) => installiertesPaket(p.id, p.name, p.aktuell)));
    const fehlgeschlagen = schlecht.map((p) => ({ id: p.id, name: p.name, meldung: 'Das Archiv lässt sich nicht laden.', gruende: [] }));
    lauf.fertig(e.lauf, {
      installiert: gut.map((p) => ({ id: p.id, name: p.name, version: p.aktuell, einstellungen: 'keine' })),
      nichtInstalliert: [],
      fehlgeschlagen,
      fehler: fehlgeschlagen[0] ?? null,
    });
    return r.fulfill({ json: { lauf: e.lauf } });
  });
  return z;
}

/** Pakete dazuholen (#1048): Empfehlungsliste im Katalog, zwei Sprachen, Zusatzsprachen der installierten Texterkennung. */
export const PAKETE_DAZU = {
  installiert: [installiertesPaket('basis', 'Basis', '1.7.0'), installiertesPaket('texterkennung', 'Texterkennung', '2.0.0')],
  empfohlen: ['basis', 'haushalt', 'texterkennung', 'benachrichtigungen', 'vertraege', 'rechnungen', 'trennblatt', 'sicherung_webdav'],
  katalog: [
    katalogPaket('basis', 'Basis', ['1.7.0']),
    katalogPaket('haushalt', 'Haushalt', ['1.2.0']),
    katalogPaket('vertraege', 'Verträge', ['1.1.0']),
    katalogPaket('trennblatt', 'Trennblatt', ['1.0.0']),
    katalogPaket('fahrzeuge', 'Fahrzeuge', ['1.1.0']),
    katalogPaket('texterkennung', 'Texterkennung', ['2.0.0']),
    katalogPaket('sprache_fr', 'Französisch', ['1.0.0'], { kuerzel: 'FR' }, { sprache: { kennung: 'fr', maschinell: true } }),
    katalogPaket('sprache_es', 'Spanisch', ['1.0.0'], { kuerzel: 'ES' }, { sprache: { kennung: 'es', maschinell: true } }),
    katalogPaket(
      'texterkennung.fra',
      'Texterkennung – Zusatzsprache Französisch',
      ['1.0.0'],
      {},
      { ergaenzt: { paket: 'texterkennung', gruppe: 'Weitere Sprachen' }, abhaengigkeiten: { texterkennung: '>=2.0.0' } },
    ),
  ],
};
