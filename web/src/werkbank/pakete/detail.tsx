import { useState, type ReactNode } from 'react';
import { Etikett, Feld, Fenster, HakenFeld, Knopf } from '../../bausteine';
import { Angehalten, AnhaltenKnopf } from './angehalten';
import { FehlerGehaeuft } from './fehler-gehaeuft';
import { Beschaedigt } from './beschaedigt';
import {
  hatNetz,
  hatSchnittstelle,
  herkunftText,
  istKiPaket,
  KATALOG_LINK_REL,
  katalogSeiteMitVersion,
} from '../../../../shared/src/pakete';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';
import { istOffiziellerHerausgeber } from '../../../../shared/src/kennungen';
import { fragtPaketdatenAn } from '../../../../shared/src/paketdaten';
import { sprachname } from '../../../../shared/src/beschriftung';
import { paketeApi } from '../../api/pakete';
import { useDaten } from '../../daten';
import { Hilfe } from '../../Hilfe';
import { geheZu } from '../../ort';
import { t as tx, t, tn } from '../../sprache';
import { archivNeuText } from '../paket-vorschau/teile';
import { Symbol } from '../../Symbol';
import { VektorStandBlock } from '../../ablage/Aehnlich';
import { KlassifizierenBlock } from '../ErkennungPaket';
import { Kopf } from '../Kopf';
import { KiTypenZeile } from '../KiTypen';
import { PaketAblauf } from '../PaketAblauf';
import { PaketDruckvorlagen } from '../PaketDruckvorlagen';
import { PaketAnzeigen } from '../PaketAnzeigen';
import { PaketDatenZeile } from '../PaketDaten';
import type { PaketeZustand } from '../paketeZustand';
import { DienstLinks } from '../PaketDienst';
import { landname } from '../../../../shared/src/laender';
import { Kurzanleitung } from '../PaketMitkommt';
import { kostenSatz } from '../paket-ablauf/schritte';
import { PaketUmwandeln } from '../PaketUmwandeln';
import { LaeuferUebersicht } from '../PaketVerlauf';
import { Herausgeber, MeldungBox, SprachHerkunft, VorschauBlock } from '../PaketVorschau';
import { usePaketDetail, type DetailZustand } from './detail-zustand';
import { datum } from './pfade';
import { PlakettenZeile } from './plaketten';
import { PaketFlaeche, PaketReiter, PaketReiterInhalt } from './reiter';
import { BietetAn, bietetAn } from '../mitgeliefert/wer-macht';
import type { MitgeliefertZustand } from '../mitgeliefert/zustand';
import { ErgaenzungenBlock, fertigText, LizenzAngabe, PaketMitkommt } from './teile';

/**
 * Seite eines Pakets (#188; #1279 aus Pakete.tsx gezogen): Kopf, Register (#996), Übersicht in Karten, Ablauf zum
 * Installieren und Update-Vorschau. Bei allen Paketen gleich aufgebaut (#2390) – auch bei denen, die Ablago mitliefert
 * (`mitgeliefert/seite.tsx`).
 */

/** Installierte Version, wann und von wem zuerst installiert und zuletzt aktualisiert – je eine Zeile (#2390). */
function Installation({ x }: { x: DetailZustand }) {
  const { inst } = x;
  if (!inst) return null;
  return (
    <>
      <dt>{t('werkbank.pakete.version-6')}</dt>
      <dd>{inst.version}</dd>
      <dt>{inst.aktualisiert ? t('werkbank.pakete.zuerst-installiert') : t('werkbank.pakete.installiert')}</dt>
      <dd>
        {datum(inst.installiert)}
        {inst.installiertVon ? t('werkbank.pakete.von-2', { installiertVon: inst.installiertVon }) : ''}
      </dd>
      {inst.aktualisiert && (
        <>
          <dt>{t('werkbank.pakete.aktualisiert')}</dt>
          <dd>
            {datum(inst.aktualisiert)}
            {inst.aktualisiertVon ? t('werkbank.pakete.von-3', { aktualisiertVon: inst.aktualisiertVon }) : ''}
          </dd>
        </>
      )}
    </>
  );
}

/** Herkunft und Stand im Katalog. */
function Herkunft({ x, dms }: { x: DetailZustand; dms: string | undefined }) {
  const { inst, aus, kp, neuer, v } = x;
  return (
    <>
      <dt>{t('werkbank.pakete.herkunft')}</dt>
      <dd>
        {inst
          ? herkunftText(inst.herkunft)
          : aus?.offiziell
            ? t('werkbank.pakete.offizieller-katalog-2')
            : t('werkbank.pakete.katalog', { url: String(aus?.url) })}
      </dd>
      {kp && (
        <>
          <dt>{t('werkbank.pakete.im-katalog')}</dt>
          <dd>
            {t('werkbank.pakete.version-5', { aktuell: kp.aktuell })}
            {neuer && (
              <>
                {' '}
                · <strong>{t('werkbank.pakete.neuer-als-installiert')}</strong>
              </>
            )}
          </dd>
        </>
      )}
      {/* Plaketten aus der Katalog-CI (dms-registry #24): gepflegt, passt zu diesem Ablago, Tests. */}
      <PlakettenZeile p={kp?.plaketten} dms={dms} bereich={inst ? inst.dms : v?.dms} />
    </>
  );
}

/** Herausgeber (#2431): Ablago-Projekt oder jemand anderes – und ob wir ihn vor der Aufnahme in den Katalog geprüft haben. */
function HerausgeberZeile({ x }: { x: DetailZustand }) {
  const { inst, kp, offiziell } = x;
  const wer = inst?.herausgeber ?? kp?.herausgeber;
  if (!wer) return null;
  const geprueft = inst ? inst.herausgeberGeprueft : offiziell;
  return (
    <>
      <dt>{t('werkbank.pakete.herausgeber')}</dt>
      <dd>
        {wer}
        <span className="leise">
          {' – '}
          {!geprueft
            ? t('werkbank.pakete.herausgeber.ungeprueft')
            : istOffiziellerHerausgeber(wer)
              ? t('werkbank.pakete.herausgeber.projekt')
              : t(offiziell ? 'werkbank.pakete.herausgeber.fremd' : 'werkbank.pakete.herausgeber.anbieter')}
        </span>
      </dd>
    </>
  );
}

/** Dienst im Internet (#2431): Anbieter, Kosten, Preise und Datenschutzerklärung – der installierten bzw. gewählten Version. */
function Dienst({ x }: { x: DetailZustand }) {
  const d = x.inst ? x.inst.dienst : x.v?.dienst;
  if (!d) return null;
  return (
    <>
      <dt>{t('werkbank.pakete.dienst.titel')}</dt>
      <dd>
        {t('werkbank.pakete.dienst.anbieter', { anbieter: d.anbieter, ort: d.ort })}
        <br />
        {t('werkbank.pakete.dienst.kosten', { kosten: kostenSatz(d) })}
        <br />
        <DienstLinks d={d} />
      </dd>
    </>
  );
}

/** Für welche Länder das Paket gemacht ist (#2435); ohne Angabe passt es überall und die Zeile fehlt. */
function Laender({ x }: { x: DetailZustand }) {
  const laender = x.inst ? x.inst.laender : x.kp?.laender;
  if (!laender?.length) return null;
  return (
    <>
      <dt>{t('werkbank.pakete.land')}</dt>
      <dd>{laender.map((l) => landname(l)).join(', ')}</dd>
    </>
  );
}

/** Lizenz (#651) und Autor mit GitHub-Namen. */
function Lizenz({ x }: { x: DetailZustand }) {
  const { inst, kp } = x;
  const autor = inst?.autor ?? kp?.autor;
  return (
    <>
      <dt>{t('werkbank.pakete.lizenz')}</dt>
      <dd>
        <LizenzAngabe lizenz={inst?.lizenz ?? kp?.lizenz ?? ''} />
      </dd>
      <dt>{t('werkbank.pakete.autor')}</dt>
      <dd>
        {autor?.name}
        {autor?.github && (
          <>
            {' '}
            (
            <a className="verweis" href={`https://github.com/${autor.github}`} target="_blank" rel="noreferrer">
              @{autor.github}
            </a>
            )
          </>
        )}
      </dd>
    </>
  );
}

/** Sprachpaket (#731): Sprache und wie übersetzt – aus dem Katalog bzw. vom installierten Paket. */
function Sprache({ x }: { x: DetailZustand }) {
  const { inst, v } = x;
  if (!inst?.sprache && !v?.sprache) return null;
  return (
    <>
      <dt>{t('werkbank.pakete.sprache')}</dt>
      <dd>
        {inst?.sprache
          ? t('werkbank.pakete.sprache.info', {
              sprache: sprachname(inst.sprache.kennung),
              prozent: inst.spracheAbdeckung ?? '–',
              ablago: inst.sprache.ablago,
            })
          : sprachname(v!.sprache!.kennung)}
        <SprachHerkunft maschinell={(inst?.sprache ?? v!.sprache!).maschinell} geprueftVon={(inst?.sprache ?? v!.sprache!).geprueftVon} />
      </dd>
    </>
  );
}

/** Nötige Ablago-Version, Sprachpaket (#731) und Abhängigkeiten der gewählten Version. */
function VersionUndSprache({ z, x }: { z: PaketeZustand; x: DetailZustand }) {
  const { inst, v } = x;
  // Installiert zählt, was diese Version braucht – nicht die neueste im Katalog (#2390).
  const dms = inst?.dms ?? v?.dms;
  const abhaengigkeiten = inst?.abhaengigkeiten ?? v?.abhaengigkeiten;
  return (
    <>
      {dms && (
        <>
          <dt>{t('werkbank.pakete.noetige-ablago-version')}</dt>
          <dd>{tn('werkbank.pakete.dieser-installation-2', { dms, dms2: z.stand?.dms })}</dd>
        </>
      )}
      <Sprache x={x} />
      {abhaengigkeiten && (
        <>
          <dt>{t('werkbank.pakete.abhaengigkeiten')}</dt>
          <dd>
            {Object.keys(abhaengigkeiten).length
              ? Object.entries(abhaengigkeiten)
                  .map(([k, b]) => `${k} ${b}`)
                  .join(', ')
              : t('werkbank.pakete.keine')}
          </dd>
        </>
      )}
    </>
  );
}

/** README, Änderungen und – nur für Pakete aus dem offiziellen Katalog – die Paketseite dort (#622). */
function Mehr({ z, x, id }: { z: PaketeZustand; x: DetailZustand; id: string }) {
  const { inst, v, imKatalog } = x;
  const readme = v?.readme || inst?.links?.readme;
  const changelog = v?.changelog || inst?.links?.changelog;
  if (!readme && !imKatalog) return null;
  return (
    <>
      <dt>{t('werkbank.pakete.mehr')}</dt>
      <dd>
        {readme && (
          <a className="verweis" href={readme} target="_blank" rel="noreferrer">
            {t('werkbank.pakete.readme')}
          </a>
        )}
        {changelog && (
          <>
            {' '}
            ·{' '}
            <a className="verweis" href={changelog} target="_blank" rel="noreferrer">
              {t('werkbank.pakete.aenderungen')}
            </a>
          </>
        )}
        {/* Paketseite im offiziellen Katalog mit der Ablago-Version nur im Fragment (#622). */}
        {imKatalog && (
          <>
            {readme && ' · '}
            <a
              className="verweis"
              href={katalogSeiteMitVersion(z.stand?.dms ?? '', id)}
              target="_blank"
              rel={KATALOG_LINK_REL}
              title={tx('pakete.katalog.hinweis')}>
              {tx('pakete.katalog.ansehen')} <Symbol name="extern" />
            </a>
          </>
        )}
      </dd>
    </>
  );
}

/** Eine Karte der Übersicht; bleibt weg, solange nichts darin steht (der Inhalt lädt oder hat nichts zu zeigen). */
const Karte = ({ children }: { children: ReactNode }) => <section className="blatt paketkarte">{children}</section>;

/** Was Pakete mit Code zeigen: Druckvorlagen, Läufer, Anzeigen (code.anzeigen bzw. Statusbereich), dann die Zusätze des Codes. */
function Zusaetze({ x }: { x: DetailZustand }) {
  const { inst, r } = x;
  if (!inst) return null;
  const l = inst.laeufer;
  return (
    <>
      {!!l?.reiter?.druckvorlagen && (
        <Karte>
          <PaketDruckvorlagen paket={inst.id} vorlagen={l.reiter.druckvorlagen} />
        </Karte>
      )}
      {l && (
        <Karte>
          <LaeuferUebersicht inst={inst} />
        </Karte>
      )}
      {/* Nur, wenn das Paket etwas meldet (code.anzeigen) oder einen Statusbereich hat (Einstellungen im Manifest). */}
      {(!!l?.reiter?.anzeigen?.length || !!inst.einstellungen) && (
        <Karte>
          <PaketAnzeigen paket={inst.id} />
        </Karte>
      )}
      {l && <CodeZusaetze id={inst.id} l={l} r={r} />}
    </>
  );
}

/** Vektoren, Klassifizieren, KI-Typen (#796, #996) und Paketdaten (#1054) – je nach Schnittstellen des Codes. */
function CodeZusaetze({ id, l, r }: { id: string; l: NonNullable<InstalliertesPaket['laeufer']>; r: DetailZustand['r'] }) {
  return (
    <>
      {hatSchnittstelle(l, 'dms:vektoren') && (
        <Karte>
          <VektorStandBlock paket={id} />
        </Karte>
      )}
      {hatSchnittstelle(l, 'dms:klassifizieren') && (
        <Karte>
          <KlassifizierenBlock netz={hatNetz(l)} />
        </Karte>
      )}
      {/* KI-Dienste (#796, #996): nur, aus wie vielen Mappentypen das Paket Inhalte bekommt – zulassen in den Einstellungen. */}
      {istKiPaket(l) && (
        <Karte>
          <h2 className="h3">{t('pakete.ki.titel')}</h2>
          <KiTypenZeile paket={id} aendern={() => r.zu('einstellungen', 'pakete.ki-typen')} />
        </Karte>
      )}
      {/* Einrichtung und Nachweise (#1054): hier nur, was freigegeben ist – anhaken in den Einstellungen. */}
      {fragtPaketdatenAn(l) && (
        <Karte>
          <PaketDatenZeile paket={id} aendern={() => r.zu('einstellungen', 'pakete.paketdaten')} />
        </Karte>
      )}
    </>
  );
}

/**
 * Version vor dem Installieren (#1515): als Text „1.1.4 · neueste“ – eine Auswahlliste gibt es erst nach „Andere Version“,
 * damit niemand meint, er müsse noch etwas wählen. Eine ältere Version sagt dazu, dass ihr Korrekturen fehlen.
 */
function VersionText({ x }: { x: DetailZustand }) {
  const { kp, version, setVersion, setVorschau } = x;
  const [andere, setAndere] = useState(false);
  if (!kp) return null;
  const v = version || kp.aktuell;
  return (
    <div className="stapel">
      {andere ? (
        <Feld beschriftung={t('werkbank.pakete.version-6')}>
          <select
            value={v}
            onChange={(e) => {
              setVersion(e.target.value);
              setVorschau(null);
            }}>
            {kp.versionen.map((x) => (
              <option key={x.version} value={x.version}>
                {x.version}
              </option>
            ))}
          </select>
        </Feld>
      ) : (
        <p>
          {t('werkbank.pakete.version-5', { aktuell: v })}{' '}
          {v === kp.aktuell && <Etikett art="gut">{t('werkbank.pakete.version-neueste')}</Etikett>}{' '}
          {kp.versionen.length > 1 && (
            <Knopf art="neben" groesse="klein" onClick={() => setAndere(true)}>
              {t('werkbank.pakete.version-andere')}
            </Knopf>
          )}
        </p>
      )}
      {v !== kp.aktuell && <p className="leise klein">{t('werkbank.pakete.version-aelter')}</p>}
    </div>
  );
}

/** Version (als Text) mit Installieren bzw. Aktualisieren – unter den Angaben. */
function Knoepfe({ x }: { x: DetailZustand }) {
  const { inst, kp, laeuft, ablauf, katalog, neuer } = x;
  if (inst && !neuer) return null;
  return (
    <>
      {kp && !inst && !ablauf && <VersionText x={x} />}
      <div className="knoepfe">
        {!inst && kp && (
          <Knopf art="haupt" gesperrt={laeuft || ablauf || !katalog} onClick={() => x.setAblauf(true)}>
            {t('werkbank.pakete.installieren')}
          </Knopf>
        )}
        {inst && neuer && (
          <Knopf art="haupt" gesperrt={laeuft} onClick={() => void x.zeigeVorschau(neuer)}>
            {t('werkbank.pakete.auf-aktualisieren', { neuer })}
          </Knopf>
        )}
      </div>
    </>
  );
}

/**
 * „Paket verwalten“ (#2390), immer die letzte Karte: Anhalten (#1563), Beispiele entfernen (#878) und Entfernen – mit
 * Einstellungen erst die Wahl (#197). Neben jedem Knopf steht, was er bewirkt.
 */
function Verwalten({ x, inst }: { x: DetailZustand; inst: InstalliertesPaket }) {
  const { laeuft, entfernenOffen } = x;
  const zeile = (knopf: ReactNode, satz: string) => (
    <li>
      {knopf}
      <span className="leise klein">{satz}</span>
    </li>
  );
  return (
    <section className="blatt" aria-labelledby="paket-verwalten-titel" data-anker="pakete.verwalten">
      <h2 className="h3" id="paket-verwalten-titel">
        {t('werkbank.pakete.verwalten.titel')}
      </h2>
      <ul className="paket-verwalten">
        {inst.code && !inst.angehalten && zeile(<AnhaltenKnopf x={x} inst={inst} />, t('werkbank.darf.anhalten.erklaerung'))}
        {(inst.beispielMappen?.length ?? 0) > 0 &&
          zeile(
            <Knopf
              art="gefahr"
              symbol="geloescht"
              gesperrt={laeuft}
              onClick={x.beispieleEntfernen}
              rueckfrage={{
                titel: t('werkbank.pakete.beispiele-entfernen.frage', { name: inst.name }),
                text: t('werkbank.pakete.beispiele-entfernen.text'),
                ja: t('werkbank.pakete.beispiele-entfernen'),
              }}>
              {t('werkbank.pakete.beispiele-entfernen')}
            </Knopf>,
            t('werkbank.pakete.verwalten.beispiele'),
          )}
        {zeile(
          // Mit Einstellungen öffnet „Entfernen“ erst die Wahl „Einstellungen behalten“ (#197); entfernt wird dort nach Rückfrage.
          inst.einstellungen ? (
            <Knopf symbol="geloescht" gesperrt={laeuft} aria-expanded={entfernenOffen} onClick={x.entfernen}>
              {t('werkbank.pakete.entfernen')}
            </Knopf>
          ) : (
            <Knopf
              art="gefahr"
              symbol="geloescht"
              gesperrt={laeuft}
              onClick={x.entfernen}
              rueckfrage={{
                titel: t('werkbank.pakete.entfernen-2', { name: inst.name }),
                text: t('werkbank.pakete.seine-mappentypen-und-ansichten'),
                ja: t('werkbank.pakete.entfernen'),
              }}>
              {t('werkbank.pakete.entfernen')}
            </Knopf>
          ),
          t('werkbank.pakete.verwalten.entfernen'),
        )}
      </ul>
      {inst.herkunft.art === 'hochgeladen' && <p className="leise klein">{t('werkbank.pakete.ein-hochgeladenes-paket')}</p>}
      <EntfernenWahl x={x} />
    </section>
  );
}

/** Entfernen mit Einstellungen (#197): Einstellungen für eine spätere Neuinstallation behalten? */
function EntfernenWahl({ x }: { x: DetailZustand }) {
  const { inst, laeuft, behalten } = x;
  if (!x.entfernenOffen || !inst) return null;
  return (
    <div className="hinweis warn" role="dialog" aria-label={t('werkbank.pakete.paket-entfernen')}>
      <p>{t('werkbank.pakete.entfernen-seine-mappentypen-und', { name: inst.name })}</p>
      <HakenFeld beschriftung={t('werkbank.pakete.einstellungen-behalten-fuer-eine')}>
        <input type="checkbox" checked={behalten} onChange={(e) => x.setBehalten(e.target.checked)} />
      </HakenFeld>
      <div className="knoepfe">
        <Knopf
          art="gefahr"
          symbol="geloescht"
          gesperrt={laeuft}
          onClick={x.entfernenBestaetigt}
          rueckfrage={{
            titel: t('werkbank.pakete.entfernen-2', { name: inst.name }),
            text: t('werkbank.pakete.seine-mappentypen-und-ansichten'),
            ja: t('werkbank.pakete.entfernen'),
          }}>
          {t('werkbank.pakete.entfernen')}
        </Knopf>
        <Knopf onClick={() => x.setEntfernenOffen(false)}>{t('werkbank.pakete.abbrechen')}</Knopf>
      </div>
    </div>
  );
}

/** Installieren im gemeinsamen Ablauf (#405) – auch nach der Installation sichtbar, bis „Weiter“. */
function Installieren({ z, x, id }: { z: PaketeZustand; x: DetailZustand; id: string }) {
  const d = useDaten();
  const { kp, aus, version, ablauf, katalog } = x;
  if (!kp || !ablauf || !katalog || !z.stand) return null;
  return (
    // Im großen Fenster wie ein Einrichtungsassistent (#2208); die Schritte richten sich nach „Was Ablago darf“ (#1566).
    <Fenster
      verlauf={false}
      titel={
        <>
          {tx('pakete.ablauf.titel', { name: kp.name })} <Hilfe ort="werkbank.pakete.ablauf" />
        </>
      }
      schliessen={() => x.setAblauf(false)}>
      <section className="stapel" aria-label={tx('pakete.ablauf.zusammenfassung')}>
        <PaketAblauf
          sofort
          direkt
          quelle={{
            art: 'katalog',
            katalog,
            quelle: aus?.offiziell ? undefined : aus?.url,
            dms: z.stand.dms,
            installiert: z.stand.installiert,
          }}
          start={[id]}
          nur={[id]}
          versionen={version ? { [id]: version } : {}}
          aktionen={<Knopf onClick={() => x.setAblauf(false)}>{t('werkbank.pakete.abbrechen')}</Knopf>}
          geaendert={() => {
            void z.laden();
            void d.neuLaden();
          }}
          fertig={(e) => {
            x.setAblauf(false);
            if (e.installiert.some((x) => x.id === id)) {
              x.setMeldung({ art: 'gut', text: fertigText(e) });
              x.setAnleitungNeu(true);
            }
          }}
        />
      </section>
    </Fenster>
  );
}

/** Vorschau vor Installieren bzw. Update aus dem Katalog; nach einem Umzug (#1084) zur neuen Id. */
function Update({ x: zustand, id, quelle }: { x: DetailZustand; id: string; quelle?: string }) {
  const { vorschau, offiziell, inst, kp, tu, setVorschau, laeuft } = zustand;
  if (!vorschau) return null;
  // Im großen Fenster (#2208); solange das Update läuft, lässt es sich nicht schließen.
  return (
    <Fenster
      verlauf={false}
      titel={t('werkbank.pakete.vorschau-von', { name: inst?.name ?? kp?.name ?? vorschau.paket.name })}
      schliessen={laeuft ? undefined : () => setVorschau(null)}>
      <VorschauBlock
        v={vorschau}
        warnung={
          offiziell || vorschau.pruefung?.bestaetigen === false
            ? null
            : t('werkbank.pakete.aus-dem-katalog', { wert: String(inst?.herkunft.art === 'katalog' ? inst.herkunft.url : quelle) })
        }
        abbrechen={() => setVorschau(null)}
        los={(x) =>
          tu(async () => {
            if (vorschau.update) {
              const r = await paketeApi.paketAktualisieren(id, vorschau.paket.version, x.bestaetigt, x.rechteBestaetigt, {
                automatisierungen: x.automatisierungen,
                herausgeberBestaetigt: x.herausgeberBestaetigt,
                umbauBestaetigt: x.umbauBestaetigt,
                umbauEntscheidungen: x.umbauEntscheidungen,
                sichtenErsetzen: x.sichtenErsetzen,
                typTeileErsetzen: x.typTeileErsetzen,
                felderBehalten: x.felderBehalten,
                archivNeu: x.archivNeu,
              });
              // Umzug (#1084): Das Paket heißt jetzt anders – dorthin.
              if (r.id !== id) geheZu(`/werkbank/pakete/${r.id}`);
              return [t('werkbank.pakete.ist-jetzt-auf-version', { name: r.name, version: r.version }), archivNeuText(r.archivNeu)]
                .filter(Boolean)
                .join(' ');
            }
            const r = await paketeApi.paketInstallieren({ id, version: vorschau.paket.version, quelle, ...x });
            return t('werkbank.pakete.ist-installiert', { name: r.name, version: r.version });
          })
        }
      />
    </Fenster>
  );
}

/** Kopf: „Paket“ (mit Hinweis, wenn nicht vom Ablago-Projekt), Name mit Herausgeber (#1084), Beschreibung. */
function PaketKopf({ x }: { x: DetailZustand }) {
  const { inst, kp, offiziell } = x;
  return (
    <Kopf
      ueber={
        <>
          {t('werkbank.pakete.paket')}
          {!offiziell && (
            <>
              {' '}
              · <Etikett art="warn">{t('werkbank.pakete.nicht-vom-ablago-projekt')}</Etikett>
            </>
          )}
        </>
      }
      titel={
        <>
          {inst?.name ?? kp!.name}
          <Herausgeber wer={inst?.herausgeber ?? kp?.herausgeber} geprueft={inst ? inst.herausgeberGeprueft : offiziell} />
        </>
      }>
      <p className="leise">{inst?.beschreibung ?? kp?.beschreibung}</p>
    </Kopf>
  );
}

/** Register „Übersicht“ (#2390): Hinweise, Angaben, was das Paket tut und meldet, Umwandeln, „Dazu passend“, verwalten. */
function Uebersicht({ z, x, id }: { z: PaketeZustand; x: DetailZustand; id: string }) {
  const { inst, aus, katalog } = x;
  return (
    <>
      <Beschaedigt x={x} />
      <FehlerGehaeuft x={x} />
      <Angehalten x={x} />
      <section className="blatt" aria-labelledby="paket-angaben-titel" data-anker="pakete.angaben">
        <h2 className="h3" id="paket-angaben-titel">
          {t('werkbank.pakete.angaben')}
        </h2>
        <dl className="eigenschaften">
          <Installation x={x} />
          <Herkunft x={x} dms={z.stand?.dms} />
          <HerausgeberZeile x={x} />
          <Lizenz x={x} />
          <Laender x={x} />
          <Dienst x={x} />
          <VersionUndSprache z={z} x={x} />
          <Mehr z={z} x={x} id={id} />
        </dl>
        <Knoepfe x={x} />
      </section>
      <Zusaetze x={x} />
      {inst && <PaketUmwandeln key={`${inst.id}|${inst.version}`} paket={inst.id} />}
      {inst && katalog && z.stand && (
        <ErgaenzungenBlock z={z} inst={inst} katalog={katalog} quelle={aus?.offiziell ? undefined : aus?.url} />
      )}
      {inst && <Verwalten x={x} inst={inst} />}
    </>
  );
}

export function PaketDetail({
  z,
  id,
  quelle,
  mitgeliefert,
}: {
  z: PaketeZustand;
  id: string;
  quelle?: string;
  /** Für den Reiter „Bietet an“ (#1570): Tätigkeiten, die das Paket für Ablago übernehmen kann. */
  mitgeliefert?: MitgeliefertZustand;
}) {
  const x = usePaketDetail(z, id, quelle, bietetAn(mitgeliefert, id).length > 0);
  const { inst, kp, r, meldung, anleitungNeu, setAnleitungNeu, v } = x;
  if (!inst && !kp)
    return (
      <div className="leer">
        <p>{z.kataloge ? t('werkbank.pakete.dieses-paket-gibt-es') : t('werkbank.pakete.lade')}</p>
        {!z.kataloge && <Knopf onClick={() => z.abrufen()}>{t('werkbank.pakete.katalog-abrufen')}</Knopf>}
      </div>
    );
  return (
    <div className="einspaltig paketseite">
      <PaketKopf x={x} />
      <MeldungBox m={meldung} />
      {inst && anleitungNeu && r.reiter !== 'anleitung' && (
        <Kurzanleitung k={inst.kurzanleitung} neu schliessen={() => setAnleitungNeu(false)} />
      )}
      <PaketReiter reiter={r.reiter} liste={r.liste} noetig={!!inst?.einstellungenNoetig} setze={r.wechsel} />
      <PaketFlaeche reiter={r.reiter}>
        {r.reiter === 'uebersicht' && <Uebersicht z={z} x={x} id={id} />}
        {r.reiter === 'mitkommt' && (
          <PaketMitkommt
            inst={inst}
            v={inst ? kp?.versionen.find((x) => x.version === inst.version) : v}
            installiert={z.stand?.installiert ?? []}
          />
        )}
        {inst && <PaketReiterInhalt r={r} inst={inst} z={z} bietetAn={<BietetAn z={mitgeliefert} paket={id} />} />}
      </PaketFlaeche>
      <Installieren z={z} x={x} id={id} />
      <Update x={x} id={id} quelle={quelle} />
    </div>
  );
}
