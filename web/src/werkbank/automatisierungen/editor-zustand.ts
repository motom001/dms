import { useState } from 'react';
import { aussenKarten, automatisierungsProblemOrte, kontextTyp, type AutomatisierungAnsicht } from '../../../../shared/src/automatisierung';
import { automatisierungApi } from '../../api/automatisierung';
import { fehlerBereiche, useBereiche, type BereichListe } from '../../bausteine';
import { useDaten } from '../../daten';
import { geheZu, loeseWache } from '../../ort';
import { t } from '../../sprache';
import { useEntwurf, useEntwurfsVersion, useGespeichertNachziehen } from '../../Speicherleiste';
import { automatisierungBereiche, kopie, LEER, type AutoBereich, type Entwurf } from './hilfen';
import type { AutomatisierungenZustand } from './zustand';

/**
 * Zustand des Editors einer Automatisierung (#675, #1000; #1279 aus Automatisierungen.tsx gezogen): Entwurf, Bereiche,
 * Speichern und Aktionen. Die Karten bewegt ablauf-zustand.ts (#2310).
 */

export function useEditor(z: AutomatisierungenZustand, id: string) {
  const d = useDaten();
  const neu = id === 'neu';
  const a = neu ? undefined : z.stand?.automatisierungen.find((x) => x.id === id);
  const k = z.stand?.kontext;
  const gespeichert: Entwurf = a ? entwurfAus(a) : LEER;
  const [e, setE] = useState<Entwurf>(() => kopie(gespeichert));
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [sendet, setSendet] = useState(false);
  const [fehlerOrte, setFehlerOrte] = useState<Set<AutoBereich>>(new Set());
  // An/aus (#706, #1601): Bei einer gespeicherten Automatisierung wirkt der Schalter sofort – er gehört nicht zum Entwurf.
  const ent = useEntwurf(gespeichert, a ? { ...e, aktiv: gespeichert.aktiv } : e, {
    neu,
    zuruecksetzen: () => {
      setE(kopie(gespeichert));
      setFehlerOrte(new Set());
    },
    liste: '/werkbank/automatisierungen',
  });
  // Nach dem Speichern (#2470) und nach dem Wiederherstellen einer Fassung gilt der Stand des Servers.
  const sichere = useGespeichertNachziehen(gespeichert, e, (x) => setE(kopie(x)));
  // Gleichzeitig bearbeiten (#2496): Der Entwurf beruht auf dieser Version, auch wenn das Nachfragen schon eine neuere brachte.
  const version = useEntwurfsVersion(ohneAktiv(gespeichert), ohneAktiv(e), a?.version);
  // Sprungleiste und Bereiche (#1000) wie beim Mappentyp; Verlauf und Fassungen erst nach dem Anlegen.
  const liste = automatisierungBereiche(!!a, !!a && aussenKarten(a).length > 0);
  const b = useBereiche(liste, 'automatisierung', a ? id : null);
  const typ = k ? kontextTyp(e.wenn, k.typen) : null;
  const probleme = k ? automatisierungsProblemOrte(e, k) : [];
  // Bereiche mit Fehler (#1000): vom Server gemeldet oder – bei gespeicherten Automatisierungen – schon beim Bearbeiten.
  const hatFehler = (x: AutoBereich) => fehlerOrte.has(x) || (!neu && probleme.some((p) => p.ort === x));
  const klappe = (x: AutoBereich) => b.klappe(x, hatFehler(x));

  const { speichern, aktion } = aktionen({ z, neu, a, e, sichere, version, b, liste, setSendet, setMeldung, setFehlerOrte });
  return {
    d,
    neu,
    a,
    k,
    e,
    setE,
    meldung,
    sendet,
    ent,
    liste,
    b,
    typ,
    probleme,
    hatFehler,
    klappe,
    speichern,
    aktion,
  };
}
export type EditorZustand = ReturnType<typeof useEditor>;

const entwurfAus = (a: AutomatisierungAnsicht): Entwurf => ({
  name: a.name,
  beschreibung: a.beschreibung,
  reihenfolge: a.reihenfolge,
  wenn: a.wenn,
  und: a.und,
  dann: a.dann,
  sonst: a.sonst,
  aktiv: a.aktiv,
});

/**
 * Entwurf ohne an/aus (#1601): Der Schalter einer gespeicherten Automatisierung wirkt sofort; schickte das Speichern den
 * Stand von beim Öffnen mit, schaltete es eine im Editor ausgeschaltete Automatisierung wieder ein.
 */
function ohneAktiv(e: Entwurf): Omit<Entwurf, 'aktiv'> {
  const { aktiv: _aktiv, ...rest } = e;
  return rest;
}

/** Speichern (neu: anlegen und zur neuen Adresse) und Aktionen mit Meldung – für den Editor. */
function aktionen(c: {
  z: AutomatisierungenZustand;
  neu: boolean;
  a: AutomatisierungAnsicht | undefined;
  e: Entwurf;
  sichere: ReturnType<typeof useGespeichertNachziehen<Entwurf>>;
  version: ReturnType<typeof useEntwurfsVersion<Omit<Entwurf, 'aktiv'>>>;
  b: ReturnType<typeof useBereiche<AutoBereich>>;
  liste: BereichListe<AutoBereich>;
  setSendet(s: boolean): void;
  setMeldung(m?: { art: 'gut' | 'schlecht'; text: string }): void;
  setFehlerOrte(o: Set<AutoBereich>): void;
}) {
  const { z, neu, a, e, sichere, version, b, liste, setSendet, setMeldung, setFehlerOrte } = c;
  const speichern = async () => {
    setSendet(true);
    setMeldung(undefined);
    try {
      const x = neu
        ? await automatisierungApi.automatisierungAnlegen(e)
        : await sichere(e, async () => {
            const antwort = await automatisierungApi.automatisierungAendern(a!.id, { ...ohneAktiv(e), version: version.gilt()! });
            version.gespeichert(ohneAktiv(entwurfAus(antwort)), antwort.version);
            z.uebernimm(antwort);
            return antwort;
          });
      await z.laden();
      if (neu) {
        loeseWache();
        b.merke(x.id);
        geheZu(`/werkbank/automatisierungen/${x.id}`, true);
      }
      setMeldung({ art: 'gut', text: t('automatisierung.ui.gespeichert') });
      setFehlerOrte(new Set());
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
      // Inzwischen von jemand anderem gespeichert (#2496): nichts überschrieben; den neuen Stand holen – „Verwerfen“ zeigt ihn.
      if ((x as { status?: number }).status === 409) await z.laden();
      const orte = fehlerBereiche(x, liste, []);
      setFehlerOrte(new Set(orte));
      b.oeffne(orte);
    } finally {
      setSendet(false);
    }
  };
  async function aktion(f: () => Promise<unknown>, gut: string) {
    setMeldung(undefined);
    try {
      await f();
      await z.laden();
      setMeldung({ art: 'gut', text: gut });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  return { speichern, aktion };
}
