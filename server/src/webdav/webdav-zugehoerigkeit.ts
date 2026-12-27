/**
 * WebDAV-Laufwerk „Nach Zugehörigkeit“ (#2576, Teil von `Webdav`): `Ablage/` wie eine gewachsene Ordnerstruktur.
 *
 *   Ablage/<Mappentyp>/<Mappe>/                       nur Mappen, die zu keiner anderen gehören
 *     <Datei>                                         bei nur einem Dokumentenregister direkt in der Mappe,
 *     <Register>/<Datei>                              sonst je Register ein Ordner
 *     <Verknüpfungsregister>/<zugehörige Mappe>/…     was zu ihr gehört, liegt in ihr – immer weiter hinein
 *     Verknüpft/<Mappe>                               alles andere: unter Windows eine Verknüpfung auf ihren Ordner,
 *                                                     sonst wie im Aufbau „Ansichten“ eine Ebene Ordner
 *
 * Jede Mappe hat so mindestens einen Ordner. Gehört sie zu mehreren, steht sie in jeder; Verknüpfungen zeigen auf den ersten.
 * Gehören sich Mappen im Kreis, stehen sie oben, und der Weg endet, bevor sich eine Mappe wiederholt.
 */
import { createHash } from 'node:crypto';
import { type Mappentyp, type Register } from '../../../shared/src/model';
import { registerName, typMehrzahl, typName } from '../../../shared/src/beschriftung';
import { istTeiltyp } from '../../../shared/src/teile';
import type { Zugehoerig } from '../berechtigungen/berechtigungen.dienst';
import { t } from '../sprache/sprache';
import { WebdavBasis } from './webdav-basis';
import { ABLAGE, eindeutig, kurzId, MAX_EBENEN, ordnername, VERKNUEPFT, WEBDAV_PFAD } from './webdav-baum';
import { type Bau, type Ctx, type Kind, type Knoten, log, MAX_EINTRAEGE } from './webdav-hilfen';
import { MAX_PFAD, verknuepfungsdatei } from './webdav-lnk';

const vergleiche = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true });
const dokumentregister = (typ: Mappentyp | undefined): Register[] => (typ?.register ?? []).filter((r) => r.art === 'dokumente');

/** Ordner nach Zugehörigkeit und Windows-Verknüpfungen. */
export abstract class WebdavZugehoerigkeit extends WebdavBasis {
  /** Inhalt eines Ordners (webdav-ordner.ts) – hier gebraucht, um den Ort einer Mappe zu finden. */
  protected abstract kinder(k: Knoten, ctx: Ctx): Promise<Kind[]>;

  /** Unterordner eines Knotens in diesem Aufbau; null = der Knoten gehört nicht dazu. */
  protected async kinderNachZugehoerigkeit(k: Knoten, ctx: Ctx): Promise<Kind[] | null> {
    if (k.art === 'ablage') return ctx.e.aufbau === 'zugehoerigkeit' ? this.typordner(ctx) : null;
    if (k.art === 'typ') return this.oberste(k.typ, ctx);
    if (k.art === 'gruppe') return this.gruppe(k.mappen, k.bau, ctx);
    if (k.art === 'mappe' && k.bau) return this.mappenordner(k.id, k.bau, ctx);
    if (k.art === 'verknuepft' && k.bau) return this.verknuepfte(k.id, k.bau, ctx);
    return null;
  }

  /** Was PROPFIND davon zeigt: Mappentypen ohne Mappe und Verknüpfungen ohne erreichbares Ziel fallen weg. */
  protected async gezeigt(k: Knoten, kinder: Kind[], ctx: Ctx): Promise<Kind[]> {
    if (k.art === 'ablage' && ctx.e.aufbau === 'zugehoerigkeit') {
      const ids = kinder.flatMap((x) => (x.k.art === 'typ' ? [x.k.typ.id] : []));
      const da = await this.d.dienst.berechtigungen.laufwerkTypen(ids, ctx.z);
      return kinder.filter((x) => x.k.art === 'typ' && da.has(x.k.typ.id));
    }
    if (k.art !== 'verknuepft') return kinder;
    const erg: Kind[] = [];
    for (const x of kinder) if (x.k.art !== 'verweis' || (await this.verknuepfung(x.k.id, ctx))) erg.push(x);
    return erg;
  }

  /* ---------- Ordner ---------- */

  /** Bekommen Mappen dieses Typs einen Ordner? Nicht Benutzer und Rollen; Teile (Rechnungsposition …) nur mit Dokumenten. */
  private hatOrdner(typId: string, ctx: Ctx): boolean {
    const typ = ctx.z.typen.get(typId);
    if (!typ || typ.system === 'benutzer' || typ.system === 'rolle') return false;
    return !istTeiltyp(typ) || dokumentregister(typ).length > 0;
  }

  private typordner(ctx: Ctx): Kind[] {
    const typen = [...ctx.z.typen.values()]
      .filter((x) => this.hatOrdner(x.id, ctx))
      .map((typ) => ({ typ, name: ordnername(typMehrzahl(typ) || typName(typ)) }))
      .sort((a, b) => vergleiche(a.name, b.name) || a.typ.id.localeCompare(b.typ.id));
    const namen = eindeutig(typen.map((x) => ({ name: x.name, kurz: kurzId(x.typ.id) })));
    return typen.map((x, i) => ({ name: namen[i], k: { art: 'typ', typ: x.typ } }));
  }

  private async oberste(typ: Mappentyp, ctx: Ctx): Promise<Kind[]> {
    const mappen = await this.d.dienst.berechtigungen.laufwerkOberste(typ.id, ctx.z, MAX_EINTRAEGE + 1);
    if (mappen.length > MAX_EINTRAEGE) {
      mappen.length = MAX_EINTRAEGE;
      log.debug('WebDAV: Ordner eines Mappentyps gekürzt', { typ: typ.name, gezeigt: MAX_EINTRAEGE });
    }
    return this.mappen(
      mappen.map((m) => ({ ...m, name: m.titel, typId: typ.id })),
      [],
      ctx,
    );
  }

  private mappen(
    liste: Array<{ id: string; typId: string; name: string; geaendert?: string; erstellt?: string }>,
    weg: string[],
    ctx: Ctx,
  ): Kind[] {
    const sortiert = [...liste].sort((a, b) => vergleiche(a.name, b.name) || a.id.localeCompare(b.id));
    const namen = eindeutig(sortiert.map((m) => ({ name: ordnername(m.name), kurz: kurzId(m.id) })));
    return sortiert.map((m, i) => {
      const register = dokumentregister(ctx.z.typen.get(m.typId));
      const bau: Bau = { weg: [...weg, m.id], ...(register.length === 1 ? { register: register[0] } : {}) };
      return { name: namen[i], k: { art: 'mappe', id: m.id, tiefe: 0, geaendert: m.geaendert, erstellt: m.erstellt, bau } };
    });
  }

  private gruppe(mappen: Zugehoerig[], bau: Bau, ctx: Ctx): Kind[] {
    return this.mappen(mappen, bau.weg, ctx);
  }

  private zugehoerige(id: string, ctx: Ctx): Promise<Zugehoerig[]> {
    let p = ctx.zugehoerige.get(id);
    if (!p) {
      p = this.mappe(id, ctx)
        .then((m) => this.d.dienst.berechtigungen.laufwerkZugehoerige(m, ctx.z))
        .then((l) => l.filter((x) => this.hatOrdner(x.typId, ctx)));
      ctx.zugehoerige.set(id, p);
    }
    return p;
  }

  /** Ordner in einer Mappe: Register (wenn es mehrere sind), was zu ihr gehört, „Verknüpft“. Dokumente kommen dazu. */
  private async mappenordner(id: string, bau: Bau, ctx: Ctx): Promise<Kind[]> {
    const m = await this.mappe(id, ctx);
    const teile: Array<{ name: string; k: Knoten }> = [];
    if (!bau.register)
      for (const r of dokumentregister(m.typ)) teile.push({ name: r.name, k: { art: 'register', mappeId: id, register: r } });
    if (bau.weg.length < MAX_EBENEN) {
      const gruppen = new Map<string, Zugehoerig[]>();
      for (const x of await this.zugehoerige(id, ctx)) {
        if (bau.weg.includes(x.id)) continue;
        const name = this.gruppenname(m.typ, x, ctx);
        gruppen.set(name, [...(gruppen.get(name) ?? []), x]);
      }
      for (const [name, mappen] of gruppen) teile.push({ name, k: { art: 'gruppe', id, mappen, bau } });
    }
    const mitVerknuepft = (await this.andere(id, bau, ctx)).length > 0;
    const namen = eindeutig(
      teile.map((x) => ({ name: ordnername(x.name) })),
      mitVerknuepft ? [VERKNUEPFT] : [],
    );
    const erg: Kind[] = teile.map((x, i) => ({ name: namen[i], k: x.k }));
    if (mitVerknuepft) erg.push({ name: VERKNUEPFT, k: { art: 'verknuepft', id, bau } });
    return erg;
  }

  /** Wie das Verknüpfungsregister heißt, das diese Mappen in Ablago zeigt; ohne eines der Mappentyp in der Mehrzahl. */
  private gruppenname(typ: Mappentyp | undefined, x: Zugehoerig, ctx: Ctx): string {
    const r = (typ?.register ?? []).find((y) => y.quellen?.some((q) => q.typId === x.typId && q.feldKey === x.feldKey));
    if (r) return registerName(r);
    const kind = ctx.z.typen.get(x.typId)!;
    return typMehrzahl(kind) || typName(kind);
  }

  /** Verknüpfte Mappen, die nicht schon als Ordner auf dem Weg hierher oder in dieser Mappe stehen. */
  private async andere(id: string, bau: Bau, ctx: Ctx) {
    const drin = new Set([...bau.weg, ...(await this.zugehoerige(id, ctx)).map((x) => x.id)]);
    return (await this.mappe(id, ctx)).verknuepft.filter((v) => !drin.has(v.id) && this.hatOrdner(v.typId, ctx));
  }

  private async verknuepfte(id: string, bau: Bau, ctx: Ctx): Promise<Kind[]> {
    const liste = (await this.andere(id, bau, ctx))
      .map((v) => ({ id: v.id, name: ordnername(v.titel || t('meldungen.webdav.ohne-titel')) }))
      .sort((a, b) => vergleiche(a.name, b.name) || a.id.localeCompare(b.id));
    const windows = ctx.freigabe !== null;
    const namen = eindeutig(liste.map((v) => ({ name: windows ? `${v.name}.lnk` : v.name, kurz: kurzId(v.id), datei: windows })));
    return liste.map((v, i) => ({ name: namen[i], k: windows ? { art: 'verweis', id: v.id } : { art: 'mappe', id: v.id, tiefe: 1 } }));
  }

  /* ---------- Verknüpfungen ---------- */

  /** Windows-Verknüpfung auf den Ordner dieser Mappe; null = kein Ordner, oder der Pfad ist für Windows zu lang. */
  protected async verknuepfung(id: string, ctx: Ctx) {
    const ort = ctx.freigabe === null ? null : await this.ortDer(id, ctx);
    if (!ort) return null;
    const ordner = [WEBDAV_PFAD.slice(1), ...ort];
    if (`${ctx.freigabe}\\${ordner.join('\\')}`.length > MAX_PFAD) {
      log.debug('WebDAV: Verknüpfung weggelassen, Pfad zu lang für Windows', { mappe: id });
      return null;
    }
    const inhalt = verknuepfungsdatei(ctx.freigabe!, ordner);
    return {
      inhalt,
      mime: 'application/x-ms-shortcut',
      etag: `"${createHash('sha256').update(inhalt).digest('hex').slice(0, 32)}"`,
      geaendert: (await this.mappe(id, ctx)).mappe.geaendert,
    };
  }

  /** Pfad zum Ordner einer Mappe: erst über das jeweils erste Übergeordnete hinauf, dann mit den Namen der Ordner hinunter. */
  private async ortDer(id: string, ctx: Ctx): Promise<string[] | null> {
    const weg = [id];
    for (;;) {
      const naechste = (await this.mappe(weg[0], ctx)).ueber.find((x) => !weg.includes(x));
      if (!naechste) break;
      weg.unshift(naechste);
      if (weg.length > MAX_EBENEN) return null;
    }
    const typId = (await this.mappe(weg[0], ctx)).mappe.typId;
    const typ = this.typordner(ctx).find((x) => x.k.art === 'typ' && x.k.typ.id === typId);
    if (!typ) return null;
    const pfad = [ABLAGE, typ.name];
    let ordner = await this.gemerkt(typId, typ.k, ctx);
    for (const [i, x] of weg.entries()) {
      const mappe = ordner.find((y) => y.k.art === 'mappe' && y.k.id === x);
      if (!mappe) return null;
      pfad.push(mappe.name);
      const kind = weg[i + 1];
      if (!kind) break;
      const gruppe = (await this.gemerkt(weg.slice(0, i + 1).join('/'), mappe.k, ctx)).find(
        (y) => y.k.art === 'gruppe' && y.k.mappen.some((z) => z.id === kind),
      );
      if (!gruppe) return null;
      pfad.push(gruppe.name);
      ordner = await this.kinder(gruppe.k, ctx);
    }
    return pfad;
  }

  /** Inhalt eines Ordners, einmal je Anfrage – viele Verknüpfungen teilen sich den oberen Teil ihres Wegs. */
  private gemerkt(schluessel: string, k: Knoten, ctx: Ctx): Promise<Kind[]> {
    let p = ctx.plaetze.get(schluessel);
    if (!p) {
      p = this.kinder(k, ctx);
      ctx.plaetze.set(schluessel, p);
    }
    return p;
  }
}
