/** Weg `steckbrief` (#2331): Standardbriefe, die ein Paket genau beschreibt (shared/src/steckbriefe.ts). */
import type { findeAngaben } from '../../../shared/src/erkennung';
import { fehlendePflichtfelder } from '../../../shared/src/erkennung';
import { mitSteckbriefGruende, type Klassbeleg, type Typgrund } from '../../../shared/src/klassifizierung';
import type { Mappentyp } from '../../../shared/src/model';
import { mitSteckbrief, STECKBRIEF_SICHERHEIT, steckbriefFund, type SteckbriefFund } from '../../../shared/src/steckbriefe';

/** Der passende Steckbrief (#2331), wenn sein Mappentyp zur Wahl steht. */
export function steckbriefFuer(
  text: string,
  pakete: Parameters<typeof steckbriefFund>[1],
  ziele: readonly Mappentyp[],
): SteckbriefFund | null {
  const f = steckbriefFund(text, pakete);
  return f && ziele.some((x) => x.id === f.typId) ? f : null;
}

/** Ein Beleg, der allein für „sicher“ reicht. */
export const steckbriefBeleg = (f: SteckbriefFund | null): Array<Klassbeleg & { typId: string }> =>
  f
    ? [
        {
          typId: f.typId,
          weg: 'steckbrief',
          sicherheit: STECKBRIEF_SICHERHEIT,
          wort: f.steckbrief.name,
          fundstelle: f.fundstelle,
          gefunden: f.gefunden,
          von: f.steckbrief.merkmale.length,
        },
      ]
    : [];

/** Pflichtfelder ohne Wert im Dokument (#1693); mit Steckbrief (#2331) zählen seine Werte und Wörter mit. */
export function ohneWert(
  zt: Mappentyp,
  text: string,
  angaben: ReturnType<typeof findeAngaben>,
  o: { gruppen: readonly (readonly string[])[]; steckbrief: SteckbriefFund | null },
) {
  const s = o.steckbrief?.typId === zt.id ? o.steckbrief.steckbrief : null;
  const fehlt = fehlendePflichtfelder(s ? mitSteckbrief(zt, s) : zt, text, angaben, { gruppen: o.gruppen });
  return s ? fehlt.filter((f) => !(f.key in (s.werte ?? {}))) : fehlt;
}

/** Kennt ein Steckbrief den Brief, widersprechen fehlende Überschrift, Wörter und Beispiele nicht mehr. */
export const gruendeMitBrief = (g: Typgrund[], typId: string, f: SteckbriefFund | null) =>
  typId === f?.typId ? mitSteckbriefGruende(g) : g;
