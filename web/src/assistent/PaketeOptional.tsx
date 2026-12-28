import { SetupProblems } from '@basis-app/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BUNDESLAENDER } from '../../../shared/src/feiertage';
import { landname } from '../../../shared/src/laender';
import { REGION_STANDARD } from '../../../shared/src/region';
import { sprache } from '../../../shared/src/sprache';
import { regionspaketId } from '../../../shared/src/pakete';
import { regionenAusRegeln, regionspaketFuer } from '../../../shared/src/regionspaket';
import { DARF_VORGABE, type PaketeGrenze } from '../../../shared/src/darf';
import { erreichbar, NOTFALLKONTAKTE_MAX, pruefeNotfallkontakt, type NotfallkontaktEingabe } from '../../../shared/src/notfallkontakte';
import { Etikett, Feld, HakenFeld, Knopf } from '../bausteine';
import { einrichtungApi } from '../api/einrichtung';
import { t } from '../sprache';
import { PaketApiKontext, type PaketApi, type PaketWahl } from '../werkbank/PaketAblauf';
import { PaketeDazuholen } from '../werkbank/PaketeDazuholen';
import { MailSammeln, type MailGriff } from '../werkbank/MailVersand';
import { eingabeFehler, KontaktFormular, leererKontakt } from '../werkbank/NotfallkontaktFormular';
import { Schrittformular } from './formular';
import { gesperrteAus, technischePakete } from './paketwahl';
import { Rahmen, type Leiste } from './rahmen';
import { technikVonAblago, type MailSammlung, type Sammlung } from './sammlung';
import { ablauf, setzeSammlung, useAssistent, zurueckVon } from './stand';
import { Technik } from './Technik';
import { TEXTE } from './texte';

/** Schritte „Pakete dazuholen“ und „Optionales“ mit Notfallkontakten (#1279 aus Schritte.tsx gezogen). */

/** Im Assistenten wählt man Pakete über die Schnittstellen mit Einrichtungscode – installiert wird noch nichts. */
const einrichtungPakete = (darf: PaketeGrenze, land: string): PaketApi => ({
  stand: async () => ({ ...(await einrichtungApi.einrichtungPakete()), land }),
  katalog: () => einrichtungApi.einrichtungPaketKatalog(),
  // Geplant wird mit der Antwort auf „Welche Pakete darf Ablago nutzen?“ (#1591) und dem Land (#2446) – beides ist noch
  // nicht gespeichert.
  plan: (e) => einrichtungApi.einrichtungPaketPlan(e, darf, land),
});

/**
 * „Was soll Ablago im Hintergrund können?“ (#2635): nur technische Fähigkeiten (Technik.tsx), keine Paketliste. „Selbst
 * auswählen“ zeigt den Katalog, Pakete über der Grenze ausgegraut mit Grund. Nach eigener Wahl und mit einer eigenen Liste
 * aus der Konfigurationsdatei (#806) öffnet der Schritt gleich diese Auswahl.
 */
export function PaketeSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const probleme = useAssistent().problems.pakete;
  const darf = s.darf?.pakete ?? DARF_VORGABE.pakete;
  const [selbst, setSelbst] = useState(s.paketeAuswahl === 'selbst' || !!s.paketeVorgabe);
  const land = s.optional.land ?? REGION_STANDARD.land;
  const api = useMemo(() => einrichtungPakete(darf, land), [darf, land]);
  if (!selbst)
    return (
      <Rahmen aktiv="pakete" titel={t('einrichtung.technik.titel')} unter={t('einrichtung.technik.unter')} leiste={leiste}>
        <Technik s={s} zurWahl={zurWahl} selbst={() => setSelbst(true)} />
      </Rahmen>
    );
  const gesammelt = (w: PaketWahl | null) => {
    ablauf.setSecrets({ paketEinstellungen: w?.eingabe.einstellungen });
    setzeSammlung((x) => ({ ...x, pakete: w, paketeVorgabe: null, paketeAuswahl: w ? 'selbst' : undefined }));
    ablauf.next('pakete');
  };
  return (
    <Rahmen aktiv="pakete" titel={t('einrichtung.pakete.titel')} unter={t('einrichtung.pakete.unter')} leiste={leiste}>
      <SetupProblems list={probleme} texts={TEXTE} />
      <p className="leise klein">{t('einrichtung.pakete.erst')}</p>
      {s.organisation && (
        <div className="hinweis info">
          <p>{t('einrichtung.pakete.basis', { name: s.organisation.name })}</p>
        </div>
      )}
      <PaketApiKontext.Provider value={api}>
        <PaketeSelbst
          s={s}
          darf={darf}
          sammeln={gesammelt}
          zurueck={() => zurueckVon('pakete', zurWahl)}
          ueberspringen={() => gesammelt(null)}
          ablago={() => setSelbst(false)}
        />
      </PaketApiKontext.Provider>
    </Rahmen>
  );
}

/** „Selbst auswählen“ (#1566): der Katalog wie bisher, Pakete über der Grenze ausgegraut mit Grund. */
function PaketeSelbst({
  s,
  darf,
  sammeln,
  zurueck,
  ueberspringen,
  ablago,
}: {
  s: Sammlung;
  darf: PaketeGrenze;
  sammeln(w: PaketWahl): void;
  zurueck(): void;
  ueberspringen(): void;
  ablago(): void;
}) {
  const [stufen, setStufen] = useState<Awaited<ReturnType<typeof einrichtungApi.einrichtungPaketStufen>>['pakete'] | null>(null);
  useEffect(() => {
    let aktuell = true;
    // Ohne Einordnung (Katalog nicht erreichbar) zeigt die Auswahl selbst, was fehlt; der Server prüft beim Planen.
    einrichtungApi.einrichtungPaketStufen(darf).then(
      (x) => aktuell && setStufen(x.pakete),
      () => aktuell && setStufen([]),
    );
    return () => {
      aktuell = false;
    };
  }, [darf]);
  // Vorbelegt beim „Ändern“ bzw. aus der Datei (#806): Auswahl und ausgeschaltete Automatisierungen.
  const quelle = s.pakete
    ? s.pakete.pakete.map((p) => ({ id: p.id, automatisierungen: p.automatisierungen, gewaehlt: p.gewaehlt }))
    : (s.paketeVorgabe?.map((p) => ({ ...p, gewaehlt: true })) ?? null);
  const start = quelle?.filter((p) => p.gewaehlt).map((p) => p.id);
  // Beispiele je Paket fragt der Assistent nicht mehr (#1592) – „Mit Demo-Daten starten“ unter „Optionales“ (#1918).
  const vorgabe = {
    beispiele: [],
    automatisierungenAus: (quelle ?? []).flatMap((p) =>
      Object.entries(p.automatisierungen)
        .filter(([, an]) => !an)
        .map(([k]) => `${p.id}|${k}`),
    ),
    automatisierungenAn: (quelle ?? []).flatMap((p) =>
      Object.entries(p.automatisierungen)
        .filter(([, an]) => an)
        .map(([k]) => `${p.id}|${k}`),
    ),
  };
  if (!stufen)
    return (
      <p className="leise laedt" role="status">
        {t('einrichtung.pakete.laedt')}
      </p>
    );
  // Vorgewählt ist, was Ablago selbst einrichten würde (#2635).
  const empfohlen = technischePakete({
    nutzung: s.nutzung,
    sprache: sprache(),
    land: s.optional.land,
    darf,
    faehigkeiten: s.faehigkeiten,
    katalog: stufen,
  });
  return (
    <>
      <div className="knoepfe">
        <Knopf groesse="klein" onClick={ablago}>
          {t('einrichtung.pakete.ablago')}
        </Knopf>
      </div>
      <PaketeDazuholen
        key={JSON.stringify(start ?? null)}
        start={start}
        vorgabe={vorgabe}
        empfohlen={empfohlen}
        sperren={gesperrteAus(stufen)}
        ohneBeispielfrage
        sammeln={sammeln}
        zurueck={zurueck}
        ueberspringen={ueberspringen}
        weiter={() => {}}
      />
    </>
  );
}

const neueMail = (): MailSammlung => ({
  aktiv: true,
  host: '',
  port: 587,
  verbindung: 'starttls',
  benutzer: '',
  absender: '',
  selbstsigniert: false,
  mitPasswort: false,
});

/**
 * Notfallkontakte im Schritt „Optionales“ (#812): nur gesammelt; angelegt werden sie bei „Jetzt einrichten“ mit dem
 * Zugang des Assistenten (erstes Konto). Dasselbe Formular wie in Werkbank → Verschlüsselung.
 */
function NotfallSammeln({ liste, setze }: { liste: NotfallkontaktEingabe[]; setze: (l: NotfallkontaktEingabe[]) => void }) {
  const [neu, setNeu] = useState<NotfallkontaktEingabe | null>(null);
  const [fehler, setFehler] = useState<string[]>();
  return (
    <section className="blatt stapel" id="notfallkontakte">
      <h2 className="h3">{t('einrichtung.optional.notfall.titel')}</h2>
      <p className="leise klein">{t('einrichtung.optional.notfall.text')}</p>
      {liste.length > 0 && (
        <ul className="liste-einfach">
          {liste.map((k, i) => (
            <li key={`${k.email}-${i}`}>
              <strong>{k.name}</strong> <span>{erreichbar(k)}</span>
              {k.notiz && <span className="leise"> – {k.notiz}</span>}{' '}
              <Knopf
                art="gefahr"
                symbol="geloescht"
                onClick={() => setze(liste.filter((_, j) => j !== i))}
                rueckfrage={{
                  titel: t('einrichtung.optional.notfall.entfernen.frage', { name: k.name }),
                  ja: t('einrichtung.optional.notfall.entfernen'),
                }}>
                {t('einrichtung.optional.notfall.entfernen')}
              </Knopf>
            </li>
          ))}
        </ul>
      )}
      {neu ? (
        <>
          <KontaktFormular wert={neu} setze={setNeu} fehler={fehler} />
          <div className="knoepfe">
            <Knopf
              art="haupt"
              onClick={() => {
                const f = eingabeFehler(neu);
                setFehler(f);
                if (f.length) return;
                setze([...liste, pruefeNotfallkontakt(neu).wert]);
                setNeu(null);
              }}>
              {t('einrichtung.optional.notfall.uebernehmen')}
            </Knopf>
            <Knopf
              onClick={() => {
                setNeu(null);
                setFehler(undefined);
              }}>
              {t('werkbank.notfallkontakte.abbrechen')}
            </Knopf>
          </div>
        </>
      ) : (
        <div className="knoepfe">
          <Knopf
            art="anlegen"
            groesse="klein"
            gesperrt={liste.length >= NOTFALLKONTAKTE_MAX ? t('werkbank.notfallkontakte.max', { max: NOTFALLKONTAKTE_MAX }) : false}
            onClick={() => {
              setFehler(undefined);
              setNeu(leererKontakt());
            }}>
            {t('werkbank.notfallkontakte.neu')}
          </Knopf>
        </div>
      )}
    </section>
  );
}

/**
 * Wählbare Regionen (#1696): aus einem schon installierten Regionspaket für das Land, sonst die Bundesländer des Kerns
 * wie bisher (bei einer frischen Einrichtung ist noch nichts installiert).
 */
function useRegionen(s: Sammlung): Record<string, string> {
  const { land } = s.optional;
  const [regionen, setRegionen] = useState<Record<string, string>>(land ? {} : BUNDESLAENDER);
  // Ein anderes Land (#2446): nur mit seinem Regionspaket in der Auswahl, sonst ließe sich die Region nicht setzen.
  const mitPaket = !!land && (technikVonAblago(s) || !!s.pakete?.pakete.some((p) => p.id === regionspaketId(land)));
  const darf = s.darf?.pakete ?? DARF_VORGABE.pakete;
  useEffect(() => {
    let aktiv = true;
    const lade = async () => {
      if (land)
        return mitPaket ? (await einrichtungApi.einrichtungPaketPlan({ pakete: [regionspaketId(land)] }, darf, land)).regionen : undefined;
      const p = regionspaketFuer((await einrichtungApi.einrichtungPakete()).installiert, REGION_STANDARD.land);
      return p && regionenAusRegeln(p.region);
    };
    lade()
      .then((r) => aktiv && r && setRegionen(r))
      .catch(() => {});
    return () => {
      aktiv = false;
    };
  }, [land, mitPaket, darf]);
  return regionen;
}

export function OptionalSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const pc = !!useAssistent().answers.technisch?.pc;
  const [o, setO] = useState(s.optional);
  const regionen = useRegionen(s);
  const ohneRegionen = !Object.keys(regionen).length;
  // E-Mail-Versand mit demselben Formular wie in der Werkbank (#813); es sammelt nur, gespeichert wird bei „Jetzt einrichten“.
  const mail = useRef<MailGriff | null>(null);
  const vorschlag = typeof location !== 'undefined' ? location.origin : '';
  const m = o.mail;
  const merke = () => {
    // Passwort nur im Speicher (`ablauf.secrets`), im Sammelstand (sessionStorage) steht nur, ob eines eingegeben ist.
    const g = m ? mail.current?.sammle() : undefined;
    const { passwort, ...angaben } = g ?? { passwort: ablauf.secrets.mail };
    ablauf.setSecrets({ mail: m ? passwort : '' });
    setzeSammlung((a) => ({
      ...a,
      optional: {
        ...o,
        beispiele: false,
        mail: m ? { ...m, ...angaben, mitPasswort: !!passwort } : null,
      },
    }));
  };
  return (
    <Rahmen aktiv="optional" titel={t('einrichtung.schritt.optional')} leiste={leiste} unter={t('einrichtung.optional.unter')}>
      <Schrittformular schritt="optional" zurWahl={zurWahl} merke={merke}>
        {/* Am PC (#2484) öffnet nur dieser Rechner Ablago – eine Adresse für andere gibt es nicht. */}
        {!pc && (
          <section className="blatt">
            <h2 className="h3">{t('einrichtung.optional.adresse.titel')}</h2>
            <p className="leise klein">{t('einrichtung.optional.adresse.text')}</p>
            <Feld
              beschriftung={t('einrichtung.optional.adresse')}
              kopfZusatz={o.adresse && o.adresse === vorschlag && <Etikett>{t('einrichtung.vorgeschlagen')}</Etikett>}
              hinweis={o.adresse ? t('einrichtung.optional.adresse.hinweis') : t('einrichtung.optional.adresse.leer')}>
              <input
                value={o.adresse}
                onChange={(e) => setO({ ...o, adresse: e.target.value })}
                inputMode="url"
                autoComplete="off"
                placeholder={t('einrichtung.optional.adresse.beispiel')}
              />
            </Feld>
          </section>
        )}
        <section className="blatt">
          <h2 className="h3">{t('einrichtung.optional.region')}</h2>
          <p className="leise klein">{t('einrichtung.optional.region.text')}</p>
          {o.land && ohneRegionen ? (
            <p>{t('einrichtung.optional.region.ohne', { land: landname(o.land) })}</p>
          ) : (
            <Feld beschriftung={t(o.land ? 'werkbank.region.region' : 'einrichtung.optional.bundesland')}>
              <select
                value={o.bundesland}
                onChange={(e) => setO({ ...o, bundesland: e.target.value, ...(o.land ? { regionName: regionen[e.target.value] } : {}) })}>
                <option value="">{t('einrichtung.optional.bundesland.keins')}</option>
                {Object.entries(regionen).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Feld>
          )}
        </section>
        <section className="blatt" id="mail">
          <h2 className="h3">{t('einrichtung.optional.mail')}</h2>
          <p className="leise klein">{t('einrichtung.optional.mail.text')}</p>
          <HakenFeld beschriftung={t('einrichtung.optional.mail.an')}>
            <input type="checkbox" checked={!!m} onChange={(e) => setO({ ...o, mail: e.target.checked ? neueMail() : null })} />
          </HakenFeld>
          {m && (
            <>
              <MailSammeln
                wert={m}
                passwort={ablauf.secrets.mail}
                email={s.konto.email.trim()}
                ablage={s.ablage}
                griff={mail}
                darfNetz={(s.darf?.pakete ?? DARF_VORGABE.pakete) === 'netz'}
              />
              <p className="leise klein">
                {s.verweise.mail
                  ? t('einrichtung.optional.mail.verweis', { verweis: s.verweise.mail })
                  : t('einrichtung.optional.mail.passwort')}
              </p>
              <p className="leise klein">{t('einrichtung.optional.mail.testen')}</p>
            </>
          )}
        </section>
        <NotfallSammeln liste={o.notfallkontakte ?? []} setze={(l) => setO({ ...o, notfallkontakte: l })} />
      </Schrittformular>
    </Rahmen>
  );
}
