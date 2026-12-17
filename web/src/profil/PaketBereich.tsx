import { useEffect, useState } from 'react';
import { abschnittsfelder, EINTRAG_ID, listen, type EinstellungFeld, type GeheimStand } from '../../../shared/src/paketeinstellungen';
import type { BenutzerPaket } from '../../../shared/src/benutzereinstellungen';
import { Knopf, type KnopfErgebnis } from '../bausteine';
import { ApiFehler } from '../api/anfrage';
import { paketeApi } from '../api/pakete';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { t } from '../sprache';
import { Block, type Werte } from '../werkbank/paket-einstellungen/block';
import { zeit } from '../werkbank/PaketEinstellungen';

/**
 * Mein Konto → Schnittstellen → Bereich eines Pakets (#2163): Einstellungen, die jeder Benutzer für sich einträgt –
 * etwa die Zugangsdaten zum eigenen Kalender. Formular wie die Paket-Einstellungen der Werkbank (dieselben Blöcke),
 * Geheimnisse sieht man nach dem Speichern nie wieder. Dazu die Aktionen des Pakets (z. B. „Verbindung prüfen“), der
 * Stand des letzten Laufs und „Trennen“.
 */

/** Gespeicherte Werte → Formular: Geheimnisse als „behalten“, wenn gesetzt. */
function zumFormular(s: BenutzerPaket): Werte {
  const g = (f: EinstellungFeld, v: unknown) => (f.typ === 'geheim' ? ((v as GeheimStand)?.gesetzt ? { behalten: true } : null) : v);
  const w: Werte = {};
  for (const f of abschnittsfelder(s.beschreibung)) w[f.schluessel] = g(f, s.werte[f.schluessel]);
  for (const l of listen(s.beschreibung))
    w[l.schluessel] = ((s.werte[l.schluessel] as Werte[]) ?? []).map((e) =>
      Object.fromEntries([[EINTRAG_ID, e[EINTRAG_ID]], ...l.felder.map((f) => [f.schluessel, g(f, e[f.schluessel])])]),
    );
  return w;
}

/** Je Benutzer gibt es keine Verweise (Mappentyp, Benutzer, Rolle, Ansicht) und keine Feldarten des Kerns. */
/** Keine Verweise je Benutzer; am Adressfeld der Hinweis für Mein Konto (#2164) – in der Sprache beim Zeichnen. */
const keineAuswahl = () => ({ typen: [], benutzer: [], rollen: [], sichten: [], adresseHinweis: t('profil.paketbereich.adresse-hinweis') });

type Meldung = { art: 'gut' | 'schlecht'; text: string };

export function PaketBereich({ anfang, geaendert }: { anfang: BenutzerPaket; geaendert?: (s: BenutzerPaket) => void }) {
  const id = anfang.paket.id;
  const [stand, setStand] = useState(anfang);
  const [werte, setWerte] = useState<Werte>(() => zumFormular(anfang));
  const [fehler, setFehler] = useState<Record<string, string>>({});
  const [meldung, setMeldung] = useState<Meldung>();
  const [laeuft, setLaeuft] = useState(false);
  const [runde, setRunde] = useState(0);
  const gespeichert = zumFormular(stand);
  const ent = useEntwurf(gespeichert, werte, {
    zuruecksetzen: () => {
      setWerte(zumFormular(stand));
      setFehler({});
      setMeldung(undefined);
      setRunde((r) => r + 1);
    },
  });
  useEffect(() => {
    setStand(anfang);
    setWerte(zumFormular(anfang));
    // Nur bei einem anderen Paket neu beginnen; der Stand kommt danach aus den eigenen Antworten.
  }, [anfang.paket.id]); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim Wechsel des Pakets
  const uebernimm = (s: BenutzerPaket) => {
    setStand(s);
    setWerte(zumFormular(s));
    geaendert?.(s);
  };

  async function speichern() {
    setLaeuft(true);
    setMeldung(undefined);
    setFehler({});
    try {
      uebernimm(await paketeApi.meinPaketSpeichern(id, werte));
      setMeldung({ art: 'gut', text: t('profil.paketbereich.gespeichert') });
    } catch (e) {
      const ff = e instanceof ApiFehler ? (e.details as { felderFehler?: Record<string, string> } | undefined)?.felderFehler : undefined;
      if (ff) setFehler(ff);
      setMeldung({ art: 'schlecht', text: (e as Error).message });
    } finally {
      setLaeuft(false);
    }
  }

  async function aktion(schluessel: string): Promise<KnopfErgebnis> {
    const r = await paketeApi.meinePaketAktion(id, schluessel);
    setStand(r.stand);
    geaendert?.(r.stand);
    return { art: r.ok ? 'gut' : 'schlecht', text: r.text };
  }

  const kern = { paket: { id, name: stand.paket.name }, d: {} };
  return (
    <div className="stapel paketeinstellungen" onKeyDown={ent.tasten}>
      <p className="leise">{t('profil.paketbereich.von-paket', { paket: stand.paket.name })}</p>
      {stand.bereich.hilfe && <p>{stand.bereich.hilfe}</p>}
      <p className="leise klein">{t('profil.paketbereich.nur-du')}</p>
      {stand.fehlend.length > 0 && stand.verbunden && (
        <div className="hinweis warn" role="status">
          <p>{t('profil.paketbereich.fehlt', { fehlend: stand.fehlend.join(', ') })}</p>
        </div>
      )}
      {meldung && (
        <div className={`hinweis ${meldung.art}`} role="status">
          <p>{meldung.text}</p>
        </div>
      )}
      {stand.beschreibung.bloecke.map((blk, i) => (
        <Block key={`${runde}-${i}`} blk={blk} werte={werte} setze={setWerte} fehler={fehler} auswahl={keineAuswahl()} kern={kern} />
      ))}
      <Speicherleiste
        ent={ent}
        gegenstand={t('profil.paketbereich.einstellungen')}
        sendet={laeuft}
        speichern={() => void speichern()}
        {...(stand.verbunden
          ? {
              loeschen: {
                text: t('profil.paketbereich.trennen'),
                rueckfrage: {
                  titel: t('profil.paketbereich.trennen-frage', { name: stand.bereich.name }),
                  text: t('profil.paketbereich.trennen-text'),
                  ja: t('profil.paketbereich.trennen'),
                },
                onClick: async () => {
                  uebernimm(await paketeApi.meinPaketTrennen(id));
                  setMeldung({ art: 'gut', text: t('profil.paketbereich.getrennt') });
                },
              },
            }
          : {})}
      />
      {stand.verbunden && stand.beschreibung.aktionen.length > 0 && (
        <section className="blatt">
          <h2 className="h3">{t('profil.paketbereich.aktionen')}</h2>
          {!stand.laeufer && <p className="leise klein">{t('werkbank.paketeinstellungen.pakete-mit-code-laufen')}</p>}
          <div className="knoepfe">
            {stand.beschreibung.aktionen.map((a) => (
              <Knopf key={a.schluessel} gesperrt={laeuft || ent.geaendert} title={a.hilfe} onClick={() => aktion(a.schluessel)}>
                {a.name}
              </Knopf>
            ))}
          </div>
        </section>
      )}
      {stand.stand && (
        <p className={`klein ${stand.stand.ok ? 'leise' : 'schlecht'}`} role="status">
          {t(stand.stand.ok ? 'profil.paketbereich.stand-gut' : 'profil.paketbereich.stand-fehler', {
            zeit: zeit(stand.stand.zeit),
            text: stand.stand.text,
          })}
        </p>
      )}
    </div>
  );
}
