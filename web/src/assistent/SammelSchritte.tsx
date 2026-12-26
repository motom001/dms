import { useEffect, useState } from 'react';
import { PASSWORT_MINDESTLAENGE } from '../../../shared/src/model';
import { HINWEIS_MAX, SCHUTZART_WAHL } from '../../../shared/src/schutzart';
import { beruflichBei, leereOrganisation, NUTZUNGEN, vorlageZurNutzung, type Nutzung } from '../../../shared/src/einrichtungsplan';
import { STUFEN as WERKBANK_STUFEN, VORLAGEN, type Vorlage } from '../../../shared/src/werkbankansicht';
import { Feld, FeldGruppe } from '../bausteine';
import { usePasswortPruefung } from '../passwort-felder';
import { t } from '../sprache';
import { Navigation, Probleme, pruefeSchritt, useSenden, weiterVon, zurueckVon } from './ablauf';
import { OrganisationFelder } from './Organisation';
import { NR, Rahmen, type Leiste } from './rahmen';
import { geheim, setzeSammlung, useAssistent, type Sammlung } from './stand';

/** Schritte „Ablage“, „Dein Konto“ und „Wofür nutzt du Ablago?“ (#1279 aus Schritte.tsx gezogen). */

export function AblageSchritt({
  s,
  zurWahl,
  leiste,
  datei,
}: {
  s: Sammlung;
  zurWahl: () => void;
  leiste: Leiste;
  datei?: { imEinrichtungsmodus?: boolean };
}) {
  // Am PC (#2484) gibt es das Konto schon; der eigene Name steht darum hier statt in einem Schritt „Dein Konto“.
  const pc = !!useAssistent().technisch?.pc;
  const [name, setName] = useState(s.ablage);
  // #2265: Eingaben gleich in den Stand – sie überstehen Neuladen und das Einblenden des Codes.
  useEffect(() => setzeSammlung((x) => (x.ablage === name ? x : { ...x, ablage: name })), [name]);
  return (
    <Rahmen aktiv={NR.ablage} titel={t('einrichtung.ablage.titel')} unter={t('einrichtung.ablage.unter')} leiste={leiste} datei={datei}>
      <form className="stapel" onSubmit={(e) => e.preventDefault()}>
        {s.hinweise.length > 0 && (
          <div className="hinweis info">
            <ul>
              {s.hinweise.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        )}
        <Probleme liste={s.probleme.ablage} />
        <Feld
          beschriftung={t('einrichtung.ablage.name')}
          hinweis={[t('einrichtung.ablage.name.beispiel'), t('einrichtung.ablage.hinweis')]}>
          <input value={name} onChange={(x) => setName(x.target.value)} maxLength={30} autoFocus required />
        </Feld>
        {pc && (
          <Feld beschriftung={t('einrichtung.ablage.ich')} hinweis={t('einrichtung.ablage.ich.hinweis')}>
            <input
              value={s.konto.name}
              onChange={(e) => setzeSammlung((x) => ({ ...x, konto: { ...x.konto, name: e.target.value } }))}
              maxLength={100}
              autoComplete="name"
            />
          </Feld>
        )}
        <Navigation
          zurueck={() => {
            setzeSammlung((x) => ({ ...x, ablage: name }));
            zurueckVon('ablage', zurWahl);
          }}
          kannWeiter={!!name.trim()}
          weiter={() => {
            setzeSammlung((x) => ({ ...x, ablage: name.replace(/\s+/g, ' ').trim() }));
            weiterVon('ablage');
          }}
        />
      </form>
    </Rahmen>
  );
}

/**
 * „Dein Konto“ (#821): Name, E-Mail und Passwort der Person, die einrichtet – direkt gesetzt, kein Einladungslink. Sie
 * bekommt „Gesamte Verwaltung“ und arbeitet im Alltag trotzdem ohne Verwaltungsrechte. Zwei-Faktor bietet der Assistent
 * nach „Jetzt einrichten“ an (dann gibt es das Konto). Schutzart (#1963, #2253): links und vorgewählt „Mit E-Mail-Adresse
 * und Passwort“, rechts „Nur mit Passwort“ (E-Mail-Adresse freiwillig, dazu ein Kennworthinweis). Ohne Passwort gibt es
 * hier nie (#1964). Passwortfelder prüfen beim Tippen (#2246).
 */
export function KontoSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const [art, setArt] = useState<'passwort' | 'voll'>(s.konto.schutzart ?? 'voll');
  const [name, setName] = useState(s.konto.name);
  const [email, setEmail] = useState(s.konto.email);
  const [hinweis, setHinweis] = useState(s.konto.hinweis ?? '');
  const [pw, setPw] = useState(geheim.konto);
  const [pw2, setPw2] = useState(geheim.konto);
  const [probleme, setProbleme] = useState<string[] | undefined>(s.probleme.konto);
  const x = useSenden();
  const p = usePasswortPruefung({ passwort: pw, wiederholung: pw2, ...(art === 'passwort' ? { hinweis } : {}) });
  const merke = () =>
    setzeSammlung((a) => ({
      ...a,
      konto: { name: name.trim(), email: email.trim(), schutzart: art, ...(art === 'passwort' ? { hinweis: hinweis.trim() } : {}) },
    }));
  // #2265: Name, E-Mail-Adresse, Anmeldeart und Hinweis gleich in den Stand (Passwörter nie) – sie überstehen den Wechsel
  // der Anmeldeart, Neuladen und das Einblenden des Codes.
  useEffect(() => {
    setzeSammlung((a) => ({ ...a, konto: { name, email, schutzart: art, ...(art === 'passwort' ? { hinweis } : {}) } }));
  }, [name, email, art, hinweis]);
  return (
    <Rahmen aktiv={NR.konto} titel={t('einrichtung.konto.titel')} leiste={leiste} unter={t('einrichtung.konto.unter')}>
      <form className="stapel" onSubmit={(e) => e.preventDefault()}>
        <Probleme liste={probleme} />
        {s.verweise.konto && <p className="leise klein">{t('einrichtung.konto.verweis', { verweis: s.verweise.konto })}</p>}
        <FeldGruppe beschriftung={t('einrichtung.konto.schutzart')} hinweis={t('einrichtung.konto.schutzart.spaeter')}>
          <div className="wahlkarten">
            {SCHUTZART_WAHL.map((a) => (
              <label key={a} className={`wahlkarte${art === a ? ' gewaehlt' : ''}`}>
                <input type="radio" name="schutzart" value={a} checked={art === a} onChange={() => setArt(a)} />
                <span className="wahlkarte-text">
                  <strong>{t(`einrichtung.konto.schutzart.${a}`)}</strong>
                  <span className="leise klein">{t(`einrichtung.konto.schutzart.${a}.text`)}</span>
                </span>
              </label>
            ))}
          </div>
        </FeldGruppe>
        <Feld beschriftung={t('einrichtung.konto.name')} hinweis={art === 'passwort' ? t('einrichtung.konto.name.kachel') : undefined}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            placeholder={t('einrichtung.konto.name.beispiel')}
            autoFocus
          />
        </Feld>
        <Feld
          beschriftung={art === 'passwort' ? t('einrichtung.konto.email.freiwillig') : t('einrichtung.konto.email')}
          hinweis={art === 'passwort' ? t('einrichtung.konto.email.freiwillig.hilfe') : t('einrichtung.konto.email.hilfe')}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required={art === 'voll'} />
        </Feld>
        <Feld
          beschriftung={t('einrichtung.konto.passwort')}
          hinweis={t('einrichtung.konto.passwort.hilfe', { anzahl: PASSWORT_MINDESTLAENGE })}
          fehler={p.fehler('passwort')}
          kopfZusatz={p.haken('passwort')}>
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoComplete="new-password"
            required
            {...p.eingabe('passwort')}
          />
        </Feld>
        <Feld beschriftung={t('einrichtung.konto.passwort2')} fehler={p.fehler('wiederholung')} kopfZusatz={p.haken('wiederholung')}>
          <input
            type="password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            autoComplete="new-password"
            required
            {...p.eingabe('wiederholung')}
          />
        </Feld>
        {art === 'passwort' ? (
          <Feld beschriftung={t('einrichtung.konto.hinweis')} hinweis={t('einrichtung.konto.hinweis.hilfe')} fehler={p.fehler('hinweis')}>
            <input
              value={hinweis}
              onChange={(e) => setHinweis(e.target.value)}
              maxLength={HINWEIS_MAX}
              autoComplete="off"
              {...p.eingabe('hinweis')}
            />
          </Feld>
        ) : (
          // #2253: Statt ohne Wort zu verschwinden, sagt ein Satz, warum es hier keinen Kennworthinweis gibt (#1963).
          <p className="leise klein">{t('einrichtung.konto.hinweis.keiner')}</p>
        )}
        <div className="hinweis info">
          <p>{t('einrichtung.konto.alltag')}</p>
        </div>
        <p className="leise klein">{t('einrichtung.konto.zweifaktor')}</p>
        <p className="leise klein">{t('einrichtung.konto.erst')}</p>
        <Navigation
          sendet={x.sendet}
          fehler={x.fehler}
          zurueck={() => {
            merke();
            zurueckVon('konto', zurWahl);
          }}
          weiter={() =>
            void x.los(async () => {
              merke();
              // #2246: Was die Oberfläche selbst sieht, markiert sie am Feld und springt hin; oben bleibt die Zusammenfassung.
              if (!p.pruefen()) {
                setProbleme(p.gruende());
                return;
              }
              const gruende = await pruefeSchritt('konto', pw);
              setProbleme(gruende);
              if (gruende.length) return;
              geheim.konto = pw;
              weiterVon('konto');
            })
          }
        />
      </form>
    </Rahmen>
  );
}

/**
 * „Wofür nutzt du Ablago?“ (#1045): privat, beruflich oder beides – in Lenas Worten (Hinweis Qualität). Beruflich und
 * beides setzen das Merkmal „beruflich genutzt“ (#1032) und fragen nach der eigenen Organisation (#995); die Antwort
 * wählt im nächsten Schritt Pakete vor. Ohne Antwort geht es nicht weiter – es gibt keine versteckte Vorgabe (#803);
 * eine ältere Datei mit `beruflich: true` schlägt „Beides“ sichtbar vor.
 */
export function NutzungSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const [wahl, setWahl] = useState<Nutzung | null>(s.nutzung ?? (s.optional.beruflich ? 'beides' : null));
  const [org, setOrg] = useState(s.organisation ?? leereOrganisation());
  // Stufe der Werkbank (#987): ohne eigene Wahl die Vorgabe zur Nutzung – privat Einsteiger, beides Selbständig, beruflich Betrieb (#2414).
  const [stufe, setStufe] = useState<Vorlage | null>(s.werkbank ?? null);
  // Beispiel-Ablage (#2000): eigene Frage, sichtbar vorgewählt – zu Hause „Ja“, beruflich „Nein“.
  const [beispiele, setBeispiele] = useState<boolean | null>(s.optional.beispielablage ?? null);
  const [probleme, setProbleme] = useState<string[] | undefined>(s.probleme.nutzung);
  const x = useSenden();
  const beruflich = !!wahl && beruflichBei(wahl);
  // Leer gelassen heißt: keine Organisation (später in der Ablage). Nur der Name ist Pflicht, sobald etwas dasteht.
  const mitOrg = beruflich && Object.values(org).some((v) => v.trim());
  const mitBeispielen = beispiele ?? wahl === 'privat';
  const merke = () =>
    setzeSammlung((a) => ({
      ...a,
      nutzung: wahl,
      organisation: mitOrg ? org : null,
      werkbank: stufe ?? undefined,
      optional: { ...a.optional, beruflich: beruflich || undefined, beispielablage: mitBeispielen },
    }));
  const gewaehlt = stufe ?? vorlageZurNutzung(wahl);
  const namensfehler = probleme?.find((p) => p === t('einrichtung.plan.organisation.name'));
  return (
    <Rahmen aktiv={NR.nutzung} titel={t('einrichtung.nutzung.titel')} unter={t('einrichtung.nutzung.unter')} leiste={leiste}>
      <form className="stapel" onSubmit={(e) => e.preventDefault()}>
        <Probleme liste={probleme?.filter((p) => p !== namensfehler)} />
        <FeldGruppe beschriftung={t('einrichtung.nutzung.frage')} hinweis={t('einrichtung.nutzung.spaeter')}>
          <div className="wahlkarten">
            {NUTZUNGEN.map((n) => (
              <label key={n} className={`wahlkarte${wahl === n ? ' gewaehlt' : ''}`}>
                <input type="radio" name="nutzung" value={n} checked={wahl === n} onChange={() => setWahl(n)} />
                <span className="wahlkarte-text">
                  <strong>{t(`einrichtung.nutzung.${n}`)}</strong>
                  <span className="leise klein">{t(`einrichtung.nutzung.${n}.text`)}</span>
                </span>
              </label>
            ))}
          </div>
        </FeldGruppe>
        {beruflich && (
          <section className="blatt stapel" aria-label={t('einrichtung.nutzung.organisation.titel')}>
            <h2 className="h3">{t('einrichtung.nutzung.organisation.titel')}</h2>
            <p className="leise klein">{t('einrichtung.nutzung.organisation.text')}</p>
            <OrganisationFelder wert={org} setze={setOrg} fehler={namensfehler} />
            <p className="leise klein">{t('einrichtung.nutzung.organisation.basis')}</p>
          </section>
        )}
        {wahl && (
          <FeldGruppe beschriftung={t('einrichtung.nutzung.stufe')} hinweis={t('einrichtung.nutzung.stufe.hinweis')}>
            <div className="wahlkarten">
              {WERKBANK_STUFEN.map((v) => (
                <label key={v} className={`wahlkarte${gewaehlt === v ? ' gewaehlt' : ''}`}>
                  <input type="radio" name="stufe" value={v} checked={gewaehlt === v} onChange={() => setStufe(v)} />
                  <span className="wahlkarte-text">
                    <strong>{VORLAGEN[v].name}</strong>
                    <span className="leise klein">{t.frei(`einrichtung.nutzung.stufe.${v}`)}</span>
                  </span>
                </label>
              ))}
            </div>
          </FeldGruppe>
        )}
        {wahl && (
          <FeldGruppe beschriftung={t('einrichtung.nutzung.beispiele')} hinweis={t('einrichtung.nutzung.beispiele.hinweis')}>
            <div className="wahlkarten">
              {[true, false].map((ja) => (
                <label key={String(ja)} className={`wahlkarte${mitBeispielen === ja ? ' gewaehlt' : ''}`}>
                  <input type="radio" name="beispiele" checked={mitBeispielen === ja} onChange={() => setBeispiele(ja)} />
                  <span className="wahlkarte-text">
                    <strong>{t(ja ? 'einrichtung.nutzung.beispiele.ja' : 'einrichtung.nutzung.beispiele.nein')}</strong>
                    <span className="leise klein">
                      {t(ja ? 'einrichtung.nutzung.beispiele.ja.text' : 'einrichtung.nutzung.beispiele.nein.text')}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </FeldGruppe>
        )}
        <Navigation
          sendet={x.sendet}
          fehler={x.fehler}
          kannWeiter={!!wahl}
          zurueck={() => {
            merke();
            zurueckVon('nutzung', zurWahl);
          }}
          weiter={() =>
            void x.los(async () => {
              merke();
              const p = await pruefeSchritt('nutzung');
              setProbleme(p);
              if (!p.length) weiterVon('nutzung');
            })
          }
        />
      </form>
    </Rahmen>
  );
}
