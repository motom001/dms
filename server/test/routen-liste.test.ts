/**
 * Routenliste des Servers (#960): Beim Aufteilen von routen.ts in Fachdateien darf keine Route verloren gehen oder
 * doppelt hinzukommen, und jede nennt ihre Zugriffsstufe.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { routen } from '../src/http/routen';

/**
 * Alle Routen mit Zugriffsstufe, aus der Routentabelle (`charakter/routen-tabelle.json`, #1278). Früher stand hier nur
 * ihre Zahl; die änderte jeder PR mit einer neuen Route an derselben Stelle, und nach jedem Merge waren die anderen
 * offenen PRs im Konflikt (#1665). Eine neue Route bekommt ihre eigene Zeile in der Tabelle (neu schreiben mit
 * `CHARAKTER_SCHREIBEN=1 npm run test:datei -w server -- test/routen-tabelle-charakter.test.ts`).
 */
const TABELLE = fileURLToPath(new URL('./charakter/routen-tabelle.json', import.meta.url));
const ROUTEN = (JSON.parse(readFileSync(TABELLE, 'utf8')) as { routen: string[] }).routen.map((z) => z.split(' ').slice(0, 3).join(' '));

/**
 * Alle Routen ohne Anmeldung (`zugang: 'offen'`) mit Grund (#1029). Eine neue offene Route oder ein Wechsel der Stufe
 * macht den Test rot: Dann gehört sie bewusst hierher, mit einem Satz Begründung im PR. Durchgesehen von Sicherheit
 * am 10.11.2026. „Code“ heißt: der Handler prüft selbst einen Code, Schlüssel oder state.
 */
const OFFEN: Record<string, string> = {
  'GET /api/gesundheit': 'Gesundheit für Docker und Lastverteiler; nur ok und ein gekürzter Hash des Stands',
  'GET /api/wartung': 'Hinweis auf Wartung für die Anmeldeseite',
  'GET /api/sprache': 'Sprache der Anmeldeseite',
  'GET /api/sprache/texte/:kennung': 'Texte der Oberfläche vor der Anmeldung',
  'GET /api/konto/status': 'Anmeldeseite: eingerichtet?, Anbieter, Marke; Version und Konto nur angemeldet',
  'GET /api/pc': 'Ablago am PC (#1960): nur die Zugriffsstufe, ohne PC-Betrieb null',
  'POST /api/pc/anmelden': 'Ablago am PC (#1960): Anmelden mit dem Einmal-Link des Starters (nur gültig, wer die Datei lesen kann)',
  'POST /api/einrichtung/code': 'Einrichtungsassistent: Code prüfen, nur solange nicht eingerichtet',
  'POST /api/geraete/koppeln': 'Gerät koppeln (#1921): Code anfragen; das Gerät kennt nur die Adresse, die Person bestätigt angemeldet',
  'POST /api/geraete/koppeln/abholen': 'Gerät koppeln (#1921): Schlüssel nur mit dem Abholgeheimnis und erst nach der Bestätigung',
  'POST /api/v1/geraete/koppeln': 'Gerät koppeln (#1921), öffentliche API: wie POST /api/geraete/koppeln',
  'POST /api/v1/geraete/koppeln/abholen': 'Gerät koppeln (#1921), öffentliche API: wie POST /api/geraete/koppeln/abholen',
  'POST /api/einrichtung/pruefen': 'Einrichtungsassistent, mit Code (danach nur Gesamte Verwaltung)',
  'POST /api/einrichtung/datei/lesen': 'Einrichtungsassistent, mit Code',
  'POST /api/einrichtung/datei/schreiben': 'Einrichtungsassistent, mit Code',
  'GET /api/einrichtung/pakete': 'Einrichtungsassistent, mit Code',
  'POST /api/einrichtung/pakete/katalog': 'Einrichtungsassistent, mit Code; nur der offizielle Katalog',
  'POST /api/einrichtung/pakete/plan': 'Einrichtungsassistent, mit Code',
  'POST /api/einrichtung/pakete/stufen': 'Einrichtungsassistent, mit Code; nur der offizielle Katalog',
  'POST /api/einrichtung/mail/pruefen': 'Einrichtungsassistent, mit Code; nur Anmeldung am Mailserver, nichts gespeichert',
  'POST /api/einrichtung/mail/finden': 'Einrichtungsassistent, mit Code; nur Suche, nichts gespeichert',
  'POST /api/konto/einrichten': 'Erstes Konto anlegen, nur solange nicht eingerichtet',
  'POST /api/konto/anmelden': 'Anmeldung mit Passwort',
  'POST /api/konto/anmelden/code': 'Anmeldung, zweiter Faktor',
  'POST /api/konto/passkey/optionen':
    'Anmeldung mit Passkey (#811): nur Optionen mit einer Herausforderung (5 Minuten, einmal); gesperrte Adressen bekommen keine, Zahl offener begrenzt',
  'POST /api/konto/passkey/anmelden':
    'Anmeldung mit Passkey (#811), auch als zweiter Faktor: Signatur über die Herausforderung; zählt in den Anmeldeschutz',
  'GET /api/konto/anbieter/start': 'Anmeldung über einen Anbieter (OIDC)',
  'GET /api/konto/anbieter/rueckkehr': 'Anmeldung über einen Anbieter, Rückkehr mit state',
  'POST /api/konto/anbieter/verknuepfen': 'Vorhandenes Konto mit dem Anbieter verknüpfen: Kennung der Rückkehr und Passwort des Kontos',
  'POST /api/konsole/passwort': 'Konsole: nur mit Konsolen-Schlüssel und von localhost',
  'GET /api/konsole/ich': 'Konsole: nur mit Konsolen-Schlüssel und von localhost',
  'POST /api/konto/abmelden': 'Abmelden, auch mit abgelaufener Sitzung',
  'POST /api/konto/passwort-vergessen': 'Passwort vergessen (gleiche Antwort für jede Adresse)',
  'GET /api/konto/link/:schluessel': 'Link aus der E-Mail prüfen, mit Schlüssel',
  'POST /api/konto/passwort-setzen': 'Passwort setzen über den Link, mit Schlüssel',
  'GET /api/designs/:id/logo': 'Logo für die Anmeldeseite; ohne Anmeldung nur das Standard-Design',
  'GET /api/notfall': 'Notfallzugang mit dem Notfallblatt (#815)',
  'POST /api/notfall/pruefen': 'Notfallzugang, mit Notfallcode; Fehleingaben sperren den Adressbereich',
  'POST /api/notfall/einloesen': 'Notfallzugang, mit Notfallcode',
  'GET /api/notfall/blatt': 'Neues Notfallblatt nach dem Einlösen, mit kurzlebigem Schlüssel',
  'GET /api/abruf/anrede': 'Abrufseite für Dritte (#474): nur „du“ oder „Sie“',
  'POST /api/abruf': 'Abrufseite für Dritte, mit Abrufcode',
  'GET /api/abruf/datei': 'Abrufseite für Dritte, mit Abrufcode',
  'POST /api/hochladen':
    'Hochladeseite für Dritte (#2004): Schlüssel (256 Bit, nur sein Hash gespeichert) und wahlweise Passwort im Körper; gleiche Antwort für unbekannte, abgelaufene, widerrufene und volle Links; Fehlversuche je IP-Bereich und Passwörter je Link begrenzt; Antwort nur Name der Ablage, Titel, Text, Grenzen und ein Ticket',
  'POST /api/hochladen/datei':
    'Hochladeseite für Dritte (#2004): nur mit Ticket im Kopf; Ticket, Link und Dateien je Stunde (IP-Bereich und gesamt) prüft `vorab`, bevor der Körper gelesen wird; Höchstzahl atomar; Grenzen wie beim Hochladen',
  'POST /api/aufruf/:kennung':
    'Aufruf von außen (#679): nur wenn die Verwaltung die Adresse ausdrücklich angelegt hat; Kennung 32 Byte Zufall, HMAC-SHA256 über Zeitstempel und Rumpf (5 Minuten, jede Signatur einmal), Bremse je Adresse, IP-Bereich und gesamt über alle Prozesse, 16 KB, einheitliche Ablehnung, Antwort nur „angenommen“',
  'GET /api/wiederherstellung/status': 'Wiederherstellungsbildschirm für alle Besucher; ohne Adresse dessen, der sie gestartet hat',
  'POST /api/wiederherstellung/abschluss-gesehen': 'Wiederherstellungsbildschirm schließen; nur wenn keine läuft',
  'GET /api/wiederherstellung/sicherungen': 'Frisches System: mit Einrichtungscode, sonst Admin mit „Sicherung“',
  'POST /api/wiederherstellung/abgleich': 'Frisches System: mit Einrichtungscode, sonst Admin mit „Sicherung“',
  'POST /api/wiederherstellung/hochladen':
    'Sicherung hochladen (#2270): frisches System mit Einrichtungscode, sonst Admin mit „Sicherung“ im Verwaltungsmodus',
  'PUT /api/wiederherstellung/hochladen/:datei':
    'Sicherung hochladen (#2270): frisches System mit Einrichtungscode, sonst Admin mit „Sicherung“ im Verwaltungsmodus',
  'POST /api/wiederherstellung/hochladen/:datei/fertig':
    'Sicherung hochladen (#2270): frisches System mit Einrichtungscode, sonst Admin mit „Sicherung“ im Verwaltungsmodus',
  'DELETE /api/wiederherstellung/hochladen/:datei':
    'Sicherung hochladen (#2270): frisches System mit Einrichtungscode, sonst Admin mit „Sicherung“ im Verwaltungsmodus',
  'POST /api/wiederherstellung/start': 'Frisches System: mit Einrichtungscode, sonst Admin mit „Sicherung“ und frischer Anmeldung',
  'GET /api/wiederherstellung/ziel': 'Aus einem Ziel außer Haus holen (#2270): nur frisches System, mit Einrichtungscode',
  'POST /api/wiederherstellung/ziel/vorbereiten':
    'Aus einem Ziel außer Haus holen (#2270): nur frisches System, mit Einrichtungscode; nur WebDAV oder S3 aus dem signierten offiziellen Katalog',
  'POST /api/wiederherstellung/ziel/auflisten': 'Aus einem Ziel außer Haus holen (#2270): nur frisches System, mit Einrichtungscode',
  'POST /api/wiederherstellung/ziel/holen': 'Aus einem Ziel außer Haus holen (#2270): nur frisches System, mit Einrichtungscode',
  'GET /api/wiederherstellung/ziel/lauf': 'Aus einem Ziel außer Haus holen (#2270): nur frisches System, mit Einrichtungscode',
  'POST /api/wiederherstellung/ziel/verwerfen': 'Aus einem Ziel außer Haus holen (#2270): nur frisches System, mit Einrichtungscode',
  'GET /api/oauth/postfach/rueckruf': 'Rückruf des Mail-Anbieters; state, Bindungs-Cookie und Person werden geprüft',
  'GET /api/openapi.json': 'Beschreibung der öffentlichen API',
  'GET /api/v1/openapi.json': 'Beschreibung der öffentlichen API',
};

describe('Routenliste (#960)', () => {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  const alle = routen(d, konten, {});

  it('jede Route steht mit ihrer Zugriffsstufe in der Routentabelle, keine fehlt (#1665)', () => {
    assert.ok(ROUTEN.length > 700, `nur ${ROUTEN.length} Routen in der Tabelle`);
    const ist = alle.map((r) => `${r.methode} ${r.pfad} ${String(r.zugang)}`);
    const neu = ist.filter((k) => !ROUTEN.includes(k));
    const weg = ROUTEN.filter((k) => !ist.includes(k));
    assert.deepEqual(neu, [], 'Neue Route oder neue Zugriffsstufe: Routentabelle neu schreiben und den Unterschied prüfen');
    assert.deepEqual(weg, [], 'Route fehlt oder hat eine andere Zugriffsstufe');
    assert.equal(alle.length, ROUTEN.length, 'Zahl der Routen wie in der Routentabelle');
  });

  it('jede Route mit Zugriffsstufe und Handler', () => {
    for (const r of alle) {
      assert.ok(['offen', 'angemeldet', 'admin'].includes(r.zugang), `${r.methode} ${r.pfad}: zugang = ${String(r.zugang)}`);
      assert.equal(typeof r.handler, 'function', `${r.methode} ${r.pfad}: ohne Handler`);
    }
  });

  it('keine Kombination aus Methode und Adresse doppelt', () => {
    const gesehen = new Set<string>();
    const doppelt = alle.map((r) => `${r.methode} ${r.pfad}`).filter((k) => (gesehen.has(k) ? true : (gesehen.add(k), false)));
    assert.deepEqual(doppelt, []);
  });

  it('Routen ohne Anmeldung genau wie in der festen Liste (#1029)', () => {
    const offen = alle
      .filter((r) => r.zugang === 'offen')
      .map((r) => `${r.methode} ${r.pfad}`)
      .sort();
    const neu = offen.filter((k) => !(k in OFFEN));
    const weg = Object.keys(OFFEN).filter((k) => !offen.includes(k));
    assert.deepEqual(neu, [], 'Neue Route ohne Anmeldung: bewusst in OFFEN eintragen, mit Grund, und im PR begründen');
    assert.deepEqual(weg, [], 'Route ist nicht mehr offen oder fehlt: aus OFFEN streichen');
    for (const [k, grund] of Object.entries(OFFEN)) assert.ok(grund.trim().length >= 10, `${k}: Grund fehlt`);
  });
});
