import { useEffect, useState } from 'react';
import type { AuftragVerlauf } from '../../../shared/src/auftrag';
import { stilleAnfrage } from '../api/anfrage';
import type { SicherungsLauf } from '../api/betrieb';
import { auftragPfade, useAuftragFertig } from '../auftrag-fertig';
import { Knopf } from '../bausteine';
import { useKonto } from '../konto';
import { geheZu } from '../ort';
import { beendeteRunden, rundeLaeuft, usePaketRunde, zeigeRunde } from '../paket-runde';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import { zeit } from '../werkbank/sicherungFormat';
import { alleAuftraege, type Eintrag, type Quellen } from './auftrag-eintraege';
import s from './Begleiter.module.css';

/** Takt der Nachfrage, solange der Reiter offen ist. */
const TAKT_MS = 3000;
type VomServer = Pick<Quellen, 'auftraege' | 'sicherung'>;
const NICHTS: VomServer = { auftraege: null, sicherung: null };

/** Läuft gerade etwas aus diesem Tab, oder wartet es auf eine Bestätigung? Für das Zeichen am Knopf des Assistenten. */
export function useAuftragLaeuft(): 'laeuft' | 'wartet' | null {
  const { wachen } = useAuftragFertig();
  const r = usePaketRunde();
  if (r?.phase === 'bestaetigen') return 'wartet';
  return rundeLaeuft(r) || wachen.length ? 'laeuft' : null;
}

/** Sicherung und Hintergrundaufträge vom Server: still, damit die Nachfrage den Verwaltungsmodus nicht offen hält. */
function useVomServer(aktiv: boolean): VomServer | undefined {
  const [x, setX] = useState<VomServer>();
  useEffect(() => {
    if (!aktiv) {
      setX(NICHTS);
      return;
    }
    let aus = false;
    const hole = async () => {
      if (document.visibilityState === 'hidden') return;
      const [auftraege, sicherung] = await Promise.all([
        stilleAnfrage<AuftragVerlauf>('/api/werkbank/auftrag/verlauf').catch(() => null),
        // Wer die Sicherung nicht verwaltet, sieht sie hier nicht.
        stilleAnfrage<SicherungsLauf | null>('/api/werkbank/sicherung/lauf').catch(() => null),
      ]);
      if (!aus) setX({ auftraege, sicherung });
    };
    void hole();
    const uhr = setInterval(() => void hole(), TAKT_MS);
    return () => {
      aus = true;
      clearInterval(uhr);
    };
  }, [aktiv]);
  return x;
}

/**
 * Reiter „Aufträge“ im Assistenten (#2507): was Ablago gerade erledigt, mit Fortschritt, und was zuletzt fertig wurde. Ein Klick
 * führt dorthin, wo es weitergeht. Nur für Menschen, die verwalten dürfen; außerhalb des Verwaltungsmodus stehen
 * die Paket-Updates dieses Tabs da und der Weg hinein.
 */
export function AuftraegeListe({ schliessen }: { schliessen(): void }) {
  const { verwaltungsmodus, verwalten } = useKonto();
  const runde = usePaketRunde();
  const server = useVomServer(verwaltungsmodus.aktiv);
  if (!server) return <p className="leise">{t('oberflaeche.auftraege.lade')}</p>;
  const { laeuft, zuletzt } = alleAuftraege({ ...server, runde, runden: beendeteRunden(), pfade: auftragPfade() });
  const oeffne = (e: Eintrag) => {
    schliessen();
    if (e.runde) zeigeRunde(true);
    geheZu(e.pfad);
  };
  return (
    <div className={s.auftraege}>
      <section aria-labelledby="begleiter-laeuft">
        <h3 id="begleiter-laeuft" className={s.tippkopf}>
          {t('oberflaeche.auftraege.laeuft')}
        </h3>
        {laeuft.length ? <Liste eintraege={laeuft} oeffne={oeffne} /> : <p className="leise">{t('oberflaeche.auftraege.nichts')}</p>}
      </section>
      {zuletzt.length > 0 && (
        <section aria-labelledby="begleiter-zuletzt">
          <h3 id="begleiter-zuletzt" className={s.tippkopf}>
            {t('oberflaeche.auftraege.zuletzt')}
          </h3>
          <Liste eintraege={zuletzt} oeffne={oeffne} />
        </section>
      )}
      {!verwaltungsmodus.aktiv && (
        <div className={s.ohnemodus}>
          <p className="leise klein">{t('oberflaeche.auftraege.ohne-modus')}</p>
          <Knopf onClick={() => void verwalten()}>{t('konten.verwaltung.menue.verwalten')}</Knopf>
        </div>
      )}
    </div>
  );
}

const SYMBOL = { laeuft: 'stoppuhr', wartet: 'warnung', fertig: 'haken', fehler: 'warnung', abgebrochen: 'schliessen' } as const;

function Liste({ eintraege, oeffne }: { eintraege: Eintrag[]; oeffne(e: Eintrag): void }) {
  return (
    <ul className={s.auftragliste}>
      {eintraege.map((e) => (
        <li key={e.schluessel} data-zustand={e.zustand}>
          <Symbol name={SYMBOL[e.zustand]} />
          <div>
            <Knopf art="eigen" className={s.auftragtitel} onClick={() => oeffne(e)}>
              {e.titel}
            </Knopf>
            <span className="leise klein">{zeile(e)}</span>
            {!!e.gesamt && <progress max={e.gesamt} value={e.fertig} aria-label={e.titel} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** „fertig · 25. Dez. 2026, 21:30“, „nicht gelungen · … · Grund“; solange er läuft, der Stand. */
function zeile(e: Eintrag): string {
  if (!e.beendet) return e.text ?? t('oberflaeche.auftraege.zustand.laeuft');
  return [t(`oberflaeche.auftraege.zustand.${e.zustand}`), zeit(e.beendet), e.text].filter(Boolean).join(' · ');
}
