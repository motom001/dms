import { SETUP_SKIPPED, type SetupRunStatus, type SetupStage } from '@basis-app/ui';
import { ApiFehler, setzeEinrichtungscode } from '../api/anfrage';
import { betriebApi } from '../api/betrieb';
import { einrichtungApi } from '../api/einrichtung';
import { kontoApi } from '../api/konto';
import { paketeApi } from '../api/pakete';
import { werkbankApi } from '../api/werkbank';
import { t } from '../sprache';
import { vorlageZurNutzung, type Sammelschritt } from '../../../shared/src/einrichtungsplan';
import { regionspaketId } from '../../../shared/src/pakete';
import { sprache } from '../../../shared/src/sprache';
import { DEMODATEN_START } from '../../../shared/src/demodaten-release';
import { darfUnbestaetigt, mitBeispielablage, type Abschlussstand, type Antworten, type Geheim } from './sammlung';

/**
 * „Jetzt einrichten“ (#804): die Stufen, die aus den gesammelten Antworten etwas anlegen. Reihenfolge, Fortschritt und „Erneut
 * versuchen“ führt `SetupFlow` aus `@basis-app/ui`; jede Stufe prüft vorher selbst, ob es schon da ist, damit nichts
 * doppelt entsteht. Danach Schlüssel und Notfallblatt auf der Abschlussseite.
 */

export type Stufe =
  | 'ablage'
  | 'schluessel'
  | 'adresse'
  | 'region'
  | 'hilfe'
  | 'nutzung'
  | 'darf'
  | 'mail'
  | 'notfallkontakte'
  | 'pakete'
  | 'organisation'
  | 'beispielablage';

/** Was die Stufen vom Stand lesen und dort ablegen (stand.ts). */
interface Zugriff {
  antworten(): Antworten;
  geheim(): Readonly<Geheim>;
  setzeGeheim(x: Partial<Geheim>): void;
  setzeAbschluss(x: Partial<Abschlussstand>): void;
}

/** Ohne Paket-Version: „texterkennung@1.2.0“ → „texterkennung“. */
const ohneVersion = (id: string) => id.split('@')[0];

type Stufen = ReadonlyArray<SetupStage<Sammelschritt, Stufe>>;

/** Ablage, Schlüssel und die Einstellungen von Ablago selbst. */
const grundstufen = (z: Zugriff): Stufen => [
  {
    id: 'ablage',
    steps: ['konto', 'ablage'],
    async run() {
      const s = z.antworten().sammlung;
      // Am PC (#2484) gibt es Ablage und Konto schon, ohne Passwort: nur die Namen.
      if (z.antworten().technisch?.pc) {
        await einrichtungApi.einrichtungAmPc({ mandant: s.ablage.trim(), name: s.konto.name.trim(), sprache: sprache() });
        return;
      }
      if (!z.geheim().konto) throw new Error(t('einrichtung.lauf.passwort.neu'));
      try {
        await kontoApi.einrichten({
          mandant: s.ablage.trim(),
          name: s.konto.name.trim(),
          email: s.konto.email.trim(),
          passwort: z.geheim().konto,
          // „Nur ein Passwort“ (#1963) mit Kennworthinweis; sonst wie bisher mit E-Mail-Adresse.
          ...(s.konto.schutzart === 'passwort' ? { schutzart: 'passwort' as const, hinweis: s.konto.hinweis?.trim() ?? '' } : {}),
          sprache: sprache(),
        });
      } catch (e) {
        // Schon angelegt (etwa Antwort verloren) und angemeldet: dann gilt die Stufe als erledigt.
        if (!(
          e instanceof ApiFehler &&
          e.status === 409 &&
          (await einrichtungApi.einrichtungStand().then(
            () => true,
            () => false,
          ))
        ))
          throw e;
      }
      setzeEinrichtungscode(null);
      z.setzeGeheim({ konto: '' });
    },
  },
  {
    id: 'schluessel',
    async run() {
      const st = await betriebApi.tresor();
      if (st.zustand === 'vorhanden') return;
      if (st.zustand !== 'fehlt') throw new Error(t('einrichtung.lauf.schluessel.zustand'));
      await betriebApi.tresorErzeugen();
    },
  },
  {
    id: 'adresse',
    steps: ['optional'],
    async run() {
      const a = z.antworten().sammlung.optional.adresse.trim();
      if (!a) return SETUP_SKIPPED;
      await betriebApi.adresseSpeichern(a);
    },
  },
  {
    id: 'region',
    steps: ['optional'],
    async run() {
      const { bundesland, land } = z.antworten().sammlung.optional;
      if (!bundesland && !land) return SETUP_SKIPPED;
      // Vor den Paketen (#2446): Der Server nimmt beim Installieren die Teile für dieses Land mit.
      // Die Region eines anderen Landes kennt er erst mit dem Regionspaket, siehe `pakete`.
      await werkbankApi.regionSetzen(land ? { land } : { bundesland });
    },
  },
  // „Hilfe online öffnen“ (#1783): nur aus der Konfigurationsdatei; aus ist die Vorgabe, dann nichts zu tun.
  {
    id: 'hilfe',
    async run() {
      if (!z.antworten().sammlung.optional.hilfeOnline) return SETUP_SKIPPED;
      await betriebApi.hilfeOnlineSpeichern(true);
    },
  },
  // Merkmal „beruflich genutzt“ (#1032) aus dem Schritt „Nutzung“ (#1045), danach die Stufe der Werkbank (#987) – die
  // gewählte oder die Vorgabe zur Nutzung.
  {
    id: 'nutzung',
    steps: ['nutzung'],
    async run() {
      const s = z.antworten().sammlung;
      if (s.optional.beruflich) await werkbankApi.setzeMerkmale({ beruflich: true });
      await werkbankApi.setzeWerkbankAnsicht({
        installation: { vorlage: s.werkbank ?? vorlageZurNutzung(s.nutzung, !!s.optional.beruflich), ein: [], aus: [] },
      });
    },
  },
  // Was Ablago darf (#1562, #1566): die Antworten aus dem Schritt „Was darf Ablago?“ bzw. der Konfigurationsdatei, mit
  // Höchstwerten des Anbieters – vor den Paketen, damit der Server sie beim Installieren schon kennt. Sonst gilt die Vorgabe.
  {
    id: 'darf',
    steps: ['darf'],
    async run() {
      const s = z.antworten().sammlung;
      const d = s.darf;
      if (!d || !Object.keys(d).length) return SETUP_SKIPPED;
      // „Alles erledigen“ (#2618) nur mit der Bestätigung aus dem Schritt – nie von selbst mitgeschickt.
      if (darfUnbestaetigt(s)) throw new Error(t('einrichtung.lauf.darf.bestaetigen'));
      await betriebApi.darfSetzen({ ...d, ...(d.selbst === 'alles' ? { bestaetigt: true } : {}) });
    },
  },
];

/** Alles Weitere: Versand, Kontakte, Pakete und was sie brauchen. */
const weitereStufen = (z: Zugriff): Stufen => [
  {
    id: 'mail',
    steps: ['optional'],
    async run() {
      const m = z.antworten().sammlung.optional.mail;
      if (!m) return SETUP_SKIPPED;
      if (m.mitPasswort && !z.geheim().mail) throw new Error(t('einrichtung.lauf.mail.passwort'));
      // Im Assistenten nur mit Passwort; OAuth richtet man danach in der Werkbank ein (#813).
      await betriebApi.mailSpeichern({
        anmeldung: 'passwort',
        aktiv: m.aktiv,
        host: m.host.trim(),
        port: m.port,
        verbindung: m.verbindung,
        benutzer: m.benutzer.trim(),
        absender: m.absender.trim(),
        selbstsigniert: m.selbstsigniert,
        ...(z.geheim().mail ? { passwort: z.geheim().mail } : {}),
      });
    },
  },
  // Notfallkontakte (#812): nach dem Versand, damit die Info-Mail gleich hinausgeht. Beim Wiederholen nichts doppelt –
  // eine Adresse, die schon eingetragen ist, wird übersprungen.
  {
    id: 'notfallkontakte',
    steps: ['optional'],
    async run() {
      const liste = z.antworten().sammlung.optional.notfallkontakte ?? [];
      if (!liste.length) return SETUP_SKIPPED;
      const da = new Set((await betriebApi.notfallkontakte()).kontakte.map((k) => k.email.toLowerCase()));
      for (const k of liste) if (!da.has(k.email.trim().toLowerCase())) await betriebApi.notfallkontaktAnlegen(k);
    },
  },
  // Ein einzelnes Paket hält die Einrichtung nie auf (#1591): Lässt sich die Auswahl nicht installieren, steht der Grund
  // einmal an der Stufe, und Organisation und Beispiel-Ablage folgen trotzdem. Nachholen geht unter Werkbank → Pakete.
  {
    id: 'pakete',
    steps: ['pakete', 'darf'],
    async run() {
      const s = z.antworten().sammlung;
      const w = s.pakete;
      if (!w || !w.eingabe.pakete?.length) return SETUP_SKIPPED;
      if (w.mitEinstellungen && !z.geheim().paketEinstellungen) throw new Error(t('einrichtung.lauf.pakete.einstellungen'));
      const installiert = new Set((await paketeApi.pakete()).installiert.map((p) => p.id));
      const rest = w.eingabe.pakete.filter((id) => !installiert.has(ohneVersion(id)));
      if (!rest.length) return;
      let e;
      try {
        e = await paketeApi.paketAblaufInstallieren({
          ...w.eingabe,
          pakete: rest,
          einstellungen: z.geheim().paketEinstellungen ?? {},
          ...(s.paketeAuswahl ? { einrichtung: s.paketeAuswahl } : {}),
        });
      } catch (f) {
        if (!(f instanceof ApiFehler) || f.status >= 500) throw f;
        return t('einrichtung.lauf.pakete.keins', { grund: meldungEinmal(f) });
      }
      z.setzeAbschluss({ pakete: e });
      const { land, bundesland } = s.optional;
      if (land && bundesland && e.installiert.some((p) => p.id === regionspaketId(land))) await werkbankApi.regionSetzen({ bundesland });
      const nicht = [...e.fehlgeschlagen.map((f) => f.name), ...e.nichtInstalliert.map((f) => f.name)];
      if (nicht.length) return t('einrichtung.lauf.pakete.teil', { namen: nicht.join(', ') });
    },
  },
  // „Deine Organisation“ (#1045, #995): nach den Paketen, weil Basis den Mappentyp mitbringt. Gibt es schon eine eigene
  // Organisation (etwa nach „Erneut versuchen“), ist nichts zu tun; fehlt der Mappentyp, bleibt ein Hinweis statt eines
  // Fehlers – die Organisation lässt sich danach in der Ablage anlegen.
  {
    id: 'organisation',
    steps: ['nutzung', 'darf', 'pakete'],
    async run() {
      const s = z.antworten().sammlung;
      if (!s.organisation || !s.optional.beruflich) return SETUP_SKIPPED;
      const st = await werkbankApi.organisation();
      if (st.organisationen.length) return;
      if (!st.typen.length) return t('einrichtung.lauf.organisation.ohne-basis', { name: s.organisation.name });
      await werkbankApi.organisationAnlegen(s.organisation);
    },
  },
  // „Mit Demo-Daten starten“ (#1918, vorher Beispiel-Ablage #988): Lenas Unterlagen nach den Paketen; was sie noch braucht,
  // kommt innerhalb der Grenze aus „Was Ablago darf“ mit. Geht es nicht (ohne Internet), bleibt ein Hinweis statt eines
  // Fehlers – laden lassen sie sich später unter Werkbank → Demo-Daten.
  {
    id: 'beispielablage',
    steps: ['nutzung'],
    async run() {
      const s = z.antworten().sammlung;
      if (!mitBeispielablage(s)) return SETUP_SKIPPED;
      try {
        const plan = await werkbankApi.demodatenPlan([DEMODATEN_START]);
        const r = await werkbankApi.demodatenLaden([DEMODATEN_START], plan.rechteStand);
        if (r.hinweise.length) return r.hinweise.join(' · ');
      } catch (e) {
        if (!(e instanceof ApiFehler)) throw e;
        return e.message;
      }
    },
  },
];

/**
 * In dieser Reihenfolge, jede einzeln wiederholbar; `steps` sind die Schritte, von denen eine Stufe abhängt („Ändern“ nach einem
 * Fehler öffnet den ersten davon).
 *
 * - „nutzung“ vor „pakete“: Pakete schlagen bei beruflicher Nutzung eine längere Aufbewahrung vor (#1051).
 * - „darf“ (#1566) vor „pakete“: Installiert wird nur, was die Antwort auf „Welche Pakete darf Ablago nutzen?“ erlaubt.
 * - „notfallkontakte“ (#812) nach „mail“: Mit eingerichtetem Versand geht die Info-Mail gleich hinaus.
 * - „organisation“ nach „pakete“: Den Mappentyp mit dem Merkmal „eigene Organisation“ bringt das Paket Basis mit (#1045).
 * - „beispielablage“ (#988) zuletzt: Sie braucht die eben installierten Pakete.
 */
export const stufen = (z: Zugriff): Stufen => [...grundstufen(z), ...weitereStufen(z)];

/** Meldung samt Gründen – jeder Satz einmal (#1591: Oft ist die Meldung zugleich der erste Grund). */
export function meldungEinmal(e: unknown): string {
  return [...new Set([(e as Error).message, ...(e instanceof ApiFehler ? e.gruende : [])].map((x) => x.trim()).filter(Boolean))].join(' ');
}

/** Nach der letzten Stufe: Stand der Schritte auf dem Server (Übersicht erinnert an Übersprungenes); ein Fehler hält nichts auf. */
export async function nachDemLauf(z: Zugriff, lauf: SetupRunStatus<Stufe>) {
  const fertig = (...s: Stufe[]) => s.some((x) => lauf.stages[x].state === 'done');
  const { pakete, unterbrochen } = z.antworten().abschluss;
  // Unterbrochen (anderer Browser): Was schon erledigt war, bleibt erledigt.
  const schon = unterbrochen ? new Set((await einrichtungApi.einrichtungStand()).erledigt) : new Set<string>();
  await einrichtungApi.einrichtungSchritt('schluessel');
  if (!schon.has('pakete')) await einrichtungApi.einrichtungSchritt('pakete', !pakete?.installiert.length);
  if (!schon.has('optional'))
    await einrichtungApi.einrichtungSchritt('optional', !fertig('adresse', 'region', 'mail', 'notfallkontakte', 'beispielablage'));
}
