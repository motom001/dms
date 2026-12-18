/**
 * Export (#960: aus routen.ts): Vollexport und persönlicher Export.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Fachfehler } from '../grundlagen/fehler';
import {
  exportDateien,
  exporteIn,
  exportOrdner,
  freierPlatz,
  loescheExport,
  pruefeExport,
  vollexport,
  VOLLEXPORT_PHASEN,
  type ExportOptionen,
} from '../export/vollexport';
import { oeffneStrom } from '../dateien/dateispeicher';
import { alsHeruntergeladen, mitPruefsumme, PRUEFSUMMEN } from '../export/vollexport-pruefsummen';
import { EXPORT_TAGE } from '../../../shared/src/auskunft';
import { persoenlicherOrdner, umzugGesehen, umzugHinweis } from '../export/exportordner';
import { t } from '../sprache/sprache';
import { zipGroesse, zipStrom, ZIP_MAX, type ZipEintrag } from '../formate/zip';
import { eigeneVersion } from '../system/system';
import { protokoll } from '../protokoll/protokoll';
import { MB, PLATZ_RESERVE } from '../grundlagen/grenzen';
import { L, ok, leer, ich, kontaktVorschlaege, ohneVertretung, verlangeFrisch } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { WERKBANK_EINSTELLUNG } from '../entdecken/entdecken-werkbank';

export function exportRouten(k: RoutenKontext): Route[] {
  return [
    ...vollexportStandRouten(k),
    ...vollexportStartenRouten(k),
    ...vollexportDateienRouten(k),
    ...persoenlicherExportRouten(k),
    ...persoenlicherExportZipRouten(k),
  ];
}

/** Vollexport (#254): Stand mit Zielordner, Exporten und Abschätzung. */
function vollexportStandRouten(k: RoutenKontext): Route[] {
  const { dienst, x, exportZiel } = k;
  return [
    /* ---------- Vollexport (#254) ---------- */
    {
      methode: 'GET',
      pfad: '/api/werkbank/export',
      zugang: 'admin',
      handler: async () => {
        const ziel = exportZiel();
        const typen = await dienst.mappentypen.listeTypen();
        return ok({
          ordner: ziel,
          tage: EXPORT_TAGE,
          imSicherungsordner: !!x.exporte?.imSicherungsordner,
          volume: x.exporte?.volume ?? null,
          umzug: await umzugHinweis(dienst.kern.einstellungen),
          exporte: await exporteIn(ziel),
          abschaetzung: await dienst.auskunftZustellen.exportAbschaetzung(),
          frei: await freierPlatz(ziel),
          kontakte: kontaktVorschlaege(typen),
          persoenlich: await dienst.auskunftZustellen.persoenlicherExportErlaubt(),
        });
      },
    },
  ];
}

/** Vollexport (#254) starten; Hinweis zum Umzug der Exporte gelesen (#797). */
function vollexportStartenRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, x, exportZiel } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/werkbank/export',
      zugang: 'admin',
      handler: async (a) => {
        const e = (a.body ?? {}) as { passwoerter?: unknown; passwoerterBestaetigt?: unknown; protokolle?: unknown; kontakte?: unknown };
        if (e.passwoerter === true && e.passwoerterBestaetigt !== true)
          throw new Fachfehler(422, t('meldungen.routen.passwoerter-im-klartext-nur'));
        const ziel = exportZiel();
        const s = await dienst.auskunftZustellen.exportAbschaetzung();
        const frei = await freierPlatz(ziel);
        // Grob: Dokumente plus ein Zuschlag für Tabellen und PDFs.
        if (frei !== null && frei < s.bytes * 1.1 + PLATZ_RESERVE)
          throw new Fachfehler(
            507,
            t('meldungen.routen.zu-wenig-platz-am', {
              round: Math.round(frei / MB),
              round2: Math.round((s.bytes * 1.1 + PLATZ_RESERVE) / MB),
            }),
          );
        const kontakte = e.kontakte && typeof e.kontakte === 'object' ? (e.kontakte as ExportOptionen['kontakte']) : undefined;
        const quelle = dienst.vollexport.vollexportQuelle({
          mandant: (await x.mandantName?.()) ?? '',
          version: eigeneVersion(),
          benutzer: () => konten.exportDaten(),
          designs: async () => (x.designs ? (await x.designs.liste()).designs : []),
          protokoll: () => protokoll.eintraege({}),
          // Region (#726): Land, Bundesland, Zeitzone als struktur/region.json.
          ...(x.region ? { region: () => x.region!.lies() } : {}),
          // Merkmale der Ablage (#1032) als struktur/merkmale.json.
          merkmale: () => dienst.werkbank.merkmale(),
          // Eigene Organisation (#995): Verweis, Rollen und Notizen als struktur/organisation.json (die Angaben stehen in der Mappe).
          organisation: () => dienst.organisation.einstellung(),
          // Aus Korrekturen Gelerntes (#1681) als struktur/gelerntes.json.
          gelerntes: () => dienst.erkennung.gelerntes.alle(),
          // Korrektur-Protokoll (#1676) als struktur/korrekturen.json.
          korrekturen: () => dienst.erkennung.korrekturen.alle(),
          // Rundgänge und Tipps der Werkbank (#941, #942) als struktur/entdecken.json.
          entdecken: async () => (await dienst.kern.einstellungen?.lies(WERKBANK_EINSTELLUNG)) ?? null,
        });
        const von = ich(a).email;
        if (e.passwoerter === true) L.werkbank.warn('Vollexport mit Passwörtern im Klartext gestartet', { von });
        else L.werkbank.info('Vollexport gestartet', { von, protokolle: e.protokolle === true });
        return ok(
          await dienst.auftraege.angemeldet(
            dienst.auftraege.starte(
              'vollexport',
              'Vollexport',
              async (f) => {
                const r = await vollexport(
                  quelle,
                  ziel,
                  { passwoerter: e.passwoerter === true, protokolle: e.protokolle === true, kontakte },
                  f,
                );
                L.werkbank.info('Vollexport fertig', {
                  von,
                  name: r.name,
                  dateien: r.dateien,
                  mb: Math.round(r.bytes / MB),
                  mappen: r.mappen,
                });
                return r;
              },
              VOLLEXPORT_PHASEN,
            ),
          ),
          202,
        );
      },
    },
    // #797: Hinweis „Exporte aus dem Sicherungsordner verschoben“ gelesen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/export/umzug-gesehen',
      zugang: 'admin',
      handler: async () => {
        await umzugGesehen(dienst.kern.einstellungen);
        return ok(null);
      },
    },
  ];
}

/** Vollexport (#254): erstellte Exporte prüfen, löschen und herunterladen, Prüfsummen (#1195). */
function vollexportDateienRouten(k: RoutenKontext): Route[] {
  const { exportZiel } = k;
  return [
    {
      methode: 'POST',
      pfad: '/api/werkbank/export/:name/pruefen',
      zugang: 'admin',
      handler: async (a) => ok(await pruefeExport(exportOrdner(exportZiel(), a.params.name))),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/export/:name',
      zugang: 'admin',
      handler: async (a) => {
        await loescheExport(exportOrdner(exportZiel(), a.params.name));
        L.werkbank.info('Vollexport gelöscht', { name: a.params.name, von: ich(a).email });
        return leer;
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/export/:name/zip',
      zugang: 'admin',
      handler: async (a) => {
        const ordner = exportOrdner(exportZiel(), a.params.name);
        const dateien = await exportDateien(ordner).catch(() => {
          throw new Fachfehler(404, t('meldungen.routen.diesen-export-gibt-es'));
        });
        const eintraege: ZipEintrag[] = dateien.map((d) => ({
          name: `${a.params.name}/${d.name}`,
          groesse: d.groesse,
          inhalt: () => oeffneStrom(d.pfad),
        }));
        const groesse = zipGroesse(eintraege);
        if (groesse > ZIP_MAX) throw new Fachfehler(422, t('meldungen.routen.der-export-ist-groesser'));
        L.werkbank.info('Vollexport heruntergeladen', { name: a.params.name, von: ich(a).email });
        // #1195: Prüfsumme der ZIP beim Herunterladen mitrechnen; danach bleiben nur SHA256SUMS und diese Angaben stehen.
        const strom = mitPruefsumme(
          zipStrom(eintraege),
          (zip) =>
            void alsHeruntergeladen(ordner, zip).then(
              () => L.werkbank.info('Vollexport nach dem Herunterladen gelöscht', { name: a.params.name, sha256: zip.sha256 }),
              () => {},
            ),
        );
        return {
          datei: {
            inhalt: strom,
            name: `${a.params.name}.zip`,
            mime: 'application/zip',
            anzeigen: false,
            groesse,
            koepfe: { 'cache-control': 'no-store' },
          },
        };
      },
    },
    // Prüfsummen (#1195): klein, wird nicht gelöscht – auch nach dem Herunterladen der ZIP noch da.
    {
      methode: 'GET',
      pfad: '/api/werkbank/export/:name/pruefsummen',
      zugang: 'admin',
      handler: async (a) => {
        const inhalt = await readFile(join(exportOrdner(exportZiel(), a.params.name), PRUEFSUMMEN)).catch(() => {
          throw new Fachfehler(404, t('meldungen.routen.diesen-export-gibt-es'));
        });
        return {
          datei: {
            inhalt,
            name: `${a.params.name}.${PRUEFSUMMEN}`,
            mime: 'text/plain; charset=utf-8',
            anzeigen: false,
            groesse: inhalt.length,
            koepfe: { 'cache-control': 'no-store' },
          },
        };
      },
    },
  ];
}

/** Persönlicher Export (#255): Einstellung, Stand und Start. */
function persoenlicherExportRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, x, zg, EXPORT_LAEUFT, EXPORT_FEHLER, eigenerExport, exportZiel } = k;
  return [
    /* ---------- Persönlicher Export (#255) ---------- */
    {
      methode: 'PUT',
      pfad: '/api/werkbank/export/persoenlich',
      zugang: 'admin',
      handler: async (a) =>
        ok({ erlaubt: await dienst.auskunftZustellen.setzePersoenlicherExport((a.body as { erlaubt?: unknown })?.erlaubt, ich(a).email) }),
    },
    {
      methode: 'GET',
      pfad: '/api/konto/export',
      zugang: 'angemeldet',
      handler: async (a) => {
        const id = ich(a).id;
        const ordner = persoenlicherOrdner(exportZiel(), id);
        const fertig = (await exporteIn(ordner))[0] ?? null;
        const erlaubt = await dienst.auskunftZustellen.persoenlicherExportErlaubt();
        // #2201: Ist der Export aus, sieht die Person ihre offene Bitte um Auskunft.
        const auskunft = erlaubt ? null : await dienst.datenschutzDienst.anfragen.selbstStand(id);
        return ok({ erlaubt, ...(await eigenerExport(id)), fertig, auskunft });
      },
    },
    {
      // „Auskunft anfragen“ (#2201): wenn „Meine Daten exportieren“ aus ist – eine Antwortfrist für die Verwaltung.
      methode: 'POST',
      pfad: '/api/konto/auskunft-anfragen',
      zugang: 'angemeldet',
      handler: async (a) => {
        if (a.sitzungsDaten?.vertretungId) throw new Fachfehler(403, t('meldungen.routen.waehrend-jemand-in-diesem'));
        const id = ich(a).id;
        return ok(await dienst.datenschutzDienst.anfragen.selbstAnfragen(id, id));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/export',
      zugang: 'angemeldet',
      handler: async (a) => {
        if (a.sitzungsDaten?.vertretungId) throw new Fachfehler(403, t('meldungen.routen.waehrend-jemand-in-diesem'));
        if (!(await dienst.auskunftZustellen.persoenlicherExportErlaubt()))
          throw new Fachfehler(403, t('meldungen.routen.der-persoenliche-export-ist'));
        const e = (a.body ?? {}) as { passwoerter?: unknown; passwoerterBestaetigt?: unknown };
        if (e.passwoerter === true && e.passwoerterBestaetigt !== true)
          throw new Fachfehler(422, t('meldungen.routen.passwoerter-im-klartext-nur'));
        // Passwörter im Klartext (#1356): nur mit frischer Anmeldung, wie andere heikle Handlungen am eigenen Konto.
        if (e.passwoerter === true) verlangeFrisch(konten, a, 'export-passwoerter');
        const id = ich(a).id;
        if ((await eigenerExport(id)).laeuft) throw new Fachfehler(409, t('meldungen.routen.dein-export-laeuft-schon'));
        const ziel = persoenlicherOrdner(exportZiel(), id);
        const quelle = await dienst.vollexport.persoenlicheQuelle(await zg(a), {
          mandant: (await x.mandantName?.()) ?? '',
          version: eigeneVersion(),
          ich: await konten.exportDatenVon(id),
        });
        if (!(await dienst.kurzzustand.belege(EXPORT_LAEUFT, id, 12 * 3600_000)))
          throw new Fachfehler(409, t('meldungen.routen.dein-export-laeuft-schon'));
        await dienst.kurzzustand.loesche(EXPORT_FEHLER, id);
        const zustand = { fehler: null as string | null };
        L.konto[e.passwoerter === true ? 'warn' : 'info'](
          e.passwoerter === true
            ? t('meldungen.routen.meine-daten-exportieren-mit')
            : t('meldungen.routen.meine-daten-exportieren-gestartet'),
          {},
        );
        void (async () => {
          try {
            for (const alt of await exporteIn(ziel)) await loescheExport(exportOrdner(ziel, alt.name));
            const r = await vollexport(quelle, ziel, { passwoerter: e.passwoerter === true });
            L.konto.info('„Meine Daten exportieren“ fertig', { benutzer: id, dateien: r.dateien, mb: Math.round(r.bytes / MB) });
          } catch (x2) {
            zustand.fehler = (x2 as Error).message;
            L.konto.error('„Meine Daten exportieren“ fehlgeschlagen', { benutzer: id, fehler: zustand.fehler });
          } finally {
            if (zustand.fehler)
              await dienst.kurzzustand.setze(EXPORT_FEHLER, id, zustand.fehler, Date.now() + 7 * 24 * 3600_000).catch(() => {});
            await dienst.kurzzustand.loesche(EXPORT_LAEUFT, id).catch(() => {});
          }
        })();
        return ok({ laeuft: true }, 202);
      },
    },
  ];
}

/** Persönlicher Export (#255): herunterladen. */
function persoenlicherExportZipRouten(k: RoutenKontext): Route[] {
  const { konten, exportZiel, danachLoeschen } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/konto/export/zip',
      zugang: 'angemeldet',
      handler: async (a) => {
        const ziel = persoenlicherOrdner(exportZiel(), ich(a).id);
        const fertig = (await exporteIn(ziel))[0];
        if (!fertig) throw new Fachfehler(404, t('meldungen.routen.es-gibt-noch-keinen-2'));
        // Mit Passwörtern im Klartext (#1356): Herunterladen wie das Erstellen nur selbst und mit frischer Anmeldung.
        if (fertig.passwoerter) {
          ohneVertretung(a);
          verlangeFrisch(konten, a, 'export-passwoerter');
        }
        const ordner = exportOrdner(ziel, fertig.name);
        const dateien = await exportDateien(ordner);
        const eintraege: ZipEintrag[] = dateien.map((d) => ({
          name: `${fertig.name}/${d.name}`,
          groesse: d.groesse,
          inhalt: () => oeffneStrom(d.pfad),
        }));
        const groesse = zipGroesse(eintraege);
        if (groesse > ZIP_MAX) throw new Fachfehler(422, t('meldungen.routen.dein-export-ist-groesser'));
        L.konto.info('„Meine Daten exportieren“ heruntergeladen', {});
        const strom = danachLoeschen(zipStrom(eintraege), ordner, () =>
          L.konto.info('„Meine Daten exportieren“ nach dem Herunterladen gelöscht', {}),
        );
        return {
          datei: {
            inhalt: strom,
            name: `${fertig.name}.zip`,
            mime: 'application/zip',
            anzeigen: false,
            groesse,
            koepfe: { 'cache-control': 'no-store' },
          },
        };
      },
    },
  ];
}
