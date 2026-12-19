/**
 * Nach außen (#1564): Die Dann-Karten „URL aufrufen“ und „E-Mail senden“ (#671, #1161) sind Leistungen des offiziellen
 * Pakets mit der Schnittstelle `dms:nach-aussen`. Damit gilt für sie Frage 1 von „Was Ablago darf“ wie für jeden Helfer
 * mit Internet: Unterhalb von „Auch Helfer, die Dienste im Netz nutzen“ gibt es sie nicht.
 *
 * Ausgeführt werden die Karten weiter im Kern – mit allen Schutzmaßnahmen (Liste erlaubter Ziele, nur https, keine
 * Weiterleitungen, interne Adressen gesperrt, Bremsen, Ausgangskorb). Das Paket schaltet sie frei; ein anderes Paket
 * kann es nicht (die Installation lehnt die Schnittstelle ab, und hier zählt nur der belegte offizielle Herausgeber).
 *
 * Bestand: Eine Installation, die die Karten schon nutzte, bekommt beim ersten Start mit dieser Version einen Vermerk
 * (`nach_aussen_bestand`). Ihre Automatisierungen laufen damit weiter wie bisher, auch ohne das Paket – aber nur, solange
 * Frage 1 „Dienste im Netz“ erlaubt. Nichts wird ungefragt strenger oder lockerer (#1562).
 */
import { erlaubt } from '../../../shared/src/darf';
import { istOffiziellerHerausgeber } from '../../../shared/src/kennungen';
import { hatSchnittstelle, type InstalliertesPaket } from '../../../shared/src/pakete';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { darfStand } from './darf';

/** Einstellung: true = die Installation nutzte die Karten schon vor #1564; false = nein (beim ersten Start gesetzt). */
export const NACH_AUSSEN_BESTAND = 'nach_aussen_bestand';

/** Ob die Karten gehen, und wenn nicht, warum (in Worten). `paket`: Name des Pakets, das sie freischaltet. */
interface NachAussen {
  frei: boolean;
  grund?: string;
  paket?: string;
  bestand?: boolean;
}

/** Das offizielle Paket mit `dms:nach-aussen`, belegt aus dem Katalog – angehalten oder nicht. */
const nachAussenPaket = (pakete: InstalliertesPaket[]) =>
  pakete.find(
    (p) => hatSchnittstelle(p.laeufer, 'dms:nach-aussen') && istOffiziellerHerausgeber(p.herausgeber) && p.herausgeberGeprueft !== false,
  );

/** Dürfen „URL aufrufen“ und „E-Mail senden“ gerade laufen? */
export async function nachAussen(einst: Einstellungen | undefined, pakete: InstalliertesPaket[]): Promise<NachAussen> {
  const darf = await darfStand(einst);
  if (!erlaubt(darf.pakete, 'netz')) return { frei: false, grund: t('werkbank.darf.nach-aussen.darf') };
  const p = nachAussenPaket(pakete);
  if (p && !p.angehalten) return { frei: true, paket: p.name };
  if ((await einst?.lies(NACH_AUSSEN_BESTAND)) === true) return { frei: true, bestand: true };
  if (p) return { frei: false, grund: t('werkbank.darf.nach-aussen.angehalten', { name: p.name }) };
  return { frei: false, grund: t('werkbank.darf.nach-aussen.fehlt') };
}

/**
 * Beim Start einmal: Vermerk für den Bestand setzen (true, wenn schon Automatisierungen die Karten nutzen). Gesetzt wird
 * nur, wenn noch nichts gesetzt ist – auch bei mehreren Prozessen genau einmal (`tausche`).
 */
export async function nachAussenBestand(einst: Einstellungen | undefined, nutztKarten: () => Promise<boolean>): Promise<void> {
  if (!einst || (await einst.lies(NACH_AUSSEN_BESTAND)) != null) return;
  const ja = await nutztKarten();
  if (einst.tausche) {
    if (!(await einst.tausche(NACH_AUSSEN_BESTAND, null, ja))) return;
  } else await einst.schreibe(NACH_AUSSEN_BESTAND, ja);
  if (ja) protokoll.modul('pakete').info('URL aufrufen und E-Mail senden: bestehende Automatisierungen laufen weiter (Bestand)');
}
