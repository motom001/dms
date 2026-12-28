import { SETUP_SKIPPED, type SetupRunStatus, type SetupStage, type SetupStageProgress } from '@basis-app/ui';
import { ApiFehler, setzeEinrichtungscode } from '../api/anfrage';
import { betriebApi } from '../api/betrieb';
import { einrichtungApi } from '../api/einrichtung';
import { laufendes, neuerLauf, type Melder } from '../api/fortschritt';
import { kontoApi } from '../api/konto';
import { paketeApi } from '../api/pakete';
import { werkbankApi } from '../api/werkbank';
import { t } from '../sprache';
import { vorlageZurNutzung, type Sammelschritt } from '../../../shared/src/einrichtungsplan';
import { regionspaketId, type AblaufErgebnis, type AblaufInstallation } from '../../../shared/src/pakete';
import { sprache } from '../../../shared/src/sprache';
import { DARF_VORGABE } from '../../../shared/src/darf';
import { DEMODATEN_START, type DemodatenLadenErgebnis } from '../../../shared/src/demodaten-release';
import { fortschrittText } from '../werkbank/PaketFortschritt';
import { planeTechnik, technikEingabe, technischePakete, type NichtDabei } from './paketwahl';
import {
  darfUnbestaetigt,
  mitBeispielablage,
  technikVonAblago,
  type Abschlussstand,
  type Antworten,
  type Geheim,
  type Sammlung,
} from './sammlung';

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

type Stufen = ReadonlyArray<SetupStage<Sammelschritt, Stufe, Antworten>>;

/** Der Stand vom Server als Zeile und Balken unter der Stufe (#2622). */
const alsMelder =
  (melde: (p: SetupStageProgress) => void): Melder =>
  (f) =>
    melde({ text: fortschrittText(f), ...(f.von ? { value: f.fertig, max: f.von } : {}) });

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
    chosen: (a) => !!a.sammlung.optional.adresse.trim(),
    async run() {
      const a = z.antworten().sammlung.optional.adresse.trim();
      if (!a) return SETUP_SKIPPED;
      await betriebApi.adresseSpeichern(a);
    },
  },
  {
    id: 'region',
    steps: ['optional'],
    chosen: (a) => !!(a.sammlung.optional.bundesland || a.sammlung.optional.land),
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
    chosen: (a) => !!a.sammlung.optional.hilfeOnline,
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
    chosen: (a) => !!Object.keys(a.sammlung.darf ?? {}).length,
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

/** Ergebnis merken, Region setzen, die ihr Paket braucht, und nennen, was fehlt. */
async function nachPaketen(z: Zugriff, e: AblaufErgebnis): Promise<string | void> {
  z.setzeAbschluss({ pakete: e });
  const { land, bundesland } = z.antworten().sammlung.optional;
  if (land && bundesland && e.installiert.some((p) => p.id === regionspaketId(land))) await werkbankApi.regionSetzen({ bundesland });
  const nicht = [...e.fehlgeschlagen.map((f) => f.name), ...e.nichtInstalliert.map((f) => f.name)];
  if (nicht.length) return t('einrichtung.lauf.pakete.teil', { namen: nicht.join(', ') });
}

/** Die Technik planen (#2635): erst jetzt fragt Ablago den Katalog ab. Ohne signierten Katalog kommt nichts von selbst. */
async function planeVonAblago(s: Sammlung): Promise<{ eingabe: AblaufInstallation | null; nicht: NichtDabei[] }> {
  const { installiert } = await paketeApi.pakete();
  const k = (await paketeApi.paketKatalog(false)).kataloge.find((x) => x.offiziell);
  if (!k?.katalog) throw new Error(k?.fehler ?? t('werkbank.paketedazuholen.der-katalog-laesst-sich'));
  if (k.pruefung?.bestaetigen) throw new Error(t('einrichtung.lauf.pakete.unsigniert'));
  const da = new Set(installiert.map((p) => p.id));
  const ids = technischePakete({
    nutzung: s.nutzung,
    sprache: sprache(),
    land: s.optional.land,
    darf: s.darf?.pakete ?? DARF_VORGABE.pakete,
    faehigkeiten: s.faehigkeiten,
    katalog: k.katalog.pakete,
  }).filter((id) => !da.has(id));
  const { plan, nicht } = await planeTechnik((e) => paketeApi.paketAblaufPlan(e), k.katalog, ids, s.faehigkeiten);
  return { eingabe: plan && technikEingabe(plan), nicht };
}

/** Die Pakete der Einrichtung installieren und merken, was dabei herauskam. */
async function installiere(z: Zugriff, eingabe: AblaufInstallation, melder: Melder): Promise<AblaufErgebnis> {
  const lauf = neuerLauf();
  z.setzeAbschluss({ paketlauf: lauf });
  return paketeApi.paketAblaufInstallieren({ ...eingabe, lauf }, melder);
}

/** Ablago richtet die Technik ein; was nicht ging, steht mit Grund als Hinweis an der Stufe. */
async function technikEinrichten(z: Zugriff, melder: Melder): Promise<string | void> {
  try {
    const { eingabe, nicht } = await planeVonAblago(z.antworten().sammlung);
    const hinweis = eingabe && (await nachPaketen(z, await installiere(z, eingabe, melder)));
    return [hinweis, ...nicht.map((n) => `${n.name}: ${n.grund}`)].filter(Boolean).join(' ') || undefined;
  } catch (f) {
    if (f instanceof ApiFehler && [0, 401, 403].includes(f.status)) throw f;
    return t('einrichtung.lauf.pakete.keins', { grund: meldungEinmal(f) });
  }
}

/** Alles Weitere: Versand, Kontakte, Pakete und was sie brauchen. */
const weitereStufen = (z: Zugriff): Stufen => [
  {
    id: 'mail',
    steps: ['optional'],
    chosen: (a) => !!a.sammlung.optional.mail,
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
    chosen: (a) => !!a.sammlung.optional.notfallkontakte?.length,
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
    chosen: (a) => technikVonAblago(a.sammlung) || !!a.sammlung.pakete?.eingabe.pakete?.length,
    async run(melde) {
      const s = z.antworten().sammlung;
      const w = s.pakete;
      const vonAblago = technikVonAblago(s);
      if (!vonAblago && !w?.eingabe.pakete?.length) return SETUP_SKIPPED;
      // Seite neu geladen, während der Server installiert: auf ihn warten, statt noch einmal anzufangen.
      let e = await laufendes<AblaufErgebnis>('pakete', alsMelder(melde), z.antworten().abschluss.paketlauf);
      if (e) return nachPaketen(z, e);
      if (vonAblago || !w?.eingabe.pakete) return technikEinrichten(z, alsMelder(melde));
      if (w.mitEinstellungen && !z.geheim().paketEinstellungen) throw new Error(t('einrichtung.lauf.pakete.einstellungen'));
      const installiert = new Set((await paketeApi.pakete()).installiert.map((p) => p.id));
      const rest = w.eingabe.pakete.filter((id) => !installiert.has(ohneVersion(id)));
      if (!rest.length) return;
      try {
        e = await installiere(
          z,
          {
            ...w.eingabe,
            pakete: rest,
            einstellungen: z.geheim().paketEinstellungen ?? {},
            ...(s.paketeAuswahl ? { einrichtung: s.paketeAuswahl } : {}),
          },
          alsMelder(melde),
        );
      } catch (f) {
        if (!(f instanceof ApiFehler) || f.status >= 500) throw f;
        return t('einrichtung.lauf.pakete.keins', { grund: meldungEinmal(f) });
      }
      return nachPaketen(z, e);
    },
  },
  // „Deine Organisation“ (#1045, #995): nach den Paketen, weil Basis den Mappentyp mitbringt. Gibt es schon eine eigene
  // Organisation (etwa nach „Erneut versuchen“), ist nichts zu tun; fehlt der Mappentyp, bleibt ein Hinweis statt eines
  // Fehlers – die Organisation lässt sich danach in der Ablage anlegen.
  {
    id: 'organisation',
    steps: ['nutzung', 'darf', 'pakete'],
    chosen: (a) => !!a.sammlung.organisation && !!a.sammlung.optional.beruflich,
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
    chosen: (a) => mitBeispielablage(a.sammlung),
    async run(melde) {
      const s = z.antworten().sammlung;
      if (!mitBeispielablage(s)) return SETUP_SKIPPED;
      try {
        let r = await laufendes<DemodatenLadenErgebnis>('demodaten', alsMelder(melde));
        r ??= await werkbankApi.demodatenLaden(
          [DEMODATEN_START],
          (await werkbankApi.demodatenPlan([DEMODATEN_START])).rechteStand,
          alsMelder(melde),
        );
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
