import { Bereich, Etikett, etikettArt, HakenFeld, Knopf, Wahlhaken, type Klappe } from '../bausteine';
import { useState, type ReactNode } from 'react';
import { Symbol } from '../Symbol';
import { betriebApi, type SicherungEintrag, type SicherungsPlan, type SicherungStand } from '../api/betrieb';
import { t, tn } from '../sprache';
import { useHandbuch } from '../Hilfe';
import { gebietsschema } from '../../../shared/src/sprache';
import { huellenDateiname } from '../../../shared/src/sicherungshuelle';
import { heikelLaden } from '../verwaltungsmodus';
import { bytes, externStatus, zeit, zielName } from './sicherungFormat';
import { Ausgeblendete, ausListeNehmen, EntfernteZeile, EntferntKopf, mitEntfernten, useHolen } from './SicherungEntfernt';
import { ArtMitWozu } from './SicherungWozu';

/**
 * Liste der Sicherungen (#103, #975, #986) mit Mehrfachauswahl (#1169): Haken je Sicherung, „Alle auswählen“ und
 * „Ausgewählte löschen (n)“ mit einer Rückfrage für alle (Anzahl, Zeitraum, frei werdender Platz). Keine Sicherung hat
 * einen Sonderschutz (#1310): „Alle auswählen“ wählt wirklich alle, die Rückfrage ist der Schutz – sind alle gewählt,
 * sagt sie, dass danach lokal keine mehr da ist. Gelöscht werden genau die gewählten (nach Namen; eine später
 * hinzugekommene ist nie dabei), nacheinander mit Fortschritt; was scheitert, bleibt gewählt und steht mit Grund über der
 * Liste. Darüber ein Hinweis, was die Aufbewahrung von selbst wegräumt.
 */

const beginnVon = (x: SicherungEintrag) => x.meta?.beginn ?? x.schlank?.beginn ?? null;

/** Gewählt (#1169, #1310): die Sicherungen der Liste, deren Name in der Auswahl steht – keine darüber hinaus. */
export const gewaehlteSicherungen = (liste: SicherungEintrag[], auswahl: ReadonlySet<string>) => liste.filter((x) => auswahl.has(x.name));

/** Hinweis auf die Aufbewahrung (#1169): was Ablago von selbst wegräumt, mit Link zur Einstellung darunter. */
function Aufbewahrung({ plan, nurNeueste }: { plan: SicherungsPlan; nurNeueste: boolean }) {
  const a = plan.aufbewahrung;
  const text = nurNeueste
    ? t('werkbank.sicherung.liste.aufbewahrung.neueste')
    : t('werkbank.sicherung.liste.aufbewahrung', { taeglich: a.taeglich, woechentlich: a.woechentlich, monatlich: a.monatlich });
  return (
    <p className="leise klein">
      {text}{' '}
      <a href="#zeitplan" className="verweis">
        {t('werkbank.sicherung.liste.aufbewahrung.aendern')}
      </a>
    </p>
  );
}

/**
 * Zelle „Wo“: „lokal ✓ · extern ✓ geprüft“ – je Paket ein Teil, Einzelheiten im Titel. `amZiel` (#976): Pakete, deren
 * Ziel die Sicherung ebenfalls führt, ohne dass Ablago einen Stand dazu hat (z. B. nach dem Neuaufsetzen).
 */
function OrtZelle({ e, s }: { e: SicherungEintrag; s: SicherungStand }) {
  const extern = s.zustand.extern;
  const amZiel = s.entfernt?.auchAmZiel[e.name] ?? [];
  const staende = Object.entries(e.extern ?? {});
  const nurListe = amZiel.filter((id) => !e.extern?.[id]);
  const mehrere = staende.length + nurListe.length > 1;
  return (
    <span className="ort-zelle">
      <span className="gutertext">
        {t('werkbank.sicherung.extern.lokal')} <Symbol name="haken" />
      </span>
      {staende.map(([id, s]) => {
        const ok = s.status === 'geprueft' || s.status === 'hochgeladen';
        const name = extern ? zielName(extern, id) : id;
        const titel = [name, s.ziel, s.grund, t('werkbank.sicherung.extern.stand', { datum: zeit(s.am) })].filter(Boolean).join(' – ');
        return (
          <span key={id} title={titel}>
            {' · '}
            <span className={s.status === 'fehlgeschlagen' ? 'fehlertext' : s.status === 'geprueft' ? 'gutertext' : ok ? '' : 'leise'}>
              {mehrere ? `${name}: ` : ''}
              {t('werkbank.sicherung.extern.extern')}{' '}
              {s.status === 'fehlgeschlagen' ? (
                <Symbol name="warnung" />
              ) : s.status === 'geprueft' ? (
                <Symbol name="haken" />
              ) : s.status === 'offen' || s.status === 'laeuft' ? (
                <Symbol name="stoppuhr" />
              ) : null}{' '}
              {externStatus(s)}
            </span>
          </span>
        );
      })}
      {nurListe.map((id) => (
        <span key={id}>
          {' · '}
          <span className="gutertext">
            {mehrere ? `${extern ? zielName(extern, id) : id}: ` : ''}
            {t('werkbank.sicherung.entfernt.am-ziel')} <Symbol name="haken" />
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * Nach „Herunterladen“ (#975): der Hinweis auf das Notfallblatt, Größe und Prüfsumme zum späteren Prüfen der Kopie. Die
 * Datei genügt zum Einspielen (#1611) – getrennt aufbewahren muss man nur den Schlüssel. Mit Metadaten kommt sie seit
 * #1721 als selbsterklärende ZIP (Name mit „Wozu?“ und Version, wie der Server ihn vergibt).
 */
function Heruntergeladen({ e, schliessen }: { e: SicherungEintrag; schliessen(): void }) {
  const handbuch = useHandbuch();
  const sha = e.meta?.sha256 ?? e.schlank?.sha256 ?? null;
  const beginn = beginnVon(e);
  const zip = !!e.meta?.sha256;
  return (
    <div className="hinweis info" role="status">
      <p>
        <strong>{t('werkbank.sicherung.laden.notfallblatt')}</strong>{' '}
        {zip
          ? t('werkbank.sicherung.laden.text-zip', { zeit: beginn ? zeit(beginn) : e.name })
          : t('werkbank.sicherung.laden.text', { zeit: beginn ? zeit(beginn) : e.name })}
      </p>
      <dl className="eigenschaften">
        <dt>{t('werkbank.sicherung.laden.datei')}</dt>
        <dd className="mono">{zip ? huellenDateiname(e.name, e.meta) : `${e.name}.dms-sicherung`}</dd>
        <dt>{zip ? t('werkbank.sicherung.laden.groesse-zip') : t('werkbank.sicherung.groesse')}</dt>
        <dd>{t('werkbank.sicherung.laden.bytes', { bytes: bytes(e.bytes), genau: e.bytes.toLocaleString(gebietsschema()) })}</dd>
        <dt>{zip ? t('werkbank.sicherung.laden.sha256-zip') : t('werkbank.sicherung.laden.sha256')}</dt>
        <dd className="mono umbruch">{sha ?? t('werkbank.sicherung.metadaten-fehlen')}</dd>
      </dl>
      {/* #1611: Ein Download ist eine Datei – getrennt aufbewahren nur den Schlüssel. */}
      <p>{zip ? t('werkbank.sicherung.laden.eine-datei-zip') : t('werkbank.sicherung.laden.eine-datei')}</p>
      <div className="knoepfe">
        <a href={`${handbuch('admin', 'sicherung/')}#kopie-prufen`} target="_blank" rel="noreferrer" className="verweis">
          {t('werkbank.sicherung.laden.handbuch')}
        </a>
        <Knopf groesse="klein" onClick={schliessen}>
          {t('werkbank.sicherung.laden.schliessen')}
        </Knopf>
      </div>
    </div>
  );
}

/**
 * Rückfrage für die Auswahl (#1169): Anzahl, Zeitraum und frei werdender Platz; sind alle lokalen Sicherungen gewählt
 * (`alle`), dazu, dass danach lokal keine mehr da ist (#1310).
 */
export function sammelFrage(auswahl: SicherungEintrag[], alle: boolean) {
  const zeiten = auswahl
    .map(beginnVon)
    .filter((x): x is string => !!x)
    .sort();
  const platz = bytes(auswahl.reduce((n, x) => n + x.bytes, 0));
  const zeitraum = !zeiten.length
    ? ''
    : zeiten.length === 1 || zeiten[0] === zeiten.at(-1)
      ? t('werkbank.sicherung.liste.frage.zeitpunkt', { zeit: zeit(zeiten[0]) })
      : t('werkbank.sicherung.liste.frage.zeitraum', { von: zeit(zeiten[0]), bis: zeit(zeiten.at(-1)!) });
  return {
    titel: t('werkbank.sicherung.liste.frage.titel', { anzahl: auswahl.length }),
    text: `${zeitraum}${t('werkbank.sicherung.liste.frage.text', { platz })}${alle ? ` ${t('werkbank.sicherung.liste.frage.alle')}` : ''}`,
    ja: t('werkbank.sicherung.endgueltig-loeschen'),
  };
}

type Fehlschlag = { name: string; wann: string; grund: string };

/**
 * Leiste über der Liste (#1169): „Alle auswählen“ und „Ausgewählte löschen (n)“; daneben „Aus der Liste nehmen (n)“
 * (#1320), sobald es Sicherungen gibt, die nur außer Haus liegen. Jeder Knopf ist nur aktiv, wenn er auf alle gewählten
 * passt – sonst gesperrt mit Grund (Leitsatz 6).
 */
function AuswahlLeiste(p: {
  waehlbar: string[];
  gewaehlt: SicherungEintrag[];
  entferntGewaehlt: unknown[];
  mitEntfernten: boolean;
  alle: boolean;
  gesperrt: boolean;
  setAuswahl(x: Set<string>): void;
  loeschen(): void;
  ausblenden(): void;
}) {
  const n = p.gewaehlt.length + p.entferntGewaehlt.length;
  return (
    <div className="zeile sicherung-auswahl">
      <HakenFeld beschriftung={t('werkbank.sicherung.liste.alle')}>
        <input
          type="checkbox"
          disabled={!p.waehlbar.length || p.gesperrt}
          checked={!!p.waehlbar.length && p.gewaehlt.length === p.waehlbar.length}
          onChange={(x) => p.setAuswahl(x.target.checked ? new Set(p.waehlbar) : new Set())}
        />
      </HakenFeld>
      {n > 0 && (
        <Knopf
          art="gefahr"
          symbol="geloescht"
          gesperrt={p.gesperrt || (p.entferntGewaehlt.length > 0 && t('werkbank.sicherung.liste.loeschen.gesperrt'))}
          rueckfrage={sammelFrage(p.gewaehlt, p.alle)}
          onClick={p.loeschen}>
          {t('werkbank.sicherung.liste.loeschen', { anzahl: n })}
        </Knopf>
      )}
      {p.mitEntfernten && n > 0 && (
        <Knopf gesperrt={p.gesperrt || (p.gewaehlt.length > 0 && t('werkbank.sicherung.ausblenden.gesperrt'))} onClick={p.ausblenden}>
          {t('werkbank.sicherung.ausblenden.anzahl', { anzahl: n })}
        </Knopf>
      )}
    </div>
  );
}

/** Zeile der Tabelle: Haken, Angaben, Herunterladen · Prüfen · Löschen. */
function Zeile({
  x,
  s,
  ortSpalte,
  an,
  waehle,
  fehlschlag,
  art,
  aktionen,
}: {
  x: SicherungEintrag;
  s: SicherungStand;
  ortSpalte: boolean;
  an: boolean;
  waehle(an: boolean): void;
  fehlschlag?: Fehlschlag;
  /** Art mit „Wozu?“ (#1529). */
  art: ReactNode;
  aktionen: ReactNode;
}) {
  const beginn = beginnVon(x);
  const wann = beginn ? zeit(beginn) : x.name;
  return (
    <tr className={an ? 'an' : undefined}>
      <td className="sicherung-wahl">
        <Wahlhaken an={an} setze={waehle} beschriftung={t('werkbank.sicherung.liste.waehlen', { zeit: wann })} />
      </td>
      <td className="kurz" title={x.name}>
        {wann}
        {fehlschlag && (
          <>
            {' '}
            <Etikett art="schlecht" title={fehlschlag.grund}>
              {t('werkbank.sicherung.liste.nicht-geloescht')}
            </Etikett>
          </>
        )}
      </td>
      <td>
        {x.meta ? (
          art
        ) : x.schlank ? (
          <span className="leise">{t('werkbank.sicherung.extern.zurueck')}</span>
        ) : (
          <span className="leise">{t('werkbank.sicherung.nur-datei')}</span>
        )}
        {x.meta && s.zustand.fingerabdruck && x.meta.verschluesselung.fingerabdruck !== s.zustand.fingerabdruck && (
          <>
            {' '}
            <Etikett
              art="warn"
              title={t('werkbank.sicherung.schluessel-braucht-das-notfallblatt', { fingerabdruck: x.meta.verschluesselung.fingerabdruck })}>
              {t('werkbank.sicherung.frueherer-schluessel')}
            </Etikett>
          </>
        )}
      </td>
      <td className="rechts kurz">{bytes(x.bytes)}</td>
      <td>
        {x.meta
          ? t('werkbank.sicherung.mappen-dateien', {
              mappen: x.meta.anzahl.mappen.toLocaleString(gebietsschema()),
              dateien: x.meta.anzahl.dateien.toLocaleString(gebietsschema()),
            })
          : '–'}
        {x.meta && <span className="leise klein"> {t('werkbank.sicherung.ablago', { dms: x.meta.umgebung.dms })}</span>}
      </td>
      {ortSpalte && (
        <td>
          <OrtZelle e={x} s={s} />
        </td>
      )}
      <td>
        {x.pruefung ? (
          <Etikett
            art={etikettArt(x.pruefung.ok ? 'gut' : 'schlecht')}
            title={t('werkbank.sicherung.geprueft', { zeit: zeit(x.pruefung.am) })}>
            {x.pruefung.ok ? t('werkbank.sicherung.unveraendert') : t('werkbank.sicherung.weicht-ab')}
          </Etikett>
        ) : (
          <span className="leise">–</span>
        )}
      </td>
      <td>
        {x.probe ? (
          <Etikett art={etikettArt(x.probe.ok ? 'gut' : 'schlecht')} title={`${zeit(x.probe.am)}: ${x.probe.info}`}>
            {x.probe.ok ? t('werkbank.sicherung.in-ordnung') : t('werkbank.sicherung.fehler')}
          </Etikett>
        ) : (
          <span className="leise">–</span>
        )}
      </td>
      <td className="kurz">
        <span className="sicherung-aktionen">{aktionen}</span>
      </td>
    </tr>
  );
}

export function SicherungListe({
  s,
  laeuft,
  laden,
  klappe,
}: {
  s: SicherungStand;
  laeuft: boolean;
  laden(): Promise<void>;
  klappe: Klappe;
}) {
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [prueft, setPrueft] = useState<string>();
  // Herunterladen (#975): Name der zuletzt geladenen Sicherung – darunter Hinweis, Größe und Prüfsumme.
  const [geladen, setGeladen] = useState<string>();
  const [auswahl, setAuswahl] = useState<Set<string>>(new Set());
  // Entfernte Sicherungen (#1320): eigene Auswahl – „Aus der Liste nehmen“ statt Löschen.
  const [entferntWahl, setEntferntWahl] = useState<Set<string>>(new Set());
  const [fortschritt, setFortschritt] = useState<{ fertig: number; gesamt: number } | null>(null);
  const [fehlschlaege, setFehlschlaege] = useState<Fehlschlag[]>([]);
  // Sicherungen mit einem früheren Schlüssel (#47).
  const alte = s.liste.filter(
    (x) => x.meta && s.zustand.fingerabdruck && x.meta.verschluesselung.fingerabdruck !== s.zustand.fingerabdruck,
  );
  // Entfernte Sicherungen (#976): mit in der Liste, nach Zeitpunkt einsortiert; Spalte „Wo“ auch für sie.
  const { zeilen, nurEntfernt, ortSpalte } = mitEntfernten(s);
  const { holt, hole } = useHolen(s, laden, (text) => setMeldung({ art: 'schlecht', text }), setGeladen);
  // Kein Sonderschutz (#1310): wählbar ist jede lokale Sicherung.
  const waehlbar = s.liste.map((x) => x.name);
  const gewaehlt = gewaehlteSicherungen(s.liste, auswahl);
  const entferntGewaehlt = nurEntfernt.filter((e) => entferntWahl.has(e.name));
  const loescht = fortschritt !== null;
  const ausblenden = (liste: typeof nurEntfernt) =>
    void tu(async () => {
      if (await ausListeNehmen(liste)) setEntferntWahl(new Set());
    });
  const waehle = (name: string, an: boolean) =>
    setAuswahl((x) => {
      const y = new Set(x);
      if (an) y.add(name);
      else y.delete(name);
      return y;
    });

  async function tu(f: () => Promise<unknown>, gut?: string) {
    setMeldung(undefined);
    try {
      await f();
      await laden();
      if (gut) setMeldung({ art: 'gut', text: gut });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  /** Ausgewählte nacheinander löschen (#1169); was scheitert, bleibt gewählt und steht mit Grund da. */
  async function sammelLoeschen() {
    const liste = gewaehlt;
    setMeldung(undefined);
    setFehlschlaege([]);
    const nicht: Fehlschlag[] = [];
    for (const [i, x] of liste.entries()) {
      setFortschritt({ fertig: i, gesamt: liste.length });
      try {
        await betriebApi.sicherungLoeschen(x.name);
      } catch (e) {
        const b = beginnVon(x);
        nicht.push({ name: x.name, wann: b ? zeit(b) : x.name, grund: (e as Error).message });
      }
    }
    setFortschritt(null);
    setFehlschlaege(nicht);
    setAuswahl(new Set(nicht.map((x) => x.name)));
    const geloescht = liste.length - nicht.length;
    if (geloescht) setMeldung({ art: 'gut', text: t('werkbank.sicherung.liste.geloescht', { anzahl: geloescht }) });
    await laden();
  }
  // „Prüfen“ (#986): läuft und Fehler in der Zeile; das Ergebnis steht danach in der Spalte „Geprüft“.
  const pruefKnopf = (name: string, moeglich: boolean) => (
    <Knopf
      gesperrt={(laeuft && prueft !== name) || !moeglich || loescht}
      laeuft={laeuft && prueft === name}
      laeuftText={t('werkbank.sicherung.prueft')}
      onClick={async () => {
        setPrueft(name);
        await betriebApi.sicherungPruefen(name);
        await laden();
      }}>
      {t('werkbank.sicherung.pruefen')}
    </Knopf>
  );
  const loeschFrage = (x: SicherungEintrag) => ({
    titel: t('werkbank.sicherung.sicherung-vom-loeschen', { wert: x.meta ? zeit(x.meta.beginn) : x.name }),
    text: t('werkbank.sicherung.sie-ist-danach-endgueltig'),
    ja: t('werkbank.sicherung.endgueltig-loeschen'),
  });
  // „Herunterladen“ (#975): heikle Handlung (frische Anmeldung), dann lädt der Browser selbst – mit Fortschritt und Abbrechen.
  const ladeKnopf = (name: string) => (
    <Knopf
      onClick={async () => {
        if (await heikelLaden(betriebApi.sicherungDateiUrl(name))) setGeladen(name);
      }}>
      {t('werkbank.sicherung.herunterladen')}
    </Knopf>
  );
  const heruntergeladen = geladen ? s.liste.find((x) => x.name === geladen) : undefined;

  return (
    <Bereich id="liste" titel={t('werkbank.sicherung.sicherungen-2')} klappe={klappe}>
      <Aufbewahrung plan={s.plan} nurNeueste={!!s.zustand.nurNeueste?.wirksam} />
      {alte.length > 0 && (
        <div className="hinweis info">
          <p>
            {tn('werkbank.sicherung.zum-wiederherstellen-brauchst-du', {
              b: <strong>{t('werkbank.sicherung.sicherungen-sind-mit-einem', { anzahl: alte.length })}</strong>,
            })}
          </p>
          <div className="knoepfe">
            <Knopf
              art="gefahr"
              symbol="geloescht"
              groesse="klein"
              gesperrt={laeuft || loescht}
              rueckfrage={{
                titel: t('werkbank.sicherung.alle-sicherungen-mit-frueherem', { anzahl: alte.length }),
                text: t('werkbank.sicherung.sie-sind-danach-endgueltig'),
                ja: t('werkbank.sicherung.endgueltig-loeschen'),
              }}
              onClick={() => {
                void tu(async () => {
                  for (const x of alte) await betriebApi.sicherungLoeschen(x.name);
                }, t('werkbank.sicherung.sicherungen-mit-frueherem-schluessel'));
              }}>
              {t('werkbank.sicherung.sicherungen-mit-frueherem-schluessel-2')}
            </Knopf>
          </div>
        </div>
      )}
      {s.entfernt && <EntferntKopf stand={s.entfernt} laden={laden} />}
      {!s.liste.length && !nurEntfernt.length ? (
        <p className="leise">
          {tn('werkbank.sicherung.noch-keine-sicherung-im', { span: <span className="mono">{s.zustand.ort.ordner}</span> })}
        </p>
      ) : (
        <>
          <AuswahlLeiste
            waehlbar={waehlbar}
            gewaehlt={gewaehlt}
            entferntGewaehlt={entferntGewaehlt}
            mitEntfernten={nurEntfernt.length > 0}
            alle={gewaehlt.length === s.liste.length}
            gesperrt={laeuft || loescht}
            setAuswahl={setAuswahl}
            loeschen={() => void sammelLoeschen()}
            ausblenden={() => ausblenden(entferntGewaehlt)}
          />
          {fortschritt && (
            <div className="stapel" role="status">
              <p>{t('werkbank.sicherung.liste.fortschritt', { fertig: fortschritt.fertig + 1, gesamt: fortschritt.gesamt })}</p>
              <progress max={fortschritt.gesamt} value={fortschritt.fertig} />
            </div>
          )}
          {meldung && (
            <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
              {meldung.text}
            </p>
          )}
          {fehlschlaege.length > 0 && (
            <div className="hinweis schlecht" role="alert">
              <p>{t('werkbank.sicherung.liste.fehlschlaege', { anzahl: fehlschlaege.length })}</p>
              <ul>
                {fehlschlaege.map((x) => (
                  <li key={x.name}>
                    {x.wann}: {x.grund}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="trefferliste">
            <table>
              <thead>
                <tr>
                  <th>
                    <span className="sr">{t('werkbank.sicherung.liste.auswahl')}</span>
                  </th>
                  <th>{t('werkbank.sicherung.zeitpunkt')}</th>
                  <th>{t('werkbank.sicherung.art')}</th>
                  <th className="rechts">{t('werkbank.sicherung.groesse')}</th>
                  <th>{t('werkbank.sicherung.inhalt')}</th>
                  {ortSpalte && <th>{t('werkbank.sicherung.extern.spalte')}</th>}
                  <th>{t('werkbank.sicherung.pruefsumme')}</th>
                  <th>{t('werkbank.sicherung.probe')}</th>
                  <th>
                    <span className="sr">{t('werkbank.sicherung.aktionen')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {zeilen.map(({ x, e }) =>
                  e ? (
                    <EntfernteZeile
                      key={`${e.paket}:${e.name}`}
                      e={e}
                      ortSpalte={ortSpalte}
                      gesperrt={laeuft || loescht}
                      holt={holt === e.name && laeuft}
                      hole={(danach) => {
                        setMeldung(undefined);
                        void hole(e, danach);
                      }}
                      an={entferntWahl.has(e.name)}
                      waehle={(an) =>
                        setEntferntWahl((w) => {
                          const y = new Set(w);
                          if (an) y.add(e.name);
                          else y.delete(e.name);
                          return y;
                        })
                      }
                      ausblenden={() => ausblenden([e])}
                    />
                  ) : (
                    x && (
                      <Zeile
                        key={x.name}
                        x={x}
                        s={s}
                        ortSpalte={ortSpalte}
                        an={auswahl.has(x.name) || geladen === x.name}
                        waehle={(an) => waehle(x.name, an)}
                        fehlschlag={fehlschlaege.find((f) => f.name === x.name)}
                        art={x.meta && <ArtMitWozu x={x} gesperrt={laeuft || loescht} laden={laden} />}
                        aktionen={
                          <>
                            {ladeKnopf(x.name)}
                            {pruefKnopf(x.name, !!(x.meta || x.schlank))}
                            <Knopf
                              art="gefahr"
                              symbol="geloescht"
                              groesse="klein"
                              gesperrt={laeuft || loescht}
                              rueckfrage={loeschFrage(x)}
                              onClick={() => {
                                void tu(() => betriebApi.sicherungLoeschen(x.name), t('werkbank.sicherung.sicherung-geloescht'));
                              }}>
                              {t('werkbank.sicherung.loeschen')}
                            </Knopf>
                          </>
                        }
                      />
                    )
                  ),
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
      {s.entfernt && <Ausgeblendete stand={s.entfernt} laden={laden} />}
      {heruntergeladen && <Heruntergeladen e={heruntergeladen} schliessen={() => setGeladen(undefined)} />}
      <p className="leise klein">{t('werkbank.sicherung.pruefen-rechnet-die-pruefsumme')}</p>
    </Bereich>
  );
}
