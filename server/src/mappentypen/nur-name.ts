/**
 * Mappentypen ohne Zugriff (#2605): Wer Mappen eines Typs weder lesen noch anlegen darf, bekommt von ihm nur den Namen.
 * Die eine Bedingung dafür, für alles, was den Aufbau eines Typs zeigt oder in Meldungen nennt.
 */
import type { Mappentyp } from '../../../shared/src/model';
import { rechteUebersicht } from '../../../shared/src/rechte';
import type { Zugriff } from '../kern';

/** Ein Mappentyp nur mit dem, was ihn benennt und einordnet (#2605): ohne Felder, Register und Listen, nirgends zur Wahl. */
function nurName(t: Mappentyp): Mappentyp {
  return {
    id: t.id,
    name: t.name,
    schluessel: t.schluessel,
    mehrzahl: t.mehrzahl,
    beschriftungen:
      t.beschriftungen &&
      Object.fromEntries(Object.entries(t.beschriftungen).map(([l, x]) => [l, { name: x?.name, mehrzahl: x?.mehrzahl }])),
    paket: t.paket,
    system: t.system,
    teilVon: t.teilVon,
    erstellt: t.erstellt,
    geaendert: t.geaendert,
    beschreibung: '',
    titelVorlage: '',
    felder: [],
    register: [],
    trefferlisten: [],
    trefferliste: [],
    erstellenErlaubt: false,
    ausPost: false,
  };
}

export const darfAnlegen = (typ: Mappentyp, z: Zugriff) => rechteUebersicht(typ, z.wer, z.a).C !== 'nie';

/** Darf die Person den Aufbau des Typs sehen? Der Lesefilter kennt auch das Leserecht auf Zeit (#798); null = alles lesbar. */
export function kenntAufbau(typ: Mappentyp, z: Zugriff): boolean {
  // Paketkonten haben ohnehin nur ihre bestätigten Typen; Systemtypen braucht die Oberfläche immer ganz.
  if (z.admin || z.paket || typ.system || !z.lesen) return true;
  return z.lesen.offen.includes(typ.id) || z.lesen.je.some((x) => x.typId === typ.id) || darfAnlegen(typ, z);
}

export const gekuerzt = <T extends Mappentyp>(typ: T, z: Zugriff): T | Mappentyp => (kenntAufbau(typ, z) ? typ : nurName(typ));
