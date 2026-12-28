import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import {
  CUSTOSHOME,
  HOME_ASSISTANT,
  HOMEY,
  IPHONE,
  koppelArt,
  schluesselArt,
  THUNDERBIRD,
  zeigeKoppelcode,
  koppelcodeAus,
  type KoppelArt,
  type SchluesselArt,
} from '../../../shared/src/geraete';
import { gebietsschema } from '../../../shared/src/sprache';
import { kontoApi, type Kopplung, type VerbundenesGeraet } from '../api/konto';
import { Etikett, Feld, Knopf, Knopfleiste, KnopfLink, Schrittleiste, useSchrittAnfang } from '../bausteine';
import { useKonto } from '../konto';
import { geheZu, Link, useOrt } from '../ort';
import { t, tn } from '../sprache';
import { AppVerbinden, NurAmPc } from './AppVerbinden';
import { useNetzadresse } from './netzadresse';

/**
 * Meine Geräte (#1922): Programme und Geräte, die die Person mit ihrem Ablago verbunden hat, und der Weg „Neues Gerät
 * verbinden“. Aus Sicht der Person gibt es keine API und keine Schlüssel: Ablago fragt, was es ist, zeigt eine kurze
 * Anleitung und kümmert sich um den passenden Schlüssel (Stufe aus `shared/src/geraete.ts`, nie frei gewählt).
 *
 *   /profil/meine-geraete                         die Liste
 *   /profil/meine-geraete/verbinden               „Was möchtest du verbinden?“
 *   /profil/meine-geraete/verbinden/thunderbird   Thunderbird in drei Schritten, Koppeln per Code (#1921)
 *   /profil/meine-geraete/verbinden/iphone        die Ablago-App auf iPhone und iPad, mit QR-Code (AppVerbinden)
 *   /profil/meine-geraete/verbinden/iphone/code   dasselbe per Code, ohne QR-Code (#2369)
 *   /profil/meine-geraete/verbinden/homey         Homey, Home Assistant, CustosHome: Schlüssel zum Eintragen (#2197)
 *
 * Seit #2197 steht jeder eigene Schlüssel in der Liste, auch einer, den die Person unter Schnittstellen selbst angelegt
 * hat (etwa für ein MCP-Programm) – so sieht sie an einer Stelle alles, was in ihr Ablago kommt.
 *
 * Erster Schritt (Thomas 16.12.2026): Mailprogramm → Thunderbird und „Etwas anderes / für Fachleute“.
 */
const BASIS = '/profil/meine-geraete';

export function MeineGeraeteSeite() {
  const { pfad } = useOrt();
  const teile = pfad.split('/').filter(Boolean);
  const perCode = teile[2] === 'verbinden' ? koppelArt(teile[3]) : undefined;
  if (perCode?.kennung === IPHONE.kennung && teile[4] !== 'code')
    return <AppVerbinden zurueck={`${BASIS}/verbinden`} liste={BASIS} perCode={`${BASIS}/verbinden/${IPHONE.kennung}/code`} />;
  if (perCode) return <PerCodeVerbinden key={perCode.kennung} art={perCode} />;
  const art = teile[2] === 'verbinden' ? schluesselArt(teile[3]) : undefined;
  if (art) return <SchluesselVerbinden art={art} />;
  if (teile[2] === 'verbinden') return <WasVerbinden />;
  return <GeraeteListe />;
}

/** „vor 3 Minuten“, „vor 4 Monaten“ – in Worten, nicht auf die Sekunde. */
function vorWann(iso: string, jetzt = Date.now()): string {
  const f = new Intl.RelativeTimeFormat(gebietsschema(), { numeric: 'auto' });
  const s = Math.round((Date.parse(iso) - jetzt) / 1000);
  const stufen: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 365 * 86400],
    ['month', 30 * 86400],
    ['week', 7 * 86400],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [einheit, sek] of stufen) if (Math.abs(s) >= sek) return f.format(Math.round(s / sek), einheit);
  return t('profil.geraete.gerade-eben');
}

function GeraeteListe() {
  const { vertretung } = useKonto();
  const [liste, setListe] = useState<VerbundenesGeraet[] | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const laden = useCallback(async () => {
    try {
      setListe(await kontoApi.geraete());
    } catch (e) {
      setMeldung({ art: 'schlecht', text: (e as Error).message });
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);
  async function trennen(g: VerbundenesGeraet) {
    setMeldung(undefined);
    try {
      await kontoApi.geraetTrennen(g.id);
      setMeldung({ art: 'gut', text: t('profil.geraete.getrennt', { name: g.name }) });
      await laden();
    } catch (e) {
      setMeldung({ art: 'schlecht', text: (e as Error).message });
    }
  }
  return (
    <div className="blatt" data-anker="konto.geraete">
      <h2 className="h3">{t('profil.geraete.titel')}</h2>
      <p className="leise">{t('profil.geraete.einleitung')}</p>
      {liste === null ? (
        <p className="leise">{t('profil.profil.lade')}</p>
      ) : liste.length === 0 ? (
        <p className="leise">{t('profil.geraete.noch-keine')}</p>
      ) : (
        <ul className="sitzungsliste">
          {liste.map((g) => (
            <li key={g.id}>
              <div>
                <strong>{g.name}</strong> <Etikett>{t.frei(`api.stufe.${g.recht}`)}</Etikett>
                <span className="leise klein blockzeile">
                  {g.zuletztBenutzt
                    ? t('profil.geraete.zuletzt', { wann: vorWann(g.zuletztBenutzt) })
                    : t('profil.geraete.noch-nie', { wann: vorWann(g.erstellt) })}
                </span>
                {!g.art && (
                  <span className="leise klein blockzeile">
                    {tn('profil.geraete.eigener-schluessel', {
                      link: (
                        <Link to="/profil/schnittstellen/api-schluessel" className="verweis">
                          {t('profil.geraete.eigener-schluessel-link')}
                        </Link>
                      ),
                    })}
                  </span>
                )}
                {g.langeNicht && <p className="leise klein">{t('profil.geraete.lange-nicht', { name: g.name })}</p>}
              </div>
              {!vertretung && (
                <Knopf
                  art="gefahr"
                  symbol="abmelden"
                  rueckfrage={{
                    titel: t('profil.geraete.trennen.frage', { name: g.name }),
                    text: t('profil.geraete.trennen.text', { name: g.name }),
                    ja: t('profil.geraete.trennen'),
                  }}
                  onClick={() => trennen(g)}>
                  {t('profil.geraete.trennen')}
                </Knopf>
              )}
            </li>
          ))}
        </ul>
      )}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
      {!vertretung && (
        <div className="knoepfe">
          <KnopfLink to={`${BASIS}/verbinden`} art="haupt">
            {t('profil.geraete.verbinden')}
          </KnopfLink>
        </div>
      )}
      {!!liste?.length && <p className="leise klein">{t('profil.geraete.unbekannt')}</p>}
      <p className="leise klein">
        {t('profil.geraete.browser')}{' '}
        <Link to="/profil/sicherheit/geraete" className="verweis">
          {t('profil.gliederung.geraete')}
        </Link>
      </p>
    </div>
  );
}

/** „Was möchtest du verbinden?“ – Kacheln je Art: Handy, Mailprogramm, Zuhause, Assistent und „für Fachleute“ (#2197). */
function WasVerbinden() {
  const wahl = [
    {
      to: `${BASIS}/verbinden/${IPHONE.kennung}`,
      titel: t('profil.geraete.kachel.handy'),
      unter: t('profil.geraete.kachel.handy.unter'),
    },
    {
      to: `${BASIS}/verbinden/${THUNDERBIRD.kennung}`,
      titel: t('profil.geraete.kachel.mailprogramm'),
      unter: t('profil.geraete.kachel.mailprogramm.unter'),
    },
    ...[HOMEY, HOME_ASSISTANT].map((a) => ({
      to: `${BASIS}/verbinden/${a.kennung}`,
      titel: `${t('profil.geraete.kachel.zuhause')}: ${a.name}`,
      unter: t('profil.geraete.kachel.zuhause.unter'),
    })),
    {
      to: `${BASIS}/verbinden/${CUSTOSHOME.kennung}`,
      titel: `${t('profil.geraete.kachel.assistent')}: ${CUSTOSHOME.name}`,
      unter: t('profil.geraete.kachel.assistent.unter'),
    },
    {
      to: '/profil/schnittstellen/api-schluessel',
      titel: t('profil.geraete.kachel.fachleute'),
      unter: t('profil.geraete.kachel.fachleute.unter'),
    },
  ];
  return (
    <div className="blatt" data-anker="konto.geraete.verbinden">
      <p>
        <Link to={BASIS} className="verweis">
          {t('profil.geraete.zurueck')}
        </Link>
      </p>
      <h2 className="h3">{t('profil.geraete.was')}</h2>
      <ul className="mappenliste kontopunkte">
        {wahl.map((w) => (
          <li key={w.to}>
            <Link to={w.to} className="eintrag werk">
              <span className="titel">{w.titel}</span>
              <span className="unter">{w.unter}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="leise klein">{t('profil.geraete.spaeter')}</p>
    </div>
  );
}

/**
 * Homey, Home Assistant oder CustosHome verbinden (#2197): Diese Programme koppeln sich nicht per Code, sondern bekommen
 * Adresse und Schlüssel eingetragen. Ablago sagt, was der Schlüssel darf, legt ihn mit der Stufe aus der Geräte-Tabelle
 * an und zeigt ihn genau einmal. Danach steht das Programm unter Meine Geräte.
 */
function SchluesselVerbinden({ art }: { art: SchluesselArt }) {
  const { vertretung } = useKonto();
  const [schluessel, setSchluessel] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [kopiert, setKopiert] = useState<'adresse' | 'schluessel' | null>(null);
  const adresse = location.origin;
  const name = art.name;
  const kopieren = (was: 'adresse' | 'schluessel', text: string) =>
    navigator.clipboard?.writeText(text).then(
      () => setKopiert(was),
      () => {},
    );
  async function erzeugen() {
    setFehler(undefined);
    try {
      setSchluessel((await kontoApi.geraetSchluessel(art.kennung)).schluessel);
    } catch (x) {
      setFehler((x as Error).message);
    }
  }
  return (
    <div className="blatt stapel" data-anker="konto.geraete.schluessel">
      <p>
        <Link to={`${BASIS}/verbinden`} className="verweis">
          {t('profil.geraete.zurueck-wahl')}
        </Link>
      </p>
      <h2 className="h3">{t('profil.geraete.s.titel', { name })}</h2>
      <p className="leise">{t.frei(`profil.geraete.s.darf.${art.recht}`, { name })}</p>
      {art.recht === 'zaehler' && <p className="leise klein">{t('profil.geraete.s.mehrere', { name })}</p>}
      {fehler && <p className="fehlertext">{fehler}</p>}
      {!schluessel ? (
        !vertretung && (
          <div className="knoepfe">
            <Knopf art="haupt" onClick={erzeugen}>
              {t('profil.geraete.s.erzeugen')}
            </Knopf>
          </div>
        )
      ) : (
        <div className="hinweis gut stapel" role="status">
          <p>{t('profil.geraete.s.fertig', { name })}</p>
          <Feld beschriftung={t('profil.geraete.tb.adresse')}>
            <input className="mono" readOnly value={adresse} onFocus={(e) => e.target.select()} />
          </Feld>
          <div className="knoepfe">
            <Knopf onClick={() => kopieren('adresse', adresse)}>
              {kopiert === 'adresse' ? t('profil.apischluessel.kopiert') : t('profil.apischluessel.kopieren')}
            </Knopf>
          </div>
          <Feld beschriftung={t('profil.geraete.s.schluessel')}>
            <input className="mono" readOnly value={schluessel} onFocus={(e) => e.target.select()} />
          </Feld>
          <div className="knoepfe">
            <Knopf onClick={() => kopieren('schluessel', schluessel)}>
              {kopiert === 'schluessel' ? t('profil.apischluessel.kopiert') : t('profil.apischluessel.kopieren')}
            </Knopf>
          </div>
        </div>
      )}
      <div className="knoepfe">
        {art.anleitung && (
          <KnopfLink href={art.anleitung} neuesFenster>
            {t('profil.geraete.s.anleitung', { name })}
          </KnopfLink>
        )}
        {schluessel && (
          <Knopf art="haupt" onClick={() => geheZu(BASIS)}>
            {t('profil.geraete.zur-liste')}
          </Knopf>
        )}
      </div>
    </div>
  );
}

/** Die Texte je Gerät, das sich per Code verbindet: gleicher Weg, andere Worte. */
function koppelTexte(art: KoppelArt) {
  if (art.kennung === IPHONE.kennung)
    return {
      titel: t('profil.geraete.ip.titel'),
      darf: t('profil.geraete.ip.darf'),
      schrittHolen: t('profil.geraete.ip.schritt.app'),
      holen: t('profil.geraete.ip.app.text'),
      holenKnopf: t('profil.geraete.ip.anleitung'),
      adresse: t('profil.geraete.ip.adresse.text'),
      codeEingeben: t('profil.geraete.ip.code.text'),
      code: t('profil.geraete.ip.code'),
      frage: (code: string) => t('profil.geraete.ip.frage', { name: art.name, code }),
      recht: t('profil.geraete.ip.frage.recht'),
      verbunden: t('profil.geraete.ip.verbunden', { name: art.name }),
      verbundenText: t('profil.geraete.ip.verbunden.text'),
      abgelehnt: t('profil.geraete.ip.abgelehnt'),
    };
  return {
    titel: t('profil.geraete.tb.titel'),
    darf: t('profil.geraete.tb.darf'),
    schrittHolen: t('profil.geraete.tb.schritt.installieren'),
    holen: t('profil.geraete.tb.installieren.text'),
    holenKnopf: t('profil.geraete.tb.herunterladen'),
    adresse: t('profil.geraete.tb.adresse.text'),
    codeEingeben: t('profil.geraete.tb.code.text'),
    code: t('profil.geraete.tb.code'),
    frage: (code: string) => t('profil.geraete.tb.frage', { name: art.name, code }),
    recht: t('profil.geraete.tb.frage.recht', { name: art.name }),
    verbunden: t('profil.geraete.tb.verbunden'),
    verbundenText: t('profil.geraete.tb.verbunden.text'),
    abgelehnt: t('profil.geraete.tb.abgelehnt'),
  };
}

/** Schritt „Adresse“: was die Person im Gerät einträgt. */
function AdressSchritt({ art, text, zurueck, weiter }: { art: KoppelArt; text: string; zurueck: () => void; weiter: () => void }) {
  const [kopiert, setKopiert] = useState(false);
  const netz = useNetzadresse();
  // Ein Programm auf diesem Rechner (Thunderbird) nimmt die Adresse, wie sie im Browser steht; ein iPhone braucht die im Netz.
  const fuersIPhone = art.kennung === IPHONE.kennung;
  const adresse = fuersIPhone && netz ? netz.adresse : location.origin;
  return (
    <>
      {fuersIPhone && netz?.gesperrt && <NurAmPc />}
      <p>{text}</p>
      <Feld beschriftung={t('profil.geraete.tb.adresse')}>
        <input className="mono" readOnly value={adresse} onFocus={(e) => e.target.select()} />
      </Feld>
      <div className="knoepfe">
        <Knopf
          onClick={() =>
            navigator.clipboard?.writeText(adresse).then(
              () => setKopiert(true),
              () => {},
            )
          }>
          {kopiert ? t('profil.apischluessel.kopiert') : t('profil.apischluessel.kopieren')}
        </Knopf>
      </div>
      <Knopfleiste>
        <Knopf onClick={zurueck}>{t('pakete.ablauf.zurueck-schritt')}</Knopf>
        <Knopf art="haupt" onClick={weiter}>
          {t('profil.geraete.weiter')}
        </Knopf>
      </Knopfleiste>
    </>
  );
}

/** Per Code verbinden (#1921, #2369): Erweiterung oder App holen, Adresse eintragen, Code bestätigen. */
function PerCodeVerbinden({ art }: { art: KoppelArt }) {
  const texte = koppelTexte(art);
  const [schritt, setSchritt] = useState(0);
  const [code, setCode] = useState('');
  const [anfrage, setAnfrage] = useState<(Kopplung & { code: string }) | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [fertig, setFertig] = useState<'erlaubt' | 'abgelehnt' | 'gemeldet' | 'nicht-gemeldet' | null>(null);
  // Was gefragt wird, richtet sich nach dem Gerät hinter dem Code – auch wenn jemand hier einen Code aus einem anderen eingibt.
  const gefragt = koppelTexte(koppelArt(anfrage?.art) ?? art);
  const schritte = [texte.schrittHolen, t('profil.geraete.tb.schritt.adresse'), t('profil.geraete.tb.schritt.code')];

  async function pruefen(e: FormEvent) {
    e.preventDefault();
    setFehler(undefined);
    const c = koppelcodeAus(code);
    if (!c) {
      setFehler(t('profil.geraete.tb.code-form'));
      return;
    }
    try {
      setAnfrage({ ...(await kontoApi.kopplungPruefen(c)), code: c });
    } catch (x) {
      setFehler((x as Error).message);
    }
  }
  async function entscheiden(erlauben: boolean, melden = false) {
    if (!anfrage) return;
    setFehler(undefined);
    try {
      const r = await kontoApi.kopplungEntscheiden(anfrage.code, erlauben, melden);
      if (melden) setFertig(r.gemeldet ? 'gemeldet' : 'nicht-gemeldet');
      else setFertig(erlauben ? 'erlaubt' : 'abgelehnt');
    } catch (x) {
      setFehler((x as Error).message);
      setAnfrage(null);
    }
  }

  const formular = useId();
  const anfang = useSchrittAnfang<HTMLDivElement>(`${schritt}-${!!anfrage}`);
  if (fertig !== null)
    return (
      <div className="blatt" data-anker="konto.geraete.fertig">
        <div className={fertig === 'erlaubt' ? 'hinweis gut' : 'hinweis'} role="status">
          <p>
            <strong>{fertig === 'erlaubt' ? gefragt.verbunden : gefragt.abgelehnt}</strong>
          </p>
          {fertig === 'erlaubt' && <p>{gefragt.verbundenText}</p>}
          {fertig === 'gemeldet' && <p>{t('profil.geraete.gemeldet')}</p>}
          {fertig === 'nicht-gemeldet' && <p>{t('profil.geraete.nicht-gemeldet')}</p>}
        </div>
        <Knopfleiste>
          <Knopf art="haupt" onClick={() => geheZu(BASIS)}>
            {t('profil.geraete.zur-liste')}
          </Knopf>
        </Knopfleiste>
      </div>
    );

  return (
    <div ref={anfang} tabIndex={-1} className="blatt schrittanfang" data-anker={`konto.geraete.${art.kennung}`}>
      <p>
        <Link to={`${BASIS}/verbinden`} className="verweis">
          {t('profil.geraete.zurueck-wahl')}
        </Link>
      </p>
      <h2 className="h3">{texte.titel}</h2>
      <p className="leise">{texte.darf}</p>
      <Schrittleiste schritte={schritte} aktiv={schritt} klick={(i) => (i < schritt ? () => setSchritt(i) : null)} />
      {schritt === 0 && (
        <>
          <p>{texte.holen}</p>
          <Knopfleiste>
            <KnopfLink href={art.download} neuesFenster>
              {texte.holenKnopf}
            </KnopfLink>
            <Knopf art="haupt" onClick={() => setSchritt(1)}>
              {t('profil.geraete.weiter')}
            </Knopf>
          </Knopfleiste>
        </>
      )}
      {schritt === 1 && <AdressSchritt art={art} text={texte.adresse} zurueck={() => setSchritt(0)} weiter={() => setSchritt(2)} />}
      {schritt === 2 && !anfrage && (
        <form id={formular} onSubmit={(e) => void pruefen(e)}>
          <p>{texte.codeEingeben}</p>
          <Feld beschriftung={texte.code} fehler={fehler} hinweis={t('profil.geraete.tb.code.hinweis')}>
            <input
              className="mono"
              value={code}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={12}
              placeholder="K7PX-3MNA"
              onChange={(e) => setCode(e.target.value)}
            />
          </Feld>
          <Knopfleiste>
            <Knopf onClick={() => setSchritt(1)}>{t('pakete.ablauf.zurueck-schritt')}</Knopf>
            <Knopf art="haupt" type="submit" form={formular}>
              {t('profil.geraete.weiter')}
            </Knopf>
          </Knopfleiste>
        </form>
      )}
      {schritt === 2 && anfrage && (
        <div className="hinweis stapel">
          <p>
            <strong>{gefragt.frage(zeigeKoppelcode(anfrage.code))}</strong>
          </p>
          <p className="leise">{gefragt.recht}</p>
          <p>
            <strong>{t('profil.geraete.selbst')}</strong> {t('profil.geraete.selbst.text')}
          </p>
          {fehler && <p className="fehlertext">{fehler}</p>}
          <Knopfleiste>
            <Knopf onClick={() => entscheiden(false)}>{t('profil.geraete.tb.ablehnen')}</Knopf>
            <Knopf symbol="warnung" onClick={() => entscheiden(false, true)}>
              {t('profil.geraete.melden')}
            </Knopf>
            <Knopf art="haupt" onClick={() => entscheiden(true)}>
              {t('profil.geraete.tb.erlauben')}
            </Knopf>
          </Knopfleiste>
        </div>
      )}
    </div>
  );
}
