import { SETUP_SUMMARY, SetupRun, type SetupRunStatus } from '@basis-app/ui';
import { useEffect, useState } from 'react';
import { handbuchUrl } from '../../../shared/src/hilfe';
import { Knopf } from '../bausteine';
import { heikleDatei } from '../api/anfrage';
import { betriebApi } from '../api/betrieb';
import { lies } from '../api/fortschritt';
import { einrichtungApi } from '../api/einrichtung';
import { kontoApi } from '../api/konto';
import { geheZu } from '../ort';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import { ZweifaktorEinrichten } from '../profil/Zweifaktor';
import { GleichPruefen } from '../werkbank/paket-ablauf/gleich-pruefen';
import { PasskeyHinzufuegen } from '../profil/Passkeys';
import { passkeysImBrowser } from '../passkey';
import type { Stufe } from './ausfuehren';
import { gesperrteLeiste, useSenden } from './formular';
import { Rahmen, REPO } from './rahmen';
import { darfUnbestaetigt, inDieAblage, type Abschlussstand } from './sammlung';
import { ablauf, setzeAbschluss, useAssistent } from './stand';
import { TEXTE } from './texte';

/** „Jetzt einrichten“ mit Fortschritt und der Abschluss mit Notfallblatt, Zwei-Faktor und Passkey (#1279 aus Schritte.tsx gezogen). */

/* ---------- Jetzt einrichten: Fortschritt ---------- */

const STUFE_TEXT: Record<Stufe, string> = {
  ablage: 'einrichtung.lauf.ablage',
  schluessel: 'einrichtung.lauf.schluessel',
  adresse: 'einrichtung.lauf.adresse',
  region: 'einrichtung.lauf.region',
  hilfe: 'einrichtung.lauf.hilfe',
  nutzung: 'einrichtung.lauf.nutzung',
  darf: 'einrichtung.lauf.darf',
  mail: 'einrichtung.lauf.mail',
  notfallkontakte: 'einrichtung.lauf.notfallkontakte',
  pakete: 'einrichtung.lauf.pakete',
  organisation: 'einrichtung.lauf.organisation',
  beispielablage: 'einrichtung.lauf.beispielablage',
};

export function LaufAnsicht() {
  const { run, answers } = useAssistent();
  const fehler = Object.values(run!.stages).some((s) => s.state === 'failed');
  // „Alles erledigen“ ohne Bestätigung (#2618): Erneut versuchen hilft nicht, der Weg führt nur über den Schritt.
  const { darf } = run!.stages;
  const bestaetigen = darf.state === 'failed' && darfUnbestaetigt(answers.sammlung);
  const lauf = bestaetigen
    ? { ...run!, stages: { ...run!.stages, darf: { ...darf, message: t('einrichtung.lauf.darf.bestaetigen') } } }
    : run!;
  // Neu geladen, während der Server noch installiert (#2622): von selbst weitermachen, statt nach „Erneut versuchen“ zu fragen.
  useEffect(() => {
    if (!ablauf.get().run?.running && (['pakete', 'beispielablage'] as const).some((s) => ablauf.get().run?.stages[s].state === 'failed'))
      void lies().then(
        (f) =>
          (f?.laeuft || (!!f && f.lauf === ablauf.get().answers.abschluss.paketlauf)) && !ablauf.get().run?.running && void ablauf.run(),
        () => {},
      );
  }, []);
  return (
    <Rahmen
      aktiv={SETUP_SUMMARY}
      titel={fehler ? t('einrichtung.lauf.titel.fehler') : t('einrichtung.lauf.titel')}
      unter={fehler ? t('einrichtung.lauf.unter.fehler') : t('einrichtung.lauf.unter')}
      leiste={gesperrteLeiste(t('einrichtung.gesperrt.lauf'))}>
      <SetupRun
        run={lauf}
        label={(s) => t(STUFE_TEXT[s] as 'einrichtung.lauf.ablage', { ablage: answers.sammlung.ablage })}
        onRetry={() => void ablauf.run()}
        onChange={(s) => (ablauf.stepOf(s) ? () => ablauf.changeStage(s) : null)}
        onlyChange={(s) => (bestaetigen && s === 'darf' ? t('einrichtung.lauf.darf.ansehen') : undefined)}
        texts={TEXTE}
      />
    </Rahmen>
  );
}

/* ---------- Fertig: Notfallblatt, Zwei-Faktor ---------- */

/**
 * Zwei-Faktor-Anmeldung anbieten (#821, #810 Frage 10): „Jetzt einrichten“ oder „Später“, keine Pflicht. Den Passkey
 * bietet `PasskeyAngebot` an (#811). Die Wahl steht im Stand (sessionStorage), damit sie ein Neuladen übersteht.
 */
function ZweifaktorAngebot({ l, aktualisieren }: { l: Abschlussstand; aktualisieren: () => Promise<void> }) {
  const [einrichten, setEinrichten] = useState(false);
  const setze = (zweifaktor: Abschlussstand['zweifaktor']) => setzeAbschluss({ zweifaktor });
  return (
    <section className="blatt stapel" aria-label={t('einrichtung.abschluss.zweifaktor')}>
      <h2 className="h3">{t('einrichtung.abschluss.zweifaktor')}</h2>
      {l.zweifaktor === 'eingerichtet' ? (
        <p className="gutertext klein" role="status">
          <Symbol name="haken" /> {t('einrichtung.abschluss.zweifaktor.fertig')}
        </p>
      ) : einrichten ? (
        // Danach den Kontostand neu laden: Die erneute Anmeldung fragt jetzt auch den Code ab.
        <ZweifaktorEinrichten
          fertig={() => {
            setze('eingerichtet');
            setEinrichten(false);
            void aktualisieren();
          }}
          abbrechen={() => setEinrichten(false)}
        />
      ) : (
        <>
          <p>{t('einrichtung.abschluss.zweifaktor.text')}</p>
          {l.zweifaktor === 'spaeter' && <p className="leise klein">{t('einrichtung.abschluss.zweifaktor.spaeter.text')}</p>}
          <div className="knoepfe links">
            <Knopf onClick={() => setEinrichten(true)}>{t('einrichtung.abschluss.zweifaktor.jetzt')}</Knopf>
            {l.zweifaktor !== 'spaeter' && <Knopf onClick={() => setze('spaeter')}>{t('einrichtung.abschluss.zweifaktor.spaeter')}</Knopf>}
          </div>
        </>
      )}
    </section>
  );
}

/** Passkey anbieten (#811): wie die Zwei-Faktor-Anmeldung – „Jetzt hinzufügen“ oder „Später“, keine Pflicht. */
function PasskeyAngebot({ l, aktualisieren }: { l: Abschlussstand; aktualisieren: () => Promise<void> }) {
  const [neu, setNeu] = useState(false);
  const setze = (passkey: Abschlussstand['passkey']) => setzeAbschluss({ passkey });
  return (
    <section className="blatt stapel" aria-label={t('einrichtung.abschluss.passkey')}>
      <h2 className="h3">{t('einrichtung.abschluss.passkey')}</h2>
      {l.passkey === 'eingerichtet' ? (
        <p className="gutertext klein" role="status">
          <Symbol name="haken" /> {t('einrichtung.abschluss.passkey.fertig')}
        </p>
      ) : neu ? (
        <PasskeyHinzufuegen
          autoFocus
          fertig={() => {
            setze('eingerichtet');
            setNeu(false);
            void aktualisieren();
          }}
          abbrechen={() => setNeu(false)}
        />
      ) : (
        <>
          <p>{t('einrichtung.abschluss.passkey.text')}</p>
          {l.passkey === 'spaeter' && <p className="leise klein">{t('einrichtung.abschluss.passkey.spaeter.text')}</p>}
          <div className="knoepfe links">
            <Knopf onClick={() => setNeu(true)}>{t('einrichtung.abschluss.passkey.jetzt')}</Knopf>
            {l.passkey !== 'spaeter' && <Knopf onClick={() => setze('spaeter')}>{t('einrichtung.abschluss.zweifaktor.spaeter')}</Knopf>}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Sicherung nach der Einrichtung (#1509): eine normale Zeile der Fortschrittsliste – kein Kasten, keine Warnfarbe.
 * Mit „Einrichtung abschließen“ schaltet Ablago die Sicherung ein und macht gleich die erste samt Probe; läuft sie
 * schon (z. B. nach Neuladen), zeigt die Zeile „läuft“ bzw. den Haken.
 */
function ErsteSicherungZeile() {
  const [state, setState] = useState<'waiting' | 'running' | 'done'>('waiting');
  useEffect(() => {
    void betriebApi.sicherung().then(
      (s) => {
        const e = s.zustand.erste?.status;
        setState(e === 'ok' ? 'done' : e === 'offen' || e === 'laeuft' ? 'running' : 'waiting');
      },
      () => {},
    );
  }, []);
  const run: SetupRunStatus<'sicherung'> = {
    running: state === 'running',
    finished: false,
    stages: { sicherung: { state, message: t('einrichtung.abschluss.sicherung.notfallblatt') } },
  };
  return <SetupRun run={run} label={() => t('einrichtung.abschluss.sicherung')} onRetry={() => {}} onChange={() => null} texts={TEXTE} />;
}

/**
 * Abschluss: Notfallblatt (Pflicht), Zwei-Faktor anbieten, Links, „Einrichtung abschließen“.
 *
 * Das Notfallblatt lädt die Oberfläche selbst herunter (statt über einen Link): Es ist eine heikle Handlung (#819), und
 * dauerte „Jetzt einrichten“ länger als 10 Minuten oder endete der Verwaltungsmodus inzwischen, verlangt der Server
 * eine frische Anmeldung. Ein Link könnte diese Antwort nicht abfangen – `heikleDatei` zeigt dafür denselben Dialog wie
 * die Werkbank und lädt danach herunter. Eine Ausnahme von der Frischeprüfung für den offenen Assistenten gibt es
 * bewusst nicht: Der Assistent bleibt offen, bis man abschließt, und eine liegen gelassene Sitzung brächte sonst den
 * Schlüssel mit.
 */
export function Abschluss({ abschliessen, version }: { abschliessen: () => Promise<void>; version: string | null }) {
  const st = useAssistent();
  const l = st.answers.abschluss;
  const { sammlung, technisch } = st.answers;
  const [fingerabdruck, setFingerabdruck] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);
  const x = useSenden();
  const blatt = useSenden();
  useEffect(() => {
    void betriebApi.tresor().then(
      (s) => {
        setFingerabdruck(s.fingerabdruck);
        if (s.notfallblatt?.aktuell) setGeladen(true);
      },
      () => {},
    );
  }, []);
  // Der Server merkt sich das Herunterladen (mit neuem Notfallcode, #815); erst dann gilt es – auch nach Neuladen.
  const herunterladen = () =>
    void blatt.los(async () => {
      await heikleDatei('/api/werkbank/notfallblatt', 'Ablago-Notfallblatt.pdf');
      setGeladen(!!(await betriebApi.tresor()).notfallblatt?.aktuell);
    });
  const umgebung = t('einrichtung.abschluss.problem.umgebung', {
    version: version ?? t('einrichtung.abschluss.problem.unbekannt'),
    browser: navigator.userAgent,
  });
  const issue = `${REPO}/issues/new?${new URLSearchParams({ title: t('einrichtung.abschluss.problem.titel'), body: `${t('einrichtung.abschluss.problem.vorlage')}\n\n---\n${umgebung}` })}`;
  const nicht = Object.values(st.run!.stages).flatMap((s) => (s.state === 'done' && s.message ? [s.message] : []));
  return (
    <Rahmen
      aktiv="fertig"
      titel={t('einrichtung.abschluss.titel', { ablage: sammlung.ablage || t('einrichtung.abschluss.titel.ohne') })}
      unter={inDieAblage(sammlung) ? t('einrichtung.abschluss.unter.ablage') : t('einrichtung.abschluss.unter')}
      leiste={() => ({ locked: t('einrichtung.gesperrt.abschluss') })}>
      {l.unterbrochen && (
        <div className="hinweis info">
          <p>{t('einrichtung.abschluss.unterbrochen')}</p>
        </div>
      )}
      {nicht.length > 0 && (
        <div className="hinweis warn">
          <ul>
            {nicht.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      <section className="blatt stapel" aria-label={t('einrichtung.abschluss.notfallblatt')}>
        <h2 className="h3">{t('einrichtung.abschluss.notfallblatt')}</h2>
        <p>{t('einrichtung.abschluss.notfallblatt.text')}</p>
        {fingerabdruck && (
          <p className="leise klein">
            {t('einrichtung.abschluss.fingerabdruck')} <span className="mono">{fingerabdruck}</span>
          </p>
        )}
        <div className="knoepfe links">
          <Knopf art={geladen ? 'neben' : 'haupt'} symbol="herunterladen" laeuft={blatt.sendet} onClick={herunterladen}>
            {t('einrichtung.abschluss.herunterladen')}
          </Knopf>
        </div>
        {blatt.fehler && (
          <p className="fehlertext" role="alert">
            {blatt.fehler}
          </p>
        )}
        {/* Ohne Notfallblatt ist „Einrichtung abschließen“ gesperrt – der Grund steht am Knopf (Leitsatz 6). */}
        {geladen && (
          <p className="gutertext klein" role="status">
            <Symbol name="haken" /> {t('einrichtung.abschluss.geladen')}
          </p>
        )}
      </section>
      <ErsteSicherungZeile />
      {/* #2268: z. B. ein Sicherungsziel gleich prüfen, solange die Seite des Anbieters noch offen ist. */}
      {l.pakete && <GleichPruefen installiert={l.pakete.installiert} aendern={false} />}
      {/* Am PC (#2484) meldet das Ablago-Symbol an – ohne Passwort gibt es nichts zusätzlich zu schützen. */}
      {!technisch?.pc && <ZweifaktorAngebot l={l} aktualisieren={abschliessen} />}
      {/* Passkey (#811): nur über HTTPS (oder localhost) – sonst bietet der Assistent ihn gar nicht erst an. */}
      {!technisch?.pc && passkeysImBrowser() && <PasskeyAngebot l={l} aktualisieren={abschliessen} />}
      <ul className="linkliste">
        <li>
          <a className="verweis" href={handbuchUrl('admin', version, 'fuenf-schritte/')} target="_blank" rel="noreferrer">
            {t('einrichtung.abschluss.link.fuenf')}
          </a>{' '}
          – {t('einrichtung.abschluss.link.fuenf.text')}
        </li>
        <li>
          <a className="verweis" href={handbuchUrl('benutzer', version)} target="_blank" rel="noreferrer">
            {t('einrichtung.abschluss.link.benutzer')}
          </a>{' '}
          – {t('einrichtung.abschluss.link.benutzer.text')}
        </li>
        <li>
          <a className="verweis" href={handbuchUrl('admin', version)} target="_blank" rel="noreferrer">
            {t('einrichtung.abschluss.link.admin')}
          </a>{' '}
          – {t('einrichtung.abschluss.link.admin.text')}
        </li>
        <li>
          <a className="verweis" href={issue} target="_blank" rel="noreferrer">
            {t('einrichtung.abschluss.link.problem')}
          </a>{' '}
          – {t('einrichtung.abschluss.link.problem.text')}
        </li>
        <li>
          <a className="verweis" href="https://github.com/sponsors/motom001" target="_blank" rel="noreferrer">
            {t('einrichtung.abschluss.link.unterstuetzen')}
          </a>{' '}
          – {t('einrichtung.abschluss.link.unterstuetzen.text')}
        </li>
      </ul>
      {x.fehler && (
        <p className="fehlertext" role="alert">
          {x.fehler}
        </p>
      )}
      <div className="knoepfe">
        <Knopf
          art="haupt"
          gesperrt={geladen ? false : t('einrichtung.abschluss.pflicht')}
          laeuft={x.sendet}
          onClick={() =>
            void x.los(async () => {
              await einrichtungApi.einrichtungSchritt('fertig');
              // Zu Hause als Einsteiger (#1999): Verwaltung beenden und in der Ablage beim ersten Brief ankommen.
              const ablage = inDieAblage(sammlung);
              if (ablage) await kontoApi.verwaltungBeenden().catch(() => undefined);
              ablauf.clear();
              geheZu(ablage ? '/ablage/start' : '/werkbank', true);
              await abschliessen();
            })
          }>
          {t('einrichtung.abschluss.knopf')}
        </Knopf>
      </div>
    </Rahmen>
  );
}
