import type { ReactNode } from 'react';
import type { ExternZustand, SicherungStand } from '../../api/betrieb';
import { t } from '../../sprache';
import { Link } from '../../ort';
import { gebietsschema } from '../../../../shared/src/sprache';
import { bytes, externText, zeit, zielName } from '../sicherungFormat';
import { ersteAktuell } from './hinweise';
import { Symbol } from '../../Symbol';

/* ---------- Sicherung außer Haus (#585) ---------- */

/** Abschnitt „Außer Haus“: Ziele (Pakete), letzte Kopie; ohne Paket ein Hinweis auf die Möglichkeiten. Das Handbuch nur über das Hilfesymbol (#1193). */
export function AusserHaus({ x }: { x: ExternZustand | null | undefined }) {
  return (
    <>
      {!x?.ziele.length ? (
        <p className="leise">
          {t('werkbank.sicherung.extern.ohne')}{' '}
          <Link to="/werkbank/pakete" className="verweis">
            {t('werkbank.sicherung.extern.pakete')}
          </Link>
        </p>
      ) : (
        <>
          <dl className="eigenschaften">
            {x.ziele.flatMap((z) => [
              <dt key={`n${z.id}`}>{z.name}</dt>,
              z.eingerichtet === false ? (
                // #2269: „Später ausfüllen“ – einmal und ruhig, kein Fehler.
                <dd key={`a${z.id}`}>
                  <span className="leise">{t('werkbank.sicherung.extern.nicht-eingerichtet')}</span> –{' '}
                  <Link to={`/werkbank/pakete/${encodeURIComponent(z.id)}?reiter=einstellungen`} className="verweis">
                    {t('werkbank.sicherung.extern.nicht-eingerichtet.einstellen')}
                  </Link>
                </dd>
              ) : (
                <dd key={`a${z.id}`} className="mono">
                  {z.adresse ?? z.ziel ?? '–'}
                </dd>
              ),
            ])}
            <dt>{t('werkbank.sicherung.extern.letzte')}</dt>
            <dd>
              {x.letzte ? (
                <>
                  {t('werkbank.sicherung.extern.letzte.wert', { datum: zeit(x.letzte.beginn) })} · {zielName(x, x.letzte.paket)} ·{' '}
                  {externText(x.letzte.stand)}
                  {x.letzte.entfernt && <span className="leise"> ({t('werkbank.sicherung.extern.letzte.entfernt')})</span>}
                </>
              ) : (
                <span className="leise">{t('werkbank.sicherung.extern.letzte.keine')}</span>
              )}
            </dd>
          </dl>
          <p className="leise klein">{t('werkbank.sicherung.extern.erklaerung')}</p>
        </>
      )}
    </>
  );
}

/** Letzte Kopie außer Haus in der Zeile mit dem Stand, sobald es ein Ziel gibt. */
export function externTeil({ extern: x }: SicherungStand['zustand']): ReactNode[] {
  if (!x?.ziele.length) return [];
  return [
    <>
      {x.letzte ? t('werkbank.sicherung.extern.zeile', { datum: zeit(x.letzte.stand.am) }) : t('werkbank.sicherung.extern.zeile.keine')}
      {(x.fehler || x.zuAlt) && (
        <span className="fehlertext">
          {' '}
          ({x.fehler ? t('werkbank.sicherung.extern.kurz.fehler') : t('werkbank.sicherung.extern.kurz.alt')})
        </span>
      )}
    </>,
  ];
}

/**
 * Erste Sicherung samt Probe nach der Einrichtung (#1509) als Zustand am Stand, kein eigener Hinweis: grün mit Zeitpunkt,
 * während sie läuft leise, gescheitert rot mit Ursache (die Übersicht verweist hierher).
 */
export function ersteTeil(z: SicherungStand['zustand']): ReactNode[] {
  const e = ersteAktuell(z);
  if (!e) return [];
  if (e.status === 'ok')
    return [
      <span className="gutertext">
        <Symbol name="haken" /> {t('werkbank.sicherung.erste.ok', { zeit: zeit(e.am ?? e.seit) })}
      </span>,
    ];
  if (e.status === 'fehler')
    return [
      <span className="fehlertext">
        {e.schritt === 'probe' ? t('werkbank.sicherung.erste.probe-fehler') : t('werkbank.sicherung.erste.fehler')} {e.grund}
      </span>,
    ];
  return [<span className="leise">{t('werkbank.sicherung.erste.laeuft')}</span>];
}

/** Größe von Dokumenten und Datenbank heute. */
export const speicherAngaben = (s: SicherungStand) => [
  {
    label: t('werkbank.sicherung.dokumente-und-dateien-heute'),
    value: t('werkbank.sicherung.dateien', {
      bytes: bytes(s.speicher.dateienBytes),
      dateien: s.speicher.dateien.toLocaleString(gebietsschema()),
    }),
  },
  { label: t('werkbank.sicherung.datenbank-heute'), value: bytes(s.speicher.datenbankBytes) },
];

/** Liegt der Sicherungsordner auf einem eigenen Volume? */
export const ortAngaben = (s: SicherungStand) => [
  {
    label: t('werkbank.sicherung.eigenes-volume'),
    value:
      s.zustand.ort.volume === null
        ? t('werkbank.sicherung.nicht-feststellbar')
        : s.zustand.ort.volume
          ? t('werkbank.sicherung.ja')
          : t('werkbank.sicherung.nein'),
  },
];
