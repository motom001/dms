/**
 * Prüfung eines Mappentyps im Bestand (aus mappentypen.dienst.ts): vor dem Speichern und für die Übersicht der Werkbank,
 * die Fehler in schon gespeicherten Mappentypen meldet (#2306).
 */
import {
  pruefeMappentyp,
  zielErlaubt,
  type Mappentyp,
  type MappentypDaten,
  type Pruefergebnis,
  type Systemtyp,
} from '../../../shared/src/model';
import { abschnittName, anzeigeProblemeVon } from '../../../shared/src/anzeige';
import { auswahlProbleme } from '../../../shared/src/sichten';
import { uebergeordneterTyp } from '../../../shared/src/teile';
import { t } from '../sprache/sprache';

/**
 * Tabellen (#1030) anderer Typen, die Mappen dieses Typs über eines seiner Verweisfelder zeigen: Das Feld muss bleiben
 * und weiter auf ihren Typ zeigen – sonst stünde dort eine Tabelle ohne Quelle. Je Tabelle ohne Quelle eine Meldung.
 */
function gebrauchteQuellen(d: MappentypDaten, eigeneId: string, alle: Mappentyp[]): string[] {
  return alle
    .filter((x) => x.id !== eigeneId)
    .flatMap((andere) =>
      andere.felder
        .filter((x) => x.typ === 'tabelle' && x.quelle?.typId === eigeneId)
        .flatMap((f) => {
          const v = d.felder.find((x) => x.key === f.quelle!.feldKey);
          return !v || v.typ !== 'referenz' || !zielErlaubt(v, andere.id)
            ? [t('meldungen.tabelle.quelle-gebraucht', { feld: v?.label || f.quelle!.feldKey, tabelle: f.label, typ: andere.name })]
            : [];
        }),
    );
}
/** Ist Teil einer anderen Mappe (#1031): Zieltyp und Teile anderer Typen für die Prüfung (keine Ketten). */
const teilKontext = (alle: Mappentyp[], system?: Systemtyp | null) => ({
  system: system ?? null,
  typVon: (id: string) => alle.find((x) => x.id === id),
  teiltypenAuf: (id: string) => alle.filter((x) => x.id !== id && uebergeordneterTyp(x) === id).map((x) => x.name),
});

/** Was an diesem Mappentyp nicht stimmt; `alle` samt ihm selbst, `nummernkreise` als Schlüssel. */
export function typProbleme(
  d: MappentypDaten,
  { eigeneId, system, alle, nummernkreise }: { eigeneId: string; system?: Systemtyp | null; alle: Mappentyp[]; nummernkreise: string[] },
): Pruefergebnis {
  const p = pruefeMappentyp(d, {
    eigeneId,
    namenAndererTypen: alle.filter((t) => t.id !== eigeneId).map((t) => t.name),
    schluesselAndererTypen: alle.filter((t) => t.id !== eigeneId && t.schluessel).map((t) => t.schluessel!),
    existiertTyp: (id) => alle.some((t) => t.id === id),
    felderVon: (id) => alle.find((t) => t.id === id)?.felder,
    typVon: (id) => alle.find((t) => t.id === id),
    nummernkreise,
    auswahlProbleme: (bed, felder, eigene) => auswahlProbleme(bed, { felder }, eigene),
    teile: teilKontext(alle, system),
  });
  // Anzeigen, wenn … (#1033): Bedingungen auf Felder dieses Typs; ein Abschnitt nie auf eigene Felder.
  for (const [wo, liste] of Object.entries(anzeigeProblemeVon(d, (x) => x === eigeneId || alle.some((y) => y.id === x)))) {
    if (wo.startsWith('feld:')) {
      const i = d.felder.findIndex((f) => `feld:${f.key}` === wo);
      (p.felder[String(i)] ??= []).push(...liste);
    } else {
      const [rk, vor] = wo.slice('abschnitt:'.length).split('.');
      const r = d.register.find((x) => x.key === rk);
      const a = r?.abschnitte?.find((x) => x.vor === vor);
      const name = a ? abschnittName(a, d) : vor;
      p.allgemein.push(...liste.map((x) => t('meldungen.dienst.anzeige-abschnitt', { name, problem: x })));
    }
  }
  p.allgemein.push(...gebrauchteQuellen(d, eigeneId, alle));
  return p;
}
