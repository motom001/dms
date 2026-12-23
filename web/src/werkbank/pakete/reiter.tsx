import { PaketNutzungBlock } from './nutzung';
import { useEffect, useState, type ReactNode } from 'react';
import { Fassungen, ReiterFlaeche, Reiter } from '../../bausteine';
import { kurzanleitungIn } from '../../../../shared/src/mitkommt';
import { sprache } from '../../../../shared/src/sprache';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';
import { fragtPaketdatenAn } from '../../../../shared/src/paketdaten';
import { hatEinstellungen } from '../../../../shared/src/paketkern';
import { darfVerlassen, geheZu, useOrt } from '../../ort';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { PaketAusprobieren } from '../PaketAusprobieren';
import { PaketDatenBlock } from '../PaketDaten';
import { PaketEinstellungen, vergissPaketEntwurf } from '../PaketEinstellungen';
import type { PaketeZustand } from '../paketeZustand';
import { Kurzanleitung } from '../PaketMitkommt';
import { PaketVerlauf } from '../PaketVerlauf';

/**
 * Register der Paketseite (#1214, #996, #2390): bei allen Paketen dieselben in derselben Reihenfolge – installiert, nur im
 * Katalog oder von Ablago mitgeliefert. Welche es gibt, ergibt sich aus dem Paket: Ein Register ohne Inhalt erscheint
 * nicht, die Übersicht immer. Übersicht liest, Einstellungen ändern.
 */
const REITER = ['uebersicht', 'anleitung', 'einstellungen', 'ausprobieren', 'mitkommt', 'bietetan', 'verlauf', 'fassungen'] as const;
export type PaketReiterArt = (typeof REITER)[number];

function reiterText(r: PaketReiterArt): string {
  switch (r) {
    case 'anleitung':
      return t('werkbank.pakete.anleitung.titel');
    case 'einstellungen':
      return t('werkbank.pakete.einstellungen');
    case 'ausprobieren':
      return t('pakete.probe.reiter');
    case 'mitkommt':
      return t('werkbank.pakete.mitkommt.titel');
    case 'bietetan':
      return t('werkbank.pakete.bietet-an.reiter');
    case 'verlauf':
      return t('pakete.verlauf.reiter');
    case 'fassungen':
      return t('oberflaeche.fassungen.titel');
    default:
      return t('werkbank.pakete.uebersicht');
  }
}

/** Die Reihe der Register; ein Warnsymbol an „Einstellungen“, wenn welche fehlen. */
export function PaketReiter({
  reiter,
  setze,
  noetig = false,
  liste,
}: {
  reiter: PaketReiterArt;
  setze(r: PaketReiterArt): void;
  noetig?: boolean;
  liste: PaketReiterArt[];
}) {
  return (
    <Reiter
      id="paket"
      wert={reiter}
      setze={setze}
      beschriftung={t('werkbank.pakete.paket')}
      wahlen={liste.map((r) => ({
        wert: r,
        text:
          r === 'einstellungen' && noetig ? (
            <>
              {reiterText(r)} <Symbol name="warnung" className="sym-warn" />
              <span className="sr">{t('werkbank.pakete.einstellungen-noetig-2')}</span>
            </>
          ) : (
            reiterText(r)
          ),
      }))}
    />
  );
}

/**
 * Register eines Pakets: Anleitung, wenn das Paket eine mitbringt (#1047), Einstellungen und ihre Fassungen (#1006) bei
 * Feldern im Manifest oder Feldarten des Kerns, Ausprobieren bei `code.ausprobieren` (#1004), „Was mitkommt“ immer,
 * „Bietet an“, wenn das Paket Tätigkeiten für Ablago übernehmen kann (#1570), Verlauf bei Paketen mit Läufer (#1003).
 */
function reiterVon(inst: InstalliertesPaket | null, bietet: boolean): PaketReiterArt[] {
  if (!inst) return ['uebersicht', 'mitkommt'];
  const l = inst.laeufer;
  const da: Record<PaketReiterArt, boolean> = {
    uebersicht: true,
    anleitung: kurzanleitungIn(inst.kurzanleitung, sprache()).length > 0,
    einstellungen: hatEinstellungen(inst) || (!!l && fragtPaketdatenAn(l)) || !!l?.benutzereinstellungen,
    ausprobieren: !!l?.reiter?.ausprobieren,
    mitkommt: true,
    bietetan: bietet,
    verlauf: !!l,
    fassungen: hatEinstellungen(inst),
  };
  return REITER.filter((r) => da[r]);
}
/** Zwischen Einstellungen und Ausprobieren bleibt der Entwurf (#1004) – kein „Verlassen ohne Speichern?“. */
const mitEntwurf = (r: PaketReiterArt) => r === 'einstellungen' || r === 'ausprobieren';

/**
 * Das offene Register steht in der Adresse (`?reiter=`): So führen auch Wege auf derselben Seite dorthin. Der Wechsel
 * ersetzt den Eintrag im Browserverlauf und fragt selbst nicht nach – das tut der Aufrufer, wo etwas verloren ginge.
 */
export function useReiterAdresse(liste: PaketReiterArt[], sonst: PaketReiterArt = 'uebersicht') {
  const { suche } = useOrt();
  const reiter = liste.find((r) => r === suche.get('reiter')) ?? sonst;
  const setze = (r: PaketReiterArt) => {
    const q = new URLSearchParams(location.search);
    q.set('reiter', r);
    history.replaceState(null, '', `${location.pathname}?${q}`);
    dispatchEvent(new PopStateEvent('popstate'));
  };
  return { reiter, setze };
}

/**
 * Welches Register offen ist, welche es gibt, Wechsel mit „Verlassen ohne Speichern?“ aus den Einstellungen; `zu`
 * springt in ein Register und dort zu einem Anker (z. B. „Ändern“ in der Übersicht).
 */
export function usePaketReiter(inst: InstalliertesPaket | null, bietet = false) {
  const liste = reiterVon(inst, bietet);
  const { reiter, setze } = useReiterAdresse(liste);
  const wechsel = (r: PaketReiterArt) => {
    if (mitEntwurf(reiter) && mitEntwurf(r)) {
      setze(r);
      return;
    }
    void darfVerlassen().then((ok) => {
      if (!ok) return;
      if (inst) vergissPaketEntwurf(inst.id);
      setze(r);
    });
  };
  const zu = (r: PaketReiterArt, anker?: string) => {
    setze(r);
    if (anker) setTimeout(() => document.querySelector(`[data-anker="${anker}"]`)?.scrollIntoView({ block: 'center' }), 400);
  };
  return { reiter, liste, wechsel, zu };
}

/** Inhalt des offenen Registers – alles außer Übersicht und „Was mitkommt“; die stehen in PaketDetail selbst. */
export function PaketReiterInhalt({
  r,
  inst,
  z,
  bietetAn,
}: {
  r: ReturnType<typeof usePaketReiter>;
  inst: InstalliertesPaket;
  z: PaketeZustand;
  /** Inhalt des Registers „Bietet an“ (#1570). */
  bietetAn?: ReactNode;
}) {
  switch (r.reiter) {
    case 'anleitung':
      return <Kurzanleitung k={inst.kurzanleitung} />;
    case 'einstellungen':
      // Einrichtung und Nachweise (#1054) mit eigener Freigabe (frische Anmeldung, hinterlegte Person) unter den Einstellungen.
      return (
        <>
          {hatEinstellungen(inst) && <PaketEinstellungen paket={inst} gespeichert={() => void z.laden()} />}
          {inst.laeufer && fragtPaketdatenAn(inst.laeufer) && <PaketDatenBlock paket={inst.id} />}
          {/* Einstellungen je Benutzer (#2163): wer das Paket nutzen darf und wer verbunden ist. */}
          {inst.laeufer?.benutzereinstellungen && <PaketNutzungBlock paket={inst.id} />}
        </>
      );
    case 'ausprobieren':
      return <PaketAusprobieren inst={inst} zuEinstellungen={() => r.wechsel('einstellungen')} />;
    case 'bietetan':
      return <section className="blatt">{bietetAn}</section>;
    case 'verlauf':
      return <PaketVerlauf inst={inst} />;
    case 'fassungen':
      // Fassungen (#1006): wer wann welche Einstellung geändert hat; Geheimnisse nur als „geändert“.
      return <Fassungen art="paketeinstellungen" eintrag={inst.id} klappe={FEST} nachher={() => z.laden()} />;
    default:
      return null;
  }
}
/** Das Register hat keine Sprungleiste: Der Bereich steht fest offen. */
const FEST = { offen: true, umschalten: () => {}, fest: true };

/** Inhalt unter den Registern: Karten untereinander. */
export function PaketFlaeche({ reiter, children }: { reiter: PaketReiterArt; children: ReactNode }) {
  return (
    <ReiterFlaeche id="paket" wert={reiter} className="einspaltig">
      {children}
    </ReiterFlaeche>
  );
}

/**
 * Kurzanleitung (#1047) einmal direkt nach der Installation: im Ablauf der Paketseite gesetzt oder über ?neu=1 (Link,
 * Hochladen) – der Merker verschwindet gleich aus der Adresse, damit ein Neuladen ihn nicht wieder zeigt.
 */
export function useAnleitungNeu(): [boolean, (an: boolean) => void] {
  const [neu, setNeu] = useState(() => new URLSearchParams(location.search).has('neu'));
  useEffect(() => {
    if (new URLSearchParams(location.search).has('neu')) geheZu(location.pathname, true);
  }, []);
  return [neu, setNeu];
}
