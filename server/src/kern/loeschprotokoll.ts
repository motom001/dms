import { randomUUID } from 'node:crypto';
import { fristAngabe, gleicherArchiv } from '../../../shared/src/archiv';
import type { Aufbewahrung, Dokument, DokumentVersion, Mappe, Mappentyp, Werte } from '../../../shared/src/model';
import {
  type ArchivWechsel,
  archivStand,
  DAUERHAFTE_SCHRITTE,
  liesAnlass,
  LOESCH_MAX,
  nummerVon,
  type Ausloeser,
  type LoeschAnlass,
  type LoeschDokument,
  type LoeschEintrag,
  type LoeschKontext,
  type Loeschweg,
} from '../../../shared/src/loeschprotokoll';
import type { PapierkorbEintrag, Repo } from '../repo';
import { kontext, protokoll } from '../protokoll/protokoll';

/**
 * Was das Löschprotokoll vom Kern braucht (#1278, Schritt 5): ein schmaler Anschluss statt der ganzen Klasse – kern.ts
 * legt das Protokoll an und gibt sich selbst herein; bände loeschprotokoll.ts kern.ts ein, entstünde ein Kreis.
 */
interface LoeschprotokollAnschluss {
  readonly repo: Pick<Repo, 'holeMappen' | 'listeTypen' | 'loeschprotokoll' | 'loeschprotokollSchreibe' | 'papierkorbInhalt'>;
  name(benutzerId: string | null): Promise<string>;
}

/* Löschprotokoll (#470) */
/** Grund und Auslöser einer Löschung (aus Oberfläche/Schnittstelle) und wie gelöscht wurde. */
export type Anlass = LoeschAnlass & {
  ausloeser?: Ausloeser;
  weg?: Loeschweg;
  /** Beim Löschen einer Rolle (#2244): wer ihre offenen Aufgaben und ihre neue Post bekommt – Person oder `{ rolle }`. */
  nachfolge?: unknown;
};
/** Ein Eintrag ohne Zeit, Id und „wer/warum“ (kommt aus dem Kontext). */
export type ProtokollTeil = Omit<LoeschEintrag, 'id' | 'zeit' | 'vonId' | 'von' | 'ausloeser' | 'grund' | 'grundText'>;
export interface ProtokollMappe {
  id: string;
  typId: string;
  typ: Mappentyp | undefined;
  werte: Werte;
  aufbewahrung?: Aufbewahrung | null;
  notizen: number;
  dokumente: LoeschDokument[];
  vorgang?: string | null;
}
export const dokInfo = (d: Dokument): LoeschDokument => ({
  dokumentId: d.id,
  version: d.version ?? 1,
  sha256: d.sha256,
  groesse: d.groesse,
  mime: d.mime,
  seiten: d.ocr?.seiten ?? null,
  archivnummer: d.archivnummer ?? null,
});
export const versionInfo = (v: DokumentVersion): LoeschDokument => ({
  dokumentId: v.dokumentId,
  version: v.nummer,
  sha256: v.sha256,
  groesse: v.groesse,
  mime: v.mime,
  seiten: null,
  archivnummer: null,
});

/** Felder, die es nur bei Dokumenten, Vorgängen oder Fristen gibt. */
const OHNE_DOKUMENT = {
  archivnummer: null,
  dokumentId: null,
  version: null,
  sha256: null,
  groesse: null,
  mime: null,
  seiten: null,
  anzahl: null,
  vorgang: null,
  startId: null,
  frist: null,
  archiv: null,
} as const;

/* ---------- Löschprotokoll (#470) schreiben; lesen gehört zum Löschen ---------- */

export class Loeschprotokoll {
  constructor(private readonly kern: LoeschprotokollAnschluss) {}

  /** Wer und warum. Ohne Benutzer: „DMS“ (automatisch). */
  async kontext(von: string | null, anlass: Anlass = {}): Promise<LoeschKontext> {
    const a = liesAnlass({ grund: anlass.grund, text: anlass.text });
    const ausloeser: Ausloeser = anlass.ausloeser ?? (von ? 'benutzer' : 'automatisch');
    return { vonId: von, von: von ? await this.kern.name(von) : 'Ablago', ausloeser, grund: a.grund ?? null, grundText: a.text ?? '' };
  }

  /** Einträge für Mappen und ihre Dokumente. */
  mappenEintraege(
    liste: ProtokollMappe[],
    x: { schritt: LoeschEintrag['schritt']; weg: Loeschweg; vorgang?: string; startId?: string; verweise?: Record<string, number> },
  ): ProtokollTeil[] {
    return liste.flatMap((m) => {
      const nummer = nummerVon(m.typ, m.werte);
      const vorgang = x.vorgang ?? m.vorgang ?? null;
      const gemeinsam = {
        mappeId: m.id,
        typId: m.typId,
        typ: m.typ?.name ?? '',
        nummer,
        vorgang,
        startId: vorgang ? (x.startId ?? (m.id === vorgang ? m.id : null)) : null,
        schritt: x.schritt,
        weg: x.weg,
        frist: fristAngabe(m),
        archiv: null,
      };
      const dokumente = new Set(m.dokumente.map((d) => d.dokumentId)).size;
      return [
        {
          ...gemeinsam,
          art: 'mappe' as const,
          dokumentId: null,
          archivnummer: null,
          version: null,
          sha256: null,
          groesse: null,
          mime: null,
          seiten: null,
          anzahl: { dokumente, versionen: m.dokumente.length - dokumente, notizen: m.notizen, verweise: x.verweise?.[m.id] ?? 0 },
        },
        ...this.dokEintraege(m.dokumente, gemeinsam),
      ];
    });
  }

  dokEintraege(
    liste: LoeschDokument[],
    x: {
      mappeId: string;
      typId: string | null;
      typ: string;
      nummer: string | null;
      vorgang: string | null;
      startId: string | null;
      frist: string | null;
      schritt: LoeschEintrag['schritt'];
      weg: Loeschweg;
    },
  ): ProtokollTeil[] {
    return liste.map((d) => ({
      ...x,
      archiv: null,
      art: 'dokument' as const,
      dokumentId: d.dokumentId,
      archivnummer: d.archivnummer,
      version: d.version,
      sha256: d.sha256,
      groesse: d.groesse,
      mime: d.mime,
      seiten: d.seiten,
      anzahl: null,
    }));
  }

  wiederEintrag(e: PapierkorbEintrag, typ: Mappentyp | undefined, vorgang: string | null): ProtokollTeil {
    return {
      ...OHNE_DOKUMENT,
      art: 'mappe',
      schritt: 'wiederhergestellt',
      weg: vorgang ? 'verknuepft' : 'einzeln',
      mappeId: e.id,
      typId: e.typId,
      typ: typ?.name ?? '',
      nummer: nummerVon(typ, e.werte),
      frist: fristAngabe(e),
      vorgang,
      startId: vorgang && e.id === vorgang ? e.id : null,
    };
  }

  /** Frist einer Mappe aufgehoben oder neu berechnet (#2594); steht dauerhaft im Protokoll. */
  fristEintrag(m: Mappe, typ: Mappentyp | undefined, weg: 'aufgehoben' | 'neuberechnet', neu: Aufbewahrung | null): ProtokollTeil {
    return {
      ...OHNE_DOKUMENT,
      art: 'mappe',
      schritt: 'frist',
      weg,
      mappeId: m.id,
      typId: m.typId,
      typ: typ?.name ?? '',
      nummer: nummerVon(typ, m.werte),
      frist: fristAngabe(m),
      archiv: { fristNeu: fristAngabe({ aufbewahrung: neu }) },
    };
  }

  /** Archivmodus eines Mappentyps geändert oder Fristen aller seiner Mappen neu berechnet (#2594); steht dauerhaft im Protokoll. */
  typEintrag(typ: Mappentyp, schritt: 'archiv' | 'frist', archiv: ArchivWechsel): ProtokollTeil {
    return {
      ...OHNE_DOKUMENT,
      art: 'typ',
      schritt,
      weg: schritt === 'archiv' ? 'einstellung' : 'neuberechnet',
      mappeId: null,
      typId: typ.id,
      typ: typ.name,
      nummer: null,
      archiv,
    };
  }

  /** Archivmodus nach dem Speichern eines Mappentyps (#2594): ein Eintrag, wenn er sich geändert hat – wer, steht in der Anfrage. */
  async archivGeaendert(alt: Mappentyp | null, neu: Mappentyp) {
    if (gleicherArchiv(alt?.archiv, neu.archiv)) return;
    const wechsel = { vorher: alt && archivStand(alt), nachher: archivStand(neu) };
    await this.schreibe([this.typEintrag(neu, 'archiv', wechsel)], await this.kontext(kontext.getStore()?.benutzerId ?? null));
  }

  /** Letzter Eintrag „in den Papierkorb“ je Mappen- bzw. Dokument-Id (für Grund, Typ und Nummer beim endgültigen Löschen). */
  async letzteSchritte(ids: string[]): Promise<Map<string, LoeschEintrag>> {
    const r = new Map<string, LoeschEintrag>();
    for (let i = 0; i < ids.length; i += 500) {
      const teil = ids.slice(i, i + 500);
      const { eintraege } = await this.kern.repo.loeschprotokoll({ ids: teil, schritt: 'papierkorb', max: LOESCH_MAX * 5 });
      // Neueste zuerst: der erste Treffer je Id zählt.
      for (const e of eintraege) {
        const k = e.art === 'dokument' ? e.dokumentId! : e.mappeId!;
        if (!r.has(k)) r.set(k, e);
      }
    }
    return r;
  }

  /** Typ, Nummer und Vorgang der Mappe eines Dokuments – lebend, im Papierkorb oder aus dem Protokoll. */
  async mappenInfo(mappeIds: string[], frueher: Map<string, LoeschEintrag>) {
    const ids = [...new Set(mappeIds)];
    const typen = new Map((await this.kern.repo.listeTypen()).map((t) => [t.id, t] as const));
    const lebend = new Map((await this.kern.repo.holeMappen(ids)).map((m) => [m.id, m] as const));
    const korb = new Map((await this.kern.repo.papierkorbInhalt(ids.filter((id) => !lebend.has(id)))).map((k) => [k.id, k] as const));
    return (mappeId: string, dokumentId: string) => {
      const m = lebend.get(mappeId);
      const k = korb.get(mappeId);
      const f = frueher.get(dokumentId);
      const typId = m?.typId ?? k?.typId ?? f?.typId ?? null;
      const typ = typId ? typen.get(typId) : undefined;
      return {
        mappeId,
        typId,
        typ: typ?.name ?? f?.typ ?? '',
        nummer: m ? nummerVon(typ, m.werte) : k ? nummerVon(typ, k.werte) : (f?.nummer ?? null),
        vorgang: k?.vorgang ?? f?.vorgang ?? null,
        startId: f?.startId ?? null,
        frist: m ? fristAngabe(m) : k ? fristAngabe(k) : (f?.frist ?? null),
      };
    };
  }

  /**
   * Einträge schreiben. `nachGrund`: Grund und Text vom Schritt „in den Papierkorb“ übernehmen, wenn dieser
   * Schritt selbst keinen hat (endgültig löschen, Ablauf). Ein Fehler hier macht das Löschen nicht rückgängig,
   * steht aber im Protokoll. Dauerhafte Einträge (#2594) sind Pflicht: Ohne sie gilt auch die Änderung nicht.
   */
  async schreibe(teile: ProtokollTeil[], k: LoeschKontext, nachGrund = false) {
    if (!teile.length) return;
    try {
      const frueher =
        nachGrund && !k.grund
          ? await this.letzteSchritte([...new Set(teile.map((t) => (t.art === 'dokument' ? t.dokumentId! : (t.mappeId ?? ''))))])
          : new Map<string, LoeschEintrag>();
      const zeit = new Date().toISOString();
      await this.kern.repo.loeschprotokollSchreibe(
        teile.map((t) => {
          const f = frueher.get(t.art === 'dokument' ? t.dokumentId! : (t.mappeId ?? '')) ?? frueher.get(t.mappeId ?? '');
          return {
            ...t,
            id: randomUUID(),
            zeit,
            vonId: k.vonId,
            von: k.von,
            ausloeser: k.ausloeser,
            grund: k.grund ?? f?.grund ?? null,
            grundText: k.grund ? k.grundText : (f?.grundText ?? k.grundText),
            vorgang: t.vorgang ?? f?.vorgang ?? null,
            startId: t.startId ?? f?.startId ?? null,
          };
        }),
      );
    } catch (e) {
      protokoll.modul('datenschutz').error('Löschprotokoll nicht geschrieben', { fehler: (e as Error).message, eintraege: teile.length });
      if (teile.some((x) => DAUERHAFTE_SCHRITTE.includes(x.schritt))) throw e;
    }
  }
}
