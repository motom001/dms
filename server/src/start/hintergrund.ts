/**
 * Start (#1278, aus `ablago.ts`): Texterkennung, Leistungen (#1569), Paket-Läufer und die wiederkehrenden Läufe des Leiters; die anderen
 * Prozesse fragen den Stand des Läufers ab.
 */
import { wiederkehrend } from '../zeitplan/streuung';
import type { Paketlaeufer } from '../laeufer/verwaltung';
import type { Fernlaeufer } from '../laeufer/fern';
import type { Notfallzugang } from '../notfall/notfall';
import type { Verwaltung } from '../werkbank/verwaltung';
import type { vorbereiten } from './vorbereiten';
import type { richteDokumenteEin } from './dokumente';
import type { verbindeDatenbank } from './datenbank';
import type { richteSicherungEin } from './sicherung';
import type { richteBetriebEin } from './betrieb';
import type { richteEingangEin } from './eingang';
import type { richteZugaengeEin } from './zugaenge';
import type { baueDienst } from './dienst';
import type { teileArbeitAuf } from './aufteilung';
import { laufeErste } from '../sicherung/erste-sicherung';
import { DateienPruefplan } from '../werkbank/dateien-pruefplan';
import { debugAbgleich } from '../protokoll/debugmodus';
import { ortszeit } from '../sicherung/sicherung-hilfen';

/** Was starteHintergrund von früher braucht. */
type Bisher = Pick<Awaited<ReturnType<typeof vorbereiten>>, 'leiter' | 'log'> &
  Pick<Awaited<ReturnType<typeof richteDokumenteEin>>, 'texterkennung'> &
  Pick<Awaited<ReturnType<typeof verbindeDatenbank>>, 'lebt' | 'nurEiner' | 'zustandDb'> &
  Pick<Awaited<ReturnType<typeof richteSicherungEin>>, 'sicherung' | 'wiederherstellung'> &
  Pick<Awaited<ReturnType<typeof richteBetriebEin>>, 'speicherplatz'> &
  Pick<Awaited<ReturnType<typeof richteEingangEin>>, 'eingangsordner'> &
  Pick<Awaited<ReturnType<typeof richteZugaengeEin>>, 'postfaecher'> &
  Pick<Awaited<ReturnType<typeof baueDienst>>, 'wartung' | 'dienst'> &
  Pick<Awaited<ReturnType<typeof teileArbeitAuf>>, 'aufteilung'> & {
    laeufer: Paketlaeufer | Fernlaeufer;
    notfall: Notfallzugang;
    verwaltung: Verwaltung;
  };

/**
 * „Alle Dateien prüfen“ nach Zeitplan (#1316): gedrosselt, nicht neben Sicherung, Wiederherstellung oder Wartung; ein
 * angefangener Lauf setzt nach einem Neustart fort. Nur im Leiter.
 */
function starteDateienPruefplan(b: Pick<Bisher, 'dienst' | 'wartung' | 'wiederherstellung' | 'sicherung' | 'nurEiner' | 'log'>) {
  const { dienst, wartung, wiederherstellung, sicherung, nurEiner, log } = b;
  if (!dienst.kern.einstellungen) return;
  const pruefplan = new DateienPruefplan({
    einstellungen: dienst.kern.einstellungen,
    pruefe: (von, opt) => dienst.mappenArchiv.pruefeDateien(von, opt),
    auftragLaeuft: async () => (await dienst.auftraege.stand())?.status === 'laeuft',
    beschaeftigt: () => wartung.aktiv || wiederherstellung.laeuft() || sicherung.laeuft(),
    sicherungsUhrzeit: async () => {
      const p = await sicherung.plan();
      return p.aktiv ? p.uhrzeit : null;
    },
    ortszeit: () => ortszeit(new Date()),
  });
  wiederkehrend(
    'dateien-pruefen',
    60_000,
    () =>
      void nurEiner('dateien-pruefen', () => pruefplan.tick()).catch((e) =>
        log.warn('Zeitplan für „Alle Dateien prüfen“ gestört', { fehler: (e as Error).message }),
      ),
  );
}

/**
 * Zum Nachsehen (#1854): nachts (Stunde 3, Ortszeit) Einträge entfernen, deren Mappe oder Post es weder in der Ablage
 * noch im Papierkorb gibt. Der Takt ist stündlich, also läuft es einmal in dieser Stunde. Nur im Leiter.
 */
function starteNachsehenAufraeumen(b: Pick<Bisher, 'dienst' | 'wartung' | 'wiederherstellung' | 'nurEiner' | 'log'>) {
  const { dienst, wartung, wiederherstellung, nurEiner, log } = b;
  wiederkehrend('nachsehen-aufraeumen', 60 * 60_000, () => {
    if (wartung.aktiv || wiederherstellung.laeuft() || !ortszeit(new Date()).uhr.startsWith('03:')) return;
    void nurEiner('nachsehen-aufraeumen', () => dienst.nachsehen.raeumeVerwaisteAuf()).catch((e) =>
      log.warn('Zum Nachsehen: verwaiste Einträge nicht aufgeräumt', { fehler: (e as Error).message }),
    );
  });
}

/** Erkannte Sprachen (#2346): einmalig nach dem Update am vorhandenen Text neu prüfen; danach nur ein Blick in die Einstellung. */
function starteSprachenNachlauf(b: Pick<Bisher, 'dienst' | 'wartung' | 'wiederherstellung' | 'nurEiner' | 'log'>) {
  const { dienst, wartung, wiederherstellung, nurEiner, log } = b;
  wiederkehrend('sprachen-nachlauf', 10 * 60_000, () => {
    if (wartung.aktiv || wiederherstellung.laeuft()) return;
    void nurEiner('sprachen-nachlauf', () => dienst.volltexte.sprachenNachlauf()).catch((e) =>
      log.warn('Erkannte Sprachen des Bestands nicht geprüft', { fehler: (e as Error).message }),
    );
    // Schlechter Text vom Scanner (#2335): ebenso einmalig, sobald ein Paket für die Texterkennung da ist.
    void nurEiner('scantext-nachlauf', () => dienst.volltexte.scantextNachlauf()).catch((e) =>
      log.warn('Text vom Scanner nicht geprüft', { fehler: (e as Error).message }),
    );
  });
}

/**
 * Vorberechnete Erkennung auffrischen (#2348): Nach einer geänderten Einstellung, einem Paket oder einem Update gilt sie
 * nicht mehr. Wartende Post rechnet Ablago dann Brief für Brief neu, mit Pausen und ohne KI-Dienst. Nur im Leiter.
 */
function starteAuffrischen(b: Pick<Bisher, 'dienst' | 'wartung' | 'wiederherstellung' | 'nurEiner' | 'log'>) {
  const { dienst, wartung, wiederherstellung, nurEiner, log } = b;
  const ruht = () => wartung.aktiv || wiederherstellung.laeuft();
  const { erkennung } = dienst;
  // Dauert ein Stapel länger als der Takt, wartet der nächste Lauf nicht dahinter, sondern fällt aus.
  let laeuft = false;
  wiederkehrend('erkennung-auffrischen', 60_000, () => {
    if (ruht() || laeuft) return;
    laeuft = true;
    void nurEiner('erkennung-auffrischen', async () => {
      const n = await erkennung.vorberechnung.frischeAuf(() => erkennung.nachzubearbeiten(), { abbrechen: ruht });
      if (n) log.info('Vorberechnete Erkennung aufgefrischt', { post: n });
    })
      .catch((e) => log.warn('Vorberechnete Erkennung nicht aufgefrischt', { fehler: (e as Error).message }))
      .finally(() => {
        laeuft = false;
      });
  });
}

/**
 * Debug-Modus (#1528): in jedem Prozess mit der Datenbank abgleichen – gleich und dann jede Minute. Bis hierher galt
 * die Stufe aus ABLAGO_LOG_LEVEL, damit Fehler beim Start vollständig im Protokoll stehen.
 */
async function gleicheDebugModusAb({ dienst, log }: Pick<Bisher, 'dienst' | 'log'>) {
  if (!dienst.kern.einstellungen) return;
  const e = dienst.kern.einstellungen;
  const abgleich = () => debugAbgleich(e).catch((x) => log.warn('Debug-Modus nicht abgeglichen', { fehler: (x as Error).message }));
  await abgleich();
  wiederkehrend('debug-modus', 60_000, () => void abgleich());
}

/** Wörterverzeichnis der Suche (#575): neue Wörter aus dem Eingang übernehmen – entkoppelt von Mappen und Texterkennung. */
function starteWoerterverzeichnis({ dienst, wiederherstellung, log }: Pick<Bisher, 'dienst' | 'wiederherstellung' | 'log'>) {
  let woerterFehler = '';
  setInterval(() => {
    if (wiederherstellung.laeuft()) return;
    void dienst.suche.woerterEinarbeiten().then(
      () => {
        woerterFehler = '';
      },
      (e) => {
        // Nur einmal je Fehlerbild melden, nicht alle fünf Sekunden.
        if ((e as Error).message !== woerterFehler)
          log.warn('Wörterverzeichnis: neue Wörter nicht übernommen', { fehler: (e as Error).message });
        woerterFehler = (e as Error).message;
      },
    );
  }, 5000).unref();
}

/** Was Dienste der Routen von selbst tun wollen (#2639): nur im Leiter, unter Sperre, nicht während Wartung. */
export function taktDesLeiters(b: Pick<Bisher, 'leiter' | 'wartung' | 'wiederherstellung' | 'nurEiner' | 'log'>) {
  return (name: string, ms: number, f: () => Promise<unknown>): void => {
    if (!b.leiter) return;
    wiederkehrend(name, ms, () => {
      if (b.wartung.aktiv || b.wiederherstellung.laeuft()) return;
      void b.nurEiner(name, f).catch((e) => b.log.warn('Wiederkehrender Lauf gestört', { lauf: name, fehler: (e as Error).message }));
    });
  };
}

/** Hintergrund und wiederkehrende Läufe. */
export async function starteHintergrund(bisher: Bisher) {
  const {
    leiter,
    texterkennung,
    lebt,
    laeufer,
    log,
    nurEiner,
    notfall,
    sicherung,
    speicherplatz,
    eingangsordner,
    postfaecher,
    wartung,
    wiederherstellung,
    dienst,
    verwaltung,
    zustandDb,
    aufteilung,
  } = bisher;
  await gleicheDebugModusAb(bisher);
  // Leistungen (#1569): in jedem Prozess (Sperre in der Datenbank); Laufendes zurückstellen nur der Leiter, und nur allein.
  await dienst.leistungen.start({ zurueckstellen: leiter && lebt.allein });
  if (leiter) {
    // Paket-Update (#1658): Werte entfallener Felder weiter übertragen, wo ein Neustart sie unterbrochen hat.
    void dienst.updateWerte.anstossen();
    await texterkennung.start({ zurueckstellen: lebt.allein });
    await laeufer.start().catch((e: unknown) => log.error('Paket-Läufer startet nicht', { fehler: (e as Error).message }));
    // RESCUE-Datei (#108): Sie liegt neben der Schlüsseldatei, also für alle Prozesse dieselbe – prüfen nur unter Sperre.
    const notfallLauf = () =>
      void nurEiner('notfall-datei', () => notfall.pruefe()).catch((e) =>
        log.error('Notfallzugang prüfen fehlgeschlagen', { fehler: (e as Error).message }),
      );
    notfallLauf();
    wiederkehrend('notfall-datei', 30_000, notfallLauf);
    sicherung.start();
    speicherplatz.start();
    await eingangsordner.start();
    postfaecher.start();
    // Technische Aufgaben des Admin-Kontos (#719): alle 5 Minuten prüfen, höchstens einmal am Tag gebündelt mailen.
    // Vorher die Aufgaben bei Personen ohne Leserecht abgleichen (#798: Rechte geändert, Erwähnungen, Fristen …).
    wiederkehrend('verwaltung', 5 * 60 * 1000, () => {
      if (wartung.aktiv || wiederherstellung.laeuft()) return;
      void nurEiner('verwaltung', async () => {
        await dienst.ohneLeserecht
          .faelleAbgleichen()
          .catch((e) => log.warn('Aufgaben ohne Leserecht nicht abgeglichen', { fehler: (e as Error).message }));
        await verwaltung.tick();
      }).catch((e) => log.error('Technische Aufgaben prüfen fehlgeschlagen', { fehler: (e as Error).message }));
    });
    starteWoerterverzeichnis({ dienst, wiederherstellung, log });
    // Erste Sicherung samt Probe nach der Einrichtung (#1509), falls ein anderer Prozess sie vorgemerkt hat; sonst die Probe.
    wiederkehrend(
      'probe',
      60_000,
      () =>
        void nurEiner('probe', async () => {
          const frei = !wartung.aktiv && !wiederherstellung.laeuft() && !sicherung.laeuft();
          if (frei && (await laufeErste(sicherung, wiederherstellung))) return;
          await wiederherstellung.tick();
        }).catch((e) => log.error('Zeitplan der Probe gestört', { fehler: (e as Error).message })),
    );
    starteDateienPruefplan({ dienst, wartung, wiederherstellung, sicherung, nurEiner, log });
    // Notfallkontakte (#812): Info-Mails, die auf den E-Mail-Versand gewartet haben – sobald er eingerichtet ist.
    wiederkehrend('notfallkontakte', 5 * 60_000, () => {
      if (wartung.aktiv || wiederherstellung.laeuft()) return;
      void nurEiner('notfallkontakte', () => dienst.notfallkontakte.zustellen()).catch((e) =>
        log.warn('Info-Mails an Notfallkontakte nicht verschickt', { fehler: (e as Error).message }),
      );
    });
    // Vorschaubilder aus der Archivfassung für den Bestand (#1216): Dateien mit Archivfassung ohne Bild nachholen – mit
    // Nachrang in der Warteschlange der Vorschaubilder (Pause vor jedem Bild), je Lauf ein Stapel; nur ein Prozess zugleich.
    wiederkehrend('vorschau-archiv', 10 * 60_000, () => {
      if (wartung.aktiv || wiederherstellung.laeuft()) return;
      void nurEiner('vorschau-archiv', () => dienst.dokumentArchiv.vorschauNachlauf()).catch((e) =>
        log.warn('Vorschaubilder aus Archivfassungen nicht nachgeholt', { fehler: (e as Error).message }),
      );
    });
    // Schriften (#1329): einmalig nach dem Update Archivfassungen und Vorschaubilder von PDFs mit nicht eingebetteten
    // Schriften neu erzeugen – gedrosselt, je Lauf ein kleiner Stapel; danach nur noch ein Blick in die Einstellung.
    // Ist das fertig, folgen einmalig PDFs mit zu breiten Ersatzschriften (#1697).
    wiederkehrend('schrift-nachlauf', 10 * 60_000, () => {
      if (wartung.aktiv || wiederherstellung.laeuft()) return;
      void nurEiner(
        'schrift-nachlauf',
        async () => (await dienst.dokumentArchiv.schriftNachlauf()) ?? (await dienst.dokumentArchiv.breitenNachlauf()),
      ).catch((e) => log.warn('PDFs mit nicht eingebetteten Schriften nicht neu erzeugt', { fehler: (e as Error).message }));
    });
    starteSprachenNachlauf({ dienst, wartung, wiederherstellung, nurEiner, log });
    starteNachsehenAufraeumen({ dienst, wartung, wiederherstellung, nurEiner, log });
    starteAuffrischen({ dienst, wartung, wiederherstellung, nurEiner, log });
    // Abgelaufenes aus dem Kurzzustand (#744) wegräumen – Fehlversuche, Tickets, Merker.
    wiederkehrend(
      'kurzzustand',
      10 * 60_000,
      () =>
        void nurEiner('kurzzustand', () => zustandDb.raeumeAuf()).catch((e) =>
          log.warn('Kurzzustand nicht aufgeräumt', { fehler: (e as Error).message }),
        ),
    );
  } else {
    await laeufer.start().catch((e: unknown) => log.warn('Stand des Paket-Läufers nicht abgefragt', { fehler: (e as Error).message }));
    await aufteilung.start();
  }
  return {};
}
