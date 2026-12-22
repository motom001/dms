/**
 * Testlauf und Wiederholen (#707, #1278 Teil von `Automatisierungen`).
 */
import { randomUUID } from 'node:crypto';
import { AutomatisierungAusloesen } from './ausloesen';
import {
  bereinigeAutomatisierung,
  type Automatisierung,
  type Lauf,
  type WennKarte,
  istBetrieb,
  istAufruf,
  istPaketWenn,
  kontextTyp,
} from '../../../../shared/src/automatisierung';
import { t } from './gemeinsam';
import { eigeneVersion } from '../../system/system';
import { istUuid } from '../../repo';
import { Fachfehler } from '../../grundlagen/fehler';
import { tageBis } from './hilfen';

/** Der Stand, der getestet wird: gespeichert oder der Entwurf aus dem Editor (#2310). */
const teststand = (a: Automatisierung, entwurf: unknown): Automatisierung => (entwurf ? { ...a, ...bereinigeAutomatisierung(entwurf) } : a);

/** Testlauf und Wiederholen fehlgeschlagener Läufe. */
export abstract class AutomatisierungWiederholen extends AutomatisierungAusloesen {
  /* ---------- Testlauf und Wiederholen ---------- */

  /**
   * Mit einer gewählten Mappe ausführen – trocken (zeigt nur, was passieren würde) oder echt. Aus dem Editor (#2310):
   * `ab` beginnt bei einer Dann- oder Sonst-Karte, `entwurf` nimmt den noch nicht gespeicherten Stand – immer trocken.
   */
  async wiedergeben(id: string, mappeId: unknown, probe: boolean, o: { ab?: unknown; entwurf?: unknown } = {}): Promise<Lauf> {
    const a = teststand(await this.gibt(id), o.entwurf);
    const ab = o.ab ? String(o.ab) : undefined;
    if (ab && ![...a.dann, ...a.sonst].some((k) => k.id === ab)) throw new Fachfehler(422, t('automatisierung.test.karte'));
    await this.pruefe(a);
    const { art, daten } = this.beispielDaten(a.wenn) ?? (await this.mappenDaten(a.wenn, mappeId));
    const l = await this.fuehreAus(
      a,
      { id: randomUUID(), art, daten, kette: 0 },
      { trocken: probe || !!o.entwurf, test: true, ...(ab ? { ab } : {}) },
    );
    return l ?? this.lauf(id);
  }

  /** Auslöser ohne Mappe: mit einer Beispielmeldung bzw. einem Beispielwert je Parameter; null = braucht eine Mappe. */
  private beispielDaten(w: WennKarte): { art: string; daten: Record<string, unknown> } | null {
    const zeitpunkt = this.iso();
    // Werkbank-Karten (#677): Der Probelauf ruft nichts ab.
    if (w.art === 'fehler.gemeldet')
      return { art: w.art, daten: { fehlermeldung: null, benutzer: null, zeitpunkt, text: t('automatisierung.test.beispiel.fehler') } };
    if (w.art === 'protokoll.meldung') {
      const text = [t('automatisierung.test.beispiel.protokoll'), w.enthaelt].filter(Boolean).join(': ');
      return { art: w.art, daten: { stufe: w.stufe, modul: w.modul ?? 'system', text, zeitpunkt } };
    }
    if (istBetrieb(w)) return { art: w.art, daten: { version: eigeneVersion(), installiert: eigeneVersion() } };
    // Aufruf von außen (#679).
    if (istAufruf(w)) {
      const parameter = Object.fromEntries(w.parameter.map((n) => [n, t('automatisierung.test.beispiel.parameter')]));
      return { art: 'aufruf', daten: { zeitpunkt, parameter } };
    }
    const paket = this.paketTestDaten(w);
    return paket?.ohneMappe ? { art: 'paket', daten: paket.daten } : null;
  }

  /** Auslöser mit der gewählten Mappe, als wäre das Ereignis an ihr eingetreten. */
  private async mappenDaten(w: WennKarte, mappeId: unknown): Promise<{ art: string; daten: Record<string, unknown> }> {
    if (!istUuid(mappeId)) throw new Fachfehler(422, t('automatisierung.test.mappe'));
    const k = await this.kontext();
    const typ = kontextTyp(w, k.typen);
    // Rechte des Kontos „Automatisierung“, nicht die des Admins – die Meldung sagt das auch so (#709).
    const roh = await this.d.dienst.rechtepruefung.pruefeRecht(undefined, mappeId, 'R');
    const m = await this.d.dienst.rechtepruefung
      .pruefeRecht(await this.d.dienst.postSystemmappen.systemZugriff('automatisierung'), mappeId, 'R')
      .catch((x: unknown) => {
        if (x instanceof Fachfehler && (x.status === 403 || x.status === 404))
          throw new Fachfehler(403, t('automatisierung.test.rechte', { typ: k.typen.find((y) => y.id === roh.typId)?.name ?? '' }));
        throw x;
      });
    if (typ && m.typId !== typ.id) throw new Fachfehler(422, t('automatisierung.test.typ', { typ: typ.name }));
    // Zeitplan „für jeden Benutzer“ (#1001, statt „Jetzt senden“ unter Werkbank → Aufgaben): die gewählte Benutzer-Mappe ist der Benutzer des Laufs.
    const daten: Record<string, unknown> = {
      ...this.paketTestDaten(w)?.daten,
      mappe: m.id,
      typ: m.typId,
      ...(w.art === 'datum' ? { feld: w.feld, datum: m.werte[w.feld] ?? null, tage: tageBis(m.werte[w.feld]) } : {}),
      ...(w.art === 'zeitplan' && w.jeBenutzer ? { benutzer: m.id } : {}),
    };
    return { art: w.art, daten };
  }

  /** Wenn-Karte eines Pakets (#1318): je Wert ein Beispiel; ohne Mappe läuft der Test sofort, mit Mappe mit der gewählten. */
  private paketTestDaten(w: Automatisierung['wenn']) {
    if (!istPaketWenn(w)) return null;
    const werte = Object.fromEntries(w.werte.map((n) => [n, t('automatisierung.test.beispiel.parameter')]));
    return { ohneMappe: !w.mappe, daten: { paket: w.paket, karte: w.karte, zeitpunkt: this.iso(), werte } };
  }

  /** Einen fehlgeschlagenen Lauf noch einmal (mit den Angaben des Ereignisses, gegen den heutigen Stand). */
  async wiederhole(laufId: string): Promise<Lauf> {
    const alt = await this.lauf(laufId);
    if (alt.zustand !== 'fehlgeschlagen') throw new Fachfehler(409, t('automatisierung.wiederholen.nicht'));
    const a = await this.gibt(alt.automatisierungId);
    await this.d.repo.aktualisiere(alt.id, { zustand: 'wiederholt' });
    const l = await this.fuehreAus(
      a,
      { id: randomUUID(), art: alt.art, daten: alt.daten, kette: 0 },
      { trocken: alt.trocken, test: alt.test, wiederholtVon: alt.id },
    );
    return l!;
  }

  /**
   * Fehlgeschlagene Läufe nicht wiederholen (#707): einer (`laufId`) oder alle (einer Automatisierung bzw. alle). Sie bleiben
   * im Verlauf als „fehlgeschlagen, nicht wiederholt“ mit Person und Zeit stehen; nichts wird gelöscht.
   */
  async nichtWiederholen(o: { laufId?: string; automatisierungId?: string }, von: string | null): Promise<{ anzahl: number }> {
    if (o.laufId) {
      const l = await this.lauf(o.laufId);
      if (l.zustand !== 'fehlgeschlagen') throw new Fachfehler(409, t('automatisierung.wiederholen.nicht'));
      return { anzahl: await this.d.repo.nichtWiederholen([l.id], von) };
    }
    const ids = (await this.d.repo.fehlgeschlagene(o.automatisierungId)).map((l) => l.id);
    return { anzahl: ids.length ? await this.d.repo.nichtWiederholen(ids, von) : 0 };
  }

  /** Alle fehlgeschlagenen Läufe (einer oder aller Automatisierungen) wiederholen. */
  async wiederholeAlle(id?: string): Promise<{ wiederholt: number }> {
    let n = 0;
    for (const l of (await this.d.repo.fehlgeschlagene(id)).reverse()) {
      await this.wiederhole(l.id).catch(() => null);
      n++;
    }
    return { wiederholt: n };
  }
}
