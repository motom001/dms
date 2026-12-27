/**
 * Demo-Daten (#1918): stimmige, erfundene Ablagen aus dem Demo-Satz in motom001/dms-grundlagen laden und wieder
 * entfernen. Ersetzt die Beispiel-Ablage (#988).
 *
 * - Verzeichnis: `demodaten.json` des neuesten Releases (dms-grundlagen#11), zehn Minuten im Speicher. Aus dem Netz kommt
 *   es erst auf Klick; von selbst nur, wenn „Was Ablago darf“ das erlaubt (#2313, wie #2185).
 * - Plan: welche Pakete fehlen und mitkommen (mit Abhängigkeiten), welche die Grenze aus „Was Ablago darf“ nicht erlaubt.
 * - Laden: Pakete mitinstallieren, die ZIP holen und ihre Prüfsumme prüfen (oder eine hochgeladene ZIP nehmen), die
 *   Mappen aus `lebenslauf.yaml` anlegen und die Dokumente hineinlegen. Nur die neuesten paar bleiben als Post in „Neue
 *   Post“ (#2623); die Lösung aus dem Satz steht dort als Vorschlag (Erkennung, `demodatenLoesung`). Alles ohne
 *   Mappen-Ereignisse, also ohne Automatisierungen, Benachrichtigungen und „Post für dich“.
 * - Entfernen: nur unveränderte Demo-Mappen und Post, die noch unberührt in „Neue Post“ liegt; eigene Daten bleiben.
 *
 * Schicht 4 – nutzt Paketverwaltung, Mappen, Dokumente, Post und das Löschen der Beispiel-Mappen.
 */
import { createHash } from 'node:crypto';
import {
  DEMODATEN_QUELLE,
  demodatenDatei,
  DEMODATEN_GELADEN,
  DEMODATEN_LOESUNGEN,
  type DemodatenDateiErgebnis,
  type DemodatenEintrag,
  type DemodatenEntfernenErgebnis,
  type DemodatenLadenErgebnis,
  type DemodatenPlan,
  type DemodatenStand,
  type DemodatenVerzeichnis,
} from '../../../shared/src/demodaten-release';
import { POST_KANAL, POST_STAND, type Feld, type Mappentyp } from '../../../shared/src/model';
import { DARF_EINSTELLUNG, erlaubt, liesDarf } from '../../../shared/src/darf';
import type { BeispielStand, InstalliertesPaket } from '../../../shared/src/pakete';
import { istVorgabeWert, teileVorgabe, vorgabeKennung } from '../../../shared/src/vorgaben';
import type { Dienst } from '../dienst/dienst';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { DEMODATEN_ENTPACKT, DEMODATEN_ZIP_MAX, MB } from '../grundlagen/grenzen';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import type { Fortschritt } from '../pakete/verwaltung/fortschritt';
import { beispielWerte, holeDaten, istBeispielVerweis, liesZip, type Handelnder, type Paketverwaltung } from '../pakete/verwaltung/index';
import { vorgabeMappen } from '../pakete/index';
import { liesSatz, mimeVon, type Satz, type SatzDokument, type SatzMappe } from './demodaten-satz';

const log = protokoll.modul('werkbank');

/** So viele der neuesten Unterlagen bleiben höchstens in „Neue Post“, zum Ausprobieren des Zuordnens (#2623). */
const POST_NEU_MAX = 4;

/** Ohne Paket „Office und E-Mail“ liest Ablago den Text von E-Mails nicht (#1746). */
const EMAIL_PAKET = 'office_email';
const VERZEICHNIS_MS = 10 * 60_000;

/** Gespeicherter Stand (Einstellungen): je geladenem Eintrag, was entstanden ist. */
interface Geladen {
  id: string;
  titel: string;
  tag: string;
  zeit: string;
  /** Schlüssel aus `lebenslauf.yaml` → Mappe-Id (auch für spätere Personas, die dieselben Mappen nennen). */
  schluessel: Record<string, string>;
  mappen: BeispielStand[];
  /** Post mit ihren Dokumenten beim Anlegen (Id:Prüfsumme) – entfernt wird nur unberührte. */
  post: Array<{ id: string; dokumente: string[] }>;
}

type Teile = Pick<Dienst, 'kern' | 'mappen' | 'mappentypen' | 'dokumente' | 'post' | 'beispielMappen'>;
type Pakete = Pick<Paketverwaltung, 'ablaufPlan' | 'ablaufInstallieren'>;

const istObjekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/** Verzeichnis prüfen: Format 1, Einträge mit den nötigen Angaben. Unbekanntes fällt weg. */
export function liesVerzeichnis(x: unknown): DemodatenVerzeichnis {
  if (!istObjekt(x) || x.format !== 1 || !Array.isArray(x.eintraege)) throw new Fachfehler(502, t('meldungen.demodaten.verzeichnis'));
  const eintraege = x.eintraege.filter(
    (e): e is DemodatenEintrag =>
      istObjekt(e) &&
      typeof e.id === 'string' &&
      /^[a-z0-9-]+$/.test(e.id) &&
      (e.art === 'persona' || e.art === 'lebenslauf') &&
      typeof e.titel === 'string' &&
      typeof e.datei === 'string' &&
      /^[a-z0-9-]+\.zip$/.test(e.datei) &&
      typeof e.sha256 === 'string' &&
      /^[0-9a-f]{64}$/.test(e.sha256) &&
      typeof e.groesse === 'number' &&
      Array.isArray(e.pakete),
  );
  return { ...(x as unknown as DemodatenVerzeichnis), eintraege };
}

/** Zahl der Demo-Mappen und Demo-Post samt Beispiel-Mappen aus Paketen (#988) – für den Hinweis in der Übersicht. */
export async function demodatenZahl(kern: Dienst['kern']): Promise<number> {
  const g = kern.einstellungen ? await kern.einstellungen.lies(DEMODATEN_GELADEN) : null;
  const demo = Array.isArray(g) ? (g as Geladen[]).reduce((n, x) => n + x.mappen.length + x.post.length, 0) : 0;
  return demo + (await kern.repo.listePakete()).reduce((n, p) => n + (p.beispielMappen?.length ?? 0), 0);
}

export class Demodaten {
  private cache: { zeit: number; v: DemodatenVerzeichnis } | null = null;

  constructor(
    private readonly d: Teile,
    private readonly pakete: Pakete,
    private readonly o: {
      quelle?: string;
      holen?: (url: string, max: number) => Promise<Buffer>;
    } = {},
  ) {}

  private get quelle() {
    return this.o.quelle || DEMODATEN_QUELLE;
  }
  private hole(url: string, max: number) {
    return (this.o.holen ?? holeDaten)(url, max);
  }
  private get einstellungen(): Einstellungen {
    if (!this.d.kern.einstellungen) throw new Fachfehler(409, t('meldungen.demodaten.ohne-datenbank'));
    return this.d.kern.einstellungen;
  }
  private async geladen(): Promise<Geladen[]> {
    const x = await this.einstellungen.lies(DEMODATEN_GELADEN);
    return Array.isArray(x) ? (x as Geladen[]) : [];
  }
  private async speichere(g: Geladen[]) {
    await this.einstellungen.schreibe(DEMODATEN_GELADEN, g);
  }

  /** Das Verzeichnis, solange es gemerkt ist – ohne Netz. */
  private gemerkt(): DemodatenVerzeichnis | null {
    return this.cache && Date.now() - this.cache.zeit < VERZEICHNIS_MS ? this.cache.v : null;
  }

  async verzeichnis(): Promise<DemodatenVerzeichnis> {
    const gemerkt = this.gemerkt();
    if (gemerkt) return gemerkt;
    const roh = await this.hole(this.quelle, MB); // das Verzeichnis demodaten.json
    let json: unknown;
    try {
      json = JSON.parse(roh.toString('utf8'));
    } catch {
      throw new Fachfehler(502, t('meldungen.demodaten.verzeichnis'));
    }
    const v = liesVerzeichnis(json);
    this.cache = { zeit: Date.now(), v };
    return v;
  }

  /** Darf die Seite das Verzeichnis ohne Klick abrufen (#2313)? Dieselben zwei Antworten wie beim Abruf von selbst (#2185). */
  private async vonSelbst(): Promise<boolean> {
    const darf = liesDarf(await this.d.kern.einstellungen?.lies(DARF_EINSTELLUNG));
    return darf?.selbst === 'alles' && erlaubt(darf.pakete, 'netz');
  }

  /** Stand der Seite. Ins Netz geht das nur mit `abrufen` (#2313); sonst steht das Verzeichnis da, wenn es noch gemerkt ist. */
  async stand(abrufen = false): Promise<DemodatenStand> {
    let verzeichnis: DemodatenVerzeichnis | null = this.gemerkt();
    let fehler: string | null = null;
    if (!verzeichnis && abrufen) {
      try {
        verzeichnis = await this.verzeichnis();
      } catch (e) {
        fehler = (e as Error).message;
      }
    }
    const geladen = await this.geladen();
    const pakete = await this.d.kern.repo.listePakete();
    return {
      verzeichnis,
      fehler,
      vonSelbst: await this.vonSelbst(),
      geladen: geladen.map((g) => ({ id: g.id, titel: g.titel, tag: g.tag, zeit: g.zeit, mappen: g.mappen.length, post: g.post.length })),
      installiert: pakete.map((p) => p.id),
      paketBeispiele: pakete.reduce((n, p) => n + (p.beispielMappen?.length ?? 0), 0),
    };
  }

  /** Einträge zu Kennungen; eine Persona schließt ihre Lebensläufe ein (die dann nicht doppelt geladen werden). */
  private async eintraege(ids: unknown): Promise<{ v: DemodatenVerzeichnis; liste: DemodatenEintrag[] }> {
    if (!Array.isArray(ids) || !ids.length || ids.some((x) => typeof x !== 'string'))
      throw new Fachfehler(422, t('meldungen.demodaten.auswahl'));
    const v = await this.verzeichnis();
    const liste = (ids as string[]).map((id) => {
      const e = v.eintraege.find((x) => x.id === id);
      if (!e) throw new Fachfehler(404, t('meldungen.demodaten.unbekannt', { id }));
      return e;
    });
    const personas = new Set(liste.filter((e) => e.art === 'persona').map((e) => e.persona));
    return { v, liste: liste.filter((e, i) => liste.indexOf(e) === i && (e.art === 'persona' || !personas.has(e.persona))) };
  }

  /** Nötige Pakete: die der Mappentypen, dazu „Office und E-Mail“ für E-Mails. */
  private noetig(liste: Array<Pick<DemodatenEintrag, 'pakete' | 'formen'>>): string[] {
    const ids = new Set(liste.flatMap((e) => e.pakete));
    if (liste.some((e) => (e.formen?.email ?? 0) > 0)) ids.add(EMAIL_PAKET);
    return [...ids].sort();
  }

  /** Was mitkommt: Plan der fehlenden Pakete; was die Grenze nicht erlaubt oder es nicht gibt, mit Grund. */
  private async paketPlan(noetig: string[]): Promise<Pick<DemodatenPlan, 'pakete' | 'nicht' | 'rechteStand'>> {
    const da = new Set((await this.d.kern.repo.listePakete()).map((p) => p.id));
    let fehlen = noetig.filter((id) => !da.has(id));
    const nicht: DemodatenPlan['nicht'] = [];
    for (let runde = 0; fehlen.length && runde < 3; runde++) {
      let plan;
      try {
        plan = await this.pakete.ablaufPlan({ pakete: fehlen });
      } catch (e) {
        // Katalog nicht erreichbar (ohne Internet): Was schon installiert ist, lässt sich trotzdem laden.
        return { pakete: [], nicht: [...nicht, ...fehlen.map((id) => ({ id, grund: (e as Error).message }))], rechteStand: null };
      }
      // Über der Grenze oder nicht zu haben: weglassen, mit allem, was es braucht, und neu planen.
      const weg = plan.pakete.filter((p) => p.vorschau.fehlercodes?.length);
      const ausgelassen = plan.ausgelassen ?? [];
      if (!weg.length && !ausgelassen.length) {
        return {
          pakete: plan.pakete.filter((p) => !da.has(p.id)).map((p) => ({ id: p.id, name: p.name, fuer: p.fuer })),
          nicht,
          rechteStand: plan.rechte.stand,
        };
      }
      const raus = new Set([...weg.flatMap((p) => [p.id, ...p.fuer]), ...ausgelassen.map((a) => a.id)]);
      for (const p of weg) nicht.push({ id: p.id, grund: p.vorschau.probleme[0] ?? p.id });
      for (const a of ausgelassen) nicht.push({ id: a.id, grund: a.grund });
      for (const id of fehlen.filter((x) => raus.has(x) && !nicht.some((n) => n.id === x)))
        nicht.push({ id, grund: t('meldungen.demodaten.braucht-anderes') });
      fehlen = fehlen.filter((x) => !raus.has(x));
    }
    return { pakete: [], nicht, rechteStand: null };
  }

  async plan(ids: unknown): Promise<DemodatenPlan> {
    const { liste } = await this.eintraege(ids);
    return {
      eintraege: liste.map((e) => ({ id: e.id, titel: e.titel, dokumente: e.dokumente, groesse: e.groesse })),
      ...(await this.paketPlan(this.noetig(liste))),
    };
  }

  /**
   * Ohne Internet (#1918): eine ZIP hochladen. Ohne `rechteStand` kommt der Plan zurück (welche Pakete mitkommen), mit
   * ihm wird geladen; die Oberfläche schickt die Datei dafür ein zweites Mal (nichts bleibt im Speicher, auch bei
   * mehreren Prozessen). Kennt das Verzeichnis die Prüfsumme, gilt dessen Eintrag (Titel, Herkunft).
   */
  async datei(
    zip: Buffer,
    rechteStand: string | undefined,
    von: Handelnder & { name?: string },
    fortschritt?: Fortschritt,
  ): Promise<DemodatenDateiErgebnis> {
    if (!zip.length) throw new Fachfehler(422, t('meldungen.routen.die-datei-ist-leer'));
    const satz = liesSatz(liesZip(zip, DEMODATEN_ENTPACKT));
    const summe = sha256(zip);
    const bekannt = this.cache?.v.eintraege.find((e) => e.sha256 === summe);
    const pakete = [...new Set([...satz.mappen.values()].map((m) => m.typ.split(':')[0]).filter(Boolean))].sort();
    const eintrag: DemodatenEintrag = bekannt ?? {
      id: `datei-${summe.slice(0, 12)}`,
      art: 'lebenslauf',
      persona: '',
      titel: t('meldungen.demodaten.eigene-datei'),
      beschreibung: '',
      datei: '',
      groesse: zip.length,
      sha256: summe,
      dokumente: satz.dokumente.length,
      formen: satz.dokumente.some((x) => x.name.endsWith('.eml')) ? { email: 1 } : {},
      pakete,
      herkunft: '',
    };
    const auftrag = { eintrag, satz: async () => satz, tag: this.cache?.v.tag ?? '' };
    if (rechteStand === undefined)
      return {
        plan: {
          eintraege: [{ id: eintrag.id, titel: eintrag.titel, dokumente: satz.dokumente.length, groesse: zip.length }],
          ...(await this.paketPlan(this.noetig([eintrag]))),
        },
      };
    return { ergebnis: await this.lade([auftrag], rechteStand, von, fortschritt) };
  }

  /**
   * Laden aus dem Verzeichnis (`ids`). `rechteStand` bestätigt die Pakete, die der Plan zeigte; hat sich der Plan
   * seitdem geändert, kommt 409 und die Oberfläche zeigt ihn neu.
   */
  async laden(eingabe: unknown, von: Handelnder & { name?: string }, fortschritt?: Fortschritt): Promise<DemodatenLadenErgebnis> {
    const e = istObjekt(eingabe) ? eingabe : {};
    const { v, liste } = await this.eintraege(e.ids);
    return this.lade(
      liste.map((x) => ({ eintrag: x, satz: () => this.holeSatz(v, x), tag: v.tag })),
      typeof e.rechteStand === 'string' ? e.rechteStand : '',
      von,
      fortschritt,
    );
  }

  private async lade(
    auftraege: Array<{ eintrag: DemodatenEintrag; satz: () => Promise<Satz>; tag: string }>,
    rechteStand: string,
    von: Handelnder & { name?: string },
    fortschritt?: Fortschritt,
  ): Promise<DemodatenLadenErgebnis> {
    const plan = await this.paketPlan(this.noetig(auftraege.map((a) => a.eintrag)));
    if (plan.pakete.length && rechteStand !== plan.rechteStand) throw new Fachfehler(409, t('meldungen.demodaten.plan-neu'), { plan });
    const erg: DemodatenLadenErgebnis = { pakete: [], mappen: 0, post: 0, hinweise: plan.nicht.map((n) => n.grund) };
    if (plan.pakete.length) {
      const ids = plan.pakete.map((p) => p.id);
      const r = await this.pakete.ablaufInstallieren(
        // Pflicht-Einstellungen kommen später (Hinweis in der Übersicht), wie beim Prüfstand.
        { pakete: ids, rechteStand: plan.rechteStand ?? undefined, spaeter: ids, beispiele: [] },
        von,
        fortschritt,
      );
      erg.pakete = r.installiert.map((p) => p.id);
      for (const f of [...r.fehlgeschlagen, ...r.nichtInstalliert])
        erg.hinweise.push(t('meldungen.demodaten.paket-fehlt', { name: f.name ?? f.id }));
    }
    const alle = await this.geladen();
    for (const a of auftraege) {
      const g = await this.baue(await a.satz(), a.eintrag, a.tag, {
        frueher: alle,
        von,
        hinweise: erg.hinweise,
        ohne: new Set(plan.nicht.map((n) => n.id)),
        fortschritt,
      });
      erg.mappen += g.mappen.length;
      erg.post += g.post.length;
      alle.push(g);
      await this.speichere(alle);
    }
    erg.hinweise = [...new Set(erg.hinweise)];
    log.info('Demo-Daten geladen', {
      von: von.email,
      eintraege: auftraege.map((a) => a.eintrag.id),
      pakete: erg.pakete,
      mappen: erg.mappen,
      post: erg.post,
      hinweise: erg.hinweise.length,
    });
    return erg;
  }

  /** ZIP eines Eintrags holen, Größe und Prüfsumme prüfen, lesen. */
  private async holeSatz(v: DemodatenVerzeichnis, e: DemodatenEintrag): Promise<Satz> {
    const zip = await this.hole(demodatenDatei(this.quelle, v.tag, e.datei), Math.min(DEMODATEN_ZIP_MAX, Math.max(e.groesse, 1) * 2));
    if (sha256(zip) !== e.sha256) throw new Fachfehler(502, t('meldungen.demodaten.pruefsumme', { titel: e.titel }));
    return liesSatz(liesZip(zip, DEMODATEN_ENTPACKT));
  }

  /** Typ-Kennung `paket:schluessel` → Mappentyp der installierten Pakete. */
  private typen(installierte: InstalliertesPaket[], alle: Mappentyp[]) {
    const nachId = new Map(alle.map((x) => [x.id, x]));
    return (kennung: string): Mappentyp | null => {
      const [p, s] = kennung.split(':');
      const id = installierte.find((x) => x.id === p)?.typen[s];
      return (id && nachId.get(id)) || null;
    };
  }

  /**
   * Mappen anlegen und Post einlegen. Reihenfolge: Mappen, deren Pflicht-Verweise schon ein Ziel haben, zuerst; was danach
   * noch auf eine Mappe zeigt, die erst später entstand, trägt ein zweiter Durchgang nach. Lehnt Ablago Werte ab, fallen
   * diese Felder weg (Hinweis); ist eine Mappe schon da (gleicher Schlüssel aus einer früher geladenen Persona oder
   * gleicher eindeutiger Wert), gilt sie.
   */
  private async baue(
    satz: Satz,
    eintrag: DemodatenEintrag,
    tag: string,
    o: {
      frueher: Geladen[];
      von: Handelnder & { name?: string };
      hinweise: string[];
      /** Pakete, die sich nicht installieren ließen – ihre fehlenden Mappentypen nennt schon der Plan. */
      ohne: ReadonlySet<string>;
      fortschritt?: Fortschritt;
    },
  ): Promise<Geladen> {
    const { frueher, von, hinweise, ohne, fortschritt } = o;
    const installierte = await this.d.kern.repo.listePakete();
    const typVon = this.typen(installierte, await this.d.mappentypen.listeTypen());
    const ids = new Map<string, string>();
    const vorhanden = await this.d.kern.repo.holeMappen(frueher.flatMap((g) => Object.values(g.schluessel)));
    const lebt = new Set(vorhanden.map((m) => m.id));
    for (const g of frueher) for (const [k, id] of Object.entries(g.schluessel)) if (lebt.has(id) && satz.mappen.has(k)) ids.set(k, id);
    const neu: string[] = [];
    const nachtragen: Array<{ mappe: string; feld: Feld; ziele: string[] }> = [];
    const vorgaben = new Map<string, string | null>();
    const vorgabeId = async (v: string, paket: string) => {
      const teile = teileVorgabe(v.includes(':') ? `paket:${v}` : vorgabeKennung(paket, v));
      if (!teile) return null;
      const k = vorgabeKennung(teile.paket, teile.schluessel);
      if (!vorgaben.has(k)) vorgaben.set(k, (await vorgabeMappen(this.d, teile.paket)).find((m) => m.vorgabe === k)?.id ?? null);
      return vorgaben.get(k) ?? null;
    };
    const offen = [...satz.mappen.values()].filter((m) => !ids.has(m.schluessel));
    const pflichtZiele = (m: SatzMappe, typ: Mappentyp) =>
      typ.felder
        .filter((f) => f.pflicht && f.typ === 'referenz')
        .flatMap((f) => (Array.isArray(m.werte[f.key]) ? (m.werte[f.key] as unknown[]) : [m.werte[f.key]]))
        .filter(istBeispielVerweis)
        .map((x) => x.beispiel)
        .filter((z) => satz.mappen.has(z));
    for (let runde = 0; offen.length && runde < 20; runde++) {
      const bereit = offen.filter((m) => {
        const typ = typVon(m.typ);
        return !typ || pflichtZiele(m, typ).every((z) => ids.has(z));
      });
      // Ein Kreis aus Pflicht-Verweisen: dann trotzdem die erste – ihr Verweis bleibt leer und die Mappe vielleicht weg.
      for (const m of bereit.length ? bereit : offen.slice(0, 1)) {
        offen.splice(offen.indexOf(m), 1);
        const typ = typVon(m.typ);
        if (!typ) {
          if (!ohne.has(m.typ.split(':')[0])) hinweise.push(t('meldungen.demodaten.typ-fehlt', { typ: m.typ }));
          continue;
        }
        const roh = Object.fromEntries(Object.entries(m.werte).filter(([k]) => typ.felder.some((f) => f.key === k)));
        // Verweise auf Mappen, die erst später entstehen: nach dem Anlegen nachtragen.
        const spaeter = typ.felder
          .filter((f) => f.typ === 'referenz' && roh[f.key] !== undefined)
          .map((feld) => ({
            feld,
            ziele: (Array.isArray(roh[feld.key]) ? (roh[feld.key] as unknown[]) : [roh[feld.key]])
              .filter(istBeispielVerweis)
              .map((x) => x.beispiel)
              .filter((z) => !ids.has(z) && satz.mappen.has(z)),
          }))
          .filter((x) => x.ziele.length);
        const werte = await beispielWerte(roh, typ.felder, async (w) =>
          istVorgabeWert(w)
            ? ((await vorgabeId(w.vorgabe, m.typ.split(':')[0])) ?? undefined)
            : istBeispielVerweis(w)
              ? ids.get(w.beispiel)
              : undefined,
        );
        const da = await this.legeAn(typ, werte, m.schluessel, von, hinweise).catch((f: Error) => {
          hinweise.push(t('meldungen.demodaten.mappe-fehlt', { schluessel: m.schluessel, grund: f.message.slice(0, 160) }));
          return null;
        });
        if (!da) continue;
        ids.set(m.schluessel, da.id);
        // Nur selbst angelegte gehören zu den Demo-Daten (und gehen beim Entfernen); eine vorhandene bleibt, wem sie gehört.
        if (!da.neu) continue;
        neu.push(da.id);
        for (const x of spaeter) nachtragen.push({ mappe: da.id, ...x });
      }
    }
    // Zweiter Durchgang: Verweise auf Mappen, die erst danach entstanden.
    for (const n of nachtragen) {
      const ziele = n.ziele.map((z) => ids.get(z)).filter((x): x is string => !!x);
      if (!ziele.length) continue;
      try {
        const m = (await this.d.kern.repo.holeMappen([n.mappe]))[0];
        const bisher = m?.werte[n.feld.key];
        const wert = n.feld.mehrfach ? [...new Set([...(Array.isArray(bisher) ? (bisher as string[]) : []), ...ziele])] : ziele[0];
        await this.d.kern.ohneEreignisse(() => this.d.mappen.aendereMappe(n.mappe, { werte: { [n.feld.key]: wert } }, von.id));
      } catch (f) {
        hinweise.push(`${n.feld.label}: ${(f as Error).message.slice(0, 160)}`);
      }
    }
    const post = await this.legeDokumenteAb(satz, { ids, neu: new Set(neu), typVon, fortschritt }, von, hinweise);
    return {
      id: eintrag.id,
      titel: eintrag.titel,
      tag,
      zeit: new Date().toISOString(),
      schluessel: Object.fromEntries([...ids].filter(([, id]) => neu.includes(id))),
      mappen: await this.d.beispielMappen.beispielStand(neu),
      post,
    };
  }

  /** Eine Mappe anlegen; abgelehnte Felder fallen weg (bis zu fünf Versuche), ein vergebener Name nimmt die vorhandene. */
  private async legeAn(
    typ: Mappentyp,
    werte: Record<string, unknown>,
    schluessel: string,
    von: Handelnder,
    hinweise: string[],
  ): Promise<{ id: string; neu: boolean } | null> {
    const w = { ...werte };
    // Ein eindeutiger Wert ist schon vergeben (z. B. dieselbe Organisation aus einer anderen Persona): die vorhandene nehmen.
    const eindeutig = typ.felder.filter((x) => x.eindeutig && typeof w[x.key] === 'string' && w[x.key]);
    if (eindeutig.length) {
      const da = (await this.d.kern.repo.listeMappen(typ.id)).find((m) => eindeutig.some((f) => m.werte[f.key] === w[f.key]));
      if (da) return { id: da.id, neu: false };
    }
    for (let versuch = 0; versuch < 5; versuch++) {
      try {
        const m = await this.d.kern.ohneEreignisse(() => this.d.mappen.legeMappeAn({ typId: typ.id, werte: w }, von.id));
        return { id: m.id, neu: true };
      } catch (f) {
        const details = (f as Fachfehler).details;
        const felder = istObjekt(details) && istObjekt(details.felder) ? Object.keys(details.felder).filter((k) => k in w) : [];
        const weg = felder.length
          ? felder
          : versuch === 0
            ? Object.keys(w).filter((k) => !typ.felder.find((x) => x.key === k)?.pflicht)
            : [];
        if (!weg.length) {
          hinweise.push(t('meldungen.demodaten.mappe-fehlt', { schluessel, grund: (f as Error).message.slice(0, 160) }));
          return null;
        }
        for (const k of weg) delete w[k];
      }
    }
    return null;
  }

  /**
   * Die Dokumente in ihre Mappen (#2623). Als Post in „Neue Post“ bleiben die neuesten paar mit der Lösung als Vorschlag
   * und was keine eigene Demo-Mappe hat: In eine Mappe, die schon vorher da war, legt Ablago nie etwas Erfundenes. Von
   * dem, was nirgends hingehört (Werbung), ist nur das neueste neu, der Rest schon erledigt.
   */
  private async legeDokumenteAb(
    satz: Satz,
    m: { ids: Map<string, string>; neu: ReadonlySet<string>; typVon: (kennung: string) => Mappentyp | null; fortschritt?: Fortschritt },
    von: Handelnder & { name?: string },
    hinweise: string[],
  ): Promise<Geladen['post']> {
    const zielVon = (dok: SatzDokument) => {
      const mappe = dok.mappe ? m.ids.get(dok.mappe) : undefined;
      const register = dok.mappe && m.typVon(satz.mappen.get(dok.mappe)?.typ ?? '')?.register.find((r) => r.art === 'dokumente')?.key;
      return mappe && register && m.neu.has(mappe) ? { mappe, register } : null;
    };
    const { dokumente } = satz;
    const zuordenbar = dokumente.filter(zielVon);
    // `dokumente` ist nach Datum sortiert: hinten stehen die neuesten.
    const alsPost = new Set(zuordenbar.slice(-Math.min(POST_NEU_MAX, Math.ceil(zuordenbar.length / 4))));
    const werbung = dokumente.filter((d) => !d.mappe);
    const erledigt = new Set(werbung.slice(0, -1));
    const loesungen = { ...((await this.einstellungen.lies(DEMODATEN_LOESUNGEN)) as Record<string, string> | null) };
    const erg: Geladen['post'] = [];
    for (const [i, dok] of dokumente.entries()) {
      m.fortschritt?.unterlage(i + 1, dokumente.length);
      try {
        const ziel = alsPost.has(dok) ? null : zielVon(dok);
        if (ziel) {
          await this.d.kern.ohneEreignisse(() =>
            this.d.dokumente.ladeHoch(ziel.mappe, { register: ziel.register, name: dok.name, typ: mimeVon(dok.name) }, dok.datei, von.id),
          );
          continue;
        }
        const p = await this.legePostAn(dok, erledigt.has(dok), von);
        erg.push(p);
        const loesung = dok.mappe ? m.ids.get(dok.mappe) : undefined;
        if (loesung) loesungen[p.id] = loesung;
      } catch (f) {
        hinweise.push(`${dok.name}: ${(f as Error).message.slice(0, 160)}`);
      }
    }
    await this.einstellungen.schreibe(DEMODATEN_LOESUNGEN, loesungen);
    return erg;
  }

  /** Ein Dokument als Post, neu oder schon erledigt. */
  private async legePostAn(dok: SatzDokument, erledigt: boolean, von: Handelnder & { name?: string }): Promise<Geladen['post'][number]> {
    const register = (await this.d.kern.system()).post.register.find((r) => r.art === 'dokumente')?.key;
    const p = await this.d.kern.ohneEreignisse(() =>
      this.d.post.legePostAn(
        { betreff: dok.titel, datum: /^\d{4}-\d\d-\d\d$/.test(dok.datum) ? dok.datum : undefined },
        { id: von.id, name: von.name ?? '' },
        undefined,
        POST_KANAL.hochgeladen,
      ),
    );
    const { dokument: d } = await this.d.dokumente.ladeHoch(p.id, { register, name: dok.name, typ: mimeVon(dok.name) }, dok.datei, von.id);
    if (erledigt)
      await this.d.kern.ohneEreignisse(() => this.d.mappen.aendereMappe(p.id, { werte: { stand: POST_STAND.erledigt } }, von.id));
    return { id: p.id, dokumente: [`${d.id}:${d.sha256}`] };
  }

  /** Unveränderte Demo-Mappen und unberührte Demo-Post endgültig weg, im Löschprotokoll; Geändertes bleibt und wird genannt. */
  async entfernen(von: Handelnder): Promise<DemodatenEntfernenErgebnis> {
    const alle = await this.geladen();
    const b = await this.d.beispielMappen.pruefeBeispiele(alle.flatMap((g) => g.mappen));
    const postIds = alle.flatMap((g) => g.post);
    const post = await this.d.kern.repo.holeMappen(postIds.map((p) => p.id));
    const unberuehrt: string[] = [];
    for (const p of post) {
      const soll = postIds.find((x) => x.id === p.id)!.dokumente;
      const ist = (await this.d.kern.repo.listeDokumente(p.id)).map((d) => `${d.id}:${d.sha256}`);
      if (ist.sort().join('|') === [...soll].sort().join('|') && !(await this.d.kern.repo.notizen(p.id)).length) unberuehrt.push(p.id);
    }
    const weg = [...b.unveraendert, ...unberuehrt];
    if (weg.length) await this.d.beispielMappen.entferneBeispielMappen(weg, von.id);
    await this.speichere([]);
    await this.einstellungen.schreibe(DEMODATEN_LOESUNGEN, {});
    log.info('Demo-Daten entfernt', { von: von.email, entfernt: weg.length, behalten: b.geaendert.length });
    return { entfernt: weg.length, behalten: b.geaendert.map(({ typId: _t, ...g }) => g) };
  }
}
