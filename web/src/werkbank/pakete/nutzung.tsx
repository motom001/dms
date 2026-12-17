import { useEffect, useState } from 'react';
import type { BenutzerNutzungStand } from '../../../../shared/src/benutzereinstellungen';
import { inSprache } from '../../../../shared/src/paketeinstellungen-beschriftungen';
import { Feld, HakenFeld, Knopf, Umschalter, type KnopfErgebnis } from '../../bausteine';
import { kontoApi } from '../../api/konto';
import { paketeApi } from '../../api/pakete';
import { t } from '../../sprache';
import { zeit } from '../PaketEinstellungen';

/**
 * Werkbank → Pakete → Paket → Einstellungen: Einstellungen je Benutzer (#2163). Die Werte trägt jeder in Mein Konto
 * selbst ein; hier legt der Admin nur fest, wer das Paket nutzen darf (Vorgabe: alle), und sieht, wer verbunden ist –
 * mit Namen und Stand, nie mit Adressen oder Kennwörtern.
 */
export function PaketNutzungBlock({ paket }: { paket: string }) {
  const [stand, setStand] = useState<BenutzerNutzungStand | null>(null);
  const [rollen, setRollen] = useState<Array<{ id: string; name: string }>>([]);
  const [wahl, setWahl] = useState<string[] | null>(null);
  // Hosts im Heimnetz (#2164), einer je Zeile.
  const [heimnetz, setHeimnetz] = useState('');
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    let aktuell = true;
    Promise.all([paketeApi.paketNutzung(paket), kontoApi.rollen()])
      .then(([s, r]) => {
        if (!aktuell) return;
        setStand(s);
        setWahl(s.rollen);
        setHeimnetz(s.heimnetz.join('\n'));
        setRollen(r.filter((x) => !x.system));
      })
      .catch((e) => aktuell && setFehler((e as Error).message));
    return () => {
      aktuell = false;
    };
  }, [paket]);
  if (fehler)
    return (
      <div className="hinweis schlecht">
        <p>{fehler}</p>
      </div>
    );
  if (!stand) return null;
  const name = inSprache(stand.bereich.name, stand.bereich.beschriftungen, 'name');
  const hosts = heimnetz
    .split(/[\s,]+/)
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  const geaendert = JSON.stringify(wahl) !== JSON.stringify(stand.rollen) || JSON.stringify(hosts) !== JSON.stringify(stand.heimnetz);
  async function speichern(): Promise<KnopfErgebnis> {
    const n = await paketeApi.paketNutzungSpeichern(paket, { rollen: wahl, heimnetz: hosts });
    setStand((s) => (s ? { ...s, rollen: n.rollen, heimnetz: n.heimnetz ?? [] } : s));
    setWahl(n.rollen);
    setHeimnetz((n.heimnetz ?? []).join('\n'));
    return { art: 'gut', text: t('werkbank.paketnutzung.gespeichert') };
  }
  return (
    <section className="blatt" data-anker="paket.nutzung">
      <h2 className="h3">{t('werkbank.paketnutzung.titel', { name })}</h2>
      <p className="leise klein">{t('werkbank.paketnutzung.erklaerung', { name })}</p>
      <Umschalter
        beschriftung={t('werkbank.paketnutzung.wer')}
        wert={wahl ? 'rollen' : 'alle'}
        setze={(w) => setWahl(w === 'alle' ? null : (stand.rollen ?? []))}
        wahlen={[
          { wert: 'alle', text: t('werkbank.paketnutzung.alle') },
          { wert: 'rollen', text: t('werkbank.paketnutzung.rollen') },
        ]}
      />
      {wahl && (
        <div className="stapel">
          {!rollen.length && <p className="leise klein">{t('werkbank.paketnutzung.keine-rollen')}</p>}
          {rollen.map((r) => (
            <HakenFeld key={r.id} beschriftung={r.name}>
              <input
                type="checkbox"
                checked={wahl.includes(r.id)}
                onChange={(e) => setWahl((w) => (e.target.checked ? [...(w ?? []), r.id] : (w ?? []).filter((x) => x !== r.id)))}
              />
            </HakenFeld>
          ))}
        </div>
      )}
      {stand.adresse && (
        <Feld beschriftung={t('werkbank.paketnutzung.heimnetz')} hinweis={t('werkbank.paketnutzung.heimnetz-hinweis')} optional>
          <textarea rows={3} value={heimnetz} placeholder="nextcloud.fritz.box" onChange={(e) => setHeimnetz(e.target.value)} />
        </Feld>
      )}
      <div className="knoepfe">
        <Knopf gesperrt={!geaendert} onClick={speichern}>
          {t('werkbank.paketnutzung.speichern')}
        </Knopf>
      </div>
      <h3 className="h4">{t('werkbank.paketnutzung.verbunden')}</h3>
      {stand.verbunden.length ? (
        <ul className="stapel klein">
          {stand.verbunden.map((v) => (
            <li key={v.benutzer}>
              <strong>{v.name || t('werkbank.paketnutzung.unbekannt')}</strong> {v.host && <span className="leise">{v.host} </span>}
              <span className={`klein ${v.stand && !v.stand.ok ? 'schlecht' : 'leise'}`}>
                {v.stand
                  ? t(v.stand.ok ? 'werkbank.paketnutzung.stand-gut' : 'werkbank.paketnutzung.stand-fehler', { zeit: zeit(v.stand.zeit) })
                  : t('werkbank.paketnutzung.seit', { zeit: zeit(v.geaendert) })}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="leise klein">{t('werkbank.paketnutzung.niemand')}</p>
      )}
    </section>
  );
}
