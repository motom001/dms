/**
 * Pakete selbst holen, weil ein Brief sie braucht (#2389; ob Ablago das darf: `bedarfLage` in pakete/darf.ts):
 *
 * - **Fehlendes Paket** (#1920): Der Brief passt sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist.
 * - **Ergänzung:** Ablago schlägt für den Brief einen Mappentyp aus einem Paket vor, das da ist oder eben kam, und eine
 *   Ergänzung dieses Pakets arbeitet mit genau diesem Typ (Angebot oder Aktion im Menü „Mappe“) – etwa der Abruf beim KBA.
 *   Braucht sie einen Code vom Dokument und liest noch kein Paket Codes, kommt auch das dazu.
 * - **Dateityp** (#2403): Ein Dokument bekommt weder Vorschau noch Volltext, weil das Paket dafür fehlt (etwa Bildformate).
 *
 * Die Grenze ist Frage 1 („Welche Pakete darf Ablago nutzen?“): Nur Vorlagen, auch Code oder auch Dienste im Netz. Nur aus
 * dem offiziellen, gültig signierten Katalog; an ihn geht nur die Anfrage, nichts aus dem Brief. Beim Angebot bleibt es,
 * wo eine Person etwas eintragen oder ausdrücklich entscheiden muss (`hindernis`). Was dazukam, steht unter „Zum Nachsehen“.
 */
import { SICHER_AB, type Einschaetzung, type FehlendesPaket, type Klassifizierung } from '../../../../shared/src/klassifizierung';
import { dateitypName } from '../../../../shared/src/dateiumwandlung';
import { hatSchnittstelle, type InstalliertesPaket } from '../../../../shared/src/pakete';
import { abschnittsfelder } from '../../../../shared/src/paketeinstellungen';
import type { Einstellungen } from '../../einstellungen/einstellungen';
import { bedarfLage, entferntePakete } from '../index';
import type { Paket } from './format';
import { type Handelnder, log } from './optionen';
import type { Vorschau } from './plan';

/** Ein Paket aus dem Katalog mit der Vorschau seiner Installation. */
interface BedarfsPlan {
  paket: Paket;
  offiziell: boolean;
  plan: Pick<Vorschau, 'abhaengigkeiten' | 'typen' | 'sichten' | 'probleme' | 'dienste' | 'herausgeberBestaetigen'>;
}
/** Was die Paketverwaltung dafür bereitstellt. */
export interface BedarfsUmfeld {
  einstellungen(): Einstellungen | undefined;
  installiert(): Promise<InstalliertesPaket[]>;
  /** Aus dem gemerkten Katalog, ohne Abruf: Ergänzungen eines Pakets und Pakete, die Codes lesen. */
  ergaenzungen(paket: string): Promise<string[]>;
  codeLeser(): Promise<string[]>;
  /** Pakete, die Ablago für diesen Dateityp anbietet (#2403). */
  fuerDateityp(mime: string): Promise<string[]>;
  typName(typId: string): Promise<string | undefined>;
  /** Hat der Mappentyp ein Feld, das Ablago aus einem Code auf dem Dokument füllt? */
  mitCodeFeld(typId: string): Promise<boolean>;
  plane(id: string, version?: string): Promise<BedarfsPlan>;
  /** In dieser Reihenfolge, unter der Sperre der Paketverwaltung. */
  installiere(liste: Array<{ id: string; version: string }>, von?: Handelnder): Promise<void>;
  /** Eintrag unter „Zum Nachsehen“, an der Post. */
  notiere(post: string, paket: string, typ: string): Promise<void>;
}

type Auftrag = { id: string; name: string; version: string };

/** Nach einem Hindernis oder Fehlschlag (kein Internet, Namenskonflikt …) versucht Ablago dasselbe so lange nicht noch einmal. */
const PAUSE_MS = 60 * 60_000;

/** Schickt eine Automatisierung, die das Paket eingeschaltet mitbringt, etwas nach außen? */
const schicktHinaus = (p: Paket) =>
  p.automatisierungen.some(
    (a) => a.eingeschaltet === true && a.dann.some((k) => ['email', 'url'].includes((k as { art?: string } | null)?.art ?? '')),
  );

/** Muss eine Person erst etwas eintragen (Adresse, Zugangsdaten, Pflichtfeld ohne Vorgabe)? */
const brauchtAngaben = (p: Paket) =>
  !!p.code?.info.adressen?.length ||
  !!p.code?.info.adressenJeBenutzer?.length ||
  (!!p.einstellungen && abschnittsfelder(p.einstellungen).some((f) => f.pflicht && (f.standard ?? '') === ''));

/** Rechte an der Verwaltung und an Sicherungen bestätigt auf jeder Antwort ein Mensch (Handbuch „Was Ablago darf“). */
const besondereRechte = (p: Paket) => {
  const r = p.code?.info.rechte;
  return !!(r?.einrichtung?.length || r?.nachweise?.length || r?.schnittstellen?.some((s) => s.startsWith('dms:sicherung')));
};

/** Warum dieses eine Paket nicht ohne Person kommt; null = es darf. Über der Grenze aus Frage 1: `plan.probleme`. */
function hindernis({ paket, offiziell, plan }: BedarfsPlan): string | null {
  if (!offiziell) return 'Katalog nicht gültig signiert';
  if (plan.probleme.length) return plan.probleme[0];
  if ([...plan.typen, ...plan.sichten].some((x) => x.konflikt)) return 'Namen gibt es schon';
  if (besondereRechte(paket)) return 'Rechte an Verwaltung oder Sicherungen';
  if (brauchtAngaben(paket)) return 'braucht Angaben einer Person';
  if (schicktHinaus(paket)) return 'Automatisierung schickt etwas nach außen';
  if (plan.dienste?.gesundheit) return 'Gesundheit bei aktivem Dienst im Netz';
  return plan.herausgeberBestaetigen ? 'Herausgeber erstmals' : null;
}

/** Arbeitet die Ergänzung mit diesem Mappentyp (`paket:typ`) – über ein Angebot oder eine Aktion im Menü „Mappe“? */
const passtZu = (p: Paket, kennung: string) =>
  [...(p.code?.info.angebote ?? []), ...(p.mappenaktionen ?? [])].some((x) => x.mappentypen.includes(kennung));

/**
 * Weiß Ablago genug für eine Ergänzung? Entweder „sicher“ – oder der Brief nennt sich selbst so und sieht nicht nach Werbung
 * aus: Ohne abgelegte Beispiele ist ein Typ nie „sicher“ (`daempfe`), gerade der erste Prüfbericht aber braucht die Ergänzung.
 */
const kenntTyp = (k: Klassifizierung, v: Einschaetzung) => {
  if (v.sicherheit >= SICHER_AB) return true;
  const gruende = k.gruende?.[v.typId];
  return !!gruende && !gruende.some((g) => g.art === 'ueberschrift-fehlt' || g.art === 'werbung');
};

export class Bedarfspakete {
  constructor(private u: BedarfsUmfeld) {}

  /** Nacheinander: Zwei Briefe, die dasselbe Paket brauchen, holen es einmal. */
  private kette: Promise<unknown> = Promise.resolve();
  private pausen = new Map<string, number>();

  /** Nach dem Erkennen eines Briefs. true: Es kam etwas dazu, der Brief lässt sich neu erkennen. Wirft nie. */
  fuerBrief(post: string, k: Klassifizierung): Promise<boolean> {
    const p = this.kette.then(async () => {
      try {
        if ((await bedarfLage(this.u.einstellungen())) !== 'an') return false;
        if (k.fehlendesPaket) return await this.fehlendes(post, k.fehlendesPaket);
        if (!k.vorschlag || !kenntTyp(k, k.vorschlag)) return false;
        const neu = await this.ergaenzung(post, k.vorschlag.typId);
        return (await this.codeLeser(post, k.vorschlag.typId)) || neu;
      } catch (x) {
        log.warn('Pakete für einen Brief nicht geprüft', { post, grund: (x as Error).message.slice(0, 300) });
        return false;
      }
    });
    this.kette = p;
    return p;
  }

  /** Ein Dokument, das ohne ein weiteres Paket weder Vorschau noch Volltext bekommt (#2403). Wirft nie. */
  fuerDatei(mappe: string, mime: string): Promise<void> {
    const p = this.kette.then(async () => {
      try {
        if ((await bedarfLage(this.u.einstellungen())) !== 'an') return;
        // Nach dem Installieren gehen vorhandene Dateien dieses Typs von selbst an das Paket.
        for (const id of await this.u.fuerDateityp(mime)) if (await this.hole(mappe, id, dateitypName(mime))) return;
      } catch (x) {
        log.warn('Pakete für einen Dateityp nicht geprüft', { typ: mime, grund: (x as Error).message.slice(0, 300) });
      }
    });
    this.kette = p;
    return p;
  }

  /**
   * Ein empfohlenes Paket, das jemand in der Karte „Was Ablago darf“ angekreuzt hat (#2487): dieselben Grenzen wie bei
   * einem Brief, aber ohne Pause nach einem Fehlschlag. Wirft, wenn es nicht ohne weitere Entscheidung kommen darf.
   */
  gewaehlt(id: string, von: Handelnder): Promise<void> {
    const p = this.kette.then(async () => {
      if ((await this.u.installiert()).some((x) => x.id === id)) return;
      const liste: Auftrag[] = [];
      await this.sammle(id, undefined, await entferntePakete(this.u.einstellungen()), liste);
      await this.u.installiere(liste, von);
      log.info('Empfohlene Pakete installiert', { pakete: liste.map((x) => `${x.id}@${x.version}`).join(', '), von: von.email });
    });
    this.kette = p.catch((x: unknown) =>
      log.info('Empfohlenes Paket nicht installiert', { paket: id, grund: (x as Error).message.slice(0, 300) }),
    );
    return p;
  }

  private async fehlendes(post: string, f: FehlendesPaket): Promise<boolean> {
    // Vielleicht hat es ein anderer Brief eben geholt.
    const da = (await this.u.installiert()).some((p) => p.id === f.paket);
    if (!da && !(await this.hole(post, f.paket, f.name))) return false;
    await this.ergaenzungen(post, f.paket, f.typ);
    return true;
  }

  private async ergaenzung(post: string, typId: string): Promise<boolean> {
    const alle = await this.u.installiert();
    const haupt = alle.find((p) => Object.values(p.typen).includes(typId));
    const typ = haupt && Object.entries(haupt.typen).find(([, id]) => id === typId)?.[0];
    return !!haupt && !!typ && this.ergaenzungen(post, haupt.id, typ);
  }

  /** Der Mappentyp hat ein Feld für einen Code, und noch kein Paket liest Codes (#2403). */
  private async codeLeser(post: string, typId: string): Promise<boolean> {
    if (!(await this.u.mitCodeFeld(typId))) return false;
    if ((await this.u.installiert()).some((p) => hatSchnittstelle(p.laeufer, 'dms:codes'))) return false;
    const name = (await this.u.typName(typId)) ?? '';
    for (const id of await this.u.codeLeser()) if (await this.hole(post, id, name)) return true;
    return false;
  }

  private async ergaenzungen(post: string, paket: string, typ: string): Promise<boolean> {
    const alle = await this.u.installiert();
    const typId = alle.find((p) => p.id === paket)?.typen[typ];
    const name = (typId && (await this.u.typName(typId))) || paket;
    let neu = false;
    for (const id of await this.u.ergaenzungen(paket)) {
      if (!alle.some((p) => p.id === id)) neu = (await this.hole(post, id, name, `${paket}:${typ}`)) || neu;
    }
    return neu;
  }

  /** Paket samt allem, was es braucht, installieren – oder es beim Angebot belassen. Mit `kennung` nur, wenn es zu dem Typ passt. */
  private async hole(post: string, id: string, grund: string, kennung?: string): Promise<boolean> {
    const schluessel = `${id} ${kennung ?? ''}`;
    if ((this.pausen.get(schluessel) ?? 0) > Date.now()) return false;
    try {
      const liste: Auftrag[] = [];
      const entfernt = await entferntePakete(this.u.einstellungen());
      const paket = await this.sammle(id, undefined, entfernt, liste, kennung);
      if (paket.code?.info.angebote?.length) await this.mitCodeLeser(entfernt, liste);
      await this.u.installiere(liste);
      log.info('Pakete von selbst installiert', { pakete: liste.map((x) => `${x.id}@${x.version}`).join(', '), post });
      for (const x of liste) await this.u.notiere(post, x.name, grund);
      return true;
    } catch (x) {
      this.pausen.set(schluessel, Date.now() + PAUSE_MS);
      log.info('Paket nicht von selbst installiert', { paket: id, grund: (x as Error).message.slice(0, 300) });
      return false;
    }
  }

  /** Das Paket und was ihm fehlt, Abhängigkeiten zuerst; wirft, wenn eines davon nicht ohne Person kommen darf. */
  private async sammle(
    id: string,
    version: string | undefined,
    entfernt: readonly string[],
    liste: Auftrag[],
    kennung?: string,
  ): Promise<Paket> {
    if (entfernt.includes(id)) throw new Error(`${id}: von jemandem entfernt`);
    const p = await this.u.plane(id, version);
    if (kennung && !passtZu(p.paket, kennung)) throw new Error(`${id}: nicht für ${kennung}`);
    const grund = hindernis(p);
    if (grund) throw new Error(`${id}: ${grund}`);
    for (const a of p.plan.abhaengigkeiten) {
      if (a.installiert || liste.some((x) => x.id === a.id)) continue;
      if (!a.verfuegbar) throw new Error(`${a.id}: nicht im Katalog`);
      await this.sammle(a.id, a.verfuegbar, entfernt, liste);
    }
    const m = p.paket.manifest;
    if (!liste.some((x) => x.id === m.id)) liste.push({ id: m.id, name: m.name, version: m.version });
    return p.paket;
  }

  /** Ein Angebot wartet auf einen Code vom Dokument: Liest ihn noch kein Paket, kommt eins dazu; geht das nicht, ohne. */
  private async mitCodeLeser(entfernt: readonly string[], liste: Auftrag[]): Promise<void> {
    if ((await this.u.installiert()).some((p) => hatSchnittstelle(p.laeufer, 'dms:codes'))) return;
    for (const id of await this.u.codeLeser()) {
      const mit = [...liste];
      try {
        await this.sammle(id, undefined, entfernt, mit);
        liste.splice(0, liste.length, ...mit);
        return;
      } catch (x) {
        log.info('Paket zum Lesen von Codes nicht von selbst installiert', { paket: id, grund: (x as Error).message.slice(0, 300) });
      }
    }
  }
}
