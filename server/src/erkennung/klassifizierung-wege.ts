/**
 * Weitere Wege für „Wohin gehört das?“ (#939): Absender (#1680), „Woran man ihn erkennt“ (#1673), die Namen eines Typs
 * mit Mehrzahl und gleichbedeutenden Wörtern (#1673) und Einträge von Auswahllisten (#1689). Nur Kennungen und Zahlen verlassen diese Teile – keine Inhalte.
 */
import {
  AUSWAHL_EINTRAEGE_MAX,
  findeWort,
  istAuswahlliste,
  istBriefabsenderTyp,
  typAusText,
  woerterVon,
  briefartVon,
  gemerkterAbsender,
} from '../../../shared/src/erkennung';
import {
  absenderSicherheit,
  AUSWAHL_KURZ_MAX,
  AUSWAHL_SICHERHEIT,
  dokumentarten,
  erkennbarImText,
  erkennbarSicherheit,
  kurzText,
  textTyp,
  type Klassbeleg,
  type NenntSich,
} from '../../../shared/src/klassifizierung';
import { zieleVon, type MappenBezug, type Mappentyp } from '../../../shared/src/model';
import type { Zugriff } from '../kern';
import type { Repo } from '../repo';
import type { ErkennungDienst } from './erkennung-basis';

/** Gewicht der Kern-Erkennung (Name des Typs als Überschrift). */
export const KERN_SICHERHEIT = 0.6;
/**
 * Gewicht des schwachen Funds (#1794): Kein Typ steht als Überschrift, der Name steht aber als Teil eines Worts am
 * Zeilenanfang („Geburtsurkunde“) oder in einer kurzen Zeile. Das Gegenanzeichen „Überschrift fehlt“ bleibt.
 */
export const KERN_SCHWACH = 0.4;
/** So viele frühere Post eines Absenders zählen höchstens (wie bei den Zielvorschlägen). */
const FRUEHERE_POST_MAX = 50;

type Beleg = Klassbeleg & { typId: string };

/** Mehrfachverweis als Liste. */
const alsListe = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);

/**
 * Wohin die frühere Post eines Absenders ging, je Post die Zielmappen (#2013): aus dem Gedächtnis der Zuordnungen – das
 * bleibt, wenn die Post beim Übernehmen aufgelöst wird – und aus dem Feld „Bezug“ der Post, die es noch gibt (älter als
 * das Gedächtnis oder von Hand verknüpft). Dazu die Art des Briefs. Höchstens `max` Post, neueste zuerst; `ohne` zählt nicht.
 */
export async function fruehereZiele(
  repo: Pick<Repo, 'absenderZiele' | 'erkennungenMitAbsender' | 'erkennungLies' | 'holeMappen'>,
  absender: string,
  max: number,
  ohne: readonly string[] = [],
): Promise<Array<{ ziele: string[]; briefart: string | null }>> {
  const [gemerkt, posten] = await Promise.all([repo.absenderZiele(absender, max), repo.erkennungenMitAbsender(absender, max)]);
  const je = new Map<string, { ziele: Set<string>; briefart: string | null }>();
  for (const g of gemerkt) je.set(g.post, { ziele: new Set(g.ziele), briefart: g.briefart ?? null });
  const mitBezug = (await repo.holeMappen(posten)).filter((p) => alsListe(p.werte.bezug).length);
  const arten = await Promise.all(mitBezug.map(async (p) => briefartVon((await repo.erkennungLies(p.id))?.ergebnis)));
  for (const [i, p] of mitBezug.entries()) {
    const da = je.get(p.id);
    je.set(p.id, { ziele: new Set([...(da?.ziele ?? []), ...alsListe(p.werte.bezug)]), briefart: da?.briefart ?? arten[i] });
  }
  return [...je]
    .filter(([post, x]) => !ohne.includes(post) && x.ziele.size)
    .slice(0, max)
    .map(([, x]) => ({ ziele: [...x.ziele], briefart: x.briefart }));
}

/**
 * Namen eines Typs für die Überschrift (#1673): Name, Mehrzahl, Beschriftungen in anderen Sprachen und gleichbedeutende
 * Wörter dazu („Police“ zu „Vertrag“, aus der Werkbank). Als eigene Einträge für `typAusText`.
 */
export function namenVon(zt: Mappentyp, gruppen: readonly string[][]): Array<Pick<Mappentyp, 'id' | 'name'>> {
  const eigene = [zt.name, zt.mehrzahl ?? '', ...Object.values(zt.beschriftungen ?? {}).flatMap((b) => [b?.name ?? '', b?.mehrzahl ?? ''])]
    .map((x) => x.trim())
    .filter(Boolean);
  const klein = new Set(eigene.map((x) => x.toLocaleLowerCase('de-DE')));
  const dazu = gruppen.filter((g) => g.some((w) => klein.has(w.trim().toLocaleLowerCase('de-DE')))).flat();
  return [...new Set([...eigene, ...dazu.map((x) => x.trim())])].map((name) => ({ id: zt.id, name }));
}

/**
 * Dokumentarten als Überschrift (#2012): Steht eine der Arten vom Anfang von „Woran man ihn erkennt“ als Überschrift im
 * Dokument (nicht als Feldname wie „Vertragsnummer:“), zählt sie für den Kern wie der Name des Typs – „Lohnsteuer-
 * bescheinigung“ spricht für den Steuernachweis, nicht für die Bescheinigung. Eine Art, die Name eines anderen Kandidaten
 * ist („Zulassungsbescheinigung“ beim Fahrzeug), gehört diesem. Strenger als beim Namen: auch oben im Brief nie als
 * Fortsetzung eines Satzes („… den Kaufbeleg und die⏎Wartungsnachweise.“). Je Typ die Arten, die so im Dokument stehen.
 */
export function artenAlsNamen(
  text: string,
  ziele: readonly Mappentyp[],
): Map<string, Array<Pick<Mappentyp, 'id' | 'name'> & { dokumentart: true }>> {
  const fremd = new Map<string, string>();
  for (const zt of ziele)
    for (const n of [
      zt.name,
      zt.mehrzahl ?? '',
      ...Object.values(zt.beschriftungen ?? {}).flatMap((b) => [b?.name ?? '', b?.mehrzahl ?? '']),
    ])
      if (n.trim()) fremd.set(n.trim().toLocaleLowerCase('de-DE'), zt.id);
  const erg = new Map<string, Array<Pick<Mappentyp, 'id' | 'name'> & { dokumentart: true }>>();
  for (const zt of ziele) {
    const arten = [zt.erkennbarAn, ...Object.values(zt.beschriftungen ?? {}).map((b) => b?.erkennbarAn)].flatMap(dokumentarten);
    const da = [...new Set(arten)].filter((art) => {
      const anderer = fremd.get(art.toLocaleLowerCase('de-DE'));
      if (anderer && anderer !== zt.id) return false;
      const f = typAusText(text, [{ id: zt.id, name: art, dokumentart: true }], { streng: true });
      return !!f && !/^[ \t]*:/u.test(f.fundstelle.slice(f.wort.length));
    });
    if (da.length)
      erg.set(
        zt.id,
        da.map((name) => ({ id: zt.id, name, dokumentart: true as const })),
      );
  }
  return erg;
}

/**
 * Nennt sich das Dokument selbst so (#1793)? Die Dokumentart steht genau so (ohne Endung, nicht als Teil eines Worts)
 * als Überschrift wie bei `typAusText` und ist kein Feldname („Kontaktdaten:“). Je Text und Art nur einmal gerechnet.
 */
export function nenntSichPruefer(text: string): NenntSich {
  const schon = new Map<string, boolean>();
  return (art) => {
    let ja = schon.get(art);
    if (ja === undefined) {
      const f = typAusText(text, [{ id: art, name: art }]);
      ja = !!f && f.wort.toLocaleLowerCase('de-DE') === art && !/^[ \t]*:/u.test(f.fundstelle.slice(f.wort.length));
      schon.set(art, ja);
    }
    return ja;
  };
}

/**
 * Beleg „Woran man ihn erkennt“ je Kandidat (#1673): viele seiner Angaben im Dokument oder eine der Dokumentarten vom
 * Anfang (#1793) – auch ohne abgelegte Mappen.
 */
export function perErkennbar(text: string, ziele: Mappentyp[], nenntSich: NenntSich = nenntSichPruefer(text)): Beleg[] {
  const erg: Beleg[] = [];
  for (const zt of ziele) {
    if (!zt.erkennbarAn?.trim()) continue;
    const { gefunden, von, dokumentart } = erkennbarImText(zt.erkennbarAn, text, nenntSich);
    const s = erkennbarSicherheit(gefunden, von, dokumentart);
    if (s > 0) erg.push({ typId: zt.id, weg: 'erkennbar', sicherheit: s, gefunden, von });
  }
  return erg;
}

/**
 * Absender als Beleg (#1680): Ist der Absender einer Post erkannt, zählt Ablago, in welchen Mappentypen seine frühere Post
 * liegt – nur Mappen, die die Person lesen darf, nur Kandidaten. Spricht der Text für einen Typ, zählen nur Briefe
 * derselben Art (#2013): Ob die Bank einen Kontoauszug oder einen Vertrag schickt, sagt nicht, wie viele Kontoauszüge
 * schon da sind. Der Absender selbst geht als Bezug mit, wenn die Person ihn lesen darf.
 */
export async function perAbsender(
  d: Pick<ErkennungDienst, 'rechtepruefung'>,
  repo: Repo,
  posten: readonly string[],
  ziele: Mappentyp[],
  /** `ohne` – Selbsttest (#1675): Diese Mappe zählt nicht als frühere Post des Absenders. */
  { z, ohne }: { z?: Zugriff; ohne?: string } = {},
): Promise<{ belege: Beleg[]; bezuege: Record<string, MappenBezug> }> {
  const leer = { belege: [], bezuege: {} };
  let absender: string | null = null;
  let art: string | null = null;
  for (const id of posten) {
    const e = (await repo.erkennungLies(id))?.ergebnis;
    absender = gemerkterAbsender(e);
    art = briefartVon(e);
    if (absender) break;
  }
  if (!absender) return leer;
  const kandidaten = new Map(ziele.filter((x) => !istBriefabsenderTyp(x)).map((x) => [x.id, x] as const));
  const frueher = await fruehereZiele(repo, absender, FRUEHERE_POST_MAX, posten);
  // Kennt Ablago von keinem früheren Brief die Art (Post von vor #2013), zählen alle.
  const nachArt = !!art && frueher.some((x) => x.briefart);
  const jePost = nachArt ? frueher.filter((x) => x.briefart === art) : frueher;
  const ziel = await repo.holeMappen([...new Set(jePost.flatMap((x) => x.ziele))].filter((id) => id !== ohne));
  const lesbar = await d.rechtepruefung.lesbare(z, [...ziel.map((m) => m.id), absender]);
  const typVon = new Map(ziel.filter((m) => lesbar.has(m.id) && kandidaten.has(m.typId)).map((m) => [m.id, m.typId] as const));
  const zaehler = new Map<string, number>();
  // Je Post zählt ein Typ einmal, auch wenn sie in zwei Mappen desselben Typs liegt.
  for (const { ziele: ids } of jePost)
    for (const typ of new Set(ids.map((id) => typVon.get(id)).filter((x): x is string => !!x)))
      zaehler.set(typ, (zaehler.get(typ) ?? 0) + 1);
  if (!zaehler.size) return leer;
  const sichtbar = lesbar.has(absender);
  const belege: Beleg[] = [...absenderSicherheit(zaehler, nachArt)].map(([typId, s]) => ({
    typId,
    weg: 'absender',
    sicherheit: s,
    anzahl: zaehler.get(typId)!,
    ...(sichtbar ? { mappeId: absender! } : {}),
  }));
  const b = sichtbar ? await repo.bezuege([absender]) : new Map<string, MappenBezug>();
  return { belege, bezuege: Object.fromEntries(b) };
}

/** Der Name eines Mappentyps, ein gleichbedeutendes Wort oder eine Dokumentart, die als Überschrift im Text steht. */
export function artImText(text: string, ziele: Mappentyp[], gruppen: readonly string[][]) {
  const arten = artenAlsNamen(text, ziele);
  return typAusText(
    text,
    ziele.flatMap((x) => [...namenVon(x, gruppen), ...(arten.get(x.id) ?? [])]),
    { schwach: true },
  );
}

/**
 * Nach welchem Mappentyp sieht der Text aus (#2013)? Mit denselben Belegen wie „Wohin gehört das?“ (Überschrift und „Woran
 * man ihn erkennt“), aber ohne Rechte einer Person: Nur die Kennung bleibt am Ergebnis der Erkennung, auf dem Server.
 */
export function briefartAus(text: string, ziele: Mappentyp[], gruppen: readonly string[][]): string | null {
  const kern = artImText(text, ziele, gruppen);
  return textTyp([
    ...perErkennbar(text, ziele),
    ...(kern ? [{ typId: kern.typId, weg: 'kern' as const, sicherheit: kern.schwach ? KERN_SCHWACH : KERN_SICHERHEIT }] : []),
  ]);
}

/** Einträge einer Auswahlliste in Kurzform für ein Paket; `liste` = ihr Typ (für die Sperre `kiSperre`, #1635). */
export interface Kurzform {
  liste: string;
  text: string;
}

/**
 * Einträge von Auswahllisten im Text (#1689): Zeigt ein Verweisfeld eines Kandidaten auf eine Auswahlliste (z. B. Vertrag →
 * Vertragsart) und steht ein Eintrag mit Namen oder Erkennungswort im Text („Versicherungsschein“ bei Vertragsart
 * Versicherung), ist das ein schwacher Beleg für den Kandidaten – nicht für die Liste. Nur Einträge, die die Person lesen
 * darf. Dazu je Kandidat die Einträge in Kurzform für Pakete mit Sprachmodell („Vertragsart: Strom, Gas …“).
 */
export async function perAuswahl(
  d: Pick<ErkennungDienst, 'rechtepruefung'>,
  repo: Repo,
  text: string,
  ziele: Mappentyp[],
  z?: Zugriff,
): Promise<{ belege: Beleg[]; bezuege: Record<string, MappenBezug>; kurz: Map<string, Kurzform[]> }> {
  // Ein Fehler hier nimmt nur diesen Weg weg, nie das ganze Klassifizieren.
  return auswahlWeg(d, repo, text, ziele, z).catch(() => ({ belege: [], bezuege: {}, kurz: new Map<string, Kurzform[]>() }));
}

async function auswahlWeg(
  d: Pick<ErkennungDienst, 'rechtepruefung'>,
  repo: Repo,
  text: string,
  ziele: Mappentyp[],
  z?: Zugriff,
): Promise<{ belege: Beleg[]; bezuege: Record<string, MappenBezug>; kurz: Map<string, Kurzform[]> }> {
  const listen = new Map((await repo.listeTypen()).filter(istAuswahlliste).map((x) => [x.id, x] as const));
  // Je Kandidat die Verweisfelder auf eine Auswahlliste (das erste je Liste).
  const verweise = new Map<string, Array<{ feld: string; liste: string }>>();
  for (const zt of ziele)
    for (const f of zt.felder.filter((x) => x.typ === 'referenz' && !x.ausgeblendet))
      for (const id of zieleVon(f))
        if (listen.has(id) && id !== zt.id && !verweise.get(zt.id)?.some((v) => v.liste === id))
          verweise.set(zt.id, [...(verweise.get(zt.id) ?? []), { feld: f.label || f.key, liste: id }]);
  const genutzt = new Set([...verweise.values()].flat().map((v) => v.liste));
  // Einträge je Liste (lesbar), was davon im Text steht, und die Kurzform.
  const funde = new Map<string, Array<{ mappeId: string; wort: string }>>();
  const namen = new Map<string, string>();
  for (const id of genutzt) {
    const liste = listen.get(id)!;
    const alle = await repo.listeMappen(id, AUSWAHL_EINTRAEGE_MAX);
    const lesbar = await d.rechtepruefung.lesbare(
      z,
      alle.map((m) => m.id),
    );
    const eintraege = alle.filter((m) => lesbar.has(m.id));
    namen.set(
      id,
      kurzText(
        `${liste.name}: ${eintraege
          .map((m) => m.titel ?? '')
          .filter(Boolean)
          .join(', ')}`,
        AUSWAHL_KURZ_MAX,
      ),
    );
    const f: Array<{ mappeId: string; wort: string }> = [];
    for (const m of eintraege) {
      const wort = findeWort(text, woerterVon(liste, m));
      if (wort) f.push({ mappeId: m.id, wort });
    }
    if (f.length) funde.set(id, f);
  }
  // Geteilt durch die Zahl der Kandidaten, die auf dieselbe Liste zeigen (wie beim Abgleich).
  const zeigen = (liste: string) => [...verweise.values()].filter((v) => v.some((x) => x.liste === liste)).length;
  const belege: Beleg[] = [];
  const kurz = new Map<string, Kurzform[]>();
  for (const [typId, vs] of verweise) {
    kurz.set(
      typId,
      vs.map((v) => ({ liste: v.liste, text: namen.get(v.liste) ?? '' })),
    );
    for (const v of vs)
      for (const x of funde.get(v.liste) ?? [])
        belege.push({
          typId,
          weg: 'auswahl',
          sicherheit: Math.round((AUSWAHL_SICHERHEIT / zeigen(v.liste)) * 100) / 100,
          mappeId: x.mappeId,
          feld: v.feld,
          wort: x.wort,
        });
  }
  const b = belege.length ? await repo.bezuege([...new Set(belege.map((x) => x.mappeId!))]) : new Map<string, MappenBezug>();
  return { belege, bezuege: Object.fromEntries(b), kurz };
}
