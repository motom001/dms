import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Dokument, type Mappentyp } from '../../../../shared/src/model';
import { nurHauptdokumente } from '../../../../shared/src/anlagen';
import { istTeiltyp } from '../../../../shared/src/teile';
import type { Stammdatenhinweis } from '../../../../shared/src/erkennung';
import { mappenApi, type Bezuege, type MappeDetails } from '../../api/mappen';
import { useDaten } from '../../daten';
import type { MappenVorschlag, Ziel } from '../WohinGehoert';
import { DOKS_MAX } from './hilfen';
import { ausVorrat, bereiteVor, folgender, gemerkteReihe, merkeReihe, schluessel } from './vorausladen';

/** „Wohin gehört das?“ (#1217): Neue Mappe · Vorhandene Mappe · Nur erledigen – mit der gewählten vorhandenen Mappe. */
export function useWohin(details: MappeDetails, post: boolean, erkennKey: string) {
  const d = useDaten();
  const m = details.mappe;
  const [ziel, setZiel] = useState<Ziel>('neu');
  const [vorhandenId, setVorhandenId] = useState('');
  const [bekannt, setBekannt] = useState<Bezuege>({});
  const merke = useCallback((id: string, b: { titel: string; typId: string }) => setBekannt((x) => ({ ...x, [id]: b })), []);
  // Vorhandene Mappen aller Typen, in die die Dokumente passen – ohne Post, Systemtypen und Teile.
  const mappenZiele = useMemo(
    () =>
      d.typen.filter((x) => !x.system && !istTeiltyp(x) && (!details.dokumente.length || x.register.some((r) => r.art === 'dokumente'))),
    [d.typen, details.dokumente.length],
  );
  const mappenVorschlaege = useMappenVorschlaege(post ? erkennKey : '', mappenZiele, m.id);
  const [stammdaten, setStammdaten] = useStammdatenZiel(post ? erkennKey : '', vorhandenId);
  const vorhandenZiel =
    vorhandenId && bekannt[vorhandenId] ? { id: vorhandenId, typId: bekannt[vorhandenId].typId, titel: bekannt[vorhandenId].titel } : null;
  /** „Stattdessen dorthin legen“ (#938): wählt „Vorhandene Mappe“ mit dieser Mappe – gelegt wird erst mit dem Hauptknopf. */
  const dorthin = (x: { id: string; typId: string; titel: string }) => {
    merke(x.id, x);
    setVorhandenId(x.id);
    setZiel('vorhanden');
  };
  return {
    ziel,
    setZiel,
    vorhandenId,
    setVorhandenId,
    bekannt,
    merke,
    mappenZiele,
    mappenVorschlaege,
    vorhandenZiel,
    dorthin,
    stammdaten,
    setStammdaten,
  };
}

/**
 * Wiedergefundene Mappen für „Vorhandene Mappe“ (#1217): derselbe Abgleich, den das automatische Zuordnen nutzt (Absender,
 * Vertrags- oder Kundennummer im Brief) – die besten drei in Typen, in die die Dokumente passen, ohne eigene Organisation
 * und Personen des Haushalts. null: lädt noch.
 */
function useMappenVorschlaege(erkennKey: string, ziele: Mappentyp[], postId: string): MappenVorschlag[] | null {
  const [liste, setListe] = useState<MappenVorschlag[] | null>(null);
  const zieleKey = ziele.map((x) => x.id).join(',');
  useEffect(() => {
    if (!erkennKey) {
      setListe([]);
      return;
    }
    let aktuell = true;
    setListe(null);
    const erlaubt = new Set(zieleKey.split(','));
    ausVorrat(schluessel.abgleich('', erkennKey), () => mappenApi.abgleich({ dokumente: erkennKey.split(',') })).then(
      (r) => {
        if (!aktuell) return;
        const eigene = new Set(r.eigene ?? []);
        setListe(
          r.treffer
            .filter((x) => x.mappeId !== postId && erlaubt.has(x.typId) && !eigene.has(x.mappeId))
            .slice(0, 3)
            .map((x) => ({ id: x.mappeId, typId: x.typId, titel: r.bezuege[x.mappeId]?.titel ?? '' })),
        );
      },
      () => aktuell && setListe([]),
    );
    return () => {
      aktuell = false;
    };
  }, [erkennKey, zieleKey, postId]);
  return liste;
}

/**
 * Stammdatenabgleich beim schnellen Zuordnen (#2176): Sobald eine vorhandene Mappe gewählt ist, gleicht Ablago die Post
 * mit ihr und ihren verknüpften Mappen ab (wie #1555 bei „Aus Dokument ausfüllen“). Nur ein Hinweis – das Zuordnen wartet
 * nicht darauf; scheitert der Abgleich, bleibt es still.
 */
function useStammdatenZiel(erkennKey: string, zielId: string) {
  const [liste, setListe] = useState<Stammdatenhinweis[]>([]);
  useEffect(() => {
    setListe([]);
    if (!erkennKey || !zielId) return;
    let aktuell = true;
    mappenApi.stammdaten(zielId, erkennKey.split(',')).then(
      (r) => aktuell && setListe(r),
      () => {},
    );
    return () => {
      aktuell = false;
    };
  }, [erkennKey, zielId]);
  return [liste, setListe] as const;
}

/** „Passt eher zu …“ je Folgedokument: ein anderer Typ (Name im Text) oder eine andere wiedergefundene Mappe. */
export type Folge = Record<string, { typId?: string; mappe?: { id: string; typId: string; titel: string } }>;

/**
 * „Passt eher zu …“: Folgedokumente, deren Name im Text (Überschrift) zu einem anderen Typ passt oder deren beste
 * wiedergefundene Mappe eine andere ist als beim ersten Dokument.
 */
export function useFolge(post: boolean, doks: Dokument[], dokKey: string, zielId: string | null, ziele: Mappentyp[]) {
  const [folge, setFolge] = useState<Folge>({});
  useEffect(() => {
    if (!post || doks.length < 2) {
      setFolge({});
      return;
    }
    let aktuell = true;
    const mitT = nurHauptdokumente(doks)
      .filter((x) => x.ocr?.stand === 'fertig')
      .slice(0, DOKS_MAX);
    void Promise.allSettled(mitT.map((x) => mappenApi.abgleich({ dokumente: [x.id] }))).then((rs) => {
      if (!aktuell) return;
      const je = new Map(mitT.map((x, i) => [x.id, rs[i].status === 'fulfilled' ? rs[i].value : null]));
      const erster = je.get(doks[0].id);
      const besterVon = (r: typeof erster) => r?.treffer.find((x) => !x.unsicher);
      const e1 = besterVon(erster);
      const n: typeof folge = {};
      for (const x of doks.slice(1)) {
        if (x.anlageZu) continue;
        const r = je.get(x.id);
        if (!r) continue;
        const typId = r.typ?.typId && r.typ.typId !== zielId && ziele.some((z) => z.id === r.typ!.typId) ? r.typ.typId : undefined;
        const b = besterVon(r);
        const mappe =
          b && e1 && b.mappeId !== e1.mappeId ? { id: b.mappeId, typId: b.typId, titel: r.bezuege[b.mappeId]?.titel ?? '' } : undefined;
        if (typId || mappe) n[x.id] = { typId, mappe };
      }
      setFolge(n);
    });
    return () => {
      aktuell = false;
    };
  }, [post, dokKey, zielId]); // eslint-disable-line react-hooks/exhaustive-deps -- Folge nur bei anderer Post, anderen Dokumenten oder anderem Ziel neu bestimmen
  return folge;
}

/** Post: Zähler „Post 1 von N“ – die Reihe in „Neue Post“ und die Stelle dieser Post darin. */
export function useReihe(post: boolean, postId: string) {
  const d = useDaten();
  const np = d.zaehler.neuePost;
  // Neue Post kommt herein (#1668): mit der Zahl links ändert sich auch „Post 1 von n“.
  const zahl = np ? d.zaehler.sichten?.[np] : undefined;
  // Beim Weiterklicken gleich die bekannte Reihe (#2348), bis sie neu geladen ist.
  const [reihe, setReihe] = useState<string[] | null>(() => gemerkteReihe(np));
  useEffect(() => {
    if (!post || !np) return;
    let aktuell = true;
    mappenApi.seite(np, 0, 200).then(
      (s) => {
        if (!aktuell) return;
        const ids = s.mappen.filter((x) => !x.verborgen).map((x) => x.id);
        merkeReihe(np, ids);
        // Dieselbe Reihe: nichts neu aufbauen.
        setReihe((alt) => (alt?.join() === ids.join() ? alt : ids));
      },
      () => {},
    );
    return () => {
      aktuell = false;
    };
  }, [post, np, d.stand, zahl]);
  return { reihe, np, pos: reihe ? reihe.indexOf(postId) : -1 };
}

/** Der offene Brief geht vor: Kommt seine Erkennung nicht, beginnt das Vorausladen nach dieser Zeit trotzdem. */
const SPAETESTENS_MS = 2_000;

/** Sobald der offene Brief fertig ist (`fertig`): den nächsten laden und den übernächsten vorrechnen lassen (#2348). */
export function useVorausladen(ids: string[] | null, id: string, fertig: boolean, typen: Mappentyp[]) {
  const naechster = ids ? folgender(ids, id) : undefined;
  const danach = ids && naechster ? folgender(ids, naechster) : undefined;
  useEffect(() => {
    if (!naechster) return;
    const uhr = setTimeout(() => void bereiteVor(naechster, danach === id ? undefined : danach, typen), fertig ? 0 : SPAETESTENS_MS);
    return () => clearTimeout(uhr);
  }, [naechster, danach, id, fertig, typen]);
}
