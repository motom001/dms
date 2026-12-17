/**
 * Meine Geräte (#1921, #1922): Geräte koppeln per Code, die verbundenen Geräte der Person auflisten und trennen.
 * Das Gerät fragt ohne Anmeldung einen Code an und holt später seinen Schlüssel ab (`/api/v1/geraete/…`, ohne Sitzung
 * und ohne X-DMS – es gibt kein Cookie, das eine fremde Seite ausnutzen könnte). Erlauben, Ablehnen, Liste und
 * Trennen gehen nur angemeldet aus der eigenen Oberfläche.
 */
import { geraeteArt, LANGE_NICHT_TAGE } from '../../../shared/src/geraete';
import { L, ok, leer, b, ich, ohneVertretung } from '../http/routen-hilfen';
import { ueberlastBereich } from '../http/ueberlast';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { t } from '../sprache/sprache';
import type { ApiSchluessel } from './apischluessel';
import { Koppeln } from '.';

const TAG_MS = 24 * 60 * 60 * 1000;

/** Ein verbundenes Gerät, wie die Liste es zeigt – ohne Schlüssel, ohne Adresse. */
function geraetAnsicht(s: ApiSchluessel, jetzt = Date.now()) {
  const seit = Date.parse(s.zuletztBenutzt ?? s.erstellt);
  return {
    id: s.id,
    art: s.geraet!,
    name: s.name,
    recht: s.recht,
    erstellt: s.erstellt,
    zuletztBenutzt: s.zuletztBenutzt,
    herkunft: s.herkunftZuletzt ?? null,
    // „Warst du das?“: gekoppelt im Heimnetz, zuletzt von außen.
    auffaellig: s.herkunftErst === 'heimnetz' && s.herkunftZuletzt === 'aussen',
    langeNicht: jetzt - seit > LANGE_NICHT_TAGE * TAG_MS,
  };
}

export function geraeteRouten(k: RoutenKontext): Route[] {
  const { schluessel, konten, dienst } = k;
  let koppeln: Koppeln | undefined;
  const kop = () => (koppeln ??= new Koppeln(dienst.kurzzustand, schluessel));
  const meine = async (a: Parameters<Route['handler']>[0]) => (await schluessel().liste(ich(a))).filter((s) => !!s.geraet);
  return [
    /* ---------- Das Gerät (ohne Anmeldung) ---------- */
    {
      methode: 'POST',
      pfad: '/api/geraete/koppeln',
      zugang: 'offen',
      ohneSitzung: true,
      handler: async (a) => {
        const r = await kop().anfrage(a.body, a.ip, ueberlastBereich(a.ip));
        L.konto.info('Gerät möchte sich verbinden', { art: (b(a) as { art?: string }).art, ip: a.ip });
        return ok(r, 201);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/geraete/koppeln/abholen',
      zugang: 'offen',
      ohneSitzung: true,
      lesend: true,
      handler: async (a) => {
        const r = await kop().abholen(a.body, a.ip);
        if (r.stand === 'erlaubt') L.konto.info('Gerät verbunden: Schlüssel abgeholt', { name: r.name, recht: r.recht, ip: a.ip });
        return ok(r, r.stand === 'wartet' ? 202 : r.stand === 'abgelehnt' ? 403 : 200);
      },
    },
    /* ---------- Die Person (angemeldet) ---------- */
    {
      methode: 'GET',
      pfad: '/api/konto/geraete',
      zugang: 'angemeldet',
      handler: async (a) => ok((await meine(a)).map((s) => geraetAnsicht(s))),
    },
    {
      methode: 'POST',
      pfad: '/api/konto/geraete/koppeln/pruefen',
      zugang: 'angemeldet',
      lesend: true,
      handler: async (a) => {
        ohneVertretung(a);
        const p = await kop().pruefe(ich(a), (b(a) as { code?: unknown }).code);
        return ok({ art: p.art.kennung, name: p.art.name, recht: p.art.recht, herkunft: p.herkunft });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/geraete/koppeln',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        const e = b(a) as { code?: unknown; erlauben?: unknown };
        const r = await kop().entscheide(ich(a), e.code, e.erlauben === true);
        if (e.erlauben === true) {
          L.konto.info('Gerät erlaubt', { art: r.art.kennung, herkunft: r.herkunft });
          await konten.meldeNeuenZugang(ich(a), 'api-schluessel', { name: r.art.name, recht: t.frei(`api.stufe.${r.art.recht}`) });
        } else L.konto.info('Gerät abgelehnt', { art: r.art.kennung, herkunft: r.herkunft });
        return ok({ erlaubt: e.erlauben === true, art: r.art.kennung, name: r.art.name });
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/konto/geraete/:id',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        const s = (await meine(a)).find((x) => x.id === a.params.id);
        if (!s) return leer;
        // Sofort wirksam: Der Schlüssel ist weg, die nächste Anfrage des Geräts bekommt 401.
        await schluessel().loesche(ich(a), s.id);
        L.konto.info('Gerät getrennt', { art: geraeteArt(s.geraet)?.kennung ?? s.geraet, name: s.name });
        return leer;
      },
    },
  ];
}
