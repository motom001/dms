import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { type Mappentyp, type Pruefergebnis, type Werte } from '../../shared/src/model';
import { pruefeMitAnzeige } from '../../shared/src/anzeige';
import { teileEintragId, wirksameTypen, type Sicht } from '../../shared/src/sichten';
import { useAnsichtEintraege } from './ansicht-eintraege';
import { aufgabenApi, type EmpfaengerRolle } from './api/aufgaben';
import { kontoApi, type Person } from './api/konto';
import { beiEigenerAenderung } from './api/anfrage';
import { mappenApi } from './api/mappen';
import { werkbankApi, type Zaehler } from './api/werkbank';
import { rettungsweg, wendeAn, type Design } from './design';
import { t } from './sprache';
import { useNachladen } from './nachladen-hook';
import { useKontoOptional } from './konto-kontext';
import { vergissSichtbarkeit } from './sichtbarkeit';

/**
 * Gemeinsame Daten der Oberfläche: Mappentypen, Personen und die Zähler der Sichten.
 * Mappen selbst werden nicht mehr alle geladen, sondern seitenweise je Sicht
 * (siehe useSeiten) und einzeln beim Öffnen.
 */
interface Daten {
  typen: Mappentyp[];
  /** Verwaltete Sichten der Ablage (#38). */
  sichten: Sicht[];
  /** Eine Ansicht oder ein Eintrag einer dynamischen Ansicht (#2652). */
  sicht(id: string | undefined): Sicht | undefined;
  /** Alle Ansichten mit den Einträgen dynamischer Ansichten (#2652) – für die Ablage; mit `id` ist dieser Eintrag immer dabei. */
  sichtenMitEintraegen(id?: string): Sicht[];
  /** Der eine Mappentyp, den eine Sicht (samt Untersichten) zeigt – oder für eine Typ-Id dieser Typ. Sonst undefined. */
  typDerSicht(id: string | undefined): Mappentyp | undefined;
  zaehler: Zaehler;
  /**
   * Sind die Zahlen der Ansichten da (#512)? Die Ablage erscheint ohne sie (geladen), die Zahlen
   * kommen danach. Beim Neuladen bleiben die alten stehen, bis die neuen da sind.
   */
  zahlenDa: boolean;
  /**
   * Wird diese Zahl nach der eigenen Änderung gerade neu gezählt (#1878)? Dann steht statt ihrer der Platzhalter, nie die
   * alte Zahl. `typ` meint die Zahlen je Mappentyp, `sicht` die einer Ansicht, `gruppe` die einer Gruppe der Ansichtswahl.
   */
  zahlVeraltet(art: 'typ' | 'sicht' | 'gruppe', id?: string): boolean;
  geladen: boolean;
  fehler?: string;
  /** Zählt jedes Neuladen hoch; Ansichten können darauf reagieren. */
  stand: number;
  neuLaden(): Promise<void>;
  /**
   * Von selbst nachgeladen (#919): zählt hoch, wenn sich der Stand der Ablage geändert hat (`useAblageStand`). Die
   * Startseite lädt dann Termine und „Zuletzt geöffnet“ neu – anders als `stand` ohne Listen und Mappentypen.
   */
  frisch: number;
  /**
   * Leise auffrischen (#919): Zahlen der Ansichten, dazu der Baum der Ansichten und die lesbaren Personen (#888) – die
   * alten bleiben stehen, bis die neuen da sind; geändert wird nur, was sich geändert hat. Zählt `frisch` hoch.
   */
  auffrischen(): void;
  typ(id: string | undefined): Mappentyp | undefined;
  /** Anzahl Mappen eines Typs (laut Server). */
  anzahl(typId: string): number;
  /** Anzeigename eines Benutzers (für „angelegt von“). */
  person(id: string | null | undefined): string;
  /** Alle Benutzer (für Erwähnungen und Aufgaben). */
  personen: Person[];
  /** Eigene Rollen mit aktiven Mitgliedern (#2244): Aufgaben und Post können an sie gehen. Ohne solche Rollen leer. */
  rollen: EmpfaengerRolle[];
  /** Prüft Werte gegen die Definition (wie der Server; eindeutige Werte prüft nur der Server). */
  pruefe(mappentyp: Mappentyp, werte: Werte, typVon: (mappeId: string) => string | undefined): Pruefergebnis;
  /** Gehört die Mappe zu uns (#2654)? Eigene Organisationen und Personen mit einem Konto. */
  istEigen(id: string): boolean;
  /** Persönliche Einstellungen (vom Server, für alle Geräte). */
  einstellungen: Record<string, unknown>;
  setzeEinstellung(schluessel: string, wert: unknown): void;
  /** Designs der Oberfläche und welches Standard ist (#21). */
  designs: Design[];
  standardDesign: string | null;
  /** Das Design, das gerade gilt (eigene Wahl, sonst Standard). */
  meinDesign: Design | null;
  designsLaden(): Promise<void>;
  /** Gespeichertes Design aus der Antwort des Servers: gilt sofort, auch wenn das Nachladen scheitert (#2470). */
  designUebernehmen(d: Design): void;
}

const Ctx = createContext<Daten | null>(null);
/** Gleicher Inhalt? Für die kleinen Listen beim Auffrischen (Ansichten, Personen). */
const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const LEER: Zaehler = { typen: {}, eingang: 0 };
/**
 * #1878: Solange Zahlen veraltet sind, fragt die Oberfläche in wachsenden Abständen nach (0,6 s, 0,9 s, 1,35 s … höchstens
 * 10 s) – nie zurück zur alten Zahl, der Platzhalter bleibt, bis die neue da ist.
 */
const NACHFRAGE_MS = 600;
const NACHFRAGE_MAX_MS = 10_000;
const nachfrageAbstand = (n: number) => Math.min(NACHFRAGE_MAX_MS, Math.round(NACHFRAGE_MS * 1.5 ** n));
/** Mehrere Änderungen kurz hintereinander (z. B. Speichern und Historie): einmal nachfragen. */
const BUENDELN_MS = 250;

export function DatenProvider({ children }: { children: ReactNode }) {
  const [typen, setTypen] = useState<Mappentyp[]>([]);
  const [sichten, setSichten] = useState<Sicht[]>([]);
  const [zaehler, setZaehler] = useState<Zaehler>(LEER);
  const [zahlenDa, setZahlenDa] = useState(false);
  const zahlenNr = useRef(0);
  const [personen, setPersonen] = useState<Person[]>([]);
  const [rollen, setRollen] = useState<EmpfaengerRolle[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const [stand, setStand] = useState(0);
  const [frisch, setFrisch] = useState(0);
  const [einstellungen, setEinstellungen] = useState<Record<string, unknown>>({});
  const setzeEinstellung = useCallback((k: string, w: unknown) => {
    setEinstellungen((e) => {
      const n = { ...e };
      if (w === null) delete n[k];
      else n[k] = w;
      return n;
    });
    void kontoApi.einstellungSetzen(k, w).catch(() => {});
  }, []);
  useEffect(() => {
    kontoApi
      .einstellungen()
      .then(setEinstellungen)
      .catch(() => {});
  }, []);
  const [designs, setDesigns] = useState<{ designs: Design[]; standard: string | null }>({ designs: [], standard: null });
  const designsLaden = useCallback(async () => {
    try {
      setDesigns(await werkbankApi.designs());
    } catch {
      /* altes bleibt */
    }
  }, []);
  const designUebernehmen = useCallback(
    (x: Design) => setDesigns((s) => ({ ...s, designs: s.designs.map((y) => (y.id === x.id ? x : y)) })),
    [],
  );
  useEffect(() => {
    void designsLaden();
  }, [designsLaden]);
  // Eigenes Design, sonst Standard; gelöschte Designs fallen auf den Standard zurück.
  const rettung = rettungsweg();
  const gewaehlt = rettung ? null : (einstellungen.design as string | undefined);
  const meinDesign = designs.designs.find((x) => x.id === gewaehlt) ?? designs.designs.find((x) => x.id === designs.standard) ?? null;
  useEffect(() => {
    if (meinDesign) wendeAn(meinDesign, !rettung);
  }, [meinDesign, rettung]);

  const neuLaden = useCallback(async () => {
    // Was „nicht sichtbar“ oder „gelöscht“ ist (#888), gilt nach dem Neuladen neu.
    vergissSichtbarkeit();
    // Zahlen der Ansichten nicht abwarten (#512): Sie kommen nach; nur die jüngste Antwort zählt.
    const nr = ++zahlenNr.current;
    const zahlen = werkbankApi.sichten().then((z) => {
      if (nr === zahlenNr.current) {
        setZaehler(z);
        setZahlenDa(true);
      }
    });
    zahlen.catch(() => {});
    try {
      const [eintrag, r, p, s, ro] = await Promise.all([
        werkbankApi.typen(),
        werkbankApi.sichtenRahmen(),
        kontoApi.personen(),
        werkbankApi.sichtDefinitionen(),
        aufgabenApi.rollen().catch(() => []),
      ]);
      // Unveränderte Mappentypen behalten ihr Objekt (#2348): Sonst erkennt die offene Post nach jedem Neuladen alles neu.
      setTypen((alt) => (gleich(alt, eintrag) ? alt : eintrag));
      setZaehler((z) => ({ ...z, ...r }));
      setPersonen(p);
      setRollen(ro);
      setSichten(s);
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    } finally {
      setGeladen(true);
      setStand((s) => s + 1);
    }
  }, []);
  useEffect(() => {
    void neuLaden();
  }, [neuLaden]);
  // Verwaltungsmodus begonnen oder beendet (#888): Mit der Rolle ändern sich Baum, Mappentypen und lesbare Personen –
  // alles neu holen, ohne dass jemand die Seite neu laden muss. Nicht beim ersten Aufbau (das erledigt der Effekt oben).
  const rolle = useKontoOptional()?.ich.rolle;
  const alteRolle = useRef(rolle);
  useEffect(() => {
    if (alteRolle.current === rolle) return;
    alteRolle.current = rolle;
    void neuLaden();
  }, [rolle, neuLaden]);
  // Andere lesbare Personen: Was fehlt, ist vielleicht jetzt sichtbar oder gelöscht (#888) – neu fragen.
  useEffect(() => {
    vergissSichtbarkeit();
  }, [personen]);
  // #1878: Veraltete Zahlen erneut holen, bis der Server fertig gezählt hat – in wachsenden Abständen. Gleich, woher die
  // Antwort kam (auch beim Öffnen der Ablage direkt nach dem eigenen Speichern): Jede veraltete Antwort plant die nächste.
  const nachfragen = useRef(0);
  const zahlenAuffrischen = useCallback(() => {
    const nr = ++zahlenNr.current;
    werkbankApi.sichten().then(
      (z) => {
        if (nr === zahlenNr.current) setZaehler((alt) => ({ ...alt, ...z, veraltet: z.veraltet }));
      },
      // Nicht erreichbar: weiter nachfragen, solange die Zahl veraltet ist (neues Kennzeichen plant die nächste Frage).
      () => setZaehler((alt) => (alt.veraltet ? { ...alt, veraltet: { ...alt.veraltet } } : alt)),
    );
  }, []);
  const veraltet = zaehler.veraltet;
  useEffect(() => {
    if (!veraltet) {
      nachfragen.current = 0;
      return;
    }
    const uhr = setTimeout(zahlenAuffrischen, nachfrageAbstand(nachfragen.current++));
    return () => clearTimeout(uhr);
  }, [veraltet, zahlenAuffrischen]);
  // Nach jeder eigenen Änderung die Zahlen gleich nachfragen (gebündelt), nicht erst beim nächsten Stand (#919).
  useEffect(() => {
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const weg = beiEigenerAenderung(() => {
      clearTimeout(uhr);
      uhr = setTimeout(() => {
        nachfragen.current = 0;
        zahlenAuffrischen();
      }, BUENDELN_MS);
    });
    return () => {
      clearTimeout(uhr);
      weg();
    };
  }, [zahlenAuffrischen]);
  const auffrischen = useCallback(() => {
    zahlenAuffrischen();
    // Ansichten geändert (auch von anderen, #888): Baum und Personen hängen an Rechten und Ansichten. Beides ist klein;
    // nur bei einer Änderung neu setzen, sonst baut nichts neu auf.
    werkbankApi.sichtDefinitionen().then(
      (s) => setSichten((alt) => (gleich(alt, s) ? alt : s)),
      () => {},
    );
    kontoApi.personen().then(
      (p) => setPersonen((alt) => (gleich(alt, p) ? alt : p)),
      () => {},
    );
    setFrisch((n) => n + 1);
  }, [zahlenAuffrischen]);

  const eintraege = useAnsichtEintraege(sichten, typen, zaehler.sichten);
  const wert = useMemo<Daten>(() => {
    const typNachId = new Map<string, Mappentyp>(typen.map((mappentyp) => [mappentyp.id, mappentyp] as const));
    const eigene = new Set(zaehler.eigene);
    return {
      typen,
      sichten,
      zaehler: { ...zaehler, sichten: zaehler.sichten && { ...zaehler.sichten, ...eintraege.zahlen } },
      zahlenDa,
      zahlVeraltet: (art, id) => {
        const v = zaehler.veraltet;
        if (!v) return false;
        if (art === 'typ') return v.typen;
        // Ein Eintrag (#2652) ist so alt wie seine Ansicht.
        return !!id && (art === 'sicht' ? v.sichten : v.gruppen).includes(teileEintragId(id)?.sichtId ?? id);
      },
      sicht: eintraege.sicht,
      sichtenMitEintraegen: eintraege.mitSicht,
      typDerSicht: (id) => {
        if (!id || id === 'eingang' || id === 'favoriten') return undefined;
        if (!eintraege.sicht(id)) return typNachId.get(id);
        const w = wirksameTypen(eintraege.mitSicht(id), id, typNachId.keys());
        return w.length === 1 ? typNachId.get(w[0]) : undefined;
      },
      geladen,
      fehler,
      stand,
      neuLaden,
      frisch,
      auffrischen,
      einstellungen,
      setzeEinstellung,
      designs: designs.designs,
      standardDesign: designs.standard,
      meinDesign,
      designsLaden,
      designUebernehmen,
      typ: (id) => (id ? typNachId.get(id) : undefined),
      anzahl: (typId) => zaehler.typen[typId]?.anzahl ?? 0,
      personen,
      rollen,
      person: (id) => (id ? (personen.find((p) => p.id === id)?.name ?? t('oberflaeche.daten.geloeschter-benutzer')) : 'unbekannt'),
      istEigen: (id) => eigene.has(id),
      // Anzeige-Bedingungen (#1033): wie der Server – was nicht zu sehen ist, ist nicht Pflicht.
      pruefe: (mappentyp, werte, typVon) =>
        pruefeMitAnzeige(mappentyp, werte, {
          typVon,
          doppelt: () => undefined,
          merkmale: zaehler.merkmale,
          eigeneOrganisation: (id) => !!zaehler.eigeneOrganisationen?.includes(id),
        }),
    };
  }, [
    typen,
    sichten,
    eintraege,
    zaehler,
    zahlenDa,
    personen,
    rollen,
    geladen,
    fehler,
    stand,
    neuLaden,
    frisch,
    auffrischen,
    einstellungen,
    setzeEinstellung,
    designs,
    meinDesign,
    designsLaden,
    designUebernehmen,
  ]);

  return <Ctx.Provider value={wert}>{children}</Ctx.Provider>;
}

/** Reicht die Daten weiter an Inhalte, die außerhalb des DatenProviders erscheinen, etwa in einer Rückfrage (#2586). */
export const DatenWeiter = ({ daten, children }: { daten: Daten; children: ReactNode }) => (
  <Ctx.Provider value={daten}>{children}</Ctx.Provider>
);

export function useDaten(): Daten {
  const d = useContext(Ctx);
  if (!d) throw new Error(t('oberflaeche.daten.datenprovider-fehlt'));
  return d;
}

/**
 * Solange die Ablage zu sehen ist (Seitenleiste mit Neue Post und Zu erledigen, Startseite): den Stand der Ablage
 * nachfragen und bei Änderung leise auffrischen (#919). Nur im sichtbaren Tab; zählt nicht als Aktivität.
 */
export function useAblageStand() {
  const d = useDaten();
  useNachladen(mappenApi.ablageStand, () => d.auffrischen());
}

const tag = (text: string) => {
  const [, m, d] = text.split('-');
  return `${d}.${m}.`;
};
/** „abwesend bis 15.11., vertreten durch Thomas“ – für Empfängerauswahl und Namen (#78). */
export function abwesenheitText(p: Person | undefined): string {
  const a = p?.abwesend;
  if (!a) return '';
  const wann = a.wirkt
    ? a.bis
      ? t('oberflaeche.daten.abwesend-bis', { tag: tag(a.bis) })
      : 'abwesend'
    : t('oberflaeche.daten.abwesend-ab', { tag: tag(a.von ?? ''), wert: a.bis ? t('oberflaeche.daten.bis', { tag: tag(a.bis) }) : '' });
  return `${wann}${a.vertreter ? `, vertreten durch ${a.vertreter}` : ''}`;
}
/** Name mit Abwesenheit, z. B. „Lena – abwesend bis 15.11., vertreten durch Jonas“. */
export const nameMitAbwesenheit = (p: Person) => (p.abwesend ? `${p.name} – ${abwesenheitText(p)}` : p.name);
