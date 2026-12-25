import { useEffect, useState } from 'react';
import { vorausgewaehlt } from '../../../../shared/src/pakete';
import type { UmbauEntscheidungen } from '../../../../shared/src/umbau';
import { hatGesamt } from '../../../../shared/src/verwaltungsrecht';
import { ApiFehler, stilleAnfrage } from '../../api/anfrage';
import { betriebApi, type SicherungsLauf } from '../../api/betrieb';
import type { PaketVorschau } from '../../api/pakete';
import { useKonto } from '../../konto';
import { t as tx, t } from '../../sprache';
import { frischSichern, verwaltungBeginnen } from '../../verwaltungsmodus';
import { umbauStart, type UmbauStand } from '../PaketUmbau';

/**
 * Zustand der Paket-Vorschau (#1279 aus VorschauBlock gezogen): Namen, Haken, Umbau und die Antwort, die Installieren
 * bzw. Aktualisieren braucht – samt „gesperrt“, solange etwas fehlt.
 */

/** Antworten einer Vorschau – was Installieren bzw. Aktualisieren braucht; sichern: vor dem Umbau eine Sicherung (#702). */
export interface VorschauAntwort {
  namen: Record<string, string>;
  sichtNamen: Record<string, string>;
  beispiele: boolean;
  mitAbhaengigkeiten: boolean;
  automatisierungen: string[];
  rechteBestaetigt?: boolean;
  bestaetigt?: boolean;
  herausgeberBestaetigt?: boolean;
  umbauBestaetigt?: boolean;
  umbauEntscheidungen?: UmbauEntscheidungen;
  sichtenErsetzen?: string[];
  /** Update vorhandener Mappentypen (#1658): Teile trotzdem ersetzen, entfallende Felder behalten. */
  typTeileErsetzen?: string[];
  felderBehalten?: string[];
  sichern?: boolean;
  /** Nach dem Update vorhandene Archivfassungen neu erstellen (#1864). */
  archivNeu?: boolean;
}

/** Braucht dieses Update eine frische Anmeldung (Umbau #1041, Archivfassungen neu #1864)? */
export const brauchtFrisch = (x: VorschauAntwort | null | undefined): boolean => !!x?.umbauBestaetigt || !!x?.archivNeu;

/** Takt der Nachfrage nach dem Stand der Sicherung, und wie oft sie hintereinander ausfallen darf (etwa eine Minute). */
const TAKT_MS = 1500;
const AUSFAELLE = 40;

interface SicherungVorherOptionen {
  /** Stand bei jeder Nachfrage, für den Fortschritt. */
  melde?(lauf: SicherungsLauf): void;
  /** Nicht länger warten (die Sicherung selbst läuft auf dem Server zu Ende). */
  abgebrochen?(): boolean;
  /** Der Verwaltungsmodus ist während der Sicherung abgelaufen: wieder aufnehmen. `false` = aufgeben. */
  modus?(): Promise<boolean>;
  takt?: number;
}

/** Stand der Sicherung: still, damit eine abgelaufene Anmeldung das Warten nicht mit einem Dialog unterbricht. */
async function standDerSicherung(modus: () => Promise<boolean>): Promise<SicherungsLauf | null> {
  try {
    return await stilleAnfrage<SicherungsLauf | null>('/api/werkbank/sicherung/lauf');
  } catch (e) {
    const abgelaufen = e instanceof ApiFehler && !!(e.details as { verwaltungsmodus?: boolean } | undefined)?.verwaltungsmodus;
    if (!abgelaufen || !(await modus())) throw e;
    return stilleAnfrage<SicherungsLauf | null>('/api/werkbank/sicherung/lauf');
  }
}

/** Kurz nicht erreichbar: weiter warten. Alles andere (kein Recht, abgemeldet) oder zu viele Ausfälle beenden das Warten. */
function zaehleAusfall(e: unknown, bisher: number): number {
  const kurz = e instanceof ApiFehler && (e.status === 0 || e.status >= 500);
  if (!kurz || bisher >= AUSFAELLE) throw e;
  return bisher + 1;
}

/** Wartet, bis diese Sicherung zu Ende ist. `null` = nicht mehr zu sehen (Neustart, ein anderer Lauf) oder abgebrochen. */
async function warteAufSicherung(erster: SicherungsLauf, o: SicherungVorherOptionen): Promise<SicherungsLauf | null> {
  const stand = { lauf: erster, ausfaelle: 0 };
  while (stand.lauf.status === 'laeuft') {
    o.melde?.(stand.lauf);
    await new Promise((r) => setTimeout(r, o.takt ?? TAKT_MS));
    if (o.abgebrochen?.()) return null;
    try {
      const neu = await standDerSicherung(o.modus ?? verwaltungBeginnen);
      if (neu?.gestartet !== erster.gestartet) return null;
      Object.assign(stand, { lauf: neu, ausfaelle: 0 });
    } catch (e) {
      stand.ausfaelle = zaehleAusfall(e, stand.ausfaelle);
    }
  }
  return stand.lauf;
}

/**
 * „Vorher sichern“ (#702): eine Sicherung starten und abwarten. Liefert den Fehler oder null. Weiter geht es nur mit einer
 * fertigen Sicherung (#2501) – ist ihr Stand nach einem Neustart weg, gilt sie als gescheitert.
 */
export async function sicherungVorher(o: SicherungVorherOptionen = {}): Promise<string | null> {
  const fehler = (text: string) => t('pakete.umbau.vorschau.sicherung-fehler', { fehler: text });
  try {
    const lauf = await warteAufSicherung(await betriebApi.sicherungJetzt(), o);
    if (lauf?.status === 'fertig' || o.abgebrochen?.()) return null;
    return fehler(lauf ? (lauf.fehler ?? '') : t('pakete.umbau.vorschau.sicherung-weg'));
  } catch (e) {
    return fehler((e as Error).message);
  }
}

/** Namen neuer Mappentypen und Ansichten: Vorschlag des Servers oder der Name aus dem Paket. */
function useNamen(v: PaketVorschau) {
  const [namen, setNamen] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      v.typen.filter((eintrag) => !eintrag.vorhanden).map((eintrag) => [eintrag.schluessel, eintrag.vorschlag ?? eintrag.name]),
    ),
  );
  const [sichtNamen, setSichtNamen] = useState<Record<string, string>>(() =>
    Object.fromEntries(v.sichten.filter((s) => !s.vorhanden && !s.ausgelassen).map((s) => [s.schluessel, s.vorschlag ?? s.name])),
  );
  const konflikt =
    v.typen.some(
      (eintrag) =>
        !eintrag.vorhanden && eintrag.konflikt && (namen[eintrag.schluessel] ?? '').trim().toLowerCase() === eintrag.name.toLowerCase(),
    ) ||
    v.sichten.some(
      (s) => !s.vorhanden && !s.ausgelassen && s.konflikt && (sichtNamen[s.schluessel] ?? '').trim().toLowerCase() === s.name.toLowerCase(),
    );
  const leer = Object.values(namen).some((n) => !n.trim()) || Object.values(sichtNamen).some((n) => !n.trim());
  return { namen, setNamen, sichtNamen, setSichtNamen, konflikt, leer };
}

/** Herkunft bestätigen (#189, #594): außerhalb des offiziellen Katalogs bzw. ohne gültige Signatur. */
function pruefWarnungVon(v: PaketVorschau, warnung: string | null) {
  return (
    warnung ??
    (v.pruefung?.bestaetigen
      ? v.pruefung.art === 'ungueltig'
        ? tx('pakete.herkunft.warnung.ungueltig')
        : v.pruefung.art === 'nichtgeprueft'
          ? tx('pakete.herkunft.warnung.nichtgeprueft')
          : ''
      : null)
  );
}

/** Die Antwort aus dem Zustand: nur gesetzte Bestätigungen, Umbau nur mit Plänen, ersetzte Ansichten nur, wenn welche. */
function antwortVon(x: {
  namen: Record<string, string>;
  sichtNamen: Record<string, string>;
  neueAutos: Array<{ schluessel: string }>;
  ohneAuto: string[];
  beispiele: boolean;
  mit: boolean;
  rechteOk: boolean;
  herausgeberOk: boolean;
  ok: boolean;
  umbau: unknown[];
  umbauStand: UmbauStand;
  ersetzen: string[];
  typErsetzen: string[];
  behalten: string[];
  archivNeu: boolean;
}): VorschauAntwort {
  return {
    namen: x.namen,
    sichtNamen: x.sichtNamen,
    beispiele: x.beispiele,
    mitAbhaengigkeiten: x.mit,
    automatisierungen: x.neueAutos.map((a) => a.schluessel).filter((k) => !x.ohneAuto.includes(k)),
    ...(x.rechteOk ? { rechteBestaetigt: true } : {}),
    ...(x.herausgeberOk ? { herausgeberBestaetigt: true } : {}),
    ...(x.ok ? { bestaetigt: true } : {}),
    ...(x.umbau.length
      ? { umbauBestaetigt: true, umbauEntscheidungen: x.umbauStand.entscheidungen, ...(x.umbauStand.sichern ? { sichern: true } : {}) }
      : {}),
    ...(x.ersetzen.length ? { sichtenErsetzen: x.ersetzen } : {}),
    ...(x.typErsetzen.length ? { typTeileErsetzen: x.typErsetzen } : {}),
    ...(x.behalten.length ? { felderBehalten: x.behalten } : {}),
    ...(x.archivNeu ? { archivNeu: true } : {}),
  };
}

export function useVorschau({
  v,
  warnung,
  herkunftBestaetigt,
  ohne,
  melde,
}: {
  v: PaketVorschau;
  warnung: string | null;
  herkunftBestaetigt: boolean;
  ohne: string[];
  melde?(x: VorschauAntwort | null): void;
}) {
  // Mitgelieferte Automatisierungen (#712): abgewählte bleiben aus. Vorausgewählt (#1082): die mit eingeschaltet: true –
  // nennt das Paket das nirgends, wie bisher alle.
  const neueAutos = (v.automatisierungen ?? []).filter((a) => a.neu);
  const [ohneAuto, setOhneAuto] = useState<string[]>(() => {
    const an = vorausgewaehlt(v.automatisierungen ?? []);
    return neueAutos.filter((a) => !an.includes(a.schluessel)).map((a) => a.schluessel);
  });
  const n = useNamen(v);
  // Ansichten (#1125): geänderte bzw. vor #1125 installierte bleiben – außer, sie sind hier angehakt.
  const [ersetzen, setErsetzen] = useState<string[]>([]);
  // Mappentypen (#1658): Geändertes bleibt, Entfallendes geht – außer, es ist hier angehakt („Trotzdem …“, „Feld behalten“).
  const [typErsetzen, setTypErsetzen] = useState<string[]>([]);
  const [behalten, setBehalten] = useState<string[]>([]);
  const [beispiele, setBeispiele] = useState(false);
  // Archivfassungen neu erstellen (#1864): nur, wenn die Vorschau es anbietet; Vorgabe aus.
  const [archivNeu, setArchivNeu] = useState(false);
  const [mit, setMit] = useState(true);
  const [ok, setOk] = useState(false);
  const [rechteOk, setRechteOk] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const rechteFehlen = !!v.laeufer?.bestaetigen && !rechteOk;
  // Erstmals ein Herausgeber an einem Bestandspaket (#1084): eigener Haken, sonst kein Update.
  const [herausgeberOk, setHerausgeberOk] = useState(false);
  const herausgeberFehlt = !!v.herausgeberBestaetigen && !herausgeberOk;
  // Umbau (#1041): Rückfragen, „Vorher sichern“ und Bestätigung – nur „Gesamte Verwaltung“.
  const { ich } = useKonto();
  const umbau = v.umbau ?? [];
  const [umbauStand, setUmbauStand] = useState<UmbauStand>(() => umbauStart(umbau));
  const [sicherungFehler, setSicherungFehler] = useState<string | null>(null);
  const umbauFehlt = umbau.length > 0 && (!umbauStand.bestaetigt || !hatGesamt(ich));
  /** „Vorher sichern“ (#702): eine Sicherung starten und abwarten; scheitert sie, kein Umbau. Die frische Anmeldung kommt davor (#2501). */
  const sichereVorher = async (): Promise<boolean> => {
    setSicherungFehler(null);
    if (!(await frischSichern())) return false;
    const f = await sicherungVorher();
    setSicherungFehler(f);
    return !f;
  };
  // Namenskonflikte (#1123) stehen auch in den Problemen; sie verhindern nichts, wenn oben umbenannt ist.
  const probleme = v.probleme.filter((p) => !v.namenskonflikte?.includes(p) && !ohne.includes(p));
  const pruefWarnung = pruefWarnungVon(v, warnung);
  const bestaetigen = pruefWarnung !== null && !herkunftBestaetigt;
  const gesperrt = probleme.length > 0 || n.konflikt || n.leer || (bestaetigen && !ok) || rechteFehlen || herausgeberFehlt || umbauFehlt;
  const antwort = antwortVon({
    ...n,
    neueAutos,
    ohneAuto,
    beispiele,
    mit,
    rechteOk,
    herausgeberOk,
    ok: bestaetigen && ok,
    umbau,
    umbauStand,
    ersetzen,
    typErsetzen,
    behalten,
    archivNeu: archivNeu && !!v.archivNeu,
  });
  // Ohne eigene Knöpfe (#1168): bei jeder Änderung melden – verglichen als Text, damit gleiche Antworten nicht erneut kommen.
  const gemeldet = JSON.stringify(gesperrt ? null : antwort);
  useEffect(() => {
    melde?.(JSON.parse(gemeldet) as VorschauAntwort | null);
  }, [gemeldet, melde]);
  return {
    ...n,
    neueAutos,
    ohneAuto,
    setOhneAuto,
    ersetzen,
    setErsetzen,
    typErsetzen,
    setTypErsetzen,
    behalten,
    setBehalten,
    beispiele,
    setBeispiele,
    archivNeu,
    setArchivNeu,
    mit,
    setMit,
    ok,
    setOk,
    rechteOk,
    setRechteOk,
    laeuft,
    setLaeuft,
    herausgeberOk,
    setHerausgeberOk,
    ich,
    umbau,
    umbauStand,
    setUmbauStand,
    sicherungFehler,
    sichereVorher,
    probleme,
    pruefWarnung,
    bestaetigen,
    gesperrt,
    antwort,
  };
}
export type VorschauZustand = ReturnType<typeof useVorschau>;
