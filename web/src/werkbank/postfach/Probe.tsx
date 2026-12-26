import { useState } from 'react';
import { eingaengeApi, type PostfachEingabe, type PostfachProbe } from '../../api/eingaenge';
import { ErgebnisBlock, Knopf } from '../../bausteine';
import { t } from '../../sprache';
import { zeit } from './hilfen';

/** Probe (#2495): zeigt, was Ablago mit diesen Angaben holen würde. Im Postfach ändert sich nichts. */
export function Probe({ eingabe, id, fehlt }: { eingabe: PostfachEingabe; id?: string; fehlt?: string }) {
  const [probe, setProbe] = useState<{ zu: string; r: PostfachProbe }>();
  const zu = JSON.stringify(eingabe);
  // Nach einer Änderung gilt das Ergebnis nicht mehr.
  const r = probe?.zu === zu ? probe.r : undefined;
  return (
    <>
      <div className="knoepfe">
        <Knopf
          gesperrt={fehlt ?? false}
          laeuftText={t('werkbank.postfaecher.probe.laeuft')}
          onClick={async () => setProbe({ zu, r: await eingaengeApi.postfachProbe({ ...eingabe, id }) })}>
          {t('werkbank.postfaecher.probe.zeigen')}
        </Knopf>
      </div>
      <ErgebnisBlock anlass={r}>{r && <ProbeErgebnis r={r} ordner={eingabe.ordner} />}</ErgebnisBlock>
    </>
  );
}

function ProbeErgebnis({ r, ordner }: { r: PostfachProbe; ordner: string }) {
  if (!r.ok)
    return (
      <div className="hinweis schlecht">
        <p>{r.text}</p>
      </div>
    );
  return (
    <div className="hinweis info postfach-probe">
      <p>
        <strong>
          {r.ordnerFehlt
            ? t('werkbank.postfaecher.probe.ordner-fehlt', { ordner })
            : r.anzahl
              ? t('werkbank.postfaecher.probe.anzahl', { anzahl: r.anzahl })
              : t('werkbank.postfaecher.probe.nichts')}
        </strong>
      </p>
      {r.mails.length > 0 && (
        <ul>
          {r.mails.map((m, i) => (
            <li key={i}>
              {m.betreff || t('werkbank.postfaecher.ohne-betreff')}
              <br />
              <span className="leise klein">{[m.absender, m.datum && zeit(m.datum)].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}
      {r.anzahl > r.mails.length && (
        <p className="leise klein">{t('werkbank.postfaecher.probe.weitere', { anzahl: r.anzahl - r.mails.length })}</p>
      )}
      <p className="leise klein">{t('werkbank.postfaecher.probe.nichts-geaendert')}</p>
    </div>
  );
}
