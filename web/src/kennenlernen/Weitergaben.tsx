import { useState } from 'react';
import type { FremderVorschlag, Vorschlag, Weitergabe } from '../../../shared/src/kennenlernen-stand';
import { HakenFeld, Knopf, KnopfLink } from '../bausteine';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { t } from '../sprache';
import { blendeAus, nimmZurueck, ordneZu, uebernimm, useKennenlernen } from './stand';
import { weiterListe, weiterText } from './texte';
import { NEUER_BENUTZER, Zugang } from './Weiter';
import k from './Kennenlernen.module.css';
import s from './Weiter.module.css';

/** Startseite der Person, die gefragt hat (#2523): wie weit es ist und welche Antworten auf ein Ja warten. */
export function Weitergaben() {
  const { weiter = [], vorschlaege = [], offen } = useKennenlernen(true);
  if (offen || !(weiter.length + vorschlaege.length)) return null;
  return (
    <section className={k.merkliste} aria-label={t('entdecken.kennenlernen.weitergeben.titel')}>
      <h2>{t('entdecken.kennenlernen.weitergeben.titel')}</h2>
      {vorschlaege.map((v) => (
        <Bestaetigen key={v.paket + v.wer.id} v={v} />
      ))}
      <ul>
        {weiter.map((x) => (
          <Zeile key={x.paket + x.ort} x={x} />
        ))}
      </ul>
    </section>
  );
}

/** Eine Handlung mit ihrem Fehler, falls es nicht klappt. */
function useVersuch() {
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const versuche = (f: () => Promise<unknown>) => {
    setFehler('');
    setLaeuft(true);
    f()
      .catch((x: Error) => setFehler(t('entdecken.kennenlernen.fehler', { meldung: x.message })))
      .finally(() => setLaeuft(false));
  };
  return { versuche, laeuft, meldung: fehler && <p role="alert">{fehler}</p> };
}

function Zeile({ x }: { x: Weitergabe }) {
  const { versuche, meldung } = useVersuch();
  const { gespraech } = useKennenlernen(true);
  const was = weiterText({ weiter: x.angabe }, 'kurz');
  const erzaehlt = x.zustand === 'erzaehlt';
  // Ist inzwischen jemand dazugekommen, fragt Ablago nach, statt zu raten.
  const konten = gespraech?.paket === x.paket ? { ...gespraech.stand.konten } : {};
  if (!konten[x.name]) delete konten[x.name];
  return (
    <li>
      <span>
        {t(`entdecken.kennenlernen.weitergeben.${x.zustand}`, { was, name: x.name })}{' '}
        {x.mappen.map((m) => (
          <Link key={m.id} to={`/ablage/mappe/${m.id}`} className="verweis">
            {m.text}
          </Link>
        ))}
      </span>
      <span className={k.aktionen}>
        {x.zustand === 'zugang' && (
          <KnopfLink groesse="klein" to={NEUER_BENUTZER}>
            {t('entdecken.kennenlernen.weitergeben.einladen')}
          </KnopfLink>
        )}
        <Knopf groesse="klein" onClick={() => versuche(() => (erzaehlt ? blendeAus(x.paket, x.ort) : nimmZurueck(x.paket, x.ort)))}>
          <span className="sr">{was}: </span>
          {erzaehlt ? t('entdecken.kennenlernen.liste.erledigt') : t('entdecken.kennenlernen.weitergeben.zurueck')}
        </Knopf>
      </span>
      {x.zustand === 'zugang' && <Zuordnen x={x} konten={konten} versuche={versuche} />}
      {meldung}
    </li>
  );
}

function Zuordnen({ x, konten, versuche }: { x: Weitergabe; konten: Record<string, string>; versuche(f: () => Promise<unknown>): void }) {
  const { nutzer = [] } = useKennenlernen(true);
  const frei = nutzer.some((n) => !Object.values(konten).includes(n.id));
  return frei ? <Zugang name={x.name} konten={konten} waehle={(id) => versuche(() => ordneZu(x.paket, x.name, id))} ohneKeiner /> : null;
}

/** „Jonas hat etwas erzählt“: Erst mit „So anlegen“ entstehen Mappen, mit den Rechten der Person, die bestätigt. */
function Bestaetigen({ v }: { v: FremderVorschlag }) {
  const d = useDaten();
  const [ohne, setOhne] = useState<string[]>([]);
  const [offen, setOffen] = useState<Array<{ text: string; grund: string; paket?: string }>>([]);
  const { versuche, laeuft, meldung } = useVersuch();
  const nimm = (weg: string[]) =>
    versuche(async () => {
      setOffen((await uebernimm(v.paket, v.wer.id, weg)).offen);
      await d.neuLaden();
    });
  const haken = (x: Vorschlag) => (
    <HakenFeld key={x.schluessel} beschriftung={x.text}>
      <input
        type="checkbox"
        checked={!ohne.includes(x.schluessel)}
        onChange={(e) => setOhne(e.target.checked ? ohne.filter((o) => o !== x.schluessel) : [...ohne, x.schluessel])}
      />
    </HakenFeld>
  );
  return (
    <fieldset className={s.bestaetigen}>
      <legend>{t('entdecken.kennenlernen.weitergeben.bestaetigen', { name: v.wer.name, liste: weiterListe(v.angaben, 'kurz') })}</legend>
      {v.liste.length ? v.liste.map(haken) : <p>{t('entdecken.kennenlernen.weitergeben.bestaetigen.leer')}</p>}
      {offen.map((x) => (
        <p key={x.text} role="alert">
          {x.text}: {x.grund}{' '}
          {x.paket && (
            <Link to={`/werkbank/pakete?installieren=${encodeURIComponent(x.paket)}`} className="verweis">
              {t('ablage.uebernehmen.fehlendes-paket.zeigen')}
            </Link>
          )}
        </p>
      ))}
      {meldung}
      <div className={k.aktionen}>
        <Knopf art="haupt" laeuft={laeuft} onClick={() => nimm(ohne)}>
          {v.liste.length ? t('entdecken.kennenlernen.weitergeben.anlegen') : t('entdecken.kennenlernen.fertig')}
        </Knopf>
        {v.liste.length > 0 && (
          <Knopf gesperrt={laeuft} onClick={() => nimm(v.liste.map((x) => x.schluessel))}>
            {t('entdecken.kennenlernen.weitergeben.nichts')}
          </Knopf>
        )}
      </div>
    </fieldset>
  );
}
