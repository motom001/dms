/**
 * Schutzart der Anmeldung (#1963, #1964): Werkbank → Anmeldeschutz (#2200; Mein Konto zeigt sie nur an). Wechsel zwischen „E-Mail und Passwort“ und
 * „Nur ein Passwort“, Passwort abschalten und wieder einschalten (mit „Gesamte Verwaltung“ im Verwaltungsmodus) und der
 * eigene Kennworthinweis.
 */
import { L, ok, b, ich, ohneVertretung } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

export function schutzartRouten(k: RoutenKontext): Route[] {
  const { konten } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/konto/schutzart',
      zugang: 'angemeldet',
      handler: async (a) => ok(await konten.schutzartStand(ich(a))),
    },
    {
      methode: 'PUT',
      pfad: '/api/konto/schutzart',
      zugang: 'admin',
      handler: async (a) => {
        ohneVertretung(a);
        return ok(await konten.setzeSchutzart(ich(a), b(a).schutzart));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/passwort-abschalten',
      zugang: 'admin',
      handler: async (a) => {
        ohneVertretung(a);
        const r = await konten.passwortAbschalten(ich(a), b(a));
        L.konto.warn('Passwort abgeschaltet', { von: ich(a).email });
        return ok(r);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/passwort-einschalten',
      zugang: 'admin',
      handler: async (a) => {
        ohneVertretung(a);
        return ok(await konten.passwortEinschalten(ich(a), b(a), a.sitzungsDaten?.id, (m) => L.konto.warn(m)));
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/konto/kennworthinweis',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        return ok(await konten.setzeKennworthinweis(ich(a), b(a)));
      },
    },
  ];
}
