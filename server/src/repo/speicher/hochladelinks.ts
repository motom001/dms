import type { RepoTeil } from '..';
import { kopie } from './hilfen';
import type { SpeicherKontext } from './kontext';

/** Hochlade-Links (#2004): anlegen, lesen, Platz belegen und freigeben, widerrufen – ein Prozess, ohne Sperre. */
export function speicherHochladeLinks(sp: SpeicherKontext) {
  const { hochladeLinkListe: liste } = sp;
  const gueltig = (l: { widerrufen: string | null; ablauf: string }) => !l.widerrufen && new Date(l.ablauf).getTime() > Date.now();
  return {
    async hochladeLinks(f = {}) {
      return liste
        .filter((l) => (!f.id || l.id === f.id) && (!f.erstelltVon || l.erstelltVon === f.erstelltVon))
        .sort((a, b) => b.erstellt.localeCompare(a.erstellt))
        .map(kopie);
    },
    async hochladeLinkPerSchluessel(hash) {
      const l = liste.find((x) => x.schluessel === hash);
      return l ? kopie(l) : undefined;
    },
    async legeHochladeLinkAn(l, max) {
      if (liste.filter((x) => x.erstelltVon === l.erstelltVon && gueltig(x)).length >= max) return false;
      liste.push(kopie(l));
      return true;
    },
    async belegeHochladeLink(id) {
      const l = liste.find((x) => x.id === id);
      if (!l || !gueltig(l) || l.dateien >= l.maxDateien) return null;
      l.dateien++;
      l.zuletzt = new Date().toISOString();
      return l.dateien;
    },
    async gibHochladeLinkFrei(id) {
      const l = liste.find((x) => x.id === id);
      if (l) l.dateien = Math.max(l.dateien - 1, 0);
    },
    async widerrufeHochladeLink(id) {
      const l = liste.find((x) => x.id === id);
      if (!l || l.widerrufen) return false;
      l.widerrufen = new Date().toISOString();
      return true;
    },
  } satisfies RepoTeil;
}
