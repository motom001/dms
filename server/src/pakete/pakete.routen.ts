/**
 * Pakete (#960: aus routen.ts): Paketverwaltung, Paket erstellen, Läufer, Paket-Einstellungen und Umwandlungen.
 */
import { randomUUID } from 'node:crypto';
import {
  ARCHIV_MAX,
  type Fortschritt,
  type InstallierenEingabe,
  liesFortschritt,
  mitFortschritt,
  SAMMEL_MAX,
  starteLauf,
  type UmbauEingabe,
  vergissErgebnis,
} from './verwaltung/index';
import { archivNeuBeimUpdate, LAUF_KENNUNG, type AblaufEingabe, type AblaufInstallation } from '../../../shared/src/pakete';
import { eigeneVersion } from '../system/system';
import { Fachfehler } from '../grundlagen/fehler';
import { KOERPER_SPIELRAUM, PROBE_KOERPER_MAX } from '../grundlagen/grenzen';
import { ich, ohneVertretung, ok, verlangeFrisch } from '../http/routen-hilfen';
import { starteArchivNeu } from '../wartung/wartung.routen';
import { t } from '../sprache/sprache';
import { extern } from '../system/externmessung';
import { mitZielen } from '../system/extern-ziele';
import { nachweis } from '../protokoll/nachweisjournal';
import { darfBereich, hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { paketMitNamen, werText } from './wer';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Anfrage, Route } from '../http/routen-typen';
import { darfStand } from './darf';
import type { ProbeQuelle } from './verwaltung/einstellungen';

/**
 * Ausprobieren mit einem vorhandenen Dokument (#1313): Rechte der Person, die ausprobiert – nie die des Pakets. Lesen
 * (R) zum Wählen, Pflicht-Stempel wie beim Herunterladen; erzeugte Dateien nur mit Recht E, dann als Abruf.
 */
function probeQuelle(k: RoutenKontext, a: Anfrage): ProbeQuelle {
  return {
    dokument: async (id) => {
      await k.darf(a, await k.dienst.rechtepruefung.mappeVon('dokument', id), 'R');
      const r = await k.dienst.ausgang.dokumentFuerProbe(id, ich(a));
      return { name: r.name, typ: r.mime, inhalt: r.inhalt, gestempelt: r.gestempelt };
    },
    mitnehmen: async (id) => {
      try {
        await k.mitnehmen(a, await k.dienst.rechtepruefung.mappeVon('dokument', id));
      } catch {
        return false;
      }
      await k.abgerufen(a, id, { fassung: 'original' }, {});
      return true;
    },
  };
}

/**
 * Update-Vorschau (#1864): Springt das Update über `code.archivfassung.neuAb`, zählt sie die Archivfassungen dieses Pakets,
 * die mit einer älteren Version entstanden sind – die Vorschau bietet dann an, sie neu zu erstellen.
 */
async function mitArchivNeu<V extends { paket: { id: string }; archivNeuAb: string | null }>(
  k: RoutenKontext,
  v: V,
): Promise<V & { archivNeu: { ab: string; anzahl: number } | null }> {
  if (!v.archivNeuAb) return { ...v, archivNeu: null };
  const r = await k.dienst.dokumentArchiv.archivNeuKandidaten({ aelterAls: v.archivNeuAb });
  const anzahl = r.paket?.id === v.paket.id ? r.dokumente.length : 0;
  return { ...v, archivNeu: anzahl ? { ab: v.archivNeuAb, anzahl } : null };
}

export function paketeRouten(k: RoutenKontext): Route[] {
  return [...angebotsRouten(k), ...katalogRouten(k), ...erstellenRouten(k), ...installierenRouten(k), ...ansichtenRouten(k)];
}

/** Ergänzungen an ihrer Stelle anbieten (#2403): sehen und darum bitten dürfen alle, „Nicht mehr anbieten“ die Verwaltenden. */
function angebotsRouten({ pakete, dienst, meldungen }: RoutenKontext): Route[] {
  return [
    {
      methode: 'GET',
      pfad: '/api/paketangebote',
      zugang: 'angemeldet',
      handler: async () => ok(await pakete.angebote.liste()),
    },
    {
      methode: 'POST',
      pfad: '/api/paketangebote/bitte',
      zugang: 'angemeldet',
      handler: async (a) => {
        const { paket } = (a.body ?? {}) as { paket?: unknown };
        const verweis = dienst.erkennung.fehlendePakete.verweisZumAngebot(paket, await pakete.angebote.liste());
        return ok(await meldungen().bitte(ich(a).id, verweis));
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/nicht-mehr-anbieten',
      zugang: 'admin',
      handler: async () => ok(await pakete.angebote.nichtMehr()),
    },
    // Vom Angebot in der Ablage aus, also ohne Verwaltungsmodus: Es blendet nur ein Angebot aus und lässt sich zurücknehmen.
    {
      methode: 'PUT',
      pfad: '/api/paketangebote/nicht-mehr',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        const i = ich(a);
        if (!darfBereich(i, 'pakete')) throw new Fachfehler(403, t('meldungen.erkennung.paketangebot-verwaltende'));
        const { paket, weg } = (a.body ?? {}) as { paket?: unknown; weg?: unknown };
        return ok(await pakete.angebote.setzeNichtMehr(paket, weg !== false, i.id));
      },
    },
  ];
}

/** Paketverwaltung (#188, #189): installierte Pakete, Katalog und Quellen (#594). */
function katalogRouten(k: RoutenKontext): Route[] {
  const { pakete, wer } = k;
  return [
    // Paket-Update (#1658): Werte entfallener Felder, die gerade übertragen werden – je Mappentyp, wie weit.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/uebernahme',
      zugang: 'admin',
      handler: async () => ok(await k.dienst.updateWerte.stand()),
    },
    // „Was Ablago darf“ (#2645): welche Pakete des offiziellen Katalogs erlaubt sind – die Liste sagt es vor dem Anhaken.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/stufen',
      zugang: 'admin',
      handler: async () => ok(await pakete.katalogStufen((await darfStand(k.dienst.kern.einstellungen)).pakete)),
    },
    /* ---------- Nummernkreise (#171) ---------- */
    // Paketverwaltung (#188, #189): Kataloge nur auf Knopfdruck; weitere Quellen und Hochladen in der erweiterten Ansicht.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete',
      zugang: 'admin',
      handler: async () => {
        // Namen statt Adressen (#2643): Konten ohne E-Mail haben nur eine Platzhalter-Adresse.
        const name = werText(await k.konten.listeBenutzer());
        return ok({
          installiert: (await pakete.installierte()).map((p) => paketMitNamen(p, name)),
          katalogUrl: pakete.katalogUrl,
          quellen: (await pakete.quellen()).map((q) => ({ ...q, von: name(q.von) })),
          dms: eigeneVersion(),
          // Land der Ablage (#2435): Pakete für andere Länder stehen in der Oberfläche weiter unten.
          land: await pakete.land(),
        });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/katalog',
      zugang: 'admin',
      handler: async (a) => {
        const e = (a.body ?? {}) as { alle?: unknown; sprachen?: unknown };
        const abruf = await pakete.abrufen(e.alle === true);
        // Passende Zusatzsprachen (#2382) nur für „Nach neuen Versionen suchen“, nicht für Assistent und Paketlinks.
        return ok(e.sprachen === true ? { ...abruf, sprachen: await pakete.sprachenBeimAbruf(wer(a)) } : abruf);
      },
    },
    // Eigener Katalog mit Schlüssel (#594): ohne passenden Fingerabdruck 409 mit dem Fingerabdruck zum Bestätigen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/quellen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.quelleHinzufuegen((a.body ?? {}) as { url?: unknown; fingerabdruck?: unknown }, wer(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/quellen/schluessel',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.quelleSchluessel((a.body ?? {}) as { url?: unknown; fingerabdruck?: unknown }, wer(a))),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/pakete/quellen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.quelleSchalten((a.body ?? {}) as { url?: unknown; aktiv?: unknown }, wer(a))),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/pakete/quellen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.quelleEntfernen(String(a.query.url ?? ''), wer(a))),
    },
  ];
}

/** Paket selbst erstellen (#374, #652). */
function erstellenRouten(k: RoutenKontext): Route[] {
  const { paketerstellung, wer } = k;
  return [
    // Paket selbst erstellen (#374): Auswahl, Prüfung, Export als .zip im Format der Registry.
    { methode: 'GET', pfad: '/api/werkbank/pakete/erstellen', zugang: 'admin', handler: async () => ok(await paketerstellung.stand()) },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/erstellen/pruefen',
      zugang: 'admin',
      handler: async (a) => ok(await paketerstellung.pruefe(a.body)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/erstellen/letzte',
      zugang: 'admin',
      lesend: true,
      roh: ARCHIV_MAX + KOERPER_SPIELRAUM,
      handler: async (a) => ok(paketerstellung.liesLetzteVersion(a.body)),
    },
    // „Paket erstellen“ (#652): erstellt, ohne herunterzuladen; selbst erstellte Pakete in der Paketverwaltung.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/erstellen/anlegen',
      zugang: 'admin',
      handler: async (a) => ok(await paketerstellung.erstelle(a.body, wer(a))),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/selbst',
      zugang: 'admin',
      handler: async () => {
        const name = werText(await k.konten.listeBenutzer());
        return ok((await paketerstellung.selbstErstellt()).map((p) => ({ ...p, von: name(p.von) })));
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/selbst/:id',
      zugang: 'admin',
      handler: async (a) => {
        const d = await paketerstellung.selbstErstelltDetail(a.params.id);
        return ok({ ...d, von: werText(await k.konten.listeBenutzer())(d.von) });
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/selbst/:id/zip',
      zugang: 'admin',
      handler: async (a) => {
        const r = await paketerstellung.archiv(a.params.id, String(a.query.version ?? ''));
        return { datei: { inhalt: r.daten, name: r.name, mime: 'application/zip', anzeigen: false, groesse: r.daten.length } };
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/pakete/selbst/:id',
      zugang: 'admin',
      handler: async (a) => ok(await paketerstellung.ausListeNehmen(a.params.id, wer(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/erstellen/export',
      zugang: 'admin',
      handler: async (a) => {
        const r = await paketerstellung.exportiere(a.body, wer(a));
        return { datei: { inhalt: r.daten, name: r.name, mime: 'application/zip', anzeigen: false, groesse: r.daten.length } };
      },
    },
  ];
}

/**
 * Paket aktualisieren; mit `archivNeu` (#1864) danach die mit älteren Versionen erstellten Archivfassungen neu erstellen,
 * wenn das Update über `code.archivfassung.neuAb` springt.
 */
async function aktualisieren(k: RoutenKontext, a: Anfrage, mitRecht: <T extends object>(a: Anfrage) => T) {
  const { pakete, wer } = k;
  // Archivfassungen neu erstellen (#1864): wie der Knopf in der Wartung nur mit frischer Anmeldung – vor dem Update gefragt.
  const archivNeu = (a.body as { archivNeu?: unknown } | null)?.archivNeu === true;
  if (archivNeu) verlangeFrisch(k.konten, a, 'archivfassungen-neu');
  const vorher = (await pakete.installierte()).find((p) => p.id === a.params.id)?.version;
  const neu = await pakete.mitSperre(() =>
    pakete.aktualisiere(
      a.params.id,
      mitRecht<{ version?: string; bestaetigt?: boolean; rechteBestaetigt?: boolean; herausgeberBestaetigt?: boolean } & UmbauEingabe>(a),
      wer(a),
    ),
  );
  const ab = archivNeu ? archivNeuBeimUpdate(vorher, neu.version, neu.laeufer?.archivfassung?.neuAb) : null;
  if (!ab) return ok(neu);
  // Das Update ist durch; läuft gerade ein anderer Auftrag, sagt die Antwort das (dann bleibt der Knopf in der Wartung).
  try {
    starteArchivNeu(
      k.dienst,
      { aelterAls: ab },
      { von: ich(a).email, grund: t('pakete.archiv.grund.update', { name: neu.name, version: neu.version }) },
    );
    return ok({ ...neu, archivNeu: 'gestartet' });
  } catch {
    return ok({ ...neu, archivNeu: 'belegt' });
  }
}

/** Gelöschte Ansichten bleiben weg („So lassen“, #2643). */
function ansichtenRouten({ pakete, wer }: RoutenKontext): Route[] {
  return [
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/ansichten-weglassen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.lasseSichtenWeg(a.params.id, wer(a)))),
    },
  ];
}

/** Mehrere Pakete in einem Ablauf (#405): planen, installieren – auch im Hintergrund (#2646) – und den Stand lesen. */
function ablaufRouten(k: RoutenKontext): Route[] {
  const { x, dienst, pakete, wer } = k;
  /** Die Installation selbst, gleich ob eine Anfrage darauf wartet oder sie im Hintergrund läuft (#2646). */
  const installiereAblauf = async (a: Anfrage, e: AblaufInstallation, fortschritt?: Fortschritt) => {
    const erg = await pakete.ablaufInstallieren(e, wer(a), fortschritt);
    // Einrichtungsassistent (#1566): Welche Pakete gewählt wurden – von Ablago oder selbst –, steht im Nachweis-Journal.
    if ((e.einrichtung === 'ablago' || e.einrichtung === 'selbst') && x.einrichtung && (await x.einrichtung.stand()).offen)
      void nachweis('betrieb.paket', {
        aktion: 'einrichtung',
        auswahl: e.einrichtung,
        rechte: e.rechteMitGrenze ? 'grenze' : 'einzeln',
        pakete: erg.installiert.map((p) => `${p.id}@${p.version}`).join(', ') || '–',
        nicht: [...erg.fehlgeschlagen, ...erg.nichtInstalliert].map((p) => p.id).join(', ') || '–',
        von: wer(a).email,
      });
    return erg;
  };
  return [
    // Mehrere Pakete in einem Ablauf (#405): Plan (nichts wird gespeichert) und Installation mit allen Antworten.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/ablauf/plan',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok(await pakete.ablaufPlan((a.body ?? {}) as AblaufEingabe)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/ablauf/installieren',
      zugang: 'admin',
      handler: async (a) => {
        const e = (a.body ?? {}) as AblaufInstallation;
        return ok(await pakete.mitSperre(() => mitFortschritt(dienst.kurzzustand, 'pakete', e.lauf, (f) => installiereAblauf(a, e, f))));
      },
    },
    // Dasselbe im Hintergrund (#2646): antwortet, sobald die Installation läuft. Stand und Ergebnis nennt `ablauf/fortschritt`.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/ablauf/starten',
      zugang: 'admin',
      handler: async (a) => {
        const e = (a.body ?? {}) as AblaufInstallation;
        const lauf = typeof e.lauf === 'string' && LAUF_KENNUNG.test(e.lauf) ? e.lauf : randomUUID();
        const o = { kurz: dienst.kurzzustand, mitSperre: pakete.mitSperre.bind(pakete), art: 'pakete', lauf } as const;
        return ok(await starteLauf(o, (f) => installiereAblauf(a, e, f)));
      },
    },
    // Das Ergebnis ist gesehen (#2646): nicht noch einmal zeigen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/ablauf/gesehen',
      zugang: 'admin',
      handler: async (a) => {
        await vergissErgebnis(dienst.kurzzustand, (a.body as { lauf?: unknown } | undefined)?.lauf);
        return ok({ ok: true });
      },
    },
    // Wie weit eine laufende Installation ist (#2622); null, wenn keine läuft. Wird oft abgefragt und zählt nicht als Aktivität.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/ablauf/fortschritt',
      zugang: 'admin',
      still: true,
      handler: async () => ok(await liesFortschritt(dienst.kurzzustand)),
    },
  ];
}

/** Hochladen, Vorschau, Installieren, Ablauf (#405), Updates und Paket-Läufer (#338). */
function installierenRouten(k: RoutenKontext): Route[] {
  const { x, pakete, wer } = k;
  // Umbau (#1041): Ob die Person „Gesamte Verwaltung“ hat, setzt der Server – nie die Anfrage.
  const mitRecht = <T extends object>(a: Anfrage): T => ({ ...((a.body ?? {}) as T), gesamteVerwaltung: hatGesamt(a.benutzer) });
  return [
    // Ein Paket (höchstens PAKET_MAX, #644) oder eine Sammeldatei mit mehreren Paketen (#461, höchstens SAMMEL_MAX).
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/hochladen',
      zugang: 'admin',
      roh: SAMMEL_MAX + KOERPER_SPIELRAUM,
      handler: async (a) => ok(await pakete.hochladenDatei(a.body, wer(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/vorschau',
      zugang: 'admin',
      lesend: true,
      handler: async (a) =>
        ok(
          await mitArchivNeu(
            k,
            await pakete.vorschau((a.body ?? {}) as { id?: string; version?: string; quelle?: string; upload?: string }),
          ),
        ),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/installieren',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.installiere(mitRecht<InstallierenEingabe>(a), wer(a)))),
    },
    // „Region Deutschland“ liegt bei (#2333): ein Klick in der Übersicht, ohne Internet.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/regionspaket',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.installiereRegionspaket(wer(a)))),
    },
    ...ablaufRouten(k),
    { methode: 'POST', pfad: '/api/werkbank/pakete/updates', zugang: 'admin', handler: async () => ok(await pakete.updates()) },
    // Anhalten und Fortsetzen (#1563): Fortsetzen nur, wenn „Was Ablago darf“ das Paket erlaubt.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/anhalten',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.halteAn(a.params.id, wer(a)))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/fortsetzen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.setzeFort(a.params.id, wer(a)))),
    },
    // Beschädigtes Paket reparieren (#1551): fehlende Teile derselben Version, ganz oder gar nicht.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/reparieren',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.repariere(a.params.id, wer(a)))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/aktualisieren',
      zugang: 'admin',
      handler: async (a) => aktualisieren(k, a, mitRecht),
    },
    // Paket-Läufer (#338): Stand je Paket mit Code – geladen, Aufrufe, Fehler, Ereignisse.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/laeufer',
      zugang: 'admin',
      handler: async () => ok(x.paketlaeufer ? await x.paketlaeufer.uebersicht() : null),
    },
  ];
}

export function paketeEinstellungenRouten(k: RoutenKontext): Route[] {
  const { pakete, umwandlung, wer, zg } = k;
  return [
    ...jeBenutzerRouten(k),
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/pakete/:id',
      zugang: 'admin',
      handler: async (a) =>
        ok(
          await pakete.mitSperre(() =>
            pakete.entferne(a.params.id, wer(a), a.query.einstellungenBehalten === '1', a.query.spracheBestaetigt === '1', {
              vorgaben: a.query.vorgaben === 'entfernen' || a.query.vorgaben === 'behalten' ? a.query.vorgaben : undefined,
              jeBenutzer: a.query.jeBenutzer === 'aufraeumen' || a.query.jeBenutzer === 'trotzdem' ? a.query.jeBenutzer : undefined,
            }),
          ),
        ),
    },
    // Beispiele entfernen (#878): unveränderte Beispiel-Mappen samt Dokumenten; geänderte bleiben und stehen in der Antwort.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/beispiele/entfernen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => pakete.beispieleEntfernen(a.params.id, wer(a)))),
    },
    // Paket-Einstellungen (#197): nur Administratoren, nicht über die API v1.
    // Paket-Update: Text in Verweis umwandeln (#534) – Vorschau, Umwandeln, Rückgängig.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/umwandlungen',
      zugang: 'admin',
      handler: async (a) => ok(await umwandlung.liste(a.params.id)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/umwandlungen/vorschau',
      zugang: 'admin',
      lesend: true,
      handler: async (a) =>
        ok(await umwandlung.vorschau(a.params.id, (a.body ?? {}) as { typId?: unknown; feldKey?: unknown }, await zg(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/umwandlungen',
      zugang: 'admin',
      handler: async (a) =>
        ok(
          await umwandlung.umwandeln(
            a.params.id,
            (a.body ?? {}) as { typId?: unknown; feldKey?: unknown; entscheidungen?: unknown },
            wer(a),
            await zg(a),
          ),
        ),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/umwandlungen/:vorgang/rueckgaengig',
      zugang: 'admin',
      handler: async (a) => ok(await umwandlung.rueckgaengig(a.params.vorgang, wer(a), await zg(a))),
    },
    // Externe Dienste je Paket (#565): Dauer, Bytes, Fehler, Token der Netzaufrufe – nur Metadaten.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/extern',
      zugang: 'admin',
      handler: async (a) => {
        const u = await extern.uebersicht(Number(a.query.stunden) || 24, a.params.id);
        return ok({ ...u, fehler: await mitZielen(k.dienst, u.fehler) });
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/einstellungen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.einstellungen(a.params.id)),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/anzeigen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.anzeigen(a.params.id)),
    },
    // Druckvorlage (dms-registry #151): PDF mit den gespeicherten Barcodes, öffnet im Browser zum Drucken.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/druckvorlagen/:schluessel',
      zugang: 'admin',
      handler: async (a) => {
        const r = await pakete.druckvorlage(a.params.id, a.params.schluessel);
        return { datei: { inhalt: r.pdf, name: r.name, mime: 'application/pdf', anzeigen: true, groesse: r.pdf.length } };
      },
    },
    // Verlauf und Auslastung (#1003): nur lesen; Mappen nur mit Titel, wenn die Person sie lesen darf.
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/verlauf',
      zugang: 'admin',
      handler: async (a) => {
        const name = werText(await k.konten.listeBenutzer());
        const v = await pakete.verlauf(a.params.id, a.query, await zg(a));
        return ok({ ...v, eintraege: v.eintraege.map((e) => ({ ...e, wer: name(e.wer) })) });
      },
    },
    // Ausprobieren (#1004): Probedatei als Base64 mit den noch nicht gespeicherten Einstellungen; nichts wird gespeichert.
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/ausprobieren',
      zugang: 'admin',
      lesend: true,
      roh: PROBE_KOERPER_MAX,
      handler: async (a) => ok(await pakete.ausprobieren(a.params.id, a.body, wer(a), probeQuelle(k, a))),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/auslastung',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.auslastung(a.params.id)),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/pakete/:id/einstellungen',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.speichereEinstellungen(a.params.id, a.body, wer(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/pakete/:id/aktionen/:aktion',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.aktion(a.params.id, a.params.aktion, wer(a))),
    },
  ];
}

/**
 * Einstellungen je Benutzer (#2163): Mein Konto → Schnittstellen (jeder nur seine eigenen) und in der Werkbank, wer das
 * Paket nutzen darf und wer verbunden ist (nie Werte).
 */
function jeBenutzerRouten(k: RoutenKontext): Route[] {
  const { pakete, wer, zg } = k;
  const jb = () => pakete.jeBenutzer;
  const benutzerVon = async (a: Anfrage) => {
    const b = ich(a);
    return { id: b.id, email: b.email, sprache: b.sprache ?? null, rollen: (await zg(a)).wer.rollen ?? [] };
  };
  const rollenIds = async () => (await k.dienst.postSystemmappen.listeRollen()).map((r) => r.id);
  return [
    {
      methode: 'GET',
      pfad: '/api/konto/pakete',
      zugang: 'angemeldet',
      handler: async (a) => ok(await jb().meine(await benutzerVon(a))),
    },
    {
      methode: 'GET',
      pfad: '/api/konto/pakete/:id',
      zugang: 'angemeldet',
      handler: async (a) => ok(await jb().mein(await benutzerVon(a), a.params.id)),
    },
    {
      methode: 'PUT',
      pfad: '/api/konto/pakete/:id',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        return ok(await jb().speichere(await benutzerVon(a), a.params.id, a.body));
      },
    },
    // Trennen: Werte und Zugangsdaten weg.
    {
      methode: 'DELETE',
      pfad: '/api/konto/pakete/:id',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        return ok(await jb().trenne(await benutzerVon(a), a.params.id));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/konto/pakete/:id/aktionen/:aktion',
      zugang: 'angemeldet',
      handler: async (a) => {
        ohneVertretung(a);
        return ok(await jb().aktion(await benutzerVon(a), a.params.id, a.params.aktion));
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/pakete/:id/nutzung',
      zugang: 'admin',
      handler: async (a) =>
        ok(
          await jb().werkbank(a.params.id, async (ids) => {
            const alle = await k.konten.listeBenutzer();
            return new Map(alle.filter((b) => ids.includes(b.id)).map((b) => [b.id, b.name || b.email]));
          }),
        ),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/pakete/:id/nutzung',
      zugang: 'admin',
      handler: async (a) =>
        ok(
          await jb().setzeNutzung(
            a.params.id,
            (a.body as { rollen?: unknown; heimnetz?: unknown } | null) ?? {},
            wer(a),
            await rollenIds(),
          ),
        ),
    },
  ];
}
