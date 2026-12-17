import type { ErkennungStand } from '../api/suche';
import { Hilfe } from '../Hilfe';
import { rueckfrage } from '../rueckfrage';
import { t } from '../sprache';
import type { KiWann } from '../../../shared/src/klassifizierung';
import { Feld, HakenFeld } from '../bausteine';

/** Bestätigung des Datenabflusses (#511), wenn ein Paket mit Netzzugriff die Erkennung übernehmen soll. */
export async function abflussBestaetigen(paket: string): Promise<boolean> {
  return rueckfrage({ titel: t('erkennung.abfluss.titel'), text: t('erkennung.abfluss.text', { paket }), ja: t('erkennung.abfluss.ja') });
}

/**
 * Werkbank → Pakete → Paket mit dms:erkennen → Einstellungen (#511, #996 Feldart `erkennung_standard`): als Standard
 * für „Aus Dokument ausfüllen“ nutzen. Gespeichert wird mit dem Knopf des Reiters; ein Paket mit Netzzugriff erst nach
 * der Bestätigung des Datenabflusses (beim Speichern).
 */
export function ErkennungFeld({
  paket,
  s,
  wert,
  setze,
}: {
  paket: string;
  s: ErkennungStand;
  wert: ErkennungWert;
  setze: (v: ErkennungWert) => void;
}) {
  const ich = s.pakete.find((p) => p.id === paket);
  return (
    <>
      <p className="leise klein">
        {t('erkennung.werkbank.text')} <Hilfe ort="pakete.erkennung" />
      </p>
      <HakenFeld beschriftung={t('erkennung.werkbank.standard')} hinweis={t('erkennung.werkbank.standard.hilfe')}>
        <input type="checkbox" checked={wert.an} onChange={(e) => setze({ ...wert, an: e.target.checked })} />
      </HakenFeld>
      {/* KI-Dienst als zweite Stufe (#1933): Ein Dienst im Netz kostet je Aufruf – Standard nur bei unsicheren Briefen. */}
      {ich?.netz && (
        <Feld beschriftung={t('erkennung.werkbank.ki-wann')} hinweis={t('erkennung.werkbank.ki-wann.hilfe')}>
          <select value={wert.wann} onChange={(e) => setze({ ...wert, wann: e.target.value === 'immer' ? 'immer' : 'unsicher' })}>
            <option value="unsicher">{t('erkennung.werkbank.ki-wann.unsicher')}</option>
            <option value="immer">{t('erkennung.werkbank.ki-wann.immer')}</option>
          </select>
        </Feld>
      )}
      {ich && !ich.laeuft && <p className="leise klein">{t('erkennung.werkbank.laeuft-nicht')}</p>}
    </>
  );
}

/** Wert der Feldart `erkennung_standard` im Formular: Standard für „Aus Dokument ausfüllen“ und wann die KI gefragt wird. */
export interface ErkennungWert {
  an: boolean;
  wann: KiWann;
}

/**
 * Werkbank → Pakete → Paket mit dms:klassifizieren (#939): wann es bei „Wohin gehört das?“ mitredet. Ein Paket mit Netz
 * nur, wenn es oben als Standard für „Aus Dokument ausfüllen“ gewählt ist (mit bestätigtem Datenabfluss); ohne Netz immer.
 */
export function KlassifizierenBlock({ netz }: { netz: boolean }) {
  return (
    <>
      <h2 className="h3">
        {t('erkennung.klassifizieren.titel')} <Hilfe ort="pakete.klassifizieren" />
      </h2>
      <p className="leise klein">{netz ? t('erkennung.klassifizieren.netz') : t('erkennung.klassifizieren.lokal')}</p>
    </>
  );
}
