/**
 * Werkbank (#960: aus routen.ts): Designs, Texterkennung; Ansicht, Übersicht und
 * Systemübersicht; Region, Sprachen, Übersetzen, Aufgaben-Mail und Favoriten-Freigabe; Beispiel-Ablage (#988).
 */
import { istPerson, ohneZiel, type Benutzer } from '../../../shared/src/model';
import { hatMerkmalBedingung } from '../../../shared/src/anzeige';
import { Fachfehler } from '../grundlagen/fehler';
import { umzugHinweis } from '../export/exportordner';
import { t } from '../sprache/sprache';
import { darfBereich, darfVerwalten, hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { eigeneVersion, uebersicht } from '../system/system';
import { neuigkeitenGelesen, neuigkeitenHinweis } from '../system/neuigkeiten';
import { adressStand } from './adresse';
import { NEUIGKEITEN_HINWEIS } from '../../../shared/src/neuigkeiten';
import { werkzeugAbschirmung } from '../prozesse/hintergrund';
import { gegenstellenBeobachtung } from '../http/gateway';
import { unbestaetigtesGateway } from '../http/eigene-proxys';
import { proxyNetzHinweis } from '../http/proxy';
import { kennungHinweisJetzt } from '../einrichtung/dienstbenutzer';
import { werkbankZahlen } from './werkbankzahlen';
import { auskuenfteIn } from '../datenschutz/auskunft';
import { BeispielAblage } from '../beispiele/beispielablage';
import { mitFortschritt, type Fortschritt } from '../pakete/verwaltung/index';
import { Demodaten, demodatenZahl } from '../beispiele/demodaten';
import { akzeptanzAufheben, akzeptierteMeldungen, meldungAkzeptieren } from './meldungen';
import { ueberfluessigeVariablen } from '../../../shared/src/umgebungsvariablen';
import { fehlendeWerkzeuge } from '../../../shared/src/werkzeuge';
import { DEMODATEN_ZIP_MAX, KOERPER_SPIELRAUM, LOGO_MAX } from '../grundlagen/grenzen';
import { L, ok, leer, b, ich, grenzenUndEngpaesse, ZWEITE_ABGELEHNT, nurEigeneBereiche } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Anfrage, Route } from '../http/routen-typen';
import { darfHinweisGesehen, darfUebersicht } from './darf.routen';
import {
  BEDARF_HINWEIS,
  bedarfLage,
  DARF_HINWEIS,
  merkeBedarfBekannt,
  merkeRegionspaket,
  REGIONSPAKET_ANGEBOT,
  REGIONSPAKET_INSTALLIERT,
  regionspaketLage,
} from '../pakete/index';
import { liesDateienErgebnis } from '../mappen';
import { liesLauf, liesPruefplan, speicherePruefplan } from './dateien-pruefplan';
import { betriebszustandRouten } from './betriebszustand.routen';
import { protokollRouten } from './protokoll.routen';
import { werkbankSucheDaten, type SucheQuellen } from './suche';
import { konfigurationsbefunde } from './konfiguration';
import { aufgabenEmpfaengerStand, quellenAus } from './konfiguration.routen';

export function werkbankRouten(k: RoutenKontext): Route[] {
  return [
    ...beispielRouten(k),
    ...protokollRouten(k),
    ...designRouten(k),
    ...logoRouten(k),
    ...texterkennungRouten(k),
    ...pruefplanRouten(k),
    // Werkbank-Suche (#2204): Benutzer, Paket-Einstellungen und Einstellungen des Haushalts mit Wert – nur Erlaubtes.
    {
      methode: 'GET',
      pfad: '/api/werkbank/sucheintraege',
      zugang: 'admin',
      handler: async (a) => ok(await werkbankSucheDaten(sucheQuellen(k), ich(a))),
    },
  ];
}

/** Woher die Werkbank-Suche (#2204) liest: Konten, Pakete und die Einstellungen der einzelnen Bereiche. */
function sucheQuellen(k: RoutenKontext): SucheQuellen {
  const { dienst, konten, pakete, x } = k;
  return {
    benutzer: () => konten.listeBenutzer(),
    weitereRollen: () => dienst.systemtypen.weitereRollen(),
    rollen: () => dienst.postSystemmappen.listeRollen(),
    pakete: () => dienst.kern.repo.listePakete(),
    paketEinstellungen: (id) => pakete.einstellungen(id),
    region: async () => k.regionStand(await k.region().lies()),
    sicherungsplan: x.sicherung ? () => x.sicherung!.plan() : null,
    mail: () => k.betrieb().ansicht().mail,
    webdav: x.webdav ? async () => (await x.webdav!.stand()).einstellung : null,
    papierkorbTage: () => dienst.kern.papierkorbTage(),
    postfaecher: x.postfaecher ? () => x.postfaecher!.ansicht() : null,
  };
}

/** Zeitplan für „Alle Dateien prüfen“ (#1316): Plan, letztes Ergebnis und ein angefangener Lauf (setzt nach Neustart fort). */
function pruefplanRouten(k: RoutenKontext): Route[] {
  const { dienst, x } = k;
  const stand = async () => {
    const e = dienst.kern.einstellungen;
    const s = x.sicherung ? await x.sicherung.plan() : null;
    return {
      plan: e ? await liesPruefplan(e) : null,
      ergebnis: await liesDateienErgebnis(e),
      lauf: e ? await liesLauf(e) : null,
      sicherung: s?.aktiv ? s.uhrzeit : null,
    };
  };
  return [
    { methode: 'GET', pfad: '/api/werkbank/wartung/dateien/plan', zugang: 'admin', handler: async () => ok(await stand()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/wartung/dateien/plan',
      zugang: 'admin',
      handler: async (a) => {
        if (!dienst.kern.einstellungen) throw new Fachfehler(409, t('meldungen.dienst.pruefplan.takt'));
        const s = x.sicherung ? await x.sicherung.plan() : null;
        await speicherePruefplan(dienst.kern.einstellungen, a.body, s?.aktiv ? s.uhrzeit : null, ich(a).email);
        return ok(await stand());
      },
    },
  ];
}

/** Demo-Daten (#1918) und Beispiel-Ablage (#988). */
function beispielRouten(k: RoutenKontext): Route[] {
  const { dienst, pakete, wer, x } = k;
  const beispielAblage = () => new BeispielAblage(pakete, () => dienst.kern.repo.listePakete());
  // Eine je Prozess: Sie hält das Verzeichnis zehn Minuten.
  const demodaten = new Demodaten(dienst, pakete);
  // Ins Netz nur mit ?abrufen (#2313): Die Seite erklärt erst und fragt dann.
  const demodatenStand = async (a: Anfrage) => ok(await demodaten.stand('abrufen' in a.query));
  return [
    /* ---------- Demo-Daten (#1918) ---------- */
    { methode: 'GET', pfad: '/api/werkbank/demodaten', zugang: 'admin', handler: demodatenStand },
    {
      methode: 'POST',
      pfad: '/api/werkbank/demodaten/plan',
      zugang: 'admin',
      lesend: true,
      handler: async (a) => ok(await demodaten.plan((a.body as { ids?: unknown } | null)?.ids)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/demodaten/laden',
      zugang: 'admin',
      handler: async (a) => {
        const { lauf } = (a.body ?? {}) as { lauf?: unknown };
        const laden = (f?: Fortschritt) => demodaten.laden(a.body, wer(a), f);
        return ok(await pakete.mitSperre(() => mitFortschritt(dienst.kurzzustand, 'demodaten', lauf, laden)));
      },
    },
    // Ohne Internet: die ZIP selbst hochladen – erst der Plan, mit ?rechteStand=… wird geladen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/demodaten/datei',
      zugang: 'admin',
      roh: DEMODATEN_ZIP_MAX + KOERPER_SPIELRAUM,
      handler: async (a) => {
        const stand = a.query.rechteStand;
        const zip = a.body as Buffer;
        return ok(
          stand === undefined
            ? await demodaten.datei(zip, undefined, wer(a))
            : await pakete.mitSperre(() =>
                mitFortschritt(dienst.kurzzustand, 'demodaten', a.query.lauf, (f) => demodaten.datei(zip, stand, wer(a), f)),
              ),
        );
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/demodaten',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => demodaten.entfernen(wer(a)))),
    },
    /* ---------- Beispiel-Ablage (#988) ---------- */
    { methode: 'GET', pfad: '/api/werkbank/beispielablage', zugang: 'admin', handler: async () => ok(await beispielAblage().stand()) },
    {
      methode: 'POST',
      pfad: '/api/werkbank/beispielablage',
      zugang: 'admin',
      // Anlegen nur noch als Testdaten (#1919, für Messungen); Entfernen bleibt für Ablagen, die sie noch haben.
      handler: async (a) => {
        if (!x.testdaten?.()) throw new Fachfehler(404, t('meldungen.routen.nur-testdaten'));
        return ok(await pakete.mitSperre(() => beispielAblage().anlegen(wer(a))));
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/beispielablage',
      zugang: 'admin',
      handler: async (a) => ok(await pakete.mitSperre(() => beispielAblage().entfernen(wer(a)))),
    },
  ];
}

/** Designs: lesen alle Angemeldeten, ändern nur Administratoren. */
function designRouten(k: RoutenKontext): Route[] {
  const { x, designs } = k;
  return [
    /* ---------- Designs ---------- */
    // Alle Angemeldeten lesen (zum Anwenden und Auswählen), nur Administratoren ändern.
    {
      methode: 'GET',
      pfad: '/api/designs',
      zugang: 'angemeldet',
      handler: async () => ok(x.designs ? await x.designs.liste() : { designs: [], standard: null }),
    },
    {
      methode: 'POST',
      pfad: '/api/designs',
      zugang: 'admin',
      handler: async (a) => {
        const d = await designs().lege(a.body);
        L.werkbank.info('Design angelegt', { name: d.name });
        return ok(d, 201);
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/designs/:id',
      zugang: 'admin',
      handler: async (a) => {
        const d = await designs().aendere(a.params.id, a.body);
        L.werkbank.info('Design geändert', { name: d.name });
        return ok(d);
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/designs/:id',
      zugang: 'admin',
      handler: async (a) => {
        await designs().loesche(a.params.id);
        L.werkbank.info('Design gelöscht', { id: a.params.id });
        return leer;
      },
    },
  ];
}

/** Logo je Design (#72) und Standard-Design. */
function logoRouten(k: RoutenKontext): Route[] {
  const { designs } = k;
  return [
    // Logo je Design (#72): hochladen als rohe Bytes, entfernen, ausliefern (ohne Anmeldung nur das des Standard-Designs).
    {
      methode: 'PUT',
      pfad: '/api/designs/:id/logo',
      zugang: 'admin',
      roh: LOGO_MAX + KOERPER_SPIELRAUM,
      handler: async (a) => {
        const d = await designs().setzeLogo(a.params.id, a.body);
        L.werkbank.info('Logo eines Designs geändert', { design: d.name, bytes: d.logo?.groesse });
        return ok(d);
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/designs/:id/logo',
      zugang: 'admin',
      handler: async (a) => {
        const d = await designs().entferneLogo(a.params.id);
        L.werkbank.info('Logo eines Designs entfernt', { design: d.name });
        return ok(d);
      },
    },
    {
      methode: 'GET',
      pfad: '/api/designs/:id/logo',
      zugang: 'offen',
      handler: async (a) => {
        const { logo, inhalt } = await designs().logo(a.params.id, !!a.benutzer);
        return { datei: { inhalt, name: 'logo', mime: logo.mime, anzeigen: true, groesse: logo.groesse } };
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/designs-standard',
      zugang: 'admin',
      handler: async (a) => {
        const r = await designs().setzeStandard(String(b(a).id ?? ''));
        L.werkbank.info('Standard-Design festgelegt', { id: r.standard });
        return ok(r);
      },
    },
  ];
}

/** Texterkennung (#45, #577) und ihre Aufträge (#61). */
function texterkennungRouten(k: RoutenKontext): Route[] {
  const { dienst, ocr } = k;
  return [
    /* ---------- Technik und Versionen ---------- */
    /* ---------- E-Mail-Versand und Adresse (#37) ---------- */
    /* ---------- Texterkennung und Wartungsoperationen (#45) ---------- */
    // Mit den Dateitypen, die Pakete umwandeln bzw. umwandeln könnten (#577).
    {
      methode: 'GET',
      pfad: '/api/werkbank/texterkennung',
      zugang: 'admin',
      handler: async (a) =>
        ok({
          ...(await ocr().status(a.query.neu !== undefined)),
          umwandlung: await dienst.dokumentUmwandlung.umwandlungStand(),
          archivfassung: await dienst.dokumentArchiv.archivStand(),
        }),
    },
    // Aufträge der Texterkennung einsehen, neu starten, abbrechen (#61)
    {
      methode: 'GET',
      pfad: '/api/werkbank/texterkennung/auftraege',
      zugang: 'admin',
      handler: async (a) => ok(await ocr().auftraege(a.query)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/texterkennung/auftraege/neu',
      zugang: 'admin',
      handler: async (a) => ok(await ocr().neuStarten(b(a).ids, ich(a).email)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/texterkennung/auftraege/fehler-neu',
      zugang: 'admin',
      handler: async (a) => ok(await ocr().fehlerNeuStarten(ich(a).email)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/texterkennung/auftraege/abbrechen',
      zugang: 'admin',
      handler: async (a) => ok(await ocr().abbrechen(b(a).ids, ich(a).email)),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/texterkennung',
      zugang: 'admin',
      handler: async (a) => {
        await ocr().speichere(a.body);
        return ok({
          ...(await ocr().status()),
          umwandlung: await dienst.dokumentUmwandlung.umwandlungStand(),
          archivfassung: await dienst.dokumentArchiv.archivStand(),
        });
      },
    },
  ];
}

export function werkbankUebersichtRouten(k: RoutenKontext): Route[] {
  return [
    ...ansichtRouten(k),
    ...uebersichtRouten(k),
    ...betriebszustandRouten(k, (wer) => uebersichtDaten(k, wer)),
    ...meldungenRouten(k),
    ...systemuebersichtRouten(k),
  ];
}

/** Ansicht der Werkbank (#281), Merkmale der Ablage (#1032) und wer gerade im Verwaltungsmodus ist (#921). */
function ansichtRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, x } = k;
  return [
    // Ansicht der Werkbank (#281): für alle, die verwalten (seit #1957 nicht mehr je Person).
    {
      methode: 'GET',
      pfad: '/api/werkbank/ansicht',
      zugang: 'admin',
      handler: async () => {
        // Was eingerichtet ist, soll nicht unbemerkt aus der Leiste verschwinden.
        const sicher = async (f: () => Promise<boolean> | boolean) => {
          try {
            return await f();
          } catch {
            return false;
          }
        };
        const benutzt = Object.entries({
          nummernkreise: () => dienst.nummernkreise.listeNummernkreise().then((l) => l.length > 0),
          postfaecher: async () => !!x.postfaecher && (await x.postfaecher.liste()).length > 0,
          eingangsordner: () => !!x.eingangsordner?.vorhanden,
          anmeldeschutz: async () => !!x.oidc && !!(await x.oidc.bereit()),
        });
        const liste: string[] = [];
        for (const [pfad, f] of benutzt) if (await sicher(f)) liste.push(pfad);
        return ok({ ...(await dienst.werkbank.werkbankAnsicht()), benutzt: liste });
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/ansicht',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.werkbank.setzeWerkbankAnsicht(ich(a), b(a))),
    },
    // Merkmale der Ablage (#1032): lesen alle, die verwalten; ändern nur „Gesamte Verwaltung“ (verwaltungsbereiche.ts).
    { methode: 'GET', pfad: '/api/werkbank/merkmale', zugang: 'admin', handler: async () => ok(await dienst.werkbank.merkmale()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/merkmale',
      zugang: 'admin',
      handler: async (a) => {
        const m = await dienst.werkbank.setzeMerkmale(a.body, ich(a).email);
        // Pflicht hängt an Anzeige-Bedingungen mit Merkmal (#1033): Passung dieser Mappentypen neu prüfen.
        for (const typ of await dienst.mappentypen.listeTypen()) if (hatMerkmalBedingung(typ)) await dienst.passung.pruefePassung(typ.id);
        return ok(m);
      },
    },
    // Übersicht als Startseite der Werkbank (#68): was zu tun ist, auf einen Blick.
    // Werkbank (#921): wer außer mir gerade im Verwaltungsmodus ist – nur im Modus (zugang „admin“, Bereich für alle,
    // die verwalten), nie mit API-Schlüssel, nicht in /api/v1. Nachgefragt im Takt (`still`: verlängert den Modus nicht).
    {
      methode: 'GET',
      pfad: '/api/werkbank/gerade-im-modus',
      zugang: 'admin',
      still: true,
      handler: async (a) => ok(await konten.andereImVerwaltungsmodus(ich(a))),
    },
  ];
}

/** Übersicht als Startseite der Werkbank (#68). */
function uebersichtRouten(k: RoutenKontext): Route[] {
  return [
    { methode: 'GET', pfad: '/api/werkbank/uebersicht', zugang: 'admin', handler: async (a) => ok(await uebersichtDaten(k, ich(a))) },
  ];
}

/** Daten der Übersicht (#68) in den Bereichen der Person – auch für den Betriebszustand (#1822). */
async function uebersichtDaten(k: RoutenKontext, wer: Benutzer) {
  const { dienst, x, system } = k;
  const sicher = async <T>(f: () => Promise<T>): Promise<T | null> => {
    try {
      return await f();
    } catch {
      return null;
    }
  };
  const ts = x.tresor ? await sicher(() => x.tresor!.status()) : null;
  // Anbindung (#1341): einmal lesen – „Neustart nötig“ aus der Datei, in allen Prozessen gleich.
  const anb = x.anbindung ? await sicher(() => x.anbindung!.stand()) : null;
  const z = await dienst.sichten.zaehler(wer);
  const aufgaben = await dienst.ohneLeserecht.alleAufgaben(false);
  // Papierkorb (#2315): wie die Liste Mappen und einzeln gelöschte Dokumente.
  const korb = [
    ...(await dienst.papierkorbVerwaltung.papierkorb(wer, true)),
    ...(await dienst.papierkorbVerwaltung.papierkorbDokumente(wer, true)),
  ];
  const sys = await uebersicht(system, x.betrieb?.kurz());
  // Eingebaute Werkzeuge (#1189, #1312): einmal lesen (zwischengespeichert; „Erneut prüfen“ im Systemzustand prüft neu).
  const werkzeuge = x.texterkennung ? await sicher(() => x.texterkennung!.werkzeugeLaden()) : null;
  return nurEigeneBereiche(wer, {
    tresor: ts ? { zustand: ts.zustand, eingebunden: ts.eingebunden, betroffen: ts.betroffen.length } : null,
    mail: !!x.betrieb?.mailer(),
    // Ablago am PC nur für diesen Windows-Benutzer (#2484): Versand, Adresse und zweite Person braucht es hier nicht.
    nurHier: x.pc?.stufe === 1,
    ...adressStand(x.betrieb && (x.betrieb.ansicht().adresse ?? null), x.pc?.stufe === 1),
    texterkennung: x.texterkennung ? await sicher(() => x.texterkennung!.zaehler()) : null,
    // #1550: Abbrüche wegen der Zeitgrenze in den letzten 24 Stunden, sobald sie sich häufen (sonst 0).
    texterkennungZeitgrenze: x.texterkennung ? ((await sicher(() => x.texterkennung!.zeitgrenzeHaeufung())) ?? 0) : 0,
    // #459: Ist ein Paket für die Texterkennung installiert? Sonst Hinweis „Texterkennung ist jetzt ein Paket“.
    texterkennungPaket: !!(await sicher(() => dienst.volltexte.texterkennungPaket())),
    // #1329: poppler findet für nicht eingebettete Schriften keinen Ersatz – Seiten-, Vorschaubilder und Archivfassung ohne Text.
    schriftenFehlen: werkzeuge?.schriften === false,
    // #1312: welche eingebauten Werkzeuge fehlen (poppler, qpdf, schriften) – auch auf der Startseite der Werkbank.
    werkzeugeFehlen: fehlendeWerkzeuge(werkzeuge),
    aufgaben: { offen: aufgaben.length, ohneEmpfaenger: aufgaben.filter(ohneZiel).length },
    // #798: Aufgaben bei Personen ohne Leserecht (offene Fälle, abgeglichen alle fünf Minuten und beim Öffnen).
    ohneLeserecht: (await sicher(async () => (await dienst.ohneLeserecht.offeneFaelle()).length)) ?? 0,
    // Eingangsordner (#915): Warnungen (zu alt, zu groß, fehler/, zu viele), Ordner ohne Person, nicht umbenannte Ordner.
    eingangsordner: x.eingangsordner?.vorhanden ? await sicher(() => x.eingangsordner!.meldungen()) : null,
    // #877: Dokumentdateien, die beim Lesen fehlten (und noch fehlen) – Volume vergessen, Datei gelöscht, Platte defekt.
    dateienFehlen: (await sicher(() => dienst.dateienFehlen.fehlendeDateien())) ?? 0,
    // #1316: Letzter Lauf von „Alle Dateien prüfen“ (auch nach Zeitplan) mit Befund.
    dateienBefund: await sicher(async () => {
      const e = await liesDateienErgebnis(dienst.kern.einstellungen);
      return e?.abweichungen ? e : null;
    }),
    aufgabenEmpfaenger: await sicher(() => aufgabenEmpfaengerStand(k)),
    // #2306: Konfigurationsfehler im Bestand, nur aus den Bereichen der Person.
    konfiguration: await sicher(() => konfigurationsbefunde(quellenAus(k), (bereich) => darfBereich(wer, bereich))),
    unpassend: Object.values(z.typen).reduce((s, t) => s + (t.unpassend ?? 0), 0),
    papierkorb: {
      anzahl: korb.length,
      aeltester: korb.reduce<string | null>((m, e) => (!m || e.geloescht < m ? e.geloescht : m), null),
      tage: await dienst.kern.papierkorbTage(),
    },
    version: sys.dms,
    bestand: 'fehler' in sys.datenbank ? null : sys.datenbank,
    ...(await uebersichtMeldungen(k, sicher)),
    ...(await uebersichtHinweise(k, sicher)),
    ...(await uebersichtBetrieb(k, sicher, anb)),
  });
}

/** Lesen, bei dem ein Fehler `null` ergibt (Übersicht der Werkbank). */
type Sicher = <T>(f: () => Promise<T>) => Promise<T | null>;
type Anbindungsstand = Awaited<ReturnType<NonNullable<RoutenKontext['x']['anbindung']>['stand']>>;

/** Meldungen der Benutzer: Zahl der offenen Fehler und Wünsche (#70), dazu die offenen Bitten um ein Paket (#1920, #2494). */
async function uebersichtMeldungen({ x: { fehlermeldungen: m } }: RoutenKontext, sicher: Sicher) {
  return {
    fehlermeldungen: m ? await sicher(() => m.offen()) : null,
    paketBitten: m ? ((await sicher(() => m.paketBitten())) ?? []) : [],
  };
}

/**
 * Hinweise der Übersicht der Werkbank (#68; #1278 aus dem Handler gelöst): Notfallzugänge und Notfallcode, zweite Person
 * mit Verwaltungsrecht, Wartung, Sicherung, Exporte, Speicherplatz, Auslastung, Engpässe und Erweiterungen der Suche – in
 * derselben Reihenfolge gelesen wie vorher an Ort und Stelle.
 */
async function uebersichtHinweise(k: RoutenKontext, sicher: Sicher) {
  const { dienst, konten, x } = k;
  return {
    // Notfallzugänge (#108), bis sie umbenannt oder deaktiviert sind.
    notfallzugaenge: x.notfall ? ((await sicher(() => x.notfall!.offen())) ?? []) : [],
    // Notfallcode benutzt (#815): bis jemand mit „Gesamte Verwaltung“ den Hinweis als gelesen markiert.
    // Ein Gateway gibt Anfragen weiter und ist nicht als Proxy bestätigt (#1355, #2599).
    proxyUnbestaetigt: await unbestaetigtesGateway(dienst.kurzzustand),
    // Ganzes Netz in ABLAGO_TRUST_PROXY statt der Adresse des Proxys (#1465): Anfragen direkt vom Gateway, das ein Netz abdeckt.
    trustProxyNetz: proxyNetzHinweis(x.proxy, await gegenstellenBeobachtung.stand(dienst.kurzzustand)),
    // PUID/PGID fehlen, Datenordner auf einem Bind-Mount (#1449): die Ordner gehören jetzt der Vorgabe 1000:1000.
    kennungHinweis: kennungHinweisJetzt(),
    // Passwort abgeschaltet (#1964): dauerhaft, solange kein Passwort gilt.
    ohnePasswort: (await sicher(() => konten.wirksameSchutzart())) === 'ohne',
    notfallcodeBenutzt: x.notfallcode
      ? ((await sicher(() => x.notfallcode!.offen()))?.map((n) => ({
          id: n.id,
          benutzerId: n.benutzerId,
          name: n.name,
          am: n.am,
        })) ?? [])
      : [],
    // Zweite Person mit Verwaltungsrecht empfehlen (#821, Konzept Punkt 7): nach der Einrichtung, solange nur eine
    // Person verwalten darf und niemand „Nein, danke“ gewählt hat.
    zweitePerson:
      (await sicher(
        async () =>
          x.pc?.stufe !== 1 &&
          !(await dienst.kern.einstellungen?.lies(ZWEITE_ABGELEHNT)) &&
          !(x.einrichtung && (await x.einrichtung.stand()).offen) &&
          (await konten.listeBenutzer()).filter((p) => istPerson(p) && p.aktiv && darfVerwalten(p)).length === 1,
      )) ?? false,
    wartung: x.wartung?.oeffentlich() ?? null,
    // Sicherung (#105): fehlgeschlagen, zu alt, Speicherort, Notfallblatt.
    sicherung: x.sicherung ? await sicher(() => x.sicherung!.zustand()) : null,
    // Export-Ordner (#797): liegt im Sicherungsordner; Exporte beim Update aus dem Sicherungsordner verschoben.
    exporte: x.exporte
      ? {
          pfad: x.exporte.pfad,
          imSicherungsordner: x.exporte.imSicherungsordner,
          umzug: (await sicher(() => umzugHinweis(dienst.kern.einstellungen))) ?? null,
        }
      : null,
    // Speicherplatz (#116) und frühere Variablen, die entfernt werden können (#115).
    speicherplatz: x.speicherplatz ? await sicher(() => x.speicherplatz!.stand()) : null,
    // Auslastung (#409): CPU oder Arbeitsspeicher seit 5 Minuten über 90 %.
    auslastung: x.systemlast?.warnung() ?? [],
    // Engpässe (#544): Wartezeit, Verbindungen, Arbeiter, Überlast – je mit der Variable.
    engpaesse: grenzenUndEngpaesse(x).engpaesse,
    // Erweiterungen der Suche (#562): fehlend oder in einem Schema, das eine Wiederherstellung löscht.
    erweiterungen: x.erweiterungen ? ((await sicher(() => x.erweiterungen!()))?.filter((e) => e.zustand !== 'ok') ?? []) : [],
  };
}

/**
 * Betrieb in der Übersicht der Werkbank (#68; #1278 aus dem Handler gelöst): Variablen, Anbindung, Beispiel-Ablage,
 * Automatisierungen, Abläufe, Pakete, Zahlen, Postfächer und akzeptierte Meldungen – in derselben Reihenfolge wie vorher.
 */
async function uebersichtBetrieb(k: RoutenKontext, sicher: Sicher, anb: Anbindungsstand | null) {
  const { dienst, konten, x, pakete } = k;
  return {
    // „Neu seit Version X“ (#2384), bis jemand den Hinweis ausblendet.
    neuigkeiten: await sicher(() => neuigkeitenHinweis(dienst.kern.einstellungen, eigeneVersion())),
    // Je Variable mit Grund (#478).
    variablen: ueberfluessigeVariablen({ datenbank: anb?.umgebung === 'gleich' }),
    // ABLAGO_DATABASE_URL weicht von der Anbindung in /data/geheim ab und wird ignoriert (#119); dms-komplett ohne Volume
    // für /data/postgres (#943): Die Datenbank ginge beim nächsten Update verloren.
    // Anmeldung mit MD5 (#1612): ab PostgreSQL 18 abgekündigt – Hinweis in Übersicht und Systemzustand.
    anbindung: anb
      ? { umgebung: anb.umgebung, neustartNoetig: anb.neustartNoetig, ohneVolume: anb.ohneVolume, md5: anb.anmeldung === 'md5' }
      : null,
    // Demo-Daten (#1918) und Beispiel-Mappen aus Paketen (#988): Die Übersicht kennzeichnet sie, bis sie weg sind.
    demodaten: (await sicher(() => demodatenZahl(dienst.kern))) ?? 0,
    // ABLAGO_LASTTEST in einer echten Installation (#612): nicht gestartet, das DMS läuft normal.
    lasttestAbbruch: x.lasttestAbbruch?.() ?? null,
    einrichtung: x.einrichtung ? await sicher(() => x.einrichtung!.stand()) : null,
    // Automatisierungen (#674): fehlgeschlagene Läufe und angehaltene Automatisierungen.
    automatisierungen: x.automatisierungen ? await sicher(() => x.automatisierungen!.warnungen()) : null,
    // Mappen-Abläufe (#1044): angehalten, weil die Person die Mappe nicht mehr lesen darf, deaktiviert ist …
    ablaeufe: await sicher(() => dienst.ablaeufe.warnungen()),
    // Pflicht-Einstellungen eines Pakets fehlen (#405: im Ablauf „später ausfüllen“) – Aufgabe für den Administrator.
    paketeEinstellungen:
      (await sicher(() => pakete.installierte()))?.filter((p) => p.einstellungenNoetig).map((p) => ({ id: p.id, name: p.name })) ?? [],
    // Dienste im Netz (#1635, vorher #796): Bestehende Installationen mit ihrer bisherigen Liste fragt die Übersicht einmal
    // „Bisher gehen nur diese Bereiche hinaus – alle erlauben?“ (nur bei „Auch Helfer, die Dienste im Netz nutzen“).
    kiTypen:
      (await sicher(async () => {
        const k = await dienst.ki.kiUebersicht();
        return k.hinweis
          ? { pakete: k.pakete.map((p) => ({ id: p.id, name: p.name })), bisher: k.typen.filter((x) => x.zugelassen).map((x) => x.name) }
          : null;
      })) ?? null,
    // Region Deutschland (#2333): je nach „Was Ablago darf“ anbieten bzw. sagen, dass es installiert wurde.
    regionspaket: (await sicher(() => regionspaketLage(dienst.kern.einstellungen, () => dienst.kern.repo.listePakete()))) ?? null,
    // Fehlende Pakete selbst holen (#2389): einmal fragen, wer „Alles erledigen“ schon vorher gewählt hatte.
    paketeBeiBedarf: (await sicher(() => bedarfLage(dienst.kern.einstellungen))) === 'fragen',
    // Post automatisch zuordnen (#1639): Ausnahmen am Mappentyp (Karte „Was Ablago darf“) und einmal „alle angleichen?“.
    zuordnen: (await sicher(() => dienst.mappentypen.zuordnenAusnahmen())) ?? null,
    // Zahlen für die linke Spalte (#375), bis der Bereich selbst geladen ist.
    zahlen: await werkbankZahlen({
      nummernkreise: () => dienst.nummernkreise.listeNummernkreise(),
      pakete: () => pakete.installierte(),
      benutzer: () => konten.listeBenutzer(),
      postfaecher: x.postfaecher ? () => x.postfaecher!.ansicht() : undefined,
      darfWeg: () => dienst.mappenArchiv.darfWeg(),
      // Alle Bereiche mit Zahl (#1585): dieselbe Liste wie im Bereich, nur gezählt.
      automatisierungen: x.automatisierungen ? async () => (await x.automatisierungen!.uebersicht()).automatisierungen : undefined,
      ablaufvorlagen: () => dienst.ablaeufe.uebersicht(),
      rundgaenge: async () => {
        const q = await k.entdecken.quellen({ alle: true });
        return k.rundgaengeWerkbank.liste(q.rundgaenge, () => undefined, q.eigeneFehler);
      },
      tipps: async () => {
        const q = await k.entdecken.quellen({ alle: true });
        return k.rundgaengeWerkbank.tippListe(q.tipps, q.tippOriginale, () => undefined, q.tippFehler);
      },
      stempel: () => dienst.stempelvorlagen.stempelVorlagen(),
      auskuenfte: async () => dienst.datenschutzDienst.auskunftVerzeichnis(await auskuenfteIn(k.auskunftZiel()), null),
      woerter: async () => (await dienst.suche.sucheStand()).synonyme,
      anmeldeschutz: () => konten.sperre.gesperrt(),
    }),
    // Postfächer mit abgelaufener oder fehlender OAuth-Anmeldung (#358).
    postfachAnmeldung: x.postfaecher ? ((await sicher(() => x.postfaecher!.anmeldungFehlt())) ?? []) : [],
    // Bewusst akzeptierte Meldungen (#816): wer, wann, Begründung; die Übersicht stellt sie unten zusammen.
    akzeptiert: (await sicher(() => akzeptierteMeldungen(dienst.kern.einstellungen))) ?? {},
    // Was Ablago darf (#1562) und empfohlene Pakete (#1511).
    ...((await sicher(() => darfUebersicht(dienst))) ?? {}),
  };
}

/** Neu seit Version X (#2384): „Ausblenden“ gilt für die ganze Installation, bis zum nächsten Update. */
async function blendeNeuigkeitenAus(dienst: RoutenKontext['dienst'], wer: ReturnType<typeof ich>) {
  if (!darfBereich(wer, 'systemzustand')) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
  const e = dienst.kern.einstellungen;
  if (e) await neuigkeitenGelesen(e);
  L.werkbank.info('Hinweis „Neu seit Version …“ ausgeblendet', { von: wer.email });
}

/** Einmalige Hinweise, die nur „Gesamte Verwaltung“ sieht und abschließt (#821, #815, #1562, #2389). */
async function schliesseFuerGesamt(kontext: RoutenKontext, k: string, wer: ReturnType<typeof ich>) {
  if (k === 'verwaltung.zweite-person') {
    const e = kontext.dienst.kern.einstellungen;
    if (!e) throw new Fachfehler(500, t('werkbank.uebersicht.akzeptiert.ohne-speicher'));
    await e.schreibe(ZWEITE_ABGELEHNT, { von: wer.name || wer.email, am: new Date().toISOString() });
    L.werkbank.info('Empfehlung „zweite Person mit Verwaltungsrecht“ abgelehnt', { meldung: k, von: wer.email });
  } else if (k === DARF_HINWEIS) await darfHinweisGesehen(kontext.dienst, wer.email);
  else if (k === BEDARF_HINWEIS) await merkeBedarfBekannt(kontext.dienst.kern.einstellungen, wer.email);
  else if (k.startsWith('notfallzugang.benutzt:')) await kontext.nf().gelesen(k.slice('notfallzugang.benutzt:'.length), wer);
  else throw new Fachfehler(400, t('werkbank.uebersicht.akzeptiert.ungueltig'));
}

/** Im Verwaltungsmodus angesehen (#820), Meldungen akzeptieren (#816) und Hinweise abschließen (#821, #815). */
function meldungenRouten(kontext: RoutenKontext): Route[] {
  const { dienst, konten, x } = kontext;
  return [
    // Im Verwaltungsmodus angesehen (#820): Person, Mappe, Zeit – nur für „Gesamte Verwaltung“ (verwaltungsbereiche.ts).
    {
      methode: 'GET',
      pfad: '/api/werkbank/verwaltungsmodus',
      zugang: 'admin',
      handler: async () => {
        const liste = await dienst.systemtypen.imVerwaltungsmodus();
        const namen = new Map((await konten.personen()).map((p) => [p.id, p.name] as const));
        return ok(liste.map((e) => ({ ...e, person: e.benutzerId ? (namen.get(e.benutzerId) ?? '') : '' })));
      },
    },
    // „Zur Kenntnis genommen“ (#816): nur gelbe Warnungen und Hinweise, im Protokoll mit Benutzer und Begründung.
    {
      methode: 'POST',
      pfad: '/api/werkbank/uebersicht/akzeptieren',
      zugang: 'admin',
      handler: async (a) => ok(await meldungAkzeptieren(dienst.kern.einstellungen, b(a), ich(a).name || ich(a).email)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/uebersicht/aufheben',
      zugang: 'admin',
      handler: async (a) => ok(await akzeptanzAufheben(dienst.kern.einstellungen, b(a), ich(a).name || ich(a).email)),
    },
    /*
     * Hinweise, die man einmal abschließt (#821, #815): „Nein, danke“ zur zweiten Person mit Verwaltungsrecht gilt
     * dauerhaft; „Gelesen“ beim benutzten Notfallcode. Beides nur „Gesamte Verwaltung“ (nur sie sieht die Hinweise).
     */
    {
      methode: 'POST',
      pfad: '/api/werkbank/uebersicht/erledigt',
      zugang: 'admin',
      handler: async (a) => {
        const k = String(b(a).schluessel ?? '');
        // KI-Dienste (#796): „Verstanden“ zum Hinweis nach dem Update – für alle, die Pakete verwalten (sie sehen ihn).
        if (k === 'ki.typen') {
          if (!darfBereich(ich(a), 'pakete')) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
          await dienst.ki.kiHinweisGelesen();
          L.werkbank.info('Hinweis „Bisher gehen nur diese Bereiche hinaus“ ausgeblendet', { von: ich(a).email });
          return leer;
        }
        // Region Deutschland (#2333): „Nein, danke“ zum Angebot bzw. „Ausblenden“ nach dem Installieren.
        if (k === REGIONSPAKET_ANGEBOT || k === REGIONSPAKET_INSTALLIERT) {
          if (!darfBereich(ich(a), 'pakete')) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
          await merkeRegionspaket(dienst.kern.einstellungen, k === REGIONSPAKET_ANGEBOT ? 'abgelehnt' : 'installiert');
          L.werkbank.info('Hinweis zu „Region Deutschland“ abgeschlossen', { meldung: k, von: ich(a).email });
          return leer;
        }
        if (k === NEUIGKEITEN_HINWEIS) {
          await blendeNeuigkeitenAus(dienst, ich(a));
          return leer;
        }
        // Post automatisch zuordnen (#1639): „Ausblenden“ – die bisherigen Ausnahmen bleiben.
        if (k === 'post.zuordnen') {
          if (!darfBereich(ich(a), 'typen')) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
          await dienst.mappentypen.zuordnenHinweisGelesen();
          L.werkbank.info('Hinweis „Post automatisch zuordnen richtet sich jetzt nach Was Ablago darf“ ausgeblendet', {
            von: ich(a).email,
          });
          return leer;
        }
        // Aufruf von außen (#679): „Alle abschalten“ – die genannten Automatisierungen aus (ein Klick), für alle, die sie verwalten.
        if (k.startsWith('automatisierung.aufrufe:')) {
          if (!darfBereich(ich(a), 'automatisierungen') || !x.automatisierungen)
            throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
          await x.automatisierungen.aufrufeAbschalten(k.slice('automatisierung.aufrufe:'.length).split(','), ich(a).id);
          return leer;
        }
        if (!hatGesamt(ich(a))) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
        await schliesseFuerGesamt(kontext, k, ich(a));
        return leer;
      },
    },
  ];
}

/** Systemübersicht der Werkbank mit Werkzeugen (#1189). */
function systemuebersichtRouten(k: RoutenKontext): Route[] {
  const { x, system, ocr } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/werkbank/system',
      zugang: 'admin',
      handler: async (a) => {
        const sicher = async <T>(f: () => Promise<T>): Promise<T | null> => {
          try {
            return await f();
          } catch {
            return null;
          }
        };
        const sp = x.speicherplatz ? await sicher(() => x.speicherplatz!.stand()) : null;
        // Eingebaute Werkzeuge (#1189): `?neu` prüft erneut (Knopf „Erneut prüfen“ im Systemzustand).
        const werkzeuge = await sicher(() => ocr().werkzeugeLaden(a.query.neu !== undefined));
        // Dokumentwerkzeuge getrennt und begrenzt (#1354): Benutzer und Grenzen, gemessen (dms status, Probe im Image).
        const abschirmung = await sicher(() => werkzeugAbschirmung());
        return ok({
          ...(await uebersicht(
            system,
            x.betrieb?.kurz(),
            await unbestaetigtesGateway(k.dienst.kurzzustand),
            x.wartung?.stand.stufe ?? null,
          )),
          ordner: sp?.ordner ?? null,
          werkzeuge,
          abschirmung,
        });
      },
    },
  ];
}

export function werkbankEinstellungenRouten(k: RoutenKontext): Route[] {
  const { dienst, region, sprachen, regionStand } = k;
  return [
    // Region (#726): Land, Bundesland, Zeitzone an einer Stelle; Vorschau der Feiertage des laufenden Jahres.
    { methode: 'GET', pfad: '/api/werkbank/region', zugang: 'admin', handler: async () => ok(await regionStand(await region().lies())) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/region',
      zugang: 'admin',
      handler: async (a) => ok(await regionStand(await region().speichere(a.body, await dienst.kern.repo.listePakete()))),
    },
    { methode: 'GET', pfad: '/api/region', zugang: 'angemeldet', handler: async () => ok(await region().lies()) },
    // Merkmale der Ablage (#1032) für alle Angemeldeten (Apps mit Formularen, GET /api/v1/merkmale).
    { methode: 'GET', pfad: '/api/merkmale', zugang: 'angemeldet', handler: async () => ok(await dienst.werkbank.merkmale()) },
    // Papierkorb und Export (#1196, #1197; seit #1603 im Papierkorb bzw. unter Benutzer): Aufbewahrung und „Benutzer dürfen ihre eigenen Daten
    // exportieren“; gespeichert wird über die bisherigen Wege (PUT …/papierkorb/einstellungen, …/export/persoenlich).
    {
      methode: 'GET',
      pfad: '/api/werkbank/daten',
      zugang: 'admin',
      handler: async (a) =>
        ok({
          tage: await dienst.kern.papierkorbTage(),
          historieTage: await dienst.mappenHistorie.historieTage(),
          // Für die Rückfrage beim Ausschalten (0 Tage leert den Papierkorb).
          imPapierkorb:
            (await dienst.papierkorbVerwaltung.papierkorb(ich(a), true)).length +
            (await dienst.papierkorbVerwaltung.papierkorbDokumente(ich(a), true)).length,
          persoenlich: await dienst.auskunftZustellen.persoenlicherExportErlaubt(),
        }),
    },
    // Sprachen (#729): Werkbank → Sprache und Region.
    { methode: 'GET', pfad: '/api/werkbank/sprachen', zugang: 'admin', handler: async () => ok(await sprachen().stand()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/sprachen',
      zugang: 'admin',
      handler: async (a) => {
        await sprachen().speichere(a.body);
        return ok(await sprachen().stand());
      },
    },
    // Inhalte übersetzen (#732): an/aus für alle, Paket, Bestätigung des Datenabflusses bei Paketen mit Netz.
    { methode: 'GET', pfad: '/api/werkbank/uebersetzen', zugang: 'admin', handler: async () => ok(await dienst.uebersetzung.stand()) },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/uebersetzen',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.uebersetzung.setze(a.body)),
    },
    // Tägliche Zusammenfassung und „Favoriten benachrichtigen“ stellt man seit #1001 nur in der Automatisierung ein.
    // Aufgaben ohne Empfänger gehen an einen Alltags-Benutzer (#719).
    {
      methode: 'GET',
      pfad: '/api/werkbank/aufgaben-empfaenger',
      zugang: 'admin',
      handler: async () => ok(await dienst.ohneEmpfaenger.alltagsEmpfaenger()),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/aufgaben-empfaenger',
      zugang: 'admin',
      handler: async (a) => ok(await dienst.ohneEmpfaenger.setzeAufgabenEmpfaenger(a.body, ich(a).id)),
    },
  ];
}
