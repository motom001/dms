/**
 * Dann-Karte „Auskunftsanfrage melden“ (#669): meldet für die Person im Verweisfeld `person` eine Anfrage nach Art. 15
 * DSGVO an die Datenschutz-Auskünfte (Antwortfrist für die Administratoren) bzw. zieht sie wieder zurück. Modell,
 * Prüfung und Kurzform stehen in `shared/src/automatisierung-auskunft.ts`, Frist und Zurückziehen in
 * `datenschutz/anfragen.ts`.
 *
 * - **Rechte:** Die Person liest die Automatisierung mit ihrem Zugriff (`c.z`); darf sie es nicht, bleibt es beim
 *   Vermerk im Lauf (kein Fehler). Den Titel der Person nennt der Lauf nur dann.
 * - **Einmal je Mappe:** Läuft die Karte für dieselbe Mappe noch einmal (z. B. bei „angelegt oder gespeichert“), entsteht
 *   keine zweite Frist.
 * - **Zurückziehen** braucht keine lesbare Mappe (auch nach „Mappe gelöscht“): Es zählt die Id aus dem Ereignis.
 */
import { feldLabel } from '../../../shared/src/beschriftung';
import { auskunftProbleme, type DannKarte } from '../../../shared/src/automatisierung';
import { formatiere } from '../../../shared/src/model';
import { datumText } from '../../../shared/src/archiv';
import { uebersetzer } from '../../../shared/src/sprache';
import texte from '../../../shared/src/sprachen/de/automatisierung.json';
import { DANN_AUSFUEHRER, KarteLeer, type KartenKontext } from './';
import { Fachfehler } from '../grundlagen/fehler';
import { istUuid } from '../repo';
import { t } from '../sprache/sprache';

const t2 = uebersetzer({ automatisierung: texte });
type Karte = Extract<DannKarte, { art: 'auskunft' }>;

/** Fehlt das Recht (403) oder sieht die Automatisierung die Mappe nicht (404)? */
const ohneRecht = (e: unknown) => e instanceof Fachfehler && (e.status === 403 || e.status === 404);

async function zurueckziehen(c: KartenKontext): Promise<string> {
  const id = c.mappe?.id ?? (typeof c.daten.mappe === 'string' ? c.daten.mappe : '');
  if (!istUuid(id)) throw new KarteLeer(t2('automatisierung.karte.auskunft.zurueck.keine'));
  const r = await c.dienst.datenschutzDienst.anfragen.zurueckziehen(id, c.konto.id, c.trocken);
  if (!r.erledigt && !r.bleibt) throw new KarteLeer(t2('automatisierung.karte.auskunft.zurueck.keine'));
  const bleibt = r.bleibt ? t2('automatisierung.karte.auskunft.zurueck.bleibt', { bleibt: r.bleibt }) : '';
  return t2(`automatisierung.karte.auskunft.zurueck.${c.trocken ? 'trocken' : 'ergebnis'}`, { erledigt: r.erledigt, bleibt });
}

async function melden(k: Karte, c: KartenKontext): Promise<string> {
  if (!c.mappe || !c.typ) throw new Fachfehler(422, t2('automatisierung.karte.auskunft.ohne-mappe'));
  const feld = c.typ.felder.find((f) => f.key === k.person);
  const roh = c.mappe.werte[k.person];
  const person = (Array.isArray(roh) ? roh : [roh]).find((x): x is string => typeof x === 'string' && istUuid(x));
  if (!person) throw new KarteLeer(t2('automatisierung.karte.auskunft.leer', { person: feld ? feldLabel(feld) : k.person }));
  const eingang = k.eingang ? c.mappe.werte[k.eingang] : null;
  const kf = k.kanal ? c.typ.felder.find((f) => f.key === k.kanal) : undefined;
  const kanal = kf && kf.typ !== 'passwort' ? formatiere(kf, c.mappe.werte[kf.key] as never) : '';
  try {
    const r = await c.dienst.datenschutzDienst.anfragen.melden({
      anfrage: c.mappe.id,
      person,
      eingang: typeof eingang === 'string' ? eingang : null,
      kanal,
      z: c.z,
      von: c.konto.id,
      automatisierung: c.automatisierung.id,
      trocken: c.trocken,
    });
    const werte = { titel: r.titel, bis: datumText(r.bis) };
    if (r.vorhanden) return t2('automatisierung.karte.auskunft.vorhanden', werte);
    return t2(`automatisierung.karte.auskunft.${c.trocken ? 'trocken' : 'ergebnis'}`, werte);
  } catch (e) {
    if (ohneRecht(e)) throw new KarteLeer(t2('automatisierung.karte.auskunft.ohne-recht'));
    throw e;
  }
}

DANN_AUSFUEHRER.auskunft = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'auskunft') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  if (c.typ) {
    const [problem] = auskunftProbleme(k, c.typ);
    if (problem) throw new Fachfehler(422, problem);
  }
  return k.was === 'zurueckziehen' ? zurueckziehen(c) : melden(k, c);
};
