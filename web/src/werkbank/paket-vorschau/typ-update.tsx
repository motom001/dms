import { useState } from 'react';
import { Aufklapper, HakenFeld } from '../../bausteine';
import type { EntfallPlan, RegisterEntfallPlan, TeilPlan } from '../../../../shared/src/pakete';
import type { PaketVorschau } from '../../api/pakete';
import { t } from '../../sprache';
import type { VorschauZustand } from './zustand';

type Typ = PaketVorschau['typen'][number];
type Z = Pick<VorschauZustand, 'typErsetzen' | 'setTypErsetzen' | 'behalten' | 'setBehalten'>;

/** „Was“ eines Teils in Worten, z. B. „Titel-Vorlage, Beschreibung“. */
const was = (a: TeilPlan) => a.was.map((w) => t.frei(`werkbank.pakete.update.was.${w}`)).join(', ');
/** Ein Teil in Worten: „Mappentyp (Titel-Vorlage)“, „Feld „Datum“ (Beschriftung, Hilfe)“, „Register „Allgemein“ (Reihenfolge)“. */
const teil = (a: TeilPlan) => t.frei(`werkbank.pakete.update.teil.${a.art}`, { name: a.name, was: was(a) });

/** Ein entfallendes Feld in einem Satz (Kommentar Entwicklung an #1658: ohne Rückfrage, Werte in die Notiz). */
function entfallText(e: EntfallPlan): string {
  if (e.nach) return t('werkbank.pakete.update.umbenannt', { feld: e.label, nach: e.nach.label, anzahl: e.anzahl });
  return e.anzahl
    ? t('werkbank.pakete.update.entfaellt-werte', { feld: e.label, anzahl: e.anzahl })
    : t('werkbank.pakete.update.entfaellt', { feld: e.label });
}

const umschalten = (liste: string[], k: string, an: boolean) => (an ? [...liste, k] : liste.filter((x) => x !== k));

/** Ein Register, das das Paket nicht mehr mitbringt (Folge #1719), in einem Satz – mit den Feldern, die dann umziehen. */
const registerText = (r: RegisterEntfallPlan) =>
  r.felder.length
    ? t('werkbank.pakete.update.register-entfaellt-felder', { name: r.name, felder: r.felder.join(', ') })
    : t('werkbank.pakete.update.register-entfaellt', { name: r.name });

/**
 * Update eines vorhandenen Mappentyps (#1658): was sich ändert und was entfällt, je ein Satz; was die Verwaltung geändert
 * hat, bleibt – mit „Trotzdem …“. Felder, die einem anderen Paket gehören oder selbst angelegt sind (#1760), nennt sie
 * nur: Das Update übernimmt daran nichts. „Behalten“ gibt es nur aufgeklappt (Kommentar Entwicklung: für Fortgeschrittene).
 */
export function TypUpdateZeilen({ eintrag, z }: { eintrag: Typ; z: Z }) {
  const [offen, setOffen] = useState(false);
  const aen = eintrag.aenderungen ?? [];
  const weg = eintrag.entfaellt ?? [];
  const fremd = eintrag.fremdeFelder ?? [];
  const register = eintrag.registerEntfaellt ?? [];
  if (!aen.length && !weg.length && !fremd.length && !register.length) return null;
  // Verknüpfungsregister (#2669) entfallen unverändert von selbst; alle anderen nur auf Wunsch.
  const registerVonSelbst = register.filter((r) => r.zustand === 'aktualisiert');
  const registerWeg = register.filter((r) => r.zustand !== 'aktualisiert');
  const neu = aen.filter((a) => a.zustand === 'aktualisiert');
  const entfaellt = weg.filter((e) => e.zustand === 'aktualisiert');
  const bleibt = [...aen.filter((a) => a.zustand !== 'aktualisiert'), ...weg.filter((e) => e.zustand !== 'aktualisiert')];
  const behaltbar = [
    ...entfaellt.map((e) => ({ teil: e.teil, text: t('werkbank.pakete.update.behalten', { feld: e.label }) })),
    ...registerVonSelbst.map((r) => ({ teil: r.teil, text: t('werkbank.pakete.update.register-behalten', { name: r.name }) })),
  ];
  const kennung = `typ-update-${eintrag.schluessel}`;
  return (
    <div className="stapel klein">
      {neu.length > 0 && <p>{t('werkbank.pakete.update.aendert', { liste: neu.map(teil).join('; ') })}</p>}
      {entfaellt.map((e) => (
        <p key={e.teil}>{entfallText(e)}</p>
      ))}
      {registerVonSelbst.map((r) => (
        <p key={r.teil}>{t('werkbank.pakete.update.verknuepfungen-entfaellt', { name: r.name })}</p>
      ))}
      {fremd.map((f) => (
        <p key={`fremd-${f.key}`} className="leise">
          {f.herkunft.art === 'paket'
            ? t('werkbank.pakete.update.fremd-paket', { feld: f.label, paket: f.herkunft.name })
            : t('werkbank.pakete.update.fremd-selbst', { feld: f.label })}
        </p>
      ))}
      {bleibt.map((b) => {
        const feld = 'key' in b;
        return (
          <div key={b.teil} className="stapel">
            <span className="leise">
              {t(b.zustand === 'geaendert' ? 'werkbank.pakete.update.bleibt' : 'werkbank.pakete.update.bleibt-unbekannt', {
                teil: feld ? t('werkbank.pakete.update.teil.entfaellt', { name: b.label }) : teil(b),
              })}
            </span>
            <HakenFeld beschriftung={feld ? t('werkbank.pakete.update.trotzdem-entfernen') : t('werkbank.pakete.update.trotzdem-ersetzen')}>
              <input
                type="checkbox"
                checked={z.typErsetzen.includes(b.teil)}
                onChange={(e) => z.setTypErsetzen(umschalten(z.typErsetzen, b.teil, e.target.checked))}
              />
            </HakenFeld>
          </div>
        );
      })}
      {/* Folge #1719: Register, die das Paket nicht mehr mitbringt – nur auf Wunsch entfernen (Haken aus). */}
      {registerWeg.map((r) => (
        <div key={r.teil} className="stapel">
          <span className="leise">{registerText(r)}</span>
          <HakenFeld beschriftung={t('werkbank.pakete.update.register-entfernen', { name: r.name })}>
            <input
              type="checkbox"
              checked={z.typErsetzen.includes(r.teil)}
              onChange={(e) => z.setTypErsetzen(umschalten(z.typErsetzen, r.teil, e.target.checked))}
            />
          </HakenFeld>
        </div>
      ))}
      {behaltbar.length > 0 && (
        <section className="aufklappbereich">
          <Aufklapper offen={offen} steuert={kennung} umschalten={() => setOffen(!offen)}>
            <span>{t('werkbank.pakete.update.behalten-titel')}</span>
          </Aufklapper>
          {offen && (
            <div id={kennung} className="aufklappinhalt stapel">
              <p className="leise">{t('werkbank.pakete.update.behalten-text')}</p>
              {behaltbar.map((e) => (
                <HakenFeld key={e.teil} beschriftung={e.text}>
                  <input
                    type="checkbox"
                    checked={z.behalten.includes(e.teil)}
                    onChange={(ev) => z.setBehalten(umschalten(z.behalten, e.teil, ev.target.checked))}
                  />
                </HakenFeld>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
