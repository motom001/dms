/**
 * Volltext einer XML-E-Rechnung (#1746, XRechnung): Ablago liest XML nicht als Text, eine E-Rechnung aber schon – ihr
 * Volltext ist der lesbare Auszug (wie bei „Aus Dokument ausfüllen“). So findet die Suche sie, und „Wohin gehört das?“
 * und die Erkennung beim Zuordnen haben Text. Gelesen über die Leistung „E-Rechnung lesen“ (#1570) mit ihren Grenzen;
 * ohne Leistung (Werkzeuge einzeln) bleibt XML ausgelassen wie bisher.
 */
import type { Dokument } from '../../../shared/src/model';
import { erechnungText, istXmlDatei, type ERechnung } from '../../../shared/src/erechnung';
import type { Leistungsweg } from '../../../shared/src/leistungen';
import { erkenneSprache, istTextsprache, spracheZuInfo } from '../../../shared/src/textsprache';
import { ERECHNUNG_XML_MAX } from '../grundlagen/grenzen';
import { protokoll } from '../protokoll/protokoll';
import type { OcrErgebnis } from '../repo';
import { t } from '../sprache/sprache';

const log = protokoll.modul('texterkennung');

/** Ergebnis für eine XML-E-Rechnung; null, wenn es keine ist oder sie sich nicht lesen lässt (dann wie bisher). */
export async function erechnungVolltext(
  d: Pick<Dokument, 'id' | 'name' | 'mime' | 'groesse'>,
  lies: () => Promise<Buffer>,
  leistung: Leistungsweg | null,
  signal?: AbortSignal,
): Promise<OcrErgebnis | null> {
  if (!leistung || !istXmlDatei(d.name, d.mime) || d.groesse > ERECHNUNG_XML_MAX) return null;
  try {
    const datei = { inhalt: await lies(), mime: 'application/xml', name: d.name };
    if (signal?.aborted) return null;
    const er = (await leistung('dokument.lesen.erechnung@1', { datei }, { signal })).intern?.er as ERechnung | undefined;
    if (!er) return null;
    const text = erechnungText(er);
    if (!text.trim()) return null;
    const sprache = erkenneSprache(text);
    return {
      stand: 'fertig',
      text,
      seiten: 1,
      info: t('meldungen.erkennung.erechnung-gelesen') + (sprache ? spracheZuInfo(sprache) : ''),
      sprache: sprache && istTextsprache(sprache.sprache) ? sprache.sprache : null,
    };
  } catch (f) {
    log.info('XML ohne lesbare E-Rechnung', { dokument: d.id, grund: (f as Error).message.slice(0, 200) });
    return null;
  }
}
