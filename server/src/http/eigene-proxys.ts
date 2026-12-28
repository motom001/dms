import type { Einstellungen } from '../einstellungen/einstellungen';
import type { Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { gatewayBeobachtung, normaleAdresse } from './gateway';

/**
 * Ein Reverse-Proxy zählt nur, wenn ihn jemand ausdrücklich genannt hat (#2599): in `ABLAGO_TRUST_PROXY` oder in der
 * Werkbank unter Anmeldeschutz mit „Das ist mein Proxy“. Ohne das dient die von ihm gemeldete Adresse nur dazu,
 * Fehlversuche getrennt zu zählen (`req.ip`); eine Ausnahme beim Anmeldeschutz gibt sie nicht.
 */

const EINSTELLUNG = 'eigene_proxys';
/** Änderungen aus einem anderen Prozess gelten spätestens danach auch hier. */
const GUELTIG_MS = 10_000;
const HOECHSTENS = 20;
const log = protokoll.modul('system');

export interface EigenerProxy {
  adresse: string;
  von: string;
  am: string;
}

/** Die in der Werkbank bestätigten Proxys; im Arbeitsspeicher, damit die Prüfung je Anfrage nicht wartet. */
export class EigeneProxys {
  private speicher: Einstellungen | null = null;
  private eintraege: EigenerProxy[] = [];
  private adressen = new Set<string>();
  private gelesen = -Infinity;

  constructor(private readonly jetzt: () => number = Date.now) {}

  /** Beim Start: ab jetzt aus den Einstellungen. */
  async verbinde(speicher: Einstellungen) {
    this.speicher = speicher;
    await this.lade();
  }

  private uebernimm(liste: EigenerProxy[]) {
    this.eintraege = liste;
    this.adressen = new Set(liste.map((x) => normaleAdresse(x.adresse)));
  }

  private async lade() {
    this.gelesen = this.jetzt();
    if (!this.speicher) return;
    const roh = await this.speicher.lies(EINSTELLUNG);
    this.uebernimm(Array.isArray(roh) ? (roh as EigenerProxy[]).filter((x) => typeof x?.adresse === 'string') : []);
  }

  /** Ist diese Adresse als Proxy bestätigt? Liest veraltete Angaben im Hintergrund nach. */
  ist(adresse: string | undefined): boolean {
    if (this.speicher && this.jetzt() - this.gelesen > GUELTIG_MS)
      void this.lade().catch(() => {
        // Datenbank gerade nicht erreichbar: Der letzte Stand gilt weiter, die nächste Anfrage versucht es wieder.
      });
    return this.adressen.has(normaleAdresse(adresse));
  }

  async liste(): Promise<EigenerProxy[]> {
    await this.lade();
    return [...this.eintraege];
  }

  private async schreibe(liste: EigenerProxy[]) {
    await this.speicher?.schreibe(EINSTELLUNG, liste);
    this.uebernimm(liste);
  }

  async bestaetige(adresse: string, von: string): Promise<void> {
    const a = normaleAdresse(adresse);
    const alt = await this.liste();
    if (alt.some((x) => x.adresse === a)) return;
    if (alt.length >= HOECHSTENS) throw new Fachfehler(422, t('meldungen.proxy.zu-viele', { anzahl: HOECHSTENS }));
    await this.schreibe([...alt, { adresse: a, von, am: new Date(this.jetzt()).toISOString() }]);
    log.info('Reverse-Proxy bestätigt', { adresse: a, von });
  }

  async entferne(adresse: string, von: string): Promise<boolean> {
    const a = normaleAdresse(adresse);
    const alt = await this.liste();
    const neu = alt.filter((x) => x.adresse !== a);
    if (neu.length === alt.length) return false;
    await this.schreibe(neu);
    log.info('Reverse-Proxy entfernt', { adresse: a, von });
    return true;
  }
}

/** Die bestätigten Proxys dieser Installation. */
export const eigeneProxys = new EigeneProxys();

/** Gateway, das in den letzten 24 Stunden Anfragen weitergab, ohne als Proxy bestätigt zu sein – für die Werkbank. */
export async function unbestaetigtesGateway(zustand?: Kurzzustand) {
  const stand = await gatewayBeobachtung.stand(zustand);
  return stand && !eigeneProxys.ist(stand.adresse) ? stand : null;
}
