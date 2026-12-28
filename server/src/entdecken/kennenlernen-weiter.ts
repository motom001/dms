/**
 * Fragen an andere weitergeben (#2523): Wer mehr weiß, findet auf seiner Startseite einen Hinweis und beantwortet nur die
 * weitergegebenen Seiten. Angelegt wird mit seinen eigenen Rechten; darf er das nicht, und im Betrieb immer, geht die
 * Antwort als Vorschlag an die Person zurück, die gefragt hat. Seine Antworten stehen an seinem Konto. Was weitergegeben
 * ist, steht im Gespräch der fragenden Person – nimmt sie es zurück, ist auch der Hinweis weg.
 */
import { alleSeiten, grundschluessel, type Kennenlernen, type Mensch } from '../../../shared/src/kennenlernen';
import { haushalt, werIch } from '../../../shared/src/kennenlernen-ablauf';
import { folgenAus, type Folgen } from '../../../shared/src/kennenlernen-folgen';
import {
  bereinigeStand,
  vorschlaege,
  type FremderVorschlag,
  type Gefragt,
  type GefragtStand,
  type KennenlernenEingerichtet,
  type KennenlernenStand,
  type Merkpunkt,
  type Nutzer,
  type Weitergabe,
} from '../../../shared/src/kennenlernen-stand';
import {
  bereinigeGefragt,
  bestaetigtWeiter,
  leuteFuer,
  mappentypenAuf,
  nochOffen,
  nurSeiten,
  seitenFuer,
} from '../../../shared/src/kennenlernen-weiter';
import type { Benutzer } from '../../../shared/src/model';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { sprache } from '../../../shared/src/sprache';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import type { KennenlernenAnleger } from './kennenlernen-anlegen';
import { kontenSuche, kontoname, verwaltet, vorname, type Gemerktes, type Quelle } from './kennenlernen-gemerktes';

export interface WeiterOptionen {
  /** Menschen, die sich anmelden können. */
  nutzer(): Promise<Benutzer[]>;
  /** Mappentypen, von denen die Person etwas lesen bzw. die sie anlegen darf. */
  rechte(b: Benutzer): Promise<{ lesen: Set<string>; anlegen: Set<string> }>;
  /** Welche dieser Mappen darf die Person sehen? */
  lesbar(b: Benutzer, ids: string[]): Promise<Set<string>>;
  pakete(): Promise<InstalliertesPaket[]>;
}

/** Was `an` von `von` gefragt wird. */
interface Anfrage {
  von: Benutzer;
  an: Benutzer;
  p: Quelle;
  /** Alle weitergegebenen Seiten, auch die erledigten. */
  seiten: string[];
  leute: Mensch[];
  stand: GefragtStand;
}

const GEFRAGT = 'kennenlernen_gefragt';
const nutzer = (b: Benutzer): Nutzer => ({ id: b.id, name: b.name || b.email });
const ortVon = (a: Pick<Anfrage, 'von' | 'p'>) => `${a.von.id}/${a.p.id}`;

export class KennenlernenWeiter {
  constructor(
    private readonly o: WeiterOptionen,
    private readonly anleger: KennenlernenAnleger,
    private readonly gemerktes: Gemerktes,
  ) {}

  private async anfrage(von: Benutzer, an: Benutzer, p: Quelle, standVon: KennenlernenStand): Promise<Anfrage | null> {
    const seiten = seitenFuer(standVon, an.id);
    if (!seiten.length) return null;
    const name = Object.entries(standVon.konten ?? {}).find(([, id]) => id === an.id)?.[0] ?? '';
    const leute = leuteFuer(haushalt(p.kennenlernen, standVon), name, werIch(p.kennenlernen, standVon.antworten, kontoname(von)));
    const roh = (await this.gemerktes.lies(an, GEFRAGT))[ortVon({ von, p })];
    return { von, an, p, seiten, leute, stand: bereinigeGefragt(roh, p.kennenlernen) };
  }

  /** Alles, wonach diese Person gefragt wird – nur von Menschen, die noch verwalten. */
  private async anfragen(an: Benutzer): Promise<Anfrage[]> {
    const quellen = await this.gemerktes.quellen();
    if (!quellen.length) return [];
    const aus: Anfrage[] = [];
    for (const von of await this.o.nutzer()) {
      if (von.id === an.id || !verwaltet(von)) continue;
      const merker = await this.gemerktes.lies(von, 'kennenlernen');
      for (const p of quellen) {
        const x = await this.anfrage(von, an, p, bereinigeStand(merker[p.id], p.kennenlernen));
        if (x) aus.push(x);
      }
    }
    return aus;
  }

  private async eine(an: Benutzer, paket: string, von: string): Promise<Anfrage> {
    const x = (await this.anfragen(an)).find((y) => y.von.id === von && y.p.id === paket);
    if (!x) throw new Fachfehler(404, t('meldungen.entdecken.kennenlernen'));
    return x;
  }

  private speichere(x: Anfrage, stand: GefragtStand) {
    return this.gemerktes.schreibe(x.an, GEFRAGT, ortVon(x), stand);
  }

  private folgen({ an, p, leute, stand }: Anfrage, seiten: string[]): Folgen {
    return folgenAus(
      nurSeiten(p.kennenlernen, seiten),
      { ...werIch(p.kennenlernen, {}, kontoname(an)), leute, antworten: stand.antworten, andere: {}, mehr: stand.mehr },
      sprache(),
    );
  }

  /* ---------- Die gefragte Person ---------- */

  /** Hinweis und Merkliste der gefragten Person: die erste Anfrage, zu der noch etwas offen ist. */
  async fuer(b: Benutzer): Promise<{ gefragt: Gefragt | null; liste: Merkpunkt[] }> {
    const alle = await this.anfragen(b);
    const liste = alle.flatMap((x) => (x.stand.ergebnis?.liste ?? []).map((v) => ({ ...v, paket: x.p.id, von: x.von.id })));
    const x = alle.find((y) => nochOffen(y.seiten, y.stand).length);
    if (!x) return { gefragt: null, liste };
    const fragen = nurSeiten(x.p.kennenlernen, nochOffen(x.seiten, x.stand));
    const gefragt = { paket: x.p.id, von: nutzer(x.von), fragen, stand: x.stand, leute: x.leute, ...(await this.wohin(b, fragen)) };
    return { gefragt, liste };
  }

  /** Wer die Mappen außerdem sehen kann und ob die Person sie selbst anlegen darf – aus den Berechtigungen. */
  private async wohin(b: Benutzer, fragen: Kennenlernen): Promise<Pick<Gefragt, 'sehen' | 'selbst'>> {
    const pakete = await this.o.pakete();
    const typen = mappentypenAuf(fragen.seiten)
      .map((x) => x.split(':'))
      .map(([paket, typ]) => pakete.find((p) => p.id === paket)?.typen[typ])
      .filter((x) => x !== undefined);
    const { anlegen } = await this.o.rechte(b);
    const selbst = fragen.fuer === 'privat' && typen.every((x) => anlegen.has(x));
    if (!typen.length) return { selbst };
    const sehen: string[] = [];
    for (const x of await this.o.nutzer()) {
      if (x.id === b.id) continue;
      const { lesen } = await this.o.rechte(x);
      if (typen.some((y) => lesen.has(y))) sehen.push(vorname(x));
    }
    return { selbst, sehen };
  }

  async merke(b: Benutzer, paket: string, von: string, roh: unknown): Promise<void> {
    const x = await this.eine(b, paket, von);
    // Was erledigt und angelegt ist, weiß nur der Server.
    const { ergebnis: _fremd, ...neu } = bereinigeGefragt(roh, x.p.kennenlernen);
    const { ergebnis, erzaehlt, abgegeben, abgelehnt } = x.stand;
    await this.speichere(x, { ...neu, erzaehlt, abgegeben, abgelehnt, ...(ergebnis ? { ergebnis } : {}) });
  }

  /** „Möchte ich nicht“: Der Hinweis verschwindet, die Antworten auch. Wer gefragt hat, sieht weiter „noch offen“. */
  async lehneAb(b: Benutzer, paket: string, von: string): Promise<void> {
    const x = await this.eine(b, paket, von);
    const weg = nochOffen(x.seiten, x.stand);
    const fragen = nurSeiten(x.p.kennenlernen, weg).seiten.flatMap((s) => s.fragen.map((f) => f.schluessel));
    const antworten = Object.fromEntries(Object.entries(x.stand.antworten).filter(([k]) => !fragen.includes(grundschluessel(k))));
    await this.speichere(x, { ...x.stand, antworten, seite: undefined, abgelehnt: [...x.stand.abgelehnt, ...weg] });
  }

  /** Legt mit den Rechten der gefragten Person an oder gibt die Antwort als Vorschlag zurück (`abgeben`). */
  einrichten(b: Benutzer, paket: string, von: string, abgeben: boolean): Promise<KennenlernenEingerichtet> {
    return this.anleger.nacheinander(b.id, async () => {
      const x = await this.eine(b, paket, von);
      const seiten = nochOffen(x.seiten, x.stand);
      if (abgeben) {
        await this.speichere(x, { ...x.stand, seite: undefined, abgegeben: [...x.stand.abgegeben, ...seiten] });
        return { mappen: [], offen: [], ergebnis: x.stand.ergebnis ?? { mappen: {}, liste: [] } };
      }
      if (x.p.kennenlernen.fuer === 'beruflich') throw new Fachfehler(403, t('meldungen.entdecken.kennenlernen-abgeben'));
      return this.lege(x, b, seiten, x.stand.ohne);
    });
  }

  /** Bleibt etwas offen, etwa weil ein Paket fehlt, bleiben auch die Seiten offen: So geht es später weiter. */
  private async lege(x: Anfrage, b: Benutzer, seiten: string[], ohne: string[] | undefined): Promise<KennenlernenEingerichtet> {
    let { stand } = x;
    const vorher = stand.ergebnis?.liste ?? [];
    const e = await this.anleger.lege(
      b,
      this.folgen(x, seiten),
      { ohne, ergebnis: stand.ergebnis },
      async (ergebnis) => {
        stand = await this.speichere(x, { ...stand, ergebnis });
      },
      {
        paket: x.p.id,
        antwortet: x.an.id,
        kontoVon: kontenSuche(x.an, kontoname(x.an).vorname, undefined, await this.o.nutzer()),
        nurNeue: true,
      },
    );
    const fertig = !e.offen.length;
    const neu = fertig ? e.ergebnis.liste.filter((v) => !vorher.some((y) => y.schluessel === v.schluessel)) : [];
    e.ergebnis.liste = [...vorher, ...neu];
    await this.speichere(x, {
      ...stand,
      ergebnis: e.ergebnis,
      ...(fertig
        ? {
            seite: undefined,
            zustand: 'fertig' as const,
            erzaehlt: [...new Set([...stand.erzaehlt, ...seiten])],
            abgegeben: stand.abgegeben.filter((s) => !seiten.includes(s)),
          }
        : {}),
    });
    return e;
  }

  async entferne(b: Benutzer, paket: string, von: string, schluessel: string): Promise<void> {
    const x = await this.eine(b, paket, von);
    const { ergebnis } = x.stand;
    if (!ergebnis) return;
    const liste = ergebnis.liste.filter((v) => v.schluessel !== schluessel);
    await this.speichere(x, { ...x.stand, ergebnis: { ...ergebnis, liste }, ohne: [...(x.stand.ohne ?? []), schluessel] });
  }

  /* ---------- Die Person, die gefragt hat ---------- */

  /** Wer gefragt werden kann, wie weit es ist und welche Vorschläge auf eine Bestätigung warten. */
  async von(
    b: Benutzer,
    staende: Array<{ p: Quelle; stand: KennenlernenStand }>,
  ): Promise<{ nutzer: Nutzer[]; weiter: Weitergabe[]; vorschlaege: FremderVorschlag[] }> {
    const andere = (await this.o.nutzer()).filter((x) => x.id !== b.id);
    const weiter: Weitergabe[] = [];
    const offen: FremderVorschlag[] = [];
    for (const { p, stand } of staende) {
      const anfragen = new Map<string, Anfrage>();
      for (const an of andere) {
        const x = await this.anfrage(b, an, p, stand);
        if (x) anfragen.set(an.id, x);
      }
      for (const [ort, name] of bestaetigtWeiter(stand))
        if (!stand.ohne?.includes(`weiter:${ort}`))
          weiter.push(await this.weitergabe(b, p, ort, name, anfragen.get(stand.konten?.[name] ?? '')));
      for (const x of anfragen.values()) {
        const seiten = this.abgegeben(x);
        if (!seiten.length) continue;
        const angaben = nurSeiten(p.kennenlernen, seiten).seiten.flatMap((s) => (s.weiter ? [s.weiter] : []));
        const liste = vorschlaege(this.folgen(x, seiten)).filter((v) => !x.stand.ohne?.includes(v.schluessel));
        offen.push({ paket: p.id, wer: nutzer(x.an), angaben, liste });
      }
    }
    return { nutzer: andere.map(nutzer), weiter, vorschlaege: offen };
  }

  private abgegeben = (x: Anfrage) => x.seiten.filter((s) => x.stand.abgegeben.includes(s));

  private async weitergabe(b: Benutzer, p: Quelle, ort: string, name: string, x: Anfrage | undefined): Promise<Weitergabe> {
    const seite = grundschluessel(ort);
    const angabe = alleSeiten(p.kennenlernen).find((s) => s.schluessel === seite)!.weiter!;
    const grund = { paket: p.id, ort, angabe, name, mappen: [] };
    if (!x) return { ...grund, zustand: 'zugang' };
    if (x.stand.abgegeben.includes(seite)) return { ...grund, zustand: 'vorschlag' };
    if (!x.stand.erzaehlt.includes(seite)) return { ...grund, zustand: 'offen' };
    const da = this.folgen(x, [seite]).mappen.flatMap((m) => {
      const id = x.stand.ergebnis?.mappen[m.schluessel];
      return id ? [{ id, text: m.name }] : [];
    });
    const lesbar = await this.o.lesbar(
      b,
      da.map((m) => m.id),
    );
    return { ...grund, zustand: 'erzaehlt', mappen: da.filter((m) => lesbar.has(m.id)) };
  }

  /** Den Vorschlag einer anderen Person bestätigen: Die Mappen entstehen mit den Rechten dessen, der bestätigt. */
  uebernehmen(b: Benutzer, paket: string, an: string, ohne: unknown): Promise<KennenlernenEingerichtet> {
    return this.anleger.nacheinander(an, async () => {
      const wer = (await this.o.nutzer()).find((x) => x.id === an);
      const x = wer && (await this.eine(wer, paket, b.id));
      if (!x || !this.abgegeben(x).length) throw new Fachfehler(404, t('meldungen.entdecken.kennenlernen'));
      const weg = Array.isArray(ohne) ? ohne.filter((y): y is string => typeof y === 'string') : [];
      return this.lege(x, b, this.abgegeben(x), [...(x.stand.ohne ?? []), ...weg]);
    });
  }
}
