/**
 * Konfigurationsfehler im Bestand (#2306): was gespeichert ist, aber so nicht (mehr) wirkt – etwa eine Bedingung auf ein
 * gelöschtes Feld. Beim Speichern prüft Ablago dasselbe; hier geht es um das, was später kaputtging. Bestimmt bei jedem Laden der
 * Übersicht und des Betriebszustands (#1822), nur für die Bereiche der Person. Es ändert nichts: Ansichten laufen weiter.
 */
import type { Konfigurationsbefunde, Konfigurationsstelle } from '../../../shared/src/betriebszustand';
import { bedingungsProblem, typenDerSicht, type Sicht } from '../../../shared/src/sichten';
import { sichtRegelProblem } from '../../../shared/src/sichtrechte';
import { pruefeMuster } from '../../../shared/src/nummernkreis';
import { pruefeVorlage, type StempelVorlage } from '../../../shared/src/stempel';
import type { Mappentyp } from '../../../shared/src/model';
import type { Bereichskennung } from '../../../shared/src/werkbankansicht';

/** Woher die Prüfung den Bestand nimmt – der Routenkontext reicht es herein. */
export interface KonfigurationsQuellen {
  typen(): Promise<Mappentyp[]>;
  fehlerhafteTypen(): Promise<Mappentyp[]>;
  sichten(): Promise<Sicht[]>;
  nummernkreise(): Promise<Array<{ schluessel: string; name: string; muster: string }>>;
  stempel(): Promise<StempelVorlage[]>;
}

const stelle = (x: { id: string; name: string }): Konfigurationsstelle => ({ id: x.id, name: x.name });

/** Ansichten mit mindestens einer Bedingung ohne Wirkung – dieselbe Regel wie in der Liste der Ansichten. */
function sichtenOhneWirkung(sichten: Sicht[], typen: Mappentyp[]): Sicht[] {
  const ids = typen.map((x) => x.id);
  return sichten.filter((s) => {
    const eigene = typenDerSicht(s, ids).flatMap((id) => typen.find((x) => x.id === id) ?? []);
    return s.bedingungen.some((b) => bedingungsProblem(b, eigene));
  });
}

/** Stempel-Vorlagen, die sich so nicht mehr speichern ließen (unbekannter Platzhalter, leerer Text, doppelter Name …). */
const fehlerhafteStempel = (vorlagen: StempelVorlage[]): StempelVorlage[] =>
  vorlagen.filter(
    (v) =>
      Object.keys(
        pruefeVorlage(
          v,
          vorlagen.filter((x) => x.id !== v.id).map((x) => x.name),
        ),
      ).length,
  );

export async function konfigurationsbefunde(
  q: KonfigurationsQuellen,
  darf: (bereich: Bereichskennung) => boolean,
): Promise<Konfigurationsbefunde> {
  // Abgeschaltete Ansichten (#2314) wirken nirgends: Sie sind kein Fehler.
  const sichten = darf('sichten') ? (await q.sichten()).filter((s) => !s.aus) : [];
  return {
    bedingungen: sichten.length ? sichtenOhneWirkung(sichten, await q.typen()).map(stelle) : [],
    sichtrechte: sichten.filter((s) => s.berechtigungen?.regeln.some((r) => sichtRegelProblem(r, !!s.elternId))).map(stelle),
    nummernkreise: darf('nummernkreise')
      ? (await q.nummernkreise()).filter((k) => pruefeMuster(k.muster)).map((k) => ({ id: k.schluessel, name: k.name }))
      : [],
    stempel: darf('stempel') ? fehlerhafteStempel(await q.stempel()).map(stelle) : [],
    typen: darf('typen') ? (await q.fehlerhafteTypen()).map(stelle) : [],
  };
}
