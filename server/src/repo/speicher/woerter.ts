/** Fragen an die Ablage, Wörterbuch für ähnliche Schreibweisen (#356) und Synonyme (Arbeitsspeicher). */
import { randomUUID } from 'node:crypto';
import { beiblaetter, ohneBeiblaetter } from '../../../../shared/src/erkennung';
import type { Mappe } from '../../../../shared/src/model';
import { lesbar } from '../../../../shared/src/rechte';
import {
  AEHNLICH_AB,
  aehnlichkeit,
  falte,
  grobStamm,
  koelnerPhonetik,
  LAUT_MIN,
  STAMM_MIN,
  TIPPFEHLER_MIN,
  WORTFORM_LAENGER_MAX,
} from '../../../../shared/src/suche';
import { KonfigurationVeraltet, type RepoTeil } from '..';
import { jetzt, kopie, standWeiter } from './hilfen';
import type { SpeicherKontext } from './kontext';

/** Fundstellen für Fragen; Wörterbuch für ähnliche Schreibweisen. */
export function speicherWoerter(sp: SpeicherKontext) {
  const { mappen, dokumente, texte, alleWoerter, zaehl } = sp;
  return {
    /* Unscharfe Suche (#356): Wörterverzeichnis aus dem Bestand, jedes Mal neu gezählt. */
    async aehnlicheWoerter(liste, max) {
      const r: Record<string, string[]> = {};
      const ws = [...new Set(liste.map(falte).filter((w) => w.length >= TIPPFEHLER_MIN && w.length <= 40))];
      if (!ws.length) return r;
      const anzahl = alleWoerter();
      for (const w of ws) {
        // Wortformen zuerst (#1321): gleicher Stamm, nur wenig länger – „rechnungen“ ↔ „rechnung“.
        const stamm = grobStamm(w);
        const a =
          stamm.length >= STAMM_MIN
            ? [...anzahl.keys()]
                .filter((x) => x !== w && x.startsWith(stamm) && x.length <= stamm.length + WORTFORM_LAENGER_MAX && grobStamm(x) === stamm)
                .sort((p, q) => anzahl.get(q)! - anzahl.get(p)! || p.localeCompare(q))
                .slice(0, max)
            : [];
        a.push(
          ...[...anzahl.keys()]
            .filter((x) => x !== w && !a.includes(x))
            .map((x) => ({ x, s: aehnlichkeit(x, w) }))
            .filter((y) => y.s >= AEHNLICH_AB)
            .sort((p, q) => q.s - p.s || anzahl.get(q.x)! - anzahl.get(p.x)! || p.x.localeCompare(q.x))
            .slice(0, max - a.length)
            .map((y) => y.x),
        );
        // Klingt ähnlich (#510): gleicher Lautschlüssel, nach den Tippfehler-Treffern.
        const laut = koelnerPhonetik(w);
        if (a.length < max && laut.length >= LAUT_MIN)
          a.push(
            ...[...anzahl.keys()]
              .filter((x) => x !== w && !a.includes(x) && koelnerPhonetik(x) === laut)
              .sort((p, q) => anzahl.get(q)! - anzahl.get(p)! || p.localeCompare(q))
              .slice(0, max - a.length),
          );
        if (a.length) r[w] = a;
      }
      return r;
    },
    async woerterAnzahl() {
      return alleWoerter().size;
    },
    async woerterNeu() {
      return alleWoerter().size;
    },
    // Im Arbeitsspeicher wird das Verzeichnis jedes Mal neu gezählt – es gibt keinen Eingang.
    async woerterEinarbeiten() {
      return 0;
    },
    async fragenFundstellen(o) {
      const woerter = o.woerter.map((w) => w.toLowerCase());
      if (!woerter.length) return { dokumente: [], mappen: [] };
      const nur = o.nurMappen ? new Set(o.nurMappen) : null;
      const darf = (m: Mappe | undefined) => !!m && (!nur || nur.has(m.id)) && lesbar(o.lesen ?? null, m, zaehl);
      const zaehleIn = (t: string) => woerter.filter((w) => t.toLowerCase().includes(w)).length;
      const docs = [...dokumente.values()]
        .map((d) => {
          // Ein Treffer nur auf einem Beiblatt (AGB …, #2231) kommt nach Treffern im Brief.
          const text = texte.get(d.id) ?? '';
          const n = zaehleIn(text);
          return { d, n, imBrief: n > 0 && zaehleIn(ohneBeiblaetter(text, beiblaetter(text))) > 0 ? 1 : 0 };
        })
        .filter((x) => x.n > 0 && (!o.nurDokument || x.d.id === o.nurDokument) && darf(mappen.get(x.d.mappeId)))
        .sort((a, b) => b.imBrief - a.imBrief || b.n - a.n || a.d.id.localeCompare(b.d.id))
        .slice(0, Math.max(0, o.dokumente))
        .map((x) => ({ id: x.d.id, mappeId: x.d.mappeId, name: x.d.name, text: texte.get(x.d.id) ?? '' }));
      const treffer = [...mappen.values()]
        .filter((m) => darf(m))
        .map((m) => ({
          m,
          n: woerter.filter(
            (w) =>
              (m.titel ?? '').toLowerCase().includes(w) ||
              Object.values(m.werte).some(
                (v) =>
                  !(typeof v === 'string' && v.startsWith('dms1$')) &&
                  (typeof v === 'object' ? JSON.stringify(v) : String(v)).toLowerCase().includes(w),
              ),
          ).length,
        }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n || b.m.geaendert.localeCompare(a.m.geaendert))
        .slice(0, Math.max(0, o.mappen))
        .map((x) => kopie(x.m));
      return { dokumente: docs, mappen: treffer };
    },
  } satisfies RepoTeil;
}

/** Synonyme: Gruppen gleichbedeutender Wörter. */
export function speicherSynonyme(sp: SpeicherKontext) {
  const { synonymListe } = sp;
  return {
    async synonyme() {
      return synonymListe.map(kopie);
    },
    async legeSynonymAn(g) {
      synonymListe.push({ ...kopie(g), geaendert: jetzt(), aktiv: true });
    },
    async aendereSynonym(id, woerter, erwartet) {
      const g = synonymListe.find((x) => x.id === id && x.quelle === 'werkbank');
      if (!g) return false;
      if (erwartet !== undefined && g.geaendert !== erwartet) throw new KonfigurationVeraltet();
      g.woerter = [...woerter];
      g.geaendert = standWeiter(g.geaendert);
      return true;
    },
    async loescheSynonym(id) {
      const i = synonymListe.findIndex((x) => x.id === id && x.quelle === 'werkbank');
      if (i < 0) return false;
      synonymListe.splice(i, 1);
      return true;
    },
    async schalteSynonym(id, aktiv) {
      const g = synonymListe.find((x) => x.id === id && x.quelle !== 'werkbank');
      if (!g) return false;
      g.aktiv = aktiv;
      return true;
    },
    async setzeSynonyme(quelle, gruppen) {
      for (let i = synonymListe.length - 1; i >= 0; i--) if (synonymListe[i].quelle === quelle) synonymListe.splice(i, 1);
      for (const g of gruppen) synonymListe.push({ id: randomUUID(), woerter: [...g.woerter], quelle, geaendert: jetzt(), aktiv: g.aktiv });
    },
  } satisfies RepoTeil;
}
