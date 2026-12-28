import { Fragment, type ReactNode } from 'react';
import { Etikett, Fundstellen, Hervorgehoben, KeineTreffer, Knopf, ListenSuche, useListenSuche, Wahlhaken } from '../bausteine';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import type { Fundquelle } from '../../../shared/src/listensuche';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { Link } from '../ort';
import { t } from '../sprache';
import { Herausgeber } from './PaketVorschau';
import { AnderesLand } from './PaketDienst';
import { AlleWaehlen } from './pakete/mehrere';
import { groesseText } from './pakete/groesse';
import { DARF_ERLAUBEN } from './pakete/pfade';
import { PlakettenWarnungen } from './pakete/plaketten';
import {
  eineGruppe,
  ergaenzungenZu,
  gegliedert,
  groesseVon,
  kurzName,
  passtNicht,
  verfuegbare,
  waehlbar,
  type Gliederung,
  type Verfuegbar,
} from './pakete/verfuegbar';
import type { PaketeZustand } from './paketeZustand';

/**
 * Werkbank → Pakete, „Verfügbar“ (#1048, #2645): alles, was man dazuholen kann, in einer Liste – oben „Für dich
 * empfohlen“, dann Ergänzungen zu Installiertem, „Weitere Pakete“ und Sprachen; Ergänzungen stehen unter ihrem Paket.
 * So stimmt die Zahl am Reiter mit der Liste überein. Mit den Haken wählt man mehrere zum gemeinsamen Installieren
 * (#2486, pakete/mehrere.tsx).
 */

const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};
/** Worin die Suche schaut: Name (Titel), Beschreibung, Kennung. */
const quellen = (e: Verfuegbar): Fundquelle[] => [
  { wo: '', text: e.p.name, titel: true },
  { wo: t('werkbank.pakete.dazu.fund.beschreibung'), text: e.p.beschreibung },
  { wo: t('werkbank.pakete.dazu.fund.kennung'), text: e.p.id },
];

type Teile = Parameters<typeof Hervorgehoben>[0]['teile'];
type Funde = Parameters<typeof Fundstellen>[0]['funde'];
/** Was jede Zeile braucht, unabhängig vom Paket. */
interface Umfeld {
  z: PaketeZustand;
  offen?: string;
  quelleOffen: string | null;
  hauptName(id: string): string;
  /** Wer „Was Ablago darf“ ändern kann, bekommt „Erlauben …“ dazu. */
  mitErlauben: boolean;
}
const schluessel = (e: Verfuegbar) => `${e.url}|${e.p.id}`;

export function PaketeVerfuegbar({ z, offen }: { z: PaketeZustand; offen?: string }) {
  const d = useDaten();
  const { ich } = useKonto();
  const installiert = z.stand?.installiert ?? [];
  const alle = verfuegbare(z);
  const liste = z.nurZu ? ergaenzungenZu(z, z.nurZu) : alle;
  const such = useListenSuche(liste, { quellen });
  if (!z.kataloge)
    return (
      <p className="leise klein">
        {t('werkbank.pakete.klicke-katalog-abrufen-um', {
          knopf: installiert.length ? t('werkbank.pakete.nach-neuen-versionen-suchen') : t('werkbank.pakete.katalog-abrufen'),
        })}
      </p>
    );
  if (!alle.length) return <p className="leise leerliste">{t('werkbank.pakete.alle-pakete-des-katalogs')}</p>;
  const umfeld: Umfeld = {
    z,
    offen,
    quelleOffen: new URLSearchParams(location.search).get('quelle'),
    hauptName: (id) => installiert.find((i) => i.id === id)?.name ?? alle.find((x) => x.p.id === id)?.p.name ?? id,
    mitErlauben: hatGesamt(ich),
  };
  return (
    <>
      {/* Eigener Rahmen: Mitten in der Seite (unter „Installiert“) bleibt die Suchregion am Handy nicht oben stehen – sie
          verdeckte sonst die wenigen Pakete darunter. Am Handy mit Abstand nach oben, damit das Suchfeld die
          44-px-Tippfläche des Hilfe-Zeichens darüber nicht anschneidet. */}
      <div className="verfuegbar-suche">
        <ListenSuche
          wert={such.eingabe}
          setze={such.setEingabe}
          beschriftung={t('werkbank.pakete.dazu.suche')}
          platzhalter={t('werkbank.pakete.dazu.suche.platzhalter')}
          anker="werkbank.pakete.suche"
          treffer={such.treffer.length}
          aktiv={such.aktiv}
          anzahl={z.nurZu ? undefined : t('werkbank.pakete.dazu.anzahl', { anzahl: alle.length })}
        />
      </div>
      {z.nurZu && (
        <div className="hinweis info klein" role="status">
          <p>{t('werkbank.pakete.dazu.nur-zu', { name: umfeld.hauptName(z.nurZu), anzahl: liste.length })}</p>
          <div className="knoepfe">
            <Knopf groesse="klein" onClick={() => z.setNurZu(null)}>
              {t('werkbank.pakete.dazu.alle-zeigen')}
            </Knopf>
          </div>
        </div>
      )}
      {such.aktiv ? (
        !such.treffer.length ? (
          <KeineTreffer zuruecksetzen={such.zuruecksetzen} />
        ) : (
          <>
            <AlleWaehlen z={z} liste={such.treffer.map((x) => x.eintrag)} />
            <ul className="mappenliste" aria-label={t('werkbank.pakete.dazu.treffer')}>
              {such.treffer.map((x) => (
                <Zeile key={schluessel(x.eintrag)} e={x.eintrag} titel={x.titel} funde={x.funde} {...umfeld} />
              ))}
            </ul>
          </>
        )
      ) : z.nurZu ? (
        <Abschnitt titel={eineGruppe(liste) ?? t('pakete.ablauf.ergaenzungen')} liste={liste} umfeld={umfeld} kurz />
      ) : (
        <Gegliedert g={gegliedert(z, !!d.zaehler.merkmale?.beruflich)} umfeld={umfeld} />
      )}
    </>
  );
}

/** Titelzeile eines Eintrags: Name (Suchwort hervorgehoben), Herausgeber, Quelle, Art, Land, Warnungen, Hauptpaket. */
function ZeileTitel({ e, titel, haupt, land }: { e: Verfuegbar; titel: Teile | string; haupt: string | null; land?: string }) {
  return (
    <span className="titel">
      {typeof titel === 'string' ? titel : <Hervorgehoben teile={titel} text={e.p.name} />}
      <Herausgeber wer={e.p.herausgeber} geprueft={e.offiziell} />
      {!e.offiziell && (
        <>
          {' '}
          <Etikett art="warn" title={t('werkbank.pakete.aus-nicht-vom-ablago', { url: e.url })}>
            {host(e.url)}
          </Etikett>
        </>
      )}
      {e.art === 'sprache' && (
        <>
          {' '}
          <Etikett>{t('werkbank.pakete.dazu.sprache')}</Etikett>
        </>
      )}
      <AnderesLand laender={e.p.laender} land={land} />
      {/* Plaketten (dms-registry #24): in der Liste nur Warnungen – verwaist, Tests rot. */}
      <PlakettenWarnungen p={e.p.plaketten} />
      {haupt && (
        <>
          {' '}
          <Etikett>{t('werkbank.pakete.dazu.ergaenzt', { name: haupt })}</Etikett>
        </>
      )}
    </span>
  );
}

/** Nicht erlaubt (#2645): der Grund gleich hier; „Erlauben …“ führt zur Einstellung und zurück, die Haken bleiben. */
function NichtErlaubt({ grund, mitErlauben }: { grund?: string; mitErlauben: boolean }) {
  if (grund === undefined) return null;
  return (
    <p className="paket-grund klein">
      {grund}{' '}
      {mitErlauben && (
        <Link to={DARF_ERLAUBEN} className="verweis">
          {t('werkbank.darf.erlauben')}
        </Link>
      )}
    </p>
  );
}

/** Zeile aus dem offiziellen Katalog: mit Haken – fremde Kataloge installiert man je Paket. */
function MitHaken({ z, e, children }: { z: PaketeZustand; e: Verfuegbar; children: ReactNode }) {
  const geht = waehlbar(e, z);
  const gewaehlt = geht && z.auswahl.includes(e.p.id);
  return (
    <li className={`mit-haken paketreihe${gewaehlt ? ' gewaehlt' : ''}`}>
      <Wahlhaken
        an={gewaehlt}
        gesperrt={!geht}
        beschriftung={t('werkbank.pakete.mehrere.waehlen', { name: e.p.name })}
        setze={(ja) => z.setAuswahl((a) => (ja ? [...a, e.p.id] : a.filter((id) => id !== e.p.id)))}
      />
      {children}
    </li>
  );
}
const OhneHaken = ({ children }: { z: PaketeZustand; e: Verfuegbar; children: ReactNode }) => <li>{children}</li>;

/** Ein verfügbares Paket mit Haken; darunter Version, Beschreibung und ggf. warum es nicht geht. */
function Zeile({
  z,
  e,
  titel,
  funde,
  offen,
  quelleOffen,
  hauptName,
  mitErlauben,
  kurz,
}: Umfeld & {
  e: Verfuegbar;
  titel?: Teile;
  funde?: Funde;
  /** Steht unter seinem Hauptpaket: kurzer Name, ohne „ergänzt …“. */
  kurz?: boolean;
}) {
  const an = offen === e.p.id && quelleOffen === (e.offiziell ? null : e.url);
  const dms = z.stand?.dms ?? '';
  const unpassend = passtNicht(e, dms);
  const groesse = groesseVon(e, dms);
  const haupt = !kurz && e.art === 'ergaenzung' && e.haupt ? hauptName(e.haupt) : null;
  const Huelle = e.offiziell ? MitHaken : OhneHaken;
  return (
    <Huelle z={z} e={e}>
      <Link
        to={`/werkbank/pakete/${e.p.id}${e.offiziell ? '' : `?quelle=${encodeURIComponent(e.url)}`}`}
        className={`eintrag werk ${an ? 'an' : ''}`}>
        <ZeileTitel e={e} titel={kurz ? kurzName(e.p.name) : titel} haupt={haupt} land={z.stand?.land} />
        <span className="unter">{[e.p.aktuell, groesse > 0 && groesseText(groesse), e.p.beschreibung].filter(Boolean).join(' · ')}</span>
        {unpassend && <span className="unter">{t('pakete.ablauf.dms', { dms: e.p.versionen[0]?.dms ?? '', version: dms })}</span>}
        {funde && <Fundstellen funde={funde} />}
      </Link>
      {e.offiziell && !unpassend && <NichtErlaubt grund={z.nichtErlaubt[e.p.id]} mitErlauben={mitErlauben} />}
    </Huelle>
  );
}

/** Ein Abschnitt der Liste mit „Alle auswählen“; Ergänzungen (#2645) stehen eingerückt unter ihrem Paket. */
function Abschnitt({
  titel,
  liste,
  umfeld,
  unter,
  kurz,
  anker,
}: {
  titel: string;
  liste: Verfuegbar[];
  umfeld: Umfeld;
  unter?(e: Verfuegbar): Verfuegbar[];
  kurz?: boolean;
  anker?: string;
}) {
  if (!liste.length) return null;
  return (
    <section aria-label={titel} data-anker={anker}>
      <h2 className="ueber">{titel}</h2>
      <AlleWaehlen z={umfeld.z} liste={liste} ohneErgaenzungen={!!unter && liste.some((e) => unter(e).length)} />
      <ul className="mappenliste">
        {liste.map((e) => {
          const dazu = unter?.(e) ?? [];
          return (
            <Fragment key={schluessel(e)}>
              <Zeile e={e} kurz={kurz} {...umfeld} />
              {dazu.length > 0 && (
                <li className="paket-ergaenzungen">
                  <ul className="mappenliste" aria-label={t('werkbank.pakete.dazu.ergaenzungen-zu', { name: e.p.name })}>
                    {dazu.map((x) => (
                      <Zeile key={schluessel(x)} e={x} kurz {...umfeld} />
                    ))}
                  </ul>
                </li>
              )}
            </Fragment>
          );
        })}
      </ul>
    </section>
  );
}

/** Ohne Suche: „Für dich empfohlen“, Ergänzungen zu Installiertem, „Weitere Pakete“, Sprachen – jeder Eintrag einmal. */
function Gegliedert({ g, umfeld }: { g: Gliederung; umfeld: Umfeld }) {
  const teil = { umfeld, unter: g.unter };
  return (
    <>
      <Abschnitt titel={t('werkbank.pakete.dazu.empfohlen')} liste={g.empfohlen} anker="werkbank.pakete.empfohlen" {...teil} />
      {g.zuInstallierten.map((x) => (
        <Abschnitt key={x.id} titel={t('werkbank.pakete.dazu.ergaenzungen-zu', { name: x.name })} liste={x.liste} umfeld={umfeld} kurz />
      ))}
      <Abschnitt titel={t('werkbank.pakete.dazu.weitere')} liste={g.weitere} {...teil} />
      <Abschnitt titel={t('werkbank.pakete.dazu.sprachen-liste')} liste={g.sprachen} umfeld={umfeld} />
    </>
  );
}
