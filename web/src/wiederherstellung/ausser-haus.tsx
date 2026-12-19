import { useEffect, useRef, useState } from 'react';
import type { EinstellungFeld } from '../../../shared/src/paketeinstellungen';
import { anfrage } from '../api/anfrage';
import { FeldGruppe, Knopf } from '../bausteine';
import { t } from '../sprache';
import { Eingabe } from '../werkbank/paket-einstellungen/eingabe';
import { zeit, type Wiederherstellung } from './teile';

/**
 * Aus einem Ziel außer Haus holen (#2270): Auf dem frischen System eine Sicherung direkt von WebDAV oder S3 holen –
 * für Hoster ohne Zugriff aufs Volume. Ablago installiert dafür das offizielle Sicherungsziel-Paket aus dem signierten
 * Katalog (nur vorübergehend), die Person trägt Adresse und Zugang ein, wählt eine Sicherung, Ablago holt sie in den
 * Sicherungsordner (Größe und SHA-256 geprüft) – danach geht es weiter wie mit jeder lokalen Sicherung.
 */
interface ZielAuswahl {
  id: string;
  name: string;
  version: string | null;
  rechte: string[];
  fehler?: string;
}
interface ZielVorbereitet {
  id: string;
  name: string;
  version: string;
  felder: EinstellungFeld[];
  werte: Record<string, unknown>;
}
interface ZielSicherung {
  name: string;
  groesse: number | null;
  beginn: string | null;
  holbar: boolean;
  grund?: string;
}
interface HolLauf {
  status: 'laeuft' | 'fertig' | 'fehler';
  schritt: string;
  bytes: number;
  gesamt: number;
  fehler?: string;
}

export const zielApi = {
  auswahl: () => anfrage<{ ziele: ZielAuswahl[] }>('GET', '/api/wiederherstellung/ziel'),
  vorbereiten: (paket: string) => anfrage<ZielVorbereitet>('POST', '/api/wiederherstellung/ziel/vorbereiten', { paket }),
  auflisten: (paket: string, werte?: Record<string, unknown>) =>
    anfrage<{ ziel: string | null; sicherungen: ZielSicherung[] }>('POST', '/api/wiederherstellung/ziel/auflisten', { paket, werte }),
  holen: (paket: string, name: string) => anfrage<HolLauf>('POST', '/api/wiederherstellung/ziel/holen', { paket, name }),
  lauf: () => anfrage<HolLauf | null>('GET', '/api/wiederherstellung/ziel/lauf'),
  verwerfen: () => anfrage<{ entfernt: string[] }>('POST', '/api/wiederherstellung/ziel/verwerfen'),
};

const AUSWAHL = { typen: [], benutzer: [], rollen: [], sichten: [], adresseHinweis: undefined as string | undefined };
const mb = (b: number | null) => (b === null ? '' : `${(b / 1024 / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 })} MB`);

export function AusserHausHolen({ w }: { w: Wiederherstellung }) {
  const [offen, setOffen] = useState(false);
  const [ziele, setZiele] = useState<ZielAuswahl[] | null>(null);
  const [wahl, setWahl] = useState<string | null>(null);
  const [ziel, setZiel] = useState<ZielVorbereitet | null>(null);
  const [werte, setWerte] = useState<Record<string, unknown>>({});
  const [liste, setListe] = useState<{ ziel: string | null; sicherungen: ZielSicherung[] } | null>(null);
  const [sicherung, setSicherung] = useState<string | null>(null);
  const [lauf, setLauf] = useState<HolLauf | null>(null);
  const [fehler, setFehler] = useState<string>();
  const uhr = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => void (uhr.current && clearInterval(uhr.current)), []);

  const versuche = async (f: () => Promise<void>) => {
    setFehler(undefined);
    try {
      await f();
    } catch (e) {
      setFehler((e as Error).message);
    }
  };
  const oeffnen = () =>
    versuche(async () => {
      setOffen(true);
      setZiele((await zielApi.auswahl()).ziele);
    });
  const abbrechen = () =>
    versuche(async () => {
      if (uhr.current) clearInterval(uhr.current);
      if (ziel) await zielApi.verwerfen();
      setOffen(false);
      setZiel(null);
      setWahl(null);
      setListe(null);
      setSicherung(null);
      setLauf(null);
    });
  const vorbereiten = () =>
    versuche(async () => {
      const z = await zielApi.vorbereiten(wahl!);
      setZiel(z);
      setWerte(z.werte);
    });
  const auflisten = () =>
    versuche(async () => {
      setListe(await zielApi.auflisten(ziel!.id, werte));
    });
  const holen = () =>
    versuche(async () => {
      const name = sicherung!;
      setLauf(await zielApi.holen(ziel!.id, name));
      uhr.current = setInterval(() => {
        void zielApi.lauf().then(
          async (l) => {
            if (!l) return;
            setLauf(l);
            if (l.status === 'laeuft') return;
            if (uhr.current) clearInterval(uhr.current);
            if (l.status === 'fertig') {
              setOffen(false);
              await w.laden();
              await w.waehle(name);
            }
          },
          () => {},
        );
      }, 1000);
    });

  if (!offen)
    return (
      <div className="zeile-zwischen">
        <p className="leise klein">{t('oberflaeche.wiederherstellen.ziel.einleitung')}</p>
        <Knopf symbol="herunterladen" onClick={oeffnen}>
          {t('oberflaeche.wiederherstellen.ziel.oeffnen')}
        </Knopf>
      </div>
    );
  const holt = lauf?.status === 'laeuft';
  return (
    <section className="stapel karte-innen" aria-labelledby="ziel-ausser-haus">
      <h3 className="h3" id="ziel-ausser-haus">
        {t('oberflaeche.wiederherstellen.ziel.titel')}
      </h3>
      {fehler && (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      )}
      {!ziel && (
        <>
          <p className="leise klein">{t('oberflaeche.wiederherstellen.ziel.paket-hinweis')}</p>
          {ziele === null ? (
            <p className="leise">{t('oberflaeche.wiederherstellen.lade')}</p>
          ) : (
            <FeldGruppe beschriftung={t('oberflaeche.wiederherstellen.ziel.wo')}>
              <ul className="auswahlliste">
                {ziele.map((z) => (
                  <li key={z.id}>
                    <label className="haken">
                      <input type="radio" name="ziel" disabled={!z.version} checked={wahl === z.id} onChange={() => setWahl(z.id)} />
                      <span>
                        <strong>{z.name}</strong>
                        {z.version && <span className="leise klein"> {z.version}</span>}
                        {z.fehler && <span className="leise klein"> – {z.fehler}</span>}
                      </span>
                    </label>
                    {wahl === z.id && z.rechte.length > 0 && (
                      <ul className="leise klein">
                        {z.rechte.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </FeldGruppe>
          )}
          <div className="knoepfe">
            <Knopf art="haupt" gesperrt={!wahl} onClick={vorbereiten} laeuftText={t('oberflaeche.wiederherstellen.ziel.installiere')}>
              {t('oberflaeche.wiederherstellen.ziel.weiter')}
            </Knopf>
            <Knopf onClick={abbrechen}>{t('oberflaeche.wiederherstellen.ziel.abbrechen')}</Knopf>
          </div>
        </>
      )}
      {ziel && !liste && (
        <>
          <p className="leise klein">{t('oberflaeche.wiederherstellen.ziel.zugang-hinweis', { name: ziel.name })}</p>
          {ziel.felder.map((f) => (
            <div key={f.schluessel}>
              <Eingabe
                f={f}
                wert={werte[f.schluessel]}
                auswahl={{ ...AUSWAHL, adresseHinweis: t('oberflaeche.wiederherstellen.ziel.adresse') }}
                id={`wz-${f.schluessel}`}
                setze={(v) => setWerte((x) => ({ ...x, [f.schluessel]: v }))}
              />
            </div>
          ))}
          <div className="knoepfe">
            <Knopf art="haupt" onClick={auflisten} laeuftText={t('oberflaeche.wiederherstellen.ziel.frage-ziel')}>
              {t('oberflaeche.wiederherstellen.ziel.anzeigen')}
            </Knopf>
            <Knopf onClick={abbrechen}>{t('oberflaeche.wiederherstellen.ziel.abbrechen')}</Knopf>
          </div>
        </>
      )}
      {ziel && liste && (
        <>
          {liste.ziel && <p className="leise klein mono">{liste.ziel}</p>}
          {!liste.sicherungen.length ? (
            <p className="leise">{t('oberflaeche.wiederherstellen.ziel.leer')}</p>
          ) : (
            <FeldGruppe beschriftung={t('oberflaeche.wiederherstellen.sicherung-waehlen')} beschriftungVerbergen>
              <ul className="auswahlliste">
                {liste.sicherungen.map((s) => (
                  <li key={s.name}>
                    <label className="haken">
                      <input
                        type="radio"
                        name="ziel-sicherung"
                        disabled={!s.holbar || holt}
                        checked={sicherung === s.name}
                        onChange={() => setSicherung(s.name)}
                      />
                      <span>
                        <strong>{s.beginn ? zeit(s.beginn) : s.name}</strong>
                        <span className="leise klein"> {[mb(s.groesse), s.grund].filter(Boolean).join(' · ')}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </FeldGruppe>
          )}
          {lauf && (
            <p className={lauf.status === 'fehler' ? 'fehlertext' : 'leise'} role="status">
              {lauf.status === 'fehler'
                ? lauf.fehler
                : t('oberflaeche.wiederherstellen.ziel.fortschritt', {
                    schritt: lauf.schritt,
                    bytes: mb(lauf.bytes),
                    gesamt: mb(lauf.gesamt),
                  })}
            </p>
          )}
          <div className="knoepfe">
            <Knopf
              art="haupt"
              gesperrt={!sicherung || holt}
              laeuft={holt}
              onClick={holen}
              laeuftText={t('oberflaeche.wiederherstellen.ziel.hole')}>
              {t('oberflaeche.wiederherstellen.ziel.holen')}
            </Knopf>
            <Knopf gesperrt={holt} onClick={() => setListe(null)}>
              {t('oberflaeche.wiederherstellen.ziel.zugang-aendern')}
            </Knopf>
            <Knopf gesperrt={holt} onClick={abbrechen}>
              {t('oberflaeche.wiederherstellen.ziel.abbrechen')}
            </Knopf>
          </div>
        </>
      )}
    </section>
  );
}
