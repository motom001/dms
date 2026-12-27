import { SetupChoice } from '@basis-app/ui';
import { useEffect, useState } from 'react';
import { PASSWORT_MINDESTLAENGE } from '../../../shared/src/model';
import { HINWEIS_MAX, SCHUTZART_WAHL } from '../../../shared/src/schutzart';
import { beruflichBei, leereOrganisation, NUTZUNGEN, type Nutzung } from '../../../shared/src/einrichtungsplan';
import { Feld } from '../bausteine';
import { usePasswortPruefung } from '../passwort-felder';
import { t } from '../sprache';
import { pruefeSchritt, Schrittformular } from './formular';
import { OrganisationFelder } from './Organisation';
import { Rahmen, type Leiste } from './rahmen';
import type { Sammlung } from './sammlung';
import { ablauf, setzeSammlung, useAssistent } from './stand';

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
  const pc = !!useAssistent().answers.technisch?.pc;
  const [name, setName] = useState(s.ablage);
  // #2265: Eingaben gleich in den Stand – sie überstehen Neuladen und das Einblenden des Codes.
  useEffect(() => setzeSammlung((x) => (x.ablage === name ? x : { ...x, ablage: name })), [name]);
  return (
    <Rahmen aktiv="ablage" titel={t('einrichtung.ablage.titel')} unter={t('einrichtung.ablage.unter')} leiste={leiste} datei={datei}>
      <Schrittformular
        schritt="ablage"
        zurWahl={zurWahl}
        merke={() => setzeSammlung((x) => ({ ...x, ablage: name.replace(/\s+/g, ' ').trim() }))}
        pruefen={() => []}
        kannWeiter={!!name.trim()}>
        {s.hinweise.length > 0 && (
          <div className="hinweis info">
            <ul>
              {s.hinweise.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        )}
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
      </Schrittformular>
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
  const [pw, setPw] = useState(ablauf.secrets.konto);
  const [pw2, setPw2] = useState(ablauf.secrets.konto);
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
    <Rahmen aktiv="konto" titel={t('einrichtung.konto.titel')} leiste={leiste} unter={t('einrichtung.konto.unter')}>
      <Schrittformular
        schritt="konto"
        zurWahl={zurWahl}
        merke={merke}
        pruefen={async () => {
          // #2246: Was die Oberfläche selbst sieht, markiert sie am Feld und springt hin; oben bleibt die Zusammenfassung.
          if (!p.pruefen()) return p.gruende();
          const gruende = await pruefeSchritt('konto', pw);
          if (!gruende.length) ablauf.setSecrets({ konto: pw });
          return gruende;
        }}>
        {s.verweise.konto && <p className="leise klein">{t('einrichtung.konto.verweis', { verweis: s.verweise.konto })}</p>}
        <SetupChoice
          legend={t('einrichtung.konto.schutzart')}
          hint={t('einrichtung.konto.schutzart.spaeter')}
          options={SCHUTZART_WAHL.map((a) => ({
            value: a,
            label: t(`einrichtung.konto.schutzart.${a}`),
            text: t(`einrichtung.konto.schutzart.${a}.text`),
          }))}
          value={art}
          onChange={setArt}
        />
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
      </Schrittformular>
    </Rahmen>
  );
}

/**
 * „Wofür nutzt du Ablago?“ (#1045, #2623): nur diese eine Frage – privat, beruflich oder beides. Beruflich und beides
 * setzen das Merkmal „beruflich genutzt“ (#1032); die Antwort wählt im nächsten Schritt Pakete vor und bestimmt still die
 * Stufe der Werkbank (`vorlageZurNutzung`). Demo-Daten, Stufe und eigene Organisation gibt es danach in der Werkbank;
 * was eine Einrichtungsdatei dazu mitbringt, bleibt stehen. Ohne Antwort geht es nicht weiter – es gibt keine
 * versteckte Vorgabe (#803); eine ältere Datei mit `beruflich: true` schlägt „Beides“ sichtbar vor.
 */
export function NutzungSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const [wahl, setWahl] = useState<Nutzung | null>(s.nutzung ?? (s.optional.beruflich ? 'beides' : null));
  // Nur eine Datei bringt eine Organisation mit; dann lässt sie sich hier berichtigen, etwa wenn der Name fehlt.
  const [ausDatei] = useState(() => !!s.organisation);
  const [org, setOrg] = useState(s.organisation ?? leereOrganisation());
  const beruflich = !!wahl && beruflichBei(wahl);
  const mitOrg = ausDatei && beruflich && Object.values(org).some((v) => v.trim());
  const merke = () =>
    setzeSammlung((a) => ({
      ...a,
      nutzung: wahl,
      organisation: mitOrg ? org : null,
      optional: { ...a.optional, beruflich: beruflich || undefined },
    }));
  const namensfehler = t('einrichtung.plan.organisation.name');
  return (
    <Rahmen aktiv="nutzung" titel={t('einrichtung.nutzung.titel')} unter={t('einrichtung.nutzung.unter')} leiste={leiste}>
      <Schrittformular schritt="nutzung" zurWahl={zurWahl} merke={merke} kannWeiter={!!wahl} amFeld={namensfehler}>
        {(probleme) => (
          <>
            <SetupChoice
              legend={t('einrichtung.nutzung.titel')}
              hideLegend
              options={NUTZUNGEN.map((n) => ({ value: n, label: t(`einrichtung.nutzung.${n}`) }))}
              value={wahl}
              onChange={setWahl}
            />
            {ausDatei && beruflich && (
              <section className="blatt stapel" aria-label={t('einrichtung.nutzung.organisation.titel')}>
                <h2 className="h3">{t('einrichtung.nutzung.organisation.titel')}</h2>
                <OrganisationFelder wert={org} setze={setOrg} fehler={probleme.find((p) => p === namensfehler)} />
              </section>
            )}
          </>
        )}
      </Schrittformular>
    </Rahmen>
  );
}
