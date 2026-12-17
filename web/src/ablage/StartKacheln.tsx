import { useEffect, useRef, useState } from 'react';
import { LISTE_ZEILEN, type KachelGroesse } from '../../../shared/src/startkacheln';
import { sichtName } from '../../../shared/src/beschriftung';
import type { Sicht } from '../../../shared/src/sichten';
import type { BaumKnoten } from '../../../shared/src/baum';
import { gebietsschema } from '../../../shared/src/sprache';
import { mappenApi } from '../api/mappen';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { titelOder } from '../seiten';
import { t } from '../sprache';
import { AnsichtSymbol, Symbol } from '../Symbol';
import { Kachel } from '../bausteine';

/**
 * Kacheln, die man sich auf die Startseite holt (#2142): eine gespeicherte Ansicht als Zahl oder als Liste und eine
 * angeheftete Mappe. Was sie zeigen, kommt bei jedem Abruf vom Server mit den Rechten des Benutzers – eine Ansicht, die
 * er nicht (mehr) sieht, oder eine Mappe, die er nicht lesen darf, erscheint nicht (im Anpassen-Modus als Hinweis).
 */

/** Nachladen wie die übrigen Kacheln (#919): bei `stand` neu, bei `frisch` ruhig; ein Fehler beim Nachladen lässt Altes stehen. */
function useNachgeladen<T>(laden: () => Promise<T>, schluessel: string): { wert: T | null; fehler: boolean } {
  const d = useDaten();
  const [wert, setWert] = useState<T | null>(null);
  const [fehler, setFehler] = useState(false);
  // `laden` ist bei jedem Zeichnen neu; neu geladen wird nur bei anderem Schlüssel oder Stand der Ablage.
  const lade = useRef(laden);
  lade.current = laden;
  useEffect(() => {
    let aktuell = true;
    lade.current().then(
      (x) => {
        if (!aktuell) return;
        setWert(x);
        setFehler(false);
      },
      () => {
        if (aktuell) setFehler(true);
      },
    );
    return () => {
      aktuell = false;
    };
  }, [schluessel, d.stand, d.frisch]);
  return { wert, fehler };
}

function SichtTitel({ sicht }: { sicht: Sicht }) {
  return sicht.symbol ? (
    <>
      <AnsichtSymbol name={sicht.symbol} /> {sichtName(sicht)}
    </>
  ) : (
    sichtName(sicht)
  );
}

/** Ansicht als Zahl („5 · Verträge, die bald enden“): dieselbe Zahl wie links bei der Ansicht. */
export function SichtZahlKachel({ sicht, name }: { sicht: Sicht; name: string }) {
  const d = useDaten();
  const zahl = d.zahlenDa && !d.zahlVeraltet('sicht', sicht.id) ? (d.zaehler.sichten?.[sicht.id] ?? 0) : null;
  return (
    <Kachel name={name} to={`/ablage/${sicht.id}`} titel={<SichtTitel sicht={sicht} />} wert={zahl} leer={t('ablage.startseite.leer')} />
  );
}

/** Ansicht als Liste: die ersten Mappen der Ansicht (3, 5 oder 8 nach Größe), darunter „Alle anzeigen ›“. */
export function SichtListeKachel({ sicht, groesse, name }: { sicht: Sicht; groesse: KachelGroesse; name: string }) {
  const zeilen = LISTE_ZEILEN[groesse];
  const { wert, fehler } = useNachgeladen(() => mappenApi.seite(sicht.id, 0, zeilen), `${sicht.id}:${zeilen}`);
  const titel = `start-${name}`;
  return (
    <section className="startliste" data-kachel={name} aria-labelledby={titel}>
      <div className="zl-kopf">
        <h2 id={titel} className="h3">
          <SichtTitel sicht={sicht} />
        </h2>
        {wert && wert.gesamt > 0 && <span className="leise klein">{wert.gesamt.toLocaleString(gebietsschema())}</span>}
        <Link to={`/ablage/${sicht.id}`} className="verweis klein">
          {t('ablage.startseite.alle-anzeigen')}
        </Link>
      </div>
      {fehler && !wert ? (
        <p className="leise">{t('ablage.startseite.kachel.fehler')}</p>
      ) : !wert ? (
        <p className="leise">{t('ablage.startseite.kachel.laedt')}</p>
      ) : wert.mappen.length === 0 ? (
        <p className="leise">{t('ablage.startseite.leer')}</p>
      ) : (
        <ul className="mappenliste">
          {wert.mappen.slice(0, zeilen).map((m) => (
            <li key={m.id}>
              <Link to={`/ablage/start/${m.id}`} className="eintrag">
                <span className="titel">{titelOder(m.titel)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Angeheftete Mappe (#2142): Titel und Mappentyp, darunter die Mappen, die mit ihr verknüpft sind (eine Ebene des Baums,
 * nur lesbare). Darf der Benutzer sie nicht (mehr) lesen oder ist sie gelöscht, kommt nichts – auch kein Titel.
 */
export function MappeKachel({
  id,
  groesse,
  name,
  fehlt,
  titel: meldeTitel,
}: {
  id: string;
  groesse: KachelGroesse;
  name: string;
  /** Wird gerufen, wenn die Mappe nicht (mehr) lesbar ist – die Startseite blendet die Kachel dann aus. */
  fehlt(): void;
  /** Titel für die Leiste im Anpassen-Modus, sobald er geladen ist. */
  titel?(titel: string): void;
}) {
  const d = useDaten();
  const zeilen = LISTE_ZEILEN[groesse];
  const { wert, fehler } = useNachgeladen(() => mappenApi.baum(id, { tiefe: 1, max: zeilen + 1 }), `${id}:${zeilen}`);
  useEffect(() => {
    if (fehler) fehlt();
  }, [fehler, fehlt]);
  const start = wert?.knoten.find((k) => k.ebene === 0);
  const startTitel = start ? titelOder(start.titel) : null;
  useEffect(() => {
    if (startTitel) meldeTitel?.(startTitel);
  }, [startTitel, meldeTitel]);
  if (fehler) return null;
  const kinder: BaumKnoten[] = wert ? wert.knoten.filter((k) => k.ebene === 1).slice(0, zeilen) : [];
  const titel = `start-${name}`;
  return (
    <section className="startliste startmappe" data-kachel={name} aria-labelledby={titel}>
      <div className="zl-kopf">
        <h2 id={titel} className="h3">
          <Symbol name="pin" /> {start ? titelOder(start.titel) : t('ablage.startseite.kachel.laedt')}
        </h2>
        {start && <span className="leise klein">{d.typ(start.typId)?.name ?? start.typ}</span>}
        <Link to={`/ablage/start/${id}`} className="verweis klein">
          {t('ablage.startseite.kachel.oeffnen')}
        </Link>
      </div>
      {wert &&
        (kinder.length === 0 ? (
          <p className="leise">{t('ablage.startseite.kachel.keine-verknuepften')}</p>
        ) : (
          <ul className="mappenliste">
            {kinder.map((k) => (
              <li key={k.id}>
                <Link to={`/ablage/start/${k.id}`} className="eintrag">
                  <span className="titel">{titelOder(k.titel)}</span>
                  <span className="unter">{d.typ(k.typId)?.name ?? k.typ}</span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
