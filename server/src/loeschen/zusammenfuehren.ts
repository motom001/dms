/**
 * Doppelte Mappen zusammenführen (#1554): zwei Mappen desselben Typs – meist Organisationen oder Personen, die beim
 * Zuordnen neuer Post schnell ein zweites Mal angelegt wurden – werden zu einer. Die eine bleibt, die andere geht in
 * den Papierkorb (wiederherstellbar).
 *
 * - **Vorschau:** Felder mit verschiedenen Werten, Dokumente, Notizen, Aufgaben und Verweise anderer Mappen.
 * - **Felder:** je Feld mit verschiedenen Werten wählt man, welcher bleibt. Geändert wird die bleibende Mappe über
 *   `aendereMappe` – mit Prüfregeln, Historie und Automatisierungen wie von Hand. Die verworfenen Werte stehen im
 *   Eintrag „zusammengeführt“ der Historie.
 * - **Was mitgeht:** Dokumente (mit Anlagen), Notizen, offene Aufgaben und Erinnerungen. Die Historie bleibt an der
 *   Mappe im Papierkorb; an beiden steht ein Eintrag „zusammengeführt“.
 * - **Verweise:** Alle Verweise anderer Mappen zeigen danach auf die bleibende – über `aendereMappe`, also mit den
 *   Rechten der Person. Post („Zugeordnet zu“) zieht das System um. Darf die Person eine verweisende Mappe nicht ändern,
 *   lehnt Ablago das Zusammenführen ab und nennt die Anzahl.
 * - **Rechte:** beide Mappen ändern, die zweite auch löschen. Nicht für Systemtypen (Benutzer, Rollen, Post).
 *
 * Alles in einer Transaktion: Scheitert ein Schritt, bleibt alles, wie es war.
 */
import type { DokumentVersionen } from '../dokumente';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern, Zugriff } from '../kern';
import { lesbarerText, type MappenDienst, type MappenHistorie } from '../mappen';
import type { PostSystemmappen } from '../post';
import { protokoll } from '../protokoll/protokoll';
import { istUuid, type Repo, type Rueckverweis } from '../repo';
import { t } from '../sprache/sprache';
import type { ZugriffDienst } from '../zugriff';
import type { Ausloeser } from '../../../shared/src/loeschprotokoll';
import { type Feld, type Mappe, type Mappentyp, type Wert, type Werte } from '../../../shared/src/model';
import type { LoeschenDienst } from './loeschen.dienst';

/** Was das Zusammenführen ruft. */
export interface ZusammenfuehrenTeile {
  rechte: ZugriffDienst;
  mappen: MappenDienst;
  historie: MappenHistorie;
  versionen: DokumentVersionen;
  loeschen: LoeschenDienst;
  systemmappen: PostSystemmappen;
}

/** Ein Feld, in dem die beiden Mappen verschiedene Werte haben. */
export interface Feldunterschied {
  key: string;
  label: string;
  bleibt: Wert | null;
  geht: Wert | null;
  /** Beide Werte als Text, wie die Oberfläche sie zeigt (Verweise mit Titel). */
  bleibtText: string;
  gehtText: string;
}

export interface Zusammenfuehrvorschau {
  bleibt: { id: string; typId: string; titel: string };
  geht: { id: string; typId: string; titel: string };
  felder: Feldunterschied[];
  dokumente: number;
  notizen: number;
  aufgaben: number;
  /** Mappen, die auf die zweite verweisen und danach auf die bleibende zeigen (ohne Post). */
  verweise: number;
  /** Post, die der zweiten zugeordnet ist. */
  post: number;
  /** Verweisende Mappen, die die Person nicht ändern darf – dann geht es nicht. */
  gesperrt: number;
  /** Warum es nicht geht; fehlt = es geht. */
  grund?: string;
}

/** Felder, die sich wählen lassen: keine Systemfelder, nichts Berechnetes, keine Passwörter, keine Tabellen. */
const waehlbar = (f: Feld) => !f.system && !f.berechnetVon && f.typ !== 'passwort' && f.typ !== 'tabelle' && f.typ !== 'zusammengesetzt';

const leer = (v: Wert | undefined | null) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
const gleich = (a: Wert | undefined | null, b: Wert | undefined | null) =>
  (leer(a) && leer(b)) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const alsListe = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);

/** Der Wert eines Verweisfelds, nachdem `alt` durch `neu` ersetzt ist – ohne doppelte Einträge. */
function umgesetzt(f: Feld | undefined, wert: Wert | undefined, alt: string, neu: string): Wert {
  if (f?.mehrfach || Array.isArray(wert)) return [...new Set(alsListe(wert).map((x) => (x === alt ? neu : x)))];
  return wert === alt ? neu : (wert ?? null);
}

export class Zusammenfuehren {
  constructor(
    private readonly kern: Kern,
    private readonly teile: ZusammenfuehrenTeile,
  ) {}

  private get repo(): Repo {
    return this.kern.repo;
  }

  /** Beide Mappen mit Rechten, Typ und den Gründen, die alles aufhalten (404/403/422 als Fehler). */
  private async lage(bleibtId: string, gehtId: string, z: Zugriff) {
    // Erst das Recht an dieser Mappe (404/403 wie überall), dann die Eingabe.
    const bleibt = await this.teile.rechte.pruefeRecht(z, bleibtId, 'U');
    if (!istUuid(gehtId)) throw new Fachfehler(422, t('meldungen.zusammenfuehren.zwei-mappen'));
    if (bleibtId === gehtId) throw new Fachfehler(422, t('meldungen.zusammenfuehren.dieselbe'));
    const geht = await this.teile.rechte.pruefeRecht(z, gehtId, 'U');
    if (!(await this.teile.rechte.rechteAn(z, geht)).D) throw new Fachfehler(403, t('meldungen.zusammenfuehren.kein-loeschrecht'));
    if (bleibt.typId !== geht.typId) throw new Fachfehler(422, t('meldungen.zusammenfuehren.gleicher-typ'));
    const typ = await this.repo.holeTyp(bleibt.typId);
    if (!typ) throw new Fachfehler(500, t('meldungen.dienst.der-mappentyp-dieser-mappe'));
    if (typ.system) throw new Fachfehler(422, t('meldungen.zusammenfuehren.kein-systemtyp'));
    // Archivmodus, Aufbewahrungsfrist, nicht löschbarer Typ: dieselbe Prüfung wie beim Löschen, ohne die Verweise.
    const p = await this.teile.loeschen.loeschPruefung(geht, typ, []);
    const rueck = (await this.repo.rueckverweise(gehtId)).filter((r) => r.quelleId !== gehtId);
    const typen = await this.repo.listeTypen();
    const postTyp = typen.find((x) => x.system === 'post');
    const post = rueck.filter((r) => r.quelleTypId === postTyp?.id);
    const andere = rueck.filter((r) => r.quelleTypId !== postTyp?.id);
    const gesperrt = await this.gesperrt(z, andere);
    return { bleibt, geht, typ, grund: p.ok ? undefined : p.grund, post, andere, gesperrt, postTyp };
  }

  /** Verweisende Mappen, die die Person nicht ändern darf. */
  private async gesperrt(z: Zugriff, rueck: Rueckverweis[]): Promise<number> {
    const ids = [...new Set(rueck.map((r) => r.quelleId))];
    const mappen = await this.repo.holeMappen(ids);
    const rechte = await this.teile.rechte.rechteAnVielen(z, mappen);
    return ids.filter((id) => !rechte.get(id)?.U).length;
  }

  /** Felder mit verschiedenen Werten, beide als Text; Titel, die `z` nicht lesen darf, verborgen (#124; ohne `z` alle). */
  private async unterschiede(typ: Mappentyp, bleibt: Mappe, geht: Mappe, z?: Zugriff): Promise<Feldunterschied[]> {
    const felder = typ.felder.filter((f) => waehlbar(f) && !gleich(bleibt.werte[f.key], geht.werte[f.key]));
    const ids = felder
      .filter((f) => f.typ === 'referenz')
      .flatMap((f) => [...alsListe(bleibt.werte[f.key]), ...alsListe(geht.werte[f.key])]);
    const sicht = {
      titel: ids.length ? await this.repo.titelVon(ids) : new Map<string, string>(),
      lesbar: await this.teile.rechte.lesbare(z, ids),
      ohneTitel: (id: string) => id,
    };
    const text = (f: Feld, v: Wert | undefined) => (leer(v) ? '' : lesbarerText(f, v, sicht));
    return felder.map((f) => ({
      key: f.key,
      label: f.label,
      bleibt: bleibt.werte[f.key] ?? null,
      geht: geht.werte[f.key] ?? null,
      bleibtText: text(f, bleibt.werte[f.key]),
      gehtText: text(f, geht.werte[f.key]),
    }));
  }

  /** Was beim Zusammenführen zusammenkommt – und ob es geht. */
  async vorschau(bleibtId: string, gehtId: string, z: Zugriff): Promise<Zusammenfuehrvorschau> {
    const l = await this.lage(bleibtId, gehtId, z);
    const [dokumente, notizen, aufgaben] = await Promise.all([
      this.repo.listeDokumente(gehtId),
      this.repo.notizen(gehtId),
      this.repo.aufgabenVon(gehtId),
    ]);
    const verweise = new Set(l.andere.filter((r) => r.quelleId !== bleibtId).map((r) => r.quelleId)).size;
    return {
      bleibt: { id: l.bleibt.id, typId: l.bleibt.typId, titel: l.bleibt.titel ?? '' },
      geht: { id: l.geht.id, typId: l.geht.typId, titel: l.geht.titel ?? '' },
      felder: await this.unterschiede(l.typ, l.bleibt, l.geht, z),
      dokumente: dokumente.filter((d) => !d.anlageZu).length,
      notizen: notizen.length,
      aufgaben: aufgaben.filter((a) => !a.erledigt && a.art !== 'post').length,
      verweise,
      post: new Set(l.post.map((r) => r.quelleId)).size,
      gesperrt: l.gesperrt,
      ...(l.grund
        ? { grund: l.grund }
        : l.gesperrt
          ? { grund: t('meldungen.zusammenfuehren.verweise-gesperrt', { anzahl: l.gesperrt }) }
          : {}),
    };
  }

  /**
   * Zusammenführen. `eingabe.felder`: je Feldschlüssel `'geht'`, wenn der Wert der zweiten Mappe bleiben soll (sonst
   * bleibt der der ersten). Gibt die bleibende Mappe zurück.
   */
  async fuehreZusammen(bleibtId: string, eingabe: unknown, von: string, z: Zugriff, quelle?: Ausloeser) {
    const e = (eingabe ?? {}) as { mit?: unknown; felder?: unknown };
    const gehtId = typeof e.mit === 'string' ? e.mit : '';
    const wahl = (e.felder && typeof e.felder === 'object' ? e.felder : {}) as Record<string, unknown>;
    return this.kern.inEinemZug(async () => {
      const l = await this.lage(bleibtId, gehtId, z);
      if (l.grund) throw new Fachfehler(409, l.grund);
      if (l.gesperrt) throw new Fachfehler(403, t('meldungen.zusammenfuehren.verweise-gesperrt', { anzahl: l.gesperrt }));
      const unterschiede = await this.unterschiede(l.typ, l.bleibt, l.geht);
      const anlass = { zusammengefuehrt: gehtId };
      // 1. Felder: gewählte Werte der zweiten Mappe in die bleibende. Ein Verweis der zweiten auf die erste fiele auf sich
      //    selbst zurück – er bleibt weg.
      const werte: Werte = {};
      for (const u of unterschiede)
        if (wahl[u.key] === 'geht') {
          const f = l.typ.felder.find((x) => x.key === u.key);
          werte[u.key] = f?.typ === 'referenz' ? umgesetzt(f, u.geht ?? null, bleibtId, '') : u.geht;
          if (Array.isArray(werte[u.key])) werte[u.key] = (werte[u.key] as string[]).filter(Boolean);
          else if (werte[u.key] === '') werte[u.key] = null;
        }
      if (Object.keys(werte).length) await this.teile.mappen.aendereMappe(bleibtId, { werte }, von, z, anlass);
      // 2. Verweise anderer Mappen auf die zweite zeigen jetzt auf die bleibende – mit den Rechten der Person.
      const verweise = await this.verweiseUmziehen(l, { bleibtId, gehtId, von, z, anlass });
      // 3. Dokumente (Anlagen gehen mit ihrem Hauptdokument), Notizen, Aufgaben und Erinnerungen.
      const dokumente = await this.dokumenteUmziehen(l.typ, gehtId, bleibtId, von);
      const mit = await this.repo.uebertrageAnMappe(gehtId, bleibtId, { ohneHistorie: true });
      // 4. Historie an beiden, dann die zweite in den Papierkorb (Löschprotokoll wie beim Löschen).
      const verworfen = unterschiede
        .filter((u) => (wahl[u.key] !== 'geht' ? !leer(u.geht) : !leer(u.bleibt)))
        .map((u) => `${u.label}: ${wahl[u.key] === 'geht' ? u.bleibtText : u.gehtText}`);
      const zahlen = { dokumente, notizen: mit.notizen, aufgaben: mit.aufgaben, verweise };
      await this.teile.historie.notiere(bleibtId, von, 'zusammengefuehrt', {
        text: t('meldungen.zusammenfuehren.historie-bleibt', { titel: l.geht.titel ?? '' }),
        mit: gehtId,
        ...zahlen,
        ...(verworfen.length ? { verworfen } : {}),
      });
      await this.teile.historie.notiere(gehtId, von, 'zusammengefuehrt', {
        text: t('meldungen.zusammenfuehren.historie-geht', { titel: l.bleibt.titel ?? '' }),
        in: bleibtId,
        ...zahlen,
      });
      await this.teile.loeschen.loescheMappe(gehtId, von, z, { ausloeser: quelle, weg: 'zusammenfuehren' });
      protokoll
        .modul('ablage')
        .info('Mappen zusammengeführt', { bleibt: bleibtId, geht: gehtId, ...zahlen, felder: Object.keys(werte).length });
      return { mappe: (await this.repo.holeMappe(bleibtId))!, ...zahlen };
    });
  }

  private async verweiseUmziehen(
    l: Awaited<ReturnType<Zusammenfuehren['lage']>>,
    x: { bleibtId: string; gehtId: string; von: string; z: Zugriff; anlass: Record<string, unknown> },
  ): Promise<number> {
    const { bleibtId, gehtId, von, z, anlass } = x;
    const typen = new Map((await this.repo.listeTypen()).map((x) => [x.id, x] as const));
    // Je verweisender Mappe alle ihre Felder auf einmal – auch die bleibende selbst, falls sie auf die zweite zeigt.
    const je = new Map<string, Set<string>>();
    for (const r of l.andere) je.set(r.quelleId, (je.get(r.quelleId) ?? new Set()).add(r.feldKey));
    for (const [id, felder] of je) {
      const m = await this.repo.holeMappe(id);
      const typ = m && typen.get(m.typId);
      if (!m || !typ) continue;
      const werte: Werte = {};
      for (const k of felder) {
        const f = typ.felder.find((x) => x.key === k);
        // Zeigt die bleibende Mappe selbst auf die zweite, fiele der Verweis auf sich zurück – er entfällt.
        werte[k] = id === bleibtId ? umgesetzt(f, m.werte[k], gehtId, '') : umgesetzt(f, m.werte[k], gehtId, bleibtId);
        if (Array.isArray(werte[k])) werte[k] = (werte[k] as string[]).filter(Boolean);
        else if (werte[k] === '') werte[k] = null;
      }
      await this.teile.mappen.aendereMappe(id, { werte }, von, z, anlass);
    }
    // Post („Zugeordnet zu“) ist ein Systemfeld: Das schreibt das System.
    for (const id of new Set(l.post.map((r) => r.quelleId))) {
      const p = await this.repo.holeMappe(id);
      if (p && l.postTyp)
        await this.teile.systemmappen.schreibeSystemMappe(
          l.postTyp,
          id,
          { bezug: umgesetzt({ mehrfach: true } as Feld, p.werte.bezug, gehtId, bleibtId) },
          von,
        );
    }
    return [...je.keys()].filter((id) => id !== bleibtId).length;
  }

  /** Dokumente ins gleichnamige Register der bleibenden Mappe; Anlagen wandern mit ihrem Hauptdokument. */
  private async dokumenteUmziehen(typ: Mappentyp, gehtId: string, bleibtId: string, von: string): Promise<number> {
    const haupt = (await this.repo.listeDokumente(gehtId)).filter((d) => !d.anlageZu);
    const ersatz = typ.register.find((r) => r.art === 'dokumente')?.key;
    for (const d of haupt) {
      const reg = typ.register.some((r) => r.key === d.registerKey && r.art === 'dokumente') ? d.registerKey : ersatz;
      if (!reg) throw new Fachfehler(422, t('meldungen.zusammenfuehren.kein-register'));
      await this.repo.verschiebeDokument(d.id, bleibtId, reg);
    }
    if (haupt.length) {
      await this.teile.versionen.beruehre(bleibtId, typ, von);
      await this.teile.versionen.beruehre(gehtId, typ, von);
    }
    return haupt.length;
  }
}
