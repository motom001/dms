/**
 * „Warum liegt das in Neue Post?“ (#1879): Ablago geht jede Post in „Neue Post“ durch, als würde sie gerade zugeordnet,
 * und hält fest, woran es hängt (Gründe in shared/src/postdiagnose.ts).
 *
 * - **Nur lesen:** Es wird nichts geändert – keine Post, keine Mappe, kein Gelerntes, keine gespeicherte Erkennung.
 * - **Nichts verlässt das Gerät:** ohne Sprachmodell (`ohneNetz`, „Aus Dokument ausfüllen“ eingebaut). Den Katalog ruft
 *   die Route vorher ab – wie beim Öffnen des Katalogs; dabei geht nichts aus der Ablage hinaus.
 * - **Rechte der Person:** nur Post, die sie lesen darf; gerechnet wird mit ihren Rechten.
 * - **Ergebnis:** nur Kennungen, Zahlen und Gründe aus festen Listen in der Einstellung `postdiagnose_ergebnis`; Titel holt
 *   die Werkbank beim Anzeigen, nur für Post, die die Person lesen darf.
 * - Läuft als Auftrag im Hintergrund, abbrechbar.
 */
import type { Auftrag, Fortschritt } from '../../../shared/src/auftrag';
import { ohneErkennung } from '../../../shared/src/anlagen';
import { angabenOhneBeiblaetter, fuellfelder, typAusText } from '../../../shared/src/erkennung';
import type { Klassifizierung as Klass } from '../../../shared/src/klassifizierung';
import { erkennbarImText, erkennbarSicherheit } from '../../../shared/src/klassifizierung';
import { staerksterWeg } from '../../../shared/src/korrekturen';
import { auswahlText, POST_RICHTUNG, POST_STAND, type Mappe, type MappenBezug } from '../../../shared/src/model';
import {
  DIAGNOSE_EINSTELLUNG,
  fallAus,
  fasseDiagnoseZusammen,
  fehlerFall,
  liesDiagnose,
  type AbsenderStand,
  type DiagnoseErgebnis,
  type DiagnoseFall,
  type DiagnoseRoh,
  type KatalogTyp,
} from '../../../shared/src/postdiagnose';
import { textVomScannerSchlecht } from '../../../shared/src/scantext';
import { sicherAb } from '../../../shared/src/selbsttest';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import type { Zugriff } from '../kern';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ErkennungDienst, SelbsttestAuftraege } from './erkennung-basis';
import { TEXT_MAX, type PostErkennung, type TypVorschlaege } from './erkennung-hilfen';
import type { KlassOptionen } from './klassifizierung';
import { nenntSichPruefer } from './klassifizierung-wege';

const log = protokoll.modul('werkbank');

/** Höchstens so viele Dokumente je Post (wie „Wohin gehört das?“). */
const DOKS_MAX = 10;
/** Gewicht eines Katalog-Typs, dessen Name als Überschrift im Dokument steht (wie die Kern-Erkennung). */
const KATALOG_KOPF = 0.6;

/** Was die Diagnose von der Erkennung braucht. */
export interface DiagnoseRechner {
  klassifiziere(eingabe: unknown, z?: Zugriff, opt?: KlassOptionen): Promise<Klass & { bezuege: Record<string, MappenBezug> }>;
  fuerTyp(typId: string, eingabe: unknown, z?: Zugriff, zusatz?: { eingebaut?: boolean }): Promise<TypVorschlaege>;
  schwelle(): Promise<number>;
  /** Geburtstage angelegter Personen (ISO) – nie das Datum eines Schreibens (#1890). */
  geburtstage(): Promise<ReadonlySet<string>>;
}

/** Für die Werkbank: das Ergebnis mit Titeln der Post, die die Person lesen darf. */
export type DiagnoseAnzeige = DiagnoseErgebnis & { titel: Record<string, string> };

/** Jahr aus einem Datum im Brief („2019-04-01“) – nur plausible Jahre. */
function jahrVon(wert: unknown): number | null {
  const m = typeof wert === 'string' ? /^(\d{4})-\d{2}-\d{2}/.exec(wert) : null;
  const j = m ? Number(m[1]) : NaN;
  return j >= 1900 && j <= new Date().getFullYear() + 1 ? j : null;
}

/** Was über den Absender gespeichert ist (Erkennung der Post, #336); ohne gespeicherte Erkennung „offen“. */
function absenderVon(e: PostErkennung | undefined): AbsenderStand {
  if (!e) return 'offen';
  if (e.eindeutig) return 'bekannt';
  if (e.absender?.length) return 'mehrdeutig';
  return e.briefkopf ? 'neu' : 'keiner';
}

/**
 * Passende Mappentypen aus nicht installierten Paketen: Der Name steht als Überschrift im Dokument, oder viele Angaben
 * aus „Woran man ihn erkennt“ stehen darin (dieselben Regeln wie für installierte Typen, #1673/#1793).
 */
export function katalogTreffer(text: string, typen: readonly KatalogTyp[], schwelle: number): DiagnoseFall['katalog'] {
  if (!typen.length || !text.trim()) return [];
  const id = (k: KatalogTyp) => `${k.paket}\u0000${k.schluessel}`;
  const kopf = typAusText(
    text,
    typen.map((k) => ({ id: id(k), name: k.name })),
  );
  const nennt = nenntSichPruefer(text);
  // Einmal je Post klein schreiben statt je Katalog-Typ (erkennbarImText schreibt selbst noch einmal klein – dann ohne Änderung).
  const klein = text.toLocaleLowerCase('de-DE');
  const aus: DiagnoseFall['katalog'] = [];
  for (const k of typen) {
    const er = k.erkennbarAn ? erkennbarImText(k.erkennbarAn, klein, nennt) : null;
    const s = Math.max(kopf?.typId === id(k) ? KATALOG_KOPF : 0, er ? erkennbarSicherheit(er.gefunden, er.von, er.dokumentart) : 0);
    if (s >= schwelle) aus.push({ paket: k.paket, typ: k.schluessel, name: k.name, sicherheit: s });
  }
  return aus.sort((a, b) => b.sicherheit - a.sicherheit);
}

/** Was die Diagnose aus der gespeicherten Erkennung der Post liest: Absender, direkt gefundene Mappe. */
function ausErkennung(pe: PostErkennung | undefined) {
  return {
    absender: absenderVon(pe),
    direktesZiel: !!pe?.ziele?.some((x) => x.direkt),
  };
}

/** Typen von „Wohin gehört das?“ mit den Gegenanzeichen, die hier zählen: noch keine Mappe, Pflicht-Merkmal fehlt. */
function typenVon(k: Klass): DiagnoseRoh['typen'] {
  return k.typen.map((x) => {
    const g = k.gruende?.[x.typId] ?? [];
    return {
      typ: x.typId,
      sicherheit: x.sicherheit,
      ...(g.some((y) => y.art === 'ohne-beispiele') ? { ohneBeispiele: true } : {}),
      ...(g.some((y) => y.art === 'merkmal-fehlt' && y.pflicht) ? { merkmalFehlt: true } : {}),
    };
  });
}

export class PostDiagnose {
  constructor(
    private d: Pick<ErkennungDienst, 'rechtepruefung'>,
    private rechner: DiagnoseRechner,
    private repo: () => Repo,
    private einst: () => Einstellungen | undefined,
    private auftraege: () => SelbsttestAuftraege,
  ) {}

  /** Letztes Ergebnis mit Titeln – Fälle nur von Post, die die Person lesen darf (die Zahlen bleiben). */
  async letztes(z?: Zugriff): Promise<DiagnoseAnzeige | null> {
    const e = liesDiagnose(await this.einst()?.lies(DIAGNOSE_EINSTELLUNG));
    if (!e) return null;
    const ids = [...new Set(e.faelle.map((f) => f.post))];
    const [lesbar, b] = await Promise.all([this.d.rechtepruefung.lesbare(z, ids), this.repo().bezuege(ids)]);
    const titel: Record<string, string> = {};
    for (const id of ids) if (lesbar.has(id) && b.has(id)) titel[id] = b.get(id)!.titel ?? '';
    const sichtbar = e.faelle.filter((f) => f.post in titel);
    if (sichtbar.length === e.faelle.length && e.faelle.length === e.geprueft) return { ...e, titel };
    // Darf die anzeigende Person nicht alles lesen (oder fehlt Post inzwischen), zählen nur die Fälle, die sie sieht – sonst
    // verrieten Gründe, Nummernarten, Pakete und Mappentypen etwas über Post, die sie nicht lesen darf.
    const { am, von, dauerMs, katalog, schwelle, abgebrochen } = e;
    return {
      ...fasseDiagnoseZusammen(sichtbar, {
        am,
        von,
        dauerMs,
        katalog,
        schwelle,
        bestand: sichtbar.length,
        ...(abgebrochen ? { abgebrochen } : {}),
      }),
      titel,
    };
  }

  async loesche(von: string): Promise<void> {
    await this.einst()?.schreibe(DIAGNOSE_EINSTELLUNG, null);
    log.info('Neue Post – Diagnose: Ergebnis gelöscht', { von });
  }

  /** Starten; `katalog` sind die Mappentypen nicht installierter Pakete (null: Katalog nicht erreichbar). */
  async starte(z: Zugriff | undefined, von: { id: string | null; email: string }, katalog: KatalogTyp[] | null): Promise<Auftrag> {
    if (!this.einst()) throw new Fachfehler(409, t('meldungen.erkennung.selbsttest-ohne-einstellungen'));
    return this.auftraege().starte(
      'postdiagnose',
      t('meldungen.erkennung.postdiagnose-titel'),
      (fortschritt, signal) => this.lauf({ z, von, katalog }, fortschritt, signal),
      [{ key: 'post', name: t('meldungen.erkennung.postdiagnose-phase'), einheit: t('meldungen.erkennung.postdiagnose-einheit') }],
      { abbrechbar: true },
    );
  }

  /** Post in „Neue Post“: eingehend, Stand Neu, lesbar. */
  private async bestand(z?: Zugriff): Promise<Mappe[]> {
    const typ = (await this.repo().listeTypen()).find((x) => x.system === 'post');
    if (!typ) return [];
    const neu = (await this.repo().listeMappen(typ.id)).filter(
      (m) => auswahlText(m.werte.stand) === POST_STAND.neu && auswahlText(m.werte.richtung) !== POST_RICHTUNG.ausgehend,
    );
    const lesbar = await this.d.rechtepruefung.lesbare(
      z,
      neu.map((m) => m.id),
    );
    return neu.filter((m) => lesbar.has(m.id)).sort((a, b) => a.erstellt.localeCompare(b.erstellt));
  }

  private async lauf(
    o: { z?: Zugriff; von: { id: string | null; email: string }; katalog: KatalogTyp[] | null },
    fortschritt: Fortschritt,
    signal?: AbortSignal,
  ): Promise<DiagnoseErgebnis> {
    const start = Date.now();
    const liste = await this.bestand(o.z);
    const [schwelle, geburtstage] = await Promise.all([this.rechner.schwelle(), this.rechner.geburtstage()]);
    log.info('Neue Post – Diagnose gestartet', { von: o.von.email, post: liste.length, katalog: o.katalog?.length ?? null });
    const faelle: DiagnoseFall[] = [];
    let abgebrochen = false;
    fortschritt(0, liste.length);
    for (let i = 0; i < liste.length; i++) {
      if (signal?.aborted) {
        abgebrochen = true;
        break;
      }
      const post = liste[i];
      const rahmen = { jahr: null, kanal: auswahlText(post.werte.kanal) || null };
      faelle.push(
        await this.pruefe(post, schwelle, { ...o, geburtstage }).catch((x: Error) => {
          log.warn('Neue Post – Diagnose: Post nicht geprüft', { grund: x.message.slice(0, 200) });
          return fehlerFall(post.id, rahmen);
        }),
      );
      fortschritt(i + 1, liste.length);
    }
    const ergebnis = fasseDiagnoseZusammen(faelle, {
      am: new Date().toISOString(),
      von: o.von.id,
      dauerMs: Date.now() - start,
      bestand: liste.length,
      katalog: o.katalog ? 'ok' : 'fehlt',
      schwelle,
      ...(abgebrochen ? { abgebrochen: true } : {}),
    });
    await this.einst()?.schreibe(DIAGNOSE_EINSTELLUNG, ergebnis);
    // Ins Protokoll nur Zahlen.
    log.info('Neue Post – Diagnose fertig', {
      von: o.von.email,
      geprueft: ergebnis.geprueft,
      haupt: ergebnis.gruende[0]?.grund ?? null,
      abgebrochen,
      ms: ergebnis.dauerMs,
    });
    return ergebnis;
  }

  /**
   * Felder des Typs auf Platz 1 (eingebaute Erkennung): Pflichtfelder ohne Vorschlag, Vorschläge, die nicht „sicher“
   * sind. Darf die Person keine Mappe dieses Typs anlegen, zählen keine Felder.
   */
  private async felder(typId: string, ids: string[], z?: Zugriff): Promise<{ pflichtFehlt: number; felderUnsicher: number }> {
    const typ = await this.repo().holeTyp(typId);
    const v = typ
      ? await this.rechner.fuerTyp(typ.id, { dokumente: ids }, z, { eingebaut: true }).catch((x: Error) => {
          log.info('Neue Post – Diagnose: Felder nicht geprüft', { grund: x.message.slice(0, 200) });
          return null;
        })
      : null;
    if (!typ || !v) return { pflichtFehlt: 0, felderUnsicher: 0 };
    const felder = fuellfelder(typ).map((x) => x.feld);
    return {
      pflichtFehlt: felder.filter((f) => f.pflicht && !v.vorschlaege[f.key]).length,
      felderUnsicher: felder.filter((f) => v.vorschlaege[f.key] && v.vorschlaege[f.key].sicherheit !== 'hoch').length,
    };
  }

  /** Eine Post prüfen – nur lesen. */
  private async pruefe(
    post: Mappe,
    schwelle: number,
    o: { z?: Zugriff; katalog: KatalogTyp[] | null; geburtstage: ReadonlySet<string> },
  ): Promise<DiagnoseFall> {
    const repo = this.repo();
    const doks = (await repo.listeDokumente(post.id)).filter((x) => !ohneErkennung(x));
    const texte: Array<{ id: string; text: string }> = [];
    let textSchlecht = false;
    for (const x of doks.slice(0, DOKS_MAX)) {
      const text = (await repo.volltext(x.id))?.trim();
      if (!text) continue;
      texte.push({ id: x.id, text });
      textSchlecht ||= textVomScannerSchlecht(x, text);
    }
    const text = texte
      .map((x) => x.text)
      .join('\n\n')
      .slice(0, TEXT_MAX);
    // Datum und Nummern frisch aus dem Text (#2338): Die gespeicherte Erkennung kann älter sein als die Mappe einer Person,
    // deren Geburtstag dann als Briefdatum gilt. Eigene Nummern des Absenders verweisen auf keine Mappe.
    const angaben = angabenOhneBeiblaetter(text, { keineDaten: o.geburtstage });
    // Gespeicherte Erkennung der Post (#336): Absender, direkt gefundene Mappen – nur lesen, nie neu rechnen.
    const pe = ausErkennung((await repo.erkennungLies(post.id))?.ergebnis as PostErkennung | undefined);
    const rahmen = { jahr: jahrVon(angaben.datum?.wert), kanal: auswahlText(post.werte.kanal) || null };
    const leer = {
      dokumente: doks.length,
      mitText: texte.length,
      textSchlecht,
      schwelle,
      sicherAb: sicherAb(schwelle),
      typen: [],
      katalog: [],
      nummern: [],
      direktesZiel: false,
      absender: pe.absender,
      pflichtFehlt: 0,
      felderUnsicher: 0,
    };
    if (!texte.length) return fallAus(post.id, leer, rahmen);
    const ids = texte.map((x) => x.id);
    const k = await this.rechner.klassifiziere({ dokumente: ids }, o.z, { ohneNetz: true });
    const vorn = k.typen[0] && k.typen[0].sicherheit >= schwelle ? k.typen[0] : null;
    const felder = vorn ? await this.felder(vorn.typId, ids, o.z) : { pflichtFehlt: 0, felderUnsicher: 0 };
    return fallAus(
      post.id,
      {
        ...leer,
        typen: typenVon(k),
        katalog: katalogTreffer(text, o.katalog ?? [], schwelle),
        nummern: angaben.nummern.filter((n) => !n.vomAbsender).map((n) => n.label),
        direktesZiel: pe.direktesZiel,
        ...felder,
      },
      { ...rahmen, weg: vorn ? (staerksterWeg(vorn) ?? null) : null },
    );
  }
}
