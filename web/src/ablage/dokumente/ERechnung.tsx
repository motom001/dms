/**
 * E-Rechnung prüfen und lesbar anzeigen (#2140) in der geöffneten Anzeige: Ist ein Zusatzdienst eingetragen und das
 * Dokument eine E-Rechnung (XML oder ZUGFeRD/Factur-X im PDF), steht über dem Dokument das Prüfergebnis („Gültige
 * E-Rechnung“, „E-Rechnung mit 2 Fehlern“) mit den Meldungen zum Aufklappen und „Lesbar anzeigen“ (neuer Tab).
 * Eine XML-Datei, die der Browser nicht zeigt, erscheint gleich als lesbare Ansicht. Ohne Dienst: nichts Neues.
 */
import { useEffect, useId, useState } from 'react';
import type { Dokument } from '../../../../shared/src/model';
import { istXmlDatei } from '../../../../shared/src/erechnung';
import { zaehleMeldungen, type ERechnungStand, type Pruefung } from '../../../../shared/src/erechnung-pruefung';
import { erechnungAnsichtUrl, dokumenteApi } from '../../api/dokumente';
import { Aufklapper, Etikett, type EtikettArt } from '../../bausteine';
import { Hilfe } from '../../Hilfe';
import { Symbol } from '../../Symbol';
import { t } from '../../sprache';

/** Kommt das Dokument als E-Rechnung in Frage (PDF oder XML)? Nur dann fragt die Anzeige den Server. */
const kannERechnungSein = (x: Dokument) => x.mime === 'application/pdf' || istXmlDatei(x.name, x.mime);

/** Stand zum Dokument; null, solange er lädt oder wenn nichts zu zeigen ist. */
export function useERechnung(x: Dokument): ERechnungStand | null {
  const [stand, setStand] = useState<ERechnungStand | null>(null);
  const moeglich = kannERechnungSein(x);
  useEffect(() => {
    setStand(null);
    if (!moeglich) return;
    let aktiv = true;
    dokumenteApi.erechnung(x.id).then(
      (s) => aktiv && setStand(s),
      () => aktiv && setStand(null),
    );
    return () => {
      aktiv = false;
    };
  }, [x.id, x.sha256, moeglich]);
  return stand?.dienst && stand.erechnung ? stand : null;
}

function kurz(p: Pruefung): { art: EtikettArt; text: string } {
  const z = zaehleMeldungen(p);
  if (p.ergebnis === 'gueltig')
    return z.warnung > 0
      ? { art: 'gut', text: t('ablage.dokumente.erechnung.gueltig-warnungen', { anzahl: z.warnung }) }
      : { art: 'gut', text: t('ablage.dokumente.erechnung.gueltig') };
  if (p.ergebnis === 'fehler') return { art: 'schlecht', text: t('ablage.dokumente.erechnung.fehler', { anzahl: Math.max(1, z.fehler) }) };
  return { art: 'leise', text: t('ablage.dokumente.erechnung.ohne-regeln') };
}

/** Leiste über dem Dokument: Prüfergebnis, Meldungen zum Aufklappen, „Lesbar anzeigen“. */
export function ERechnungLeiste({ x, stand }: { x: Dokument; stand: ERechnungStand }) {
  const [offen, setOffen] = useState(false);
  const id = useId();
  const p = stand.pruefung;
  const k = p ? kurz(p) : { art: 'warn' as const, text: stand.fehler ?? t('ablage.dokumente.erechnung.nicht-geprueft') };
  return (
    <section className="dok-ueber klein" aria-label={t('ablage.dokumente.erechnung.titel')}>
      <p>
        <Etikett art={k.art} punkt>
          {k.text}
        </Etikett>{' '}
        {p?.regelwerk && <span className="leise">{t('ablage.dokumente.erechnung.regelwerk', { regelwerk: p.regelwerk })}</span>}{' '}
        <a
          className="verweis"
          href={erechnungAnsichtUrl(x.id)}
          target="_blank"
          rel="noreferrer"
          aria-label={t('ablage.dokumente.erechnung.lesbar-titel', { name: x.name })}>
          {t('ablage.dokumente.erechnung.lesbar')} <Symbol name="extern" />
        </a>{' '}
        <Hilfe ort="dokumente.erechnung" />
      </p>
      {p && p.meldungen.length > 0 && (
        <>
          <Aufklapper form="zeile" offen={offen} umschalten={() => setOffen(!offen)} steuert={id}>
            {t('ablage.dokumente.erechnung.meldungen', { anzahl: p.meldungen.length + p.weitereMeldungen })}
          </Aufklapper>
          {offen && (
            <ul id={id}>
              {p.meldungen.map((m, i) => (
                <li key={i}>
                  <Etikett art={m.stufe === 'fehler' ? 'schlecht' : m.stufe === 'warnung' ? 'warn' : 'leise'} klein>
                    {t.frei(`ablage.dokumente.erechnung.stufe.${m.stufe}`)}
                  </Etikett>{' '}
                  {m.code && <code>{m.code}</code>} {m.text}
                  {m.zeile ? <span className="leise"> · {t('ablage.dokumente.erechnung.zeile', { zeile: m.zeile })}</span> : null}
                </li>
              ))}
              {p.weitereMeldungen > 0 && (
                <li className="leise">{t('ablage.dokumente.erechnung.weitere', { anzahl: p.weitereMeldungen })}</li>
              )}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/** Eine XML-E-Rechnung, die der Browser nicht zeigt: gleich die lesbare Ansicht (Sandbox, ohne Skripte). */
export function ERechnungAnsicht({ x }: { x: Dokument }) {
  return <iframe src={erechnungAnsichtUrl(x.id)} title={t('ablage.dokumente.erechnung.lesbar-titel', { name: x.name })} sandbox="" />;
}
