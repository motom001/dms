import { useEffect, useState, type KeyboardEvent } from 'react';
import { typName } from '../../../shared/src/beschriftung';
import { zieleVon, type Mappentyp } from '../../../shared/src/model';
import { mappenApi, type MappeDetails } from '../api/mappen';
import { useDaten } from '../daten';
import { titelOder } from '../seiten';
import { t } from '../sprache';
import { stammdatenZuerst } from './stammdaten';

/**
 * „Was hängt daran?“ beim Zuordnen (#1691): Unter der Kurzansicht der gewählten Mappe ein kleiner Baum mit den Mappen,
 * die auf sie verweisen oder auf die sie verweist (z. B. Organisation → Konten und Verträge → letzte Belege). Jeder
 * Eintrag lässt sich direkt als Ziel wählen – über die Bank zum richtigen Konto in zwei Klicks.
 *
 * - Höchstens zwei Ebenen unter der Mappe; die zweite lädt erst beim Aufklappen. Je Ebene `JE_EBENE` Einträge, darunter
 *   „Weitere anzeigen (…)“. Stammdaten vor Belegen wie bei der gruppierten Suche (#1690).
 * - Nur Mappen, die die Person lesen darf (der Server liefert nicht lesbare als `verborgen`, sie fehlen hier), und nur
 *   Typen, in die Dokumente passen (`ziele`).
 * - Tastatur (Muster „Baum“): ein Eintrag ist per Tab erreichbar, Pfeil hoch/runter wandert, Pfeil rechts klappt auf,
 *   Pfeil links klappt zu bzw. springt zum übergeordneten Eintrag, Enter wählt.
 */

/** Einträge je Ebene, bevor „Weitere anzeigen (…)“ steht. */
const JE_EBENE = 5;

/** Ein Nachbar im Baum: eine Mappe, die verweist oder auf die verwiesen wird. */
export interface Nachbar {
  id: string;
  typId: string;
  titel: string;
}

/**
 * Nachbarn einer Mappe (#1691): Verweise aus ihren Feldern und Rückverweise auf sie – ohne die Mappe selbst, ohne
 * `ohne` (z. B. die Ebene darüber), ohne nicht lesbare und nur in Typen aus `ziele`; je Mappe einmal, Stammdaten zuerst,
 * innerhalb eines Typs die neuesten zuerst (Rückverweise kommen ältere zuerst).
 */
export function nachbarnVon(
  d: MappeDetails,
  typ: Mappentyp | undefined,
  ziele: Mappentyp[],
  alle: Mappentyp[],
  ohne: string[] = [],
): Nachbar[] {
  const erlaubt = new Set(ziele.map((x) => x.id));
  const weg = new Set([d.mappe.id, ...ohne]);
  const aus: Nachbar[] = [];
  const nimm = (n: Nachbar) => {
    if (weg.has(n.id) || !erlaubt.has(n.typId)) return;
    weg.add(n.id);
    aus.push(n);
  };
  for (const f of typ?.felder ?? []) {
    if (f.typ !== 'referenz' || !zieleVon(f).length) continue;
    const wert = d.mappe.werte[f.key];
    for (const id of (Array.isArray(wert) ? wert : [wert]).filter((x): x is string => typeof x === 'string' && !!x)) {
      const b = d.bezuege[id];
      if (b && !b.verborgen) nimm({ id, typId: b.typId, titel: b.titel });
    }
  }
  for (const r of [...d.rueckverweise].reverse()) if (!r.verborgen) nimm({ id: r.quelleId, typId: r.quelleTypId, titel: r.titel });
  const reihe = stammdatenZuerst(ziele, alle).map((x) => x.id);
  return aus
    .map((n, i) => ({ n, i }))
    .sort((a, b) => reihe.indexOf(a.n.typId) - reihe.indexOf(b.n.typId) || a.i - b.i)
    .map((x) => x.n);
}

/** Ein sichtbarer Eintrag des Baums, in der Reihenfolge auf dem Bildschirm (für die Pfeiltasten). */
type Zeile =
  | { art: 'mappe'; n: Nachbar; ebene: 1 | 2; eltern?: string; offen?: boolean; pos: number; von: number }
  | { art: 'mehr'; schluessel: string; zahl: number; ebene: 1 | 2; eltern?: string; pos: number; von: number };

export function WasHaengtDaran({ details, ziele, waehle }: { details: MappeDetails; ziele: Mappentyp[]; waehle(n: Nachbar): void }) {
  const d = useDaten();
  const wurzel = details.mappe.id;
  const typVon = (id: string) => {
    const x = d.typ(id);
    return x ? typName(x) : '';
  };
  const ebene1 = nachbarnVon(details, d.typ(details.mappe.typId), ziele, d.typen);
  // Aufgeklappte Einträge der ersten Ebene mit ihren Nachbarn (geladen beim ersten Aufklappen) und „Weitere“ je Liste.
  const [kinder, setKinder] = useState<Record<string, Nachbar[] | null>>({});
  const [offen, setOffen] = useState<string[]>([]);
  const [alle, setAlle] = useState<string[]>([]);
  const [aktiv, setAktiv] = useState(0);
  useEffect(() => {
    setKinder({});
    setOffen([]);
    setAlle([]);
    setAktiv(0);
  }, [wurzel]);

  const zeilen: Zeile[] = [];
  const liste = (l: Nachbar[], schluessel: string, ebene: 1 | 2, eltern?: string) => {
    const zeige = alle.includes(schluessel) ? l : l.slice(0, JE_EBENE);
    // Position je Liste für Bildschirmleser („2 von 6“), „Weitere anzeigen“ zählt mit.
    const von = zeige.length + (zeige.length < l.length ? 1 : 0);
    for (const [i, n] of zeige.entries()) {
      zeilen.push({ art: 'mappe', n, ebene, eltern, offen: ebene === 1 ? offen.includes(n.id) : undefined, pos: i + 1, von });
      if (ebene === 1 && offen.includes(n.id) && kinder[n.id]) liste(kinder[n.id]!, n.id, 2, n.id);
    }
    if (zeige.length < l.length) zeilen.push({ art: 'mehr', schluessel, zahl: l.length - zeige.length, ebene, eltern, pos: von, von });
  };
  liste(ebene1, wurzel, 1);
  if (!ebene1.length) return null;
  const jetzt = Math.min(aktiv, zeilen.length - 1);

  const klappe = (n: Nachbar, auf: boolean) => {
    if (!auf) return setOffen((o) => o.filter((x) => x !== n.id));
    setOffen((o) => [...o, n.id]);
    if (kinder[n.id] !== undefined) return;
    setKinder((k) => ({ ...k, [n.id]: null }));
    mappenApi.mappe(n.id).then(
      (x) =>
        setKinder((k) => ({ ...k, [n.id]: nachbarnVon(x, d.typ(x.mappe.typId), ziele, d.typen, [wurzel, ...ebene1.map((e) => e.id)]) })),
      () => setKinder((k) => ({ ...k, [n.id]: [] })),
    );
  };
  const tu = (z: Zeile) => (z.art === 'mehr' ? setAlle((a) => [...a, z.schluessel]) : waehle(z.n));
  const fokus = (i: number) => {
    setAktiv(i);
    // Die Zeile steht schon da: gleich fokussieren, damit eine schnelle nächste Taste schon dort ankommt.
    const id = `ue-baum-${wurzel}-${i}`;
    const da = document.getElementById(id);
    if (da) da.focus();
    else window.setTimeout(() => document.getElementById(id)?.focus(), 0);
  };
  function taste(e: KeyboardEvent<HTMLElement>, i: number) {
    const z = zeilen[i];
    const mappe = z.art === 'mappe' ? z : null;
    const eltern = z.eltern ? zeilen.findIndex((x) => x.art === 'mappe' && x.n.id === z.eltern) : -1;
    const ziel: Record<string, (() => void) | false> = {
      ArrowDown: i < zeilen.length - 1 && (() => fokus(i + 1)),
      ArrowUp: i > 0 && (() => fokus(i - 1)),
      Home: () => fokus(0),
      End: () => fokus(zeilen.length - 1),
      ArrowRight: !!mappe && mappe.ebene === 1 && !mappe.offen && (() => klappe(mappe.n, true)),
      ArrowLeft: mappe?.offen ? () => klappe(mappe.n, false) : eltern >= 0 && (() => fokus(eltern)),
      Enter: () => tu(z),
      ' ': () => tu(z),
    };
    const tun = ziel[e.key];
    if (!tun) return;
    e.preventDefault();
    tun();
  }

  return (
    <div className="ue-baum">
      <p className="ueber" id={`ue-baum-${wurzel}`}>
        {t('ablage.uebernehmen.was-haengt-daran')}
      </p>
      <ul role="tree" aria-labelledby={`ue-baum-${wurzel}`}>
        {zeilen.map((z, i) => (
          <BaumZeile
            key={z.art === 'mappe' ? `${z.eltern ?? ''}/${z.n.id}` : `mehr:${z.schluessel}`}
            z={z}
            id={`ue-baum-${wurzel}-${i}`}
            aktiv={i === jetzt}
            kinder={z.art === 'mappe' ? kinder[z.n.id] : undefined}
            typ={z.art === 'mappe' ? typVon(z.n.typId) : ''}
            fokus={() => setAktiv(i)}
            taste={(e) => taste(e, i)}
            tu={() => tu(z)}
            klappe={() => z.art === 'mappe' && klappe(z.n, !z.offen)}
          />
        ))}
      </ul>
    </div>
  );
}

/** Ein Eintrag des Baums: Mappe mit Typ (erste Ebene mit Pfeil zum Aufklappen) oder „Weitere anzeigen (…)“. */
function BaumZeile(p: {
  z: Zeile;
  id: string;
  aktiv: boolean;
  kinder: Nachbar[] | null | undefined;
  typ: string;
  fokus(): void;
  taste(e: KeyboardEvent<HTMLElement>): void;
  tu(): void;
  klappe(): void;
}) {
  const { z } = p;
  const klappbar = z.art === 'mappe' && z.ebene === 1;
  const offen = z.art === 'mappe' && !!z.offen;
  return (
    <li
      id={p.id}
      role="treeitem"
      aria-level={z.ebene}
      aria-setsize={z.von}
      aria-posinset={z.pos}
      aria-expanded={klappbar ? offen : undefined}
      aria-selected={false}
      tabIndex={p.aktiv ? 0 : -1}
      className={`ue-baum-eintrag ebene-${z.ebene}${z.art === 'mehr' ? ' mehr' : ''}`}
      onFocus={p.fokus}
      onKeyDown={p.taste}
      onClick={p.tu}>
      {klappbar && (
        // Aufklappen mit der Maus; mit der Tastatur Pfeil rechts/links am Eintrag.
        <span
          aria-hidden="true"
          className="ue-baum-pfeil"
          onClick={(e) => {
            e.stopPropagation();
            p.klappe();
          }}>
          {offen ? '▾' : '▸'}
        </span>
      )}
      {z.art === 'mappe' ? (
        <span>
          {titelOder(z.n.titel)} <span className="leise klein">· {p.typ}</span>
          {offen && p.kinder === null && <span className="leise klein"> {t('felder.auswahl.lade')}</span>}
          {offen && p.kinder?.length === 0 && <span className="leise klein"> {t('ablage.uebernehmen.haengt-nichts')}</span>}
        </span>
      ) : (
        <span className="leise klein">{t('felder.auswahl.weitere', { zahl: z.zahl })}</span>
      )}
    </li>
  );
}
