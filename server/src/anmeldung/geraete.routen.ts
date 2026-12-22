/**
 * Meine Geräte (#1921, #1922): Geräte koppeln per Code, die verbundenen Geräte der Person auflisten und trennen.
 * Das Gerät fragt ohne Anmeldung einen Code an und holt später seinen Schlüssel ab (`/api/v1/geraete/…`, ohne Sitzung
 * und ohne X-DMS – es gibt kein Cookie, das eine fremde Seite ausnutzen könnte). Erlauben, Ablehnen, Liste und
 * Trennen gehen nur angemeldet aus der eigenen Oberfläche.
 */
import { geraeteArt, LANGE_NICHT_TAGE, schluesselArt } from '../../../shared/src/geraete';
import { Fachfehler } from '../grundlagen/fehler';
import { L, ok, leer, b, ich, ohneVertretung, verlangeFrisch } from '../http/routen-hilfen';
import { ueberlastBereich } from '../http/ueberlast';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { t } from '../sprache/sprache';
import { brauchtBestaetigung, EINLIEFERN, type ApiSchluessel } from './apischluessel';
import { Koppeln } from '.';

const TAG_MS = 24 * 60 * 60 * 1000;

/**
 * Ein verbundenes Programm, wie die Liste es zeigt – ohne Schlüssel, ohne Adresse. Seit #2197 jeder eigene Schlüssel:
 * gekoppelte Geräte, Programme aus dem Assistenten (Homey, Home Assistant, CustosHome) und Schlüssel, die jemand unter
 * Schnittstellen selbst angelegt hat (`art: null`, etwa für ein MCP-Programm oder ein Skript).
 */
function geraetAnsicht(s: ApiSchluessel, jetzt = Date.now()) {
  const seit = Date.parse(s.zuletztBenutzt ?? s.erstellt);
  return {
    id: s.id,
    art: geraeteArt(s.geraet)?.kennung ?? null,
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
  const meine = async (a: Parameters<Route['handler']>[0]) => schluessel().liste(ich(a));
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
        // #2369: Was mehr darf als „Post einliefern“ (die iPhone-App), braucht eine frische Anmeldung. Vor dem Entscheiden,
        // sonst wäre der Code verbraucht.
        if (e.erlauben === true && (await kop().pruefe(ich(a), e.code)).art.recht !== EINLIEFERN)
          verlangeFrisch(konten, a, 'api-schluessel');
        const r = await kop().entscheide(ich(a), e.code, e.erlauben === true);
        if (e.erlauben === true) {
          L.konto.info('Gerät erlaubt', { art: r.art.kennung, herkunft: r.herkunft });
          await konten.meldeNeuenZugang(ich(a), 'api-schluessel', { name: r.art.name, recht: t.frei(`api.stufe.${r.art.recht}`) });
        } else L.konto.info('Gerät abgelehnt', { art: r.art.kennung, herkunft: r.herkunft });
        return ok({ erlaubt: e.erlauben === true, art: r.art.kennung, name: r.art.name });
      },
    },
    {
      // #2197: Programme, die einen Schlüssel eingetragen bekommen (Homey, Home Assistant, CustosHome). Die Stufe kommt
      // aus der Geräte-Tabelle; was mehr als „nur Zähler“ darf, braucht wie unter API-Schlüssel eine frische Anmeldung.
      methode: 'POST',
      pfad: '/api/konto/geraete/schluessel',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        const art = schluesselArt((b(a) as { art?: unknown }).art);
        if (!art) throw new Fachfehler(422, t('api.geraete.unbekannt'));
        if (brauchtBestaetigung(null, { recht: art.recht, passwoerter: false, ablauf: null })) verlangeFrisch(konten, a, 'api-schluessel');
        const r = await schluessel().fuerGeraet(ich(a), art, null);
        L.konto.info('Schlüssel für ein Programm erzeugt', { art: art.kennung, recht: r.recht, praefix: r.praefix });
        if (r.recht !== 'zaehler')
          await konten.meldeNeuenZugang(ich(a), 'api-schluessel', { name: r.name, recht: t.frei(`api.stufe.${r.recht}`) });
        return ok({ id: r.id, name: r.name, recht: r.recht, schluessel: r.schluessel }, 201);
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
