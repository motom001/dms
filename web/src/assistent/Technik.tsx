import { useState } from 'react';
import { DARF_VORGABE, erlaubt, type PaketStufe } from '../../../shared/src/darf';
import { FAEHIGKEIT_MIT_ZUSTIMMUNG, FAEHIGKEITEN, type Faehigkeit } from '../../../shared/src/einrichtungsplan';
import { katalogPaketSeite, inMB, type KatalogPaket, KATALOG_LINK_REL } from '../../../shared/src/pakete';
import { landname } from '../../../shared/src/laender';
import { REGION_STANDARD } from '../../../shared/src/region';
import { sprache } from '../../../shared/src/sprache';
import { einrichtungApi } from '../api/einrichtung';
import { Aufklapper, Knopf, Schalter } from '../bausteine';
import { t } from '../sprache';
import { Schrittformular } from './formular';
import { ersterSatz, technischePakete } from './paketwahl';
import type { Sammlung } from './sammlung';
import { ablauf, setzeSammlung } from './stand';

/**
 * „Was soll Ablago im Hintergrund können?“ (#2635) statt einer Paketliste: Was jede Ablage bekommt, steht als Satz da,
 * vier Fähigkeiten sind Schalter, anfangs aus. Der Schritt lädt nichts aus dem Internet (#2647); erst „Jetzt einrichten“
 * fragt den Katalog ab. „Welche Pakete sind das?“ fragt ihn auf Wunsch schon hier.
 */

/** Was ein Paket hinter dem Schalter mindestens braucht; `null` geht mit jeder Antwort außer „Keine“. */
const BRAUCHT: Record<Faehigkeit, PaketStufe | null> = {
  uebersetzen: 'lokal',
  aehnliche: 'lokal',
  archivfassung: null,
  'nach-aussen': 'netz',
};

export function Technik({ s, zurWahl, selbst }: { s: Sammlung; zurWahl: () => void; selbst(): void }) {
  const [an, setAn] = useState<readonly Faehigkeit[]>(s.faehigkeiten);
  const darf = s.darf?.pakete ?? DARF_VORGABE.pakete;
  const geht = (f: Faehigkeit) => {
    const stufe = BRAUCHT[f];
    return !stufe || erlaubt(darf, stufe);
  };
  const faehigkeiten = an.filter(geht);
  const merke = () => {
    ablauf.setSecrets({ paketEinstellungen: undefined });
    setzeSammlung((x) => ({ ...x, pakete: null, paketeVorgabe: null, paketeAuswahl: 'ablago', faehigkeiten: [...faehigkeiten] }));
  };
  const ohne = () => {
    ablauf.setSecrets({ paketEinstellungen: undefined });
    setzeSammlung((x) => ({ ...x, pakete: null, paketeVorgabe: null, paketeAuswahl: undefined, faehigkeiten: [] }));
    ablauf.next('pakete');
  };
  if (darf === 'keine')
    return (
      <Schrittformular schritt="pakete" zurWahl={zurWahl} merke={merke}>
        <p>{t('einrichtung.technik.keine')}</p>
        <p className="leise">{t('einrichtung.technik.keine.aendern')}</p>
      </Schrittformular>
    );
  return (
    <Schrittformular schritt="pakete" zurWahl={zurWahl} merke={merke}>
      <section className="blatt stapel" aria-labelledby="technik-immer">
        <h2 className="h3" id="technik-immer">
          {t('einrichtung.technik.immer')}
        </h2>
        <ul>
          <li>{t('einrichtung.technik.immer.lesen')}</li>
          {erlaubt(darf, 'lokal') && <li>{t('einrichtung.technik.immer.post')}</li>}
          <li>{t('einrichtung.technik.immer.erinnern')}</li>
          <li>{t('einrichtung.technik.immer.land', { land: landname(s.optional.land ?? REGION_STANDARD.land) })}</li>
        </ul>
      </section>
      <section className="blatt stapel" aria-labelledby="technik-dazu">
        <h2 className="h3" id="technik-dazu">
          {t('einrichtung.technik.dazu')}
        </h2>
        {FAEHIGKEITEN.map((f) => (
          <Schalter
            key={f}
            an={faehigkeiten.includes(f)}
            gesperrt={!geht(f)}
            setze={(ein) => setAn(ein ? [...an, f] : an.filter((x) => x !== f))}
            beschriftung={t(`einrichtung.technik.${f}`)}
            hinweis={
              geht(f)
                ? t(`einrichtung.technik.${f}.hinweis`)
                : t(`einrichtung.technik.gesperrt.${BRAUCHT[f] === 'netz' ? 'netz' : 'lokal'}`)
            }
          />
        ))}
        {faehigkeiten.includes(FAEHIGKEIT_MIT_ZUSTIMMUNG) && (
          <p className="hinweis info klein" role="status">
            {t('einrichtung.technik.nach-aussen.zustimmung')}
          </p>
        )}
      </section>
      <Dahinter key={faehigkeiten.join()} s={s} faehigkeiten={faehigkeiten} />
      <p className="leise klein">{t('einrichtung.technik.laden')}</p>
      <div className="knoepfe">
        <Knopf groesse="klein" onClick={selbst}>
          {t('einrichtung.pakete.selbst')}
        </Knopf>
        <Knopf groesse="klein" onClick={ohne}>
          {t('einrichtung.technik.ohne')}
        </Knopf>
      </div>
    </Schrittformular>
  );
}

/** Welche Pakete dahinterstecken: erst auf Wunsch, weil es den Katalog abfragt. */
function Dahinter({ s, faehigkeiten }: { s: Sammlung; faehigkeiten: readonly Faehigkeit[] }) {
  const [offen, setOffen] = useState(false);
  const [pakete, setPakete] = useState<KatalogPaket[] | null>(null);
  const [fehler, setFehler] = useState<string>();
  const lade = async () => {
    try {
      const k = (await einrichtungApi.einrichtungPaketKatalog()).kataloge.find((x) => x.offiziell);
      if (!k?.katalog) throw new Error(k?.fehler ?? t('werkbank.paketedazuholen.der-katalog-laesst-sich'));
      const ids = technischePakete({
        nutzung: s.nutzung,
        sprache: sprache(),
        land: s.optional.land,
        darf: s.darf?.pakete ?? DARF_VORGABE.pakete,
        faehigkeiten,
        katalog: k.katalog.pakete,
      });
      setPakete(ids.flatMap((id) => k.katalog!.pakete.filter((p) => p.id === id)));
    } catch (e) {
      setFehler((e as Error).message);
    }
  };
  const umschalten = () => {
    setOffen(!offen);
    if (!offen && !pakete) {
      setFehler(undefined);
      void lade();
    }
  };
  return (
    <section className="stapel">
      <Aufklapper offen={offen} umschalten={umschalten} steuert="technik-pakete">
        {t('einrichtung.technik.pakete')}
      </Aufklapper>
      {offen && (
        <div id="technik-pakete">
          {fehler ? (
            <p role="status">{t('einrichtung.technik.pakete.fehler', { grund: fehler })}</p>
          ) : !pakete ? (
            <p className="leise laedt" role="status">
              {t('werkbank.paketedazuholen.frage-den-offiziellen-paketkatalog')}
            </p>
          ) : (
            <ul className="liste-einfach">
              {pakete.map((p) => (
                <li key={p.id}>
                  <a className="verweis" href={katalogPaketSeite(p.id)} target="_blank" rel={KATALOG_LINK_REL}>
                    {p.name}
                  </a>{' '}
                  <span className="leise klein">
                    {inMB(p.versionen.find((v) => v.version === p.aktuell)?.groesse ?? 0)} · {ersterSatz(p.beschreibung)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
