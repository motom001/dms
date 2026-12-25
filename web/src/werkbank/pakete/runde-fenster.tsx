import { useEffect } from 'react';
import { Fenster, FensterSchritt, FensterSchritte, Knopf } from '../../bausteine';
import { erledigt, rundeLaeuft, zaehler, zeigeRunde, type PaketRunde } from '../../paket-runde';
import { t } from '../../sprache';
import { frischSichern, verwaltungBeginnen } from '../../verwaltungsmodus';
import { bytes } from '../sicherungFormat';
import { brichRundeAb } from './alle-runde';
import { useMitlaufen } from './mitlaufen';

/**
 * Das Fenster einer Runde (#1168, #2501): oben, was gerade geschieht, darunter die Sicherung und je Paket ein Schritt. Es
 * lässt sich immer schließen – die Runde läuft in diesem Tab weiter, die Zeile oben (PaketRundeZeile.tsx) führt zurück.
 */
export function RundeFenster({
  r,
  schliessen,
  weiter,
}: {
  r: PaketRunde;
  /** Fenster zu; ist die Runde fertig, ist sie damit gesehen. */
  schliessen(): void;
  /** Zurück zur Vorschau dessen, was noch aussteht. */
  weiter?(): void;
}) {
  useEffect(() => zeigeRunde(true), []);
  const jetzt = r.pakete.find((p) => p.lauf.zustand === 'laeuft');
  return (
    <Fenster
      titel={t('werkbank.pakete.alle.fenster-titel', { anzahl: r.pakete.length })}
      einleitung={<Stand r={r} />}
      schliessen={schliessen}
      verlauf={false}
      hinweis={fussHinweis(r, jetzt?.name)}
      knoepfe={<Knoepfe r={r} schliessen={schliessen} weiter={weiter} />}>
      <Schritte r={r} laufend={jetzt?.id} />
    </Fenster>
  );
}

/** Was gerade geschieht, mit Balken über die Pakete (die Sicherung hat ihren eigenen); am Ende die Zusammenfassung. */
function Stand({ r }: { r: PaketRunde }) {
  if (r.phase === 'fertig') return <Summe r={r} />;
  const anzahl = r.pakete.length;
  const text =
    r.phase === 'sicherung'
      ? t('werkbank.pakete.alle.erst-sichern')
      : r.phase === 'bestaetigen'
        ? t(`werkbank.pakete.alle.bestaetigen-${r.bestaetigen ?? 'modus'}`)
        : t('werkbank.pakete.alle.stand', { fertig: erledigt(r), anzahl });
  return (
    <span className="stapel">
      <span role="status">{text}</span>
      {r.phase !== 'sicherung' && <progress max={anzahl} value={erledigt(r)} aria-label={t('werkbank.pakete.alle.fortschritt')} />}
    </span>
  );
}

function Summe({ r }: { r: PaketRunde }) {
  const n = zaehler(r.pakete);
  return (
    <span role="status">
      {t('werkbank.pakete.alle.summe', { anzahl: n('fertig') })}
      {n('fehler') > 0 && ` ${t('werkbank.pakete.alle.summe-fehler', { anzahl: n('fehler') })}`}
      {n('ausgelassen') > 0 && ` ${t('werkbank.pakete.alle.summe-ausgelassen', { anzahl: n('ausgelassen') })}`}
    </span>
  );
}

/** Der Satz über den Knöpfen: ob man gehen darf, was nach „Abbrechen“ noch läuft, was nicht geklappt hat. */
function fussHinweis(r: PaketRunde, laufend: string | undefined) {
  if (r.sicherung?.fehler)
    return (
      <span className="fehlertext" role="alert">
        {r.sicherung.fehler}
      </span>
    );
  if (r.phase === 'fertig') {
    const n = zaehler(r.pakete);
    return n('fehler') + n('ausgelassen') > 0 ? t('werkbank.pakete.alle.summe-einzeln') : undefined;
  }
  if (r.abbruch) return laufend ? t('werkbank.pakete.alle.abbruch-nach', { name: laufend }) : t('werkbank.pakete.alle.abbruch');
  return t('werkbank.pakete.alle.tab-offen');
}

function Knoepfe({ r, schliessen, weiter }: { r: PaketRunde; schliessen(): void; weiter?(): void }) {
  if (!rundeLaeuft(r)) {
    const bereit = r.danach.filter((d) => d.bereit);
    const erneut =
      bereit.length === 1 ? t('werkbank.pakete.alle.weiter-mit', { name: bereit[0]!.name }) : t('werkbank.pakete.alle.weiter-rest');
    const rest = !!weiter && (bereit.length > 0 || !!r.sicherung?.fehler);
    return (
      <>
        <Knopf art={rest ? 'neben' : 'haupt'} onClick={schliessen}>
          {t('werkbank.pakete.alle.weiter')}
        </Knopf>
        {rest && (
          <Knopf art="haupt" onClick={weiter}>
            {bereit.length ? erneut : t('werkbank.pakete.alle.zur-vorschau')}
          </Knopf>
        )}
      </>
    );
  }
  // Bestätigt wird hier; die Runde sieht es am Stand der Anmeldung und läuft von selbst weiter.
  const bestaetige = async () => {
    await (r.bestaetigen === 'frisch' ? frischSichern() : verwaltungBeginnen());
  };
  return (
    <>
      <Knopf gesperrt={r.abbruch} onClick={brichRundeAb}>
        {t('werkbank.pakete.abbrechen')}
      </Knopf>
      {r.phase === 'bestaetigen' ? (
        <Knopf art="haupt" gesperrt={r.abbruch} onClick={bestaetige}>
          {t('werkbank.pakete.alle.bestaetigen')}
        </Knopf>
      ) : (
        <Knopf art="haupt" onClick={schliessen}>
          {t('werkbank.pakete.alle.im-hintergrund')}
        </Knopf>
      )}
    </>
  );
}

const SCHRITT = { wartet: 'wartet', laeuft: 'laeuft', fertig: 'fertig', fehler: 'fehler', ausgelassen: 'wartet' } as const;

/** Was ein wartendes oder laufendes Paket gerade tut – nie nur „wartet“, ohne worauf. */
function zustandsText(r: PaketRunde, zustand: 'wartet' | 'laeuft') {
  if (zustand === 'laeuft') return t('werkbank.pakete.alle.laeuft');
  if (r.phase === 'sicherung') return t('werkbank.pakete.alle.wartet-sicherung');
  if (r.phase === 'bestaetigen') return t('werkbank.pakete.alle.wartet-bestaetigung');
  return t('werkbank.pakete.alle.wartet');
}

/** Sicherung und Pakete als Schritte, das laufende bleibt im Blick (#2383); darunter, was nicht oder später geht. */
function Schritte({ r, laufend }: { r: PaketRunde; laufend: string | undefined }) {
  const ref = useMitlaufen(laufend);
  return (
    <FensterSchritte beschriftung={t('werkbank.pakete.alle.fortschritt')}>
      {r.sicherung && <Sicherung s={r.sicherung} />}
      {r.pakete.map(({ id, name, von, auf, lauf: l }) => (
        <FensterSchritt
          key={id}
          zustand={SCHRITT[l.zustand]}
          titel={
            <span ref={l.zustand === 'laeuft' ? ref : undefined} data-zustand={l.zustand}>
              {name} {von} → {auf}
            </span>
          }>
          <span className={l.zustand === 'fehler' ? 'fehlertext' : undefined}>
            {l.text ?? (l.zustand === 'wartet' || l.zustand === 'laeuft' ? zustandsText(r, l.zustand) : null)}
          </span>
          {!!l.gruende?.length && (
            <ul>
              {l.gruende.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          )}
        </FensterSchritt>
      ))}
      {r.danach.map((d) => (
        <FensterSchritt key={d.id} zustand="wartet" titel={`${d.name} → ${d.auf}`}>
          {t(d.bereit ? 'werkbank.pakete.alle.danach-bereit' : 'werkbank.pakete.alle.danach', { name: d.braucht })}
        </FensterSchritt>
      ))}
      {r.nicht.map((x) => (
        <FensterSchritt key={x.id} zustand="fehler" titel={`${x.name} → ${x.auf}`}>
          {t('werkbank.pakete.alle.geht-nicht', { grund: x.grund })}
        </FensterSchritt>
      ))}
    </FensterSchritte>
  );
}

/** „Vorher sichern“ als erster Schritt, mit Menge und Balken. */
function Sicherung({ s }: { s: NonNullable<PaketRunde['sicherung']> }) {
  const l = s.lauf;
  return (
    <FensterSchritt zustand={SCHRITT[s.zustand]} titel={t('werkbank.pakete.alle.sicherung')}>
      {s.zustand === 'laeuft' && !!l?.gesamt ? (
        <>
          <span>{t('werkbank.pakete.alle.sicherung-stand', { bytes: bytes(l.bytes), gesamt: bytes(l.gesamt) })}</span>{' '}
          <progress max={Math.max(l.gesamt, l.bytes)} value={l.bytes} aria-label={t('werkbank.pakete.alle.sicherung')} />
        </>
      ) : (
        t(`werkbank.pakete.alle.sicherung-${s.zustand}`)
      )}
    </FensterSchritt>
  );
}
