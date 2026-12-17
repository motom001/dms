/**
 * Hochlade-Links (#2004, „Dokumente anfordern“): Wer einen Link bekommt, lädt ohne Konto Dateien hoch; sie landen als
 * Neue Post bei der gewählten Person. Schicht 3 – bekommt den Kern, Post, Dokumente und Rechteprüfung; über den
 * Anschluss Kurzzustand und Konten, über `verbinde` den Namen der Ablage.
 *
 * Regeln (Durchsicht Sicherheit, „prüfen: Sicherheit“):
 * - **Schlüssel:** 256 Bit Zufall im Fragment der Adresse (`/hochladen#…`, nie in Zugriffsprotokoll oder Referer); in
 *   der Datenbank nur sein SHA-256. Ein Passwort nur als scrypt-Hash, geprüft mit `pruefePasswort` (gleiche Zeit).
 * - **Keine Aufzählung:** unbekannt, abgelaufen, widerrufen, voll, anlegende Person nicht mehr aktiv – dieselbe Antwort
 *   (404, `ungueltig`). Erst ein gültiger Link fragt nach dem Passwort.
 * - **Bremsen:** Fehlversuche je IP-Bereich (eigener Zähler, getrennt vom Anmeldeschutz), falsche Passwörter je Link,
 *   Dateien je IP-Bereich und Stunde und über alle Links je Stunde – alle atomar im Kurzzustand, für alle Prozesse.
 * - **Höchstzahl atomar:** Jede Datei belegt vorab einen Platz (`belegeHochladeLink`: Ablauf, Widerruf und Höchstzahl
 *   in einer Anweisung); scheitert das Hochladen, gibt sie ihn zurück.
 * - **Zweistufig:** Erst Schlüssel (und Passwort) prüfen, dann gibt es ein Ticket (60 Minuten, nur sein Hash im
 *   Kurzzustand). Das Hochladen prüft Ticket, Link und Grenzen, **bevor** der Körper gelesen wird (`vorab`).
 * - **Nichts aus der Ablage:** Die Seite bekommt nur den Namen der Ablage, Titel und Text des Links und die Grenzen.
 * - **Wie normales Hochladen:** dieselbe Größe (`MAX_DATEIGROESSE`) und Prüfung (`ladeHoch`); angezeigt im Browser wird
 *   nur, was am Inhalt als PDF oder Bild erkannt ist.
 * - **Protokoll:** Jedes Hochladen steht im Protokoll (Modul ablage, IP gekürzt) und in der Historie der Post.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { hashePasswort, hasheSchluessel, neuerSchluessel, pruefePasswort } from '../anmeldung/passwort';
import { AbrufBremse, ipBereich, kuerzeIp } from '../datenschutz/abruf';
import type { DokumenteDienst } from '../dokumente';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern, Zugriff } from '../kern';
import { protokoll } from '../protokoll/protokoll';
import type { HochladeLinkIntern } from '../repo';
import { t } from '../sprache/sprache';
import { hashe, type Kurzzustand } from '../zwischenspeicher/kurzzustand';
import type { ZugriffDienst } from '../zugriff';
import {
  einzeilig,
  HOCHLADELINK_NAME_MAX,
  HOCHLADELINK_PASSWORT_MAX,
  HOCHLADELINK_SCHLUESSEL,
  HOCHLADELINKS_MAX,
  hochladeLinkStand,
  pruefeHochladeLink,
  type HochladeLink,
  type HochladeSeite,
} from '../../../shared/src/hochladelinks';
import { auswahlText, type Benutzer, MAX_DATEIGROESSE, POST_KANAL, POST_STAND } from '../../../shared/src/model';
import type { PostDienst } from './post.dienst';

const log = protokoll.modul('ablage');

/** Kurzzustand: Tickets nach geprüftem Link, falsche Passwörter je Link, Dateien je IP-Bereich und über alle Links. */
const TICKET = 'hochladen-ticket';
const PASSWORT = 'hochladen-passwort';
const DATEIEN_IP = 'hochladen-ip';
const DATEIEN_ALLE = 'hochladen-alle';
const FEHLER = 'hochladen-fehler';
/** So lange gilt ein Ticket nach dem Öffnen der Seite (danach öffnet die Seite den Link still neu). */
const HOCHLADEN_TICKET_MS = 60 * 60_000;
const STUNDE_MS = 60 * 60_000;
/** Fehlversuche (unbekannter Link, falsches Passwort) je IP-Bereich, bevor er 15 Minuten gesperrt ist. */
export const HOCHLADEN_FEHLER_MAX = 10;
/** Falsche Passwörter je Link und Stunde, über alle Adressen – danach prüft der Link eine Stunde lang keins mehr. */
const HOCHLADEN_PASSWORT_MAX = 20;
/** Dateien je IP-Bereich und Stunde, über alle Links. */
export const HOCHLADEN_DATEIEN_JE_IP = 60;
/** Dateien je Stunde über alle Links der Ablage (Schutz gegen Überlastung, auch von vielen Adressen aus). */
const HOCHLADEN_DATEIEN_JE_STUNDE = 300;

/** Die Teile, die die Hochlade-Links rufen. */
export interface HochladeLinksTeile {
  post: Pick<PostDienst, 'legePostAn' | 'darfAnlegen'>;
  dokumente: Pick<DokumenteDienst, 'ladeHoch'>;
  rechte: Pick<ZugriffDienst, 'lesbare'>;
}

export interface HochladeLinksAnschluss {
  kurzzustand(): Kurzzustand;
  /** Alle Konten (Konten-Haken des Dienstes); ohne Konten gilt kein Link. */
  benutzer(): Promise<Benutzer[]>;
}

/** Was der Start verbindet: der Name der Ablage für die Hochladeseite. */
export interface HochladeLinksVerbindung {
  ablageName(): Promise<string>;
}

/** Wer handelt: die angemeldete Person. */
export interface Anfordernde {
  id: string;
  name: string;
}

/** Wert eines Tickets im Kurzzustand. */
interface TicketWert {
  link: string;
  /** Die Post dieses Besuchs – die nächsten Dateien kommen dazu, solange sie neu ist. */
  post: string | null;
}

const ungueltig = () => new Fachfehler(404, t('meldungen.hochladelinks.ungueltig'));
const zuviele = () => new Fachfehler(429, t('meldungen.hochladelinks.zuviele'), { retryAfter: 60 });

export class HochladeLinksDienst {
  private verbindung: HochladeLinksVerbindung | null = null;
  private bremseIntern?: AbrufBremse;

  constructor(
    private readonly kern: Kern,
    private readonly teile: HochladeLinksTeile,
    private readonly anschluss: HochladeLinksAnschluss,
  ) {}

  /** Name der Ablage verbinden (Start). */
  verbinde(v: HochladeLinksVerbindung) {
    this.verbindung = v;
  }

  private get repo() {
    return this.kern.repo;
  }
  private get zustand() {
    return this.anschluss.kurzzustand();
  }
  /** Fehlversuche je IP-Bereich – eigener Zähler, getrennt vom Anmeldeschutz und von der Abrufseite. */
  private get bremse() {
    return (this.bremseIntern ??= new AbrufBremse({
      art: FEHLER,
      fehlerMax: HOCHLADEN_FEHLER_MAX,
      sperreMs: 15 * 60_000,
      zustand: this.zustand,
    }));
  }

  /** Eine aktive Person (kein Paket, kein Systemkonto) – oder null. */
  private async person(id: string): Promise<Benutzer | null> {
    const b = (await this.anschluss.benutzer()).find((x) => x.id === id);
    return b && b.aktiv && !b.art ? b : null;
  }

  private sicht(l: HochladeLinkIntern): HochladeLink {
    const { schluessel: _s, passwort, ...rest } = l;
    return { ...rest, passwort: !!passwort, stand: hochladeLinkStand(l) };
  }

  /* ---------- Für die anlegende Person ---------- */

  /** Die eigenen Links, neuester zuerst. */
  async liste(ich: Anfordernde): Promise<HochladeLink[]> {
    return (await this.repo.hochladeLinks({ erstelltVon: ich.id })).map((l) => this.sicht(l));
  }

  /**
   * Neuer Link. Der Schlüssel steht nur in dieser Antwort im Klartext. Wer ihn anlegt, muss Post für die gewählte
   * Person anlegen dürfen und ihre Benutzer-Mappe lesen können (wie die Auswahl der Personen).
   */
  async anlegen(e: unknown, ich: Anfordernde, z: Zugriff): Promise<{ link: HochladeLink; schluessel: string }> {
    const { wert, fehler } = pruefeHochladeLink(e);
    if (fehler.length)
      throw new Fachfehler(422, fehler.map((f) => t.frei(`meldungen.hochladelinks.${f}`)).join(' '), {
        gruende: fehler.map((f) => t.frei(`meldungen.hochladelinks.${f}`)),
      });
    if (!(await this.person(ich.id))) throw new Fachfehler(403, t('meldungen.hochladelinks.nur-personen'));
    const an = await this.person(wert.an);
    if (!an || !(await this.teile.rechte.lesbare(z, [an.id])).has(an.id))
      throw new Fachfehler(422, t('meldungen.hochladelinks.an-unbekannt'));
    if (!(await this.teile.post.darfAnlegen(z, an.id))) throw new Fachfehler(403, t('meldungen.hochladelinks.kein-recht'));
    const schluessel = neuerSchluessel();
    const jetzt = new Date();
    const l: HochladeLinkIntern = {
      id: randomUUID(),
      titel: wert.titel,
      text: wert.text,
      an: an.id,
      schluessel: hasheSchluessel(schluessel),
      passwort: wert.passwort ? await hashePasswort(wert.passwort) : null,
      erstellt: jetzt.toISOString(),
      erstelltVon: ich.id,
      ablauf: new Date(jetzt.getTime() + wert.tage * 24 * 3600_000).toISOString(),
      maxDateien: wert.maxDateien,
      dateien: 0,
      zuletzt: null,
      widerrufen: null,
    };
    if (!(await this.repo.legeHochladeLinkAn(l, HOCHLADELINKS_MAX)))
      throw new Fachfehler(409, t('meldungen.hochladelinks.max', { max: HOCHLADELINKS_MAX }));
    log.info('Hochlade-Link angelegt', {
      link: l.id,
      an: an.id,
      bis: l.ablauf,
      dateien: l.maxDateien,
      passwort: !!l.passwort,
      von: ich.id,
    });
    return { link: this.sicht(l), schluessel };
  }

  /** Widerrufen – nur die eigenen; ein fremder Link gilt als unbekannt. */
  async widerrufen(id: string, ich: Anfordernde): Promise<HochladeLink> {
    const [l] = await this.repo.hochladeLinks({ id });
    if (!l || l.erstelltVon !== ich.id) throw new Fachfehler(404, t('meldungen.hochladelinks.unbekannt'));
    if (await this.repo.widerrufeHochladeLink(id)) log.info('Hochlade-Link widerrufen', { link: id, von: ich.id });
    const [neu] = await this.repo.hochladeLinks({ id });
    return this.sicht(neu ?? l);
  }

  /* ---------- Öffentlich: die Hochladeseite ---------- */

  /** Ein gültiger Link zum Schlüssel – sonst null (unbekannt, abgelaufen, widerrufen, voll, Person nicht mehr aktiv). */
  private async gueltigerLink(schluessel: unknown): Promise<HochladeLinkIntern | null> {
    const s = typeof schluessel === 'string' && HOCHLADELINK_SCHLUESSEL.test(schluessel) ? schluessel : null;
    const l = s ? await this.repo.hochladeLinkPerSchluessel(hasheSchluessel(s)) : undefined;
    return l ? this.nochGueltig(l) : null;
  }

  private async nochGueltig(l: HochladeLinkIntern): Promise<HochladeLinkIntern | null> {
    if (hochladeLinkStand(l) !== 'aktiv') return null;
    // Wer den Link angelegt hat, muss noch dabei sein (deaktiviert oder gelöscht: Der Link gilt nicht mehr).
    if (!(await this.person(l.erstelltVon))) return null;
    return l;
  }

  /**
   * Link öffnen (POST, Schlüssel und wahlweise Passwort im Körper). Gültig: was die Seite zeigen darf und ein Ticket
   * fürs Hochladen. Ein Passwort prüft erst ein gültiger Link; falsche zählen je IP-Bereich und je Link.
   */
  async oeffne(eingabe: unknown, ip: string): Promise<{ seite: HochladeSeite; ticket: string }> {
    const o = (eingabe && typeof eingabe === 'object' ? eingabe : {}) as Record<string, unknown>;
    const bereich = ipBereich(ip);
    // Vorab als Fehlversuch gezählt (#956): Auch gleichzeitige Anfragen kommen nicht an der Grenze vorbei.
    const v = await this.bremse.versuch(bereich);
    if (!v) throw zuviele();
    const l = await this.gueltigerLink(o.schluessel);
    if (!l) {
      log.warn('Hochlade-Link: unbekannt oder ungültig', { ip: kuerzeIp(ip) });
      throw ungueltig();
    }
    if (l.passwort) {
      const passwort = typeof o.passwort === 'string' ? o.passwort.slice(0, HOCHLADELINK_PASSWORT_MAX) : '';
      if (!passwort) {
        await v.zurueck();
        throw new Fachfehler(401, t('meldungen.hochladelinks.passwort-noetig'), { passwort: true });
      }
      // Je Link begrenzt (verteiltes Raten von vielen Adressen); über der Grenze wird gar nicht erst gerechnet.
      const { anzahl } = await this.zustand.zaehle(PASSWORT, l.id, STUNDE_MS);
      if (anzahl > HOCHLADEN_PASSWORT_MAX) {
        log.warn('Hochlade-Link: zu viele falsche Passwörter', { link: l.id, ip: kuerzeIp(ip) });
        throw zuviele();
      }
      if (!(await pruefePasswort(passwort, l.passwort))) {
        log.warn('Hochlade-Link: falsches Passwort', { link: l.id, ip: kuerzeIp(ip) });
        throw new Fachfehler(401, t('meldungen.hochladelinks.passwort-falsch'), { passwort: true, falsch: true });
      }
      await this.zustand.erhoehe(PASSWORT, l.id, -1);
    }
    await v.zurueck();
    const ticket = randomBytes(32).toString('base64url');
    await this.zustand.setze(TICKET, hashe(ticket), { link: l.id, post: null } satisfies TicketWert, Date.now() + HOCHLADEN_TICKET_MS);
    return {
      ticket,
      seite: {
        ablage: einzeilig((await this.verbindung?.ablageName().catch(() => '')) ?? '', 80),
        titel: l.titel,
        text: l.text,
        rest: Math.max(0, l.maxDateien - l.dateien),
        bis: l.ablauf,
        maxGroesse: MAX_DATEIGROESSE,
      },
    };
  }

  /** Ticket einlösen (bleibt gültig bis zu seinem Ablauf); null = unbekannt oder abgelaufen. */
  private async ticket(ticket: unknown): Promise<{ hash: string; wert: TicketWert; bis: number | null } | null> {
    if (typeof ticket !== 'string' || !HOCHLADELINK_SCHLUESSEL.test(ticket)) return null;
    const hash = hashe(ticket);
    const e = await this.zustand.lies(TICKET, hash);
    const w = e?.wert as Partial<TicketWert> | undefined;
    return e && typeof w?.link === 'string'
      ? { hash, wert: { link: w.link, post: typeof w.post === 'string' ? w.post : null }, bis: e.bis }
      : null;
  }

  /**
   * Vor dem Lesen des Körpers (bis 100 MB): Ticket, Link und Grenzen. Zählt die Datei je IP-Bereich und über alle
   * Links – auch wenn sie danach scheitert (Schutz gegen Überlastung).
   */
  async vorab(ticketText: unknown, ip: string): Promise<void> {
    const tk = await this.ticket(ticketText);
    if (!tk) throw new Fachfehler(401, t('meldungen.hochladelinks.ticket'), { ticket: true });
    const [l] = await this.repo.hochladeLinks({ id: tk.wert.link });
    if (!l || !(await this.nochGueltig(l))) throw ungueltig();
    const ip1 = await this.zustand.zaehle(DATEIEN_IP, ipBereich(ip), STUNDE_MS);
    const alle = await this.zustand.zaehle(DATEIEN_ALLE, 'alle', STUNDE_MS);
    if (ip1.anzahl > HOCHLADEN_DATEIEN_JE_IP || alle.anzahl > HOCHLADEN_DATEIEN_JE_STUNDE) {
      log.warn('Hochlade-Link: Grenze der Dateien je Stunde erreicht', { link: l.id, ip: kuerzeIp(ip), alle: alle.anzahl });
      throw zuviele();
    }
  }

  /**
   * Eine Datei hochladen: Platz belegen (atomar), dann in die Post dieses Besuchs (beim ersten Mal neu angelegt, „an“
   * die gewählte Person) – wie das normale Hochladen, mit der Herkunft „über einen Hochlade-Link“.
   */
  async hochladen(ticketText: unknown, inhalt: unknown, e: { name?: string; von?: string }, ip: string): Promise<{ rest: number }> {
    // Ticket, Link und Person noch einmal: Der Körper ist inzwischen da, seitdem kann der Link widerrufen sein.
    const tk = await this.ticket(ticketText);
    if (!tk) throw new Fachfehler(401, t('meldungen.hochladelinks.ticket'), { ticket: true });
    const [l] = await this.repo.hochladeLinks({ id: tk.wert.link });
    const anlegende = l ? await this.person(l.erstelltVon) : null;
    if (!l || !anlegende) throw ungueltig();
    const nr = await this.repo.belegeHochladeLink(l.id);
    if (nr === null) throw ungueltig();
    const name = einzeilig(e.name, 200) || t('meldungen.hochladelinks.datei');
    const von = einzeilig(e.von, HOCHLADELINK_NAME_MAX);
    let postId: string;
    try {
      const postTyp = (await this.kern.system()).post;
      const register = postTyp.register.find((r) => r.art === 'dokumente')?.key;
      postId = (await this.offenePost(tk.wert.post, postTyp.id)) ?? '';
      if (!postId) {
        // Die gewählte Person ist nicht mehr aktiv: Die Post geht an die anlegende.
        const an = (await this.person(l.an)) ? l.an : l.erstelltVon;
        const post = await this.teile.post.legePostAn(
          { betreff: l.titel, an, ...(von ? { von } : {}) },
          { id: null, name: t('meldungen.hochladelinks.system') },
          undefined,
          POST_KANAL.hochgeladen,
          { text: t('meldungen.hochladelinks.herkunft', { titel: l.titel, wer: anlegende.name || anlegende.email }), link: l.id },
        );
        postId = post.id;
        await this.zustand.setze(TICKET, tk.hash, { link: l.id, post: postId } satisfies TicketWert, tk.bis);
      }
      await this.teile.dokumente.ladeHoch(postId, { register, name, herkunft: 'link', eingang: { fuer: l.an } }, inhalt, null);
    } catch (x) {
      await this.repo.gibHochladeLinkFrei(l.id);
      log.warn('Hochlade-Link: Datei nicht übernommen', { link: l.id, ip: kuerzeIp(ip), fehler: (x as Error).message });
      throw x;
    }
    log.info('Über Hochlade-Link hochgeladen', { link: l.id, mappe: postId, datei: name, nr, ip: kuerzeIp(ip) });
    return { rest: Math.max(0, l.maxDateien - nr) };
  }

  /** Die Post dieses Besuchs, solange es sie gibt und sie neue, eingehende Post ist – sonst null. */
  private async offenePost(id: string | null, postTypId: string): Promise<string | null> {
    if (!id) return null;
    const m = await this.repo.holeMappe(id);
    return m && m.typId === postTypId && auswahlText(m.werte.stand) === POST_STAND.neu ? m.id : null;
  }
}
