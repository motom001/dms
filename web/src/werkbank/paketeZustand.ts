/**
 * Zustand der Werkbank-Seite „Pakete“ (#188): installierte Pakete, abgerufene Kataloge, Hochgeladenes (#1278, Schritt
 * 5; vorher in Pakete.tsx). Eigene Datei, weil auch die Teile der Seite (PaketeAlle.tsx, PaketeVerfuegbar.tsx) ihn
 * bekommen und Pakete.tsx diese Teile zeigt.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { neueVersionen, type KatalogPaket, type KatalogStufe } from '../../../shared/src/pakete';
import type { SelbstErstellt } from '../../../shared/src/paketerstellung';
import { usePaketRunde } from '../paket-runde';
import { paketeApi, type PaketVorschau, type Sammeldatei } from '../api/pakete';
import type { PaketeStand } from './pakete/stand';
import { nichtErlaubteAus } from './pakete/verfuegbar';

export function usePakete(offen: boolean) {
  const [stand, setStand] = useState<PaketeStand['stand']>(null);
  const [kataloge, setKataloge] = useState<PaketeStand['kataloge']>(null);
  const [upload, setUpload] = useState<{ upload: string; vorschau: PaketVorschau; datei: string } | null>(null);
  const [sammel, setSammel] = useState<{ sammeldatei: Sammeldatei; datei: string } | null>(null);
  // Zum gemeinsamen Installieren angehakt (#2486): Ids aus dem offiziellen Katalog.
  const [auswahl, setAuswahl] = useState<string[]>([]);
  // „Verfügbar“ zeigt nur die Ergänzungen dieses Pakets (#2645); gilt, bis man „Alle anzeigen“ wählt.
  const [nurZu, setNurZu] = useState<string | null>(null);
  const [stufen, setStufen] = useState<KatalogStufe[]>([]);
  const [fehler, setFehler] = useState<string>();
  const [laedt, setLaedt] = useState(false);
  // Selbst erstellte Pakete (#652) stehen unter „Installiert“ mit dem Zeichen „selbst erstellt“.
  const [selbst, setSelbst] = useState<SelbstErstellt[] | null>(null);
  const laden = useCallback(async () => {
    try {
      const [st, se] = await Promise.all([paketeApi.pakete(), paketeApi.selbstErstellt()]);
      setStand(st);
      setSelbst(se);
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (offen) void laden();
  }, [offen, laden]);
  // Nach einer Update-Runde (#2501) stimmt der Stand auch, wenn sie mit geschlossenem Fenster zu Ende ging.
  const rundeFertig = usePaketRunde()?.phase === 'fertig';
  useEffect(() => {
    if (offen && rundeFertig) void laden();
  }, [offen, rundeFertig, laden]);
  // Abgefragt werden der offizielle Katalog und die eingeschalteten weiteren Quellen (#369);
  // der Link aus der Katalog-Webseite (#191) fragt nur den offiziellen ab (alle = false).
  const abrufen = useCallback(
    async (alle = true) => {
      setLaedt(true);
      setFehler(undefined);
      try {
        const k = await paketeApi.paketKatalog(alle, alle);
        setKataloge({ liste: k.kataloge, abgerufen: k.abgerufen, sprachen: k.sprachen });
        // Von selbst installierte Zusatzsprachen (#2382) stehen gleich unter „Installiert“.
        if (k.sprachen?.installiert.length) await laden();
      } catch (e) {
        setFehler((e as Error).message);
      } finally {
        setLaedt(false);
      }
    },
    [laden],
  );
  // „Was Ablago darf“ (#2645): neu gefragt nach jedem Abruf und beim Zurückkommen auf die Seite, denn „Erlauben …“ führt
  // zur Einstellung und zurück. Ohne Antwort ist nichts markiert; der Plan prüft es vor dem Installieren ohnehin.
  useEffect(() => {
    if (!offen || !kataloge?.liste.some((k) => k.offiziell && k.katalog)) return;
    let aktuell = true;
    paketeApi.paketStufen().then(
      (x) => aktuell && setStufen(x.pakete),
      () => aktuell && setStufen([]),
    );
    return () => {
      aktuell = false;
    };
  }, [offen, kataloge]);
  const nichtErlaubt = useMemo(() => nichtErlaubteAus({ stand, kataloge }, stufen), [stand, kataloge, stufen]);
  // Neuere Versionen (#1167): aus den abgerufenen Katalogen und dem Stand der Installation abgeleitet, nicht gemerkt –
  // nach einem Update stimmt der Merker sofort, ohne erneut zu prüfen.
  // Gemerkt, solange sich beides nicht ändert (#1508): Das Ergebnis am Knopf „Nach neuen Versionen suchen“ hängt daran.
  const updates = useMemo(() => neueVersionen(stand?.installiert ?? [], kataloge?.liste ?? []), [stand, kataloge]);
  /** Katalogpaket aus einer Quelle (ohne Angabe: offizieller Katalog). */
  const paketAus = (id: string, quelle?: string): { kp: KatalogPaket; url: string; offiziell: boolean } | undefined => {
    const k = kataloge?.liste.find((x) => (quelle ? x.url === quelle : x.offiziell));
    // Umgezogen (#1084): unter der neuen Id, die die installierte unter `ersetzt` nennt.
    const kp = k?.katalog?.pakete.find((p) => p.id === id) ?? k?.katalog?.pakete.find((p) => p.ersetzt?.includes(id));
    return kp && k ? { kp, url: k.url, offiziell: k.offiziell } : undefined;
  };
  /** Hat ein Katalog ein Paket mit derselben Id wie ein selbst erstelltes (#652)? */
  const konflikt = (id: string) => !!kataloge?.liste.some((k) => k.katalog?.pakete.some((p) => p.id === id));
  return {
    stand,
    selbst,
    kataloge,
    updates,
    upload,
    setUpload,
    sammel,
    setSammel,
    auswahl,
    setAuswahl,
    nurZu,
    setNurZu,
    nichtErlaubt,
    fehler,
    laedt,
    laden,
    abrufen,
    paketAus,
    setStand,
    konflikt,
  };
}
export type PaketeZustand = ReturnType<typeof usePakete>;
