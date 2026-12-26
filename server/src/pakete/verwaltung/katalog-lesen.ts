/**
 * Paketkatalog lesen (#2514): `readCatalogue` aus `@basis-app/packages` prüft und vereinheitlicht ihn; hier bekommen die
 * Angaben die Namen, mit denen Ablago sie überall sonst führt (`shared/src/pakete/katalog.ts`). Ungültige Einträge fehlen.
 */
import {
  AGREEMENT_NOT_NEEDED,
  CatalogueFormatError,
  readCatalogue,
  SERVERS_NOT_NAMED,
  type Catalogue,
  type CatalogueAccess,
  type CatalogueBadges,
  type CatalogueHelp,
  type CataloguePackage,
  type CatalogueService,
  type CatalogueVersion,
  type Named,
} from '@basis-app/packages';
import {
  STANDORT_NICHT_GENANNT,
  VERTRAG_NICHT_NOETIG,
  type Benannt,
  type Katalog,
  type KatalogBedarf,
  type KatalogDarf,
  type KatalogPaket,
  type KatalogPlaketten,
  type KatalogVersion,
  type Kostenart,
  type PaketDienst,
} from '../../../../shared/src/pakete';

/** Ohne die Felder, die fehlen: So steht nirgends ein leerer Eintrag, auch nicht im gespeicherten Katalog. */
type Mit<T> = { [K in keyof T]: Exclude<T[K], undefined> };
const nurDa = <T extends object>(o: { [K in keyof T]: T[K] | undefined }): Mit<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Mit<T>;

const benannt = (l: readonly Named[] = []): Benannt[] =>
  l.map((x) => nurDa<Benannt>({ schluessel: x.key, name: x.name, erkennbarAn: x.recognizedBy }));

const PFLEGE = { project: 'offiziell', community: 'community', orphaned: 'verwaist' } as const;
const TESTS = { passed: 'gruen', failed: 'rot' } as const;
const KOSTEN: Record<CatalogueService['costs'][number], Kostenart> = {
  free: 'kostenlos',
  allowance: 'freikontingent',
  once: 'einmalig',
  subscription: 'abo',
  usage: 'nutzung',
};

const plaketten = (b: CatalogueBadges): KatalogPlaketten =>
  nurDa<KatalogPlaketten>({
    pflege: b.care && PFLEGE[b.care],
    verwaistSeit: b.orphanedSince,
    ablago: b.app,
    passt: b.fits,
    tests: b.tests && TESTS[b.tests],
    geprueft: b.checked,
  });

const darf = (a: CatalogueAccess): KatalogDarf =>
  nurDa<KatalogDarf>({
    netz: a.network,
    adressen: benannt(a.addresses),
    adressenJeBenutzer: a.userAddresses && benannt(a.userAddresses),
    schnittstellen: a.interfaces,
    herausgeber: a.publisher,
  });

const bedarf = (h: CatalogueHelp): KatalogBedarf =>
  nurDa<KatalogBedarf>({
    mappentypen: h.types?.map((x) => ({ typ: x.type, name: x.name, felder: x.fields })),
    volltext: h.fullText,
    umwandeln: h.convert,
  });

const dienst = (s: CatalogueService): PaketDienst =>
  nurDa<PaketDienst>({
    anbieter: s.provider,
    ort: s.seat,
    kosten: s.costs.map((k) => KOSTEN[k]),
    kostenText: s.costsText,
    preise: s.prices,
    datenschutz: s.privacy,
    impressum: s.imprint,
    serverstandort: s.servers === SERVERS_NOT_NAMED ? STANDORT_NICHT_GENANNT : s.servers,
    daten: s.data,
    auftragsverarbeitung: s.agreement === AGREEMENT_NOT_NEEDED ? VERTRAG_NICHT_NOETIG : s.agreement,
  });

const version = (v: CatalogueVersion): KatalogVersion =>
  nurDa<KatalogVersion>({
    version: v.version,
    dms: v.app,
    abhaengigkeiten: v.dependencies,
    inhalt: { mappentypen: benannt(v.contents.folderTypes), sichten: benannt(v.contents.views), beispiele: v.samples },
    code: v.code,
    archiv: v.archive,
    sha256: v.sha256,
    groesse: v.size,
    veroeffentlicht: v.published,
    quelle: v.source,
    readme: v.readme,
    changelog: v.changelog,
    ergaenzt: v.extends && { paket: v.extends.package, ...(v.extends.group ? { gruppe: v.extends.group } : {}) },
    sprache:
      v.language &&
      nurDa<NonNullable<KatalogVersion['sprache']>>({
        kennung: v.language.code,
        maschinell: v.language.machine,
        geprueftVon: v.language.reviewedBy,
        ablago: v.language.app,
      }),
    darf: v.access && darf(v.access),
    bedarf: v.help && bedarf(v.help),
    dienst: v.service && dienst(v.service),
  });

const paket = (p: CataloguePackage): KatalogPaket =>
  nurDa<KatalogPaket>({
    herausgeber: p.publisher,
    ersetzt: p.replaces,
    id: p.id,
    name: p.name,
    beschreibung: p.description,
    autor: p.author,
    lizenz: p.licence,
    aktuell: p.current,
    versionen: p.versions.map(version),
    symbol: p.icon,
    kuerzel: p.abbreviation,
    kategorien: p.categories,
    plaketten: p.badges && plaketten(p.badges),
    laender: p.countries,
  });

function gelesen(j: unknown): Catalogue {
  try {
    return readCatalogue(j);
  } catch (e) {
    if (!(e instanceof CatalogueFormatError)) throw e;
    throw new Error(
      e.key === 'catalogue.unknownFormat'
        ? `Katalogformat ${e.values.format} kennt diese Ablago-Version nicht – bitte Ablago aktualisieren.`
        : 'Das ist kein Paketkatalog (katalog.json).',
      { cause: e },
    );
  }
}

/** Prüft und vereinheitlicht einen geladenen Katalog; wirft mit verständlicher Meldung. */
export function liesKatalog(j: unknown): Katalog {
  const k = gelesen(j);
  return nurDa<Katalog>({
    format: k.format,
    erstellt: k.created,
    quelle: k.source,
    pakete: k.packages.map(paket),
    empfohlen: k.recommended,
  });
}
