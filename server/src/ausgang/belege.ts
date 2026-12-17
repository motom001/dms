/**
 * Belege als ZIP (#2005, Kern-Dialog `dms:belege-zip`): welche Mappen unter den Verknüpfungs-Registern einer Mappe
 * stehen (z. B. „Belege“ am Steuerjahr), und die Zeile der Übersicht je Beleg – Datum, Aussteller, Art, Betrag – aus
 * den gleichen Kennungen der Pakete (`datum`, `von`, `art`, `betrag`; Registry, REGELN.md „Gleiche Kennungen“).
 * Ordner- und Dateinamen im ZIP. Schicht 3 – ohne Zugriff auf Repo oder Rechte; das macht `AusgangExport.belegeZip`.
 */
import { typMehrzahl, typName } from '../../../shared/src/beschriftung';
import { formatiere, type Feld, type Mappe, type Mappentyp } from '../../../shared/src/model';
import { istTeilVerweis } from '../../../shared/src/teile';
import { t } from '../sprache/sprache';
import { eindeutig, sichererName } from '../export/export';

/** Ein Verweis auf die Mappe (aus `repo.rueckverweise`). */
interface Verweis {
  quelleId: string;
  quelleTypId: string;
  feldKey: string;
}

/**
 * Mappen, die die Verknüpfungs-Register des Typs zeigen: ohne gewählte Quellen alles, was auf die Mappe zeigt, sonst
 * nur die gewählten Typen und Felder – wie in der Oberfläche. Ohne die Mappe selbst und ohne Teile (#1209).
 */
export function belegIds(mappeId: string, typ: Mappentyp, verweise: Verweis[], typen: Map<string, Mappentyp>): string[] {
  const register = typ.register.filter((r) => r.art === 'verknuepfungen');
  if (!register.length) return [];
  const passt = (v: Verweis) =>
    register.some((r) => !r.quellen?.length || r.quellen.some((q) => q.typId === v.quelleTypId && q.feldKey === v.feldKey));
  const ids = verweise
    .filter((v) => v.quelleId !== mappeId && !istTeilVerweis(typen.get(v.quelleTypId), v.feldKey) && passt(v))
    .map((v) => v.quelleId);
  return [...new Set(ids)];
}

const hatWert = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && !v.length);

/** Das erste Feld aus `keys` mit Wert; ohne Treffer bei `art` das erste Feld dieser Feldart mit Wert. */
function feldMitWert(typ: Mappentyp, m: Mappe, keys: string[], art?: Feld['typ']): Feld | undefined {
  const felder = typ.felder.filter((f) => f.typ !== 'passwort' && hatWert(m.werte[f.key]));
  return keys.map((k) => felder.find((f) => f.key === k)).find(Boolean) ?? (art ? felder.find((f) => f.typ === art) : undefined);
}

/** Spalten der Übersicht in der Sprache der Person. */
export const belegKopf = () => [
  t('meldungen.export.belege-spalte-datum'),
  t('meldungen.export.belege-spalte-aussteller'),
  t('meldungen.export.belege-spalte-art'),
  t('meldungen.export.belege-spalte-betrag'),
  t('meldungen.export.belege-spalte-mappe'),
  t('meldungen.export.belege-spalte-dateien'),
];

/**
 * Zeile der Übersicht: Datum (`datum`, sonst `ausgestellt_am`, `ende`, `beginn`), Aussteller (`von`), Art (Mappentyp,
 * dazu der Wert von `art`), Betrag (`betrag`, sonst das erste Betragsfeld mit Wert, z. B. Bruttoarbeitslohn), Titel und
 * die Dateien im ZIP. Verweise mit Titeln nach den Rechten der Person (`titel`).
 */
export function belegZeile(m: Mappe, typ: Mappentyp, titel: (id: string | null | undefined) => string, dateien: string[]): string[] {
  const text = (f: Feld | undefined) => (f ? formatiere(f, m.werte[f.key], titel, { felder: typ.felder, werte: m.werte }) : '');
  const art = text(feldMitWert(typ, m, ['art']));
  return [
    text(feldMitWert(typ, m, ['datum', 'ausgestellt_am', 'ende', 'beginn'])),
    text(feldMitWert(typ, m, ['von'])),
    art ? `${typName(typ)}: ${art}` : typName(typ),
    text(feldMitWert(typ, m, ['betrag'], 'betrag')),
    m.titel?.trim() || t('meldungen.export.ohne-titel'),
    dateien.length ? dateien.join(', ') : t('meldungen.export.belege-ohne-dokument'),
  ];
}

/** Ordner je Mappentyp: die Mehrzahl („Steuernachweise“), sonst der Name. */
export const belegOrdner = (typ: Mappentyp | undefined) =>
  sichererName((typ && (typMehrzahl(typ) || typName(typ))) || t('meldungen.export.ohne-namen'), 60);

/**
 * Dateinamen der Dokumente eines Belegs: bei einem Dokument der Titel der Mappe mit der Endung der Datei, bei mehreren
 * „Titel – Dateiname“. `vergeben` hält die Namen im selben Ordner eindeutig (klein geschrieben).
 */
export function belegDateinamen(titel: string | null | undefined, namen: string[], vergeben: Set<string>): string[] {
  const kern = sichererName(titel?.trim() || t('meldungen.export.ohne-titel'), 80);
  const roh = namen.map((n) => {
    const punkt = n.lastIndexOf('.');
    return namen.length === 1 ? `${kern}${punkt > 0 ? n.slice(punkt) : ''}` : sichererName(`${kern} – ${n}`, 120);
  });
  // `eindeutig` je Aufruf, darum mit den schon vergebenen Namen davor und danach wieder abgeschnitten.
  const alle = eindeutig([...vergeben, ...roh]).slice(vergeben.size);
  for (const n of alle) vergeben.add(n.toLowerCase());
  return alle;
}
