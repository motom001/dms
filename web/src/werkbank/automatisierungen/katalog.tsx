import type { WennKarte, Kontextdaten } from '../../../../shared/src/automatisierung';
import { EREIGNISKATALOG } from '../../../../shared/src/ereignisse';
import type { Mappentyp } from '../../../../shared/src/model';
import { Kartenkatalog, type AuswahlEintrag, type AuswahlGruppe } from '../../bausteine';
import { t } from '../../sprache';
import { Symbol, type SymbolName } from '../../Symbol';
import { grundArt, passt, vorratMit, vorratName, type VorratKarte } from './hilfen';
import { BENACHRICHTIGUNG } from './neu';

/** Katalog hinter „Karte hinzufügen“ (#2310): nur Karten, die zum Auslöser passen, gruppiert, mit einer Zeile Hilfe. */

export type KatalogBereich = 'wenn' | 'und' | 'dann' | 'sonst';

/** Wenn-Karte eines Pakets (#1318): `paket:<Paket>:<Karte>`. */
const paketWennKarten = (k: Kontextdaten) =>
  (k.pakete ?? [])
    .filter((p) => p.wennKarten?.length)
    .map((p) => ({ titel: t('automatisierung.ui.wenn.paket-gruppe', { paket: p.name }), p }));

const DANN_GRUPPE: Record<string, string> = {
  zusammenfassung: 'meldung',
  favoriten: 'meldung',
  anmeldeschutz: 'meldung',
  email: 'aussen',
  url: 'aussen',
  paket: 'paket',
  sicherung: 'ablauf',
  stopp: 'ablauf',
};
const WENN_GRUPPE: Record<string, string> = { datum: 'zeit', zeitplan: 'zeit', aufruf: 'extern' };
const REIHE = [
  'zeit',
  'mappe',
  'person',
  'benutzer',
  'verarbeitung',
  'betrieb',
  'extern',
  'ablage',
  'aussen',
  'meldung',
  'paket',
  'ablauf',
];
const VORSCHLAEGE: Record<KatalogBereich, string[]> = {
  wenn: ['mappe.angelegt', 'mappe.geaendert', 'datum', 'zeitplan'],
  und: [],
  dann: ['aufgabe', BENACHRICHTIGUNG, 'feld', 'email'],
  sonst: ['aufgabe', BENACHRICHTIGUNG, 'feld', 'email'],
};

const SYMBOLE: Record<string, SymbolName> = {
  datum: 'kalender',
  zeitplan: 'stoppuhr',
  aufruf: 'extern',
  mappe: 'dokument',
  person: 'aufgabe',
  benutzer: 'info',
  verarbeitung: 'dokument',
  betrieb: 'warnung',
  bedingung: 'suche',
  ansicht: 'auge',
  favorit: 'stern',
  merkmal: 'haus',
  gruppe: 'bezug',
  aufgabe: 'aufgabe',
  benachrichtigung: 'info',
  feld: 'notiz',
  feld_verknuepft: 'link',
  auskunft: 'auskunft',
  zusammenfassung: 'email',
  favoriten: 'stern',
  anmeldeschutz: 'schloss',
  email: 'email',
  url: 'extern',
  paket: 'paket',
  sicherung: 'herunterladen',
  stopp: 'verboten',
};
/** Symbol einer Karte, im Katalog und im Ablauf gleich. */
export function kartenSymbol(art: string) {
  const grund = grundArt(art);
  const gruppe = Object.hasOwn(EREIGNISKATALOG, grund) ? EREIGNISKATALOG[grund as keyof typeof EREIGNISKATALOG].gruppe : grund;
  return <Symbol name={SYMBOLE[gruppe] ?? 'paket'} />;
}

function gruppeVon(v: VorratKarte): string {
  if (v.bereich === 'und') return '';
  if (v.bereich === 'dann') return DANN_GRUPPE[grundArt(v.art)] ?? 'ablage';
  return WENN_GRUPPE[v.art] ?? EREIGNISKATALOG[v.art as keyof typeof EREIGNISKATALOG].gruppe;
}

/** Hilfezeile: bei Karten, deren Name allein nicht reicht. */
function hilfe(v: VorratKarte): string | undefined {
  if (v.name || (v.bereich === 'wenn' && !Object.hasOwn(WENN_GRUPPE, v.art))) return undefined;
  return t.frei(`automatisierung.katalog.hilfe.${v.bereich}.${v.art.replace(/_/g, '-')}`);
}

const eintrag = (v: VorratKarte): AuswahlEintrag => ({ id: v.art, label: vorratName(v), hint: hilfe(v), icon: kartenSymbol(v.art) });

/** Im Vorrat steht „Aufgabe / Benachrichtigung“ einmal; im Katalog sind es zwei Einträge. */
const getrennt = (v: VorratKarte): VorratKarte[] =>
  v.bereich === 'dann' && v.art === 'aufgabe' ? [v, { bereich: 'dann', art: BENACHRICHTIGUNG }] : [v];

export function Kartenwahl({
  bereich,
  inGruppe,
  typ,
  k,
  wenn,
  waehle,
  schliessen,
}: {
  bereich: KatalogBereich;
  /** In eine Gruppe: Gruppen lassen sich nicht schachteln. */
  inGruppe?: boolean;
  typ: Mappentyp | null;
  k: Kontextdaten;
  wenn: WennKarte;
  waehle: (art: string) => void;
  schliessen: () => void;
}) {
  const vorrat = bereich === 'sonst' ? 'dann' : bereich;
  const karten = vorratMit(k)
    .filter((v) => v.bereich === vorrat && (vorrat === 'wenn' || passt(v, typ, k, wenn)) && !(inGruppe && v.art === 'gruppe'))
    .flatMap(getrennt);
  const gruppen: AuswahlGruppe[] = [...REIHE, ''].flatMap((g) => {
    const items = karten.filter((v) => gruppeVon(v) === g).map(eintrag);
    return items.length ? [{ ...(g ? { title: t.frei(`automatisierung.katalog.gruppe.${g}`) } : {}), items }] : [];
  });
  if (bereich === 'wenn')
    gruppen.push(
      ...paketWennKarten(k).map(({ titel, p }) => ({
        title: titel,
        items: (p.wennKarten ?? []).map((c) => ({ id: `paket:${p.id}:${c.schluessel}`, label: c.name, icon: kartenSymbol('paket') })),
      })),
    );
  return (
    <Kartenkatalog
      titel={t.frei(`automatisierung.katalog.${bereich}.titel`)}
      einleitung={t.frei(`automatisierung.katalog.${bereich}.text`)}
      suchen={t('automatisierung.katalog.suchen')}
      gruppen={gruppen}
      vorschlaege={VORSCHLAEGE[bereich].flatMap((art) => karten.filter((v) => v.art === art).map(eintrag))}
      waehle={(x) => waehle(x.id)}
      schliessen={schliessen}
    />
  );
}
