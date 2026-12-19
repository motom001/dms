/**
 * Sicherung (#960: aus routen.ts): Wiederherstellen, Probe, Sicherungen, Kopie außer Haus, Notfallblatt und Verschlüsselung.
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { ok, leer, b, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Anfrage, Route } from '../http/routen-typen';
import { abruf } from '../http/teilabruf';
import { STUECK_MAX } from '../grundlagen/grenzen';

export function sicherungRouten(k: RoutenKontext): Route[] {
  return [...wiederherstellenRouten(k), ...hochladenRouten(k), ...sicherungenRouten(k), ...sicherungDateiRouten(k), ...ausserHausRouten(k)];
}

/** Wer im Protokoll als Absender eines Hochladens steht (#2270): der Administrator oder die Einrichtung. */
const hochladenVon = (a: Anfrage) => a.benutzer?.email ?? t('meldungen.wiederherstellung.einrichtung-frisches-system');

/** Sicherung im Browser hochladen (#2270): in Stücken bis 8 MB in den Sicherungsordner – wer wiederherstellen darf. */
function hochladenRouten(k: RoutenKontext): Route[] {
  const { sicherung, wh, darfWiederherstellen } = k;
  const pruefe = (a: Anfrage) => wh().pruefeHochladen(darfWiederherstellen(a) && !!a.verwaltungsmodus, a.einrichtungscode);
  return [
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/hochladen',
      zugang: 'offen',
      handler: async (a) => {
        await pruefe(a);
        return ok(await sicherung().hochladen.beginne(b(a).datei, b(a).groesse, hochladenVon(a)));
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/wiederherstellung/hochladen/:datei',
      zugang: 'offen',
      roh: STUECK_MAX,
      handler: async (a) => {
        await pruefe(a);
        return ok(await sicherung().hochladen.nimm(a.params.datei, a.query.versatz, a.body, a.kopf?.('x-dms-sha256')));
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/hochladen/:datei/fertig',
      zugang: 'offen',
      handler: async (a) => {
        await pruefe(a);
        return ok(await sicherung().hochladen.schliesseAb(a.params.datei, hochladenVon(a)));
      },
    },
    {
      methode: 'DELETE',
      pfad: '/api/wiederherstellung/hochladen/:datei',
      zugang: 'offen',
      handler: async (a) => {
        await pruefe(a);
        await sicherung().hochladen.verwirf(a.params.datei);
        return leer;
      },
    },
  ];
}

/** Wiederherstellen (#107) und Probe-Wiederherstellung (#109). */
function wiederherstellenRouten(k: RoutenKontext): Route[] {
  const { konten, x, sicherung, wh, whStand, darfWiederherstellen } = k;
  return [
    /* ---------- Wiederherstellen (#107): frisches System ohne Anmeldung, sonst Admin im Wartungsmodus ---------- */
    // Stand der Läufe (#1341): `laufStand()` fragt bei mehreren Prozessen den Leiter – aus jedem Prozess derselbe Stand.
    { methode: 'GET', pfad: '/api/wiederherstellung/status', zugang: 'offen', handler: async () => ok(await whStand({ frisch: true })) },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/abschluss-gesehen',
      zugang: 'offen',
      handler: async () => {
        if (x.sicherung && !x.wiederherstellung?.laeuft()) await x.sicherung.einstellungen.schreibe('wiederherstellung_abschluss', null);
        return leer;
      },
    },
    {
      methode: 'GET',
      pfad: '/api/wiederherstellung/sicherungen',
      zugang: 'offen',
      handler: async (a) => {
        const art = await wh().pruefeZugang(darfWiederherstellen(a), a.einrichtungscode);
        return ok({
          art,
          ordner: sicherung().ordner,
          // #1721: auch Sicherungen in einer ZIP daneben – mit Namen der ZIP oder dem Grund, warum sie sich nicht einspielen lässt.
          liste: (await sicherung().listeZumWiederherstellen()).map((e) => ({
            name: e.name,
            bytes: e.bytes,
            meta: e.meta,
            ...(e.schlank ? { schlank: e.schlank } : {}),
            ...(e.huelle ? { huelle: { zip: e.huelle.zip, ...(e.huelle.problem ? { problem: e.huelle.problem } : {}) } } : {}),
          })),
        });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/abgleich',
      zugang: 'offen',
      handler: async (a) => {
        const art = await wh().pruefeZugang(darfWiederherstellen(a), a.einrichtungscode);
        const abgleich = await wh().abgleich(
          String(b(a).name ?? ''),
          typeof b(a).schluessel === 'string' ? (b(a).schluessel as string) : undefined,
        );
        // #1530: Sicherung des jetzigen Stands davor – geschätzte Größe und ob der Platz voraussichtlich reicht.
        return ok({ ...abgleich, vorher: art === 'laufend' ? await sicherung().platzFuerNaechste() : null });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/wiederherstellung/start',
      zugang: 'offen',
      handler: async (a) => {
        // Wiederherstellen ist eine heikle Handlung (#819): im laufenden System nur mit frischer Anmeldung.
        const admin = darfWiederherstellen(a);
        if (admin && !a.konsole && !konten.istFrisch(a.sitzungsDaten))
          throw new Fachfehler(403, t('konten.verwaltung.fehler.frisch'), { frisch: true, handlung: 'wiederherstellen' });
        return ok(await wh().starte(b(a), admin ? a.benutzer! : null, a.einrichtungscode));
      },
    },
    // Probe-Wiederherstellung (#109)
    {
      methode: 'POST',
      pfad: '/api/werkbank/sicherung/probe',
      zugang: 'admin',
      handler: async (a) => ok((await wh().starteProbe(typeof b(a).name === 'string' ? (b(a).name as string) : null, ich(a).email)).lauf),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/sicherung/probe',
      zugang: 'admin',
      handler: async () => ok((await x.wiederherstellung?.laufStand()) ?? null),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/sicherung/probe-plan',
      zugang: 'admin',
      handler: async (a) => ok(await sicherung().speichereProbePlan(a.body, ich(a).email)),
    },
  ];
}

/** Sicherungen (#103–#105): Übersicht, Lauf, Plan und Prüfen. */
function sicherungenRouten(k: RoutenKontext): Route[] {
  const { x, sicherung } = k;
  return [
    /* ---------- Sicherung (#103–#105) und Notfallblatt (#106) ---------- */
    {
      methode: 'GET',
      pfad: '/api/werkbank/sicherung',
      zugang: 'admin',
      handler: async (a) => {
        const s = sicherung();
        const liste = await s.liste();
        // Entfernte Sicherungen (#976): eigene Merkliste und die Listen der Ziele; ?ziele=neu fragt die Ziele gleich neu.
        const entfernt = await s.entfernt
          .stand(
            liste.map((e) => e.name),
            a.query.ziele === 'neu',
          )
          .catch(() => null);
        return ok({
          lauf: await s.laufStand(),
          liste,
          entfernt,
          plan: await s.plan(),
          speicher: await s.speicher(),
          zustand: await s.zustand(),
          probe: (await x.wiederherstellung?.laufStand()) ?? null,
        });
      },
    },
    { methode: 'GET', pfad: '/api/werkbank/sicherung/lauf', zugang: 'admin', handler: async () => ok(await sicherung().laufStand()) },
    {
      methode: 'POST',
      pfad: '/api/werkbank/sicherung/jetzt',
      zugang: 'admin',
      handler: async (a) => ok((await sicherung().starte('manuell', ich(a).email, { wozu: b(a).wozu })).lauf),
    },
    // „Wozu?“ nachträglich ändern (#1529).
    {
      methode: 'PUT',
      pfad: '/api/werkbank/sicherung/:name/wozu',
      zugang: 'admin',
      handler: async (a) => ok({ wozu: await sicherung().setzeWozu(a.params.name, b(a).wozu, ich(a).email) }),
    },
    // „Aus der Liste nehmen“ und „Wieder zeigen“ (#1320): nur Sicherungen, die es nur noch außer Haus gibt; am Ziel bleibt alles.
    {
      methode: 'POST',
      pfad: '/api/werkbank/sicherung/ausblenden',
      zugang: 'admin',
      handler: async (a) => {
        const lokal = (await sicherung().liste()).map((e) => e.name);
        return ok({ namen: await sicherung().entfernt.ausblenden(b(a).namen, lokal, ich(a).email) });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/sicherung/:name/einblenden',
      zugang: 'admin',
      handler: async (a) => {
        await sicherung().entfernt.einblenden(a.params.name, ich(a).email);
        return leer;
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/sicherung/plan',
      zugang: 'admin',
      handler: async (a) => ok(await sicherung().speicherePlan(a.body, ich(a).email)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/sicherung/:name/pruefen',
      zugang: 'admin',
      handler: async (a) => ok(await sicherung().pruefe(a.params.name, ich(a).email)),
    },
  ];
}

/** Eine Sicherung herunterladen, zurückholen und löschen (#975, #976). */
function sicherungDateiRouten(k: RoutenKontext): Route[] {
  const { sicherung } = k;
  return [
    // Herunterladen (#975): die verschlüsselte Datei unverändert, als Strom mit Weiterlesen (Range). Heikle Handlung
    // „sicherung“ (frische Anmeldung, verwaltungsbereiche.ts), Bereich „Sicherung“. Ohne HEAD: Jeder Abruf steht im Protokoll.
    // Seit #1721 in einer selbsterklärenden ZIP (mit LIESMICH.txt und angaben.json), wenn die Metadaten daneben liegen.
    {
      methode: 'GET',
      pfad: '/api/werkbank/sicherung/:name/datei',
      zugang: 'admin',
      ohneHead: true,
      handler: async (a) => {
        const d = await sicherung().datei(a.params.name);
        const { antwort, bereich } = await abruf(d, (n) => a.kopf?.(n));
        if (antwort.datei) sicherung().merkeHerunterladen(d.name, ich(a).email, bereich, antwort.datei.groesse);
        return antwort;
      },
    },
    // Die Metadaten daneben (#975): ohne sie lässt sich die Sicherung auf einem neuen Gerät nicht einspielen. Kein Schlüssel darin.
    {
      methode: 'GET',
      pfad: '/api/werkbank/sicherung/:name/metadaten',
      zugang: 'admin',
      handler: async (a) => {
        const m = await sicherung().metadatenDatei(a.params.name);
        return {
          datei: {
            inhalt: m.inhalt,
            name: m.dateiname,
            mime: 'application/json',
            anzeigen: false,
            groesse: m.inhalt.length,
            koepfe: { 'cache-control': 'no-store' },
          },
        };
      },
    },
    // Entfernte Sicherung zurückholen (#976): heikel wie Herunterladen; danach liegt sie lokal (Herunterladen, Prüfen, Wiederherstellen).
    {
      methode: 'POST',
      pfad: '/api/werkbank/sicherung/:name/holen',
      zugang: 'admin',
      handler: async (a) => ok(await sicherung().entfernt.hole(a.params.name, b(a).paket, ich(a).email)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/sicherung/:name',
      zugang: 'admin',
      handler: async (a) => {
        await sicherung().loesche(a.params.name, ich(a).email);
        return leer;
      },
    },
  ];
}

/** Sicherung außer Haus (#585, #976), Notfallblatt (#106) und Verschlüsselung (#47). */
function ausserHausRouten(k: RoutenKontext): Route[] {
  const { dienst, x, tresor, sicherung, sicherungsPaket, notfallblattDatei } = k;
  return [
    // Sicherung außer Haus (#585): nur Pakete mit dms:sicherung-lesen, nur die Sicherungen aus ihrem Ereignis sicherung.fertig –
    // die verschlüsselte Datei in Stücken, schlanke Metadaten und die Rückmeldung. Nie Schlüssel, nie andere Dateien.
    {
      methode: 'GET',
      pfad: '/api/sicherungen/:name',
      zugang: 'angemeldet',
      handler: async (a) => ok(await sicherung().externMeta(await sicherungsPaket(a), a.params.name)),
    },
    {
      methode: 'GET',
      pfad: '/api/sicherungen/:name/datei',
      zugang: 'angemeldet',
      handler: async (a) => {
        const s = await sicherung().externStueck(await sicherungsPaket(a), a.params.name, a.query.versatz, a.query.laenge);
        return {
          datei: {
            inhalt: s.inhalt,
            name: `${a.params.name}.dms-sicherung`,
            mime: 'application/octet-stream',
            anzeigen: false,
            groesse: s.inhalt.length,
            koepfe: { 'x-dms-groesse': String(s.groesse), 'cache-control': 'no-store' },
          },
        };
      },
    },
    // Zurückholen (#976): Pakete mit dms:sicherung-holen liefern die angeforderte Sicherung in Stücken (höchstens 8 MB, roh).
    {
      methode: 'PUT',
      pfad: '/api/sicherungen/:name/holen',
      zugang: 'angemeldet',
      roh: STUECK_MAX,
      handler: async (a) =>
        ok(await sicherung().entfernt.nimmStueck(await sicherungsPaket(a, 'dms:sicherung-holen'), a.params.name, a.query.versatz, a.body)),
    },
    {
      methode: 'PUT',
      pfad: '/api/sicherungen/:name/extern',
      zugang: 'angemeldet',
      handler: async (a) => ok(await sicherung().externRueckmeldung(await sicherungsPaket(a), a.params.name, a.body)),
    },
    { methode: 'GET', pfad: '/api/werkbank/notfallblatt', zugang: 'admin', handler: async (a) => notfallblattDatei(ich(a).email) },

    {
      methode: 'GET',
      pfad: '/api/werkbank/tresor',
      zugang: 'admin',
      handler: async () => {
        const blatt = x.sicherung ? await x.sicherung.notfallblatt() : null;
        // Notfallkontakte (#812) seit dem letzten Blatt geändert: „Notfallblatt neu ausdrucken“.
        return ok({
          ...(await tresor().status()),
          notfallblatt: blatt ? { ...blatt, kontakteGeaendert: await dienst.notfallkontakte.blattVeraltet(blatt.am) } : null,
        });
      },
    },
    { methode: 'POST', pfad: '/api/werkbank/tresor/erzeugen', zugang: 'admin', handler: async () => ok(await tresor().erzeuge()) },
    // Schlüssel wechseln (#47): nur mit Bestätigung; danach neues Notfallblatt und neue Sicherung.
    {
      methode: 'POST',
      pfad: '/api/werkbank/tresor/wechseln',
      zugang: 'admin',
      handler: async (a) => {
        if (b(a).bestaetigt !== true) throw new Fachfehler(400, t('meldungen.routen.bitte-den-wechsel-bestaetigen'));
        if (x.sicherung?.laeuft()) throw new Fachfehler(409, t('meldungen.routen.gerade-laeuft-eine-sicherung'));
        const w = await dienst.schluesselWechseln(ich(a).email);
        const alte = x.sicherung
          ? (await x.sicherung.liste()).filter((s) => s.meta && s.meta.verschluesselung.fingerabdruck !== w.neu).length
          : 0;
        return ok({
          ...w,
          alteSicherungen: alte,
          ...(await tresor().status()),
          notfallblatt: x.sicherung ? await x.sicherung.notfallblatt() : null,
        });
      },
    },
  ];
}
