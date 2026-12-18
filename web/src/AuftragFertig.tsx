import { useEffect, useRef } from 'react';
import { ApiFehler, stilleAnfrage } from './api/anfrage';
import type { Auftrag } from '../../shared/src/auftrag';
import type { SicherungsLauf } from './api/betrieb';
import { Knopf, KnopfLink } from './bausteine';
import { Symbol } from './Symbol';
import { t } from './sprache';
import {
  aufSeite,
  auftragStand,
  beende,
  besucht,
  dauerMs,
  meldungstext,
  schliesse,
  useAuftragFertig,
  verwerfe,
  type Fertig,
  type Wache,
} from './auftrag-fertig';

/** Takt der Nachfrage, solange ein Auftrag läuft. Im Hintergrund-Tab bremst der Browser selbst (bis einmal je Minute). */
const NACHFRAGE_MS = 4000;
/** So lange steht „Fertig: …“, nachdem man sie sehen konnte (Tab sichtbar). Fehlschläge bleiben stehen. */
const ZEILE_MS = 12_000;

/** Wie es um einen Auftrag steht: läuft noch, ist zu Ende, oder nicht mehr zu verfolgen. */
type Ergebnis = { laeuft: true } | { weg: true } | { gut: boolean; fehler?: string; dauerMs: number };

async function frage(w: Wache): Promise<Ergebnis> {
  if (w.quelle === 'sicherung') {
    const l = await stilleAnfrage<SicherungsLauf | null>('/api/werkbank/sicherung/lauf');
    if (!l || l.gestartet !== w.id) return { weg: true };
    if (l.status === 'laeuft') return { laeuft: true };
    return { gut: l.status === 'fertig', fehler: l.fehler, dauerMs: dauerMs(l.gestartet, l.beendet) };
  }
  // Es läuft immer nur ein Auftrag; steht ein anderer da, ist unserer längst zu Ende – ohne dass wir wissen, wie.
  const a = await stilleAnfrage<Auftrag | null>('/api/werkbank/auftrag');
  if (!a || a.id !== w.id || a.abgebrochen) return { weg: true };
  if (a.status === 'laeuft') return { laeuft: true };
  return { gut: a.status === 'fertig', fehler: a.fehler, dauerMs: dauerMs(a.gestartet, a.beendet) };
}

/**
 * Wartet auf das Ende der angestoßenen Aufträge (#2181) und meldet es: Zeile und Markierung über den Stand, die
 * Benachrichtigung des Browsers hier – nur mit `browserMeldung` (Schalter dieses Geräts) und nur im Hintergrund-Tab.
 * Ohne Zugriff (Verwaltungsmodus beendet, abgemeldet) hört das Warten still auf.
 */
export function useAuftragWache({ pfad, browserMeldung, marke }: { pfad: string; browserMeldung: boolean; marke: string }) {
  const { wachen } = useAuftragFertig();
  const ort = useRef({ pfad, browserMeldung, marke });
  ort.current = { pfad, browserMeldung, marke };
  const laeuft = wachen.length > 0;
  useEffect(() => besucht(pfad), [pfad]);
  useEffect(() => {
    if (!laeuft) return;
    let aus = false;
    const runde = async () => {
      for (const w of auftragStand().wachen) {
        let e: Ergebnis;
        try {
          e = await frage(w);
        } catch (f) {
          // Nicht erreichbar: im nächsten Takt wieder. Kein Recht oder abgemeldet: nicht mehr warten.
          if (f instanceof ApiFehler && f.status >= 400 && f.status < 500) verwerfe(w);
          continue;
        }
        if (aus || 'laeuft' in e) continue;
        if ('weg' in e) {
          verwerfe(w);
          continue;
        }
        const sichtbar = document.visibilityState !== 'hidden';
        const f = beende(w, e, sichtbar && aufSeite(ort.current.pfad, w));
        if (f && !sichtbar && ort.current.browserMeldung) melde(f, ort.current.marke);
      }
    };
    void runde();
    const uhr = setInterval(() => void runde(), NACHFRAGE_MS);
    return () => {
      aus = true;
      clearInterval(uhr);
    };
  }, [laeuft]);
}

/** Benachrichtigung des Browsers: nur, dass es fertig ist (`meldungstext`); eine neue ersetzt die vorige. */
function melde(f: Fertig, marke: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(marke, { body: meldungstext(f), tag: 'ablago-auftrag' });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    const zurueck = () => {
      if (document.visibilityState === 'hidden') return;
      n.close();
      document.removeEventListener('visibilitychange', zurueck);
    };
    document.addEventListener('visibilitychange', zurueck);
  } catch {
    // Manche Browser (Android) melden nur über einen Service Worker – dann bleiben Zeile und Punkt im Tab.
  }
}

/** Titel für die Zeile: der des Auftrags, bei der Sicherung das Wort aus dem Glossar. */
const titelVon = (f: Fertig) => (f.quelle === 'sicherung' ? t('oberflaeche.auftrag-fertig.sicherung') : f.titel);

/** Text der Zeile. */
export function zeilentext(f: Fertig): string {
  if (f.gut) return t('oberflaeche.auftrag-fertig.fertig', { titel: titelVon(f) });
  return f.fehler
    ? t('oberflaeche.auftrag-fertig.fehler', { titel: titelVon(f), fehler: f.fehler })
    : t('oberflaeche.auftrag-fertig.fehler-ohne-grund', { titel: titelVon(f) });
}

/**
 * Die leise Zeile oben (#2181): „Fertig: Vollexport · Ansehen ✕“. Erfolg verschwindet `ZEILE_MS` nachdem man sie sehen
 * konnte; ein Fehlschlag ist gelb und bleibt, bis man ihn schließt oder die Seite des Auftrags öffnet.
 */
export function AuftragFertigZeilen() {
  const zeilen = useAuftragFertig().fertig.filter((f) => f.zeile);
  if (!zeilen.length) return null;
  return (
    <div className="auftragfertig" role="status">
      {zeilen.map((f) => (
        <Zeile key={`${f.quelle}:${f.id}`} f={f} />
      ))}
    </div>
  );
}

function Zeile({ f }: { f: Fertig }) {
  useEffect(() => {
    if (!f.gut) return;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const pruefe = () => {
      clearTimeout(uhr);
      if (document.visibilityState !== 'hidden') uhr = setTimeout(() => schliesse(f), ZEILE_MS);
    };
    pruefe();
    document.addEventListener('visibilitychange', pruefe);
    return () => {
      clearTimeout(uhr);
      document.removeEventListener('visibilitychange', pruefe);
    };
  }, [f]);
  return (
    <p className={`af-zeile ${f.gut ? 'gut' : 'fehler'}`}>
      <Symbol name={f.gut ? 'haken' : 'warnung'} />
      <span className="af-text">{zeilentext(f)}</span>
      <KnopfLink to={f.pfad} groesse="klein">
        {t('oberflaeche.auftrag-fertig.ansehen')}
      </KnopfLink>
      <Knopf art="eigen" className="af-zu" nurSymbol={t('oberflaeche.auftrag-fertig.schliessen')} onClick={() => schliesse(f)}>
        <Symbol name="schliessen" />
      </Knopf>
    </p>
  );
}
