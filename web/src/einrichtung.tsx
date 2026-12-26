import { SetupCodeStep, StartStep } from '@basis-app/ui';
import { useEffect, useLayoutEffect, useState, type FormEvent } from 'react';
import { installierenUrl } from '../../shared/src/hilfe';
import { ApiFehler, hatEinrichtungscode, setzeEinrichtungscode } from './api/anfrage';
import { einrichtungApi, type AnbindungEingabe, type AnbindungPruefung } from './api/einrichtung';
import { kontoApi, type KontoStatus } from './api/konto';
import { WiederherstellungsAssistent } from './wiederherstellen';
import { useKonto } from './konto-kontext';
import { t, tn } from './sprache';
import { nachDemLaden, nimmDatei, ladeDatei } from './assistent/datei';
import { pruefeCode } from './assistent/code';
import { useSenden } from './assistent/formular';
import { Rahmen, Sammelassistent, SprachSchritt, unterbrochenerLauf, zurSprache, type Leiste } from './assistent/Schritte';
import { setzeAntworten, useAssistent } from './assistent/stand';
import { TEXTE } from './assistent/texte';
import { erreichbarkeit, useNeuLadenBeiNeuerVersion } from './erreichbar';
import { Feld, Knopf } from './bausteine';

/**
 * Einrichtungsassistent (#119). Seit #804: Code, Datenbank und „Neu oder Sicherung“ wirken sofort, weil sie technisch
 * nötig sind. Danach sammelt der Assistent nur (Ablage, Dein Konto, Pakete, Optionales), zeigt eine
 * Zusammenfassung und legt erst mit „Jetzt einrichten“ etwas an – Schritte und Ablauf in assistent/Schritte.tsx.
 * Übersprungenes lässt sich in der Werkbank nachholen.
 */

/** Nach dem Übernehmen der Datenbank ist der Server kurz weg; danach meldet er die nächste Phase. */
async function warteBisGestartet(abbrechen: () => boolean = () => false) {
  for (let i = 0; i < 240 && !abbrechen(); i++) {
    try {
      const st = await kontoApi.status();
      if (st.einrichtung?.phase !== 'startet' && st.einrichtung?.phase !== 'datenbank') return;
    } catch {
      /* startet noch */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

/** Vor dem Sammeln: Code und Datenbank sind gesperrt (mit Grund), alles danach noch nicht erreicht. */
const VORHER: Leiste = (id) =>
  id === 'sprache'
    ? { onOpen: zurSprache }
    : { locked: id === 'code' ? t('einrichtung.gesperrt.code') : id === 'datenbank' ? t('einrichtung.gesperrt.datenbank') : undefined };

/* ---------- Ohne Anmeldung: Code, Datenbank, Neu oder Sicherung, dann sammeln ---------- */

export function Einrichtungsassistent({ status, fertig }: { status: KontoStatus; fertig: () => Promise<void> }) {
  const e = status.einrichtung;
  const phase = e?.phase ?? 'konto';
  const [codeOk, setCodeOk] = useState(!e?.code || false);
  const [sicherung, setSicherung] = useState(false);
  const st = useAssistent();
  const a = st.answers;
  // Schrittleiste (#1996): „Code“ und „Datenbank“ nur, wenn diese Einrichtung sie zeigt. Einmal gezeigt, bleiben sie –
  // nach „Übernehmen und weiter“ meldet der Server „konto“, der Schritt Datenbank war aber da. Vor dem Zeichnen setzen,
  // damit die Leiste nicht kurz zwölf Schritte zeigt.
  const technisch = { code: !!e?.code || !!a.technisch?.code, datenbank: phase !== 'konto' || !!a.technisch?.datenbank };
  const technischNeu = a.technisch?.code !== technisch.code || a.technisch?.datenbank !== technisch.datenbank;
  useLayoutEffect(() => {
    if (technischNeu) setzeAntworten((x) => ({ ...x, technisch }));
  });
  // Neue Version (#933): ohne Rückfrage neu laden – der Stand liegt im Browser, nur Passwörter gehen verloren. Nicht,
  // solange „Jetzt einrichten“ läuft.
  useNeuLadenBeiNeuerVersion(!!st.run?.running, `${phase}-${codeOk}-${a.spracheGewaehlt}-${a.neu}-${sicherung}-${st.changing ?? st.view}`);

  // Gespeicherten Code (sessionStorage) beim Laden prüfen.
  useEffect(() => {
    if (!e?.code || !hatEinrichtungscode() || phase === 'startet') return;
    einrichtungApi.einrichtungCode().then(
      () => {
        if (!codeOk) {
          setCodeOk(true);
          void fertig();
        }
      },
      () => setzeEinrichtungscode(null),
    );
  }, [e?.code, phase]);

  // Einrichtungs-Sitzung (#2265): Entfällt der Code nur dank des Zeitfensters nach dem Start, holt sich dieser Browser gleich
  // zu Beginn einen Ausweis – so richtet er auch nach dem Fenster zu Ende ein. Im Heimnetz gibt der Server keinen.
  useEffect(() => {
    if (e?.code || hatEinrichtungscode() || phase === 'startet') return;
    einrichtungApi.einrichtungCode().then(
      (r) => {
        if (r.sitzung && !hatEinrichtungscode()) setzeEinrichtungscode(r.sitzung);
      },
      () => {},
    );
  }, [e?.code, phase]);

  // DMS startet nach dem Übernehmen der Datenbank im selben Prozess: Stand abfragen, bis es da ist.
  useEffect(() => {
    if (phase !== 'startet') return;
    let aus = false;
    void warteBisGestartet(() => aus).then(() => {
      if (!aus) void fertig();
    });
    return () => {
      aus = true;
    };
  }, [phase, fertig]);

  // Konfigurationsdatei (#806): auf dem Code-Schritt gewählt, oder vor der Datenbank geladen – jetzt prüfen.
  useEffect(() => {
    if (!codeOk || phase === 'startet') return;
    const wartend = nimmDatei();
    if (wartend) {
      void ladeDatei(wartend, phase === 'datenbank').catch(() => {});
      return;
    }
    if (phase === 'konto' && a.sammlung.pruefungOffen) void nachDemLaden().catch(() => {});
  }, [codeOk, phase]); // eslint-disable-line react-hooks/exhaustive-deps -- nur bei gültigem Code oder neuer Phase

  if (phase === 'startet')
    return (
      <Rahmen aktiv="datenbank" titel={t('einrichtung.assistent.ablago-startet')} leiste={VORHER}>
        <p className="leise">{t('einrichtung.assistent.die-datenbank-ist-verbunden')}</p>
      </Rahmen>
    );
  // Sprache zuerst (#729).
  if (!a.spracheGewaehlt && !st.run) return <SprachSchritt />;
  if (e?.code && !codeOk)
    return (
      <CodeSchritt
        ok={() => {
          setCodeOk(true);
          void fertig();
        }}
      />
    );
  // Bisherige Anbindung und Fehler liefert der Server erst mit Code – dann neu vorbelegen.
  if (phase === 'datenbank')
    return (
      <DatenbankSchritt key={`${e?.anbindung ? 'mit' : 'ohne'}-${a.sammlung.datenbank ? 'datei' : ''}`} status={status} weiter={fertig} />
    );
  const zurWahl = () => setzeAntworten((x) => ({ ...x, neu: false }));
  // Läuft „Jetzt einrichten“ schon, bleibt es bei dieser Oberfläche – auch wenn das eigene Konto schon angelegt ist.
  if (a.neu || st.run) return <Sammelassistent zurWahl={zurWahl} abschliessen={fertig} />;
  if (sicherung)
    return (
      <Rahmen
        aktiv="wahl"
        titel={t('einrichtung.assistent.aus-sicherung-wiederherstellen')}
        leiste={VORHER}
        unter={t('einrichtung.assistent.waehle-eine-sicherung-aus')}>
        <WiederherstellungsAssistent frisch gestartet={() => void fertig()} abbrechen={() => setSicherung(false)} />
      </Rahmen>
    );
  return (
    <Rahmen
      aktiv="wahl"
      titel={t('einrichtung.assistent.neu-einrichten-oder-wiederherstellen')}
      unter={t('einrichtung.assistent.die-datenbank-ist-verbunden-2')}
      leiste={VORHER}
      datei={{}}>
      <StartStep onNew={() => setzeAntworten((x) => ({ ...x, neu: true }))} onBackup={() => setSicherung(true)} texts={TEXTE} />
    </Rahmen>
  );
}

function CodeSchritt({ ok }: { ok: () => void }) {
  return (
    <Rahmen
      aktiv="code"
      titel={t('einrichtung.assistent.einrichtungscode')}
      leiste={(id) => (id === 'sprache' ? { onOpen: zurSprache } : {})}
      datei={{ ohneCode: true }}
      unter={t('einrichtung.assistent.damit-niemand-sonst-im')}>
      <SetupCodeStep
        check={async (code) => {
          await pruefeCode(code);
          ok();
        }}
        where={
          <>
            <ol className="anleitung">
              <li>
                {tn('einrichtung.assistent.in-der-docker-oberflaeche', {
                  b: <strong>{t('einrichtung.assistent.im-protokoll-des-containers')}</strong>,
                  span: <span className="mono">{t('einrichtung.assistent.app')}</span>,
                  i: <em>{t('einrichtung.assistent.docker-container-dms-app')}</em>,
                  i2: <em>{t('einrichtung.assistent.container-manager-container-details')}</em>,
                  span2: <span className="mono">{t('einrichtung.assistent.docker-compose-logs-app')}</span>,
                  span3: <span className="mono">{t('einrichtung.assistent.einrichtungscode-fuer-ablago-xxxx')}</span>,
                })}
              </li>
              <li>
                {tn('einrichtung.assistent.namens-im-ordner-fuer', {
                  b: <strong>{t('einrichtung.assistent.in-einer-datei')}</strong>,
                  span: <span className="mono">{t('einrichtung.assistent.einrichtungscode-2')}</span>,
                  span2: <span className="mono">{'/data/geheim'}</span>,
                  span3: <span className="mono">{'/volume1/docker/dms/geheim'}</span>,
                })}
              </li>
            </ol>
            <p className="klein">
              {tn('einrichtung.assistent.wo-das-bei-deinem', {
                link: (
                  <a className="verweis" href={installierenUrl()} target="_blank" rel="noreferrer">
                    {t('einrichtung.assistent.wie-komme-ich-an')}
                  </a>
                ),
              })}
            </p>
          </>
        }
        texts={TEXTE}
      />
    </Rahmen>
  );
}

export const STANDARD_DB: AnbindungEingabe = { host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms', passwort: '' };

/** Formular der Anbindung – im Assistenten und in der Werkbank. */
export function AnbindungFormular({
  wert,
  setWert,
  passwortGesetzt,
  felder,
}: {
  wert: AnbindungEingabe;
  setWert: (a: AnbindungEingabe) => void;
  passwortGesetzt: boolean;
  felder?: Record<string, string>;
}) {
  const feld = (k: keyof AnbindungEingabe, name: string, hilfe: string, typ = 'text') => (
    <Feld beschriftung={name} hinweis={hilfe} fehler={felder?.[k]}>
      <input
        type={typ}
        value={String(wert[k])}
        onChange={(x) => setWert({ ...wert, [k]: k === 'port' ? Number(x.target.value) : x.target.value })}
        autoComplete={k === 'passwort' ? 'new-password' : 'off'}
        spellCheck={false}
      />
    </Feld>
  );
  return (
    <div className="raster">
      {feld('host', t('einrichtung.assistent.server'), t('einrichtung.assistent.name-des-datenbank-containers'))}
      {feld('port', t('einrichtung.assistent.port'), t('einrichtung.assistent.meist-5432'), 'number')}
      {feld('datenbank', t('einrichtung.assistent.datenbank'), t('einrichtung.assistent.meist-dms'))}
      {feld('benutzer', t('einrichtung.assistent.benutzer'), t('einrichtung.assistent.meist-dms'))}
      {feld(
        'passwort',
        t('einrichtung.assistent.passwort'),
        passwortGesetzt ? t('einrichtung.assistent.leer-lassen-bisheriges-behalten') : t('einrichtung.assistent.db-password-aus-der'),
        'password',
      )}
    </div>
  );
}

export function PruefungAnzeige({ p }: { p: AnbindungPruefung }) {
  if (p.ok)
    return (
      <div className="hinweis gut">
        <p>
          {tn('einrichtung.assistent.postgresql', {
            b: <strong>{t('einrichtung.assistent.verbindung-klappt')}</strong>,
            split: p.postgres.split(' ')[0],
            wert: p.eingerichtet
              ? t('einrichtung.assistent.darin-gibt-es-schon', { anzahl: p.benutzer })
              : t('einrichtung.assistent.die-datenbank-ist-leer'),
          })}
        </p>
      </div>
    );
  return (
    <div className="hinweis schlecht">
      <p>
        <strong>{p.text}</strong>
      </p>
      <details>
        <summary className="leise klein">{t('einrichtung.assistent.technische-meldung')}</summary>
        <p className="mono klein">{p.technisch}</p>
      </details>
    </div>
  );
}

function DatenbankSchritt({ status, weiter }: { status: KontoStatus; weiter: () => Promise<void> }) {
  const e = status.einrichtung!;
  const v = e.anbindung;
  // Aus einer Konfigurationsdatei (#806) vorbelegt – das Passwort steht nie darin.
  const datei = useAssistent().answers.sammlung.datenbank;
  const [a, setA] = useState<AnbindungEingabe>(
    datei
      ? { host: datei.host, port: datei.port, datenbank: datei.datenbank, benutzer: datei.benutzer, passwort: '' }
      : v
        ? { host: v.host, port: v.port, datenbank: v.datenbank, benutzer: v.benutzer, passwort: '' }
        : STANDARD_DB,
  );
  const [p, setP] = useState<AnbindungPruefung | null>(null);
  const [felder, setFelder] = useState<Record<string, string>>();
  const [startet, setStartet] = useState(false);
  const s = useSenden();
  const tu = (f: () => Promise<void>) =>
    s.los(async () => {
      setFelder(undefined);
      try {
        await f();
      } catch (x) {
        if (x instanceof ApiFehler) setFelder((x.details as { felder?: Record<string, string> })?.felder);
        throw x;
      }
    });
  if (startet)
    return (
      <Rahmen aktiv="datenbank" titel={t('einrichtung.assistent.ablago-startet')} leiste={VORHER}>
        <p className="leise">{t('einrichtung.assistent.die-datenbank-ist-verbunden')}</p>
      </Rahmen>
    );
  return (
    <Rahmen
      aktiv="datenbank"
      titel={t('einrichtung.assistent.datenbank')}
      leiste={VORHER}
      datei={{ imEinrichtungsmodus: true }}
      unter={t('einrichtung.assistent.ablago-speichert-alles-ausser')}>
      {e.fehler && (
        <div className="hinweis warn">
          <p>
            <strong>
              {t('einrichtung.assistent.klappt-es-nicht', {
                wert:
                  e.quelle === 'umgebung'
                    ? t('einrichtung.assistent.mit-database-url-aus')
                    : e.quelle === 'datei'
                      ? t('einrichtung.assistent.mit-der-gespeicherten-anbindung')
                      : t('einrichtung.assistent.die-verbindung'),
              })}
            </strong>{' '}
            {e.fehler}
          </p>
          <p className="leise klein">{t('einrichtung.assistent.korrigiere-die-angaben-hier')}</p>
        </div>
      )}
      <form
        className="stapel"
        onSubmit={(ev: FormEvent) => {
          ev.preventDefault();
          void tu(async () => setP(await einrichtungApi.einrichtungDbPruefen(a)));
        }}>
        {datei && <p className="leise klein">{t('einrichtung.datenbank.datei')}</p>}
        <AnbindungFormular
          wert={a}
          setWert={(x) => {
            setA(x);
            setP(null);
          }}
          passwortGesetzt={!!v?.passwortGesetzt}
          felder={felder}
        />
        {p && <PruefungAnzeige p={p} />}
        {s.fehler && <p className="fehlertext">{s.fehler}</p>}
        <div className="knoepfe">
          <Knopf art={p?.ok ? 'neben' : 'haupt'} type="submit" laeuft={s.sendet} laeuftText={t('einrichtung.assistent.pruefe')}>
            {t('einrichtung.assistent.verbindung-pruefen')}
          </Knopf>
          {p && !p.ok && p.art === 'datenbank_fehlt' && p.anlegenMoeglich && (
            <Knopf gesperrt={s.sendet} onClick={() => void tu(async () => setP(await einrichtungApi.einrichtungDbAnlegen(a)))}>
              {t('einrichtung.assistent.datenbank-anlegen', { datenbank: a.datenbank })}
            </Knopf>
          )}
          {p?.ok && (
            <Knopf
              art="haupt"
              gesperrt={s.sendet}
              onClick={() =>
                void tu(async () => {
                  // Geplanter Neustart (#1747): Die Seite zeigt „Ablago startet“, danach kein grünes „Wieder erreichbar“.
                  erreichbarkeit.geplanterNeustart();
                  await einrichtungApi.einrichtungDbUebernehmen(a);
                  setStartet(true);
                  await warteBisGestartet();
                  await weiter();
                })
              }>
              {t('einrichtung.assistent.uebernehmen-und-weiter')}
            </Knopf>
          )}
        </div>
        {p && !p.ok && p.art === 'datenbank_fehlt' && !p.anlegenMoeglich && (
          <p className="leise klein">{t('einrichtung.assistent.dieser-benutzer-darf-keine')}</p>
        )}
      </form>
    </Rahmen>
  );
}

/* ---------- Angemeldet mit „Gesamte Verwaltung“: „Jetzt einrichten“ läuft weiter bzw. Abschluss ---------- */

/**
 * Nach dem Anlegen des eigenen Kontos (auch nach Neuladen): Fortschritt, Fehler und Abschluss aus dem gespeicherten
 * Stand. Ohne Stand (anderer Browser oder ein Assistent aus einer älteren Version) bleiben nur Schlüssel und
 * Notfallblatt – den Rest holt man in der Werkbank nach.
 *
 * Am PC (#2484) gibt es Ablage und Konto von Anfang an: Ist noch nichts erledigt (`sammeln`), beginnt der Assistent hier
 * mit der Sprache und sammelt wie sonst.
 */
export function AssistentAngemeldet({ pc = false, sammeln = false }: { pc?: boolean; sammeln?: boolean }) {
  const { aktualisieren, version } = useKonto();
  const st = useAssistent();
  useNeuLadenBeiNeuerVersion(!!st.run?.running, `${st.run?.finished}-${st.changing ?? st.view}`);
  const amPc = !!st.answers.technisch?.pc;
  useLayoutEffect(() => {
    // Ohne Vorschlag für die Adresse: 127.0.0.1 gilt nur auf diesem PC.
    if (pc && !amPc)
      setzeAntworten((x) => ({
        ...x,
        technisch: { code: false, datenbank: false, pc },
        sammlung: { ...x.sammlung, optional: { ...x.sammlung.optional, adresse: '' } },
      }));
    if (!st.run && !sammeln) unterbrochenerLauf();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim ersten Anzeigen prüfen
  if (sammeln && !st.run && amPc) {
    if (!st.answers.spracheGewaehlt)
      return <SprachSchritt uebernehmen={async (sprache) => void (await einrichtungApi.einrichtungAmPc({ sprache }))} />;
    return <Sammelassistent zurWahl={zurSprache} abschliessen={aktualisieren} version={version} />;
  }
  if (!st.run) return <p className="leise mittig">{t('einrichtung.assistent.lade')}</p>;
  return <Sammelassistent zurWahl={amPc ? zurSprache : () => {}} abschliessen={aktualisieren} version={version} />;
}
