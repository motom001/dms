/**
 * Treffer der ausführlichen Suche (#2409), fertig zum Zeichnen: Einstellungen, Einträge und Handbuch in einer Form.
 * Mit `bereich` nur, was dort steht, dazu die Zahl der Treffer in der übrigen Werkbank.
 */
import { sucheImHandbuch, ersteWorte, type HandbuchAbschnitt } from '../../../../shared/src/handbuchsuche';
import { HILFE, type Handbuch, type Hilfeort } from '../../../../shared/src/hilfe';
import { markiere, type Textteil } from '../../../../shared/src/listensuche';
import { BEREICHE, bereichHilfe, type Bereichskennung } from '../../../../shared/src/werkbankansicht';
import { bereichVon, grundform, imBereich, werkbankDetailsuche, type Suchabsicht } from '../../../../shared/src/werkbank-detailsuche';
import { falte } from '../../../../shared/src/suche';
import type { SuchEintrag } from '../../../../shared/src/werkbank-suche';
import { t } from '../../sprache';

export const GRUPPEN = ['einstellungen', 'eintraege', 'handbuch'] as const;
type Gruppe = (typeof GRUPPEN)[number];

export interface Treffer {
  schluessel: string;
  gruppe: Gruppe;
  /** Der Weg dorthin ohne den Namen selbst. */
  weg: string[];
  name: string;
  /** Art in Worten: „Schalter“, „Paket“, „Administratorhandbuch“. */
  art: string;
  /** Erklärung, ganz; in der Liste steht davon ein Ausschnitt. */
  text: string;
  ausschnitt?: Textteil[];
  wert?: string;
  /** Der Wert ist ein ausgeschalteter Schalter. */
  aus: boolean;
  /** Nachbarfelder (Einstellung) oder Inhalt (Eintrag). */
  felder: readonly string[];
  /** Hat ein Feld gar keinen Wert, sagt das die Vorschau. */
  istFeld: boolean;
  geheim: boolean;
  /** Adresse in der Werkbank. */
  ziel?: string;
  /** Was nach dem Hinspringen hervorgehoben wird. */
  hervorheben: string | null;
  /** Zugehörige Handbuchstelle. */
  hilfe?: Hilfeort;
  /** Nur bei Treffern im Handbuch: Handbuch und Adresse darin. */
  handbuch?: { welches: Handbuch; adresse: string };
}

export interface Detailtreffer {
  gruppen: Record<Gruppe, Treffer[]>;
  anzahl: number;
  /** Mit Bereich: so viele Treffer gibt es in der übrigen Werkbank. */
  ausserhalb: number;
  meintest: string | null;
}

export interface Verzeichnis {
  welches: Handbuch;
  abschnitte: readonly HandbuchAbschnitt[];
}

/** So viele Treffer im Handbuch zählen; dahinter wird es beliebig. */
const HANDBUCH_MAX = 30;

const hilfeVon = (e: SuchEintrag): Hilfeort | undefined => {
  if (e.handbuch) return e.handbuch;
  const b = bereichVon(e.ziel);
  return BEREICHE.some((x) => x.pfad === b) ? bereichHilfe(b as Bereichskennung) : undefined;
};

function ausEintrag(e: SuchEintrag, absicht: Suchabsicht): Treffer {
  const text = e.hilfe ?? '';
  const art = e.eintrag ?? (e.art === 'bereich' ? t('werkbank.suche.art.bereich') : (e.artText ?? ''));
  return {
    schluessel: `${e.ziel}|${e.pfad.join('|')}`,
    gruppe: e.eintrag ? 'eintraege' : 'einstellungen',
    weg: e.pfad.slice(0, -1),
    name: e.pfad.at(-1) ?? '',
    art,
    text,
    ausschnitt: text ? markiere(text, absicht.marken, true) : undefined,
    wert: e.wert,
    aus: e.art === 'feld' && e.wert === t('werkbank.suche.wert.aus'),
    felder: e.felder ?? [],
    istFeld: e.art === 'feld',
    geheim: !!e.geheim,
    ziel: e.ziel,
    hervorheben: e.art === 'feld' ? (e.pfad.at(-1) ?? null) : null,
    hilfe: hilfeVon(e),
  };
}

/** Ausschnitt um das Suchwort; steht es nur in der Überschrift, die ersten Worte. */
function handbuchtext(text: string, marken: readonly string[]): Textteil[] {
  const teile = markiere(text, marken, true);
  return teile.some((x) => x.treffer) ? teile : [{ text: ersteWorte(text), treffer: false }];
}

/**
 * Zuerst Überschriften, in denen der ganze Satz steht („E-Mails kommen nicht an“). Dann die Wörter, auf die es ankommt,
 * auch in ihrer Grundform („mails“ → „mail“): Füllwörter zählen allein nicht, sonst passte „an“ auf jede Seite.
 */
function imHandbuch({ welches, abschnitte }: Verzeichnis, suche: string, absicht: Suchabsicht): Treffer[] {
  const satz = falte(suche.trim());
  const woertlich = abschnitte.filter((a) => falte(a.titel).includes(satz));
  const formen = new Set([absicht.woerter.join(' '), absicht.woerter.map(grundform).join(' ')]);
  const funde = [...formen].flatMap((s) => sucheImHandbuch(abschnitte, s, HANDBUCH_MAX));
  // Eine ganze Seite zum Thema vor einzelnen Abschnitten, Überschriften vor Text.
  const rang = (x: (typeof funde)[number]) => (x.titel ? (x.abschnitt.istSeite ? 0 : 1) : 2);
  const geordnet = [...woertlich, ...funde.sort((a, b) => rang(a) - rang(b)).map((x) => x.abschnitt)];
  const einmal = [...new Map(geordnet.map((a) => [a.adresse, a])).values()].slice(0, HANDBUCH_MAX);
  return einmal.map((a) => ({
    schluessel: `${welches}|${a.adresse}`,
    gruppe: 'handbuch',
    weg: a.istSeite || !a.seite ? [] : [a.seite],
    name: a.titel,
    art: welches === 'entwickler' ? t('werkbank.detailsuche.entwicklerhandbuch') : t('oberflaeche.begleiter.handbuch.admin'),
    text: ersteWorte(a.text, 420),
    ausschnitt: handbuchtext(a.text, absicht.marken),
    aus: false,
    felder: [],
    istFeld: false,
    geheim: false,
    hervorheben: null,
    handbuch: { welches, adresse: a.adresse },
  }));
}

/** Seiten des Handbuchs, die zu einem Bereich gehören: seine Hilfeseite und die seiner Einträge. */
function seitenZu(bereich: string, eintraege: readonly SuchEintrag[]): Set<string> {
  const orte = [hilfeVon({ pfad: [], art: 'bereich', ziel: `/werkbank/${bereich}` }), ...eintraege.map((e) => e.handbuch)];
  return new Set(orte.flatMap((o) => (o ? [HILFE[o].seite] : [])));
}

export function detailtreffer(
  eintraege: readonly SuchEintrag[],
  verzeichnisse: readonly Verzeichnis[],
  suche: string,
  absicht: Suchabsicht,
  bereich: string | null,
): Detailtreffer {
  const buch = verzeichnisse.flatMap((v) => imHandbuch(v, suche, absicht));
  const ganz = werkbankDetailsuche(eintraege, absicht);
  const alle = ganz.einstellungen.length + ganz.eintraege.length + buch.length;
  const zeichne = (r: Pick<typeof ganz, 'einstellungen' | 'eintraege'>, handbuch: Treffer[], meintest: string | null): Detailtreffer => {
    const gruppen = {
      einstellungen: r.einstellungen.map((e) => ausEintrag(e, absicht)),
      eintraege: r.eintraege.map((e) => ausEintrag(e, absicht)),
      handbuch,
    };
    const anzahl = GRUPPEN.reduce((n, g) => n + gruppen[g].length, 0);
    return { gruppen, anzahl, ausserhalb: alle - anzahl, meintest: anzahl ? null : meintest };
  };
  if (!bereich) return zeichne(ganz, buch, ganz.meintest);
  const hier = imBereich(eintraege, bereich);
  const seiten = seitenZu(bereich, hier);
  const nur = werkbankDetailsuche(hier, absicht);
  const passend = buch.filter((x) => x.handbuch?.welches === 'admin' && seiten.has(x.handbuch.adresse.split('#')[0]));
  return zeichne(nur, passend, nur.meintest);
}

/** Unter „Alles“ zeigt jede Gruppe zuerst so viele Treffer. */
const JE_GRUPPE = 5;
/** Mehr Zeilen zeichnet eine Gruppe nie: Bei Tausenden Treffern hilft nur genauer suchen. */
export const ZEILEN_MAX = 100;

export type Filter = 'alles' | Gruppe;

/** Eine Zeile der Liste: ein Treffer oder „Alle 12 zeigen“ am Ende einer Gruppe. */
export type Zeile = { art: 'treffer'; treffer: Treffer } | { art: 'mehr'; gruppe: Gruppe; anzahl: number };

export interface Gruppenliste {
  gruppe: Gruppe;
  anzahl: number;
  zeilen: Zeile[];
}

/** Treffer je Gruppe, wie sie die Liste zeigt: unter „Alles“ wenige je Gruppe, mit Filter die ganze Gruppe. */
export function gruppenlisten(r: Detailtreffer, filter: Filter): Gruppenliste[] {
  return GRUPPEN.filter((g) => (filter === 'alles' || filter === g) && r.gruppen[g].length).map((gruppe) => {
    const alle = r.gruppen[gruppe];
    // Einen einzelnen Rest gleich zeigen statt „Alle 6 zeigen“.
    const kurz = filter === 'alles' && alle.length > JE_GRUPPE + 1;
    const zeilen = alle.slice(0, kurz ? JE_GRUPPE : ZEILEN_MAX).map((treffer): Zeile => ({ art: 'treffer', treffer }));
    return { gruppe, anzahl: alle.length, zeilen: kurz ? [...zeilen, { art: 'mehr', gruppe, anzahl: alle.length }] : zeilen };
  });
}
