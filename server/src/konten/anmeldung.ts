/**
 * Einrichten und Anmelden (#1278, Teil von `Konten`): Passwort, Anbieter (#241), zweiter Schritt mit Code (#242) und
 * neue Sitzung.
 */
import { randomUUID } from 'node:crypto';
import { KontenBasis } from './basis';
import {
  type Geraet,
  OHNE_GERAET,
  pruefeEmail,
  pruefePasswortRegeln,
  text,
  log,
  schutzGesamt,
  ZWEITER_SCHRITT,
  type ZweiterSchritt,
  ZWEITER_SCHRITT_MS,
  pruefeHinweis,
  ohneEmailAdresse,
  KENNWORTHINWEIS,
  zaehltAlsKonto,
  sicherheitslog,
  type Verknuepfung,
  type OffeneVerknuepfung,
  type VerknuepftDurch,
  ANBIETER_VERKNUEPFEN,
  ANBIETER_VERKNUEPFEN_MS,
} from './hilfen';
import { hatEchteEmail, hinweisVerraetPasswort, istLeicht } from '../../../shared/src/schutzart';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { GESAMT, darfVerwalten, verwaltungText, hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { hashePasswort, hasheSchluessel, neuerSchluessel } from '../anmeldung/passwort';
import type { Benutzer } from '../../../shared/src/model';
import type { AnbieterIdentitaet, OidcEinstellung } from '../anmeldung/oidc';
import { hashe } from '../zwischenspeicher/kurzzustand';

/** Hat die Verwaltung das Verknüpfen ohne Passwort erlaubt, und gilt das noch? */
const istErlaubt = (b: Benutzer) => !!b.anbieterFreiBis && Date.parse(b.anbieterFreiBis) > Date.now();

/** Einrichten, Anmelden und neue Sitzungen. */
export abstract class KontenAnmeldung extends KontenBasis {
  async einrichtungNoetig() {
    return (await this.repo.anzahlBenutzer()) === 0;
  }

  /**
   * Erster Aufruf: legt die erste Person an und meldet sie an. Schutzart (#1963): `voll` mit E-Mail-Adresse und Passwort
   * (Vorgabe, wie bisher) oder `passwort` – dann reicht ein Passwort, die E-Mail-Adresse ist freiwillig, dazu ein
   * freiwilliger Kennworthinweis. „Ohne Passwort“ gibt es beim Einrichten nie (#1964).
   */
  async einrichten(
    e: { email?: unknown; name?: unknown; passwort?: unknown; schutzart?: unknown; hinweis?: unknown },
    info: Geraet = OHNE_GERAET,
  ) {
    if (!(await this.einrichtungNoetig())) throw new Fachfehler(409, t('meldungen.konten.die-einrichtung-ist-bereits'));
    const schutzart = e.schutzart === 'passwort' ? 'passwort' : 'voll';
    const passwort = pruefePasswortRegeln(e.passwort);
    const email = schutzart === 'passwort' && !text(e.email) ? ohneEmailAdresse() : pruefeEmail(e.email);
    const hinweis = schutzart === 'passwort' ? pruefeHinweis(e.hinweis, passwort) : '';
    // #818: Die erste Person bekommt „Gesamte Verwaltung“ – ein eigenes Admin-Konto gibt es nicht mehr.
    const benutzer = await this.repo.legeBenutzerAn({
      id: randomUUID(),
      email,
      name: text(e.name).slice(0, 120) || (hatEchteEmail(email) ? email : t('anmeldung.schutzart.name-standard')),
      verwaltung: [GESAMT],
      passwortHash: await hashePasswort(passwort),
    });
    await this.schreibeSchutzart(schutzart);
    if (hinweis) await this.repo.setzeEinstellung(benutzer.id, KENNWORTHINWEIS, hinweis);
    await this.repo.notiereAnmeldung(benutzer.id);
    await this.spiegle(benutzer, benutzer.id);
    // Gleich im Verwaltungsmodus (#819): Der Einrichtungsassistent richtet danach weiter ein.
    const schluessel = await this.neueSitzung(benutzer.id, { ...info, voll: true });
    await this.beginneFuerEinrichtung(schluessel, benutzer.email);
    sicherheitslog.info('Schutzart der Anmeldung beim Einrichten gewählt', { schutzart });
    return { benutzer, schluessel };
  }

  /** Neue Sitzung gleich im Verwaltungsmodus (#819, am PC #2484): für den offenen Einrichtungsassistenten. */
  private async beginneFuerEinrichtung(schluessel: string, person: string) {
    const jetzt = new Date();
    await this.repo.setzeSitzungsVerwaltung(hasheSchluessel(schluessel), {
      verwaltungSeit: jetzt,
      verwaltungAktiv: jetzt,
      verwaltungBestaetigt: jetzt,
    });
    sicherheitslog.info('Verwaltungsmodus begonnen', { person, imVerwaltungsmodus: true, anmeldung: 'Einrichtung' });
  }

  /**
   * Ablago am PC (#1960): Beim ersten Start legt Ablago selbst das Konto „Ich“ mit „Gesamte Verwaltung“ an – ohne
   * Passwort und ohne echte E-Mail-Adresse (die Endung `.invalid` gibt es nie). Angemeldet wird mit dem Einmal-Link des
   * Starters (anmeldenAmPc); ein Passwort braucht es erst für die Zugriffsstufen 2 und 3.
   */
  async einrichtenAmPc(name: string) {
    if (!(await this.einrichtungNoetig())) throw new Fachfehler(409, t('meldungen.konten.die-einrichtung-ist-bereits'));
    const benutzer = await this.repo.legeBenutzerAn({
      id: randomUUID(),
      email: ohneEmailAdresse(),
      name,
      verwaltung: [GESAMT],
      passwortHash: null,
    });
    await this.spiegle(benutzer, benutzer.id);
    // Schutzart „Passwort“ (#1964): Ohne Passwort kommt so niemand über die Anmeldeseite hinein – nur der Einmal-Link.
    await this.schreibeSchutzart('passwort');
    return benutzer;
  }

  /**
   * Anmeldung am PC (#1960) mit dem Einmal-Link des Starters: ohne Passwort, ohne zweiten Schritt, nur aktive Konten.
   * `einrichtung`: Der Assistent ist noch offen – dann gleich im Verwaltungsmodus, wie nach „Dein Konto“ (#2484).
   */
  async anmeldenAmPc(benutzerId: string, info: Geraet = OHNE_GERAET, einrichtung = false) {
    const benutzer = await this.repo.holeBenutzer(benutzerId);
    if (!benutzer?.aktiv) throw new Fachfehler(409, t('meldungen.pc.kein-konto'));
    await this.repo.notiereAnmeldung(benutzer.id);
    const schluessel = await this.neueSitzung(benutzer.id, { ...info, voll: true });
    if (einrichtung && hatGesamt(benutzer)) await this.beginneFuerEinrichtung(schluessel, benutzer.email);
    return { benutzer, schluessel };
  }

  /** Konten, die beim Anmelden zählen (#1963, #1964): aktive Personen. */
  protected async konten() {
    return (await this.repo.listeBenutzer()).filter(zaehltAlsKonto);
  }

  /**
   * Kacheln der Anmeldeseite (#1963): nur in einer leichten Schutzart, nur Id und Name. Bei genau einem Konto keine
   * Kachel – dann zeigt die Seite nur das Passwortfeld (die Liste hat dann einen Eintrag ohne Namen).
   */
  async anmeldeKonten(): Promise<Array<{ id: string; name: string }> | null> {
    if (!istLeicht(await this.wirksameSchutzart())) return null;
    const k = await this.konten();
    if (k.length === 1) return [{ id: k[0].id, name: '' }];
    return k
      .map((b) => ({ id: b.id, name: b.name || (hatEchteEmail(b.email) ? b.email : '') }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /**
   * Anmelden. Mit E-Mail-Adresse wie bisher; in einer leichten Schutzart (#1963) auch mit der Id einer Kachel (`konto`)
   * oder – bei genau einem Konto – nur mit dem Passwort. Ist das Passwort abgeschaltet (#1964), reicht der Aufruf.
   * Fehlversuche zählen immer in die Anmeldesperre (#240), je E-Mail-Adresse des Kontos.
   */
  async anmelden(e: { email?: unknown; passwort?: unknown; konto?: unknown }, ip: string, geraet = '') {
    const leicht = !text(e.email) ? await this.leichtesKonto(e.konto) : null;
    if (leicht?.ohnePasswort) return this.nachErstemFaktor(leicht.benutzer, { ip, geraet });
    const email = leicht ? leicht.benutzer.email.toLowerCase() : text(e.email).toLowerCase();
    const passwort = typeof e.passwort === 'string' ? e.passwort : '';
    // Vorab gezählt (#956): Auch gleichzeitige Anfragen kommen nicht an der Grenze vorbei.
    const v = await this.sperre.versuch(email, ip);
    const treffer = email ? await this.repo.holeHash(email) : undefined;
    const ok = await this.passwortStimmt(treffer?.benutzer.id, passwort, treffer?.hash, () => this.sperre.zurueck(email, ip, v));
    if (!ok || !treffer || !treffer.benutzer.aktiv) {
      await this.sperre.fehlschlag(email, ip, !!treffer?.benutzer.aktiv, v);
      // Kennworthinweis (#1963): erst nach einem Fehlversuch, nur in der Schutzart „Nur ein Passwort“.
      const hinweis = leicht && treffer ? await this.kennworthinweis(treffer.benutzer.id) : '';
      throw new Fachfehler(401, t('anmeldung.fehler.falsch'), hinweis ? { hinweis } : undefined);
    }
    await this.sperre.erfolg(email, ip, v);
    // Anbieter (#241): Passwort nur noch für Personen, die verwalten dürfen (Notzugang, #818)?
    const a = await this.anbieter();
    if (a?.lokalNurAdmins && !darfVerwalten(treffer.benutzer))
      throw new Fachfehler(403, t('anmeldung.fehler.anbieter', { knopf: a.knopf }));
    return this.nachErstemFaktor(treffer.benutzer, { ip, geraet });
  }

  /**
   * Konto für die Anmeldung ohne E-Mail-Adresse (#1963, #1964), oder null in der Schutzart `voll`. Ohne Kachel nur bei
   * genau einem Konto. `ohnePasswort` nur, solange das Passwort abgeschaltet ist und es genau ein Konto gibt – sonst gilt
   * wieder das Passwort (die Schutzart springt dann zurück).
   */
  private async leichtesKonto(konto: unknown): Promise<{ benutzer: Benutzer; ohnePasswort: boolean } | null> {
    const s = await this.wirksameSchutzart();
    if (!istLeicht(s)) return null;
    const k = await this.konten();
    const id = text(konto);
    const b = id ? k.find((x) => x.id === id) : k.length === 1 ? k[0] : undefined;
    if (!b) throw new Fachfehler(401, t(id ? 'anmeldung.fehler.falsch' : 'anmeldung.schutzart.fehler.konto-waehlen'));
    return { benutzer: b, ohnePasswort: s === 'ohne' && k.length === 1 };
  }

  /**
   * Schutzart, die gerade gilt: Ist das Passwort abgeschaltet (#1964), es gibt aber nicht mehr genau ein Konto (zweites
   * Konto angelegt, über einen Anbieter, Notfallzugang, wieder eingeschaltet), gilt wieder „Nur ein Passwort“.
   */
  async wirksameSchutzart() {
    const s = await this.schutzart();
    if (s !== 'ohne' || (await this.konten()).length === 1) return s;
    await this.schreibeSchutzart('passwort');
    sicherheitslog.warn('Passwort wieder eingeschaltet: es gibt jetzt mehr als ein Konto', { schutzart: 'passwort' });
    return 'passwort' as const;
  }

  /** Neues Passwort gesetzt (#1963): Verrät der Kennworthinweis es jetzt, fällt er weg. */
  protected async hinweisNachPasswort(benutzerId: string, passwort: string) {
    const h = await this.kennworthinweis(benutzerId);
    if (h && hinweisVerraetPasswort(h, passwort)) {
      await this.repo.setzeEinstellung(benutzerId, KENNWORTHINWEIS, null);
      log.info('Kennworthinweis entfernt: er enthielt das neue Passwort', { benutzer: benutzerId });
    }
  }

  /** Kennworthinweis eines Kontos (#1963), leer ohne. */
  async kennworthinweis(benutzerId: string): Promise<string> {
    const w = (await this.repo.einstellungen(benutzerId))[KENNWORTHINWEIS];
    return typeof w === 'string' ? w : '';
  }

  /**
   * Welche zweiten Faktoren gelten für diese Person – oder null, wenn keiner nötig ist? Code aus der App (#242), sobald
   * eingerichtet; ein Passkey (#811) als Alternative dazu, und allein nur, wenn für die Rolle ein Passkey oder die
   * Zwei-Faktor-Anmeldung vorgeschrieben ist – ein Passkey erfüllt auch diese Pflicht (sonst bliebe ein verlorenes Handy
   * ohne Wiederherstellungscodes ein Aussperren).
   */
  async zweiteWege(b: Benutzer): Promise<{ code: boolean; passkey: boolean } | null> {
    const code = !!this.zweifaktor && (await this.zweifaktor.aktiv(b.id));
    const pk = this.passkeys;
    if (code) return { code, passkey: !!pk && (await pk.nutzbar(b.id)) };
    if (!pk || !(await pk.anzahl(b.id))) return null;
    const pkPflicht = await pk.pflichtGilt(b);
    const zfPflicht = !!this.zweifaktor && (await this.zweifaktor.pflichtFuer(b));
    if (!pkPflicht && !zfPflicht) return null;
    // Entschieden wird gegen die gepflegte Adresse (Durchsicht Sicherheit): Gilt dort ein Passkey und läuft die Anfrage
    // über sie, ist er der zweite Schritt. Sonst kein Durchwinken über eine IP-Adresse oder einen zweiten Namen.
    const rp = pk.pflichtRp();
    if (rp && (await pk.fuerPflicht(b.id)) && pk.rp()?.rpId === rp.rpId) return { code: false, passkey: true };
    if (rp) throw new Fachfehler(409, t('anmeldung.passkey.fehler.andere-adresse', { adresse: rp.origin }), { adresse: rp.origin });
    // Ohne gepflegte Adresse zählt kein Passkey: Passkey-Pflicht bleibt geschlossen; die Zwei-Faktor-Pflicht verlangt
    // dann wie ohne Passkey die Code-App (nach der Anmeldung, vor allem anderen).
    if (pkPflicht) throw new Fachfehler(409, t('anmeldung.passkey.fehler.ohne-adresse'), { adresse: null });
    return null;
  }

  /**
   * Ist der letzte Passkey nötig, um eine Pflicht zu erfüllen? Passkey vorgeschrieben – oder Zwei-Faktor vorgeschrieben
   * ohne Code-App (#811). Dann lässt er sich nicht selbst entfernen. Liefert den Grund oder null.
   */
  async passkeyNoetig(b: Benutzer): Promise<'passkey' | 'zweifaktor' | null> {
    if (!this.passkeys || !this.passkeys.pflichtRp()) return null;
    if (this.passkeys && (await this.passkeys.pflichtGilt(b))) return 'passkey';
    if (this.zweifaktor && (await this.zweifaktor.pflichtFuer(b)) && !(await this.zweifaktor.aktiv(b.id))) return 'zweifaktor';
    return null;
  }

  /** Nach Passwort oder Anbieter: zweiter Faktor (Code #242, Passkey #811) oder gleich die Sitzung. */
  private async nachErstemFaktor(person: Benutzer, g: Geraet, verknuepfung?: Verknuepfung) {
    const wege = await this.zweiteWege(person);
    if (wege) return { zweiterSchritt: await this.merkeZweitenSchritt(person.id, person.email, g, verknuepfung), wege } as const;
    const b = verknuepfung ? await this.schliesseVerknuepfungAb(person, verknuepfung) : person;
    await this.repo.notiereAnmeldung(b.id);
    return { benutzer: b, schluessel: await this.neueSitzung(b.id, { ...g, voll: true }) };
  }

  /**
   * Anmeldung über einen Anbieter (#241). Erkannt wird ein Benutzer nur an der festen Kennung beim Anbieter, nie allein an
   * der E-Mail-Adresse. Kennt Ablago die Kennung noch nicht, gibt es drei Wege:
   *   - Die Adresse ist neu: Benutzer anlegen, wenn eingestellt.
   *   - Die Adresse hat schon ein Konto mit Passwort: Die Person beweist mit dem Passwort, dass es ihres ist (`verknuepfen`).
   *   - Das Konto hat kein Passwort: nur mit der E-Mail-Adresse des Anbieters (nicht dem Anmeldenamen) und nur, wenn es bei
   *     diesem Anbieter noch zu niemandem gehört; sonst erlaubt es die Verwaltung.
   */
  async anmeldenMitAnbieter(id: AnbieterIdentitaet, e: OidcEinstellung, g: Geraet) {
    const bekannt = await this.repo.holeMitAnbieter(e.aussteller, id.sub);
    if (bekannt) return this.weiterMitAnbieter(bekannt, id, e, g);
    if (!id.email)
      throw new Fachfehler(
        403,
        t(id.ohneEmail === 'unbestaetigt' ? 'meldungen.oidc.der-anbieter-hat-die' : 'meldungen.oidc.der-anbieter-liefert-keine'),
        {
          anmeldefehler: 'email-fehlt',
        },
      );
    const vorhanden = (await this.repo.holeHash(id.email))?.benutzer;
    if (!vorhanden) return this.weiterMitAnbieter(await this.legeAnbieterBenutzerAn(id, e), id, e, g);
    if (!vorhanden.aktiv) throw new Fachfehler(403, t('anmeldung.fehler.deaktiviert'), { anmeldefehler: 'deaktiviert' });
    const erlaubt = istErlaubt(vorhanden);
    const v: Verknuepfung = { aussteller: e.aussteller, sub: id.sub, gruppen: id.gruppen };
    if (!erlaubt && vorhanden.hatPasswort) return { verknuepfen: await this.merkeVerknuepfung(vorhanden, v, g) } as const;
    if (!erlaubt && (id.ausAnmeldename || vorhanden.anbieter?.aussteller === e.aussteller)) {
      sicherheitslog.warn('Anmeldung über den Anbieter abgelehnt: Die Verwaltung muss das Verknüpfen erlauben', {
        person: vorhanden.email,
        ip: g.ip,
      });
      throw new Fachfehler(403, t('anmeldung.fehler.anbieter.verknuepfen'), { anmeldefehler: 'verknuepfen-noetig' });
    }
    const durch: VerknuepftDurch = erlaubt ? 'Verwaltung' : 'E-Mail-Adresse';
    // Wie beim Passwort: erst der zweite Schritt, dann verknüpfen. Es zählt auch das Verwaltungsrecht, das die Gruppe gibt.
    const gruppeAdmin = !!e.adminGruppe && id.gruppen.includes(e.adminGruppe);
    const wege = await this.zweiteWege(gruppeAdmin ? { ...vorhanden, verwaltung: [GESAMT] } : vorhanden);
    if (wege) return { zweiterSchritt: await this.merkeZweitenSchritt(vorhanden.id, vorhanden.email, g, { ...v, durch }), wege } as const;
    return this.weiterMitAnbieter(await this.verknuepfe(vorhanden, v, durch), id, e, g);
  }

  /** Unbekannte Adresse: neuer Benutzer mit Herkunft – nur, wenn eingestellt. */
  private async legeAnbieterBenutzerAn(id: AnbieterIdentitaet, e: OidcEinstellung): Promise<Benutzer> {
    if (!e.anlegen)
      throw new Fachfehler(403, t('anmeldung.fehler.anbieter.unbekannt', { email: id.email }), { anmeldefehler: 'kein-konto' });
    const gesamt = e.adminGruppe ? id.gruppen.includes(e.adminGruppe) : e.standardrolle === 'admin';
    const neu = await this.repo.legeBenutzerAn({
      id: randomUUID(),
      email: id.email,
      name: id.name || id.email,
      verwaltung: gesamt ? [GESAMT] : [],
      passwortHash: null,
    });
    const b = await this.repo.setzeAnbieter(neu.id, { aussteller: e.aussteller, kennung: id.sub });
    await this.spiegle(b, b.id);
    // Ein zweites Konto (#1964): Ist das Passwort abgeschaltet, gilt es ab jetzt wieder.
    await this.wirksameSchutzart();
    log.info('Benutzer über den Anbieter angelegt', { email: b.email, verwaltung: verwaltungText(b.verwaltung) });
    return b;
  }

  /** Der Benutzer steht fest: Verwaltungsrecht aus der Gruppe, Profilbild, dann zweiter Schritt oder Sitzung. */
  private async weiterMitAnbieter(benutzer: Benutzer, id: AnbieterIdentitaet, e: OidcEinstellung, g: Geraet) {
    const b = await this.folgeAnbieterGruppe(benutzer, id.gruppen, e);
    if (!b.aktiv) throw new Fachfehler(403, t('anmeldung.fehler.deaktiviert'), { anmeldefehler: 'deaktiviert' });
    // Profilbild vom Anbieter (#431): vor dem zweiten Faktor, Fehler nur im Protokoll.
    if (e.bilder) await this.profilbilder.vomAnbieter(b.id, id.bild);
    else await this.profilbilder.ohneAnbieter(b.id);
    return this.nachErstemFaktor(b, g);
  }

  /**
   * Mit Verwaltungsgruppe (#818, früher Admin-Gruppe) folgt „Gesamte Verwaltung“ bei jeder Anmeldung der Gruppe: Mitglieder
   * bekommen sie, wer nicht mehr dazugehört, verliert sie (die letzte Person behält sie). Eine Auswahl einzelner Bereiche
   * bleibt unberührt.
   */
  private async folgeAnbieterGruppe(b: Benutzer, gruppen: string[], e: OidcEinstellung): Promise<Benutzer> {
    const gruppeAdmin = e.adminGruppe ? gruppen.includes(e.adminGruppe) : null;
    if (gruppeAdmin === null || gruppeAdmin === hatGesamt(b) || !b.aktiv) return b;
    const neu = gruppeAdmin ? [GESAMT] : [];
    const r = await this.repo.aendereGeschuetzt(b.id, { verwaltung: neu }, schutzGesamt);
    if ('grund' in r) {
      sicherheitslog.warn('Verwaltungsrecht nicht aus der Gruppe übernommen: letzte Person mit „Gesamte Verwaltung“', { email: b.email });
      return b;
    }
    sicherheitslog.warn('Verwaltungsrecht aus der Gruppe des Anbieters übernommen', {
      person: b.email,
      vorher: verwaltungText(b.verwaltung),
      nachher: verwaltungText(neu),
      von: 'Anbieter',
    });
    if (!gruppeAdmin) await this.repo.vergissVerwaltungVon(b.id);
    return r.benutzer;
  }

  /* ---------- Vorhandenes Konto mit dem Anbieter verknüpfen ---------- */

  private async verknuepfe(b: Benutzer, v: Verknuepfung, durch: VerknuepftDurch) {
    const r = await this.repo.setzeAnbieter(b.id, { aussteller: v.aussteller, kennung: v.sub });
    sicherheitslog.warn('Benutzer mit dem Anbieter verknüpft', { person: b.email, aussteller: v.aussteller, durch });
    return r;
  }

  private async merkeVerknuepfung(b: Benutzer, v: Verknuepfung, g: Geraet) {
    const kennung = neuerSchluessel();
    const wert: OffeneVerknuepfung = { ...v, benutzerId: b.id, email: b.email.toLowerCase(), ip: g.ip };
    await this.zustand.setze(ANBIETER_VERKNUEPFEN, hashe(kennung), wert, Date.now() + ANBIETER_VERKNUEPFEN_MS);
    return kennung;
  }

  /**
   * Passwort des vorhandenen Kontos: Stimmt es, gehört das Konto der Person, die der Anbieter bestätigt hat. Anmeldeschutz
   * (#240) wie beim Anmelden, höchstens 5 Versuche je Kennung, einmal einlösbar. Hat das Konto einen zweiten Faktor, wird
   * erst danach verknüpft. Gilt auch, wenn Passwörter sonst nur Verwaltenden bleiben.
   */
  async verknuepfeMitPasswort(e: { kennung?: unknown; passwort?: unknown }, g: Geraet) {
    const schluessel = typeof e.kennung === 'string' && e.kennung ? hashe(e.kennung) : '';
    const k = schluessel
      ? ((await this.zustand.lies(ANBIETER_VERKNUEPFEN, schluessel))?.wert as OffeneVerknuepfung | undefined)
      : undefined;
    const abgelaufen = () => new Fachfehler(401, t('anmeldung.fehler.abgelaufen'));
    if (!k || k.ip !== g.ip) throw abgelaufen();
    const v = await this.sperre.versuch(k.email, g.ip);
    const n = await this.zustand.erhoehe(ANBIETER_VERKNUEPFEN, schluessel);
    if (n === null || n > 5) {
      await this.zustand.loesche(ANBIETER_VERKNUEPFEN, schluessel);
      throw abgelaufen();
    }
    const treffer = await this.repo.holeHash(k.email);
    const passwort = typeof e.passwort === 'string' ? e.passwort : '';
    const ok = await this.passwortStimmt(treffer?.benutzer.id, passwort, treffer?.hash, () => this.sperre.zurueck(k.email, g.ip, v));
    if (!ok || !treffer?.benutzer.aktiv || treffer.benutzer.id !== k.benutzerId) {
      await this.sperre.fehlschlag(k.email, g.ip, !!treffer?.benutzer.aktiv, v);
      throw new Fachfehler(401, t('anmeldung.verknuepfen.fehler.falsch'));
    }
    await this.sperre.erfolg(k.email, g.ip, v);
    if (!(await this.zustand.nimm(ANBIETER_VERKNUEPFEN, schluessel))) throw abgelaufen();
    return this.nachErstemFaktor(treffer.benutzer, g, { aussteller: k.aussteller, sub: k.sub, gruppen: k.gruppen });
  }

  /** Alle Faktoren stimmen: verknüpfen – nur, wenn derselbe Anbieter noch eingerichtet ist und die Voraussetzung noch gilt. */
  protected async schliesseVerknuepfungAb(b: Benutzer, v: Verknuepfung): Promise<Benutzer> {
    const e = await this.anbieter();
    const { durch = 'Passwort' } = v;
    const gilt =
      durch === 'Passwort' || (durch === 'Verwaltung' ? istErlaubt(b) : !b.hatPasswort && b.anbieter?.aussteller !== v.aussteller);
    if (e?.aussteller !== v.aussteller || !gilt) throw new Fachfehler(401, t('anmeldung.fehler.abgelaufen'));
    return this.folgeAnbieterGruppe(await this.verknuepfe(b, v, durch), v.gruppen, e);
  }

  /**
   * Passwort direkt setzen (#244, Befehl `dms passwort` im Container) – ohne Mail und Link.
   * Beendet alle Sitzungen des Benutzers.
   */
  async setzePasswortDirekt(email: unknown, passwort: unknown) {
    const eintrag = await this.repo.holeHash(text(email).toLowerCase());
    if (!eintrag) throw new Fachfehler(404, t('meldungen.konten.unter-gibt-es-keinen', { text: text(email) }));
    const neu = pruefePasswortRegeln(passwort);
    await this.repo.setzeHash(eintrag.benutzer.id, await hashePasswort(neu));
    await this.hinweisNachPasswort(eintrag.benutzer.id, neu);
    await this.repo.loescheLinksVon(eintrag.benutzer.id);
    await this.repo.loescheSitzungenVon(eintrag.benutzer.id);
    return eintrag.benutzer;
  }

  /** Eigenes Passwort bestätigen (z. B. vor dem Abschalten der Zwei-Faktor-Anmeldung). */
  async pruefeEigenesPasswort(b: Benutzer, passwort: unknown) {
    const eintrag = await this.repo.holeHash(b.email);
    if (!eintrag || !(await this.passwortStimmt(eintrag.benutzer.id, typeof passwort === 'string' ? passwort : '', eintrag.hash)))
      throw new Fachfehler(403, t('meldungen.konten.das-passwort-stimmt-nicht'));
  }

  /** Zweiter Schritt (#242): Code aus der App oder ein Wiederherstellungscode. */
  protected async merkeZweitenSchritt(benutzerId: string, email: string, g: Geraet, verknuepfung?: Verknuepfung) {
    const kennung = neuerSchluessel();
    await this.zustand.setze(
      ZWEITER_SCHRITT,
      hashe(kennung),
      { benutzerId, email, ip: g.ip, geraet: g.geraet, ...(verknuepfung ? { verknuepfung } : {}) } satisfies ZweiterSchritt,
      Date.now() + ZWEITER_SCHRITT_MS,
    );
    return kennung;
  }

  async anmeldenMitCode(e: { kennung?: unknown; code?: unknown }, ip: string) {
    const schluessel = typeof e.kennung === 'string' && e.kennung ? hashe(e.kennung) : '';
    const x = schluessel ? await this.zustand.lies(ZWEITER_SCHRITT, schluessel) : null;
    const k = x?.wert as ZweiterSchritt | undefined;
    if (!x || !k || k.ip !== ip) throw new Fachfehler(401, t('anmeldung.fehler.abgelaufen'));
    const v = await this.sperre.versuch(k.email, ip);
    // Höchstens 5 Codes je Kennung, vorab und atomar gezählt (#744, #956) – auch gleichzeitige Anfragen und mehrere
    // Prozesse kommen nicht darüber hinaus.
    const n = await this.zustand.erhoehe(ZWEITER_SCHRITT, schluessel);
    if (n === null || n > 5) {
      await this.zustand.loesche(ZWEITER_SCHRITT, schluessel);
      throw new Fachfehler(401, t('anmeldung.fehler.abgelaufen'));
    }
    const art = await this.zweifaktor?.pruefe(k.benutzerId, e.code);
    if (!art) {
      await this.sperre.fehlschlag(k.email, ip, true, v);
      if (n >= 5) await this.zustand.loesche(ZWEITER_SCHRITT, schluessel);
      throw new Fachfehler(401, t('anmeldung.fehler.code'));
    }
    await this.sperre.erfolg(k.email, ip, v);
    // Einmal einlösbar: Von zwei gleichzeitigen Anfragen mit derselben Kennung bekommt nur eine die Sitzung.
    if (!(await this.zustand.nimm(ZWEITER_SCHRITT, schluessel))) throw new Fachfehler(401, t('anmeldung.fehler.abgelaufen'));
    const person = await this.repo.holeBenutzer(k.benutzerId);
    if (!person || !person.aktiv) throw new Fachfehler(401, t('anmeldung.fehler.falsch'));
    const benutzer = k.verknuepfung ? await this.schliesseVerknuepfungAb(person, k.verknuepfung) : person;
    await this.repo.notiereAnmeldung(benutzer.id);
    return {
      benutzer,
      schluessel: await this.neueSitzung(benutzer.id, { ip, geraet: k.geraet, voll: true }),
      wiederherstellung: art === 'wiederherstellung',
    };
  }

  protected async neueSitzung(benutzerId: string, info: Geraet & { voll?: boolean }, vertretungId: string | null = null) {
    const schluessel = neuerSchluessel();
    // Eine vertretene Sitzung (#43) ist nie eine Anmeldung mit allen Faktoren (#819).
    const ablauf = this.sitzungsAblauf(await this.ruhezeit(), !!vertretungId);
    await this.repo.legeSitzungAn(hasheSchluessel(schluessel), benutzerId, ablauf, {
      ...info,
      vertretungId,
      voll: !!info.voll && !vertretungId,
    });
    return schluessel;
  }
}
