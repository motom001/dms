import { feldLabel } from '../../../../shared/src/beschriftung';
import { istLeer, type Feld } from '../../../../shared/src/model';
import { Knopf } from '../../bausteine';
import { t } from '../../sprache';
import { ausRoh, zuRoh } from '../../werte';
import type { Kern } from './kern';

/** Zum Feld (#887): ins Register des Felds, Abschnitt auf, hinrollen und den Fokus aufs Feld. */
export function springeZu(z: Kern, k: string) {
  const r = z.register.find((x) => x.art === 'felder' && z.felderAuf(x).some((f) => f.key === k));
  if (r) z.setAktiv(r.key);
  z.oeffneAbschnitte([k]);
  window.setTimeout(() => {
    const el = document.querySelector<HTMLElement>(`form.mitregistern [data-anker="mappe.feld:${k}"]`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // Zuerst die Eingabe selbst: Davor steht im Kopf des Felds oft die Nummer des Rahmens.
    const eingabe = el?.querySelector<HTMLElement>('input, select, textarea') ?? el?.querySelector<HTMLElement>('button, a');
    eingabe?.focus({ preventScroll: true });
  }, 40);
}

/**
 * Worauf es noch ankommt (#2350), oben im Ergebnis: Werte, bei denen Ablago nicht sicher ist, und leere Pflichtfelder – je
 * Feld ein Knopf, der hinführt. Verschwindet Feld für Feld, sobald sie geändert oder ausgefüllt sind; sicher Erkanntes
 * steht hier nicht.
 */
export function Pruefliste({ z }: { z: Kern }) {
  const sichtbar = z.p.typ.felder.filter(
    (f) => !z.ausgeblendet.has(f.key) && !z.anz.verborgen.has(f.key) && z.geschuetzt[f.key] === undefined && !f.berechnetVon,
  );
  const unsicher = sichtbar.filter((f) => {
    const v = z.vorschlaege[f.key];
    return v?.art === 'eingetragen' && v.sicherheit !== 'hoch' && JSON.stringify(z.roh[f.key]) === JSON.stringify(zuRoh(f, v.wert));
  });
  const leer = sichtbar.filter((f) => f.pflicht && f.typ !== 'janein' && istLeer(ausRoh(f, z.roh[f.key])));
  const erkannt = Object.values(z.vorschlaege).some((v) => v.art === 'eingetragen');
  if (!unsicher.length && !leer.length) return erkannt ? <p>{t('ablage.mappeformular.alles-sicher')}</p> : null;
  return (
    <>
      <Felder z={z} titel={t('ablage.mappeformular.bitte-ansehen')} felder={unsicher} />
      <Felder z={z} titel={t('ablage.mappeformular.noch-leer')} felder={leer} />
    </>
  );
}

function Felder({ z, titel, felder }: { z: Kern; titel: string; felder: Feld[] }) {
  if (!felder.length) return null;
  return (
    <div className="ad-pruefen" role="group" aria-label={titel}>
      <strong>{titel}</strong>
      {felder.map((f) => (
        <Knopf key={f.key} groesse="klein" onClick={() => springeZu(z, f.key)}>
          {feldLabel(f)}
        </Knopf>
      ))}
    </div>
  );
}
