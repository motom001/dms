import { useRef } from 'react';
import { TIPP_BEREICHE, type Rundgang, type TippAnzeige } from '../../../shared/src/entdecken';
import { Etikett, Knopf, Suchfeld } from '../bausteine';
import { useDaten } from '../daten';
import { KennenlernenImEntdecken } from '../kennenlernen/ImEntdecken';
import { Link } from '../ort';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import {
  auswahl,
  fachName,
  Filter,
  Fortschritt,
  gewaehlterTipp,
  KeinTreffer,
  reiheVon,
  starteAusFenster,
  useGezeigt,
  type KastenProps,
} from './kasten';
import s from './Entdecken.module.css';
import { Karte, RundgangKarte, Schlagworte, tippKarte, TippKnoepfe, Zeichen } from './Karte';
import { entdeckenPfad, heuteFuerDich, sucheTipps, tippTitel, type Fach } from './karten';
import { rundgangSymbol, THEMA_SYMBOLE, tippSymbol } from './symbole';

/**
 * Der Karteikasten am Handy (#2405), ein Schritt je Bildschirm: Start mit der Karte des Tages und den Themen als
 * Kacheln, das Thema als kurze Liste, die Karte mit den Knöpfen unten am Daumen.
 */
export function HandyStart({ stand, such, setSuch }: KastenProps) {
  const d = useDaten();
  const { tipp, naechste } = heuteFuerDich(stand);
  const x: TippAnzeige | undefined = tipp ?? naechste[0];
  const titel = useRef<HTMLHeadingElement>(null);
  useGezeigt(stand, x);
  return (
    <>
      {x ? (
        <Karte
          {...tippKarte(x)}
          reiter={{ symbol: 'tipp', text: tipp ? t('entdecken.seite.tipp-des-tages') : t('entdecken.seite.naechstes') }}
          titelRef={titel}>
          {/* Nach „Verstanden“ liegt die nächste Karte da: Der Fokus geht zu ihrer Überschrift. */}
          <TippKnoepfe x={x} desTages={!!tipp} starte={starteAusFenster} nachher={() => titel.current?.focus()} />
        </Karte>
      ) : (
        <p className="leise">{stand.tipps.length ? t('entdecken.seite.fertig') : t('entdecken.seite.keine-tipps')}</p>
      )}
      {d.einstellungen.tipps === false && <p className="leise klein">{t('entdecken.seite.aus')}</p>}
      {stand.tipps.length > 0 && (
        <>
          <div className={s.themenkopf}>
            <h2>{t('entdecken.seite.themen')}</h2>
            <Fortschritt stand={stand} text="entdecken.seite.bekannt.kurz" />
          </div>
          <Suchfeld wert={such} setze={setSuch} beschriftung={t('entdecken.seite.suche')} platzhalter={t('entdecken.seite.suche')} />
        </>
      )}
      {such.trim() ? <Treffer tipps={sucheTipps(stand.tipps, such)} such={such} /> : <Kacheln stand={stand} />}
      <KennenlernenImEntdecken />
    </>
  );
}

function Treffer({ tipps, such }: { tipps: TippAnzeige[]; such: string }) {
  if (!tipps.length) return <KeinTreffer such={such} />;
  return (
    <ul className={s.zeilenliste}>
      {tipps.map((x) => (
        <TippZeile key={x.schluessel} x={x} />
      ))}
    </ul>
  );
}

function Kacheln({ stand }: Pick<KastenProps, 'stand'>) {
  return (
    <>
      <nav className={s.kacheln} aria-label={t('entdecken.seite.themen')}>
        {TIPP_BEREICHE.map((b) => {
          const hier = stand.tipps.filter((x) => x.bereich === b);
          if (!hier.length) return null;
          return (
            <Link key={b} to={entdeckenPfad(b)} className={s.kachel}>
              <Zeichen name={THEMA_SYMBOLE[b]} />
              <strong>{fachName(b)}</strong>
              <span className={s.unter}>{offenText(hier)}</span>
            </Link>
          );
        })}
      </nav>
      {stand.rundgaenge.length > 0 && (
        <Link to={entdeckenPfad('rundgaenge')} className={`${s.kachel} ${s.quer}`}>
          <Zeichen name="map" />
          <span className={s.zeilen}>
            <strong>{fachName('rundgaenge')}</strong>
            <span className={s.unter}>{t('entdecken.seite.anzahl-rundgaenge', { anzahl: stand.rundgaenge.length })}</span>
          </span>
          <Symbol name="pfeil-rechts" className={s.weiter} />
        </Link>
      )}
    </>
  );
}

/** „3 Tipps“, „noch 2 von 5 Tipps“ oder „alle bekannt“. */
function offenText(tipps: readonly TippAnzeige[]) {
  const anzahl = tipps.length;
  const n = tipps.filter((x) => !x.ausgeblendet).length;
  if (!n) return t('entdecken.seite.alle-bekannt');
  return n === anzahl ? t('entdecken.seite.anzahl-tipps', { anzahl }) : t('entdecken.seite.offen', { n, anzahl });
}

function Zurueck({ to, text }: { to: string; text: string }) {
  return (
    <p className="konto-zurueck">
      <Link to={to} className="verweis zur-liste">
        <Symbol name="pfeil-links" /> {text}
      </Link>
    </p>
  );
}

function Zeile(p: { to: string; symbol: string; titel: string; unter?: string; neu?: boolean; bekannt: boolean }) {
  return (
    <li>
      <Link to={p.to} className={`${s.zeile} ${p.bekannt ? s.kennt : ''}`}>
        <Zeichen name={p.symbol} bekannt={p.bekannt} />
        <span className={s.zeilen}>
          <span className={s.titel}>
            {p.titel}{' '}
            {p.neu && (
              <Etikett art="gut" klein>
                {t('entdecken.seite.wort.neu')}
              </Etikett>
            )}
            {p.bekannt && <span className="sr">{t('entdecken.seite.kenne-ich')}</span>}
          </span>
          {p.unter && <span className={s.unter}>{p.unter}</span>}
        </span>
        <Symbol name="pfeil-rechts" className={s.weiter} />
      </Link>
    </li>
  );
}

const TippZeile = ({ x, fach = x.bereich }: { x: TippAnzeige; fach?: Fach }) => (
  <Zeile to={entdeckenPfad(fach, x.schluessel)} symbol={tippSymbol(x)} titel={tippTitel(x)} neu={x.neu} bekannt={x.ausgeblendet} />
);

/** Ein Thema: Kopf mit Symbol, Schlagworte in einer Reihe zum Wischen, kurze Zeilen. */
export function HandyListe(p: KastenProps) {
  const { stand, ort, setWort } = p;
  const rundgaenge = ort.fach === 'rundgaenge';
  // Am Handy sucht der Start; hier steht immer das ganze Fach.
  const a = auswahl({ ...p, such: '' });
  const tipps = ort.fach === 'heute' ? reiheVon(p) : a.tipps;
  const symbol = ort.fach === 'heute' ? 'tipp' : rundgaenge ? 'map' : THEMA_SYMBOLE[ort.fach as keyof typeof THEMA_SYMBOLE];
  return (
    <>
      <Zurueck to="/entdecken" text={t('entdecken.seite.themen')} />
      <div className={s.fachkopf}>
        <Zeichen name={symbol} gross />
        <div>
          <h1>{fachName(ort.fach)}</h1>
          <p className="leise klein">
            {rundgaenge
              ? t('entdecken.seite.anzahl-rundgaenge', { anzahl: stand.rundgaenge.length })
              : offenText(ort.fach === 'heute' ? tipps : a.alle)}
          </p>
        </div>
      </div>
      {!rundgaenge && ort.fach !== 'heute' && <Filter tipps={a.alle} wort={a.gilt} setWort={setWort} />}
      {rundgaenge ? (
        <ul className={s.zeilenliste} data-anker="entdecken.rundgaenge">
          {stand.rundgaenge.map((r) => (
            <RundgangZeile key={r.schluessel} r={r} gesehen={stand.gesehen.includes(r.schluessel)} />
          ))}
        </ul>
      ) : (
        <ul className={s.zeilenliste}>
          {tipps.map((x) => (
            <TippZeile key={x.schluessel} x={x} fach={ort.fach} />
          ))}
        </ul>
      )}
    </>
  );
}

const RundgangZeile = ({ r, gesehen }: { r: Rundgang; gesehen: boolean }) => (
  <Zeile
    to={entdeckenPfad('rundgaenge', r.schluessel)}
    symbol={rundgangSymbol(r.schluessel)}
    titel={r.titel}
    unter={t('entdecken.seite.schritte', { anzahl: r.schritte.length })}
    bekannt={gesehen}
  />
);

/** Die Karte: größere Schrift, Knöpfe und Blättern unten am Rand. */
export function HandyKarte(p: KastenProps) {
  const { stand, ort } = p;
  const zurueck = <Zurueck to={entdeckenPfad(ort.fach)} text={fachName(ort.fach)} />;
  if (ort.fach === 'rundgaenge') {
    const r = stand.rundgaenge.find((x) => x.schluessel === ort.wahl) ?? stand.rundgaenge[0];
    if (!r) return zurueck;
    return (
      <div className={s.handykarte}>
        {zurueck}
        <RundgangKarte r={r} gesehen={stand.gesehen.includes(r.schluessel)} gross />
        <div className={s.fuss}>
          <div className={s.knoepfe}>
            <Knopf art="haupt" onClick={() => starteAusFenster(r.schluessel)}>
              {t('entdecken.seite.starten')}
            </Knopf>
          </div>
          <Fussblaettern fach={ort.fach} reihe={stand.rundgaenge} wahl={r.schluessel} />
        </div>
      </div>
    );
  }
  const x = gewaehlterTipp(p);
  if (!x) return zurueck;
  return (
    <div className={s.handykarte}>
      {zurueck}
      <Karte {...tippKarte(x)} zeichen={tippSymbol(x)}>
        <Schlagworte x={x} />
      </Karte>
      <div className={s.fuss}>
        <TippKnoepfe x={x} desTages={stand.tipp?.schluessel === x.schluessel} starte={starteAusFenster} />
        <Fussblaettern fach={ort.fach} reihe={reiheVon(p)} wahl={x.schluessel} />
      </div>
    </div>
  );
}

function Fussblaettern({ fach, reihe, wahl }: { fach: Fach; reihe: ReadonlyArray<{ schluessel: string }>; wahl: string }) {
  const i = reihe.findIndex((x) => x.schluessel === wahl);
  const vor = reihe[i - 1];
  const nach = reihe[i + 1];
  if (reihe.length < 2) return null;
  return (
    <nav className={s.blaettern} aria-label={t('entdecken.seite.blaettern')}>
      <span className={s.vor}>
        {vor && (
          <Link to={entdeckenPfad(fach, vor.schluessel)}>
            <Symbol name="pfeil-links" /> {t('entdecken.seite.zurueck')}
          </Link>
        )}
      </span>
      {i >= 0 && <span className="leise">{t('entdecken.seite.nr', { nr: i + 1, anzahl: reihe.length })}</span>}
      <span className={s.nach}>
        {nach && (
          <Link to={entdeckenPfad(fach, nach.schluessel)}>
            {t('entdecken.seite.weiter')} <Symbol name="pfeil-rechts" />
          </Link>
        )}
      </span>
    </nav>
  );
}
