/**
 * Profilbilder (#431): ausliefern, eigenes Bild setzen und entfernen, Bild einer Person durch die Verwaltung, Regeln
 * in der Werkbank (Benutzer und Zusammenarbeit → Benutzerprofile).
 */
import { BILD_MAX } from '../../../shared/src/profilbild';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { KOERPER_SPIELRAUM } from '../grundlagen/grenzen';
import { L, ok, b, ich, ohneVertretung } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

export function profilbildRouten(k: RoutenKontext): Route[] {
  const { konten } = k;
  const bilder = () => konten.profilbilder;
  return [
    // Für alle Angemeldeten: Bilder sind wie Namen im Haushalt sichtbar. Mit Stand in der Adresse lange zwischengespeichert.
    {
      methode: 'GET',
      pfad: '/api/profilbild/:id',
      zugang: 'angemeldet',
      handler: async (a) => {
        const x = await bilder().bild(a.params.id);
        return {
          datei: {
            inhalt: x.bild,
            name: 'profilbild',
            mime: x.art,
            anzeigen: true,
            groesse: x.bild.length,
            koepfe: { 'cache-control': a.query.v === x.stand ? 'private, max-age=31536000, immutable' : 'private, no-cache' },
          },
        };
      },
    },
    { methode: 'GET', pfad: '/api/konto/profilbild', zugang: 'angemeldet', handler: async (a) => ok(await bilder().stand(ich(a).id)) },
    {
      methode: 'PUT',
      pfad: '/api/konto/profilbild',
      zugang: 'angemeldet',
      roh: BILD_MAX + KOERPER_SPIELRAUM,
      handler: async (a) => {
        ohneVertretung(a);
        const s = await bilder().setzeEigenes(ich(a).id, a.body);
        L.konto.info('Eigenes Profilbild gesetzt', { id: ich(a).id });
        return ok(s);
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/konto/profilbild',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        const s = await bilder().setzeEigenes(ich(a).id, null);
        L.konto.info('Eigenes Profilbild entfernt', { id: ich(a).id });
        return ok(s);
      },
    },
    // Verwaltung: Bild einer Person setzen oder entfernen (Werkbank → Benutzer).
    {
      methode: 'PUT',
      pfad: '/api/benutzer/:id/profilbild',
      zugang: 'admin',
      roh: BILD_MAX + KOERPER_SPIELRAUM,
      handler: async (a) => ok(await bilder().setzeVonVerwaltung(await person(a.params.id), a.body, ich(a).email)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/benutzer/:id/profilbild',
      zugang: 'admin',
      handler: async (a) => ok(await bilder().setzeVonVerwaltung(await person(a.params.id), null, ich(a).email)),
    },
    { methode: 'GET', pfad: '/api/werkbank/profilbilder', zugang: 'admin', handler: async () => ok(await bilder().regeln()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/profilbilder',
      zugang: 'admin',
      handler: async (a) => ok(await bilder().setzeRegeln(b(a), ich(a).email)),
    },
  ];

  /** Nur Personen des Haushalts (keine Dienst- oder Systemkonten). */
  async function person(id: string) {
    if (!(await konten.listeBenutzer()).some((x) => x.id === id)) throw new Fachfehler(404, t('meldungen.routen.diesen-benutzer-gibt-es'));
    return id;
  }
}
