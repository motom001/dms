/**
 * Schutzart der Anmeldung (#1963, #1964; Teil von `Konten`): zwischen „E-Mail und Passwort“ und „Nur ein Passwort“
 * wechseln, das Passwort bewusst abschalten und wieder einschalten, Kennworthinweis setzen.
 */
import { KontenAnmeldung } from './anmeldung';
import { KENNWORTHINWEIS, pruefeHinweis, pruefePasswortRegeln, sicherheitslog } from './hilfen';
import type { Benutzer } from '../../../shared/src/model';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { hatEchteEmail, type Schutzart } from '../../../shared/src/schutzart';
import { istRuhezeit } from '../../../shared/src/ruhezeit';
import { hashePasswort } from '../anmeldung/passwort';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { nachweis } from '../protokoll/nachweisjournal';

/** Was Mein Konto → Anmeldung zeigt (#1963, #1964). */
export interface SchutzartStand {
  schutzart: Schutzart;
  /** Zahl der Konten, die zählen (aktive Personen). Abschalten geht nur bei genau einem. */
  konten: number;
  /** Konten ohne E-Mail-Adresse: Vor „E-Mail und Passwort“ braucht jedes eine. */
  ohneEmail: string[];
  /** Eigener Kennworthinweis (leer ohne). */
  hinweis: string;
}

export abstract class KontenSchutzart extends KontenAnmeldung {
  async schutzartStand(ich: Benutzer): Promise<SchutzartStand> {
    const schutzart = await this.wirksameSchutzart();
    const k = await this.konten();
    return {
      schutzart,
      konten: k.length,
      ohneEmail: k.filter((b) => !hatEchteEmail(b.email)).map((b) => b.name),
      hinweis: await this.kennworthinweis(ich.id),
    };
  }

  /**
   * Zwischen „E-Mail und Passwort“ (`voll`) und „Nur ein Passwort“ wechseln (#1963) – nur mit „Gesamte Verwaltung“ im
   * Verwaltungsmodus (die Route). „E-Mail und Passwort“ nur, wenn jedes Konto eine E-Mail-Adresse hat.
   */
  async setzeSchutzart(ich: Benutzer, ziel: unknown): Promise<SchutzartStand> {
    if (!hatGesamt(ich)) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
    if (ziel !== 'voll' && ziel !== 'passwort') throw new Fachfehler(422, t('anmeldung.schutzart.fehler.unbekannt'));
    const vorher = await this.wirksameSchutzart();
    if (vorher === 'ohne') throw new Fachfehler(409, t('anmeldung.schutzart.fehler.erst-einschalten'));
    if (ziel === 'voll') {
      const ohne = (await this.konten()).filter((b) => !hatEchteEmail(b.email)).map((b) => b.name);
      if (ohne.length)
        throw new Fachfehler(409, t('anmeldung.schutzart.fehler.ohne-email', { namen: ohne.join(', ') }), { ohneEmail: ohne });
    }
    if (vorher !== ziel) {
      await this.schreibeSchutzart(ziel);
      sicherheitslog.warn('Schutzart der Anmeldung geändert', { vorher, nachher: ziel, von: ich.email });
      void nachweis('zugang.rechte', { was: 'schutzart', vorher, nachher: ziel, von: ich.email });
    }
    return this.schutzartStand(ich);
  }

  /** Abmelden nach Ruhezeit ändern (#2604). `frisch` prüft beim Verlängern die frische Anmeldung, wie bei den Sperren. */
  async setzeRuhezeit(ich: Benutzer, tage: unknown, frisch: () => void): Promise<{ tage: number }> {
    if (!istRuhezeit(tage)) throw new Fachfehler(422, t('anmeldung.ruhezeit.fehler.unbekannt'));
    const vorher = await this.ruhezeit();
    if (vorher !== tage) {
      if (tage > vorher) frisch();
      await this.schreibeRuhezeit(tage);
      sicherheitslog.warn('Abmelden nach Ruhezeit geändert', { vorher, nachher: tage, von: ich.email });
      void nachweis('zugang.rechte', { was: 'ruhezeit', vorher, nachher: tage, von: ich.email });
    }
    return { tage };
  }

  /**
   * Passwort bewusst abschalten (#1964): nur, solange es genau ein Konto gibt – das eigene – und nur nach der Warnung
   * (`verstanden`). Das Passwort bleibt gespeichert; ein zweites Konto schaltet es wieder ein.
   */
  async passwortAbschalten(ich: Benutzer, e: { verstanden?: unknown }): Promise<SchutzartStand> {
    if (!hatGesamt(ich)) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
    if (e.verstanden !== true) throw new Fachfehler(422, t('anmeldung.schutzart.fehler.warnung'));
    const k = await this.konten();
    if (k.length !== 1 || k[0].id !== ich.id) throw new Fachfehler(409, t('anmeldung.schutzart.fehler.mehrere-konten'));
    const vorher = await this.schutzart();
    if (vorher !== 'ohne') {
      await this.schreibeSchutzart('ohne');
      sicherheitslog.warn('Passwort abgeschaltet: jeder im Netzwerk kommt ohne Anmeldung hinein', { vorher, von: ich.email });
      void nachweis('zugang.rechte', { was: 'schutzart', vorher, nachher: 'ohne', von: ich.email });
    }
    return this.schutzartStand(ich);
  }

  /**
   * Passwort wieder einschalten (#1964): danach gilt „Nur ein Passwort“. Mit `passwort` setzt die Person zugleich ein
   * neues – aber nur, wenn bisher keins gilt (#1995): Das Passwort ist abgeschaltet, oder das Konto hat noch keins
   * (Konto „Ich“ am Windows-PC, #1960). Wer schon eins hat, ändert es unter „Passwort ändern“ mit dem bisherigen.
   * Ein neues Passwort beendet wie dort alle anderen Sitzungen und meldet sich per Mail; `hinweis` ersetzt den
   * Kennworthinweis.
   */
  async passwortEinschalten(
    ich: Benutzer,
    e: { passwort?: unknown; hinweis?: unknown },
    aktuelleSitzung?: string,
    mailLog: (m: string) => void = () => {},
  ): Promise<SchutzartStand> {
    if (!hatGesamt(ich)) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
    const vorher = await this.schutzart();
    const neu = e.passwort !== undefined && e.passwort !== '' ? pruefePasswortRegeln(e.passwort) : null;
    if (!neu && !ich.hatPasswort) throw new Fachfehler(422, t('anmeldung.schutzart.fehler.passwort-noetig'));
    if (neu && vorher !== 'ohne' && ich.hatPasswort) throw new Fachfehler(409, t('anmeldung.schutzart.fehler.schon-gesetzt'));
    if (neu) {
      const hinweis = pruefeHinweis(e.hinweis, neu);
      await this.repo.setzeHash(ich.id, await hashePasswort(neu));
      await this.repo.setzeEinstellung(ich.id, KENNWORTHINWEIS, hinweis || null);
      await this.nachNeuemPasswort(ich, aktuelleSitzung, mailLog);
    }
    if (vorher === 'ohne') {
      await this.schreibeSchutzart('passwort');
      sicherheitslog.warn('Passwort wieder eingeschaltet', { von: ich.email, neuesPasswort: !!neu });
      void nachweis('zugang.rechte', { was: 'schutzart', vorher, nachher: 'passwort', von: ich.email });
    }
    return this.schutzartStand(ich);
  }

  /** Nach einem neu gesetzten Passwort (#1995): andere Sitzungen beenden, Mail „Passwort geändert“ (in `KontenProfil`). */
  protected abstract nachNeuemPasswort(ich: Benutzer, aktuelleSitzung: string | undefined, mailLog: (m: string) => void): Promise<void>;

  /**
   * Eigenen Kennworthinweis setzen oder entfernen (#1963): nur mit dem aktuellen Passwort – so lässt sich prüfen, dass
   * der Hinweis es nicht verrät.
   */
  async setzeKennworthinweis(ich: Benutzer, e: { hinweis?: unknown; passwort?: unknown }): Promise<{ hinweis: string }> {
    await this.pruefeEigenesPasswort(ich, e.passwort);
    const hinweis = pruefeHinweis(e.hinweis, typeof e.passwort === 'string' ? e.passwort : '');
    await this.repo.setzeEinstellung(ich.id, KENNWORTHINWEIS, hinweis || null);
    sicherheitslog.info(hinweis ? 'Kennworthinweis gesetzt' : 'Kennworthinweis entfernt', { person: ich.email });
    return { hinweis };
  }
}
