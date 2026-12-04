/**
 * Eigene Lint-Regeln für Ablago (#899), als JS-Plugin für OXLint (#1844; vorher ESLint). Die Schnittstelle ist die von
 * ESLint – die Regeln liefen unverändert unter beiden.
 *
 * - `ablago/handler-laenge`: Zeilen je Funktion für Routendateien (`*.routen.ts`, #960), gezählt wie
 *   `max-lines-per-function` (ohne Leerzeilen und Kommentarzeilen). Gemessen wird jede Funktion **außer** der äußeren
 *   Registrierfunktion – das ist eine Funktion auf oberster Ebene, die exportiert wird
 *   (`export function bereichRouten(app) { app.get(…, async () => {…}) }`). Jeder Handler darin zählt für sich,
 *   ebenso nicht exportierte Hilfsfunktionen der Datei.
 * - `ablago/bausteine`: rohe Bedienelemente in der Oberfläche (#968, „Neues streng“). `<button>` ist ein Fehler –
 *   dafür gibt es `Knopf`; `<input>`, `<select>` und `<textarea>` sind es, wenn sie nicht in einem Feldrahmen stehen
 *   (`Feld`, `HakenFeld`, `FeldGruppe`). Ausgenommen sind unsichtbare Eingaben (`type="hidden"`, `type="file"` – der
 *   Dateiwähler öffnet sich über einen Knopf –, und solche mit dem Attribut `hidden`, z. B. der Benutzername für den
 *   Passwortmanager neben einem Passwortfeld, #1215) und alles unter `web/src/bausteine/` (dort entstehen die Bausteine).
 *   Seit #1269 auch jedes andere Element, das per `className` wie ein Knopf aussieht (`knopf`, `textknopf` an `<a>`,
 *   `<Link>`, `<label>`, `<span>` …): Wege und Downloads nimmt `KnopfLink` (`to` bzw. `href`), Handlungen `Knopf`.
 *   Der Bestand beim Einführen steht in `lint-bestand.json`; begründete Ausnahmen im Code wie sonst
 *   (`// eslint-disable-next-line ablago/bausteine -- Suchfeld ohne sichtbare Beschriftung`).
 * - `ablago/knopf-farben`: keine Farbklassen über `className` am Baustein Knopf (#1210) – `gefahr`, `gefahr-rand`,
 *   `gruen`, `primaer` an `Knopf`, `KnopfLink` und `knopfAussehen({ className })`. Die Farbe kommt aus der Art: `haupt`
 *   (blau), `anlegen` (grün, „+ …“), `gefahr` (mit Rückfrage). Geprüft werden alle festen Texte im Wert (auch in
 *   Bedingungen und Vorlagen-Texten). Der Bestand beim Einführen steht in `lint-bestand.json`.
 * - `ablago/gemerkte-formate`: auf dem Server und im gemeinsamen Code kein `toLocaleString(…, {…})` (auch
 *   `toLocaleDateString`, `toLocaleTimeString`) mit Optionen und kein `new Intl.DateTimeFormat`/`Intl.NumberFormat` (#1335).
 *   Jeder solche Aufruf baut ein neues Format; in Schleifen (Export, Titel, Auskunft) wächst so Speicher außerhalb der
 *   Halde (#970). Dafür gibt es die gemerkten Formate aus `shared/src/region.ts` (`datumsformat`, `zahlformat`,
 *   `zeitText`, `tagIn`). Ohne Optionen merkt sich V8 das Format selbst – das bleibt erlaubt. Der Bestand beim
 *   Einführen steht in `lint-bestand.json`; begründete Ausnahmen im Code wie sonst.
 * - `ablago/fehler-nicht-verschlucken`: kein leerer Fehlerbehandler (#1782).
 * - `ablago/ausnahme-begruenden`: Ausnahmen im Code (`eslint-disable…` bzw. `oxlint-disable…`) nennen die Regel und
 *   einen Grund nach „--“ (`// eslint-disable-next-line regel -- Grund`). Ersetzt `require-description` und
 *   `no-unlimited-disable` aus eslint-plugin-eslint-comments (#1844).
 *
 * Die zweite Schwelle der Komplexität (15 als Hinweis, 20 als Fehler) ist keine eigene Regel mehr: `complexity` meldet
 * ab 15, und `.github/werkzeuge/lint.mjs` teilt die Funde nach ihrer Zahl auf (#1844).
 */

/** Ist `knoten` eine exportierte Funktion auf oberster Ebene (die Registrierfunktion einer Routendatei)? */
function istRegistrierfunktion(knoten) {
  let p = knoten.parent;
  // const bereichRouten = (app) => { … } bzw. = function (app) { … }
  if (p?.type === 'VariableDeclarator') p = p.parent?.parent;
  return p?.type === 'ExportNamedDeclaration' || p?.type === 'ExportDefaultDeclaration';
}

/** Zeilen, die nur aus Kommentar bestehen (wie max-lines-per-function in ESLint mit skipComments). */
function kommentarZeilen(quelltext) {
  const zeilen = new Set();
  for (const k of quelltext.getAllComments()) {
    const vor = quelltext.getTokenBefore(k, { includeComments: false });
    const nach = quelltext.getTokenAfter(k, { includeComments: false });
    let von = k.loc.start.line;
    let bis = k.loc.end.line;
    if (vor && vor.loc.end.line === von) von++;
    if (nach && nach.loc.start.line === bis) bis--;
    for (let z = von; z <= bis; z++) zeilen.add(z);
  }
  return zeilen;
}

/** Methode, Getter oder Setter: gemessen wird die Definition samt Name (wie in ESLint). */
function eingebettet(f) {
  const p = f.parent;
  if (!p || p.value !== f) return false;
  return p.type === 'MethodDefinition' || (p.type === 'Property' && (p.method === true || p.kind === 'get' || p.kind === 'set'));
}

const istIIFE = (f) => f.parent?.type === 'CallExpression' && f.parent.callee === f;

const handlerLaenge = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Zeilen je Handler in Routendateien (Registrierfunktion ausgenommen), #960' },
    schema: [
      {
        type: 'object',
        properties: { max: { type: 'integer' }, skipBlankLines: { type: 'boolean' }, skipComments: { type: 'boolean' } },
        additionalProperties: false,
      },
    ],
    messages: { lang: '{{name}} hat zu viele Zeilen ({{zahl}}). Erlaubt sind {{max}} (#960).' },
  },
  create(context) {
    const { max = 50, skipBlankLines = false, skipComments = false } = context.options[0] ?? {};
    const quelltext = context.sourceCode;
    let kommentare = null;
    const pruefe = (f) => {
      if (istRegistrierfunktion(f) || istIIFE(f)) return;
      const knoten = eingebettet(f) ? f.parent : f;
      if (skipComments && !kommentare) kommentare = kommentarZeilen(quelltext);
      let zahl = 0;
      for (let z = knoten.loc.start.line; z <= knoten.loc.end.line; z++) {
        if (skipComments && kommentare.has(z)) continue;
        if (skipBlankLines && /^\s*$/u.test(quelltext.lines[z - 1])) continue;
        zahl++;
      }
      if (zahl <= max) return;
      const name = f.id?.name ?? (knoten.key?.name ? `Methode ${knoten.key.name}` : 'Funktion');
      context.report({ node: knoten, messageId: 'lang', data: { name, zahl, max } });
    };
    return { FunctionDeclaration: pruefe, FunctionExpression: pruefe, ArrowFunctionExpression: pruefe };
  },
};

/** `eslint-disable…`/`oxlint-disable…` am Anfang eines Kommentars: Art, Regeln und Grund. */
const AUSNAHME = /^\s*(?:eslint|oxlint)-(disable(?:-next-line|-line)?|enable)(?=\s|$)(.*)$/su;

/** Zerlegt einen Kommentartext in Art, Regeln und Grund – oder null, wenn er keine Ausnahme ist. */
export function ausnahmeIn(text) {
  const m = AUSNAHME.exec(text);
  if (!m) return null;
  const [regeln, ...grund] = m[2].split(/\s--\s|\s--$/u);
  return {
    art: m[1],
    regeln: regeln
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean),
    grund: grund.join(' -- ').trim(),
  };
}

const ausnahmeBegruenden = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Ausnahmen im Code nennen Regel und Grund (#899, #1844)' },
    schema: [],
    messages: {
      regel: 'Ausnahme ohne Regel schaltet alles ab: Bitte die Regel nennen (`// eslint-disable-next-line regel -- Grund`).',
      grund: 'Ausnahme ohne Grund: Bitte nach „--“ begründen (`// eslint-disable-next-line regel -- Grund`).',
    },
  },
  create(context) {
    return {
      Program() {
        for (const k of context.sourceCode.getAllComments()) {
          const a = ausnahmeIn(k.value);
          if (!a || a.art === 'enable') continue;
          if (!a.regeln.length) context.report({ loc: k.loc, messageId: 'regel' });
          else if (!a.grund) context.report({ loc: k.loc, messageId: 'grund' });
        }
      },
    };
  },
};

const ROH = new Set(['button', 'input', 'select', 'textarea']);
/** Klassen, mit denen ein Element wie ein Knopf aussieht (#1269); `ka-mt-knopf` o. Ä. sind eigene Klassen. */
const KNOPF_KLASSEN = new Set(['knopf', 'textknopf']);
const RAHMEN = new Set(['Feld', 'HakenFeld', 'FeldGruppe']);
const UNSICHTBAR = new Set(['hidden', 'file']);

/** Wert eines festen JSX-Attributs (`type="file"`), sonst undefined. */
function attributWert(oeffnend, name) {
  const a = oeffnend.attributes.find((x) => x.type === 'JSXAttribute' && x.name.name === name);
  return a?.value?.type === 'Literal' ? a.value.value : undefined;
}

/** Trägt das Element das Attribut `hidden` (ohne Wert oder als festes `{true}`)? Dann ist es kein Bedienelement. */
function unsichtbar(oeffnend) {
  const a = oeffnend.attributes.find((x) => x.type === 'JSXAttribute' && x.name.name === 'hidden');
  return (
    !!a &&
    (a.value === null ||
      (a.value.type === 'JSXExpressionContainer' && a.value.expression.type === 'Literal' && a.value.expression.value === true))
  );
}

/** Steht das Element (irgendwo) in einem Feldrahmen? Auch über eine Funktion als Kind: {(v) => <input {...v} />}. */
function imRahmen(knoten) {
  for (let p = knoten.parent; p; p = p.parent) {
    if (p.type === 'JSXElement' && p.openingElement.name.type === 'JSXIdentifier' && RAHMEN.has(p.openingElement.name.name)) return true;
  }
  return false;
}

const bausteine = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Bedienelemente nur über die Bausteine (Knopf, Feld, HakenFeld, FeldGruppe), #968' },
    schema: [],
    messages: {
      knopf: '<button> direkt: Bitte den Baustein Knopf nehmen (web/src/bausteine, Entwicklerhandbuch „Gestaltung und Bausteine“).',
      feld: '<{{name}}> ohne Feldrahmen: Bitte in Feld, HakenFeld oder FeldGruppe setzen (Entwicklerhandbuch „Gestaltung und Bausteine“).',
      klasse:
        '<{{name}}> mit Klasse „{{klasse}}“ sieht aus wie ein Knopf: Bitte KnopfLink (Weg: to, Datei oder Adresse außerhalb: href) oder Knopf (Handlung) nehmen (#1269).',
    },
  },
  create(context) {
    return {
      JSXOpeningElement(knoten) {
        const name = knoten.name.type === 'JSXIdentifier' ? knoten.name.name : null;
        const klasse = knoten.attributes.find((x) => x.type === 'JSXAttribute' && x.name.name === 'className');
        const knopfKlasse = klasse?.value && knopfKlasseIn(klasse.value);
        if (name && name !== 'button' && knopfKlasse) {
          context.report({ node: knoten, messageId: 'klasse', data: { name, klasse: knopfKlasse } });
          return;
        }
        if (!name || !ROH.has(name)) return;
        if (name === 'button') {
          context.report({ node: knoten, messageId: 'knopf' });
          return;
        }
        if (name === 'input' && (UNSICHTBAR.has(attributWert(knoten, 'type')) || unsichtbar(knoten))) return;
        if (!imRahmen(knoten.parent)) context.report({ node: knoten, messageId: 'feld', data: { name } });
      },
    };
  },
};

const FARBKLASSEN = new Set(['gefahr', 'gefahr-rand', 'gruen', 'primaer']);
const KNOPF_BAUSTEINE = new Set(['Knopf', 'KnopfLink']);

/** Alle festen Texte in einem Ausdruck (Literale, Teile von Vorlagen-Texten, auch in Bedingungen und Aufrufen). */
function texteIn(knoten, aus = []) {
  if (!knoten || typeof knoten !== 'object') return aus;
  if (knoten.type === 'Literal' && typeof knoten.value === 'string') aus.push(knoten.value);
  else if (knoten.type === 'TemplateElement') aus.push(knoten.value.cooked ?? '');
  for (const [k, v] of Object.entries(knoten)) {
    if (k === 'parent' || k === 'loc' || k === 'range') continue;
    if (Array.isArray(v)) v.forEach((x) => texteIn(x, aus));
    else if (v && typeof v === 'object' && typeof v.type === 'string') texteIn(v, aus);
  }
  return aus;
}

const knopfKlasseIn = (wert) =>
  texteIn(wert)
    .flatMap((x) => x.split(/\s+/))
    .find((k) => KNOPF_KLASSEN.has(k));

const farbklasseIn = (wert) =>
  texteIn(wert)
    .flatMap((x) => x.split(/\s+/))
    .find((k) => FARBKLASSEN.has(k));

const knopfFarben = {
  meta: {
    type: 'problem',
    docs: { description: 'Keine Farbklassen über className am Baustein Knopf – die Farbe kommt aus der Art (#1210)' },
    schema: [],
    messages: {
      farbe:
        'Farbklasse „{{klasse}}“ über className am Knopf: Bitte die Art nehmen – art="haupt" (blau), art="anlegen" (grün, „+ …“), art="gefahr" mit rueckfrage (Entwicklerhandbuch „Gestaltung und Bausteine → Leitsätze“).',
    },
  },
  create(context) {
    const melde = (node, wert) => {
      const klasse = farbklasseIn(wert);
      if (klasse) context.report({ node, messageId: 'farbe', data: { klasse } });
    };
    return {
      JSXOpeningElement(knoten) {
        if (knoten.name.type !== 'JSXIdentifier' || !KNOPF_BAUSTEINE.has(knoten.name.name)) return;
        const a = knoten.attributes.find((x) => x.type === 'JSXAttribute' && x.name.name === 'className');
        if (a?.value) melde(a, a.value);
      },
      CallExpression(knoten) {
        if (knoten.callee.type !== 'Identifier' || knoten.callee.name !== 'knopfAussehen') return;
        const arg = knoten.arguments[0];
        const p =
          arg?.type === 'ObjectExpression'
            ? arg.properties.find((x) => x.type === 'Property' && x.key.type === 'Identifier' && x.key.name === 'className')
            : undefined;
        if (p) melde(p, p.value);
      },
    };
  },
};

const TO_LOCALE = new Set(['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']);
const INTL_FORMATE = new Set(['DateTimeFormat', 'NumberFormat']);
/** Eigenschaftsname eines Zugriffs `a.b` bzw. `a['b']`, sonst null. */
const eigenschaft = (m) =>
  m?.type === 'MemberExpression'
    ? m.computed
      ? m.property.type === 'Literal'
        ? String(m.property.value)
        : null
      : m.property.name
    : null;

const gemerkteFormate = {
  meta: {
    type: 'problem',
    docs: { description: 'Formate für Datum und Zahl gemerkt statt je Aufruf neu (#1335, #970)' },
    schema: [],
    messages: {
      toLocale:
        '{{name}} mit Optionen baut je Aufruf ein neues Format (Speicher außerhalb der Halde, #970). Bitte datumsformat, zahlformat oder zeitText aus shared/src/region.ts nehmen.',
      intl: 'new Intl.{{name}} baut ein neues Format. Bitte datumsformat bzw. zahlformat aus shared/src/region.ts nehmen (gemerkt, #1335).',
    },
  },
  create(context) {
    return {
      CallExpression(knoten) {
        const name = eigenschaft(knoten.callee);
        if (name && TO_LOCALE.has(name) && knoten.arguments.length >= 2)
          context.report({ node: knoten, messageId: 'toLocale', data: { name } });
      },
      NewExpression(knoten) {
        const c = knoten.callee;
        const name = eigenschaft(c);
        if (name && INTL_FORMATE.has(name) && c.object.type === 'Identifier' && c.object.name === 'Intl')
          context.report({ node: knoten, messageId: 'intl', data: { name } });
      },
    };
  },
};

/** Leerer Fehlerbehandler: `() => {}` ohne Kommentar, `() => undefined`, `() => null`, `function () {}`. */
function leererBehandler(f, quelltext) {
  if (f?.type !== 'ArrowFunctionExpression' && f?.type !== 'FunctionExpression') return false;
  const k = f.body;
  if (k.type === 'BlockStatement') return k.body.length === 0 && quelltext.getCommentsInside(k).length === 0;
  return (k.type === 'Identifier' && k.name === 'undefined') || (k.type === 'Literal' && k.value === null);
}

const fehlerNichtVerschlucken = {
  meta: {
    type: 'problem',
    docs: { description: 'Fehler nicht stillschweigend verschlucken (#1782)' },
    schema: [],
    messages: {
      leer: "Leerer Fehlerbehandler verschluckt den Fehler spurlos (#1782). Bitte `.catch(leise('Grund', modul))` aus protokoll/protokoll.ts nehmen – oder den Grund als Kommentar in den Block schreiben.",
    },
  },
  create(context) {
    const quelltext = context.sourceCode;
    return {
      CallExpression(knoten) {
        const name = eigenschaft(knoten.callee);
        const behandler = name === 'catch' ? knoten.arguments[0] : name === 'then' ? knoten.arguments[1] : null;
        if (behandler && leererBehandler(behandler, quelltext)) context.report({ node: behandler, messageId: 'leer' });
      },
    };
  },
};

export default {
  meta: { name: 'ablago' },
  rules: {
    'handler-laenge': handlerLaenge,
    'ausnahme-begruenden': ausnahmeBegruenden,
    bausteine,
    'knopf-farben': knopfFarben,
    'gemerkte-formate': gemerkteFormate,
    'fehler-nicht-verschlucken': fehlerNichtVerschlucken,
  },
};
