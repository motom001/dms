import { useEffect, useState } from 'react';
import { KI_SCHWELLE_STANDARD, SCHWELLE_MAX, SCHWELLE_MIN, SCHWELLE_STANDARD } from '../../../../shared/src/klassifizierung';
import { sucheApi, type ErkennungStand } from '../../api/suche';
import { Aufklapper, Feld, Knopf } from '../../bausteine';
import { t } from '../../sprache';

const prozent = (x: number) => Math.round(x * 100);

/**
 * Expertenmodus (#1645): Ab welcher Sicherheit „Wohin gehört das?“ einen Mappentyp vorschlägt. Vorgabe wie bisher
 * (30 %); darunter zeigt Ablago die Typen nur als Auswahl. Dazu (#1933), unter welcher Sicherheit des lokalen Vorschlags
 * Ablago einen KI-Dienst fragt. Zugeklappt, damit niemand sie aus Versehen ändert.
 */
export function Schwelle() {
  const [offen, setOffen] = useState(false);
  return (
    <section className="aufklappbereich" id="schwelle">
      <Aufklapper offen={offen} steuert="schwelle-inhalt" umschalten={() => setOffen(!offen)}>
        <span>{t('werkbank.texterkennung.schwelle.experte')}</span>
        <span className="leise klein">{t('werkbank.texterkennung.schwelle.kurz')}</span>
      </Aufklapper>
      {offen && (
        <div id="schwelle-inhalt" className="aufklappinhalt">
          <EineSchwelle art="schwelle" />
          <EineSchwelle art="kiSchwelle" />
        </div>
      )}
    </section>
  );
}

const ARTEN = {
  schwelle: {
    vorgabe: SCHWELLE_STANDARD,
    text: 'werkbank.texterkennung.schwelle.text',
    feld: 'werkbank.texterkennung.schwelle',
    gespeichert: 'werkbank.texterkennung.schwelle.gespeichert',
    speichern: 'werkbank.texterkennung.schwelle.speichern',
    lies: (s: ErkennungStand) => s.schwelle,
    speichere: (n: number | null) => sucheApi.erkennungSchwelle(n),
  },
  kiSchwelle: {
    vorgabe: KI_SCHWELLE_STANDARD,
    text: 'werkbank.texterkennung.ki-schwelle.text',
    feld: 'werkbank.texterkennung.ki-schwelle',
    gespeichert: 'werkbank.texterkennung.ki-schwelle.gespeichert',
    speichern: 'werkbank.texterkennung.ki-schwelle.speichern',
    lies: (s: ErkennungStand) => s.kiSchwelle,
    speichere: (n: number | null) => sucheApi.erkennungKiSchwelle(n),
  },
} as const;

/** Eine der beiden Schwellen mit eigenem Speichern. */
function EineSchwelle({ art }: { art: keyof typeof ARTEN }) {
  const a = ARTEN[art];
  const [wert, setWert] = useState<number | null>(null);
  const [eingabe, setEingabe] = useState('');
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [sendet, setSendet] = useState(false);
  useEffect(() => {
    if (wert !== null) return;
    sucheApi.erkennungStand().then(
      (s) => {
        const w = a.lies(s) ?? a.vorgabe;
        setWert(w);
        setEingabe(String(prozent(w)));
      },
      (x: Error) => setMeldung({ art: 'schlecht', text: x.message }),
    );
  }, [a, wert]);
  const speichere = (schwelle: number | null) => {
    setSendet(true);
    setMeldung(undefined);
    a.speichere(schwelle)
      .then((s) => {
        const w = a.lies(s) ?? a.vorgabe;
        setWert(w);
        setEingabe(String(prozent(w)));
        setMeldung({ art: 'gut', text: t(a.gespeichert, { prozent: prozent(w) }) });
      })
      .catch((x: Error) => setMeldung({ art: 'schlecht', text: x.message }))
      .finally(() => setSendet(false));
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        speichere(Number(eingabe) / 100);
      }}>
      <p className="leise klein">{t(a.text, { vorgabe: prozent(a.vorgabe) })}</p>
      <Feld beschriftung={t(a.feld)}>
        <input
          type="number"
          min={prozent(SCHWELLE_MIN)}
          max={prozent(SCHWELLE_MAX)}
          step={1}
          value={eingabe}
          disabled={wert === null}
          onChange={(e) => setEingabe(e.target.value)}
        />
      </Feld>
      <div className="knoepfe">
        <Knopf type="submit" laeuft={sendet} gesperrt={wert === null}>
          {t(a.speichern)}
        </Knopf>
        <Knopf gesperrt={wert === null || wert === a.vorgabe} onClick={() => speichere(null)}>
          {t('werkbank.texterkennung.schwelle.vorgabe')}
        </Knopf>
      </div>
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
    </form>
  );
}
