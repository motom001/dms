import { useEffect, useState } from 'react';
import { gebietsschema } from '../../../shared/src/sprache';
import { kontoApi, type MeineFehlermeldung } from '../api/konto';
import { Etikett } from '../bausteine';
import { t } from '../sprache';

const datum = (iso: string) => new Date(iso).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' });

/**
 * „Meine Meldungen“ (#1331) unter dem Formular: je eigene Meldung Datum, Anfang des Textes und „offen“ oder
 * „erledigt am …“, neueste zuerst; bei einer Bitte um ein Paket „Paket ist da“ oder „jetzt nicht“ mit dem Satz dazu
 * (#2494). Bewusst kein Ticketsystem – kein Hin und Her, kein „gelesen“. Eine gelöschte Meldung
 * kommt vom Server ohne Text und steht hier nur mit Datum und „erledigt“. `stand` lädt neu (nach dem Absenden).
 */
export function MeineMeldungen({ stand }: { stand: number }) {
  const [liste, setListe] = useState<MeineFehlermeldung[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  useEffect(() => {
    let aktuell = true;
    kontoApi.meineFehlermeldungen().then(
      (x) => aktuell && setListe(x),
      (e: Error) => aktuell && setFehler(e.message),
    );
    return () => {
      aktuell = false;
    };
  }, [stand]);
  return (
    <section className="blatt" aria-labelledby="meine-meldungen">
      <h2 id="meine-meldungen" className="h3">
        {t('profil.fehlermelden.meine.titel')}
      </h2>
      <p className="leise klein">{t('profil.fehlermelden.meine.hilfe')}</p>
      {fehler ? (
        <p className="fehlertext">{fehler}</p>
      ) : !liste ? (
        <p className="leise">{t('profil.profil.lade')}</p>
      ) : !liste.length ? (
        <p className="leise">{t('profil.fehlermelden.meine.keine')}</p>
      ) : (
        <ul className="meldungsliste">
          {liste.map((m) => (
            <li key={m.id}>
              <span className="leise klein">{datum(m.erstellt)}</span>
              <span className="meldungsanfang">
                {[m.paket && t('profil.melden.paket', { name: m.paket }), m.anfang].filter(Boolean).join(' · ')}
                {m.antwort && <span className="leise klein meldungsantwort">{t('profil.melden.antwort', { text: m.antwort })}</span>}
              </span>
              <Stand m={m} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Stand({ m }: { m: MeineFehlermeldung }) {
  if (!m.erledigt) return <Etikett art="info">{t('profil.fehlermelden.meine.offen')}</Etikett>;
  if (m.ausgang === 'da') return <Etikett art="gut">{t('profil.melden.ausgang.da', { datum: datum(m.erledigt) })}</Etikett>;
  if (m.ausgang === 'nicht') return <Etikett>{t('profil.melden.ausgang.nicht', { datum: datum(m.erledigt) })}</Etikett>;
  return <Etikett art="gut">{t('profil.fehlermelden.meine.erledigt', { datum: datum(m.erledigt) })}</Etikett>;
}
