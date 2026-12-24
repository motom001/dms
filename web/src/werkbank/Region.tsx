import { useCallback, useEffect, useState } from 'react';
import { Link } from '../ort';
import { landname } from '../../../shared/src/laender';
import { paketeZumLand } from '../../../shared/src/pakete';
import { REGION_STANDARD, setzeFormate, setzeZeitzone } from '../../../shared/src/region';
import { paketeApi } from '../api/pakete';
import { werkbankApi, type Region, type RegionStand } from '../api/werkbank';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { t } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { RegionFormate } from './RegionFormate';
import { Bereich, Feld, type Klappe } from '../bausteine';

/**
 * Werkbank → Einstellungen → Sprache und Region (#726, #2308), Abschnitt Region: Land, Bundesland und Zeitzone an einer Stelle, dazu die Formate (#1610) und
 * die Feiertage des laufenden Jahres als Vorschau.
 */
export function useRegion(offen: boolean) {
  const [stand, setStand] = useState<RegionStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setStand(await werkbankApi.region());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (offen) void laden();
  }, [offen, laden]);
  return { stand, fehler, laden, setStand };
}
export type RegionZustand = ReturnType<typeof useRegion>;

const datum = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(gebietsschema(), { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });

/** Woher die Feiertage kommen (#1696): aus einem Regionspaket oder von Ablago selbst. */
function Feiertagsquelle({ paket }: { paket: RegionStand['feiertagsquelle'] }) {
  return (
    <p className="leise klein">
      {paket ? t('werkbank.region.feiertage.quelle.paket', { paket: paket.name }) : t('werkbank.region.feiertage.quelle.ablago')}
    </p>
  );
}

/**
 * Pakete zum gespeicherten Land (#2446): was dafür noch fehlt und welche Länderteile für ein anderes Land gemacht sind. In
 * Deutschland ohne fremde Teile fragt die Seite den Katalog nicht und zeigt nichts.
 */
function PaketeZumLand({ land }: { land: string }) {
  const [pakete, setPakete] = useState<ReturnType<typeof paketeZumLand> | null>(null);
  useEffect(() => {
    let aktiv = true;
    const lade = async () => {
      const { installiert, dms } = await paketeApi.pakete();
      const ohne = paketeZumLand(null, land, dms, installiert);
      if (land === REGION_STANDARD.land && !ohne.fremd.length) return ohne;
      const k = await paketeApi.paketKatalog(false).catch(() => null);
      return paketeZumLand(k?.kataloge.find((x) => x.offiziell)?.katalog ?? null, land, dms, installiert);
    };
    // Wer Pakete nicht verwalten darf, sieht hier nichts – die Region lässt sich trotzdem einstellen.
    lade().then(
      (x) => aktiv && setPakete(x),
      () => aktiv && setPakete(null),
    );
    return () => {
      aktiv = false;
    };
  }, [land]);
  if (!pakete || (!pakete.dazu.length && !pakete.fremd.length)) return null;
  const liste = (l: Array<{ id: string; name: string }>) => (
    <ul>
      {l.map((p) => (
        <li key={p.id}>
          <Link className="verweis" to={`/werkbank/pakete/${encodeURIComponent(p.id)}`}>
            {p.name}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="stapel" aria-labelledby="region-pakete">
      <h3 className="h4" id="region-pakete">
        {t('werkbank.region.pakete', { land: landname(land) })}
      </h3>
      {pakete.dazu.length > 0 && (
        <>
          <p>{t('werkbank.region.pakete.dazu', { land: landname(land) })}</p>
          {liste(pakete.dazu)}
        </>
      )}
      {pakete.fremd.length > 0 && (
        <>
          <p>{t('werkbank.region.pakete.fremd')}</p>
          {liste(pakete.fremd)}
          <p className="leise klein">{t('werkbank.region.pakete.fremd.hinweis')}</p>
        </>
      )}
    </section>
  );
}

export function RegionBereich({ z, klappe }: { z: RegionZustand; klappe: Klappe }) {
  const s = z.stand;
  const [e, setE] = useState<Region | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [sendet, setSendet] = useState(false);
  useEffect(() => {
    if (s && !e) setE(s.region);
  }, [s, e]);
  const ent = useEntwurf(s?.region ?? null, e, {
    aus: !e,
    zuruecksetzen: () => {
      setE(s?.region ?? null);
      setMeldung(undefined);
    },
  });
  if (!s || !e)
    return z.fehler ? (
      <div className="hinweis schlecht">
        <p>{z.fehler}</p>
      </div>
    ) : (
      <p className="leise">{t('werkbank.region.lade')}</p>
    );
  async function speichern() {
    setSendet(true);
    try {
      const n = await werkbankApi.regionSetzen(e!);
      z.setStand(n);
      setE(n.region);
      setzeZeitzone(n.region.zeitzone);
      setzeFormate(n.region.formate);
      setMeldung({ art: 'gut', text: t('werkbank.region.gespeichert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setSendet(false);
    }
  }
  // Eine gespeicherte Zone, die nicht in der Liste steht (z. B. über die Schnittstelle), bleibt wählbar.
  const zonen = s.zeitzonen.includes(e.zeitzone) ? s.zeitzonen : [e.zeitzone, ...s.zeitzonen];
  // Regionen des gewählten Landes (#2436); ohne Regionspaket gibt es für andere Länder als Deutschland keine.
  const regionen = s.regionenJeLand[e.land];
  const hatRegionen = !!regionen && Object.keys(regionen).length > 0;
  const deutsch = e.land === 'DE';
  const jahr = s.feiertage[0]?.datum.slice(0, 4) ?? '';
  return (
    <Bereich id="region" titel={t('werkbank.region.titel')} beschreibung={t('werkbank.region.einleitung')} klappe={klappe}>
      {meldung && (
        <div className={`hinweis ${meldung.art}`} role="status">
          <p>{meldung.text}</p>
        </div>
      )}
      <form
        className="editorform"
        onSubmit={(x) => {
          x.preventDefault();
          void speichern();
        }}
        onKeyDown={ent.tasten}>
        <Feld beschriftung={t('werkbank.region.land')}>
          <select id="region-land" value={e.land} onChange={(x) => setE({ ...e, land: x.target.value, bundesland: null })}>
            {Object.entries(s.laender).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Feld>
        {!regionen && <p className="leise klein">{t('werkbank.region.ohne-paket')}</p>}
        {hatRegionen && (
          <Feld
            beschriftung={t(deutsch ? 'werkbank.region.bundesland' : 'werkbank.region.region')}
            optional
            hinweis={t('werkbank.region.bundesland.hinweis')}>
            <select id="region-bundesland" value={e.bundesland ?? ''} onChange={(x) => setE({ ...e, bundesland: x.target.value || null })}>
              <option value="">{t('werkbank.region.bundesland.keins')}</option>
              {Object.entries(regionen).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Feld>
        )}
        <Feld beschriftung={t('werkbank.region.zeitzone')} hinweis={t('werkbank.region.zeitzone.hinweis')}>
          <select id="region-zeitzone" value={e.zeitzone} onChange={(x) => setE({ ...e, zeitzone: x.target.value })}>
            {zonen.map((zz) => (
              <option key={zz} value={zz}>
                {zz.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </Feld>
        {/* Formate (#1610): Datum, Zahlen, Telefon, Arbeitstage und Wochenbeginn – mit Vorschau des Entwurfs. */}
        <RegionFormate f={e.formate} setze={(formate) => setE({ ...e, formate })} />
        <Speicherleiste ent={ent} gegenstand={t('werkbank.region.titel')} sendet={sendet} />
      </form>
      <PaketeZumLand land={s.region.land} />
      <section className="stapel" aria-labelledby="region-feiertage">
        <h3 className="h4" id="region-feiertage">
          {jahr ? t('werkbank.region.feiertage.jahr', { jahr }) : t('werkbank.region.feiertage')}
        </h3>
        {ent.geaendert && <p className="leise klein">{t('werkbank.region.feiertage.gespeichert')}</p>}
        {!s.feiertage.length ? (
          <p className="leise">{t(s.regionenJeLand[s.region.land] ? 'werkbank.region.feiertage.ohne' : 'werkbank.region.ohne-paket')}</p>
        ) : (
          <ul>
            {s.feiertage.map((f) => (
              <li key={f.datum}>
                <span className="leise">{datum(f.datum)}</span> {f.name}
              </li>
            ))}
          </ul>
        )}
        {s.feiertage.length > 0 && <Feiertagsquelle paket={s.feiertagsquelle} />}
        <p className="leise klein">{t('werkbank.region.feiertage.wofuer')}</p>
      </section>
    </Bereich>
  );
}
