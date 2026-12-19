import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { feldLabel, typMehrzahl, typName } from '../../../shared/src/beschriftung';
import { telefonLink } from '../../../shared/src/feldformate';
import { formatiere, type Mappentyp, type Werte } from '../../../shared/src/model';
import type { NotfallUebersicht } from '../../../shared/src/notfalluebersicht';
import { gebietsschema } from '../../../shared/src/sprache';
import { mappenApi } from '../api/mappen';
import { Fenster, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { NamenOhneLinks } from '../Person';
import { titelOder } from '../seiten';
import { t } from '../sprache';
import { Formatiert } from './Formatiert';

/**
 * Seite „Im Notfall“ an einer Person (#2279, dms-registry #372): Verfügungen, Vollmachten und Ausweise aus den Paketen
 * mit `inhalt.notfall`, die auf die Person zeigen und noch gelten – wo das Original liegt, wer den Ort kennt, wer
 * bevollmächtigt ist – und darunter, wen man anruft. Druckbar auf eine Seite, schwarz auf weiß. Nicht das Notfallblatt
 * der Werkbank (Schlüssel und Sicherung).
 */
export function NotfallSeite({
  mappeId,
  name,
  drucken,
  schliessen,
}: {
  mappeId: string;
  name: string;
  /** Nur mit Exportrecht an der Person (wie „Als PDF exportieren“). */
  drucken: boolean;
  schliessen(): void;
}) {
  const [u, setU] = useState<NotfallUebersicht | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [druckt, setDruckt] = useState(false);
  const druckEnde = useCallback(() => setDruckt(false), []);
  useEffect(() => {
    let aktuell = true;
    mappenApi.notfall(mappeId).then(
      (x) => aktuell && setU(x),
      (e: Error) => aktuell && setFehler(e.message),
    );
    return () => {
      aktuell = false;
    };
  }, [mappeId]);
  return (
    <Fenster
      titel={t('ablage.notfall.titel', { name })}
      einleitung={t('ablage.notfall.einleitung', { name })}
      groesse="gross"
      verlauf={false}
      schliessen={schliessen}
      knoepfe={
        <>
          <Knopf onClick={schliessen}>{t('ablage.notfall.schliessen')}</Knopf>
          {drucken && u && (
            <Knopf art="haupt" onClick={() => setDruckt(true)}>
              {t('ablage.notfall.drucken')}
            </Knopf>
          )}
        </>
      }>
      {fehler ? (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      ) : !u ? (
        <p className="leise">{t('ablage.notfall.lade')}</p>
      ) : (
        <div className="notfallseite">
          <NotfallInhalt u={u} name={name} links />
        </div>
      )}
      {druckt && u && <NotfallDruck u={u} name={name} fertig={druckEnde} />}
    </Fenster>
  );
}

/** Was auf Seite und Ausdruck steht; `links`: Titel führen zur Mappe, Hinweise mit Links (nur am Bildschirm). */
function NotfallInhalt({ u, name, links }: { u: NotfallUebersicht; name: string; links?: boolean }) {
  const d = useDaten();
  const titelVon = (id: string) => titelOder(u.bezuege[id]?.titel);
  const zur = (typId: string, id: string, text: ReactNode) =>
    links ? (
      <Link to={`/ablage/${typId}/${id}`} className="verweis">
        {text}
      </Link>
    ) : (
      text
    );
  if (!u.gruppen.length)
    return (
      <>
        <p>{t('ablage.notfall.leer', { name })}</p>
        {u.verborgen > 0 && <p className="leise klein">{t('ablage.notfall.verborgen', { anzahl: u.verborgen })}</p>}
      </>
    );
  return (
    <>
      {u.gruppen.map((g) => {
        const typ = d.typ(g.typId);
        if (!typ) return null;
        return (
          <section key={g.typId} className="notfallgruppe">
            <h2>{g.mappen.length === 1 ? typName(typ) : typMehrzahl(typ) || typName(typ)}</h2>
            {links && g.hinweis && (
              <div className="leise klein notfallhinweis">
                <Formatiert text={g.hinweis} />
              </div>
            )}
            {g.mappen.map((m) => (
              <div key={m.id} className="notfallmappe">
                <h3>{zur(g.typId, m.id, titelOder(m.titel))}</h3>
                <Angaben typ={typ} felder={g.felder} werte={m.werte} titelVon={titelVon} />
              </div>
            ))}
          </section>
        );
      })}
      {u.kontakte.length > 0 && (
        <section className="notfallgruppe">
          <h2>{t('ablage.notfall.wen-anrufen')}</h2>
          <ul className="notfallkontakte">
            {u.kontakte.map((k) => (
              <Kontakt key={k.id} k={k} u={u} links={links} zur={zur} />
            ))}
          </ul>
        </section>
      )}
      {u.verborgen > 0 && <p className="leise klein">{t('ablage.notfall.verborgen', { anzahl: u.verborgen })}</p>}
    </>
  );
}

/** Die Felder einer Mappe als Tabelle; leere fehlen, damit es auf ein Blatt passt. */
function Angaben({ typ, felder, werte, titelVon }: { typ: Mappentyp; felder: string[]; werte: Werte; titelVon(id: string): string }) {
  const zeilen = felder
    .map((k) => typ.felder.find((f) => f.key === k))
    .filter((f) => !!f)
    .map((f) => ({ f, text: formatiere(f, werte[f.key], titelVon, { felder: typ.felder, werte }) }))
    .filter((z) => z.text);
  if (!zeilen.length) return null;
  return (
    <table>
      <tbody>
        {zeilen.map(({ f, text }) => (
          <tr key={f.key}>
            <th>{feldLabel(f)}</th>
            <td>{text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Kontakt({
  k,
  u,
  links,
  zur,
}: {
  k: NotfallUebersicht['kontakte'][number];
  u: NotfallUebersicht;
  links?: boolean;
  zur(typId: string, id: string, text: ReactNode): ReactNode;
}) {
  const d = useDaten();
  const typ = d.typ(k.typId);
  // Wofür die Person hier steht: „Bevollmächtigt · Vorsorgevollmacht – Tom Muster“, je Mappe einmal.
  const wegen = k.wegen.map((w) => {
    const f = d.typ(w.typId)?.felder.find((x) => x.key === w.feld);
    const mappe = u.gruppen.flatMap((g) => g.mappen).find((m) => m.id === w.mappeId);
    return `${f ? feldLabel(f) : w.feld} · ${titelOder(mappe?.titel)}`;
  });
  const angaben = (typ?.felder ?? []).filter((f) => typeof k.werte[f.key] === 'string' && k.werte[f.key]);
  return (
    <li>
      <strong>{zur(k.typId, k.id, titelOder(k.titel))}</strong>
      {angaben.map((f) => {
        const v = String(k.werte[f.key]);
        const href = f.format === 'email' ? `mailto:${v}` : telefonLink(v);
        return (
          <span key={f.key} className="notfallangabe">
            {feldLabel(f)}:{' '}
            {links && href ? (
              <a href={href} className="verweis">
                {v}
              </a>
            ) : (
              v
            )}
          </span>
        );
      })}
      {!angaben.length && <span className="notfallangabe leise">{t('ablage.notfall.ohne-kontakt')}</span>}
      <span className="notfallangabe leise klein">{[...new Set(wegen)].join('; ')}</span>
    </li>
  );
}

/** Ausdruck (#2279): eine Seite, schwarz auf weiß, ohne Links und Hinweise – wie die Druckansicht der Mappe (#58). */
function NotfallDruck({ u, name, fertig }: { u: NotfallUebersicht; name: string; fertig(): void }) {
  useEffect(() => {
    document.body.classList.add('druckt');
    window.addEventListener('afterprint', fertig);
    const timer = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', fertig);
      document.body.classList.remove('druckt');
    };
  }, [fertig]);
  return createPortal(
    <NamenOhneLinks>
      <article className="druckansicht notfalldruck">
        <p className="ueber">{t('ablage.notfall.ueber')}</p>
        <h1>{name}</h1>
        <NotfallInhalt u={u} name={name} />
        <p className="klein fuss">
          {t('ablage.aktionen.gedruckt-am', {
            wert: new Date().toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' }),
          })}
        </p>
      </article>
    </NamenOhneLinks>,
    document.body,
  );
}
