/**
 * Prüfstand (#1679): Bericht aus einem oder mehreren Läufen – JSON (alles, auch je Dokument) und Markdown (Kennzahlen
 * je Lauf, nach Seltenheit, Form und Absender, je Weg, Ungleichgewicht) mit Vergleich zum letzten Bericht. Verglichen
 * wird je Lauf nur über die Dokument-Ids, die beide Berichte haben; schlechtere Zahlen stehen als Hinweis da.
 */
import { anteil, auswerten, bewerte, feldarten, WEGE } from './wertung.mjs';
import { KI_PAKET } from './ki.mjs';

const NAMEN = {
  typ1: 'Mappentyp Platz 1',
  typ3: 'Mappentyp unter den ersten 3',
  vorschlag: 'Vorschlag (über der Schwelle) richtig',
  nichts: 'ohne passenden Typ: richtig nichts vorgeschlagen',
  sicherFalsch: '„sicher“, aber falscher Typ',
  fuellVorn: 'aufgefüllter Typ fälschlich vorn',
  absender: 'Absender Platz 1',
  ziel1: 'Zielmappe Platz 1',
  ziel3: 'Zielmappe unter den ersten 3',
  felder: 'Felder richtig',
};
/** Kennzahlen, bei denen weniger besser ist. */
const WENIGER_BESSER = new Set(['sicherFalsch', 'fuellVorn']);
/** Ab so vielen Prozentpunkten gilt eine Änderung als Hinweis. */
const SPIELRAUM = 0.5;

const zelle = (k) => (k?.von ? `${anteil(k).toFixed(1)} % (${k.ja}/${k.von})` : '–');

/** Mittel und 90-%-Wert (nächster Rang) einer Liste von Millisekunden; null ohne Werte. */
export function zeiten(ms) {
  const w = ms.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!w.length) return null;
  return { mittel: w.reduce((a, b) => a + b, 0) / w.length, p90: w[Math.ceil(0.9 * w.length) - 1], n: w.length };
}
const sek = (ms) => `${(ms / 1000).toFixed(1)} s`;
const zeitZelle = (z) => (z ? `${sek(z.mittel)} · ${sek(z.p90)}` : '–');

/** Kennzahlen eines Laufs, wahlweise nur über bestimmte Ids. */
function kennzahlen(lauf, ids) {
  const erg = ids ? lauf.ergebnisse.filter((e) => ids.has(e.id)) : lauf.ergebnisse;
  return auswerten(erg);
}

/** Vergleich je Lauf (gleicher Name) über gemeinsame Ids; liefert Zeilen und Hinweise auf Verschlechterungen. */
export function vergleiche(neu, alt) {
  const zeilen = [];
  const hinweise = [];
  const dokumente = [];
  for (const [name, lauf] of Object.entries(neu.laeufe)) {
    const vorher = alt?.laeufe?.[name];
    if (!vorher) continue;
    const ids = new Set(lauf.ergebnisse.map((e) => e.id).filter((id) => vorher.ergebnisse.some((x) => x.id === id)));
    const a = kennzahlen(vorher, ids).gesamt;
    const b = kennzahlen(lauf, ids).gesamt;
    for (const k of Object.keys(NAMEN)) {
      if (!a[k]?.von && !b[k]?.von) continue;
      const d = (anteil(b[k]) ?? 0) - (anteil(a[k]) ?? 0);
      const schlechter = WENIGER_BESSER.has(k) ? d > SPIELRAUM : d < -SPIELRAUM;
      zeilen.push({ lauf: name, kennzahl: k, vorher: anteil(a[k]), jetzt: anteil(b[k]), schlechter, ids: ids.size });
      if (schlechter)
        hinweise.push(`${name}: ${NAMEN[k]} schlechter (${anteil(a[k])} % → ${anteil(b[k])} %, ${ids.size} gleiche Dokumente)`);
    }
    const altNach = new Map(vorher.ergebnisse.map((e) => [e.id, bewerte(e)]));
    for (const e of lauf.ergebnisse) {
      const x = altNach.get(e.id);
      if (x?.typ1 && bewerte(e).typ1 === false) dokumente.push(`${name}: ${e.id}`);
    }
  }
  return { zeilen, hinweise, dokumente };
}

function tabelle(kopf, zeilen) {
  return [
    `| ${kopf.join(' | ')} |`,
    `|${kopf.map((_, i) => (i ? '---:' : '---')).join('|')}|`,
    ...zeilen.map((z) => `| ${z.join(' | ')} |`),
  ];
}

function gruppenTabelle(laeufe, gruppe) {
  const werte = [...new Set(laeufe.flatMap(([, l]) => Object.keys(l.k.nach[gruppe])))].sort();
  return tabelle(
    [gruppe, ...laeufe.map(([n]) => n)],
    werte.map((w) => [
      w,
      ...laeufe.map(([, l]) => {
        const g = l.k.nach[gruppe][w];
        return g ? `Typ ${zelle(g.typ1)} · Abs. ${zelle(g.absender)} · Felder ${zelle(g.felder)}` : '–';
      }),
    ]),
  );
}

/** Felder je Feldart (#1693): je Lauf richtig (Anteil), falsch, fehlt und „sicher“, aber falsch. */
function feldartTabelle(laeufe) {
  const je = laeufe.map(([, l]) => feldarten(l.ergebnisse));
  const arten = [...new Set(je.flatMap((x) => Object.keys(x)))].sort();
  if (!arten.length) return [];
  return [
    '## Felder je Feldart',
    '',
    ...tabelle(
      ['Feldart', ...laeufe.map(([n]) => n)],
      arten.map((a) => [
        a,
        ...je.map((x) => {
          const k = x[a];
          if (!k) return '–';
          const von = k.richtig + k.falsch + k.fehlt;
          return `richtig ${zelle({ ja: k.richtig, von })} · falsch ${k.falsch} · fehlt ${k.fehlt} · „sicher“, aber falsch ${k.sicherFalsch}`;
        }),
      ]),
    ),
    '',
    '„sicher“ heißt bei Feldern: Sicherheit „hoch“. Die Feldart ist die eingestellte Erkennungsart, sonst die aus Feldart, Format und Bezeichnung.',
  ];
}

/** Wie oft ein Weg eines Pakets („ki“, „aehnlichkeit“) je Dokument geantwortet hat (ok, leer, fehler, aus, gesperrt). */
function kiStaende(ergebnisse, weg = 'ki') {
  const n = {};
  for (const e of ergebnisse) for (const w of e.wegeStand ?? []) if (w.weg === weg) n[w.stand] = (n[w.stand] ?? 0) + 1;
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} ${v}`)
    .join(' · ');
}

/** Wie oft die Vorberechnung den KI-Dienst gefragt bzw. gespart hat (#1933) – aus dem Stand je Post. */
function kiStufen(ergebnisse) {
  const n = (s) => ergebnisse.filter((e) => e.kiStufe === s).length;
  return n('gefragt') + n('gespart') ? `${n('gefragt')} · ${n('gespart')}` : '–';
}

/** Der Lauf ohne Lernen zu einem Lernlauf: „lernen“ → „messen“, „lernen-ki“ → „messen-ki“. */
const ohneLernen = (name) => name.replace(/^lernen/, 'messen');

/**
 * Lernen gegen Messen (#2013): Lernlauf und Lauf ohne Lernen über dieselben Dokumente – insgesamt und beim zweiten Brief
 * eines bekannten Absenders. Hier zeigt sich, ob Ablago aus den Zuordnungen lernt.
 */
function lernAbschnitt(laeufe) {
  const je = new Map(laeufe);
  const paare = laeufe.filter(([n, l]) => l.lernen && n !== ohneLernen(n) && je.has(ohneLernen(n)));
  if (!paare.length) return [];
  const zeilen = [];
  for (const [n, l] of paare) {
    const m = je.get(ohneLernen(n));
    const ids = new Set(l.ergebnisse.map((e) => e.id).filter((id) => m.ergebnisse.some((x) => x.id === id)));
    const a = auswerten(m.ergebnisse.filter((e) => ids.has(e.id)));
    const b = auswerten(l.ergebnisse.filter((e) => ids.has(e.id)));
    const zeile = (titel, x, y) => {
      const d = x?.von && y?.von ? anteil(y) - anteil(x) : null;
      zeilen.push([`${n} gegen ${ohneLernen(n)}`, titel, zelle(x), zelle(y), d === null ? '–' : `${d >= 0 ? '+' : ''}${d.toFixed(1)}`]);
    };
    zeile('Mappentyp Platz 1', a.gesamt.typ1, b.gesamt.typ1);
    zeile('Mappentyp Platz 1, Absender bekannt', a.nach.absender.bekannt?.typ1, b.nach.absender.bekannt?.typ1);
    zeile('Zielmappe Platz 1', a.gesamt.ziel1, b.gesamt.ziel1);
    zeile(
      'Weg „Absender“ geliefert',
      { ja: a.wege.absender?.geliefert ?? 0, von: ids.size },
      { ja: b.wege.absender?.geliefert ?? 0, von: ids.size },
    );
  }
  return [
    '',
    '## Lernen gegen Messen',
    '',
    ...tabelle(['Läufe', 'Kennzahl', 'ohne Lernen', 'mit Lernen', 'Punkte'], zeilen),
    '',
    'Im Lernlauf legt das Werkzeug jede Post nach dem Messen in die richtige Mappe, wie es ein Mensch beim Übernehmen täte (die Post wird dabei aufgelöst). „Absender bekannt“: Vom selben Absender kam schon Post.',
  ];
}

/** Wie oft die Ähnlichkeit etwas fand, nichts fand oder noch keine Vergleichsdaten hatte (#2013); leer = kein Paket. */
function aehnlichStaende(ergebnisse) {
  const namen = { ok: 'gefunden', leer: 'nichts gefunden', unfertig: 'noch nicht fertig' };
  const n = {};
  for (const e of ergebnisse)
    for (const w of e.wegeStand ?? []) {
      if (w.weg !== 'aehnlichkeit') continue;
      const s = w.unfertig ? 'unfertig' : w.stand;
      n[s] = (n[s] ?? 0) + 1;
    }
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${namen[k] ?? k} ${v}`)
    .join(' · ');
}

/** Ähnlichkeit (Paket „KI lokal – Ähnlichkeit“): je Lauf, wie oft der Weg geantwortet hat – oder dass er fehlt. */
function aehnlichAbschnitt(laeufe) {
  const mit = laeufe.filter(
    ([, l]) => (l.zusatz ?? []).includes('ki_aehnlich') || l.ergebnisse.some((e) => e.wegeStand?.some((w) => w.weg === 'aehnlichkeit')),
  );
  if (!mit.length) return [];
  return [
    '',
    '## Ähnlichkeit',
    '',
    ...tabelle(
      ['', ...mit.map(([n]) => n)],
      [['„Wohin gehört das?“', ...mit.map(([, l]) => aehnlichStaende(l.ergebnisse) || 'nicht installiert')]],
    ),
    '',
    '„nichts gefunden“: Das Paket hat geantwortet, aber keinen Typ gefunden. „noch nicht fertig“: Dem Paket fehlten noch Vergleichsdaten. „nicht installiert“: Der Weg kam in keinem Dokument vor.',
  ];
}

/** KI-Dienst (Lauf mit --ki): Modell, Einstellungen, Verbrauch und geschätzte Kosten – nie der Schlüssel. */
function kiAbschnitt(laeufe) {
  const mit = laeufe.filter(([, l]) => l.ki);
  if (!mit.length) return [];
  const v = (l, k) => l.ki.verbrauch?.[k] ?? 0;
  return [
    '',
    '## KI-Dienst',
    '',
    ...tabelle(
      ['', ...mit.map(([n]) => n)],
      [
        ['Anbieter · Modell', ...mit.map(([, l]) => `${l.ki.anbieter} · ${l.ki.modell}`)],
        ['Dienst', ...mit.map(([, l]) => l.ki.dienst ?? '–')],
        [
          'Antwort · Kontext · Zeitgrenze',
          ...mit.map(([, l]) =>
            [l.ki.antwortlaenge ?? 'Vorgabe', l.ki.kontext ?? 'Vorgabe', l.ki.zeitgrenze ? `${l.ki.zeitgrenze} s` : 'Vorgabe'].join(' · '),
          ),
        ],
        [
          '„Wohin gehört das?“ · Ausfüllen',
          ...mit.map(([, l]) => `${l.ki.klassifizieren === false ? 'aus' : 'an'} · ${l.ki.ausfuellen === false ? 'aus' : 'an'}`),
        ],
        [
          'Eigene Hinweise (Wohin · Ausfüllen)',
          ...mit.map(
            ([, l]) =>
              `${l.ki.hinweisWohin ? `„${l.ki.hinweisWohin}“` : '–'} · ${l.ki.hinweisAusfuellen ? `„${l.ki.hinweisAusfuellen}“` : '–'}`,
          ),
        ],
        ['KI fragen', ...mit.map(([, l]) => (l.ki.wann === 'immer' ? 'bei jedem Brief' : 'nur bei unsicheren Briefen'))],
        ['Briefe mit KI · ohne (sicher genug)', ...mit.map(([, l]) => kiStufen(l.ergebnisse))],
        ['„Wohin gehört das?“ geantwortet', ...mit.map(([, l]) => kiStaende(l.ergebnisse) || '–')],
        ['Aufrufe (Fehler, Zeit um)', ...mit.map(([, l]) => `${v(l, 'aufrufe')} (${v(l, 'fehler')}, ${v(l, 'zeitueberschreitungen')})`)],
        ['Aufrufe je Dokument', ...mit.map(([, l]) => (l.ergebnisse.length ? (v(l, 'aufrufe') / l.ergebnisse.length).toFixed(1) : '–'))],
        [
          'Von der Prüfung verworfen (Wohin · Ausfüllen)',
          ...mit.map(([, l]) => {
            const x = verworfen(l.ergebnisse);
            return `${x.wohin} · ${x.ausfuellen} von ${x.abfragen} Abfragen`;
          }),
        ],
        ['Token hinein · heraus', ...mit.map(([, l]) => `${v(l, 'tokenEin')} · ${v(l, 'tokenAus')}`)],
        ['Kosten geschätzt', ...mit.map(([, l]) => `${Number(v(l, 'kostenUsd')).toFixed(2)} USD (Budget ${l.ki.budget ?? '–'})`)],
        ['Abgebrochen', ...mit.map(([, l]) => l.abgebrochen ?? 'nein')],
      ],
    ),
    '',
    'Kosten aus den Token, die der Dienst meldet, mal Listenpreis; die Rechnung des Anbieters ist maßgeblich. „Verworfen“: Angaben des KI-Assistenten, die die Prüfung des Kerns nicht übernommen hat (unbekannter Typ, Wert passt nicht zum Feld oder steht nicht im Dokument). Der Dienst steht nur als Hostname da, eine Adresse aus dem eigenen Netz als „eigenes Netz“.',
  ];
}

/** Was die Prüfung des Kerns von den Antworten des KI-Assistenten verworfen hat (#1698). */
function verworfen(ergebnisse) {
  let wohin = 0;
  let ausfuellen = 0;
  let abfragen = 0;
  for (const e of ergebnisse) {
    for (const w of e.wegeStand ?? []) if (w.weg === 'ki') wohin += w.verworfen ?? 0;
    const a = e.ausfuellen?.[KI_PAKET];
    if (a) {
      ausfuellen += a.verworfen;
      abfragen += a.abfragen;
    }
  }
  return { wohin, ausfuellen, abfragen };
}

/** Der Lauf ohne KI-Assistent zu einem Lauf mit: „ki-assistent“ → „messen“, „lernen-ki-assistent“ → „lernen“, „messen-claude“ → „messen“. */
export const ohneKi = (name) => (name === 'ki-assistent' ? 'messen' : name.replace(/-(ki-assistent|claude|dienst)$/, ''));

/**
 * Mit und ohne KI-Assistent (#1698): je Lauf mit KI der Lauf ohne KI derselben Version, über dieselben Dokumente –
 * Kennzahlen, Zeit je Dokument und Punkte Unterschied.
 */
function kiVergleichAbschnitt(laeufe) {
  const je = new Map(laeufe);
  const paare = laeufe.filter(([n, l]) => l.ki && ohneKi(n) !== n && je.has(ohneKi(n)));
  if (!paare.length) return [];
  const zeilen = [];
  for (const [n, l] of paare) {
    const m = je.get(ohneKi(n));
    const ids = new Set(l.ergebnisse.map((e) => e.id).filter((id) => m.ergebnisse.some((x) => x.id === id)));
    const a = auswerten(m.ergebnisse.filter((e) => ids.has(e.id))).gesamt;
    const b = auswerten(l.ergebnisse.filter((e) => ids.has(e.id))).gesamt;
    for (const k of Object.keys(NAMEN)) {
      if (!a[k]?.von && !b[k]?.von) continue;
      const d = a[k]?.von && b[k]?.von ? anteil(b[k]) - anteil(a[k]) : null;
      zeilen.push([
        `${n} gegen ${ohneKi(n)}`,
        NAMEN[k],
        zelle(a[k]),
        zelle(b[k]),
        d === null ? '–' : `${d >= 0 ? '+' : ''}${d.toFixed(1)}`,
      ]);
    }
    const za = zeiten(m.ergebnisse.filter((e) => ids.has(e.id)).map((e) => e.msErkennung));
    const zb = zeiten(l.ergebnisse.filter((e) => ids.has(e.id)).map((e) => e.msErkennung));
    zeilen.push([
      `${n} gegen ${ohneKi(n)}`,
      'Erkennung je Dokument (Mittel · 90 %)',
      zeitZelle(za),
      zeitZelle(zb),
      za && zb ? `${zb.mittel >= za.mittel ? '+' : '−'}${sek(Math.abs(zb.mittel - za.mittel))}` : '–',
    ]);
  }
  return [
    '',
    '## Mit und ohne KI-Assistent',
    '',
    ...tabelle(['Läufe', 'Kennzahl', 'ohne KI', 'mit KI', 'Punkte'], zeilen),
    '',
    'Beide Läufe über dieselben Dokumente, je mit einer frischen Ablago. Bei „sicher“, aber falscher Typ ist weniger besser. Die Spalte „Punkte“ zeigt bei der Zeit den Unterschied in Sekunden.',
  ];
}

/** Markdown des Berichts. */
export function markdown(bericht, vergleich) {
  const laeufe = Object.entries(bericht.laeufe).map(([n, l]) => [n, { ...l, k: auswerten(l.ergebnisse) }]);
  const z = [
    `# Prüfstand Erkennung – ${bericht.erstellt.slice(0, 10)}`,
    '',
    `- Satz: ${bericht.satz.name ?? '–'} · Commit \`${bericht.satz.commit || '–'}\` · ${bericht.satz.dokumente} Dokumente`,
    `- Ablago: ${bericht.ablago?.version ?? '–'}${bericht.ablago?.image ? ` (${bericht.ablago.image})` : ''}`,
    `- Pakete: ${(bericht.ablago?.pakete ?? []).map((p) => `${p.id} ${p.version}`).join(', ') || '–'}`,
    '',
    '## Kennzahlen je Lauf',
    '',
    ...tabelle(
      ['Kennzahl', ...laeufe.map(([n]) => n)],
      [
        ['Dokumente gemessen', ...laeufe.map(([, l]) => String(l.k.gesamt.dokumente))],
        ...Object.entries(NAMEN).map(([k, n]) => [n, ...laeufe.map(([, l]) => zelle(l.k.gesamt[k]))]),
        ['ohne Text', ...laeufe.map(([, l]) => String(l.k.ohneText))],
        ['Typ nicht installiert', ...laeufe.map(([, l]) => String(l.k.typFehlt))],
        ['Zeit je Dokument (Mittel · 90 %)', ...laeufe.map(([, l]) => zeitZelle(zeiten(l.ergebnisse.map((e) => e.ms))))],
        ['davon Erkennung (Mittel · 90 %)', ...laeufe.map(([, l]) => zeitZelle(zeiten(l.ergebnisse.map((e) => e.msErkennung))))],
        ['Dauer', ...laeufe.map(([, l]) => `${Math.round((l.dauerS ?? 0) / 60)} min`)],
      ],
    ),
    '',
    `„sicher“ heißt wie in „Wie sicher ist Ablago?“: Sicherheit ab 0,75 (bzw. der Schwelle). Absender zählt nur mit einer Mappe für den Absender, Zielmappe nur, wenn die Mappe vor dem Dokument schon da war. Zeit je Dokument: vom Hochladen bis zum letzten Vorschlag; „davon Erkennung“: ab dem fertigen Text (Absender, „Wohin gehört das?“, Ausfüllen). „Ohne passenden Typ“ sind Werbung, Newsletter und Ähnliches (\`erwartung.mappe: keine\`): Richtig ist, keinen Typ über der Schwelle vorzuschlagen; ein „sicherer“ Typ zählt dort als „sicher, aber falsch“.`,
  ];
  const ungl = laeufe.filter(([, l]) => l.auffuellen !== undefined && l.auffuellen !== null);
  if (ungl.length)
    z.push(
      '',
      '## Bei Ungleichgewicht',
      '',
      ...tabelle(
        ['aufgefüllt', 'Typ', 'Platz 1', 'Top 3', 'aufgefüllter Typ fälschlich vorn', '„sicher“, aber falsch'],
        ungl.map(([, l]) => [
          String(l.auffuellen),
          l.fuellTyp ?? '–',
          zelle(l.k.gesamt.typ1),
          zelle(l.k.gesamt.typ3),
          zelle(l.k.gesamt.fuellVorn),
          zelle(l.k.gesamt.sicherFalsch),
        ]),
      ),
    );
  for (const g of ['seltenheit', 'form', 'absender']) z.push('', `## Nach ${g}`, '', ...gruppenTabelle(laeufe, g));
  z.push(
    '',
    '## Je Weg („Wohin gehört das?“)',
    '',
    ...tabelle(
      ['Weg', ...laeufe.map(([n]) => n)],
      WEGE.map((w) => [
        w,
        ...laeufe.map(([, l]) =>
          l.k.wege[w].geliefert
            ? `${l.k.wege[w].geliefert}× · Platz 1 ${zelle(l.k.wege[w].typ1)} · Top 3 ${zelle(l.k.wege[w].typ3)}`
            : 'nichts geliefert',
        ),
      ]),
    ),
  );
  z.push(...lernAbschnitt(laeufe));
  z.push(...aehnlichAbschnitt(laeufe));
  z.push(...kiAbschnitt(laeufe));
  z.push(...kiVergleichAbschnitt(laeufe));
  z.push('', ...feldartTabelle(laeufe));
  z.push('', '## Vergleich zum letzten Bericht', '');
  if (!vergleich?.zeilen.length) z.push('Kein früherer Bericht mit denselben Läufen.');
  else {
    z.push(...(vergleich.hinweise.length ? vergleich.hinweise.map((h) => `> **Hinweis:** ${h}`) : ['Keine Kennzahl schlechter.']), '');
    z.push(
      ...tabelle(
        ['Lauf', 'Kennzahl', 'vorher', 'jetzt', ''],
        vergleich.zeilen.map((x) => [
          x.lauf,
          NAMEN[x.kennzahl],
          `${x.vorher ?? '–'} %`,
          `${x.jetzt ?? '–'} %`,
          x.schlechter ? 'schlechter' : '',
        ]),
      ),
    );
    if (vergleich.dokumente.length)
      z.push(
        '',
        `Mappentyp vorher auf Platz 1, jetzt nicht: ${vergleich.dokumente.slice(0, 40).join(', ')}${vergleich.dokumente.length > 40 ? ' …' : ''}`,
      );
  }
  const hinweise = [...new Set(laeufe.flatMap(([, l]) => l.hinweise ?? []))];
  if (hinweise.length)
    z.push(
      '',
      '## Hinweise beim Aufbau',
      '',
      ...hinweise.slice(0, 60).map((h) => `- ${h}`),
      ...(hinweise.length > 60 ? [`- … und ${hinweise.length - 60} weitere`] : []),
    );
  return `${z.join('\n')}\n`;
}
