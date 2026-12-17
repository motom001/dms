/**
 * Auskunft für Benutzer (#471): Vorschau und Erzeugen – nur Administratoren, auch für deaktivierte Benutzer. Die ZIP
 * liegt danach wie jede Auskunft unter Werkbank → Datenschutz-Auskünfte (herunterladen, zustellen, löschen).
 */
import { mkdir } from 'node:fs/promises';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { AUSKUNFT_PHASEN, auskuenfteIn, erzeugeAuskunft } from './auskunft';
import type { KontoAngaben } from './benutzer-auskunft';
import { eigeneVersion } from '../system/system';
import { L, ok, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Anfrage, Route } from '../http/routen-typen';
import { nachweis } from '../protokoll/nachweisjournal';

/** Was die Konten über die Person wissen – ohne Passwort, Schlüssel und Codes. */
async function kontoAngaben(k: RoutenKontext, a: Anfrage, id: string): Promise<KontoAngaben> {
  const { konten, x } = k;
  // Verwaltungsrecht (#818, #957): Das Konto einer Person mit Gesamter Verwaltung sieht nur, wer sie selbst hat.
  await konten.pruefeKontoVon(ich(a), id);
  // Nur Personen (#673): Dienst- und Systemkonten sind keine betroffenen Personen.
  const benutzer = (await konten.listeBenutzer()).find((b) => b.id === id && !b.art);
  if (!benutzer) throw new Fachfehler(404, t('meldungen.routen.benutzer-gibt-es-nicht'));
  const email = benutzer.email.toLowerCase();
  const [daten, sitzungen, zweiFaktor, schluessel, sperren, profilbild] = await Promise.all([
    konten.exportDatenVon(id),
    konten.sitzungenVon(id),
    konten.zweifaktor?.aktiv(id) ?? false,
    x.apiSchluessel?.liste(benutzer) ?? [],
    konten.sperre.aktiveSperren(),
    konten.profilbilder.gespeichert(id),
  ]);
  return {
    benutzer,
    export: daten.benutzer[0] as KontoAngaben['export'],
    vertretungen: daten.vertretungen,
    sitzungen,
    zweiFaktor,
    // Profilbild (#431) als Datei.
    profilbild: profilbild ? { bild: profilbild.bild, art: profilbild.art, quelle: profilbild.quelle } : null,
    // API-Schlüssel (#471): nur Name und Zeitpunkte – kein Präfix, kein Prüfwert.
    apiSchluessel: schluessel.map((s) => ({ name: s.name, erstellt: s.erstellt, zuletztBenutzt: s.zuletztBenutzt, ablauf: s.ablauf })),
    // Sperren des Kontos, ohne Adressen (sie können von anderen stammen).
    sperren: sperren
      .filter((s) => s.art !== 'ip' && s.email?.toLowerCase() === email)
      .map((s) => ({ art: s.art, seit: s.seit, bis: s.bis, versuche: s.versuche })),
  };
}

export function benutzerAuskunftRouten(k: RoutenKontext): Route[] {
  const { dienst, x, auskunftZiel } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/werkbank/auskunft/benutzer/:id/vorschau',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok((await dienst.datenschutzDienst.benutzerAuskunft(await kontoAngaben(k, a, a.params.id), a.body)).vorschau),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/auskunft/benutzer/:id',
      zugang: 'admin',
      handler: async (a) => {
        const mandant = (await x.mandantName?.()) ?? '';
        const { daten } = await dienst.datenschutzDienst.benutzerAuskunft(await kontoAngaben(k, a, a.params.id), a.body, {
          mandant,
          version: eigeneVersion(),
        });
        const d = daten!;
        const ziel = auskunftZiel();
        await mkdir(ziel, { recursive: true });
        await auskuenfteIn(ziel);
        const von = { id: ich(a).id, name: ich(a).name, email: ich(a).email };
        L.datenschutz.info('Auskunft für Benutzer gestartet', { benutzer: d.start.id, von: von.email });
        return ok(
          await dienst.auftraege.angemeldet(
            dienst.auftraege.starte(
              'auskunft',
              `Auskunft für ${d.start.titel}`,
              async (f) => {
                const r = await erzeugeAuskunft(d, ziel, { von, mandant }, f);
                await dienst.datenschutzDienst.auskunftNachweis(d, von, r);
                void nachweis('datenschutz.auskunft', { mappen: d.anzahl.mappen, dokumente: d.anzahl.dokumente, von: von.email });
                return r;
              },
              AUSKUNFT_PHASEN,
            ),
          ),
          202,
        );
      },
    },
  ];
}
