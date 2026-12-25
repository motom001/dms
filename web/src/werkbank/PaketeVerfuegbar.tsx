import { useState, type ReactNode } from 'react';
import { Etikett, Fundstellen, Hervorgehoben, KeineTreffer, ListenSuche, Umschalter, useListenSuche, Wahlhaken } from '../bausteine';
import { passtZumLand } from '../../../shared/src/pakete';
import type { Fundquelle } from '../../../shared/src/listensuche';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { t } from '../sprache';
import { Herausgeber } from './PaketVorschau';
import { AnderesLand } from './PaketDienst';
import { AlleWaehlen } from './pakete/mehrere';
import { PlakettenWarnungen } from './pakete/plaketten';
import { empfohlene, passtNicht, verfuegbare, waehlbar, type Verfuegbar } from './pakete/verfuegbar';
import type { PaketeZustand } from './paketeZustand';

/**
 * Werkbank → Pakete, „Verfügbar“ (#1048) nach den Regeln der Katalog-Übersicht (dms-registry #165): oben „Für dich
 * empfohlen“, darunter „Weitere Pakete“ – ohne Sprachen und ohne Ergänzungen, deren Hauptpaket es gibt. Sprachen stehen
 * unter dem Filter „Sprachen“, Ergänzungen beim Hauptpaket („Dazu passend“); die Suche findet alles. Mit den Haken
 * wählt man mehrere zum gemeinsamen Installieren (#2486, pakete/mehrere.tsx).
 */

type Wahl = 'pakete' | 'sprachen';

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

export function PaketeVerfuegbar({ z, offen }: { z: PaketeZustand; offen?: string }) {
  const d = useDaten();
  const [wahl, setWahl] = useState<Wahl>('pakete');
  const installiert = z.stand?.installiert ?? [];
  const land = z.stand?.land;
  const quelleOffen = new URLSearchParams(location.search).get('quelle');
  const alle = verfuegbare(z);
  const such = useListenSuche(alle, { quellen });
  if (!z.kataloge)
    return (
      <p className="leise klein">
        {t('werkbank.pakete.klicke-katalog-abrufen-um', {
          knopf: installiert.length ? t('werkbank.pakete.nach-neuen-versionen-suchen') : t('werkbank.pakete.katalog-abrufen'),
        })}
      </p>
    );
  if (!alle.length) return <p className="leise leerliste">{t('werkbank.pakete.alle-pakete-des-katalogs')}</p>;

  // Ergänzung mit bekanntem Hauptpaket: nur beim Hauptpaket und in der Suche (#1048).
  const beimHaupt = (e: Verfuegbar) =>
    e.art === 'ergaenzung' && !!e.haupt && (installiert.some((i) => i.id === e.haupt) || alle.some((x) => x.p.id === e.haupt));
  const sprachen = alle.filter((e) => e.art === 'sprache');
  const ids = new Set(empfohlene(z, !!d.zaehler.merkmale?.beruflich).map((e) => e.p.id));
  const empfohlen = [...ids].flatMap((id) => alle.filter((e) => e.offiziell && e.p.id === id));
  // Pakete für andere Länder (#2435) stehen am Ende, sonst bleibt die Reihenfolge.
  const passt = (e: Verfuegbar) => passtZumLand(e.p.laender, land);
  const rest = alle.filter((e) => e.art !== 'sprache' && !beimHaupt(e) && !empfohlen.includes(e));
  const weitere = [...rest.filter(passt), ...rest.filter((e) => !passt(e))];
  const zeile = {
    z,
    offen,
    land,
    quelleOffen,
    hauptName: (id: string) => installiert.find((i) => i.id === id)?.name ?? alle.find((x) => x.p.id === id)?.p.name ?? id,
  };
  const eintrag = (
    e: Verfuegbar,
    titel?: Parameters<typeof Hervorgehoben>[0]['teile'],
    funde?: Parameters<typeof Fundstellen>[0]['funde'],
  ) => <Zeile key={`${e.url}|${e.p.id}`} e={e} titel={titel} funde={funde} {...zeile} />;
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
          anzahl={t('werkbank.pakete.dazu.anzahl', { anzahl: alle.length })}
          filter={
            sprachen.length > 0 && !such.aktiv ? (
              <Umschalter
                wert={wahl}
                setze={setWahl}
                beschriftung={t('werkbank.pakete.dazu.art')}
                anker="werkbank.pakete.art"
                wahlen={[
                  { wert: 'pakete', text: t('werkbank.pakete.dazu.pakete') },
                  { wert: 'sprachen', text: t('werkbank.pakete.dazu.sprachen', { anzahl: sprachen.length }) },
                ]}
              />
            ) : undefined
          }
        />
      </div>
      {such.aktiv ? (
        !such.treffer.length ? (
          <KeineTreffer zuruecksetzen={such.zuruecksetzen} />
        ) : (
          <>
            <AlleWaehlen z={z} liste={such.treffer.map((x) => x.eintrag)} />
            <ul className="mappenliste" aria-label={t('werkbank.pakete.dazu.treffer')}>
              {such.treffer.map((x) => eintrag(x.eintrag, x.titel, x.funde))}
            </ul>
          </>
        )
      ) : wahl === 'sprachen' ? (
        <ul className="mappenliste" aria-label={t('werkbank.pakete.dazu.sprachen-liste')}>
          {sprachen.map((e) => eintrag(e))}
        </ul>
      ) : (
        <Erste
          empfohlen={empfohlen.map((e) => eintrag(e))}
          weitere={weitere.map((e) => eintrag(e))}
          alleEmpfohlenen={<AlleWaehlen z={z} liste={empfohlen} />}
          alleWeiteren={<AlleWaehlen z={z} liste={weitere} />}
          hinweis={alle.some(beimHaupt)}
        />
      )}
    </>
  );
}

/** Ein verfügbares Paket: Name (Suchwort hervorgehoben), Herausgeber, Quelle, Art; darunter Version und Beschreibung. */
function Zeile({
  z,
  e,
  titel,
  funde,
  offen,
  land,
  quelleOffen,
  hauptName,
}: {
  z: PaketeZustand;
  e: Verfuegbar;
  titel?: Parameters<typeof Hervorgehoben>[0]['teile'];
  funde?: Parameters<typeof Fundstellen>[0]['funde'];
  offen?: string;
  land?: string;
  quelleOffen: string | null;
  hauptName(id: string): string;
}) {
  const an = offen === e.p.id && (e.offiziell ? !quelleOffen : quelleOffen === e.url);
  const dms = z.stand?.dms ?? '';
  const gesperrt = passtNicht(e, dms);
  const gewaehlt = waehlbar(e, dms) && z.auswahl.includes(e.p.id);
  return (
    <li className={e.offiziell ? `mit-haken paketreihe${gewaehlt ? ' gewaehlt' : ''}` : undefined}>
      {e.offiziell && (
        <Wahlhaken
          an={gewaehlt}
          gesperrt={gesperrt}
          beschriftung={t('werkbank.pakete.mehrere.waehlen', { name: e.p.name })}
          setze={(ja) => z.setAuswahl((a) => (ja ? [...a, e.p.id] : a.filter((id) => id !== e.p.id)))}
        />
      )}
      <Link
        to={`/werkbank/pakete/${e.p.id}${e.offiziell ? '' : `?quelle=${encodeURIComponent(e.url)}`}`}
        className={`eintrag werk ${an ? 'an' : ''}`}>
        <span className="titel">
          <Hervorgehoben teile={titel} text={e.p.name} />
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
          {e.art === 'ergaenzung' && e.haupt && (
            <>
              {' '}
              <Etikett>{t('werkbank.pakete.dazu.ergaenzt', { name: hauptName(e.haupt) })}</Etikett>
            </>
          )}
        </span>
        <span className="unter">
          {e.p.aktuell} · {e.p.beschreibung}
        </span>
        {gesperrt && <span className="unter">{t('pakete.ablauf.dms', { dms: e.p.versionen[0]?.dms ?? '', version: dms })}</span>}
        {funde && <Fundstellen funde={funde} />}
      </Link>
    </li>
  );
}

/** Ohne Suche (#1048): „Für dich empfohlen“, darunter „Weitere Pakete“ und der Hinweis auf Ergänzungen beim Hauptpaket. */
function Erste({
  empfohlen,
  weitere,
  alleEmpfohlenen,
  alleWeiteren,
  hinweis,
}: {
  empfohlen: ReactNode[];
  weitere: ReactNode[];
  /** „Alle auswählen“ je Abschnitt (#2486). */
  alleEmpfohlenen: ReactNode;
  alleWeiteren: ReactNode;
  hinweis: boolean;
}) {
  return (
    <>
      {empfohlen.length > 0 && (
        <section aria-label={t('werkbank.pakete.dazu.empfohlen')} data-anker="werkbank.pakete.empfohlen">
          <h2 className="ueber">{t('werkbank.pakete.dazu.empfohlen')}</h2>
          {alleEmpfohlenen}
          <ul className="mappenliste">{empfohlen}</ul>
        </section>
      )}
      {weitere.length > 0 && (
        <section aria-label={t('werkbank.pakete.dazu.weitere')}>
          {empfohlen.length > 0 && <h2 className="ueber">{t('werkbank.pakete.dazu.weitere')}</h2>}
          {alleWeiteren}
          <ul className="mappenliste">{weitere}</ul>
        </section>
      )}
      {hinweis && <p className="leise klein">{t('werkbank.pakete.dazu.ergaenzungen-hinweis')}</p>}
    </>
  );
}
