import { useState } from 'react';
import {
  rechtePunkte,
  rechteZeilen,
  herkunftText,
  KATALOG_LINK_REL,
  sammelSeiteMitVersion,
  type AblaufErgebnis,
  type InstalliertesPaket,
  type KatalogVersion,
} from '../../../../shared/src/pakete';
import { mitkommtVon } from '../../../../shared/src/mitkommt';
import { KEINE_LIZENZ, lizenzArtVon } from '../../../../shared/src/paketerstellung';
import type { VorgabeFrage } from '../../../../shared/src/vorgaben';
import { ApiFehler } from '../../api/anfrage';
import { paketeApi, type BeispielBehalten } from '../../api/pakete';
import { useDaten } from '../../daten';
import { Hilfe } from '../../Hilfe';
import { geheZu, Link } from '../../ort';
import { rueckfrage } from '../../rueckfrage';
import { t as tx, t, tn } from '../../sprache';
import { Symbol } from '../../Symbol';
import { Kopf } from '../Kopf';
import { SammeldateiAnsicht, SammeldateiWahl } from '../PaketeDazuholen';
import type { PaketeZustand } from '../paketeZustand';
import { MitkommtInhalt, type MitkommtZiel } from '../PaketMitkommt';
import { alsMeldung, Herausgeber, MeldungBox, VorschauBlock, type Meldung } from '../PaketVorschau';
import { ERGAENZUNGEN_ZU, NEU } from './pfade';
import { eineGruppe, ergaenzungenZu } from './verfuegbar';

/**
 * Teile der Seite „Pakete“ (#1279 aus Pakete.tsx gezogen): Entfernen mit Rückfragen, Sammeldatei und hochgeladenes
 * Paket, „Was mitkommt“, Ergänzungen und Lizenz.
 */

/** Beispiel-Mappen, die beim Entfernen blieben (#878), als Satz hinter der Meldung. */
export const behaltenText = (l?: BeispielBehalten[]) =>
  l?.length ? ` ${t('werkbank.pakete.beispiele-behalten', { anzahl: l.length, titel: l.map((b) => `„${b.titel}“`).join(', ') })}` : '';
/** Vorgaben (#1038), die nach dem Entfernen als gewöhnliche Mappen bleiben. */
export const vorgabenText = (l?: Array<{ titel: string }>) =>
  l?.length ? ` ${t('werkbank.pakete.vorgaben-behalten', { anzahl: l.length, titel: l.map((b) => `„${b.titel}“`).join(', ') })}` : '';

/**
 * Entfernen mit den Rückfragen des Servers (409): Sprachpaket in Gebrauch (#731) – nur auf ausdrücklichen Wunsch;
 * unbenutzte Vorgaben in Mappentypen anderer Pakete (#1038) – mit entfernen oder als gewöhnliche Mappen behalten.
 */
export async function entferneMitFragen(id: string, einstellungenBehalten: boolean) {
  let sprache = false;
  let vorgaben: 'entfernen' | 'behalten' | undefined;
  let jeBenutzer: 'aufraeumen' | 'trotzdem' | undefined;
  for (;;) {
    try {
      return await paketeApi.paketEntfernen(id, einstellungenBehalten, sprache, vorgaben, jeBenutzer);
    } catch (e) {
      const d =
        e instanceof ApiFehler && e.status === 409
          ? (e.details as { sprache?: unknown; vorgaben?: VorgabeFrage[]; jeBenutzer?: JeBenutzerFrage } | undefined)
          : undefined;
      if (d?.jeBenutzer && jeBenutzer !== 'trotzdem') {
        // Verbundene Benutzer (#2166): erst die Kalender aufräumen lassen; läuft das, trotzdem entfernen oder später.
        jeBenutzer = await jeBenutzerFrage((e as Error).message, d.jeBenutzer, jeBenutzer);
        if (!jeBenutzer) throw e;
      } else if (d?.sprache && !sprache) {
        if (
          !(await rueckfrage({
            titel: (e as Error).message,
            text: (e as ApiFehler).gruende.join(' '),
            ja: t('werkbank.pakete.sprache.entfernen'),
            gefahr: true,
          }))
        )
          throw e;
        sprache = true;
      } else if (d?.vorgaben?.length && !vorgaben) {
        const ja = await rueckfrage({
          titel: (e as Error).message,
          text: (
            <>
              <p>{t('werkbank.pakete.vorgaben-frage.text')}</p>
              <ul>
                {d.vorgaben.map((v) => (
                  <li key={v.id}>
                    {v.titel}
                    {v.typ && <span className="leise"> · {v.typ}</span>}
                  </li>
                ))}
              </ul>
            </>
          ),
          ja: t('werkbank.pakete.vorgaben-frage.entfernen'),
          nein: t('werkbank.pakete.vorgaben-frage.behalten'),
          gefahr: true,
        });
        vorgaben = ja ? 'entfernen' : 'behalten';
      } else throw e;
    }
  }
}

/** Rückfrage des Servers beim Entfernen (#2166): wie viele verbunden sind bzw. noch aufgeräumt werden. */
type JeBenutzerFrage = { verbunden?: number; aufraeumen?: number };

/**
 * Verbundene Benutzer beim Entfernen (#2166): Sind noch welche verbunden, erst aufräumen lassen. Läuft das Aufräumen
 * (gleich danach oder schon vorher), trotzdem entfernen – dann bleiben Einträge in ihren Kalendern stehen. undefined =
 * abbrechen (später noch einmal).
 */
async function jeBenutzerFrage(
  titel: string,
  d: JeBenutzerFrage,
  bisher: 'aufraeumen' | 'trotzdem' | undefined,
): Promise<'aufraeumen' | 'trotzdem' | undefined> {
  if (d.verbunden && !bisher)
    return (await rueckfrage({
      titel,
      text: t('werkbank.pakete.jebenutzer.aufraeumen-frage'),
      ja: t('werkbank.pakete.jebenutzer.aufraeumen'),
    }))
      ? 'aufraeumen'
      : undefined;
  return (await rueckfrage({
    titel,
    text: t('werkbank.pakete.jebenutzer.trotzdem-frage'),
    ja: t('werkbank.pakete.jebenutzer.trotzdem'),
    nein: t('werkbank.pakete.jebenutzer.spaeter'),
    gefahr: true,
  }))
    ? 'trotzdem'
    : undefined;
}

/**
 * Pakete ohne Internet (#461): Sammeldatei aus der Katalog-Webseite hochladen, Inhalt ansehen und Paket für
 * Paket installieren.
 */
export function SammelDetail({ z }: { z: PaketeZustand }) {
  const d = useDaten();
  const dms = z.stand?.dms ?? '';
  const s = z.sammel;
  return (
    <div className="einspaltig">
      <Kopf
        titel={t('werkbank.pakete.sammeldatei-hochladen')}
        ueber={t('werkbank.pakete.pakete-ohne-internet')}
        hilfe="werkbank.pakete.sammeldatei">
        <p className="leise">
          {tn('werkbank.pakete.kommt-dein-ablago-nicht', {
            link: (
              <a className="verweis" href={sammelSeiteMitVersion(dms)} target="_blank" rel={KATALOG_LINK_REL}>
                {tn('werkbank.pakete.katalog-webseite', { symbol: <Symbol name="extern" /> })}
              </a>
            ),
          })}
        </p>
        <p className="leise klein">{tx('pakete.katalog.hinweis')}</p>
      </Kopf>
      {!s ? (
        <SammeldateiWahl geladen={(x, datei) => z.setSammel({ sammeldatei: x, datei })} />
      ) : (
        <SammeldateiAnsicht
          key={s.sammeldatei.datei.sha256}
          s={s.sammeldatei}
          datei={s.datei}
          dms={dms}
          installiert={z.stand?.installiert ?? []}
          geaendert={() => {
            void z.laden();
            void d.neuLaden();
          }}
          abbrechen={() => z.setSammel(null)}
          fertig={() => {
            z.setSammel(null);
            void z.laden();
            geheZu('/werkbank/pakete');
          }}
        />
      )}
    </div>
  );
}

export function UploadDetail({ z }: { z: PaketeZustand }) {
  const d = useDaten();
  const [meldung, setMeldung] = useState<Meldung>();
  const u = z.upload;
  if (!u)
    return (
      <div className="leer">
        <p>{t('werkbank.pakete.kein-hochgeladenes-paket-lade')}</p>
      </div>
    );
  const p = u.vorschau.paket;
  return (
    <div className="einspaltig">
      <div className="mappenkopf">
        <p className="ueber">{t('werkbank.pakete.hochgeladenes-paket')}</p>
        <h1>
          {p.name} {p.version}
          <Herausgeber wer={p.herausgeber} geprueft={p.herausgeberGeprueft} />
        </h1>
        <p className="leise">{p.beschreibung}</p>
      </div>
      <MeldungBox m={meldung} />
      <section className="blatt">
        <dl className="eigenschaften">
          <dt>{t('werkbank.pakete.datei')}</dt>
          <dd>{u.datei}</dd>
          <dt>{t('werkbank.pakete.lizenz')}</dt>
          <dd>
            <LizenzAngabe lizenz={p.lizenz} />
          </dd>
          <dt>{t('werkbank.pakete.autor')}</dt>
          <dd>
            {p.autor.name}
            {p.autor.github ? ` (@${p.autor.github})` : ''}
          </dd>
          <dt>{t('werkbank.pakete.noetige-ablago-version')}</dt>
          <dd>{t('werkbank.pakete.dieser-installation', { dms: p.dms, dmsVersion: u.vorschau.dmsVersion })}</dd>
          {u.vorschau.installiert && (
            <>
              <dt>{t('werkbank.pakete.installiert')}</dt>
              <dd>
                {t('werkbank.pakete.version-3', {
                  installiert: u.vorschau.installiert,
                  wert: u.vorschau.herkunft ? ` · ${herkunftText(u.vorschau.herkunft)}` : '',
                })}
              </dd>
            </>
          )}
        </dl>
      </section>
      <VorschauBlock
        v={u.vorschau}
        warnung={t('werkbank.pakete.hochgeladen-aus-der-datei', { datei: u.datei })}
        abbrechen={() => {
          z.setUpload(null);
          geheZu('/werkbank/pakete');
        }}
        los={async (x) => {
          try {
            const r = await paketeApi.paketInstallieren({ upload: u.upload, bestaetigt: true, ...x });
            z.setUpload(null);
            await z.laden();
            await d.neuLaden();
            geheZu(`/werkbank/pakete/${r.id}?${NEU}`);
          } catch (e) {
            setMeldung(alsMeldung(e));
          }
        }}
      />
    </div>
  );
}

/**
 * Register „Was mitkommt“ (#1047, #2390): installiert, was diese Version mitbrachte, mit Wegen zu Mappentypen und Ansichten
 * und den Rechten des Codes; vor der Installation, was der Katalog verrät (alles Weitere zeigt die Vorschau).
 * Installationen vor #1047 kennen es erst nach dem nächsten Update.
 */
export function PaketMitkommt({
  inst,
  v,
  installiert,
}: {
  inst: InstalliertesPaket | null;
  v: KatalogVersion | null | undefined;
  installiert: InstalliertesPaket[];
}) {
  const d = useDaten();
  const m = mitkommtVon(inst, v, { typ: (id) => d.typ(id)?.name, sicht: (id) => d.sicht(id)?.name });
  if (!m) return null;
  // Mappentyp eines Verweises im Code (eigener Schlüssel oder paket:typ) – wie in der Vorschau.
  const typName = (vw: string) => {
    const [p, k] = vw.includes(':') ? vw.split(':') : [inst?.id ?? '', vw];
    return d.typ((p === inst?.id ? inst.typen : installiert.find((x) => x.id === p)?.typen)?.[k] ?? '')?.name ?? k;
  };
  const ziel: MitkommtZiel = (art, k) => {
    const id = (art === 'typ' ? inst?.typen : inst?.sichten)?.[k];
    if (!id) return undefined;
    if (art === 'typ') return d.typ(id) ? `/werkbank/typen/${id}` : null;
    return d.sicht(id) ? `/ablage/${id}` : null;
  };
  const rechte = inst?.laeufer ? rechteZeilen(rechtePunkte(inst.laeufer, typName)) : undefined;
  return (
    <section className="blatt" aria-label={t('werkbank.pakete.mitkommt.titel')} data-anker="pakete.mitkommt">
      <h2 className="h3">
        {t('werkbank.pakete.mitkommt.titel')} <Hilfe ort="werkbank.pakete.mitkommt" />
      </h2>
      {!inst?.mitkommt && <p className="leise klein">{inst ? t('werkbank.pakete.mitkommt.alt') : t('werkbank.pakete.mitkommt.katalog')}</p>}
      <MitkommtInhalt m={m} rechte={rechte} ziel={ziel} />
    </section>
  );
}

/** Erfolgsmeldung oben (#659): „… ist installiert“, bei Pflicht-Einstellungen mit dem Hinweis darauf. */
export function fertigText(e: AblaufErgebnis) {
  const namen = e.installiert.map((x) => `${x.name} ${x.version}`).join(', ');
  const spaeter = e.installiert.filter((x) => x.einstellungen === 'spaeter' || x.einstellungen === 'fehler');
  return spaeter.length
    ? `${tx('pakete.ablauf.fertig', { namen })} ${tx('pakete.ablauf.fertig.einstellen', { namen: spaeter.map((x) => x.name).join(', ') })}`
    : tx('pakete.ablauf.fertig', { namen });
}

/**
 * Ergänzungen eines Pakets (#405, #2645), z. B. weitere Sprachen der Texterkennung: nur ein Link in die Liste
 * „Verfügbar“, auf dieses Paket gefiltert – angehakt und installiert wird an einer Stelle.
 */
export function ErgaenzungenLink({ z, id }: { z: PaketeZustand; id: string }) {
  const liste = ergaenzungenZu(z, id);
  if (!liste.length) return null;
  const name = eineGruppe(liste) ?? tx('pakete.ablauf.ergaenzungen');
  return (
    <p data-anker="werkbank.pakete.ergaenzungen">
      <Link to={ERGAENZUNGEN_ZU(id)} className="verweis">
        {t('werkbank.pakete.dazu.link', { name, anzahl: liste.length })}
      </Link>
    </p>
  );
}

/** Lizenz eines Pakets (#651): bei eigener oder fehlender Lizenz mit sachlichem Hinweis. */
export function LizenzAngabe({ lizenz }: { lizenz: string }) {
  const art = lizenzArtVon(lizenz);
  if (art === 'frei') return <>{lizenz}</>;
  return (
    <>
      {art === 'keine' || lizenz === KEINE_LIZENZ
        ? tx('pakete.erstellen.lizenz.keine')
        : lizenz.replace(/^LicenseRef-/, '').replace(/-/g, ' ')}
      <small className="leise" style={{ display: 'block' }}>
        {tx(art === 'keine' ? 'pakete.vorschau.lizenz.keine' : 'pakete.vorschau.lizenz.eigen')}
      </small>
    </>
  );
}
