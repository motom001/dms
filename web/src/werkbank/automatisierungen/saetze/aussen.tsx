import type { CardValue } from '@basis-app/ui';
import { useState } from 'react';
import {
  AUSSEN_GRENZEN,
  AUSSEN_METHODEN,
  AUSSEN_PARAMETER_NAME,
  INHALTSSTUFEN,
  zielFuer,
  zielHost,
  type AutomatisierungAnsicht,
  type DannEmail,
  type DannKarte,
  type DannUrl,
  type Inhaltsstufe,
} from '../../../../../shared/src/automatisierung';
import { automatisierungApi } from '../../../api/automatisierung';
import { Feld, Knopf, Platzhalter, usePlatzhalterEinsetzen, type PlatzhalterGruppe } from '../../../bausteine';
import { Link } from '../../../ort';
import { rueckfrage } from '../../../rueckfrage';
import { t } from '../../../sprache';
import { Symbol } from '../../../Symbol';
import { platzhalterGruppen } from '../../AutomatisierungAussen';
import { zeit } from '../hilfen';
import { empfaengerWert } from './empfaenger';
import { eingabeWert, satz, TextEingabe, wahlWert, zitat, type Teil, type Umfeld } from './satz';

/** Karten nach außen als Satz (#671, #2310): „URL aufrufen“ mit Ziel, Inhaltsstufe und Geheimnis, „E-Mail senden“. */

type Setze = (d: DannKarte) => void;

/* ---------- URL aufrufen ---------- */

/** Adresse unter einem freigegebenen Ziel; im Satz steht nur der Rechner. */
function adresseWert(d: DannUrl, u: Umfeld, setze: Setze): CardValue {
  const ziele = u.k.ziele ?? [];
  const ziel = d.adresse ? zielFuer(d.adresse, ziele) : null;
  const hinweis = ziel
    ? t(ziel.heimnetz ? 'automatisierung.ui.karte.dann.url.ziel.heimnetz' : 'automatisierung.ui.karte.dann.url.ziel.ok', {
        ziel: ziel.adresse,
      })
    : t('automatisierung.ui.karte.dann.url.adresse.hilfe');
  return eingabeWert({
    id: 'adresse',
    label: t('automatisierung.ui.karte.dann.url.adresse'),
    text: d.adresse ? zielHost(d.adresse) : '',
    leer: t('automatisierung.satz.leer.adresse'),
    breit: true,
    eingabe: () => (
      <>
        <Feld
          beschriftung={t('automatisierung.ui.karte.dann.url.adresse')}
          beschriftungVerbergen
          hinweis={hinweis}
          fehler={d.adresse && !ziel ? t('automatisierung.ui.karte.dann.url.ziel.fehlt', { host: zielHost(d.adresse) }) : undefined}>
          <input
            className="mono"
            value={d.adresse}
            maxLength={AUSSEN_GRENZEN.adresse}
            placeholder="https://hooks.example.org/ablago"
            list="aussen-ziele"
            onChange={(x) => setze({ ...d, adresse: x.target.value })}
          />
        </Feld>
        <datalist id="aussen-ziele">
          {ziele.map((z) => (
            <option key={z.adresse} value={z.adresse} />
          ))}
        </datalist>
        <p className="klein">
          <Link to="/werkbank/automatisierungen/ziele" className="verweis">
            {t('automatisierung.ui.karte.dann.url.ziele-link')}
          </Link>
        </p>
      </>
    ),
  });
}

/** Inhaltsstufe; „Mit Werten“ nur nach Bestätigung, denn dann verlassen Daten Ablago. */
async function waehleStufe(d: DannUrl, neu: Inhaltsstufe, setze: Setze) {
  if (neu !== 'werte') {
    setze({ ...d, inhalt: neu, bestaetigt: undefined });
    return;
  }
  const ja = await rueckfrage({
    titel: t('automatisierung.ui.karte.dann.url.werte.frage'),
    text: t('automatisierung.ui.karte.dann.url.werte.text'),
    ja: t('automatisierung.ui.karte.dann.url.werte.ja'),
  });
  if (ja) setze({ ...d, inhalt: 'werte', methode: 'POST', bestaetigt: true });
}

export function urlSatz(d: DannUrl, u: Umfeld, setze: Setze): Teil[] {
  return satz('dann.url', {
    adresse: adresseWert(d, u, setze),
    methode: wahlWert({
      id: 'methode',
      label: t('automatisierung.ui.karte.dann.url.methode'),
      wert: d.methode,
      optionen: AUSSEN_METHODEN.filter((m) => m !== 'GET' || d.inhalt !== 'werte').map((id) => ({ id, label: id })),
      setze: (x) => setze({ ...d, methode: x === 'GET' ? 'GET' : 'POST' }),
    }),
    inhalt: wahlWert({
      id: 'inhalt',
      label: t('automatisierung.ui.karte.dann.url.inhalt'),
      wert: d.inhalt,
      optionen: INHALTSSTUFEN.map((id) => ({
        id,
        label: t.frei(`automatisierung.ui.karte.dann.url.inhalt.${id}`),
        hint: t.frei(`automatisierung.ui.karte.dann.url.inhalt.${id}.text`),
      })),
      setze: (x) => void waehleStufe(d, x as Inhaltsstufe, setze),
    }),
    parameter: eingabeWert({
      id: 'parameter',
      label: t('automatisierung.ui.karte.dann.url.parameter'),
      text: d.parameter.map((p) => p.name || '…').join(', ') || t('automatisierung.satz.ohne-parameter'),
      breit: true,
      eingabe: () => <ParameterListe d={d} setze={setze} gruppen={platzhalterGruppen(u.wenn, u.typ, d.inhalt)} />,
    }),
  });
}

function ParameterListe({ d, setze, gruppen }: { d: DannUrl; setze: Setze; gruppen: PlatzhalterGruppe[] }) {
  const ein = usePlatzhalterEinsetzen();
  const aendere = (i: number, p: Partial<DannUrl['parameter'][number]>) =>
    setze({ ...d, parameter: d.parameter.map((y, j) => (j === i ? { ...y, ...p } : y)) });
  return (
    <>
      <ul className="satz-liste">
        {d.parameter.map((p, i) => (
          <li key={i}>
            <Feld
              beschriftung={t('automatisierung.ui.karte.dann.url.parameter.name')}
              fehler={p.name && !AUSSEN_PARAMETER_NAME.test(p.name) ? t('automatisierung.ui.karte.dann.url.parameter.falsch') : undefined}>
              <input
                className="mono"
                value={p.name}
                maxLength={AUSSEN_GRENZEN.name}
                placeholder={t('automatisierung.ui.aufruf.parameter.beispiel').split(',')[0]}
                onChange={(x) => aendere(i, { name: x.target.value.toLowerCase() })}
              />
            </Feld>
            <Feld beschriftung={t('automatisierung.ui.karte.dann.url.parameter.wert')}>
              <input
                {...ein.feld(`p${i}`, p.wert, (wert) => aendere(i, { wert }))}
                value={p.wert}
                maxLength={AUSSEN_GRENZEN.wert}
                onChange={(x) => aendere(i, { wert: x.target.value })}
              />
            </Feld>
            <Knopf
              groesse="klein"
              nurSymbol={t('automatisierung.satz.entfernen', { name: p.name || t('automatisierung.ui.karte.dann.url.parameter') })}
              onClick={() => setze({ ...d, parameter: d.parameter.filter((_, j) => j !== i) })}>
              <Symbol name="schliessen" />
            </Knopf>
          </li>
        ))}
      </ul>
      {d.parameter.length < AUSSEN_GRENZEN.parameter && (
        <Knopf groesse="klein" onClick={() => setze({ ...d, parameter: [...d.parameter, { name: '', wert: '' }] })}>
          {t('automatisierung.ui.karte.dann.url.parameter.hinzu')}
        </Knopf>
      )}
      {d.parameter.length > 0 && <Platzhalter einsetzen={ein.einsetzen} gruppen={gruppen} />}
      <p className="leise klein">{t('automatisierung.ui.karte.dann.url.parameter.hilfe', { anzahl: AUSSEN_GRENZEN.parameter })}</p>
    </>
  );
}

/** Unter dem Satz: Warnung bei „Mit Werten“ und das Geheimnis für die Signatur (erst nach dem Speichern). */
export function UrlZusatz({ d, u }: { d: DannUrl; u: Umfeld }) {
  const gespeichert = u.a && [...u.a.dann, ...u.a.sonst].some((x) => x.id === d.id && x.art === 'url') ? u.a : null;
  return (
    <>
      {d.inhalt === 'werte' && (
        <div className="hinweis warn klein" role="status">
          <p>
            <strong>{t('automatisierung.ui.karte.dann.url.werte.hinweis.titel')}</strong>{' '}
            {t('automatisierung.ui.karte.dann.url.werte.hinweis')}
          </p>
        </div>
      )}
      {gespeichert ? (
        <UrlGeheimnis a={gespeichert} karte={d.id} />
      ) : (
        <p className="leise klein">{t('automatisierung.ui.karte.dann.url.geheimnis.erst-speichern')}</p>
      )}
    </>
  );
}

/** Geheimnis einer gespeicherten Karte „URL aufrufen“: anlegen bzw. erneuern (nur einmal sichtbar), entfernen. */
function UrlGeheimnis({ a, karte }: { a: AutomatisierungAnsicht; karte: string }) {
  const [stand, setStand] = useState(a.geheimnisse?.find((g) => g.karte === karte) ?? null);
  const [neu, setNeu] = useState<{ geheimnis: string; kopiert: boolean } | null>(null);
  const [fehler, setFehler] = useState<string>();
  const lege = async () => {
    setFehler(undefined);
    try {
      const r = await automatisierungApi.automatisierungGeheimnis(a.id, karte);
      setNeu({ geheimnis: r.geheimnis, kopiert: false });
      setStand({ karte, erstellt: r.erstellt });
    } catch (e) {
      setFehler((e as Error).message);
    }
  };
  return (
    <section className="automatisierung-bereich aufruf" aria-label={t('automatisierung.ui.karte.dann.url.geheimnis')}>
      <p className="klein">
        {stand
          ? t('automatisierung.ui.karte.dann.url.geheimnis.seit', { zeit: zeit(stand.erstellt) })
          : t('automatisierung.ui.karte.dann.url.geheimnis.keins')}
      </p>
      <div className="knoepfe">
        <Knopf
          groesse="klein"
          onClick={async () => {
            if (
              !stand ||
              (await rueckfrage({
                titel: t('automatisierung.ui.karte.dann.url.geheimnis.neu.frage'),
                text: t('automatisierung.ui.karte.dann.url.geheimnis.neu.text'),
                ja: t('automatisierung.ui.karte.dann.url.geheimnis.neu'),
              }))
            )
              await lege();
          }}>
          {stand ? t('automatisierung.ui.karte.dann.url.geheimnis.neu') : t('automatisierung.ui.karte.dann.url.geheimnis.anlegen')}
        </Knopf>
        {stand && (
          <Knopf
            art="gefahr"
            groesse="klein"
            symbol="geloescht"
            rueckfrage={{
              titel: t('automatisierung.ui.karte.dann.url.geheimnis.entfernen.frage'),
              text: t('automatisierung.ui.karte.dann.url.geheimnis.entfernen.text'),
              ja: t('automatisierung.ui.karte.dann.url.geheimnis.entfernen'),
            }}
            onClick={async () => {
              try {
                await automatisierungApi.automatisierungGeheimnisEntfernen(a.id, karte);
                setStand(null);
                setNeu(null);
              } catch (e) {
                setFehler((e as Error).message);
              }
            }}>
            {t('automatisierung.ui.karte.dann.url.geheimnis.entfernen')}
          </Knopf>
        )}
      </div>
      {fehler && <p className="fehlertext klein">{fehler}</p>}
      {neu && (
        <div className="hinweis warn stapel" role="status">
          <p>
            <strong>{t('automatisierung.ui.aufruf.geheimnis.titel')}</strong> {t('automatisierung.ui.aufruf.geheimnis.text')}
          </p>
          <Feld beschriftung={t('automatisierung.ui.aufruf.geheimnis')}>
            <input id={`geheimnis-${karte}`} className="mono" readOnly value={neu.geheimnis} onFocus={(x) => x.target.select()} />
          </Feld>
          <div className="knoepfe">
            <Knopf
              groesse="klein"
              onClick={() =>
                void navigator.clipboard?.writeText(neu.geheimnis).then(
                  () => setNeu({ ...neu, kopiert: true }),
                  () => {},
                )
              }>
              {neu.kopiert ? t('automatisierung.ui.aufruf.kopiert') : t('automatisierung.ui.aufruf.geheimnis-kopieren')}
            </Knopf>
            <Knopf groesse="klein" onClick={() => setNeu(null)}>
              {t('automatisierung.ui.aufruf.gesichert')}
            </Knopf>
          </div>
        </div>
      )}
      <p className="leise klein">{t('automatisierung.ui.karte.dann.url.geheimnis.text')}</p>
    </section>
  );
}

/* ---------- E-Mail senden ---------- */

export function emailSatz(d: DannEmail, u: Umfeld, setze: Setze): Teil[] {
  const gruppen = platzhalterGruppen(u.wenn, u.typ);
  const text = (id: 'betreff' | 'text', zeilen: number) => {
    const label = t.frei(`automatisierung.ui.karte.dann.email.${id}`);
    return eingabeWert({
      id,
      label,
      text: zitat(d[id], gruppen),
      leer: t(id === 'text' ? 'automatisierung.satz.leer.mailtext' : 'automatisierung.satz.leer.betreff'),
      breit: true,
      eingabe: () => (
        <TextEingabe
          label={label}
          wert={d[id]}
          setze={(x) => setze({ ...d, [id]: x })}
          max={AUSSEN_GRENZEN[id]}
          gruppen={gruppen}
          zeilen={zeilen}
          hinweis={
            id === 'text'
              ? t('automatisierung.ui.karte.dann.email.hinweis', {
                  anzahl: AUSSEN_GRENZEN.mailsJeAutomatisierungJeTag,
                  alle: AUSSEN_GRENZEN.mailsJeTag,
                })
              : undefined
          }
        />
      ),
    });
  };
  return satz('dann.email', {
    empfaenger: empfaengerWert(d.an, u, (an) => setze({ ...d, an }), 'email'),
    betreff: text('betreff', 1),
    text: text('text', 4),
  });
}
