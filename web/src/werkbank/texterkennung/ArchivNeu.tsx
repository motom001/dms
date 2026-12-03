/**
 * „Archivfassungen neu erstellen“ (#1165, Werkbank → Wartung): etwa nach einem Update des Pakets für die Archivfassung
 * oder nach einem behobenen Fehler. Alle, nur vor einem Tag oder mit einer bestimmten Paketversion entstandene; vorher
 * die Anzahl, dann mit frischer Anmeldung als Auftrag mit Fortschritt, abbrechbar. Ohne Paket gesperrt, mit Grund.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Auftrag } from '../../../../shared/src/auftrag';
import { fortschrittText } from '../../../../shared/src/auftrag';
import { betriebApi } from '../../api/betrieb';
import { DatumEingabe, Feld, Knopf, KnopfLink } from '../../bausteine';
import { rueckfrage } from '../../rueckfrage';
import { t } from '../../sprache';

type Art = 'alle' | 'vor' | `version:${string}`;
const auswahlVon = (art: Art, vor: string) =>
  art === 'vor' ? (vor ? { vor } : null) : art.startsWith('version:') ? { version: art.slice(8) } : {};

export function ArchivNeu() {
  const [art, setArt] = useState<Art>('alle');
  const [vor, setVor] = useState('');
  const [stand, setStand] = useState<Awaited<ReturnType<typeof betriebApi.archivNeuAnzahl>> | null>(null);
  const [auftrag, setAuftrag] = useState<Auftrag | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const auswahl = auswahlVon(art, vor);
  const schluessel = JSON.stringify(auswahl);
  const zaehlen = useCallback(async () => {
    const a = JSON.parse(schluessel) as { vor?: string; version?: string } | null;
    if (!a) return;
    try {
      setStand(await betriebApi.archivNeuAnzahl(a));
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }, [schluessel]);
  useEffect(() => {
    void zaehlen();
  }, [zaehlen]);
  // Läuft schon einer (z. B. nach dem Neuladen der Seite)? Dann seinen Stand zeigen und verfolgen.
  useEffect(() => {
    void betriebApi.auftrag().then(
      (a) => {
        if (a?.art === 'archiv-neu') setAuftrag(a);
      },
      () => {},
    );
  }, []);
  useEffect(() => {
    if (auftrag?.status !== 'laeuft') return;
    const x = setInterval(
      () =>
        void betriebApi.auftrag().then((a) => {
          setAuftrag(a);
          if (a?.status !== 'laeuft') void zaehlen();
        }),
      1000,
    );
    return () => clearInterval(x);
  }, [auftrag?.status, zaehlen]);
  const laeuft = auftrag?.status === 'laeuft';
  const ohnePaket = stand && !stand.paket;
  async function starte() {
    if (!auswahl || !stand) return;
    setMeldung(undefined);
    const frage = {
      titel: t('volltext.archiv.neu.rueckfrage.titel'),
      text: t('volltext.archiv.neu.rueckfrage.text', { anzahl: stand.anzahl }),
      ja: t('volltext.archiv.neu.rueckfrage.ja'),
    };
    if (!(await rueckfrage(frage))) return;
    try {
      setAuftrag(await betriebApi.archivNeu(auswahl));
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  async function abbrechen() {
    if (!auftrag) return;
    try {
      setAuftrag(await betriebApi.auftragAbbrechen(auftrag.id));
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  return (
    <section className="blatt" id="archivfassungen">
      <h2 className="h3">{t('volltext.archiv.neu.titel')}</h2>
      <p className="leise">{t('volltext.archiv.neu.text')}</p>
      {ohnePaket ? (
        <div className="hinweis warn hinweiszeile" role="status">
          <p>{t('volltext.archiv.neu.ohne-paket')}</p>
          <KnopfLink to="/werkbank/pakete">{t('volltext.archiv.neu.zu-paketen')}</KnopfLink>
        </div>
      ) : (
        <Auswahl art={art} setArt={setArt} vor={vor} setVor={setVor} stand={stand} laeuft={laeuft} mitAnzahl={!!auswahl} />
      )}
      <Stand auftrag={auftrag} meldung={meldung} />
      <div className="knoepfe">
        <Knopf gesperrt={laeuft || !!ohnePaket || !auswahl || !stand?.anzahl} onClick={starte}>
          {t('volltext.archiv.neu.knopf')}
        </Knopf>
        {laeuft && (
          <Knopf
            art="gefahr"
            symbol="verboten"
            laeuft={auftrag.abgebrochen}
            laeuftText={t('volltext.neu.laeuft')}
            onClick={abbrechen}
            rueckfrage={{
              titel: t('volltext.neu.abbrechen.frage'),
              text: t('volltext.archiv.neu.abbrechen-text'),
              ja: t('volltext.neu.abbrechen.ja'),
            }}>
            {t('volltext.neu.abbrechen')}
          </Knopf>
        )}
      </div>
    </section>
  );
}

type Zaehlung = Awaited<ReturnType<typeof betriebApi.archivNeuAnzahl>>;

/** Welche Archivfassungen: alle, vor einem Tag oder mit einer Paketversion – darunter, wie viele passen. */
function Auswahl(p: {
  art: Art;
  setArt(a: Art): void;
  vor: string;
  setVor(v: string): void;
  stand: Zaehlung | null;
  laeuft: boolean;
  mitAnzahl: boolean;
}) {
  const paket = p.stand?.paket;
  return (
    <>
      <div className="filterraster">
        <Feld beschriftung={t('volltext.archiv.neu.welche')}>
          <select value={p.art} disabled={p.laeuft} onChange={(e) => p.setArt(e.target.value as Art)}>
            <option value="alle">{t('volltext.archiv.neu.alle')}</option>
            <option value="vor">{t('volltext.archiv.neu.vor')}</option>
            {paket &&
              p.stand!.versionen.map((v) => (
                <option key={v} value={`version:${v}`}>
                  {t('volltext.archiv.neu.version', { paket: paket.name, version: v })}
                </option>
              ))}
          </select>
        </Feld>
        {p.art === 'vor' && (
          <Feld beschriftung={t('volltext.archiv.neu.vor-tag')}>
            <DatumEingabe wert={p.vor} setze={p.setVor} disabled={p.laeuft} />
          </Feld>
        )}
      </div>
      {p.mitAnzahl && p.stand && !p.laeuft && (
        <p className="leise" role="status">
          {p.stand.anzahl ? t('volltext.archiv.neu.anzahl', { anzahl: p.stand.anzahl }) : t('volltext.neu.nichts')}
        </p>
      )}
    </>
  );
}

/** Fortschritt, Ergebnis, Fehler und Meldung des Auftrags. */
function Stand({ auftrag, meldung }: { auftrag: Auftrag | null; meldung?: { art: 'gut' | 'schlecht'; text: string } }) {
  const e = auftrag?.status === 'fertig' ? (auftrag.ergebnis as { dokumente: number; gemeldet: number; abgebrochen: boolean }) : null;
  return (
    <>
      {auftrag?.status === 'laeuft' && (
        <p className="leise" role="status">
          {fortschrittText(auftrag, t('volltext.archiv.neu.einheit'))}
        </p>
      )}
      {e && (
        <p className="gutertext" role="status">
          {t(e.abgebrochen ? 'volltext.archiv.neu.abgebrochen' : 'volltext.archiv.neu.fertig', {
            gemeldet: e.gemeldet,
            dokumente: e.dokumente,
          })}
        </p>
      )}
      {auftrag?.status === 'fehler' && <p className="fehlertext">{auftrag.fehler}</p>}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
    </>
  );
}
