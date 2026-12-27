import { ApiFehler, setzeEinrichtungscode } from '../api/anfrage';
import { betriebApi } from '../api/betrieb';
import { einrichtungApi } from '../api/einrichtung';
import { kontoApi } from '../api/konto';
import { paketeApi } from '../api/pakete';
import { werkbankApi } from '../api/werkbank';
import { t } from '../sprache';
import { vorlageZurNutzung } from '../../../shared/src/einrichtungsplan';
import { regionspaketId } from '../../../shared/src/pakete';
import { sprache } from '../../../shared/src/sprache';
import { DEMODATEN_START } from '../../../shared/src/demodaten-release';
import {
  darfUnbestaetigt,
  geheim,
  holeStand,
  mitBeispielablage,
  setzeStand,
  STUFEN,
  type Lauf,
  type Stufe,
  type StufeStand,
} from './stand';

/**
 * „Jetzt einrichten“ (#804): führt aus, was der Assistent gesammelt hat – Stufe für Stufe mit Fortschritt. Scheitert
 * eine Stufe, bleibt alles Erledigte erhalten; „Erneut versuchen“ macht dort weiter und legt nichts doppelt an
 * (jede Stufe prüft vorher, ob es schon da ist). Danach Schlüssel und Notfallblatt auf der Abschlussseite.
 */

export function neuerLauf(): Lauf {
  return {
    stufen: Object.fromEntries(STUFEN.map((s) => [s, { zustand: 'wartet' }])) as Record<Stufe, StufeStand>,
    laeuft: false,
    fertig: false,
  };
}

const setzeLauf = (f: (l: Lauf) => Lauf) => setzeStand((x) => (x.lauf ? { ...x, lauf: f(x.lauf) } : x));
const setzeStufe = (s: Stufe, st: StufeStand) => setzeLauf((l) => ({ ...l, stufen: { ...l.stufen, [s]: st } }));

/** Ohne Paket-Version: „texterkennung@1.2.0“ → „texterkennung“. */
const ohneVersion = (id: string) => id.split('@')[0];

/** Je Stufe: was zu tun ist; „ausgelassen“ = nichts gesammelt (leer gelassen). Rückgabe: Hinweis zur Stufe. */
const AUSFUEHREN: Record<Stufe, () => Promise<string | void | 'ausgelassen'>> = {
  async ablage() {
    const s = holeStand().sammlung;
    // Am PC (#2484) gibt es Ablage und Konto schon, ohne Passwort: nur die Namen.
    if (holeStand().technisch?.pc) {
      await einrichtungApi.einrichtungAmPc({ mandant: s.ablage.trim(), name: s.konto.name.trim(), sprache: sprache() });
      return;
    }
    if (!geheim.konto) throw new Error(t('einrichtung.lauf.passwort.neu'));
    try {
      await kontoApi.einrichten({
        mandant: s.ablage.trim(),
        name: s.konto.name.trim(),
        email: s.konto.email.trim(),
        passwort: geheim.konto,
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
    geheim.konto = '';
  },
  async schluessel() {
    const st = await betriebApi.tresor();
    if (st.zustand === 'vorhanden') return;
    if (st.zustand !== 'fehlt') throw new Error(t('einrichtung.lauf.schluessel.zustand'));
    await betriebApi.tresorErzeugen();
  },
  async adresse() {
    const a = holeStand().sammlung.optional.adresse.trim();
    if (!a) return 'ausgelassen';
    await betriebApi.adresseSpeichern(a);
  },
  async region() {
    const { bundesland, land } = holeStand().sammlung.optional;
    if (!bundesland && !land) return 'ausgelassen';
    // Vor den Paketen (#2446): Der Server nimmt beim Installieren die Teile für dieses Land mit.
    // Die Region eines anderen Landes kennt er erst mit dem Regionspaket, siehe `pakete`.
    await werkbankApi.regionSetzen(land ? { land } : { bundesland });
  },
  // „Hilfe online öffnen“ (#1783): nur aus der Konfigurationsdatei; aus ist die Vorgabe, dann nichts zu tun.
  async hilfe() {
    if (!holeStand().sammlung.optional.hilfeOnline) return 'ausgelassen';
    await betriebApi.hilfeOnlineSpeichern(true);
  },
  // Merkmal „beruflich genutzt“ (#1032) aus dem Schritt „Nutzung“ (#1045), danach die Stufe der Werkbank (#987) – die
  // gewählte oder die Vorgabe zur Nutzung.
  async nutzung() {
    const s = holeStand().sammlung;
    if (s.optional.beruflich) await werkbankApi.setzeMerkmale({ beruflich: true });
    await werkbankApi.setzeWerkbankAnsicht({
      installation: { vorlage: s.werkbank ?? vorlageZurNutzung(s.nutzung, !!s.optional.beruflich), ein: [], aus: [] },
    });
  },
  // Was Ablago darf (#1562, #1566): die Antworten aus dem Schritt „Was darf Ablago?“ bzw. der Konfigurationsdatei, mit
  // Höchstwerten des Anbieters – vor den Paketen, damit der Server sie beim Installieren schon kennt. Sonst gilt die Vorgabe.
  async darf() {
    const s = holeStand().sammlung;
    const d = s.darf;
    if (!d || !Object.keys(d).length) return 'ausgelassen';
    // „Alles erledigen“ (#2618) nur mit der Bestätigung aus dem Schritt – nie von selbst mitgeschickt.
    if (darfUnbestaetigt(s)) throw new Error(t('einrichtung.lauf.darf.bestaetigen'));
    await betriebApi.darfSetzen({ ...d, ...(d.selbst === 'alles' ? { bestaetigt: true } : {}) });
  },
  async mail() {
    const m = holeStand().sammlung.optional.mail;
    if (!m) return 'ausgelassen';
    if (m.mitPasswort && !geheim.mail) throw new Error(t('einrichtung.lauf.mail.passwort'));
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
      ...(geheim.mail ? { passwort: geheim.mail } : {}),
    });
  },
  // Notfallkontakte (#812): nach dem Versand, damit die Info-Mail gleich hinausgeht. Beim Wiederholen nichts doppelt –
  // eine Adresse, die schon eingetragen ist, wird übersprungen.
  async notfallkontakte() {
    const liste = holeStand().sammlung.optional.notfallkontakte ?? [];
    if (!liste.length) return 'ausgelassen';
    const da = new Set((await betriebApi.notfallkontakte()).kontakte.map((k) => k.email.toLowerCase()));
    for (const k of liste) if (!da.has(k.email.trim().toLowerCase())) await betriebApi.notfallkontaktAnlegen(k);
  },
  // Ein einzelnes Paket hält die Einrichtung nie auf (#1591): Lässt sich die Auswahl nicht installieren, steht der Grund
  // einmal an der Stufe, und Organisation und Beispiel-Ablage folgen trotzdem. Nachholen geht unter Werkbank → Pakete.
  async pakete() {
    const s = holeStand().sammlung;
    const w = s.pakete;
    if (!w || !w.eingabe.pakete?.length) return 'ausgelassen';
    if (w.mitEinstellungen && !geheim.paketEinstellungen) throw new Error(t('einrichtung.lauf.pakete.einstellungen'));
    const installiert = new Set((await paketeApi.pakete()).installiert.map((p) => p.id));
    const rest = w.eingabe.pakete.filter((id) => !installiert.has(ohneVersion(id)));
    if (!rest.length) return;
    let e;
    try {
      e = await paketeApi.paketAblaufInstallieren({
        ...w.eingabe,
        pakete: rest,
        einstellungen: geheim.paketEinstellungen ?? {},
        ...(s.paketeAuswahl ? { einrichtung: s.paketeAuswahl } : {}),
      });
    } catch (f) {
      if (!(f instanceof ApiFehler) || f.status >= 500) throw f;
      return t('einrichtung.lauf.pakete.keins', { grund: meldungEinmal(f) });
    }
    setzeLauf((l) => ({ ...l, pakete: e }));
    const { land, bundesland } = s.optional;
    if (land && bundesland && e.installiert.some((p) => p.id === regionspaketId(land))) await werkbankApi.regionSetzen({ bundesland });
    const nicht = [...e.fehlgeschlagen.map((f) => f.name), ...e.nichtInstalliert.map((f) => f.name)];
    if (nicht.length) return t('einrichtung.lauf.pakete.teil', { namen: nicht.join(', ') });
  },
  // „Deine Organisation“ (#1045, #995): nach den Paketen, weil Basis den Mappentyp mitbringt. Gibt es schon eine eigene
  // Organisation (etwa nach „Erneut versuchen“), ist nichts zu tun; fehlt der Mappentyp, bleibt ein Hinweis statt eines
  // Fehlers – die Organisation lässt sich danach in der Ablage anlegen.
  async organisation() {
    const s = holeStand().sammlung;
    if (!s.organisation || !s.optional.beruflich) return 'ausgelassen';
    const st = await werkbankApi.organisation();
    if (st.organisationen.length) return;
    if (!st.typen.length) return t('einrichtung.lauf.organisation.ohne-basis', { name: s.organisation.name });
    await werkbankApi.organisationAnlegen(s.organisation);
  },
  // „Mit Demo-Daten starten“ (#1918, vorher Beispiel-Ablage #988): Lenas Unterlagen nach den Paketen; was sie noch braucht,
  // kommt innerhalb der Grenze aus „Was Ablago darf“ mit. Geht es nicht (ohne Internet), bleibt ein Hinweis statt eines
  // Fehlers – laden lassen sie sich später unter Werkbank → Demo-Daten.
  async beispielablage() {
    const s = holeStand().sammlung;
    if (!mitBeispielablage(s)) return 'ausgelassen';
    try {
      const plan = await werkbankApi.demodatenPlan([DEMODATEN_START]);
      const r = await werkbankApi.demodatenLaden([DEMODATEN_START], plan.rechteStand);
      if (r.hinweise.length) return r.hinweise.join(' · ');
    } catch (e) {
      if (!(e instanceof ApiFehler)) throw e;
      return e.message;
    }
  },
};

/** Meldung samt Gründen – jeder Satz einmal (#1591: Oft ist die Meldung zugleich der erste Grund). */
function meldungEinmal(e: unknown): string {
  return [...new Set([(e as Error).message, ...(e instanceof ApiFehler ? e.gruende : [])].map((x) => x.trim()).filter(Boolean))].join(' ');
}

/** Was mit „Jetzt einrichten“ angelegt wird, nacheinander; bricht bei der ersten Stufe mit Fehler ab. */
export async function ausfuehren() {
  const start = holeStand();
  if (start.lauf?.laeuft) return;
  if (!start.lauf) setzeStand((x) => ({ ...x, lauf: neuerLauf() }));
  setzeLauf((l) => ({ ...l, laeuft: true }));
  for (const s of STUFEN) {
    const st = holeStand().lauf!.stufen[s].zustand;
    if (st === 'fertig' || st === 'ausgelassen') continue;
    setzeStufe(s, { zustand: 'laeuft' });
    try {
      const r = await AUSFUEHREN[s]();
      setzeStufe(s, r === 'ausgelassen' ? { zustand: 'ausgelassen' } : { zustand: 'fertig', ...(r ? { meldung: r } : {}) });
    } catch (e) {
      setzeStufe(s, { zustand: 'fehler', meldung: meldungEinmal(e) });
      setzeLauf((l) => ({ ...l, laeuft: false }));
      return;
    }
  }
  // Stand der Schritte auf dem Server (Übersicht erinnert an Übersprungenes).
  const l = holeStand().lauf!;
  const fertig = (...s: Stufe[]) => s.some((x) => l.stufen[x].zustand === 'fertig');
  try {
    // Unterbrochen (anderer Browser): Was schon erledigt war, bleibt erledigt.
    const schon = l.unterbrochen ? new Set((await einrichtungApi.einrichtungStand()).erledigt) : new Set<string>();
    await einrichtungApi.einrichtungSchritt('schluessel');
    if (!schon.has('pakete')) await einrichtungApi.einrichtungSchritt('pakete', !l.pakete?.installiert.length);
    if (!schon.has('optional'))
      await einrichtungApi.einrichtungSchritt('optional', !fertig('adresse', 'region', 'mail', 'notfallkontakte', 'beispielablage'));
  } catch {
    /* Der Hinweis in der Übersicht ist nicht wichtig genug, um hier aufzuhalten. */
  }
  setzeLauf((x) => ({ ...x, laeuft: false, fertig: true }));
}

/** Nach „Ändern“ während des Laufs: die betroffenen Stufen erneut versuchen lassen. */
export function stufenZuruecksetzen(stufen: Stufe[]) {
  setzeLauf((l) => ({
    ...l,
    stufen: {
      ...l.stufen,
      ...Object.fromEntries(stufen.filter((s) => l.stufen[s].zustand !== 'fertig').map((s) => [s, { zustand: 'wartet' }])),
    },
  }));
}

/** Welche Stufen ein Schritt des Assistenten betrifft – und umgekehrt (für „Ändern“ nach einem Fehler). */
export const STUFEN_JE_SCHRITT = {
  ablage: ['ablage'],
  konto: ['ablage'],
  nutzung: ['nutzung', 'organisation'],
  darf: ['darf', 'pakete', 'organisation'],
  pakete: ['pakete', 'organisation'],
  optional: ['adresse', 'region', 'mail', 'notfallkontakte', 'beispielablage'],
} as const satisfies Record<string, readonly Stufe[]>;
