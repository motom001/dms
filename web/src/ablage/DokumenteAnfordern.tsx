import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  HOCHLADELINK_DATEIEN_MAX,
  HOCHLADELINK_DATEIEN_STANDARD,
  HOCHLADELINK_PASSWORT_MIN,
  HOCHLADELINK_TAGE_MAX,
  HOCHLADELINK_TAGE_STANDARD,
  HOCHLADELINK_TEXT_MAX,
  HOCHLADELINK_TITEL_MAX,
  type HochladeLink,
  type HochladeLinkStand,
} from '../../../shared/src/hochladelinks';
import { gebietsschema } from '../../../shared/src/sprache';
import { hochladeLinksApi } from '../api/hochladelinks';
import { Etikett, Feld, Knopf, type EtikettArt } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { t } from '../sprache';
import s from './DokumenteAnfordern.module.css';

/**
 * „Dokumente anfordern“ (#2004) unter Neue Post: einen Hochlade-Link anlegen (Titel, Text, wer die Post bekommt,
 * Ablauf, Höchstzahl, wahlweise Passwort), den Link einmal zum Kopieren zeigen und die eigenen Links widerrufen.
 * Was über den Link hochkommt, landet als Neue Post bei der gewählten Person.
 */

const STAND_ETIKETT: Record<HochladeLinkStand, EtikettArt> = { aktiv: 'gut', voll: 'leise', abgelaufen: 'leise', widerrufen: 'leise' };
const standText = (x: HochladeLinkStand) =>
  ({
    aktiv: t('ablage.anfordern.stand.aktiv'),
    voll: t('ablage.anfordern.stand.voll'),
    abgelaufen: t('ablage.anfordern.stand.abgelaufen'),
    widerrufen: t('ablage.anfordern.stand.widerrufen'),
  })[x];

export function DokumenteAnfordernKnopf() {
  const [offen, setOffen] = useState(false);
  return (
    <>
      <Knopf groesse="klein" onClick={() => setOffen(true)} title={t('ablage.anfordern.knopf-titel')}>
        {t('ablage.anfordern.knopf')}
      </Knopf>
      {offen && <DokumenteAnfordern schliessen={() => setOffen(false)} />}
    </>
  );
}

function DokumenteAnfordern({ schliessen }: { schliessen: () => void }) {
  const d = useDaten();
  const { ich } = useKonto();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const x = ref.current;
    if (x && !x.open) x.showModal?.();
  }, []);
  const personen = d.personen.filter((p) => !p.art && p.aktiv !== false);
  const [titel, setTitel] = useState('');
  const [text, setText] = useState('');
  const [an, setAn] = useState(ich?.id ?? '');
  const [tage, setTage] = useState(HOCHLADELINK_TAGE_STANDARD);
  const [maxDateien, setMaxDateien] = useState(HOCHLADELINK_DATEIEN_STANDARD);
  const [passwort, setPasswort] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const [neu, setNeu] = useState<{ url: string; passwort: boolean } | null>(null);
  const [kopiert, setKopiert] = useState(false);
  const [links, setLinks] = useState<HochladeLink[] | null>(null);
  const [adresse, setAdresse] = useState<string | null>(null);

  const laden = () =>
    hochladeLinksApi.liste().then(
      (r) => {
        setLinks(r.links);
        setAdresse(r.adresse);
      },
      (e: Error) => setFehler(e.message),
    );
  useEffect(() => {
    void laden();
  }, []);

  async function anlegen(e: FormEvent) {
    e.preventDefault();
    setLaeuft(true);
    setFehler(undefined);
    try {
      const r = await hochladeLinksApi.anlegen({ titel, text, an, tage, maxDateien, passwort });
      // Ohne eingestellte Adresse die, unter der diese Seite gerade läuft (auch hinter dem Reverse Proxy).
      setNeu({ url: r.url ?? `${adresse ?? location.origin}/hochladen#${r.schluessel}`, passwort: !!passwort });
      setKopiert(false);
      setTitel('');
      setText('');
      setPasswort('');
      await laden();
    } catch (x) {
      setFehler((x as Error).message);
    } finally {
      setLaeuft(false);
    }
  }

  async function kopieren(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setKopiert(true);
    } catch {
      setKopiert(false);
    }
  }

  async function widerrufen(l: HochladeLink) {
    setFehler(undefined);
    try {
      await hochladeLinksApi.widerrufen(l.id);
      await laden();
    } catch (x) {
      setFehler((x as Error).message);
    }
  }

  const datum = (iso: string) => new Date(iso).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' });
  const name = (pid: string) => personen.find((p) => p.id === pid)?.name ?? d.person(pid);

  return (
    <dialog
      ref={ref}
      className={s.dialog}
      aria-labelledby={`${id}-t`}
      onCancel={(e) => {
        e.preventDefault();
        schliessen();
      }}>
      <div className={s.inhalt}>
        <h2 id={`${id}-t`} className="h3">
          {t('ablage.anfordern.titel')}
        </h2>
        <p className="leise">{t('ablage.anfordern.einleitung')}</p>
        {neu ? (
          <div className={s.neu} role="status">
            <p className="hinweis gut">{t('ablage.anfordern.angelegt')}</p>
            <Feld beschriftung={t('ablage.anfordern.link')} hinweis={t('ablage.anfordern.link-hinweis')}>
              <input readOnly value={neu.url} className="mono" onFocus={(e) => e.target.select()} />
            </Feld>
            {neu.passwort && <p className="klein">{t('ablage.anfordern.passwort-getrennt')}</p>}
            <div className={s.knoepfe}>
              <Knopf art="haupt" onClick={() => kopieren(neu.url)}>
                {kopiert ? t('ablage.anfordern.kopiert') : t('ablage.anfordern.kopieren')}
              </Knopf>
              <Knopf onClick={() => setNeu(null)}>{t('ablage.anfordern.weiteren')}</Knopf>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void anlegen(e)} className={s.form}>
            <Feld beschriftung={t('ablage.anfordern.feld-titel')} hinweis={t('ablage.anfordern.feld-titel-hinweis')}>
              <input value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={HOCHLADELINK_TITEL_MAX} required autoFocus />
            </Feld>
            <Feld beschriftung={t('ablage.anfordern.feld-text')} hinweis={t('ablage.anfordern.feld-text-hinweis')} optional>
              <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={HOCHLADELINK_TEXT_MAX} rows={3} />
            </Feld>
            <Feld beschriftung={t('ablage.anfordern.feld-an')} hinweis={t('ablage.anfordern.feld-an-hinweis')}>
              <select value={an} onChange={(e) => setAn(e.target.value)} required>
                {!personen.some((p) => p.id === an) && <option value="">{t('ablage.anfordern.waehlen')}</option>}
                {personen.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Feld>
            <div className={s.zeile}>
              <Feld beschriftung={t('ablage.anfordern.feld-tage')}>
                <input
                  type="number"
                  min={1}
                  max={HOCHLADELINK_TAGE_MAX}
                  value={tage}
                  onChange={(e) => setTage(Number(e.target.value))}
                  required
                />
              </Feld>
              <Feld beschriftung={t('ablage.anfordern.feld-dateien')}>
                <input
                  type="number"
                  min={1}
                  max={HOCHLADELINK_DATEIEN_MAX}
                  value={maxDateien}
                  onChange={(e) => setMaxDateien(Number(e.target.value))}
                  required
                />
              </Feld>
            </div>
            <Feld
              beschriftung={t('ablage.anfordern.feld-passwort')}
              hinweis={t('ablage.anfordern.feld-passwort-hinweis', { min: HOCHLADELINK_PASSWORT_MIN })}
              optional>
              <input type="password" value={passwort} onChange={(e) => setPasswort(e.target.value)} autoComplete="new-password" />
            </Feld>
            <div className={s.knoepfe}>
              <Knopf art="haupt" type="submit" laeuft={laeuft} gesperrt={!titel.trim() || !an}>
                {t('ablage.anfordern.anlegen')}
              </Knopf>
            </div>
          </form>
        )}
        {fehler && (
          <p className="fehlertext" role="alert">
            {fehler}
          </p>
        )}
        <h3 className="h4">{t('ablage.anfordern.meine')}</h3>
        {links === null ? (
          <p className="leise">…</p>
        ) : !links.length ? (
          <p className="leise">{t('ablage.anfordern.keine')}</p>
        ) : (
          <ul className={s.liste}>
            {links.map((l) => (
              <li key={l.id} className={s.eintrag}>
                <div className={s.eintragText}>
                  <strong>{l.titel}</strong> <Etikett art={STAND_ETIKETT[l.stand]}>{standText(l.stand)}</Etikett>
                  <span className="leise klein">
                    {' '}
                    {t('ablage.anfordern.zeile', {
                      an: name(l.an),
                      dateien: l.dateien,
                      max: l.maxDateien,
                      bis: datum(l.ablauf),
                    })}
                    {l.passwort ? ` · ${t('ablage.anfordern.mit-passwort')}` : ''}
                  </span>
                </div>
                {l.stand === 'aktiv' ? (
                  <Knopf groesse="klein" onClick={() => widerrufen(l)}>
                    {t('ablage.anfordern.widerrufen')}
                  </Knopf>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <div className={s.knoepfe}>
          <Knopf onClick={schliessen}>{t('ablage.anfordern.schliessen')}</Knopf>
        </div>
      </div>
    </dialog>
  );
}
