/**
 * Aus einem Ziel außer Haus holen (#2270): nur auf dem frischen System, nur mit dem Einrichtungscode (wie das
 * Wiederherstellen). Siehe wiederherstellung-ziel.ts.
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { ok, b } from '../http/routen-hilfen';
import type { Anfrage } from '../http/routen-typen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { WiederherstellungsZiel } from './wiederherstellung-ziel';

/** Das Zurückholen fürs frische System aus den Teilen des Routen-Kontexts. */
export function wiederherstellungsZiel(k: Pick<RoutenKontext, 'dienst' | 'pakete' | 'sicherung'>): WiederherstellungsZiel {
  return new WiederherstellungsZiel({
    pakete: k.pakete,
    einstellungen: { lies: (x) => k.sicherung().einstellungen.lies(x), schreibe: (x, v) => k.sicherung().einstellungen.schreibe(x, v) },
    entfernt: () => k.sicherung().entfernt,
    bereit: (paket) => !!k.dienst.paketaktionen.laeufer?.geladen(paket),
  });
}

export function wiederherstellungZielRouten(k: RoutenKontext): Route[] {
  const ziel = wiederherstellungsZiel(k);
  /** Nur auf dem frischen System (mit Code); im laufenden System gibt es Werkbank → Sicherung. */
  const nurFrisch = async (a: Anfrage) => {
    if ((await k.wh().pruefeZugang(false, a.einrichtungscode)) !== 'frisch')
      throw new Fachfehler(409, t('meldungen.wiederherstellung.ziel.nur-frisch'));
  };
  return [
    {
      methode: 'GET',
      pfad: '/api/wiederherstellung/ziel',
      zugang: 'offen',
      handler: async (a) => {
        await nurFrisch(a);
        return ok({ ziele: await ziel.auswahl() });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/ziel/vorbereiten',
      zugang: 'offen',
      handler: async (a) => {
        await nurFrisch(a);
        return ok(await ziel.vorbereiten(b(a).paket));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/ziel/auflisten',
      zugang: 'offen',
      handler: async (a) => {
        await nurFrisch(a);
        return ok(await ziel.auflisten(b(a).paket, b(a).werte));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/ziel/holen',
      zugang: 'offen',
      handler: async (a) => {
        await nurFrisch(a);
        return ok(await ziel.hole(b(a).paket, b(a).name));
      },
    },
    // Stand des Zurückholens (wie GET /api/werkbank/sicherung/lauf, dort nur für Admins).
    {
      methode: 'GET',
      pfad: '/api/wiederherstellung/ziel/lauf',
      zugang: 'offen',
      handler: async (a) => {
        await nurFrisch(a);
        const l = await k.sicherung().laufStand();
        return ok(l?.art === 'holen' ? l : null);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/ziel/verwerfen',
      zugang: 'offen',
      handler: async (a) => {
        await nurFrisch(a);
        return ok({ entfernt: await ziel.aufraeumen() });
      },
    },
  ];
}
