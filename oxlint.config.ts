/**
 * OXLint für Server, Oberfläche, gemeinsamen Code und Werkzeuge (#899, seit #1844 statt ESLint). Aufruf: `npm run lint`
 * – das ruft `.github/werkzeuge/lint.mjs`, das OXLint startet und den Bestand abzieht.
 *
 * Bestand: Alles, was beim Einführen schon gegen eine Regel verstieß, steht in `lint-bestand.json` und meldet sich
 * nicht. Neuer Code ist voll streng. Die Zahl der Einträge darf nie steigen – umtragen ja, hinzufügen nein
 * (.github/werkzeuge/ausnahmen-zaehlen.mjs). Einzelne Ausnahmen im Code brauchen eine Begründung
 * (`// eslint-disable-next-line regel -- Grund`; `oxlint-disable…` geht ebenso). Mehr im Entwicklerhandbuch unter
 * „Stil und Abhängigkeiten“.
 *
 * Regelnamen wie in ESLint (`'@typescript-eslint/…'`, `'react-hooks/…'`): OXLint kennt sie, und Bestand, Ausnahmen im
 * Code und ausnahmen-zaehlen.mjs bleiben dieselben. Die Regeln entsprechen `recommended` von ESLint und
 * typescript-eslint, wie sie vorher galten.
 */
import { defineConfig } from 'oxlint';

// Tests (#1282): server/test für den Server, web/test für die Oberfläche, shared/test für Sprachdateien und Gemeinsames.
const TESTS = ['server/test/**/*.ts', 'web/test/**/*.ts', 'shared/test/**/*.ts'];
const WERKZEUGE = [
  '.github/werkzeuge/*.mjs',
  'server/test/*.mjs',
  // Prüfstand Erkennung (#1679): Node-Skripte ohne Typen, auch außerhalb von Ablago lauffähig.
  'server/werkzeuge/**/*.mjs',
  'web/test/*.mjs',
  'web/rauchtest/**/*.mjs',
  '.dependency-cruiser.cjs',
];
// Leerzeilen und Kommentare zählen bei den Längen nicht mit: Erklärungen im Code sollen nichts kosten.
// Längen ×1,75 wegen Formatierer (#1280): gleiche Strenge in formatierten Zeilen (vorher 400 je Datei, 60 je Funktion,
// 150 je Komponente, 60 je Handler; Prettier bricht dichten Code auf rund das 1,8-Fache der Zeilen um).
const ZEILEN = { skipBlankLines: true, skipComments: true };

/** Grundregeln für JavaScript und TypeScript (`recommended` von ESLint, soweit für beide gültig). */
const GRUND = Object.fromEntries(
  [
    'for-direction',
    'no-async-promise-executor',
    'no-case-declarations',
    'no-compare-neg-zero',
    'no-cond-assign',
    'no-constant-binary-expression',
    'no-constant-condition',
    'no-control-regex',
    'no-debugger',
    'no-delete-var',
    'no-dupe-else-if',
    'no-duplicate-case',
    'no-empty',
    'no-empty-character-class',
    'no-empty-pattern',
    'no-empty-static-block',
    'no-ex-assign',
    'no-extra-boolean-cast',
    'no-fallthrough',
    'no-global-assign',
    'no-invalid-regexp',
    'no-irregular-whitespace',
    'no-loss-of-precision',
    'no-misleading-character-class',
    'no-nonoctal-decimal-escape',
    'no-prototype-builtins',
    'no-regex-spaces',
    'no-self-assign',
    'no-shadow-restricted-names',
    'no-sparse-arrays',
    'no-unassigned-vars',
    'no-unsafe-finally',
    'no-unsafe-optional-chaining',
    'no-unused-labels',
    'no-unused-private-class-members',
    'no-useless-assignment',
    'no-useless-backreference',
    'no-useless-catch',
    'no-useless-escape',
    'preserve-caught-error',
    'require-yield',
    'use-isnan',
    'valid-typeof',
  ].map((r) => [r, 'error']),
);

/** Nur für JavaScript: Was in TypeScript der Compiler prüft, prüft hier die Regel. */
const NUR_JS = Object.fromEntries(
  [
    'constructor-super',
    'getter-return',
    'no-class-assign',
    'no-const-assign',
    'no-dupe-class-members',
    'no-dupe-keys',
    'no-func-assign',
    'no-import-assign',
    'no-new-native-nonconstructor',
    'no-obj-calls',
    'no-redeclare',
    'no-setter-return',
    'no-this-before-super',
    'no-undef',
    'no-unreachable',
    'no-unsafe-negation',
    'no-unused-vars',
    'no-with',
  ].map((r) => [r, 'error']),
);

/** Nur für TypeScript (`recommended` von typescript-eslint). */
const NUR_TS = Object.fromEntries(
  [
    '@typescript-eslint/ban-ts-comment',
    '@typescript-eslint/no-array-constructor',
    '@typescript-eslint/no-duplicate-enum-values',
    '@typescript-eslint/no-empty-object-type',
    '@typescript-eslint/no-extra-non-null-assertion',
    '@typescript-eslint/no-misused-new',
    '@typescript-eslint/no-namespace',
    '@typescript-eslint/no-non-null-asserted-optional-chain',
    '@typescript-eslint/no-require-imports',
    '@typescript-eslint/no-this-alias',
    '@typescript-eslint/no-unnecessary-type-constraint',
    '@typescript-eslint/no-unsafe-declaration-merging',
    '@typescript-eslint/no-unsafe-function-type',
    '@typescript-eslint/no-unused-expressions',
    '@typescript-eslint/no-wrapper-object-types',
    '@typescript-eslint/prefer-as-const',
    '@typescript-eslint/prefer-namespace-keyword',
    '@typescript-eslint/triple-slash-reference',
    'no-var',
    'prefer-const',
    'prefer-rest-params',
    'prefer-spread',
  ].map((r) => [r, 'error']),
);

export default defineConfig({
  ignorePatterns: ['**/node_modules/**', '**/dist/**', 'docs/**', 'site/**'],
  plugins: ['eslint', 'typescript', 'react'],
  jsPlugins: ['./.github/werkzeuge/lint-ablago.mjs'],
  categories: { correctness: 'off' },
  options: { typeAware: true, reportUnusedDisableDirectives: 'error' },
  // Ausnahmen im Code nur mit Begründung („-- Grund“) und nur, wo sie auch etwas abschalten (oben).
  rules: { 'ablago/ausnahme-begruenden': 'error' },
  overrides: [
    // Werkzeug-Skripte (.mjs/.js/.cjs): Grundregeln, ohne Typinformation.
    { files: WERKZEUGE, env: { node: true, es2024: true }, rules: { ...GRUND, ...NUR_JS } },
    { files: ['web/rauchtest/**/*.mjs'], env: { browser: true } },
    // Rauchtests (#1234): je Bereich eine Datei unter web/rauchtest/bereiche/ – höchstens 700 Zeilen wie Code.
    { files: ['web/rauchtest/**/*.mjs'], rules: { 'max-lines': ['error', { max: 700, ...ZEILEN }] } },

    // Server, Oberfläche, gemeinsamer Code: mit Typinformation (je Datei das passende tsconfig.json).
    {
      files: ['server/src/**/*.ts', 'web/src/**/*.{ts,tsx}', 'shared/src/**/*.ts', ...TESTS],
      rules: {
        ...GRUND,
        ...NUR_TS,
        // Startwerte (Ziel in Klammern): max-params 5 (4), complexity 20 als Fehler und 15 als Hinweis (10). OXLint
        // meldet ab 15; lint.mjs macht daraus über 20 einen Fehler, sonst einen Hinweis (ablago/komplexitaet-hinweis).
        'max-params': ['error', 5],
        complexity: ['warn', 15],
        'max-lines-per-function': ['error', { max: 105, ...ZEILEN }],
        'max-lines': ['error', { max: 700, ...ZEILEN }],
        'max-depth': ['error', 4],
        '@typescript-eslint/no-floating-promises': 'error',
        '@typescript-eslint/no-misused-promises': 'error',
        '@typescript-eslint/no-explicit-any': 'error',
        // Ungenutztes fällt auf (#1273). Absichtlich ungenutzt beginnt mit „_“: ein Parameter, der zur Signatur gehört,
        // oder ein Feld, das beim Auspacken mit „...rest“ wegfallen soll; „_“ allein für eine Schleife, die nur leert.
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_$', ignoreRestSiblings: true }],
      },
    },
    { files: ['server/src/**/*.ts', 'shared/src/**/*.ts', ...TESTS], env: { node: true } },
    {
      files: ['web/src/**/*.{ts,tsx}'],
      env: { browser: true },
      rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
    },
    // Erzeugte Daten (#1519): die Formen der 259 Ansichtssymbole aus lucide-static (.github/werkzeuge/ansichtsymbole-formen.mjs)
    // – eine Tabelle ohne Logik, die nie von Hand geändert wird; aufgeteilt wäre sie nur schwerer neu zu erzeugen.
    { files: ['web/src/ansichtsymbol-formen.ts'], rules: { 'max-lines': 'off' } },
    // Erzeugte Daten (#2164): die Public Suffix List (.github/werkzeuge/public-suffix-holen.mjs) – Regeln ohne Logik.
    { files: ['server/src/grundlagen/public-suffix-liste.ts'], rules: { 'max-lines': 'off' } },
    // Bausteinregeln (#968, „Neues streng“): rohe Knöpfe und Eingaben nur in den Bausteinen selbst. Der Bestand beim
    // Einführen steht in lint-bestand.json (Regel ablago/bausteine).
    { files: ['web/src/**/*.tsx'], excludeFiles: ['web/src/bausteine/**'], rules: { 'ablago/bausteine': 'error' } },
    // Keine Farbklassen über className am Knopf (#1210): Die Farbe kommt aus der Art. Bestand beim Einführen in
    // lint-bestand.json (Regel ablago/knopf-farben), abgebaut in #1211–#1215.
    { files: ['web/src/**/*.tsx'], rules: { 'ablago/knopf-farben': 'error' } },
    // Gemerkte Formate (#1335): auf dem Server und im gemeinsamen Code kein toLocaleString(…, {…}) und kein
    // new Intl.DateTimeFormat/NumberFormat – dafür datumsformat, zahlformat, zeitText aus shared/src/region.ts (die
    // Datei selbst baut sie). Bestand beim Einführen in lint-bestand.json (Regel ablago/gemerkte-formate).
    {
      files: ['server/src/**/*.ts', 'shared/src/**/*.ts'],
      excludeFiles: ['shared/src/region.ts'],
      rules: { 'ablago/gemerkte-formate': 'error' },
    },
    // Fehler nicht verschlucken (#1782): kein `.catch(() => {})` ohne Grund im Server – `leise(grund, modul)` aus
    // protokoll/protokoll.ts schreibt den Fehler auf Stufe debug ins Protokoll. Bestand beim Einführen in
    // lint-bestand.json (Regel ablago/fehler-nicht-verschlucken).
    { files: ['server/src/**/*.ts'], rules: { 'ablago/fehler-nicht-verschlucken': 'error' } },
    // Komponenten sind länger als Funktionen im Server: 260 Zeilen je Funktion.
    { files: ['web/src/**/*.tsx'], rules: { 'max-lines-per-function': ['error', { max: 260, ...ZEILEN }] } },
    // Routendateien (#960): 105 Zeilen je Handler, die äußere Registrierfunktion ist ausgenommen.
    {
      files: ['server/src/**/*.routen.ts'],
      rules: { 'max-lines-per-function': 'off', 'ablago/handler-laenge': ['error', { max: 105, ...ZEILEN }] },
    },
    // Tests: keine Größenregeln (lange Testdateien und Fälle sind gewollt), sonst dieselben Regeln. test(), describe()
    // und it() aus node:test geben ein Promise zurück, auf das der Testläufer selbst wartet – kein Fehler.
    {
      files: TESTS,
      rules: {
        'max-lines': 'off',
        'max-lines-per-function': 'off',
        '@typescript-eslint/no-floating-promises': [
          'error',
          {
            allowForKnownSafeCalls: [
              {
                from: 'package',
                package: 'node:test',
                name: ['test', 'it', 'describe', 'suite', 'before', 'after', 'beforeEach', 'afterEach'],
              },
            ],
          },
        ],
      },
    },
  ],
});
