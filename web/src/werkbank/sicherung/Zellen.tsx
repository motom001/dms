import { huellenDateiname } from '../../../../shared/src/sicherungshuelle';
import { gebietsschema } from '../../../../shared/src/sprache';
import type { SicherungEintrag, SicherungStand } from '../../api/betrieb';
import { Knopf } from '../../bausteine';
import { useHandbuch } from '../../Hilfe';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { bytes, externStatus, zeit, zielName } from '../sicherungFormat';

/** What only Ablago shows in the list of backups of `@basis-app/workbench` (#2565): content, where, and after a download. */

/** Spalte „Inhalt“: „5 Mappen, 12 Dateien · Ablago 0.358.0“. */
export function InhaltZelle({ e }: { e: SicherungEintrag | undefined }) {
  if (!e?.meta) return '–';
  const { mappen, dateien } = e.meta.anzahl;
  return (
    <>
      {t('werkbank.sicherung.mappen-dateien', {
        mappen: mappen.toLocaleString(gebietsschema()),
        dateien: dateien.toLocaleString(gebietsschema()),
      })}
      <span className="leise klein"> {t('werkbank.sicherung.ablago', { dms: e.meta.umgebung.dms })}</span>
    </>
  );
}

/**
 * Zelle „Wo“: „lokal ✓ · extern ✓ geprüft“ – je Paket ein Teil, Einzelheiten im Titel. `amZiel` (#976): Pakete, deren
 * Ziel die Sicherung ebenfalls führt, ohne dass Ablago einen Stand dazu hat (z. B. nach dem Neuaufsetzen).
 */
export function OrtZelle({ e, s }: { e: SicherungEintrag; s: SicherungStand }) {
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
export function Heruntergeladen({ e, schliessen }: { e: SicherungEintrag; schliessen(): void }) {
  const handbuch = useHandbuch();
  const sha = e.meta?.sha256 ?? e.schlank?.sha256 ?? null;
  const beginn = e.meta?.beginn ?? e.schlank?.beginn ?? null;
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
