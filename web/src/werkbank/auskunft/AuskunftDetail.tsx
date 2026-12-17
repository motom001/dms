import { useEffect, useState } from 'react';
import {
  AUSKUNFT_VERLAENGERUNG_MONATE,
  fristBis,
  istOffen,
  VERLAENGERUNG_GRUND_MAX,
  type AuskunftEintrag,
} from '../../../../shared/src/auskunft';
import { LinkZeile, Zustellen } from '../Zustellen';
import { datumText } from '../../../../shared/src/archiv';
import { datenschutzApi } from '../../api/datenschutz';
import { mappenApi } from '../../api/mappen';
import { useDaten } from '../../daten';
import { Hilfe } from '../../Hilfe';
import { Link } from '../../ort';
import { t } from '../../sprache';
import { titelOder } from '../../seiten';
import { Bereich, type BereichListe, Etikett, etikettArt, Feld, Knopf, KnopfLink, useBereiche } from '../../bausteine';
import { FristText } from './AuskuenfteListe';
import { groesse, zeit, ZUSTAND_CHIP } from './hilfen';
import type { DatenschutzZustand } from './zustand';

type Daten = ReturnType<typeof useDaten>;
type Bereiche = ReturnType<typeof useBereiche<AuskunftBereich>>;

/** Bereiche einer Auskunft (#1000): Zustellen nur, solange die Datei bereitliegt; Links und Verlauf nur, wenn es sie gibt. */
type AuskunftBereich = 'angaben' | 'zustellen' | 'links' | 'verlauf';
function auskunftBereiche(e: AuskunftEintrag, links: number): BereichListe<AuskunftBereich> {
  return [
    ['angaben', t('werkbank.auskunft.detail.angaben')],
    ...(e.bereit ? [['zustellen', t('werkbank.auskunft.bereich.zustellen')] as const] : []),
    ...(links ? [['links', t('werkbank.auskunft.detail.links')] as const] : []),
    ...(e.art === 'auskunft' ? [['verlauf', t('werkbank.auskunft.detail.verlauf')] as const] : []),
  ];
}

export function AuskunftDetail({ e, z }: { e: AuskunftEintrag; z: DatenschutzZustand }) {
  const s = z.stand!;
  const d = useDaten();
  const [zustellen, setZustellen] = useState(() => new URLSearchParams(location.search).get('zustellen') === '1');
  const [fehler, setFehler] = useState<string>();
  const links = s.links.filter((l) => l.auskunftId === e.id);
  const b = e.bereit;
  // Sprungleiste und Bereiche (#1000) wie beim Mappentyp; gemerkt je Auskunft. Aus „Erzeugen → Zustellen“ steht Zustellen offen.
  const bereiche = useBereiche(auskunftBereiche(e, links.length), 'auskunft', e.id, { offen: true });
  useEffect(() => {
    if (zustellen && b) bereiche.oeffne(['zustellen']);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim ersten Anzeigen
  return (
    <div className="editorform">
      <div className="mappenkopf">
        <p className="ueber">{t('werkbank.auskunft.detail.ueber')}</p>
        <h1>{titelOder(e.titel)}</h1>
        <p>
          <Etikett art={etikettArt(ZUSTAND_CHIP[e.zustand])}>{t(`werkbank.auskunft.zustand.${e.zustand}`)}</Etikett>
          {e.frist && istOffen(e.zustand) && (
            <>
              {' '}
              · <FristText frist={e.frist} />
            </>
          )}
        </p>
      </div>
      {bereiche.leiste(undefined, t('werkbank.auskunft.bereiche'))}
      {angaben(e, d, bereiche, z)}
      {b && zustellenBereich({ b, z, bereiche, fehler, setFehler, zustellen, setZustellen })}
      {links.length > 0 && (
        <Bereich
          id="links"
          titel={t('werkbank.auskunft.detail.links')}
          hilfe={<Hilfe ort="werkbank.auskunft.zustellen" />}
          klappe={bereiche.klappe('links')}
          kurz={t('werkbank.auskunft.bereich.links.kurz', { anzahl: links.length })}>
          <ul className="auskunft-links">
            {links.map((l) => (
              <LinkZeile key={l.id} l={l} nachher={z.laden} />
            ))}
          </ul>
        </Bereich>
      )}
      {e.art === 'auskunft' && verlauf(e, bereiche)}
    </div>
  );
}

/** Angaben: Person, Zeit, Frist, Inhalt; bei einer Anfrage der Weg zum Erzeugen. */
function angaben(e: AuskunftEintrag, d: Daten, bereiche: Bereiche, z: DatenschutzZustand) {
  const b = e.bereit;
  return (
    <Bereich
      id="angaben"
      titel={t('werkbank.auskunft.detail.angaben')}
      klappe={bereiche.klappe('angaben')}
      kurz={
        e.mappen !== undefined
          ? t('werkbank.auskunft.detail.inhaltText', {
              mappen: t('werkbank.auskunft.liste.mappen', { anzahl: e.mappen }),
              dokumente: t('werkbank.auskunft.detail.dokumente', { anzahl: e.dokumente ?? 0 }),
            })
          : zeit(e.zeit)
      }>
      <dl className="eigenschaften">
        {e.mappeId && (
          <>
            <dt>{t('werkbank.auskunft.detail.person')}</dt>
            <dd>
              <PersonVerweis id={e.mappeId} titel={e.titel} />
            </dd>
          </>
        )}
        <dt>{e.art === 'anfrage' ? t('werkbank.auskunft.detail.angefragt') : t('werkbank.auskunft.detail.erstellt')}</dt>
        <dd>{zeit(e.zeit)}</dd>
        {e.frist && <FristZeile e={e} frist={e.frist} />}
        {e.mappen !== undefined && (
          <>
            <dt>{t('werkbank.auskunft.detail.inhalt')}</dt>
            <dd>
              {t('werkbank.auskunft.detail.inhaltText', {
                mappen: t('werkbank.auskunft.liste.mappen', { anzahl: e.mappen }),
                dokumente: t('werkbank.auskunft.detail.dokumente', { anzahl: e.dokumente ?? 0 }),
              })}
              {b ? `, ${groesse(b.bytes)}` : ''}
              {e.verschluesselt ? ` · ${t('werkbank.auskunft.detail.passwort')}` : ''}
            </dd>
          </>
        )}
      </dl>
      {e.art === 'anfrage' && (
        <>
          <p>{t('werkbank.auskunft.detail.anfrage')}</p>
          <p className="knoepfe">
            <KnopfLink to={`/werkbank/auskuenfte/neu?mappe=${encodeURIComponent(e.mappeId ?? '')}`} art="haupt">
              {t('werkbank.auskunft.detail.erzeugen')}
            </KnopfLink>
          </p>
        </>
      )}
      {e.art === 'auftrag' && <p className="leise">{t('werkbank.auskunft.detail.auftrag')}</p>}
      {e.art === 'auskunft' && !b && <p className="leise klein">{t('werkbank.auskunft.detail.weg')}</p>}
      <FristVerlaengerung e={e} z={z} />
      {e.fristAufgabe && e.mappeId && d.typen.length > 0 && (
        <p className="klein">
          <Link to={`/ablage/eingang/${e.fristAufgabe}`} className="verweis">
            {t('werkbank.auskunft.detail.aufgabe')}
          </Link>
        </p>
      )}
    </Bereich>
  );
}

/** Zustellen, Herunterladen und Löschen – solange die Datei bereitliegt. */
function zustellenBereich({
  b,
  z,
  bereiche,
  fehler,
  setFehler,
  zustellen,
  setZustellen,
}: {
  b: NonNullable<AuskunftEintrag['bereit']>;
  z: DatenschutzZustand;
  bereiche: Bereiche;
  fehler: string | undefined;
  setFehler: (f: string) => void;
  zustellen: boolean;
  setZustellen: (an: boolean) => void;
}) {
  const s = z.stand!;
  return (
    <Bereich
      id="zustellen"
      titel={t('werkbank.auskunft.bereich.zustellen')}
      hilfe={<Hilfe ort="werkbank.auskunft.zustellen" />}
      klappe={bereiche.klappe('zustellen', !!fehler)}
      kurz={t('werkbank.auskunft.detail.bis', { zeit: zeit(b.bis) })}>
      <p className="leise klein">{t('werkbank.auskunft.detail.bis', { zeit: zeit(b.bis) })}</p>
      {fehler && <p className="fehlertext">{fehler}</p>}
      <p className="knoepfe">
        <Knopf art={zustellen ? 'neben' : 'haupt'} aria-expanded={zustellen} onClick={() => setZustellen(!zustellen)}>
          {zustellen ? t('werkbank.auskunft.detail.zustellenZu') : t('werkbank.auskunft.detail.zustellen')}
        </Knopf>
        <KnopfLink href={`/api/werkbank/auskunft/${b.id}/zip`} onClick={() => window.setTimeout(() => void z.laden(), 3000)}>
          {t('werkbank.auskunft.detail.herunterladen')}
        </KnopfLink>
        <Knopf
          art="gefahr"
          symbol="geloescht"
          rueckfrage={{
            titel: t('werkbank.auskunft.detail.loeschenFrage'),
            text: t('werkbank.auskunft.detail.loeschenText', { titel: titelOder(b.titel), zeit: zeit(b.erstellt) }),
            ja: t('werkbank.auskunft.detail.loeschen'),
          }}
          onClick={async () => {
            try {
              await datenschutzApi.auskunftLoeschen(b.id);
              await z.laden();
            } catch (x) {
              setFehler((x as Error).message);
            }
          }}>
          {t('werkbank.auskunft.detail.loeschen')}
        </Knopf>
      </p>
      {zustellen && <Zustellen a={b} s={s} nachher={z.laden} />}
    </Bereich>
  );
}

/** Verlauf einer erzeugten Auskunft. */
function verlauf(e: AuskunftEintrag, bereiche: Bereiche) {
  return (
    <Bereich
      id="verlauf"
      titel={t('werkbank.auskunft.detail.verlauf')}
      klappe={bereiche.klappe('verlauf')}
      kurz={
        e.verlauf.length
          ? t('werkbank.auskunft.bereich.verlauf.kurz', { anzahl: e.verlauf.length })
          : t('werkbank.auskunft.detail.verlaufLeer')
      }>
      {!e.verlauf.length ? (
        <p className="leise">{t('werkbank.auskunft.detail.verlaufLeer')}</p>
      ) : (
        <ul className="stapel auskunft-verlauf">
          {e.verlauf.map((v, i) => (
            <li key={i} className={v.erfolg === false ? 'fehlertext' : undefined}>
              <span className="leise klein">
                {zeit(v.zeit)}
                {v.von ? ` · ${v.von}` : ''}
              </span>
              <br />
              {v.text}
            </li>
          ))}
        </ul>
      )}
    </Bereich>
  );
}

/** Verweis auf die Mappe der Person – der Typ kommt aus den geladenen Daten, sonst nur der Titel. */
/** Zeile „Antwortfrist“: Datum, „verlängert“ und, solange offen, die Restzeit. */
function FristZeile({ e, frist }: { e: AuskunftEintrag; frist: string }) {
  return (
    <>
      <dt>{t('werkbank.auskunft.detail.frist')}</dt>
      <dd>
        {datumText(frist)}
        {e.verlaengert && <> · {t('werkbank.auskunft.detail.verlaengert')}</>}
        {istOffen(e.zustand) && (
          <>
            {' '}
            (<FristText frist={frist} />)
          </>
        )}
      </dd>
    </>
  );
}

/** Verlängern (#669) oder, schon verlängert, die Erinnerung, der Person Bescheid zu geben. */
function FristVerlaengerung({ e, z }: { e: AuskunftEintrag; z: DatenschutzZustand }) {
  if (!e.fristAufgabe || !e.frist || !istOffen(e.zustand)) return null;
  if (e.verlaengert)
    return <p className="leise klein">{t('werkbank.auskunft.detail.verlaengern.fertig', { datum: datumText(e.frist) })}</p>;
  return <Verlaengern aufgabe={e.fristAufgabe} frist={e.frist} nachher={z.laden} />;
}

function PersonVerweis({ id, titel }: { id: string; titel: string }) {
  const [typId, setTypId] = useState<string>();
  useEffect(() => {
    mappenApi.mappe(id).then(
      (x) => setTypId(x.mappe.typId),
      () => {},
    );
  }, [id]);
  return typId ? (
    <Link to={`/ablage/${typId}/${id}`} className="verweis">
      {titelOder(titel)}
    </Link>
  ) : (
    <span>{titelOder(titel)}</span>
  );
}

/**
 * Antwortfrist verlängern (#669, Art. 12 Abs. 3 Satz 2 DSGVO): einmal um zwei Monate, mit Pflicht-Begründung. Erst auf
 * Klick aufgeklappt; danach sagt die Seite, dass die Person Bescheid bekommen muss.
 */
function Verlaengern({ aufgabe, frist, nachher }: { aufgabe: string; frist: string; nachher(): Promise<void> | void }) {
  const [offen, setOffen] = useState(false);
  const [grund, setGrund] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const bis = fristBis(frist, AUSKUNFT_VERLAENGERUNG_MONATE);
  if (!offen)
    return (
      <p className="knoepfe">
        <Knopf groesse="klein" onClick={() => setOffen(true)}>
          {t('werkbank.auskunft.detail.verlaengern')}
        </Knopf>
      </p>
    );
  return (
    <section className="stapel" aria-label={t('werkbank.auskunft.detail.verlaengern.titel')}>
      <h3>{t('werkbank.auskunft.detail.verlaengern.titel')}</h3>
      <p className="leise">{t('werkbank.auskunft.detail.verlaengern.text')}</p>
      <Feld
        beschriftung={t('werkbank.auskunft.detail.verlaengern.grund')}
        hinweis={t('werkbank.auskunft.detail.verlaengern.grund-hinweis')}
        fehler={fehler}>
        <textarea value={grund} maxLength={VERLAENGERUNG_GRUND_MAX} rows={3} onChange={(x) => setGrund(x.target.value)} />
      </Feld>
      <div className="knoepfe">
        <Knopf
          art="haupt"
          gesperrt={!grund.trim()}
          laeuft={laeuft}
          onClick={() => {
            setLaeuft(true);
            setFehler(undefined);
            void datenschutzApi
              .auskunftVerlaengern(aufgabe, grund)
              .then(async () => {
                await nachher();
              })
              .catch((x: unknown) => setFehler((x as Error).message))
              .finally(() => setLaeuft(false));
          }}>
          {t('werkbank.auskunft.detail.verlaengern.los', { datum: datumText(bis) })}
        </Knopf>
        <Knopf onClick={() => setOffen(false)}>{t('werkbank.pakete.abbrechen')}</Knopf>
      </div>
    </section>
  );
}
