import { LaufendeInstallation } from '../PaketFortschritt';
import { useEffect, useRef, useState } from 'react';
import { EMPFOHLENE_PAKETE } from '../../../../shared/src/pakete';
import { Fenster, Knopf, KnopfLink } from '../../bausteine';
import { useDaten } from '../../daten';
import { Hilfe } from '../../Hilfe';
import { geheZu, useOrt } from '../../ort';
import { t } from '../../sprache';
import { Kopf } from '../Kopf';
import { PaketAblauf } from '../PaketAblauf';
import type { PaketeZustand } from '../paketeZustand';
import { MEHRERE } from './pfade';
import { groesseText } from './groesse';
import { empfohlene, gewaehlte, ladeGroesse, verfuegbare, waehlbar, type Verfuegbar } from './verfuegbar';

/**
 * Mehrere Pakete aus „Verfügbar“ auf einmal installieren (#2486): Haken je Paket, eine Leiste mit der Anzahl und
 * „Installieren …“, dann derselbe Ablauf im großen Fenster wie bei einem Paket (#405, #2208). Die Auswahl liegt im
 * Zustand der Seite und bleibt beim Suchen, beim Filtern, beim Wechsel des Reiters und beim Ansehen eines Pakets.
 */

/**
 * `?auswahl=empfohlen`: holt den Katalog, öffnet „Verfügbar“ und hakt alles Empfohlene an – was der Katalog empfiehlt
 * und was der Hinweis der Übersicht nennt. Danach ist die Adresse wieder die der Liste, damit Zurück und Neuladen
 * nicht noch einmal anhaken.
 */
export function useEmpfohleneWaehlen(z: PaketeZustand, oeffnen: () => void) {
  const d = useDaten();
  const wunsch = useOrt().suche.get('auswahl') === 'empfohlen';
  const gefragt = useRef(false);
  const { stand, kataloge } = z;
  useEffect(() => {
    if (!wunsch) gefragt.current = false;
    if (!wunsch || !stand) return;
    if (!kataloge) {
      if (!gefragt.current) void z.abrufen();
      gefragt.current = true;
      return;
    }
    const nennt: readonly string[] = EMPFOHLENE_PAKETE;
    const ids = [...empfohlene(z, !!d.zaehler.merkmale?.beruflich), ...verfuegbare(z).filter((e) => nennt.includes(e.p.id))]
      .filter((e) => waehlbar(e, z))
      .map((e) => e.p.id);
    z.setAuswahl((a) => [...new Set([...a, ...ids])]);
    oeffnen();
    geheZu('/werkbank/pakete', true);
  }, [wunsch, stand, kataloge]); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn Wunsch, Stand oder Katalog kommen
}

/**
 * Links in die Liste (#2645): `?ergaenzt=<paket>` öffnet „Verfügbar“ nur mit den Ergänzungen dieses Pakets,
 * `?reiter=verfuegbar` öffnet den Reiter, wie man ihn verlassen hat (zurück von „Was Ablago darf“). Der Filter liegt wie
 * die Auswahl im Zustand der Seite, damit er beim Ansehen eines Pakets bleibt; die Adresse ist danach die der Liste.
 */
export function useVerfuegbarOeffnen(z: PaketeZustand, oeffnen: () => void) {
  const { suche, pfad } = useOrt();
  const paket = suche.get('ergaenzt');
  const wunsch = pfad === '/werkbank/pakete' && (!!paket || suche.get('reiter') === 'verfuegbar');
  const { stand, kataloge } = z;
  useEffect(() => {
    if (!wunsch || !stand) return;
    if (!kataloge) void z.abrufen();
    if (paket) z.setNurZu(paket);
    oeffnen();
    geheZu('/werkbank/pakete', true);
  }, [wunsch, paket, !stand]); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn der Wunsch oder der Stand kommt
}

/** „Alle auswählen“ bzw. „Alle abwählen“ für einen Abschnitt oder die Treffer der Suche; `ohneErgaenzungen`: sagt es dazu. */
export function AlleWaehlen({ z, liste, ohneErgaenzungen }: { z: PaketeZustand; liste: Verfuegbar[]; ohneErgaenzungen?: boolean }) {
  const ids = liste.filter((e) => waehlbar(e, z)).map((e) => e.p.id);
  if (ids.length < 2) return null;
  const alle = ids.every((id) => z.auswahl.includes(id));
  const text = alle
    ? t('werkbank.pakete.mehrere.alle-ab')
    : t(ohneErgaenzungen ? 'werkbank.pakete.mehrere.alle-ohne-ergaenzungen' : 'werkbank.pakete.mehrere.alle', { anzahl: ids.length });
  return (
    <Knopf groesse="klein" onClick={() => z.setAuswahl((a) => (alle ? a.filter((id) => !ids.includes(id)) : [...new Set([...a, ...ids])]))}>
      {text}
    </Knopf>
  );
}

/** Leiste unten an der Liste, sobald etwas gewählt ist; sie bleibt beim Rollen zu sehen. */
export function PaketAuswahlleiste({ z }: { z: PaketeZustand }) {
  const anzahl = gewaehlte(z).length;
  const groesse = ladeGroesse(z);
  return (
    <>
      <span className="sr" role="status">
        {anzahl ? t('werkbank.pakete.mehrere.gewaehlt', { anzahl }) : ''}
      </span>
      {anzahl > 0 && (
        <div className="aktionsleiste paket-auswahl" role="region" aria-label={t('werkbank.pakete.mehrere.auswahl')}>
          <Knopf groesse="klein" onClick={() => z.setAuswahl([])}>
            {t('werkbank.pakete.mehrere.aufheben')}
          </Knopf>
          <span className="luecke" />
          <KnopfLink to={`/werkbank/pakete/${MEHRERE}`} art="haupt" groesse="klein" anker="werkbank.pakete.mehrere">
            {groesse
              ? t('werkbank.pakete.mehrere.installieren-groesse', { anzahl, groesse: groesseText(groesse) })
              : t('werkbank.pakete.mehrere.installieren', { anzahl })}
          </KnopfLink>
        </div>
      )}
    </>
  );
}

/** Das große Fenster mit dem gemeinsamen Ablauf für die gewählten Pakete. */
export function MehrereInstallieren({ z }: { z: PaketeZustand }) {
  const d = useDaten();
  // Steht fest, sobald das Fenster offen ist: Nach dem Installieren fallen die Pakete aus „Verfügbar“ heraus.
  const [ids] = useState(() => gewaehlte(z).map((e) => e.p.id));
  const katalog = z.kataloge?.liste.find((k) => k.offiziell)?.katalog;
  const zu = () => geheZu('/werkbank/pakete');
  const kopf = <Kopf titel={t('werkbank.pakete.mehrere.titel')} ueber={t('werkbank.pakete.pakete')} hilfe="werkbank.pakete.ablauf" />;
  if (!z.stand || !katalog || !ids.length)
    return (
      <div className="einspaltig">
        {kopf}
        <LaufendeInstallation art="pakete" fertig={() => void z.laden()} />
        <p className="leise">{t('werkbank.pakete.mehrere.erst-waehlen')}</p>
        <div className="knoepfe">
          <KnopfLink to="/werkbank/pakete">{t('werkbank.pakete.alle.zurueck')}</KnopfLink>
        </div>
      </div>
    );
  return (
    <div className="einspaltig">
      {kopf}
      {/* Wie bei „Alle aktualisieren“ ist die Seite selbst die Adresse des Fensters. */}
      <Fenster
        verlauf={false}
        titel={
          <>
            {t('werkbank.pakete.mehrere.fenster', { anzahl: ids.length })} <Hilfe ort="werkbank.pakete.ablauf" />
          </>
        }
        schliessen={zu}>
        <PaketAblauf
          ohneAuswahl={zu}
          quelle={{ art: 'katalog', katalog, dms: z.stand.dms, installiert: z.stand.installiert, land: z.stand.land }}
          start={ids}
          geaendert={() => {
            void z.laden();
            void d.neuLaden();
          }}
          fertig={(e) => {
            // Was nicht geklappt hat, bleibt angehakt.
            z.setAuswahl((a) => a.filter((id) => !e.installiert.some((x) => x.id === id)));
            zu();
          }}
        />
      </Fenster>
    </div>
  );
}
