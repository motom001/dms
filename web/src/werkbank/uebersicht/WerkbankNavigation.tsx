import { useMemo, useState } from 'react';
import { Link } from '../../ort';
import { t, tn } from '../../sprache';
import { Etikett, Knopf, Suchfeld, Zahl } from '../../bausteine';
import { HandyBereiche } from './HandyBereiche';
import { AnsichtSymbol } from '../../Symbol';
import { WERKBANK_SYMBOLE } from '../bereichsymbole';
import { GRUPPEN, GRUPPEN_VORGABE, type Gruppe } from '../../../../shared/src/werkbankansicht';
import { useWerkbankSuche, WerkbankSucheTreffer } from '../suche/WerkbankSuche';

/* ---------- Leiste mit Gruppen (#68) ---------- */

export interface WerkbankEintrag {
  pfad: string;
  name: string;
  gruppe: Gruppe | null;
  zahl?: number;
  warn?: string | number;
  warnTitel?: string;
  /** Nur für die Werkbank-Suche (#1570): umgezogen, steht nicht mehr in der Leiste. */
  nurSuche?: true;
  /** Wohin der Eintrag führt, wenn nicht nach /werkbank/<pfad> (#1570: Seite eines mitgelieferten Anbieters). */
  weg?: string;
  /** Ein hier angestoßener Auftrag ist zu Ende (#2181) – bis man den Bereich öffnet. */
  auftrag?: 'fertig' | 'fehler';
}

/**
 * Leiste der Werkbank. Ausgeblendete Bereiche (#281) fehlen – außer dem offenen und solchen mit Hinweis.
 * Unten: wie viele ausgeblendet sind, zum Aufklappen, und der Weg zu „Werkbank anpassen“.
 * `laedt`: Die gewählte Stufe und die Einblendungen (#987) kommen noch; die Leiste sagt das mit `aria-busy` (#1409).
 * Bis dahin steht nur die Übersicht da (sie ist immer sichtbar) und darunter eine leise Zeile – vorher zeigte die Leiste
 * kurz alle Bereiche und schrumpfte danach (#1418). So bleibt die Übersicht oben stehen; die Suche findet ohnehin auch
 * ausgeblendete Bereiche.
 * `handy` (#1204, schmaler Bildschirm): die Bereiche als eigener Schritt – Überschrift, Suche, oben der Handy-Schwerpunkt,
 * darunter „Alle Bereiche“ mit den Gruppen als Reiter (`HandyBereiche`); `gruppe` aus `?bereiche=<gruppe>`.
 */
export function WerkbankNavigation({
  bereich,
  eintraege,
  gruppen: gruppenFolge = GRUPPEN_VORGABE,
  zeigen = () => true,
  benutzt: eingerichtet = [],
  laedt = false,
  handy = null,
}: {
  bereich: string;
  eintraege: WerkbankEintrag[];
  /** Reihenfolge der Gruppen (#1957); die Einträge kommen schon in der Reihenfolge der Leiste. */
  gruppen?: readonly Gruppe[];
  zeigen?: (pfad: string) => boolean;
  benutzt?: string[];
  laedt?: boolean;
  handy?: { gruppe: Gruppe | null } | null;
}) {
  const [alleZeigen, setAlleZeigen] = useState(false);
  // Werkbank-Suche (#725, #2204): Bereiche unter neuem und altem Namen (auch ausgeblendete) und alle Einstellungen mit Wert.
  const [suche, setSuche] = useState('');
  const bereiche = useMemo(() => eintraege.map(({ pfad, name, weg }) => ({ pfad, name, weg })), [eintraege]);
  const sz = useWerkbankSuche(bereiche, suche, setSuche);
  const treffer = sz.ergebnis;
  const leiste = eintraege.filter((e) => !e.nurSuche);
  const ausgeblendet = leiste.filter((e) => e.pfad !== 'uebersicht' && !zeigen(e.pfad));
  const sichtbar = (e: WerkbankEintrag) => alleZeigen || zeigen(e.pfad) || e.pfad === bereich || !!e.warn;
  const liste = inDerLeiste(leiste, laedt, sichtbar);
  const gruppen = gruppenFolge.filter((g) => liste.some((e) => e.gruppe === g));
  const eintrag = (e: WerkbankEintrag) => navEintrag(e, bereich, zeigen);
  const benutzt = ausgeblendet.filter((e) => eingerichtet.includes(e.pfad)).length;
  return (
    <>
      {handy && <h1 className="wb-bereiche-titel">{t('werkbank.uebersicht.bereiche-der-werkbank')}</h1>}
      <WoBinIch handy={!!handy} />
      <nav className="sichtliste werkbankleiste" aria-busy={laedt || undefined}>
        <Suchfeld
          className="werkbanksuche"
          wert={suche}
          setze={setSuche}
          platzhalter={t('werkbank.suche.platzhalter')}
          beschriftung={t('werkbank.suche.label')}
          beiTab={sz.ergaenze}
        />
        <WerkbankSucheTreffer z={sz} setze={setSuche} gruppeVon={(ziel) => gruppeVon(eintraege, ziel)} />
        {!treffer && handy && <HandyBereiche liste={liste} gruppe={handy.gruppe} gruppen={gruppenFolge} eintrag={eintrag} />}
        {!treffer &&
          !handy &&
          liste
            .filter((e) => !e.gruppe)
            .map((e) => (
              <div key={e.pfad} className="wbgruppe ohne">
                {eintrag(e)}
              </div>
            ))}
        {ladezeile(laedt, treffer)}
        {!treffer &&
          !handy &&
          gruppen.map((g) => (
            <div key={g} className="wbgruppe">
              <h3 className="gruppentitel">{GRUPPEN[g]}</h3>
              {liste.filter((e) => e.gruppe === g).map(eintrag)}
            </div>
          ))}
        <p className="ausgeblendet-fuss leise klein">
          {ausgeblendet.length > 0 && (
            <>
              <Knopf groesse="klein" aria-expanded={alleZeigen} onClick={() => setAlleZeigen(!alleZeigen)}>
                {alleZeigen
                  ? t('werkbank.uebersicht.ausgeblendete-verbergen')
                  : t('werkbank.uebersicht.bereiche-ausgeblendet', {
                      anzahl: ausgeblendet.length,
                      wert: benutzt ? t('werkbank.uebersicht.davon-eingerichtet', { benutzt }) : '',
                    })}
              </Knopf>
              {' · '}
            </>
          )}
          <Link to="/werkbank/ansicht" className="verweis" anker="werkbank.anpassen">
            {t('werkbank.uebersicht.werkbank-anpassen')}
          </Link>
        </p>
      </nav>
    </>
  );
}

/**
 * Wo bin ich (#1947)? Oben in der Leiste, immer und auch gleich nach der Einrichtung: „Du bist in der Verwaltung“ und der
 * Weg zurück zu den eigenen Unterlagen. Rückmeldung von außen: Erst nach einem Moment kam „Ah ja, ich bin ja in der
 * Verwaltung (Werkbank)“. Kein Warnhinweis (der stünde im roten Balken, B6/C14), sondern eine ruhige Ortsangabe wie die
 * Überschrift einer Einstellungsseite. Am Handy steht darüber schon „Bereiche der Werkbank“ – dort nur der Satz.
 */
function WoBinIch({ handy }: { handy: boolean }) {
  return (
    <div className="wb-hier">
      {!handy && <p className="wb-hier-titel">{t('werkbank.uebersicht.ort.titel')}</p>}
      <p className="leise klein">
        {tn('werkbank.uebersicht.ort.text', {
          ablage: (
            <Link to="/ablage" className="verweis">
              {t('werkbank.uebersicht.ort.ablage')}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}

/** Einträge der Leiste; solange die Stufe lädt (#1418), nur die Übersicht – sie ist immer sichtbar. */
function inDerLeiste(eintraege: WerkbankEintrag[], laedt: boolean, sichtbar: (e: WerkbankEintrag) => boolean) {
  return eintraege.filter(laedt ? (e) => e.pfad === 'uebersicht' : sichtbar);
}

/** Gruppe des Bereichs, zu dem ein Treffer der Suche führt (für die Unterzeile). */
function gruppeVon(eintraege: WerkbankEintrag[], ziel: string): string | undefined {
  const e = eintraege.find((x) => (x.weg ?? (x.pfad === 'uebersicht' ? '/werkbank' : `/werkbank/${x.pfad}`)) === ziel);
  return e?.gruppe ? GRUPPEN[e.gruppe] : undefined;
}

/** Leise Zeile statt der Bereiche, solange die Stufe lädt (#1418) – nicht bei Suchtreffern. */
function ladezeile(laedt: boolean, treffer: unknown) {
  if (!laedt || treffer) return null;
  return <p className="leise klein werkbankleiste-laedt">{t('werkbank.uebersicht.bereiche-laden')}</p>;
}

/** Ein Bereich in der Leiste: Name, Hinweis oder Zahl; ausgeblendete mit Titel. */
function navEintrag(e: WerkbankEintrag, bereich: string, zeigen: (pfad: string) => boolean) {
  const aus = !e.nurSuche && !zeigen(e.pfad);
  return (
    <Link
      key={e.pfad}
      anker={`werkbank.bereich:${e.pfad}`}
      to={e.weg ?? (e.pfad === 'uebersicht' ? '/werkbank' : `/werkbank/${e.pfad}`)}
      className={`sicht ${bereich === e.pfad ? 'an' : ''} ${aus ? 'ausgeblendet' : ''}`}
      title={aus ? (e.warn ? t('werkbank.uebersicht.ausgeblendet-steht-hier-wegen') : t('werkbank.uebersicht.ausgeblendet')) : undefined}>
      {/* #2198: Symbol vor dem Namen; der Name bleibt die Beschriftung. */}
      <AnsichtSymbol name={WERKBANK_SYMBOLE[e.pfad]} className="leistensymbol" />
      <span className="nm">{e.name}</span>
      {/* Gelb nur für Warnungen; Mengen leise grau, auch die 0 (#1287, Leitsatz 9). */}
      {e.warn ? (
        <Zahl wert={e.warn} art="warnung" title={e.warnTitel} beschriftung={e.warnTitel ? `${e.warn} – ${e.warnTitel}` : undefined} />
      ) : e.zahl !== undefined ? (
        <Zahl wert={e.zahl} />
      ) : null}
      {e.auftrag && <AuftragAmBereich art={e.auftrag} />}
    </Link>
  );
}

/** „fertig“ am Bereich (#2181): ein hier angestoßener Auftrag ist zu Ende; grün, ein Fehlschlag gelb. */
function AuftragAmBereich({ art }: { art: 'fertig' | 'fehler' }) {
  const gut = art === 'fertig';
  return (
    <Etikett
      art={gut ? 'gut' : 'warn'}
      punkt
      klein
      title={gut ? t('oberflaeche.auftrag-fertig.am-bereich-titel') : t('oberflaeche.auftrag-fertig.am-bereich-titel-fehler')}>
      {gut ? t('oberflaeche.auftrag-fertig.am-bereich-fertig') : t('oberflaeche.auftrag-fertig.am-bereich-fehler')}
    </Etikett>
  );
}
