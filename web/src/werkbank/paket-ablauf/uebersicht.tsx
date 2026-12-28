import { useState, type ReactNode } from 'react';
import type { AblaufPlan } from '../../../../shared/src/pakete';
import type { PaketVorschau } from '../../api/pakete';
import { Aufklapper, HakenFeld, KnopfLink } from '../../bausteine';
import { Hilfe } from '../../Hilfe';
import { t } from '../../sprache';
import { NamenskonfliktHinweis } from '../Namenskonflikt';
import { DienstHinweis, FremderHerausgeber } from '../PaketDienst';
import { MitkommtAufklappen } from '../PaketMitkommt';
import { groesseText } from '../pakete/groesse';
import { FEIN_ZIEL } from '../uebersicht/Feinabstimmung';
import { AblaufMeldung } from './auswahl';
import type { AblaufPaketV, FragenZustand } from './fragen-zustand';
import { uebersichtRechte, type SatzVon } from './schritte';

/**
 * Übersicht vor dem Installieren (#2646): was ins Internet geht und was Mappen und Dokumente liest oder ändert, gleiche
 * Rechte zusammengefasst, der Rest in einer Zeile. Versionen, einzelne Rechte und Inhalte stehen unter „Einzelheiten“.
 */

type Z = FragenZustand;

/** „– für …“ hinter einem Paket, das als Abhängigkeit mitkommt. */
const fuerText = (p: AblaufPaketV, pk: AblaufPaketV[]) =>
  t('pakete.ablauf.fuer', { namen: p.fuer.map((id) => pk.find((x) => x.id === id)?.name ?? id).join(', ') });

/** „Liest Mappen. (Kalender, Texterkennung)“ – die Namen nur, wenn mehrere Pakete Code mitbringen. */
export const mitNamen = (x: SatzVon, z: Pick<Z, 'mitCode'>) => (z.mitCode.length > 1 ? `${x.satz} (${x.namen.join(', ')})` : x.satz);

/** Rechte eines Pakets mit Code: Herausgeber, wofür es mitkommt, die Rechte mit Hilfe. */
export function PaketRechte({ p, pk }: { p: AblaufPaketV; pk: AblaufPaketV[] }) {
  return (
    <div className="pa-rechte">
      <h3 className="klein">
        {p.name} {p.version}
        {p.vorschau.paket.herausgeber && (
          <span className="leise" title={t('werkbank.pakete.herausgeber')}>
            {' '}
            ·{' '}
            {p.vorschau.paket.herausgeberGeprueft
              ? p.vorschau.paket.herausgeber
              : t('werkbank.pakete.herausgeber-ungeprueft', { wer: p.vorschau.paket.herausgeber })}
          </span>
        )}
        {!p.gewaehlt && p.fuer.length > 0 && <span className="leise"> – {fuerText(p, pk)}</span>}
      </h3>
      <ul className="klein">
        {p.vorschau.laeufer!.rechte.map((r) => (
          <li key={r.text}>
            {r.text} <Hilfe ort={r.hilfe} />
            {r.unter && (
              <ul>
                {r.unter.map((u) => (
                  <li key={u.text}>
                    {u.text} <Hilfe ort={u.hilfe} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {!p.vorschau.laeufer!.bestaetigen && <p className="leise klein">{t('pakete.ablauf.rechte.gleich')}</p>}
    </div>
  );
}

/** Heikles (Prüfung Sicherheit, Punkt 3): eigene Sätze über einem eigenen Haken, nie nur im Aufklapper. */
export function Heikles({ z, heikel }: { z: Z; heikel: string[] }) {
  if (!heikel.length) return null;
  return (
    <div className="hinweis warn stapel">
      <p>
        <strong>{t('pakete.ablauf.heikel.titel')}</strong>
      </p>
      <ul>
        {heikel.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
      {z.mitCode.some((p) => p.vorschau.dienste?.satz) && (
        <div className="knoepfe">
          <KnopfLink to={FEIN_ZIEL} groesse="klein">
            {t('pakete.ki.zur-feinabstimmung')}
          </KnopfLink>
        </div>
      )}
      <div data-fehlt={!z.heikelOk || undefined}>
        <HakenFeld beschriftung={t('pakete.ablauf.heikel.ja')}>
          <input type="checkbox" checked={z.heikelOk} onChange={(e) => z.setHeikelOk(e.target.checked)} />
        </HakenFeld>
      </div>
    </div>
  );
}

/** Eine Zeile: wie viele Pakete, wie viele davon dazukommen, was geladen wird. */
const kurzeSumme = (z: Z) => {
  const bytes = z.pk.reduce((n, p) => n + (p.groesse ?? 0), 0);
  return [
    t('pakete.ablauf.summe.pakete', { anzahl: z.pk.length }),
    z.pk.some((p) => !p.gewaehlt) ? t('pakete.ablauf.summe.abh', { anzahl: z.pk.filter((p) => !p.gewaehlt).length }) : '',
    bytes ? t('pakete.ablauf.groesse', { groesse: groesseText(bytes) }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
};

/** Was angelegt und eingeschaltet wird, für „Einzelheiten“: Zahlen in einem Satz. */
function summe(z: Z) {
  return [
    z.updates.length ? t('pakete.ablauf.summe.updates', { anzahl: z.updates.length }) : '',
    z.neueTypen ? t('pakete.ablauf.summe.typen', { anzahl: z.neueTypen }) : '',
    z.neueSichten ? t('pakete.ablauf.summe.sichten', { anzahl: z.neueSichten }) : '',
    z.beispielPakete.length ? t('pakete.ablauf.summe.beispiele', { anzahl: z.beispielPakete.length }) : '',
    z.anzahlAn ? t('pakete.ablauf.summe.automatisierungen', { anzahl: z.anzahlAn }) : '',
    z.mitCode.length ? t('pakete.ablauf.summe.code', { anzahl: z.mitCode.length }) : '',
    z.spaeter.length ? t('pakete.ablauf.summe.spaeter', { anzahl: z.spaeter.length }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Ein Paket in der Reihenfolge der Installation: Version, Herausgeber, Update, wofür, ergänzt, was mitkommt, Hinweise. */
function ReihenEintrag({ p, pk }: { p: AblaufPaketV; pk: AblaufPaketV[] }) {
  return (
    <li>
      <strong>{p.name}</strong> {p.version}
      {p.vorschau.paket.herausgeber ? ` · ${p.vorschau.paket.herausgeber}` : ''}
      {p.vorschau.update ? ` (${t('pakete.ablauf.update', { version: p.vorschau.installiert ?? '' })})` : ''}
      {!p.gewaehlt && p.fuer.length > 0 && <span className="leise"> – {fuerText(p, pk)}</span>}
      {p.ergaenzt && (
        <span className="leise">
          {' '}
          – {t('pakete.ablauf.ergaenzt', { name: pk.find((x) => x.id === p.ergaenzt!.paket)?.name ?? p.ergaenzt.paket })}
        </span>
      )}
      <FremderHerausgeber wer={p.vorschau.paket.herausgeber} />
      {/* Was mitkommt (#1047) je Paket zum Aufklappen. */}
      <MitkommtAufklappen m={p.vorschau.mitkommt} />
      {p.vorschau.hinweise.length > 0 && (
        <ul className="leise">
          {p.vorschau.hinweise.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Versionen, Inhalte, Hinweise und jedes Recht einzeln – zum Aufklappen. */
function Einzelheiten({ z }: { z: Z }) {
  const [offen, setOffen] = useState(false);
  const zahlen = summe(z);
  return (
    <div>
      <Aufklapper offen={offen} umschalten={() => setOffen(!offen)} steuert="pa-einzelheiten">
        {t('pakete.ablauf.einzelheiten')}
      </Aufklapper>
      {offen && (
        <div id="pa-einzelheiten" className="stapel">
          {zahlen && <p>{zahlen}</p>}
          <ol className="pa-reihe klein">
            {z.pk.map((p) => (
              <ReihenEintrag key={p.schluessel} p={p} pk={z.pk} />
            ))}
          </ol>
          {z.mitCode.map((p) => (
            <PaketRechte key={p.schluessel} p={p} pk={z.pk} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Rechte der Pakete, die sie neu bekommen: Heikles mit Haken, dann Mappen und Dokumente, der Rest in einer Zeile. */
function Rechte({ z, heikel }: { z: Z; heikel: string[] }) {
  const neu = z.mitCode.filter((p) => p.vorschau.laeufer!.bestaetigen);
  if (!neu.length) return null;
  const r = uebersichtRechte(neu.map((p) => ({ name: p.name, rechte: p.vorschau.laeufer!.rechte })));
  return (
    <>
      <Heikles z={z} heikel={heikel} />
      {r.inhalte.length > 0 && (
        <ul>
          {r.inhalte.map((x) => (
            <li key={x.satz}>{mitNamen(x, z)}</li>
          ))}
        </ul>
      )}
      {(r.sonst.length > 0 || r.ohneNetz) && (
        <p className="leise klein">{[...r.sonst, ...(r.ohneNetz ? [t('pakete.ablauf.uebersicht.ohne-netz')] : [])].join(' ')}</p>
      )}
      {neu.map((p) => (
        <DienstHinweis key={p.schluessel} p={p.vorschau.paket} mitName={z.mitCode.length > 1} />
      ))}
      {neu.some((p) => p.vorschau.laeufer!.rechte.some((x) => x.hilfe === 'pakete.recht.adresse')) && (
        <p className="klein">{t('pakete.ablauf.adresse.hinweis')}</p>
      )}
    </>
  );
}

/** Der letzte Schritt; `children`: Automatisierungen und Beispiele, je eine Zeile zum Ändern. */
export function Uebersicht({
  z,
  plan,
  heikel,
  children,
}: {
  z: Z;
  plan: AblaufPlan<PaketVorschau>;
  heikel: string[];
  children?: ReactNode;
}) {
  const fremde = [...new Set(z.pk.map((p) => p.vorschau.paket.herausgeber))];
  return (
    <section className="blatt stapel" aria-label={t('pakete.ablauf.zusammenfassung')}>
      <h2 className="h3">
        {t('pakete.ablauf.zusammenfassung')} <Hilfe ort="werkbank.pakete.ablauf" />
      </h2>
      <p>
        <strong>{z.pk.map((p) => p.name).join(', ')}</strong>
        <br />
        <span className="leise">{kurzeSumme(z)}</span>
      </p>
      {fremde.map((wer) => (
        <FremderHerausgeber key={wer} wer={wer} />
      ))}
      <Rechte z={z} heikel={heikel} />
      {/* Dienste im Netz (#1635): der Hinweis beim Paket Gesundheit – es bringt selbst keinen Code mit. */}
      {z.pk
        .filter((p) => p.vorschau.dienste?.gesundheit)
        .map((p) => (
          <div key={p.schluessel} className="hinweis info">
            <p>{p.vorschau.dienste!.gesundheit}</p>
            <div className="knoepfe">
              <KnopfLink to={FEIN_ZIEL} groesse="klein">
                {t('pakete.ki.zur-feinabstimmung')}
              </KnopfLink>
            </div>
          </div>
        ))}
      {children}
      <Einzelheiten z={z} />
      {plan.rechte.bestaetigen && <p className="leise">{t('pakete.ablauf.rechte.letzter')}</p>}
      <AblaufMeldung m={z.meldung} />
      {z.nochKonflikt && z.namenskonflikte.length > 0 && <NamenskonfliktHinweis liste={z.namenskonflikte} />}
    </section>
  );
}
