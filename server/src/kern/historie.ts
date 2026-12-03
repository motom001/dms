import type { Feldaenderung, Historienart, Historieneintrag } from '../../../shared/src/model';
import type { KatalogArt } from '../../../shared/src/ereignisse';
import { ANFRAGE_NACHLAUF_TAGE, zustandAusHistorie, type AnfrageZustand } from '../../../shared/src/auskunft';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';

/**
 * Was die Historie vom Kern braucht (#1278, Schritt 5): ein schmaler Anschluss statt der ganzen Klasse – kern.ts legt die
 * Historie an und gibt sich selbst herein; bände historie.ts kern.ts ein, entstünde ein Kreis.
 */
interface HistorieAnschluss {
  readonly repo: Pick<Repo, 'historieSchreibe' | 'favoritenDerMappe' | 'aufgabenVon' | 'holeAufgabe'>;
  ereignis(art: KatalogArt, daten: Record<string, unknown>, von?: string | null): Promise<void>;
  typVon(mappeId: string): Promise<string | null>;
}

/** Historie → Ereignis des Katalogs (#670); Löschen meldet die Stelle selbst (die Mappe ist danach weg). */
const NOTIERT_ALS: Partial<Record<Historienart, KatalogArt>> = {
  angelegt: 'mappe.angelegt',
  geaendert: 'mappe.geaendert',
  wiederhergestellt: 'mappe.wiederhergestellt',
};
/** Favorit = Abo (#422): Diese Historieneinträge sind Änderungen an der Mappe (Felder, Dokumente, Notizen, Register, Aufgaben). */
export const ABO_ARTEN = [
  'geaendert',
  'dokument_hochgeladen',
  'dokument_geloescht',
  'dokument_version',
  'dokument_papierkorb',
  'dokument_wiederhergestellt',
  'pdf_bearbeitet',
  'geschwaerzt',
  'notiz',
  'aufgabe',
  'papierkorb',
  'wiederhergestellt',
  'zugeordnet',
  'archivnummer',
] as const satisfies readonly Historienart[];

/* ---------- Änderungshistorie (#57) schreiben; lesen gehört zu den Mappen ---------- */

export class Historie {
  constructor(private readonly kern: HistorieAnschluss) {}

  /** Ein Eintrag in die Historie einer Mappe – und bei Favoriten anderer die gebündelte Benachrichtigung (#422). */
  async schreibe(mappeId: string, benutzerId: string | null, art: Historienart, daten?: Historieneintrag['daten']) {
    await this.kern.repo.historieSchreibe([{ mappeId, benutzerId, art, daten }]);
    // Ereigniskatalog (#670): was in der Historie steht, ist auch ein Ereignis – nur mit Ids und Feldschlüsseln.
    const katalog = NOTIERT_ALS[art];
    if (katalog) {
      const felder =
        art === 'geaendert'
          ? [...new Set(((daten?.aenderungen ?? []) as Feldaenderung[]).map((a) => a.feld).filter((f) => !f.startsWith('_')))].sort()
          : undefined;
      if (art !== 'geaendert' || felder?.length)
        await this.kern.ereignis(
          katalog,
          { mappe: mappeId, typ: await this.kern.typVon(mappeId), ...(felder ? { felder } : {}) },
          benutzerId,
        );
    }
    await this.auskunftZustand(mappeId, benutzerId, art, daten ?? {});
    // Favoriten (#422, #678): Das Melden übernimmt die Automatisierung „Favoriten-Änderungen melden“ (Paket
    // „Benachrichtigungen“). Ein Ereignis gibt es nur, wenn jemand anderes die Mappe als Favorit mit „benachrichtigen“ hat.
    if (benutzerId && (ABO_ARTEN as readonly string[]).includes(art) && daten?.aufgabenart !== 'aenderung') {
      try {
        if ((await this.kern.repo.favoritenDerMappe(mappeId)).some((f) => f.benachrichtigen && f.benutzerId !== benutzerId))
          await this.kern.ereignis(
            'favorit.geaendert',
            { mappe: mappeId, typ: await this.kern.typVon(mappeId), von: benutzerId },
            benutzerId,
          );
      } catch (e) {
        protokoll.modul('ablage').warn('Benachrichtigung zu Favoriten nicht angelegt', { mappeId, fehler: (e as Error).message });
      }
    }
  }

  /**
   * Auskunftsanfragen (#669): Was in der Historie der Person über ihre Auskunft steht (erstellt, zugestellt, abgerufen,
   * gelöscht) bzw. das Erledigen der Antwortfrist geht als `auskunft.zustand` an die Mappe(n), die die Anfrage gemeldet
   * haben – an offene Anfragen und an erledigte der letzten ANFRAGE_NACHLAUF_TAGE Tage (der Abruf kommt oft später).
   */
  private async auskunftZustand(mappeId: string, benutzerId: string | null, art: Historienart, daten: Record<string, unknown>) {
    if (art !== 'auskunft' && !(art === 'aufgabe' && daten.aufgabenart === 'manuell' && !daten.zurueckgezogen)) return;
    try {
      await this.meldeAuskunftZustand(mappeId, benutzerId, art, daten);
    } catch (e) {
      protokoll.modul('datenschutz').warn('Zustand der Auskunftsanfrage nicht gemeldet', { mappeId, fehler: (e as Error).message });
    }
  }

  private async meldeAuskunftZustand(mappeId: string, benutzerId: string | null, art: Historienart, daten: Record<string, unknown>) {
    let zustand: AnfrageZustand | null = null;
    let anfragen: string[] = [];
    if (art === 'auskunft') {
      zustand = zustandAusHistorie(daten);
      if (!zustand) return;
      const grenze = new Date(Date.now() - ANFRAGE_NACHLAUF_TAGE * 86_400_000).toISOString();
      anfragen = (await this.kern.repo.aufgabenVon(mappeId)).flatMap((a) =>
        a.anlass?.art === 'auskunft' && (!a.erledigt || a.erledigt >= grenze) ? [a.anlass.anfrage] : [],
      );
    } else if (typeof daten.aufgabe === 'string') {
      const a = await this.kern.repo.holeAufgabe(daten.aufgabe);
      if (!a?.erledigt || a.anlass?.art !== 'auskunft') return;
      zustand = 'erledigt';
      anfragen = [a.anlass.anfrage];
    }
    const auskunft = typeof daten.auskunft === 'string' ? daten.auskunft : null;
    for (const id of new Set(anfragen))
      await this.kern.ereignis(
        'auskunft.zustand',
        { mappe: id, typ: await this.kern.typVon(id), person: mappeId, zustand, auskunft },
        benutzerId,
      );
  }
}
