import type { ReactNode } from 'react';
import { typName } from '../../../../shared/src/beschriftung';
import type { Mappe, Mappentyp } from '../../../../shared/src/model';
import { Auswahl, beschriftungVon, type AuswahlEintrag, type AuswahlGruppe } from '../../bausteine';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';

/** So viele zuletzt geöffnete Mappen stehen oben unter „Vorschläge“. */
const VORSCHLAEGE = 5;
/** Einträge zum Anlegen beginnen so; der Rest ist die id des Mappentyps. */
const NEU = 'neu:';

export interface VerweisAuswahlProps {
  /** id des Suchfelds; steht darüber eine Beschriftung (`Feld`), nennt sich das Feld nach ihr. */
  id: string;
  /** Name, wo keine Beschriftung darüber steht (#1217). */
  eingabeLabel?: string;
  /** Name, falls es auch keine Beschriftung gibt: die Zieltypen. */
  namen: string;
  platzhalter: string;
  eingabe: string;
  setEingabe(v: string): void;
  /** Beim ersten Fokus: erst dann laden die Vorschläge. */
  oeffne(): void;
  /** Die passenden Mappen, `null` lädt noch. */
  auswahl: Mappe[] | null;
  /** Mehrere Zieltypen (#1036): je Typ eine Gruppe; sonst `null`. */
  typen: Mappentyp[] | null;
  /** Zuletzt geöffnete Mappen mit Rang (0 zuerst). */
  zuletzt: Map<string, number> | null;
  leerText: string;
  fuss?: ReactNode;
  anlegen: { typ: Mappentyp; text: string; gesperrt: boolean }[];
  legeAn(typId: string): void;
  waehle(m: Mappe): void;
}

/**
 * Verweisfeld mit dem gemeinsamen Auswahlfeld (#2192): oben „Vorschläge“ (zuletzt geöffnete Mappen, solange nichts
 * getippt ist), darunter alle mit Überschrift – bei mehreren Zieltypen je Typ –, und als letzte Zeilen „+ … anlegen“, je
 * Typ eine, was auch getippt ist. Passt nichts, steht „… nicht gefunden“ darüber. Gesucht wird auf dem Server (wie
 * bisher), das Auswahlfeld filtert nicht selbst.
 */
export function VerweisAuswahl(p: VerweisAuswahlProps) {
  const leer = p.eingabe.trim() === '';
  const vorschlaege = leer ? zuletztGeoeffnet(p.auswahl ?? [], p.zuletzt).map(eintrag) : [];
  return (
    <div onFocus={p.oeffne}>
      <Auswahl
        id={p.id}
        className="verweis-auswahl"
        beschriftung={p.eingabeLabel ?? p.namen}
        labelledBy={p.eingabeLabel ? undefined : beschriftungVon(p.id)}
        platzhalter={p.platzhalter}
        nichts={p.leerText}
        gruppen={gruppen(p.auswahl ?? [], p.typen, vorschlaege.length > 0)}
        vorschlaege={vorschlaege}
        actions={p.anlegen.map(({ typ, text, gesperrt }) => ({ id: NEU + typ.id, label: text, disabled: gesperrt }))}
        filter={false}
        query={p.eingabe}
        onQueryChange={p.setEingabe}
        busy={p.auswahl === null}
        foot={p.fuss || undefined}
        waehle={(e) => {
          if (e.id.startsWith(NEU)) return p.legeAn(e.id.slice(NEU.length));
          const m = p.auswahl?.find((x) => x.id === e.id);
          if (m) p.waehle(m);
        }}
      />
    </div>
  );
}

const eintrag = (m: Mappe): AuswahlEintrag => ({ id: m.id, label: titelOder(m.titel) });

/** Die zuletzt geöffneten unter den passenden Mappen, die jüngste zuerst. */
function zuletztGeoeffnet(auswahl: Mappe[], zuletzt: Map<string, number> | null) {
  if (!zuletzt?.size) return [];
  return auswahl
    .filter((m) => zuletzt.has(m.id))
    .sort((a, b) => (zuletzt.get(a.id) ?? 0) - (zuletzt.get(b.id) ?? 0))
    .slice(0, VORSCHLAEGE);
}

/** Je Zieltyp eine Gruppe (#1036); bei einem Typ eine, die „Alle“ heißt, sobald Vorschläge darüber stehen. */
function gruppen(auswahl: Mappe[], typen: Mappentyp[] | null, mitVorschlaegen: boolean): AuswahlGruppe[] {
  if (!typen) return [{ ...(mitVorschlaegen ? { title: t('felder.verweis.alle') } : {}), items: auswahl.map(eintrag) }];
  return typen.map((typ) => ({ title: typName(typ), items: auswahl.filter((m) => m.typId === typ.id).map(eintrag) }));
}
