import { feldLabel, wertZuOption } from '../../../shared/src/beschriftung';
import {
  istAufruf,
  istBetrieb,
  paketWennOhneMappe,
  setzeFuerWen,
  type DannKarte,
  type PaketKarte,
} from '../../../shared/src/automatisierung';
import { formatiere, tagVon, type AufgabenAnlass, type Feld } from '../../../shared/src/model';
import { heuteIn, verschiebe } from '../../../shared/src/sichten';
import { uebersetzer } from '../../../shared/src/sprache';
import texte from '../../../shared/src/sprachen/de/automatisierung.json';
import { DANN_AUSFUEHRER, KarteLeer, uuidAus, type KartenKontext } from './';
import { zeitpunktIn } from '../zeitplan/zeitplan';
import { textFuerRolle } from '../aufgaben';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
// Karten nach außen (#671): „URL aufrufen“ und „E-Mail senden“ melden sich mit an.
import './automatisierung-aussen';
// Feld in verknüpfter Mappe setzen (#1557).
import './automatisierung-verknuepft';
// Auskunftsanfrage melden bzw. zurückziehen (#669).
import './automatisierung-auskunft';

/**
 * Dann-Karten der Automatisierungen, Stufe 1 (#676).
 *
 * - **Feld ändern:** setzt nur die gewählten Felder (wie beim gleichzeitigen Bearbeiten, #609) – über denselben Weg
 *   wie das Formular (`aendereMappe` mit dem Zugriff des Systemkontos): Feldformate, Pflicht, Auswahllisten und
 *   Verweisziele werden geprüft, Archivmodus und Fristsperre nie umgangen. Text mit Platzhaltern wie beim Titel;
 *   bei Datumsfeldern `heute` bzw. `heute+7` / `heute-3`. Die Historie zeigt „durch Automatisierung ‚…‘“.
 * - **Aufgabe / Benachrichtigung:** an Personen, eine Rolle (alle aktiven Mitglieder einzeln oder **eine** Aufgabe für die
 *   Rolle, #2245) oder wer in einem Feld der Mappe steht (eine Rolle dort bekommt eine gemeinsame Aufgabe). Text mit Platzhaltern – je Empfänger mit dessen Rechten (#795; der, der sie nach der Vertretung
 *   wirklich bekommt): Was er nicht sehen darf, steht als „(nicht sichtbar)“ da. Wer die Mappe nicht lesen darf, bekommt
 *   die Aufgabe trotzdem an der Mappe, sieht aber nur einen Hinweis und die Fälligkeit (#798); der Admin sieht den Fall
 *   in der Werkbank. Der Testlauf nennt, wer etwas nicht sehen darf.
 * - **Paket nach Zeitplan ausführen** (#1082): legt dem Paket das Ereignis `zeitplan.ausgefuehrt` in die Zustellung –
 *   über denselben Weg wie jeden Auftrag an ein Paket (Wiederholung durch den Paket-Läufer). Mitgelieferte
 *   Automatisierungen erreichen nur ihr eigenes Paket; fehlt das Paket oder abonniert es das Ereignis nicht (mehr), läuft
 *   die Karte ins Leere (übersprungen, kein Fehler). Je Automatisierung, Karte und Tag genau eine Zustellung.
 * - **Sicherung anstoßen** (#677): über die Werkbank-Rechte des Systemkontos – Ergebnis nur „angestoßen“ oder „läuft
 *   schon“; ob sie gelingt, wie groß sie ist und wo sie liegt, erfährt die Automatisierung nicht.
 * - Wenn-Karten ohne Mappe aus dem Betrieb (#677) und „Aufruf von außen“ (#679): „Aufgabe / Benachrichtigung“ hängt
 *   dann an der Benutzer-Mappe des Empfängers (wie eine Aufgabe ohne Leserecht).
 */
const uebersetzer2 = uebersetzer({ automatisierung: texte });

/**
 * Wert für ein Feld: Text mit Platzhaltern, Datum auch relativ zu heute; eine Auswahl mit Platzhalter (#669, z. B.
 * `{auskunft_zustand}`) gefüllt und auf die Option abgebildet, deren Wert oder Beschriftung passt; alles andere unverändert.
 */
async function wertFuer(f: Feld, roh: unknown, c: KartenKontext): Promise<unknown> {
  if (typeof roh !== 'string') return roh;
  if (f.typ === 'auswahl' && roh.includes('{')) {
    const v = (await c.fuelle(roh)).trim();
    return wertZuOption(f, v) ?? v;
  }
  if (f.typ === 'datum') {
    const m = /^heute\s*([+-])\s*(\d{1,4})$/.exec(roh.trim()) ?? (roh.trim() === 'heute' ? ['', '+', '0'] : null);
    return m ? verschiebe(heuteIn(), (m[1] === '-' ? -1 : 1) * Number(m[2])) : roh;
  }
  if (f.typ === 'text' || f.typ === 'langtext' || f.typ === 'formatiert') return c.fuelle(roh);
  return roh;
}

DANN_AUSFUEHRER.feld = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'feld') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  if (!c.mappe || !c.typ) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.feld.ohne-mappe'));
  const werte: Record<string, unknown> = {};
  for (const [key, roh] of Object.entries(k.werte)) {
    const f = c.typ.felder.find((x) => x.key === key);
    // Zusammengesetzt (#1050) setzt Ablago aus seinen Teilen – „Feld ändern“ lässt es aus.
    if (!f || f.typ === 'passwort' || f.typ === 'zusammengesetzt') continue;
    werte[key] = await wertFuer(f, roh, c);
  }
  const zeile = Object.entries(werte)
    .map(([key, v]) => {
      const f = c.typ!.felder.find((x) => x.key === key)!;
      return `${feldLabel(f)} = ${formatiere(f, v as never) || '–'}`;
    })
    .join(', ');
  if (c.trocken) return uebersetzer2('automatisierung.karte.feld.trocken', { felder: zeile });
  await c.dienst.mappen.aendereMappe(c.mappe.id, { werte }, c.konto.id, c.z, c.anlass);
  return uebersetzer2('automatisierung.karte.feld.ergebnis', { felder: zeile });
};

/** Wer eine Aufgabe bekommt: eine Person, oder eine Rolle (mit ihrem Namen) – dann ist es eine Aufgabe für alle Mitglieder. */
interface Aufgabenempfaenger {
  id: string;
  rolle: string | null;
}

/**
 * Empfänger der Karte „Aufgabe“ (#2245): Eine Rolle bekommt **eine** Aufgabe, wenn die Karte es so sagt (`einer`) oder sie im
 * Feld der Mappe steht („An“ an der Post). Sonst – und immer bei Benachrichtigungen und Systemrollen – jedes Mitglied eine.
 */
async function aufgabenZiele(k: Extract<DannKarte, { art: 'aufgabe' }>, c: KartenKontext): Promise<Aufgabenempfaenger[]> {
  const ziele = new Map<string, Aufgabenempfaenger>();
  const eigene = new Map((await c.dienst.aufgabenRollen.empfaengerRollen()).map((r) => [r.id, r.name] as const));
  for (const e of k.empfaenger) {
    const gemeinsam = k.als === 'aufgabe' && (e.art === 'feld' || (e.art === 'rolle' && e.einer === true));
    const ids = gemeinsam ? await c.empfaenger(e) : [];
    const rollen = ids.filter((id) => eigene.has(id));
    for (const id of rollen) ziele.set(id, { id, rolle: eigene.get(id)! });
    if (rollen.length && rollen.length === ids.length) continue;
    for (const id of await c.personen(e)) ziele.set(id, { id, rolle: null });
  }
  return [...ziele.values()];
}

/** Text je Empfänger mit dessen Rechten (#795); für eine Rolle nur, was jedes Mitglied sehen darf (#2244). */
async function textFuer(roh: string, z: Aufgabenempfaenger, wer: string | null, c: KartenKontext) {
  const text = setzeFuerWen(roh, z.rolle);
  return z.rolle ? textFuerRolle(text, await c.dienst.aufgabenRollen.mitglieder(z.id), c.fuelleFuer) : c.fuelleFuer(text, wer);
}

DANN_AUSFUEHRER.aufgabe = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'aufgabe') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  // Werkbank-Karten (#677) und „Aufruf von außen“ (#679) haben keine Mappe: Die Aufgabe kommt an die Benutzer-Mappe des Empfängers.
  const ohneMappe =
    !c.mappe && (istBetrieb(c.automatisierung.wenn) || istAufruf(c.automatisierung.wenn) || paketWennOhneMappe(c.automatisierung.wenn));
  if (!c.mappe && !ohneMappe) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.aufgabe.ohne-mappe'));
  const text = (await c.fuelle(setzeFuerWen(k.text, null))).trim();
  if (!text) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.aufgabe.leer'));
  const an = await aufgabenZiele(k, c);
  // Nur Personen aus dem Ereignis und keine dabei (z. B. Abwesenheit ohne Vertreter): nichts zu tun, kein Fehler.
  if (!an.length && k.empfaenger.length && k.empfaenger.every((e) => e.art === 'ereignis'))
    return uebersetzer2('automatisierung.karte.aufgabe.niemand-ereignis');
  if (!an.length) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.aufgabe.niemand'));
  const datum = k.als === 'aufgabe' && k.faellig !== null && k.faellig !== undefined ? verschiebe(heuteIn(), k.faellig) : null;
  const als =
    k.als === 'aufgabe'
      ? uebersetzer2('automatisierung.karte.aufgabe.als-aufgabe')
      : uebersetzer2('automatisierung.karte.aufgabe.als-benachrichtigung');
  if (c.trocken) {
    // Testlauf (#795): je Empfänger mit seinen Rechten – wer etwas nicht sehen darf, steht dabei.
    const teils: string[] = [];
    const gar: string[] = [];
    for (const z of an) {
      const wer = z.rolle ? null : (await c.dienst.aufgaben.aufgabenEmpfaenger(z.id)).an;
      const f = await textFuer(k.text, z, wer, c);
      const name = z.rolle ?? (await c.dienst.kern.name(wer));
      if (!f.mappe) gar.push(name);
      else if (f.verborgen) teils.push(name);
    }
    return [
      uebersetzer2('automatisierung.karte.aufgabe.trocken', { als, anzahl: an.length, text }),
      ...(teils.length
        ? [uebersetzer2('automatisierung.karte.aufgabe.trocken.nicht-sichtbar', { anzahl: teils.length, namen: teils.join(', ') })]
        : []),
      ...(gar.length
        ? [uebersetzer2('automatisierung.karte.aufgabe.trocken.ohne-leserecht', { anzahl: gar.length, namen: gar.join(', ') })]
        : []),
    ].join(' ');
  }
  // Anlass (#724): Die Aufgabe erledigt sich selbst, wenn er wegfällt. Aus „Datum erreicht“ wird sie eine Frist.
  const w = c.automatisierung.wenn;
  const auto = c.automatisierung.id;
  const frist =
    k.als === 'aufgabe' && w.art === 'datum' && typeof c.daten.datum === 'string' ? { feld: w.feld, datum: c.daten.datum } : null;
  // Post (#1001): auch „Post angelegt oder gespeichert“ (Wenn-Karte auf den Typ Post) – die Aufgabe hängt an der neuen Post.
  const istPost = c.typ?.system === 'post' && (w.art === 'mappe.angelegt' || w.art === 'mappe.geaendert');
  const aufgabenAnlass: AufgabenAnlass | null =
    k.als !== 'aufgabe'
      ? null
      : w.art === 'datum'
        ? { art: 'datum', feld: w.feld, wiederholung: w.wiederholung ?? null, automatisierung: auto }
        : w.art === 'post.angelegt' || istPost
          ? { art: 'post', automatisierung: auto }
          : w.art === 'benutzer.abwesenheit_gesetzt' && c.mappe
            ? { art: 'abwesenheit', benutzer: c.mappe.id, automatisierung: auto }
            : null;
  // „Post für dich“ (#1001, wie bis 0.256 im Kern): Wer in „An“ der Post steht, bekommt eine Aufgabe der Art „Post für
  // dich“, eine Rolle dort **eine** für alle (#2245) – je Post und Empfänger nur eine; sie erledigt sich, sobald die Post nicht mehr neu ist oder an jemand anderen geht.
  const ausAn =
    aufgabenAnlass?.art === 'post' && c.mappe && k.empfaenger.some((e) => e.art === 'feld' && e.feld === 'an')
      ? new Set(await c.empfaenger({ art: 'feld', feld: 'an' }))
      : new Set<string>();
  let ohneLeserecht = 0;
  let vorhanden = 0;
  let admins = 0;
  // Platzhalter je Empfänger mit dessen Rechten (#795) – fürs Konto leer ist er schon oben abgefangen.
  for (const z of an) {
    const { id } = z;
    const r = await c.dienst.aufgaben.aufgabeAusAutomatisierung({
      mappeId: c.mappe?.id ?? id,
      ...(z.rolle ? { empfaengerId: null, rolle: id } : { empfaengerId: id }),
      text: async (wer) => (await textFuer(k.text, z, wer, c)).text.trim() || text,
      datum: frist ? null : datum,
      von: c.konto.id,
      buendeln: k.als === 'benachrichtigung' ? auto : null,
      anlass: c.anlass,
      aufgabenAnlass,
      frist,
      postAn: ausAn.has(id) ? id : null,
    });
    if (r.ohneLeserecht) ohneLeserecht++;
    if (r.vorhanden) vorhanden++;
    if (!r.an && !z.rolle) admins++;
  }
  return (
    (an.length - vorhanden ? uebersetzer2('automatisierung.karte.aufgabe.ergebnis', { als, anzahl: an.length - vorhanden }) : '') +
    (ohneLeserecht ? ` ${uebersetzer2('automatisierung.karte.aufgabe.ohne-leserecht', { anzahl: ohneLeserecht })}` : '') +
    (vorhanden ? ` ${uebersetzer2('automatisierung.karte.aufgabe.vorhanden', { anzahl: vorhanden })}` : '') +
    (admins ? ` ${uebersetzer2('automatisierung.karte.aufgabe.an-admins', { anzahl: admins })}` : '')
  ).trim();
};

/* ---------- Benachrichtigungen (#678, Paket „Benachrichtigungen“) ---------- */

DANN_AUSFUEHRER.zusammenfassung = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'zusammenfassung') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  const benutzer = typeof c.daten.benutzer === 'string' ? c.daten.benutzer : null;
  if (!benutzer) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.zusammenfassung.ohne-benutzer'));
  if (!c.dienst.zusammenfassungAn) throw new Fachfehler(500, uebersetzer2('automatisierung.karte.zusammenfassung.fehlt'));
  const r = await c.dienst.zusammenfassungAn(benutzer, c.trocken);
  return r.grund;
};

DANN_AUSFUEHRER.favoriten = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'favoriten') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  if (!c.mappe) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.favoriten.ohne-mappe'));
  const von = typeof c.daten.von === 'string' ? c.daten.von : null;
  if (!von) return uebersetzer2('automatisierung.karte.favoriten.niemand');
  if (c.trocken) return uebersetzer2('automatisierung.karte.favoriten.trocken');
  const n = await c.dienst.ohneEmpfaenger.favoritenMelden(c.mappe.id, von, k.rollen ?? []);
  return n
    ? uebersetzer2('automatisierung.karte.favoriten.ergebnis', { anzahl: n })
    : uebersetzer2('automatisierung.karte.favoriten.niemand');
};

DANN_AUSFUEHRER.anmeldeschutz = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'anmeldeschutz') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  if (!c.dienst.anmeldeschutzMelden) throw new Fachfehler(500, uebersetzer2('automatisierung.karte.anmeldeschutz.fehlt'));
  return (await c.dienst.anmeldeschutzMelden(k.was, c.daten, c.trocken)).grund;
};

/* ---------- Paket nach Zeitplan ausführen (#1082) ---------- */

/** Karte aus dem Paket (#680): Name für den Verlauf und nur Werte der Felder, die die Karte im Manifest nennt. */
function paketKarteDaten(karten: PaketKarte[] | undefined, aufgabe: string | null, werte: Record<string, unknown> | undefined) {
  const karte = karten?.find((x) => x.schluessel === aufgabe);
  return { werte: karte ? kartenWerte(karte, werte) : null, name: karte?.name ?? aufgabe };
}

/** Werte einer Paket-Karte (#680): nur Felder der Karte; Zahl und Ja/Nein umgewandelt, Text höchstens 500 Zeichen. */
function kartenWerte(karte: PaketKarte, werte: Record<string, unknown> | undefined): Record<string, string | number | boolean> {
  const aus: Record<string, string | number | boolean> = {};
  for (const f of karte.felder ?? []) {
    const v = werte?.[f.schluessel];
    if (v === undefined || v === '') continue;
    if (f.typ === 'zahl') {
      const n = Number(v);
      if (Number.isFinite(n)) aus[f.schluessel] = n;
    } else if (f.typ === 'janein') aus[f.schluessel] = v === true || v === 'ja' || v === 'true';
    else aus[f.schluessel] = String(v).slice(0, 500);
  }
  return aus;
}

DANN_AUSFUEHRER.paket = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'paket') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  const a = c.automatisierung;
  // Nur das eigene Paket (Sicherheit): Eine mitgelieferte Automatisierung ruft immer das Paket, das sie mitbringt – auch
  // nach einem Umzug (#1084) und egal, was in der Karte steht.
  const ziel = a.herkunft === 'paket' ? (a.paketId ?? '') : k.paket;
  if (a.herkunft === 'paket' && !ziel) throw new Fachfehler(403, uebersetzer2('automatisierung.karte.paket.nur-eigenes'));
  if (a.wenn.art !== 'zeitplan' || a.wenn.jeBenutzer) throw new Fachfehler(422, uebersetzer2('automatisierung.karte.paket.ohne-zeitplan'));
  const p = (await c.dienst.kern.repo.listePakete()).find((x) => x.id === ziel);
  if (!p) throw new KarteLeer(uebersetzer2('automatisierung.karte.paket.nicht-installiert', { paket: ziel }));
  if (!p.laeufer?.ereignisse.includes('zeitplan.ausgefuehrt'))
    throw new KarteLeer(uebersetzer2('automatisierung.karte.paket.ohne-ereignis', { name: p.name }));
  const datum = typeof c.daten.tag === 'string' ? c.daten.tag : heuteIn();
  const zeitpunkt = typeof c.daten.zeitpunkt === 'string' ? c.daten.zeitpunkt : zeitpunktIn(datum, a.wenn.uhrzeit);
  const aufgabe = k.aufgabe ?? null;
  const { werte, name: aufgabeName } = paketKarteDaten(p.laeufer.karten, aufgabe, k.werte);
  const zeile = { name: p.name, aufgabe: aufgabeName ?? '–', datum: tagVon(`${datum}T12:00:00Z`) };
  if (c.trocken) return uebersetzer2('automatisierung.karte.paket.trocken', zeile);
  // Nur Ids, Kennung und Zeit – nie Inhalte der Ablage. Feste Id je Automatisierung, Karte und Tag: Läuft der Zeitplan auf
  // zwei Servern oder wird der Lauf wiederholt, bekommt das Paket den Tag trotzdem nur einmal.
  const id = uuidAus(`zeitplan.ausgefuehrt|${a.id}|${k.id}|${typeof c.daten.tag === 'string' ? c.daten.tag : c.ereignisId}`);
  await c.dienst.ereignisseDienst.auftrag(
    p.id,
    'zeitplan.ausgefuehrt',
    { automatisierung: a.id, aufgabe, zeitpunkt, datum, ...(werte ? { werte } : {}) },
    id,
  );
  return uebersetzer2('automatisierung.karte.paket.ergebnis', zeile);
};

/* ---------- Werkbank (#677) ---------- */

DANN_AUSFUEHRER.sicherung = async (k: DannKarte, c: KartenKontext) => {
  if (k.art !== 'sicherung') throw new Fachfehler(500, t('meldungen.automatisierungkarten.falsche-karte'));
  if (!c.werkbank) throw new Fachfehler(500, uebersetzer2('automatisierung.karte.sicherung.fehlt'));
  if (c.trocken) return uebersetzer2('automatisierung.karte.sicherung.trocken');
  const r = await c.werkbank.sicherungAnstossen(uebersetzer2('automatisierung.karte.sicherung.von', { name: c.automatisierung.name }));
  return r === 'laeuft'
    ? uebersetzer2('automatisierung.karte.sicherung.laeuft')
    : uebersetzer2('automatisierung.karte.sicherung.angestossen');
};
