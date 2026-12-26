/** Aufgaben (Arbeitsspeicher, #54) und Aufgaben bei Personen ohne Leserecht (#798). */
import { FRIST_SCHLUESSEL, FRIST_VERLAENGERT } from '../../../../shared/src/auskunft';
import type { Aufgabe, Aufgabenziel } from '../../../../shared/src/model';
import { randomUUID } from 'node:crypto';
import { t } from '../../sprache/sprache';
import type { RepoTeil } from '..';
import { jetzt, kopie } from './hilfen';
import type { SpeicherKontext } from './kontext';

/** Empfänger setzen (#2244): Benutzer oder Rolle, nie beides; `vorher`: übernommen aus dieser Rolle. */
function setzeZiel(a: Aufgabe, z: Aufgabenziel, vorher?: string | null) {
  delete a.rolle;
  delete a.vorherRolle;
  a.empfaengerId = z !== null && typeof z === 'object' ? null : z;
  if (z !== null && typeof z === 'object') a.rolle = z.rolle;
  if (vorher) a.vorherRolle = vorher;
}

/** Aufgaben anlegen, lesen, erledigen. */
export function speicherAufgaben(sp: SpeicherKontext) {
  const { mappen, aufgaben, mitMappe, istFuer } = sp;
  return {
    async aufgabenZurPassung(liste) {
      for (const { id, problem } of liste) {
        const offen = [...aufgaben.values()].find((a) => a.mappeId === id && a.art === 'passung' && !a.erledigt);
        if (problem) {
          const text = t('meldungen.repospeicher.passt-nicht-zur-definition', { problem });
          if (offen) offen.text = text;
          else if (mappen.has(id)) {
            const nid = randomUUID();
            aufgaben.set(nid, {
              id: nid,
              mappeId: id,
              empfaengerId: mappen.get(id)!.erstelltVon,
              art: 'passung',
              text,
              erstellt: jetzt(),
              erstelltVon: null,
              erledigt: null,
              erledigtVon: null,
            });
          }
        } else if (offen) offen.erledigt = jetzt();
      }
    },
    async legeAufgabeAn(a) {
      // Wie der eindeutige Index in PostgreSQL: je Mappe, Feld, Datum und Empfänger höchstens eine Frist.
      if (
        a.art === 'frist' &&
        [...aufgaben.values()].some(
          (x) =>
            x.art === 'frist' &&
            x.mappeId === a.mappeId &&
            x.feldKey === a.feldKey &&
            x.datum === a.datum &&
            (x.empfaengerId ?? x.rolle ?? null) === (a.empfaengerId ?? a.rolle ?? null),
        )
      )
        throw new Error('duplicate key value violates unique constraint "aufgaben_frist_idx"');
      const x = { ...kopie(a), erstellt: jetzt(), erledigt: null, erledigtVon: null };
      aufgaben.set(a.id, x);
      return kopie(x);
    },
    async holeAufgabe(id) {
      const a = aufgaben.get(id);
      return a && kopie(a);
    },
    async aufgabenVon(mappeId) {
      return [...aufgaben.values()]
        .filter((a) => a.mappeId === mappeId)
        .sort((a, b) => Number(!!a.erledigt) - Number(!!b.erledigt) || b.erstellt.localeCompare(a.erstellt))
        .map(kopie);
    },
    async aufgabenVonMappen(mappeIds) {
      const ids = new Set(mappeIds);
      return [...aufgaben.values()]
        .filter((a) => ids.has(a.mappeId))
        .sort(
          (a, b) =>
            a.mappeId.localeCompare(b.mappeId) || Number(!!a.erledigt) - Number(!!b.erledigt) || b.erstellt.localeCompare(a.erstellt),
        )
        .map(kopie);
    },
    async offeneAufgaben(f = {}) {
      return [...aufgaben.values()]
        .filter(
          (a) =>
            !a.erledigt &&
            mappen.has(a.mappeId) &&
            (!f.benutzerId || istFuer(a, f.benutzerId, f.rollen, f.admin)) &&
            (!f.mappeIds || f.mappeIds.includes(a.mappeId)),
        )
        .map(mitMappe);
    },
    async erledigteAufgaben(max) {
      return [...aufgaben.values()]
        .filter((a) => a.erledigt && mappen.has(a.mappeId))
        .sort((a, b) => b.erledigt!.localeCompare(a.erledigt!))
        .slice(0, max)
        .map(mitMappe);
    },
    async erledigeAufgabe(id, von) {
      const a = aufgaben.get(id);
      if (!a || a.erledigt) return false;
      a.erledigt = jetzt();
      a.erledigtVon = von;
      return true;
    },
    async aendereAufgabeText(id, text) {
      const a = aufgaben.get(id);
      if (a && !a.erledigt) a.text = text;
    },
    verlaengereFrist: async (id, datum, text) => verlaengereFrist(aufgaben.get(id), datum, text),
    async fristAufgaben(mappeIds) {
      return [...aufgaben.values()]
        .filter((a) => a.art === 'frist' && mappen.has(a.mappeId) && (!mappeIds || mappeIds.includes(a.mappeId)))
        .sort((a, b) => a.erstellt.localeCompare(b.erstellt))
        .map(mitMappe);
    },
  } satisfies RepoTeil;
}

/** Wechsel des Empfängers – weitergeben, Aufgaben einer Rolle übernehmen (#2244) – und welche Rollen gerade offene haben. */
export function speicherEmpfaengerwechsel(sp: SpeicherKontext) {
  const { aufgaben } = sp;
  return {
    async delegiereAufgabe(id, an, o = {}) {
      const a = aufgaben.get(id);
      if (!a) return;
      setzeZiel(a, an, o.vorherRolle);
      if (o.feldKey !== undefined) a.feldKey = o.feldKey;
    },
    async uebernimmAufgabe(id, benutzerId, rolleId) {
      const a = aufgaben.get(id);
      if (!a || a.erledigt || a.rolle !== rolleId) return false;
      setzeZiel(a, benutzerId, rolleId);
      return true;
    },
    async rollenMitOffenenAufgaben() {
      return [...new Set([...aufgaben.values()].flatMap((a) => (!a.erledigt && a.rolle ? [a.rolle] : [])))].sort();
    },
  } satisfies RepoTeil;
}

/** Aufgaben bei Personen ohne Leserecht (#798): Fälle und Leserecht auf Zeit. */
export function speicherFaelle(sp: SpeicherKontext) {
  const { mappen, aufgaben, faelle, mitMappeF } = sp;
  return {
    async faelleOhneLeserecht(f = {}) {
      return [...faelle.values()]
        .filter((x) => (!f.offen || !x.ende) && (!f.mappeIds || f.mappeIds.includes(x.mappeId)))
        .sort(
          (a, b) =>
            Number(!!a.ende) - Number(!!b.ende) || (b.ende ?? b.beginn).localeCompare(a.ende ?? a.beginn) || a.id.localeCompare(b.id),
        )
        .slice(0, f.max ?? 1000)
        .map(mitMappeF);
    },
    async legeFallAn(f) {
      if (
        [...faelle.values()].some(
          (x) => !x.ende && x.aufgabeId === f.aufgabeId && x.benutzerId === f.benutzerId && (x.rolle ?? null) === (f.rolle ?? null),
        )
      )
        return false;
      faelle.set(f.id, { ...f, beginn: jetzt(), ende: null, endeGrund: null, leserechtSeit: null, leserechtVon: null });
      return true;
    },
    async beendeFall(id, grund, zeit) {
      const x = faelle.get(id);
      if (!x || x.ende) return false;
      x.ende = zeit ?? jetzt();
      x.endeGrund = grund;
      return true;
    },
    async gibLeserechtAufZeit(id, von) {
      const x = faelle.get(id);
      if (!x || x.ende || x.leserechtSeit || !x.benutzerId) return false;
      x.leserechtSeit = jetzt();
      x.leserechtVon = von;
      return true;
    },
    async leserechteAufZeit(benutzerId) {
      return [...faelle.values()]
        .filter((f) => {
          const a = aufgaben.get(f.aufgabeId);
          return (
            f.benutzerId === benutzerId &&
            !f.ende &&
            f.leserechtSeit &&
            a &&
            !a.erledigt &&
            a.empfaengerId === benutzerId &&
            a.mappeId === f.mappeId &&
            mappen.has(f.mappeId)
          );
        })
        .map((f) => ({
          fallId: f.id,
          mappeId: f.mappeId,
          typId: mappen.get(f.mappeId)!.typId,
          aufgabeId: f.aufgabeId,
          aufgabentext: f.aufgabentext,
          seit: f.leserechtSeit!,
          von: f.leserechtVon,
        }));
    },
  } satisfies RepoTeil;
}

/** Auskunft für Benutzer (#471): Aufgaben an eine Person oder von ihr. */
export function speicherAufgabenDurch(sp: SpeicherKontext) {
  const { mappen, aufgaben, mitMappe, historie } = sp;
  return {
    async aufgabenBeiAnderen(benutzerId, erledigtSeit) {
      const weitergegeben = new Set(
        historie
          .filter((h) => h.art === 'aufgabe' && h.benutzerId === benutzerId && ('anId' in h.daten || 'anRolle' in h.daten))
          .map((h) => h.daten.aufgabe),
      );
      return [...aufgaben.values()]
        .filter(
          (a) =>
            mappen.has(a.mappeId) &&
            (!a.erledigt || a.erledigt >= erledigtSeit) &&
            (a.rolle || (a.empfaengerId && a.empfaengerId !== benutzerId)) &&
            ((a.erstelltVon === benutzerId && ['manuell', 'erinnerung'].includes(a.art)) || weitergegeben.has(a.id)),
        )
        .sort((a, b) => Number(!!a.erledigt) - Number(!!b.erledigt) || a.erstellt.localeCompare(b.erstellt))
        .slice(0, 200)
        .map(mitMappe);
    },
    async aufgabenDurch(benutzerId) {
      return [...aufgaben.values()]
        .filter((a) => mappen.has(a.mappeId) && [a.empfaengerId, a.erstelltVon, a.erledigtVon].includes(benutzerId))
        .sort((a, b) => b.erstellt.localeCompare(a.erstellt))
        .map(mitMappe);
    },
  } satisfies RepoTeil;
}

/** Antwortfrist einer Auskunft verlängern (#669): nur eine offene, noch nicht verlängerte. */
function verlaengereFrist(a: Aufgabe | undefined, datum: string, text: string): boolean {
  if (!a || a.erledigt || a.feldKey !== FRIST_SCHLUESSEL) return false;
  Object.assign(a, { datum, text, feldKey: FRIST_VERLAENGERT });
  return true;
}
