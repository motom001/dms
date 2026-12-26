import { useEffect, useState, type ReactNode } from 'react';
import { TIPP_BEREICHE, type EntdeckenStand, type Rundgang, type TippAnzeige } from '../../../shared/src/entdecken';
import { Knopf, Suchfeld } from '../bausteine';
import { Dreiteilung } from '../bereiche';
import { useDaten } from '../daten';
import { KennenlernenImEntdecken } from '../kennenlernen/ImEntdecken';
import { Listenkopf } from '../Listenkopf';
import { geheZu, Link } from '../ort';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import s from './Entdecken.module.css';
import { HandyKarte, HandyListe, HandyStart } from './EntdeckenHandy';
import { Karte, KartenSymbol, RundgangKarte, Schlagworte, Skizze, tippKarte, TippKnoepfe, Zeichen } from './Karte';
import { entdeckenOrt, entdeckenPfad, heuteFuerDich, tippTitel, type Fach, type Schlagwort } from './karten';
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
import { istSchmal, useEntdecken } from './stand';
import { rundgangSymbol, THEMA_SYMBOLE, tippSymbol } from './symbole';

/**
 * „Ablago entdecken“ (#832) als Karteikasten (#2405) im großen Fenster (EntdeckenFenster.tsx): links Heute, Rundgänge
 * und die Themen mit dem Fortschritt, in der Mitte die Tipps mit Suche und Schlagworten, rechts die Karte. Am Handy
 * Schritt für Schritt (EntdeckenHandy.tsx). Es steht nur da, was die Person nutzen darf; ausgeblendete Tipps bleiben
 * unter „Kenne ich schon“ sichtbar.
 */

/** Handyfassung? Folgt dem Drehen und dem Ändern der Fenstergröße. */
function useSchmal() {
  const [an, setAn] = useState(istSchmal);
  useEffect(() => {
    const f = () => setAn(istSchmal());
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);
  return an;
}

export function Entdecken({ teile }: { teile: string[] }) {
  const { stand, fehler } = useEntdecken(true);
  const ort = entdeckenOrt(teile);
  const schmal = useSchmal();
  const [such, setSuch] = useState('');
  const [wort, setWort] = useState<Schlagwort | null>(null);
  if (!stand) return <p className={`leise ${s.lade}`}>{fehler ? t('entdecken.seite.fehler') : t('entdecken.seite.lade')}</p>;
  const p: KastenProps = { stand, ort, such, setSuch, wort, setWort };
  return (
    <Dreiteilung ort="entdecken" ebene={ort.ebene} offen={`${ort.fach}/${ort.wahl ?? ''}`}>
      <aside className={`spalte sichten ${schmal ? s.grund : ''}`} aria-label={t('entdecken.seite.themen')}>
        {schmal ? <HandyStart {...p} /> : <Faecher {...p} />}
      </aside>
      <section className="spalte liste" aria-label={fachName(ort.fach)}>
        {schmal ? <HandyListe {...p} /> : <Liste {...p} />}
      </section>
      <section className={`spalte mappe ${s.grund}`} aria-label={t('spalten.name.entdecken.rechts')}>
        {schmal ? <HandyKarte {...p} /> : <Rechts {...p} />}
      </section>
    </Dreiteilung>
  );
}

/** Links: Fortschritt, „Heute für dich“, Rundgänge und die Themen mit der Zahl der Tipps, die man noch nicht kennt. */
function Faecher({ stand, ort, setSuch, setWort }: KastenProps) {
  const eintrag = (f: Fach, symbol: string, zusatz?: ReactNode) => (
    <Link key={f} to={entdeckenPfad(f)} className={`sicht ${f === ort.fach ? 'an' : ''}`}>
      <KartenSymbol name={symbol} className="leistensymbol" />
      <span className="nm">{fachName(f)}</span>
      {zusatz}
    </Link>
  );
  return (
    <>
      <Fortschritt stand={stand} text="entdecken.seite.bekannt" />
      <nav
        className={`sichtliste ${s.faecher}`}
        onClickCapture={() => {
          setSuch('');
          setWort(null);
        }}>
        {eintrag('heute', 'tipp')}
        {stand.rundgaenge.length > 0 && eintrag('rundgaenge', 'map', <span className="zahl">{stand.rundgaenge.length}</span>)}
        {stand.tipps.length > 0 && <h2 className={s.ueber}>{t('entdecken.seite.themen.nach')}</h2>}
        {TIPP_BEREICHE.map((b) => {
          const hier = stand.tipps.filter((x) => x.bereich === b);
          if (!hier.length) return null;
          const n = hier.filter((x) => !x.ausgeblendet).length;
          return eintrag(
            b,
            THEMA_SYMBOLE[b],
            n ? (
              <span className="zahl">
                <span aria-hidden="true">{n}</span>
                <span className="sr">{t('entdecken.seite.offen.kurz', { n })}</span>
              </span>
            ) : (
              <span className={s.fertig}>
                <Symbol name="haken" />
                <span className="sr">{t('entdecken.seite.alle-bekannt')}</span>
              </span>
            ),
          );
        })}
      </nav>
      <KennenlernenImEntdecken />
    </>
  );
}

/** Mitte: Kopf, Suche und die Einträge. */
function Liste(p: KastenProps) {
  const { stand, ort, such, setSuch, setWort } = p;
  const a = auswahl(p);
  const suche = stand.tipps.length > 0 && (
    <Suchfeld wert={such} setze={setSuch} beschriftung={t('entdecken.seite.suche')} platzhalter={t('entdecken.seite.suche')} />
  );
  if (!a.gesucht && ort.fach === 'rundgaenge')
    return (
      <>
        <Listenkopf titel={fachName('rundgaenge')} beschreibung={t('entdecken.seite.rundgaenge.unter')} />
        <ul className={s.liste} data-anker="entdecken.rundgaenge">
          {stand.rundgaenge.map((r, i) => (
            <RundgangEintrag key={r.schluessel} r={r} stand={stand} an={ort.wahl ? ort.wahl === r.schluessel : i === 0} />
          ))}
        </ul>
      </>
    );
  if (!a.gesucht && ort.fach === 'heute') return <Heute {...p} suche={suche} />;
  const an = gewaehlterTipp(p)?.schluessel;
  const offen = a.tipps.filter((x) => !x.ausgeblendet);
  const bekannt = a.tipps.filter((x) => x.ausgeblendet);
  const n = a.alle.filter((x) => x.ausgeblendet).length;
  const eintrag = (x: TippAnzeige) => <TippEintrag key={x.schluessel} x={x} fach={x.bereich} an={x.schluessel === an} />;
  return (
    <>
      <Listenkopf
        titel={a.gesucht ? t('entdecken.seite.treffer') : fachName(ort.fach)}
        beschreibung={
          n && !a.gesucht
            ? t('entdecken.seite.tipps-davon', { anzahl: a.alle.length, n })
            : t('entdecken.seite.anzahl-tipps', { anzahl: a.alle.length })
        }
      />
      {suche}
      <Filter tipps={a.alle} wort={a.gilt} setWort={setWort} />
      {a.gesucht && !a.alle.length && <KeinTreffer such={such} />}
      {offen.length > 0 && <ul className={s.liste}>{offen.map(eintrag)}</ul>}
      {bekannt.length > 0 && (
        <>
          <h2 className={s.ueber}>{t('entdecken.seite.kenne-ich')}</h2>
          <ul className={s.liste}>{bekannt.map(eintrag)}</ul>
        </>
      )}
    </>
  );
}

/** Mitte bei „Heute für dich“: Tipp des Tages, die nächsten Tipps und ein Rundgang, den man noch nicht kennt. */
function Heute(p: KastenProps & { suche: ReactNode }) {
  const { stand } = p;
  const d = useDaten();
  const { tipp, naechste, rundgang } = heuteFuerDich(stand);
  const an = gewaehlterTipp(p)?.schluessel;
  const gruppe = (titel: string, eintraege: ReactNode) => (
    <>
      <h2 className={s.ueber}>{titel}</h2>
      <ul className={s.liste}>{eintraege}</ul>
    </>
  );
  const eintrag = (x: TippAnzeige) => <TippEintrag key={x.schluessel} x={x} fach="heute" an={x.schluessel === an} />;
  return (
    <>
      <Listenkopf titel={fachName('heute')} beschreibung={t('entdecken.seite.heute.unter')} />
      {p.suche}
      {d.einstellungen.tipps === false && <p className="leise klein">{t('entdecken.seite.aus')}</p>}
      {!tipp && !naechste.length && (
        <p className="leise">{stand.tipps.length ? t('entdecken.seite.fertig') : t('entdecken.seite.keine-tipps')}</p>
      )}
      {tipp && gruppe(t('entdecken.seite.tipp-des-tages'), eintrag(tipp))}
      {naechste.length > 0 && gruppe(t('entdecken.seite.naechstes'), naechste.map(eintrag))}
      {rundgang && gruppe(t('entdecken.seite.rundgang'), <RundgangEintrag r={rundgang} stand={stand} />)}
    </>
  );
}

function TippEintrag({ x, fach, an }: { x: TippAnzeige; fach: Fach; an: boolean }) {
  return (
    <li>
      <Link to={entdeckenPfad(fach, x.schluessel)} className={`${s.eintrag} ${an ? s.an : ''} ${x.ausgeblendet ? s.kennt : ''}`}>
        <Zeichen name={tippSymbol(x)} bekannt={x.ausgeblendet} />
        <span className={s.zeilen}>
          <span className={s.titel}>{tippTitel(x)}</span>
          {x.titel && <span className={s.unter}>{x.text}</span>}
          <Schlagworte x={x} />
        </span>
      </Link>
    </li>
  );
}

function RundgangEintrag({ r, stand, an }: { r: Rundgang; stand: EntdeckenStand; an?: boolean }) {
  const gesehen = stand.gesehen.includes(r.schluessel);
  return (
    <li>
      <Link to={entdeckenPfad('rundgaenge', r.schluessel)} className={`${s.eintrag} ${an ? s.an : ''} ${gesehen ? s.kennt : ''}`}>
        <Zeichen name={rundgangSymbol(r.schluessel)} bekannt={gesehen} />
        <span className={s.zeilen}>
          <span className={s.titel}>{r.titel}</span>
          <span className={s.unter}>
            {t('entdecken.seite.schritte', { anzahl: r.schritte.length })}
            {gesehen && ` · ${t('entdecken.seite.gesehen')}`}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Rechts: die Karte. */
function Rechts(p: KastenProps) {
  const { stand, ort } = p;
  if (ort.fach === 'rundgaenge') {
    const r = stand.rundgaenge.find((x) => x.schluessel === ort.wahl) ?? stand.rundgaenge[0];
    if (!r) return null;
    return (
      <RundgangKarte r={r} gesehen={stand.gesehen.includes(r.schluessel)}>
        <div className={s.knoepfe}>
          <Knopf art="haupt" onClick={() => starteAusFenster(r.schluessel)}>
            {t('entdecken.seite.starten')}
          </Knopf>
        </div>
      </RundgangKarte>
    );
  }
  return <TippRechts {...p} x={gewaehlterTipp(p)} />;
}

function TippRechts({ x, ...p }: KastenProps & { x: TippAnzeige | undefined }) {
  const { stand, ort } = p;
  useGezeigt(stand, x);
  if (!x) return null;
  const reihe = reiheVon(p);
  const i = reihe.findIndex((y) => y.schluessel === x.schluessel);
  const desTages = stand.tipp?.schluessel === x.schluessel;
  const nr =
    ort.fach !== 'heute'
      ? t('entdecken.seite.position', { nr: i + 1, anzahl: reihe.length })
      : desTages
        ? t('entdecken.seite.tipp-des-tages')
        : i >= 0
          ? t('entdecken.seite.naechstes')
          : undefined;
  // Nach „Verstanden“ wäre ohne Wahl der nächste Tipp dran; die Karte bleibt liegen, bis man selbst weitergeht.
  const festhalten = () => {
    if (ort.wahl !== x.schluessel) geheZu(entdeckenPfad(ort.fach, x.schluessel), true);
  };
  return (
    <>
      <Karte {...tippKarte(x)} nr={nr}>
        <Schlagworte x={x} />
        <Skizze x={x} />
        <TippKnoepfe x={x} desTages={desTages} starte={starteAusFenster} vorher={festhalten} />
      </Karte>
      <Blaettern fach={ort.fach} vor={reihe[i - 1]} nach={reihe[i + 1]} />
    </>
  );
}

function Blaettern({ fach, vor, nach }: { fach: Fach; vor?: TippAnzeige; nach?: TippAnzeige }) {
  if (!vor && !nach) return null;
  return (
    <nav className={s.blaettern} aria-label={t('entdecken.seite.blaettern')}>
      {vor && (
        <Link to={entdeckenPfad(fach, vor.schluessel)} className={s.vor}>
          <Symbol name="pfeil-links" /> <span>{tippTitel(vor)}</span>
        </Link>
      )}
      {nach && (
        <Link to={entdeckenPfad(fach, nach.schluessel)} className={s.nach}>
          <span>{tippTitel(nach)}</span> <Symbol name="pfeil-rechts" />
        </Link>
      )}
    </nav>
  );
}
