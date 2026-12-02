/**
 * Betriebszustand (#1822): Version von Ablago, installierte Pakete, Sicherung und Warnungen der Übersicht – nur Codes und
 * Zahlen, für Home Assistant (Gerät „Ablago · System“, dms-clients #54) oder ein Monitoring-Werkzeug.
 *
 * - Über die API nur mit einem Schlüssel der Stufe „Betriebszustand“; andere Schlüssel bekommen 403. Ohne Schlüssel (in der
 *   eigenen Sitzung) für jede Person, die verwaltet – praktisch zum Nachsehen, was der Schlüssel liefert.
 * - Die Bereiche gelten bei jeder Abfrage neu: Pakete nur mit dem Bereich „Pakete“, Sicherung nur mit „Sicherung“, Warnungen
 *   nur aus den eigenen Bereichen (wie die Übersicht). Verwaltet die Person nichts mehr, kommt 403.
 * - Ablago fragt dafür nirgends nach außen: Ob es eine neuere Version gibt, fragt der Client selbst (Ablago bei GitHub, Pakete
 *   im Katalog, den `katalog` nennt).
 * - ETag und 304 wie beim Zähler, damit häufiges Nachfragen nichts überträgt.
 */
import { createHash } from 'node:crypto';
import type { Benutzer } from '../../../shared/src/model';
import { darfBereich, darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { sicherungszustand, warnungenAus, type Betriebszustand, type UebersichtEingabe } from '../../../shared/src/betriebszustand';
import { BETRIEB } from '../anmeldung/apischluessel';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { ich, passtEtag } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';

/** Pfad der eigenen Schnittstelle; über /api/v1 als GET /api/v1/betrieb/zustand. */
const BETRIEB_INTERN = '/api/betrieb/zustand';

/** Antwort aus den Daten der Übersicht und den installierten Paketen – ohne freien Text. */
async function betriebszustand(k: RoutenKontext, wer: Benutzer, u: UebersichtEingabe & { version?: { version?: string } }) {
  const pakete = darfBereich(wer, 'pakete')
    ? (await k.dienst.kern.repo.listePakete())
        .map((p) => ({ id: p.id, name: p.name, version: p.version, katalog: p.herkunft.art === 'katalog' ? p.herkunft.url : null }))
        .sort((a, b) => a.id.localeCompare(b.id))
    : null;
  const z: Betriebszustand = {
    ablago: { version: u.version?.version ?? '' },
    pakete,
    sicherung: darfBereich(wer, 'sicherung') && u.sicherung ? sicherungszustand(u.sicherung) : null,
    warnungen: warnungenAus(u, darfBereich(wer, 'verschluesselung')),
  };
  return z;
}

export function betriebszustandRouten(k: RoutenKontext, uebersicht: (wer: Benutzer) => Promise<object>): Route[] {
  return [
    {
      methode: 'GET',
      pfad: BETRIEB_INTERN,
      zugang: 'angemeldet',
      // Nachgefragt im Takt: zählt nicht als Aktivität.
      still: true,
      handler: async (a) => {
        if (a.apiSchluessel && a.apiSchluessel.recht !== BETRIEB) throw new Fachfehler(403, t('api.betrieb.nur-schluessel'));
        // Bei jeder Abfrage neu (#818): Rechte der Person jetzt, nie Verwaltungsrechte des Schlüssels.
        const wer = ich(a);
        if (!darfVerwalten(wer)) throw new Fachfehler(403, t('api.betrieb.nicht-verwaltend'));
        const z = await betriebszustand(k, wer, (await uebersicht(wer)) as UebersichtEingabe);
        const etag = `"${createHash('sha256').update(JSON.stringify(z)).digest('base64url').slice(0, 27)}"`;
        const koepfe = { etag, 'cache-control': 'private, no-cache' };
        if (passtEtag(a.kopf?.('if-none-match'), etag)) return { status: 304, koepfe };
        return { status: 200, body: z, koepfe };
      },
    },
  ];
}
