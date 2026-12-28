import { useEffect, useState, type ReactNode } from 'react';
import { feldLabel, typName } from '../../../../shared/src/beschriftung';
import { rechtsbuendig } from '../../../../shared/src/feldarten';
import { darfErstellen, type Mappe, type Mappentyp } from '../../../../shared/src/model';
import { gebietsschema } from '../../../../shared/src/sprache';
import { VERKNUEPFUNGEN_JE_GRUPPE, VERKNUEPFUNGEN_WEITERE } from '../../../../shared/src/verknuepfungen';
import { mappenApi, type Bezuege, type Rueckverweis } from '../../api/mappen';
import { Aufklapper, Knopf, KnopfLink, type KnopfSperre } from '../../bausteine';
import { useDaten } from '../../daten';
import { geheZu, Link } from '../../ort';
import { Ehemalig } from '../../Person';
import { titelOder } from '../../seiten';
import { t, tn } from '../../sprache';
import { spaltenName, zelle } from '../spalten';
import { ordneGruppen, type VerknuepfungsGruppe } from './hilfen';
import s from './Verknuepfungen.module.css';

/* ---------- Verknüpfungsregister ---------- */

/** Warum sich die Mappe nicht löschen lässt: Grund und ggf. die Mappen, die noch verweisen (#79). */
export interface Loeschsperre {
  grund: string;
  rueckverweise?: Rueckverweis[];
  /** Weitere, die `rueckverweise` nicht nennt (#2653). */
  weitere?: number;
}

/**
 * „Mappe löschen“ mit der Begründung auf Klick (#423): Ist Löschen gesperrt (Verweise, Archivmodus, fehlendes Recht),
 * ist der Knopf in der Speicherleiste gesperrt aus einem Grund (#1210, Leitsatz 6) – gestrichelt mit Schloss und ⓘ; ein
 * Klick öffnet die Erklärung direkt am Knopf mit den verweisenden Mappen. Bildschirmleser hören den Grund schon am Knopf.
 *
 * `wege`: weitere Löschwege, die trotz Sperre gehen – sie stehen in der Erklärung unter „Stattdessen“ als Knöpfe
 * (z. B. „Mit verknüpften Mappen löschen …“, #424).
 */
export function useLoeschsperre(sperre: Loeschsperre | undefined, wege?: ReactNode): KnopfSperre | undefined {
  const d = useDaten();
  if (!sperre) return undefined;
  const quellen = [...new Map((sperre.rueckverweise ?? []).map((r) => [r.quelleId, r])).values()];
  const zeige = quellen.slice(0, 8);
  const eintraege = zeige.map((r) => (
    <>
      {r.verborgen ? (
        <span className="verborgen-titel">{r.titel}</span>
      ) : (
        <Link to={`/ablage/${r.quelleTypId}/${r.quelleId}`} className="verweis">
          <Ehemalig id={r.quelleId}>{titelOder(r.titel)}</Ehemalig>
        </Link>
      )}{' '}
      <span className="leise">({d.typ(r.quelleTypId)?.name ?? t('ablage.mappeformular.mappe')})</span>
    </>
  ));
  return {
    grund: sperre.grund,
    titel: t('ablage.mappeformular.loeschen-nicht-moeglich-2'),
    eintraege,
    weitere: quellen.length - zeige.length + (sperre.weitere ?? 0),
    stattdessen: wege || undefined,
  };
}

/** Register „Verknüpfungen“ (#2653): Gefülltes oben, darunter die leeren Mappentypen als kleine Knöpfe zum Anlegen. */
export function Verknuepfungen({ mappe, gruppen }: { mappe: Mappe; gruppen: VerknuepfungsGruppe[] }) {
  const d = useDaten();
  if (!gruppen.length)
    return <p className="leise">{tn('ablage.mappeformular.kein-mappentyp-verweist-auf', { name: d.typ(mappe.typId)?.name })}</p>;
  const { gefuellt, leer } = ordneGruppen(gruppen);
  if (!gefuellt.length && !leer.length) return <p className="leise">{t('ablage.mappeformular.nichts-verknuepft')}</p>;
  return (
    <div className="gruppen">
      {gefuellt.map((g) => (
        <Gruppe key={`${g.t.id}-${g.f.key}`} mappe={mappe} g={g} />
      ))}
      {leer.length > 0 && (
        <section className={gefuellt.length ? `${s.leer} ${s.getrennt}` : s.leer} aria-labelledby="verknuepfungen-leer">
          <h2 id="verknuepfungen-leer" className={s.titel}>
            {t('ablage.mappeformular.noch-nicht-gefuellt')}
          </h2>
          <div className={s.knoepfe}>
            {leer.map((g) => (
              <KnopfLink key={`${g.t.id}-${g.f.key}`} to={neuZiel(g, mappe)} art="anlegen" groesse="klein">
                {g.mitFeld
                  ? t('ablage.mappeformular.anlegen-kurz-feld', { name: typName(g.t), feld: feldLabel(g.f) })
                  : t('ablage.mappeformular.anlegen-kurz', { name: typName(g.t) })}
              </KnopfLink>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Neue Mappe, die schon auf diese verweist. */
const neuZiel = (g: VerknuepfungsGruppe, mappe: Mappe) => `/ablage/${g.t.id}/neu?verweis=${encodeURIComponent(`${g.f.key}:${mappe.id}`)}`;

/** Eine gefüllte Gruppe: zum Aufklappen, die neuesten Mappen zuerst. */
function Gruppe({ mappe, g }: { mappe: Mappe; g: VerknuepfungsGruppe & { mitFeld: boolean } }) {
  const [offen, setOffen] = useState(true);
  const id = `verknuepfungen-${g.t.id}-${g.f.key}`;
  return (
    <section className="gruppe">
      <header className={offen ? s.kopf : `${s.kopf} ${s.zu}`}>
        <Aufklapper form="zeile" offen={offen} steuert={id} umschalten={() => setOffen(!offen)}>
          <span>
            <strong>{typName(g.t)}</strong>{' '}
            {g.mitFeld && <span className="leise">{t('ablage.mappeformular.ueber', { label: feldLabel(g.f) })} </span>}
            {/* Keine Verweisart als Kennzeichen (#1288): Sie setzt Werkbank-Wissen voraus; was sie beim Löschen
                bedeutet, erklärt das ⓘ am gesperrten „Mappe löschen“. */}
            <span className="anzahl">{g.anzahl.toLocaleString(gebietsschema())}</span>
          </span>
        </Aufklapper>
        {darfErstellen(g.t) && (
          <KnopfLink to={neuZiel(g, mappe)} art="anlegen" groesse="klein">
            {t('ablage.mappeformular.anlegen-2', { name: g.t.name })}
          </KnopfLink>
        )}
      </header>
      <div id={id} hidden={!offen}>
        <Eintraege mappeId={mappe.id} g={g} />
      </div>
    </section>
  );
}

/** Die Mappen einer Gruppe als Tabelle oder Liste der Titel; „Mehr anzeigen“ holt weitere. */
function Eintraege({ mappeId, g }: { mappeId: string; g: VerknuepfungsGruppe }) {
  const [ziel, setZiel] = useState(VERKNUEPFUNGEN_JE_GRUPPE);
  // Eine einfache Liste kennt ihre ersten Titel schon aus der Mappe; Tabellen und weitere Einträge kommen vom Server.
  const spalten = g.liste?.spalten.length ? g.liste.spalten : null;
  const { daten, fehler } = useVerweisende(mappeId, g, spalten || ziel > VERKNUEPFUNGEN_JE_GRUPPE ? ziel : 0);
  const fehlertext = fehler && <p className="fehlertext klein">{fehler}</p>;
  if (spalten && !daten) return fehlertext || <p className="leise klein">{t('ablage.mappeformular.lade')}</p>;
  const ausMappe = g.treffer.slice(0, VERKNUEPFUNGEN_JE_GRUPPE).map((r) => ({ id: r.quelleId, titel: r.titel }));
  const mappen: Array<{ id: string; titel?: string }> = daten?.mappen ?? ausMappe;
  const rest = (daten?.gesamt ?? g.anzahl) - mappen.length;
  return (
    <>
      {spalten && daten ? <VerweisTabelle typ={g.t} spalten={spalten} daten={daten} /> : <Titelliste eintraege={mappen} typId={g.t.id} />}
      {fehlertext}
      {rest > 0 && (
        <p className={s.mehr}>
          <Knopf groesse="klein" onClick={() => setZiel(ziel + VERKNUEPFUNGEN_WEITERE)}>
            {t('ablage.mappeformular.mehr-anzeigen', { zahl: rest.toLocaleString(gebietsschema()) })}
          </Knopf>
        </p>
      )}
    </>
  );
}

type Verweisende = { gesamt: number; mappen: Mappe[]; bezuege: Bezuege };

/** Die neuesten `anzahl` verweisenden Mappen einer Gruppe; bei 0 lädt nichts. */
function useVerweisende(mappeId: string, g: VerknuepfungsGruppe, anzahl: number) {
  const d = useDaten();
  const [daten, setDaten] = useState<Verweisende | null>(null);
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    if (!anzahl) return;
    let aktuell = true;
    mappenApi.verweisende(mappeId, g.t.id, g.f.key, anzahl).then(
      (x) => {
        if (!aktuell) return;
        setDaten(x);
        setFehler(undefined);
      },
      (e: Error) => aktuell && setFehler(e.message),
    );
    return () => {
      aktuell = false;
    };
  }, [mappeId, g.t.id, g.f.key, g.anzahl, anzahl, d.stand]);
  return { daten, fehler };
}

/** Verweisende Mappen als Tabelle mit den Spalten einer Trefferliste (#75). */
function VerweisTabelle({ typ, spalten, daten }: { typ: Mappentyp; spalten: string[]; daten: Verweisende }) {
  const d = useDaten();
  const rechts = (k: string) => rechtsbuendig(typ.felder.find((x) => x.key === k)?.typ);
  return (
    <div className="trefferliste verweistabelle">
      <table>
        <thead>
          <tr>
            {spalten.map((k) => (
              <th key={k} className={rechts(k) ? 'rechts' : ''}>
                {spaltenName(k, typ)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {daten.mappen.map((m) => {
            const ziel = `/ablage/${typ.id}/${m.id}`;
            return (
              <tr
                key={m.id}
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('a, button')) geheZu(ziel);
                }}>
                {spalten.map((k, i) => {
                  const text = zelle(k, m, typ, daten.bezuege, d);
                  return (
                    <td key={k} className={rechts(k) ? 'rechts' : ''}>
                      {i === 0 ? <Link to={ziel}>{text || titelOder(m.titel)}</Link> : text}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Verweisende Mappen als einfache Liste der Titel. */
function Titelliste({ eintraege, typId }: { eintraege: Array<{ id: string; titel?: string }>; typId: string }) {
  return (
    <ul className={s.titelliste}>
      {eintraege.map((r) => (
        <li key={r.id}>
          <Link to={`/ablage/${typId}/${r.id}`} className="verweis">
            <Ehemalig id={r.id}>{titelOder(r.titel)}</Ehemalig>
          </Link>
        </li>
      ))}
    </ul>
  );
}
