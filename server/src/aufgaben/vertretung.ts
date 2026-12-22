/**
 * Vertretung und das Bearbeiten von Aufgaben (#54, #77, #78, #415, #1078 aus dienst.ts): Empfänger auflösen, Aufgaben
 * Abwesender umleiten, übergeben, vergeben, erledigen, weitergeben (einzeln und gesammelt), gebündelte
 * Benachrichtigungen, „Zu erledigen“. Schicht 3 – Teile und Anschluss wie `AufgabenDienst` (aufgaben.dienst.ts).
 */
import { randomUUID } from 'node:crypto';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern, Zugriff } from '../kern';
import type { MappenDienst, MappenHistorie } from '../mappen';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import { historienAufgabentext } from './historientext';
import { NICHT_SICHTBAR, type ZugriffDienst } from '../zugriff';
import {
  type Abwesenheit,
  abwesenheitWirkt,
  type Aufgabe,
  AUFGABE_MAX,
  type Aufgabenart,
  type Aufgabenziel,
  type Benutzer,
  VERTRETER_SCHRITTE,
  zielVon,
} from '../../../shared/src/model';
import { zeitText } from '../../../shared/src/region';
import { heuteIn } from '../../../shared/src/sichten';
import type { AufgabenAnschluss } from './anschluss';
import type { AufgabenDienst } from './aufgaben.dienst';
import type { EreignisseDienst } from '../ereignisse/index';
import type { MappenAblaeufe } from './ablaeufe';
import type { Fristen } from './fristen';
import type { OhneEmpfaenger } from './ohne-empfaenger';
import type { OhneLeserecht } from './ohne-leserecht';
import type { AufgabenRollen } from './rollen';
import { SAMMEL_WEITERGABE, type VertretungTeil } from './vertretung-teil';

/** Sammel-Weitergabe (#415): höchstens so viele Aufgaben auf einmal; Schlüssel der Sammelbenachrichtigung in vertretung-teil.ts. */
export const SAMMEL_MAX = 1000;

/** Die Teile, die die Vertretung ruft (#1278, Schritt 5b: Auszug aus `AufgabenTeile`, aufgaben-teile.ts). */
interface VertretungTeile {
  rechte: ZugriffDienst;
  historie: MappenHistorie;
  mappen: MappenDienst;
  ereignisse: EreignisseDienst;
  ablaeufe: Pick<MappenAblaeufe, 'anwenden'>;
  aufgaben: Pick<AufgabenDienst, 'erledigeNachAnlass' | 'pruefeEmpfaenger'>;
  fristen: Pick<Fristen, 'folgeterminVon'>;
  ohneEmpfaenger: Pick<OhneEmpfaenger, 'siehtOhneEmpfaenger'>;
  ohneLeserecht: Pick<OhneLeserecht, 'faelleNach' | 'ohneLeserechtText'>;
  rollen: AufgabenRollen;
}

export class AufgabenVertretung implements VertretungTeil {
  constructor(
    private readonly kern: Kern,
    private readonly teile: VertretungTeile,
    private readonly anschluss: AufgabenAnschluss,
  ) {}

  private get repo(): Repo {
    return this.kern.repo;
  }
  private get konten() {
    return this.anschluss.konten();
  }
  private name(benutzerId: string | null): Promise<string> {
    return this.kern.name(benutzerId);
  }
  private notiere(...a: Parameters<MappenHistorie['notiere']>) {
    return this.teile.historie.notiere(...a);
  }
  private ereignis(...a: Parameters<Kern['ereignis']>) {
    return this.anschluss.ereignis(...a);
  }
  private neueAufgabe(a: Aufgabe, typ?: string) {
    return this.teile.ereignisse.neueAufgabe(a, typ);
  }
  private pruefeEmpfaenger(id: unknown) {
    return this.teile.aufgaben.pruefeEmpfaenger(id);
  }
  private erledigeNachAnlass(...a: Parameters<AufgabenDienst['erledigeNachAnlass']>) {
    return this.teile.aufgaben.erledigeNachAnlass(...a);
  }
  private faelleNach(mappeIds: string[]) {
    return this.teile.ohneLeserecht.faelleNach(mappeIds);
  }
  private ohneLeserechtText<T extends Aufgabe>(liste: T[], lesbar: Set<string>, ich: string) {
    return this.teile.ohneLeserecht.ohneLeserechtText(liste, lesbar, ich);
  }
  private folgeterminVon(a: Aufgabe) {
    return this.teile.fristen.folgeterminVon(a);
  }
  private siehtOhneEmpfaenger(ich: { id: string; rolle: string }) {
    return this.teile.ohneEmpfaenger.siehtOhneEmpfaenger(ich);
  }
  private gesehen(...a: Parameters<MappenDienst['gesehen']>) {
    return this.teile.mappen.gesehen(...a);
  }
  private kannLesen(benutzerId: string, mappeId: string) {
    return this.teile.rechte.kannLesen(benutzerId, mappeId);
  }
  private lesbare(...a: Parameters<ZugriffDienst['lesbare']>) {
    return this.teile.rechte.lesbare(...a);
  }

  /**
   * Personen einzeln lesen (#1256): Vertretung und Alltags-Empfänger brauchen nur die Personen der Kette, nicht die
   * Liste aller Personen samt letzter Aktivität. Jede Person höchstens einmal je Leser; nie über den Aufruf hinaus
   * gemerkt – Abwesenheit, Vertretung und Deaktivieren wirken sofort (#741). Ohne Konten: undefined.
   */
  personenLeser(): ((id: string) => Promise<Benutzer | undefined>) | undefined {
    const k = this.konten;
    if (k?.person) {
      const gelesen = new Map<string, Promise<Benutzer | undefined>>();
      return (id) => {
        let b = gelesen.get(id);
        if (!b) {
          b = k.person!(id);
          gelesen.set(id, b);
        }
        return b;
      };
    }
    if (!k?.benutzer) return undefined;
    let alle: Promise<Map<string, Benutzer>> | undefined;
    return async (id) => (await (alle ??= k.benutzer!().then((l) => new Map(l.map((b) => [b.id, b] as const))))).get(id);
  }

  /**
   * Wer eine Aufgabe für `id` bekommt: der Benutzer selbst – oder, solange seine Abwesenheit wirkt
   * bzw. er deaktiviert ist, sein Vertreter. Ketten höchstens VERTRETER_SCHRITTE weit; bei einem
   * Kreis oder einem deaktivierten Vertreter bleibt sie beim letzten erreichbaren Empfänger.
   */
  async empfaengerAufloesen(id: string | null, lies = this.personenLeser()): Promise<{ ziel: string | null; abwesende: string[] }> {
    if (!id || !lies) return { ziel: id, abwesende: [] };
    const heute = heuteIn();
    let ziel = id;
    const abwesende: string[] = [];
    const gesehen = new Set([id]);
    for (let i = 0; i < VERTRETER_SCHRITTE; i++) {
      const b = await lies(ziel);
      if (!b || (b.aktiv && !abwesenheitWirkt(b.abwesenheit, heute))) break;
      const v = b.abwesenheit?.vertreterId;
      const vb = v ? await lies(v) : undefined;
      if (!v || !vb || !vb.aktiv || gesehen.has(v)) break;
      abwesende.push(ziel);
      gesehen.add(v);
      ziel = v;
    }
    return { ziel, abwesende };
  }

  /** Neue Aufgabe eines Abwesenden an den Vertreter geben – wie „Weitergeben“, mit Protokolleintrag. Vertretungs-Aufgaben nie. */
  async leiteUm(a: Aufgabe): Promise<Aufgabe> {
    if (a.art === 'vertretung' || !a.empfaengerId) return a;
    const { ziel, abwesende } = await this.empfaengerAufloesen(a.empfaengerId);
    if (!ziel || ziel === a.empfaengerId) return a;
    await this.kern.delegiereAufgabe(a.id, ziel);
    const namen = (await Promise.all(abwesende.map((x) => this.name(x)))).join(', ');
    await this.notiere(a.mappeId, null, 'aufgabe', {
      text: t('meldungen.dienst.weitergegeben-wegen-abwesenheit-von', {
        namen,
        name: await this.name(ziel),
        text: historienAufgabentext(a),
      }),
      aufgabe: a.id,
      aufgabenart: a.art,
      vonId: a.empfaengerId,
      anId: ziel,
      aufgabentext: historienAufgabentext(a),
      // Kein Benutzer hat gehandelt: Die Historie nennt die Vertretung statt „unbekannt“.
      system: t('meldungen.dienst.system-vertretung'),
    });
    protokoll
      .modul('ablage')
      .info('Aufgabe wegen Abwesenheit weitergegeben', { mappeId: a.mappeId, von: namen, an: await this.name(ziel) });
    return (await this.repo.holeAufgabe(a.id)) ?? a;
  }

  /** „Passt nicht“-Aufgaben anlegen bzw. erledigen; neue für Abwesende gehen an deren Vertreter. */
  async passungsAufgaben(liste: Array<{ id: string; problem: string | null }>) {
    await this.repo.aufgabenZurPassung(liste);
    const ids = liste.filter((x) => x.problem).map((x) => x.id);
    if (!ids.length || !this.konten?.benutzer) return;
    for (const a of await this.repo.offeneAufgaben({ mappeIds: ids })) if (a.art === 'passung') await this.leiteUm(a);
  }

  /** Alle offenen Aufgaben eines Benutzers (ohne die der Administratoren) an einen anderen geben. */
  async aufgabenUebergeben(id: string, an: string, von: string | null): Promise<number> {
    const ziel = await this.pruefeEmpfaenger(an);
    if (!ziel || ziel === id) throw new Fachfehler(422, t('meldungen.dienst.bitte-einen-anderen-benutzer'));
    const offen = (await this.repo.offeneAufgaben({ benutzerId: id })).filter((a) => a.empfaengerId === id);
    for (const a of offen) {
      await this.kern.delegiereAufgabe(a.id, ziel, von);
      await this.notiere(a.mappeId, von, 'aufgabe', {
        text: t('meldungen.dienst.weitergegeben-von-an', {
          name: await this.name(id),
          name2: await this.name(ziel),
          text: historienAufgabentext(a),
        }),
        aufgabe: a.id,
        aufgabenart: a.art,
        vonId: id,
        anId: ziel,
        aufgabentext: historienAufgabentext(a),
      });
    }
    if (offen.length)
      protokoll
        .modul('ablage')
        .info('Offene Aufgaben übergeben', { von: await this.name(id), an: await this.name(ziel), anzahl: offen.length });
    await this.faelleNach(offen.map((a) => a.mappeId));
    return offen.length;
  }

  /** Wer die Aufgaben einer gelöschten Rolle bekommt (#2244): Person, andere Rolle, oder `null` – dann ohne Empfänger. */
  async pruefeNachfolge(rolleId: string, an: unknown): Promise<Aufgabenziel> {
    if (an === undefined || an === null || an === '') return null;
    const ziel = await this.pruefeZiel(an);
    if (typeof ziel === 'object' && ziel?.rolle === rolleId) throw new Fachfehler(422, t('meldungen.dienst.andere-rolle-waehlen'));
    return ziel;
  }

  /** Offene Aufgaben, die eine Person aus diesen Rollen übernommen hat, je Rolle gezählt (#2244). */
  async uebernommenAus(benutzerId: string, rollen: string[]): Promise<Array<{ rolle: string; name: string; anzahl: number }>> {
    const offen = (await this.repo.offeneAufgaben({ benutzerId })).filter((a) => a.empfaengerId === benutzerId);
    const je = rollen.map((r) => ({ rolle: r, anzahl: offen.filter((a) => a.vorherRolle === r).length })).filter((x) => x.anzahl);
    return Promise.all(je.map(async (x) => ({ ...x, name: await this.teile.rollen.name(x.rolle) })));
  }

  /** Offene Aufgaben einer Rolle (#2244). */
  async offeneDerRolle(rolleId: string): Promise<Aufgabe[]> {
    return (await this.repo.offeneAufgaben({})).filter((a) => a.rolle === rolleId);
  }

  /** Rolle wird gelöscht (#2244): ihre offenen Aufgaben gehen an `ziel`; „Post für dich“ folgt mit ihrem Schlüssel. */
  async rolleAufloesen(rolleId: string, ziel: Aufgabenziel, von: string | null): Promise<number> {
    const offen = await this.offeneDerRolle(rolleId);
    const id = ziel === null || typeof ziel === 'string' ? ziel : ziel.rolle;
    const rolle = await this.teile.rollen.name(rolleId),
      nach = await this.zielName(ziel);
    for (const a of offen) {
      await this.kern.delegiereAufgabe(a.id, ziel, von, a.art === 'post' ? { feldKey: id && `an:${id}` } : undefined);
      await this.notiere(a.mappeId, von, 'aufgabe', {
        text: t('meldungen.dienst.weitergegeben-rolle-geloescht', { rolle, nach, text: historienAufgabentext(a) }),
        aufgabe: a.id,
        aufgabenart: a.art,
        vonRolle: rolleId,
        ...(typeof ziel === 'string' ? { anId: ziel } : ziel ? { anRolle: ziel.rolle } : {}),
        aufgabentext: historienAufgabentext(a),
      });
    }
    await this.faelleNach(offen.map((a) => a.mappeId));
    return offen.length;
  }

  /**
   * Abwesenheit geändert (#78): Klartext im Protokoll der Benutzer-Mappe; die Aufgabe „Vertretung“
   * des bisherigen Vertreters erledigt sich, der aktuelle bekommt eine neue (nicht umgeleitet).
   */
  async abwesenheitGeaendert(b: Benutzer, alt: Abwesenheit, von: string | null, wegen?: string) {
    const neu = b.abwesenheit;
    if (!neu || JSON.stringify(neu) === JSON.stringify(alt)) return;
    const { benutzer: typ } = await this.kern.system();
    const m = await this.repo.holeMappe(b.id);
    if (!m || m.typId !== typ.id) return;
    const datum = (t: string) => t.split('-').reverse().join('.');
    const zeitraum = (a: Abwesenheit) =>
      a.von && a.bis
        ? t('meldungen.dienst.vom-bis', { datum: datum(a.von), datum2: datum(a.bis) })
        : a.von
          ? t('meldungen.dienst.ab-bis-die-abwesenheit', { datum: datum(a.von) })
          : a.bis
            ? t('meldungen.dienst.ab-sofort-bis', { datum: datum(a.bis) })
            : t('meldungen.dienst.ab-sofort-bis-die');
    const durch = von && von !== b.id ? t('meldungen.dienst.eingetragen-von', { name: await this.name(von) }) : '';
    const endet = alt.an && !neu.an;
    const text = endet
      ? t('meldungen.dienst.abwesenheit-beendet', { wert: wegen ? ` (${wegen})` : '' })
      : neu.an
        ? t('meldungen.dienst.abwesenheit-vertreter', {
            wert: alt.an ? t('meldungen.dienst.geaendert') : t('meldungen.dienst.eingetragen'),
            zeitraum: zeitraum(neu),
            name: await this.name(neu.vertreterId),
            durch,
          })
        : t('meldungen.dienst.vertreter', {
            wert: neu.vertreterId
              ? t('meldungen.dienst.hinterlegt', { name: await this.name(neu.vertreterId) })
              : t('meldungen.dienst.entfernt'),
            durch,
          });
    await this.notiere(b.id, von, 'abwesenheit', { text });
    // Ereigniskatalog (#670): Abwesenheit gesetzt (auch geändert) bzw. beendet; Vertretung zurückgezogen (#678/#712)
    // für den bisherigen Vertreter, wenn die Abwesenheit endet oder ein anderer bzw. kein Vertreter eingetragen ist.
    const bisher = alt.an ? (alt.vertreterId ?? null) : null;
    const zurueck = bisher && (endet || !neu.an || neu.vertreterId !== bisher) ? bisher : null;
    if (endet) {
      await this.ereignis('benutzer.abwesenheit_beendet', { benutzer: b.id, vertreter: bisher }, von);
      // Aufgaben mit Anlass „Abwesenheit“ (#724, z. B. aus „Wenn Abwesenheit gesetzt“) erledigen sich.
      await this.erledigeNachAnlass(
        b.id,
        (x) => x.art === 'abwesenheit' && x.benutzer === b.id,
        t('meldungen.dienst.abwesenheit-beendet-2'),
      );
    } else if (alt.an) {
      // Geändert (Zeitraum oder Vertreter): Was „Abwesenheit gesetzt“ angelegt hatte, erledigt sich; das Ereignis
      // unten legt es mit den neuen Angaben neu an – wie früher die Vertretungs-Aufgabe.
      await this.erledigeNachAnlass(
        b.id,
        (x) => x.art === 'abwesenheit' && x.benutzer === b.id,
        t('meldungen.dienst.vertretung-geaendert'),
      );
    }
    if (zurueck) await this.ereignis('benutzer.vertretung_zurueckgezogen', { benutzer: b.id, vertreter: zurueck }, von);
    if (!endet && neu.an)
      await this.ereignis('benutzer.abwesenheit_gesetzt', { benutzer: b.id, von: neu.von, bis: neu.bis, vertreter: neu.vertreterId }, von);
    // Seit #712 legt der Kern keine Vertretungs-Aufgabe mehr an – das macht die Automatisierung „Vertretung eingetragen“
    // (Paket Benachrichtigungen bzw. beim Update übernommen). Alte Vertretungs-Aufgaben erledigen sich wie bisher.
    for (const a of (await this.repo.offeneAufgaben({ mappeIds: [b.id] })).filter((x) => x.art === 'vertretung')) {
      await this.kern.erledigeAufgabe(a.id, null);
      await this.notiere(b.id, null, 'aufgabe', {
        text: t('meldungen.dienst.erledigt', {
          wert: endet ? t('meldungen.dienst.abwesenheit-beendet-2') : t('meldungen.dienst.vertretung-geaendert'),
          text: a.text,
        }),
        aufgabe: a.id,
        aufgabenart: 'vertretung',
        fuer: a.empfaengerId,
        aufgabentext: a.text,
      });
    }
  }

  /**
   * Aufgabe von Hand vergeben, z. B. „Bitte Rechnung prüfen“ – seit #1044 die Automatisierungsvorlage „Aufgabe vergeben“
   * (sofort): ein Weg für alle, auch für API und Tests.
   */
  async legeAufgabeAn(mappeId: string, e: unknown, von: string): Promise<Aufgabe> {
    const { empfaengerId, rolle, text } = (e ?? {}) as { empfaengerId?: unknown; rolle?: unknown; text?: unknown };
    return (await this.teile.ablaeufe.anwenden(mappeId, 'aufgabe_vergeben', { empfaengerId, rolle, text }, von)).aufgaben[0];
  }

  async eigeneAufgabe(id: string, ich: { id: string; rolle: string }) {
    const a = await this.repo.holeAufgabe(id);
    if (!a) throw new Fachfehler(404, t('meldungen.dienst.diese-aufgabe-gibt-es'));
    if (!(await this.istMeine(a, ich)) && ich.rolle !== 'admin') throw new Fachfehler(403, t('meldungen.dienst.das-ist-nicht-deine'));
    if (a.erledigt) throw new Fachfehler(409, t('meldungen.dienst.diese-aufgabe-ist-schon'));
    return a;
  }

  /** Liegt die Aufgabe bei dieser Person – selbst, über eine Rolle (#2244) oder als Aufgabe ohne Empfänger? */
  private async istMeine(a: Aufgabe, ich: { id: string; rolle: string }): Promise<boolean> {
    if (a.rolle) return this.teile.rollen.gehoertZu(ich, a.rolle, await this.siehtOhneEmpfaenger(ich));
    return a.empfaengerId ? a.empfaengerId === ich.id : this.siehtOhneEmpfaenger(ich);
  }

  /**
   * Aufgabe für eine Rolle, bei der jemand schneller war (#2244): wer und wann, statt eines Fehlers. Nur für die, die sie
   * angeht; sonst undefined.
   */
  private async schonErledigt(id: string, ich: { id: string; rolle: string }): Promise<(Aufgabe & { hinweis: string }) | undefined> {
    const a = await this.repo.holeAufgabe(id);
    if (!a?.erledigt || !a.erledigtVon || a.erledigtVon === ich.id) return undefined;
    const rolle = a.rolle ?? a.vorherRolle;
    if (!rolle || (ich.rolle !== 'admin' && !(await this.teile.rollen.gehoertZu(ich, rolle, false)))) return undefined;
    const am = new Date(a.erledigt);
    const zeit = zeitText(am, { hour: 'numeric', minute: '2-digit' });
    const tag = zeitText(am, { day: '2-digit', month: '2-digit' });
    const name = await this.name(a.erledigtVon);
    const hinweis =
      tag === zeitText(new Date(), { day: '2-digit', month: '2-digit' })
        ? t('meldungen.dienst.schon-erledigt-von', { name, zeit })
        : t('meldungen.dienst.schon-erledigt-von-am', { name, tag, zeit });
    return { ...a, hinweis };
  }

  /** Hat jemand anders sie inzwischen übernommen (#2244)? Dann sagen wer, statt „nicht deine Aufgabe“. */
  private async pruefeUebernommen(id: string, ich: { id: string; rolle: string }): Promise<void> {
    const a = await this.repo.holeAufgabe(id);
    if (!a?.vorherRolle || a.erledigt || !a.empfaengerId || a.empfaengerId === ich.id || ich.rolle === 'admin') return;
    if (await this.teile.rollen.gehoertZu(ich, a.vorherRolle, false))
      throw new Fachfehler(409, t('meldungen.dienst.schon-uebernommen-von', { name: await this.name(a.empfaengerId) }));
  }

  /** Übernehmen (#2244): „Ich kümmere mich.“ Aus der Aufgabe für die Rolle wird eine eigene; die anderen sehen sie nicht mehr. */
  async uebernehmen(id: string, ich: { id: string; rolle: string }): Promise<Aufgabe & { hinweis?: string }> {
    const schon = await this.schonErledigt(id, ich);
    if (schon) return schon;
    await this.pruefeUebernommen(id, ich);
    const a = await this.eigeneAufgabe(id, ich);
    if (!a.rolle) throw new Fachfehler(409, t('meldungen.dienst.uebernehmen-nur-rolle'));
    await this.pruefeEmpfaenger(ich.id);
    if (!(await this.kern.uebernimmAufgabe(a, ich.id))) {
      // Im selben Augenblick übernommen oder erledigt: sagen, wer schneller war.
      const doch = await this.schonErledigt(id, ich);
      if (doch) return doch;
      const jetzt = await this.repo.holeAufgabe(id);
      throw new Fachfehler(409, t('meldungen.dienst.schon-uebernommen-von', { name: await this.name(jetzt?.empfaengerId ?? null) }));
    }
    await this.notiere(a.mappeId, ich.id, 'aufgabe', {
      text: t('meldungen.dienst.uebernommen', { rolle: await this.teile.rollen.name(a.rolle), text: historienAufgabentext(a) }),
      aufgabe: id,
      aufgabenart: a.art,
      vonRolle: a.rolle,
      anId: ich.id,
      aufgabentext: historienAufgabentext(a),
    });
    protokoll.modul('ablage').info('Aufgabe einer Rolle übernommen', { aufgabe: a.id, art: a.art, mappeId: a.mappeId });
    await this.faelleNach([a.mappeId]);
    return (await this.repo.holeAufgabe(id))!;
  }

  /** Bestätigen (Erwähnungen, manuelle Aufgaben). „Passt nicht“ erledigt sich, sobald die Mappe passt. */
  async erledigeAufgabe(
    id: string,
    ich: { id: string; rolle: string },
  ): Promise<Aufgabe & { hinweis?: string; folgetermin?: Awaited<ReturnType<Fristen['folgeterminVon']>> }> {
    const schon = await this.schonErledigt(id, ich);
    if (schon) return schon;
    await this.pruefeUebernommen(id, ich);
    const a = await this.eigeneAufgabe(id, ich);
    if (a.art === 'passung') throw new Fachfehler(409, t('meldungen.dienst.diese-aufgabe-erledigt-sich'));
    // „Geändert“ bestätigen (#422) = gesehen; ohne Eintrag in der Historie der Mappe.
    if (a.art === 'aenderung') {
      await this.gesehen(ich, [a.mappeId]);
      return (await this.repo.holeAufgabe(id))!;
    }
    // Zwei gleichzeitig (#2244): Der zweite findet sie erledigt und erfährt, von wem – ohne zweiten Eintrag.
    if (!(await this.kern.erledigeAufgabe(id, ich.id))) return (await this.schonErledigt(id, ich)) ?? (await this.repo.holeAufgabe(id))!;
    await this.notiere(a.mappeId, ich.id, 'aufgabe', {
      text: a.rolle
        ? t('meldungen.dienst.erledigt-fuer-rolle', { rolle: await this.teile.rollen.name(a.rolle), text: historienAufgabentext(a) })
        : t('meldungen.dienst.erledigt-2', { text: historienAufgabentext(a) }),
      aufgabe: id,
      aufgabenart: a.art,
      fuer: a.empfaengerId,
      ...(a.rolle ? { fuerRolle: a.rolle } : {}),
      aufgabentext: historienAufgabentext(a),
    });
    // Ohne Aufgabentext (#1293): Er ist für den Empfänger aufbereitet und gehört nicht ins Server-Protokoll.
    protokoll.modul('ablage').info('Aufgabe erledigt', { aufgabe: a.id, art: a.art, mappeId: a.mappeId });
    await this.faelleNach([a.mappeId]);
    const folgetermin = await this.folgeterminVon(a);
    return { ...(await this.repo.holeAufgabe(id))!, ...(folgetermin ? { folgetermin } : {}) };
  }

  /** Empfänger einer Weitergabe prüfen: eine Person (Id) oder `{ rolle }` (#2244). */
  private async pruefeZiel(an: unknown): Promise<string | { rolle: string }> {
    const rolle = an !== null && typeof an === 'object' ? (an as { rolle?: unknown }).rolle : undefined;
    return rolle === undefined ? this.pruefeEmpfaenger(an) : { rolle: await this.teile.rollen.pruefeRolleMitMitgliedern(rolle) };
  }
  private zielName(z: Aufgabenziel): Promise<string> {
    return this.teile.rollen.zielName(z);
  }
  /** Angaben für die Historie einer Weitergabe: von wem an wen, Person oder Rolle. */
  private static wegDaten(a: Aufgabe, ziel: string | { rolle: string }) {
    return {
      vonId: a.empfaengerId,
      ...(a.rolle ? { vonRolle: a.rolle } : {}),
      ...(typeof ziel === 'string' ? { anId: ziel } : { anRolle: ziel.rolle }),
    };
  }
  private static schonDort(a: Aufgabe, ziel: string | { rolle: string }): boolean {
    return typeof ziel === 'string' ? a.empfaengerId === ziel : a.rolle === ziel.rolle;
  }

  /** Weitergeben an eine Person oder Rolle: durch den Empfänger selbst oder einen Administrator; steht im Protokoll. */
  async delegiereAufgabe(id: string, an: unknown, ich: { id: string; rolle: string }) {
    await this.pruefeUebernommen(id, ich);
    const a = await this.eigeneAufgabe(id, ich);
    const ziel = await this.pruefeZiel(an);
    if (AufgabenVertretung.schonDort(a, ziel)) return a;
    await this.kern.delegiereAufgabe(id, ziel, ich.id);
    const von = await this.zielName(zielVon(a)),
      nach = await this.zielName(ziel);
    await this.notiere(a.mappeId, ich.id, 'aufgabe', {
      text: t('meldungen.dienst.weitergegeben-von-an-2', { von, nach, text: historienAufgabentext(a) }),
      aufgabe: id,
      aufgabenart: a.art,
      ...AufgabenVertretung.wegDaten(a, ziel),
      aufgabentext: historienAufgabentext(a),
    });
    protokoll.modul('ablage').info('Aufgabe weitergegeben', { aufgabe: a.id, art: a.art, mappeId: a.mappeId });
    await this.faelleNach([a.mappeId]);
    return (await this.repo.holeAufgabe(id))!;
  }

  /**
   * Sammel-Weitergabe (#415, #419): mehrere Aufgaben an einen Benutzer. Je Aufgabe dieselben Rechte wie beim
   * einzelnen Weitergeben (eigene oder – als Administrator – alle); zusätzlich muss das Ziel die Mappe lesen
   * dürfen. Was nicht geht, kommt mit Grund zurück. Jede Weitergabe steht in der Historie ihrer Mappe; der
   * Empfänger bekommt dafür **eine** Sammelbenachrichtigung statt vieler einzelner.
   */
  async aufgabenWeitergeben(
    ids: unknown,
    an: unknown,
    ich: { id: string; rolle: string },
  ): Promise<{
    weitergegeben: string[];
    nicht: Array<{ id: string; grund: string }>;
  }> {
    if (!Array.isArray(ids) || !ids.length) throw new Fachfehler(422, t('meldungen.dienst.bitte-mindestens-eine-aufgabe'));
    if (ids.length > SAMMEL_MAX) throw new Fachfehler(422, t('meldungen.dienst.hoechstens-aufgaben-auf-einmal', { SAMMEL_MAX }));
    const ziel = await this.pruefeZiel(an);
    const nach = await this.zielName(ziel);
    const kannLesen = async (mappeId: string) => {
      if (typeof ziel === 'string') return this.kannLesen(ziel, mappeId);
      for (const m of await this.teile.rollen.mitglieder(ziel.rolle)) if (await this.kannLesen(m, mappeId)) return true;
      return false;
    };
    const weitergegeben: string[] = [];
    const mappenWeiter: string[] = [];
    const nicht: Array<{ id: string; grund: string }> = [];
    for (const id of [...new Set(ids.map(String))]) {
      let a: Aufgabe;
      try {
        a = await this.eigeneAufgabe(id, ich);
      } catch (e) {
        if (!(e instanceof Fachfehler)) throw e;
        nicht.push({ id, grund: e.message });
        continue;
      }
      if (AufgabenVertretung.schonDort(a, ziel)) {
        nicht.push({ id, grund: t('meldungen.dienst.liegt-schon-bei', { nach }) });
        continue;
      }
      // Lesen kann auch erst die Aufgabe selbst erlauben (Regel „hat eine Aufgabe“) – deshalb nach dem Umhängen
      // prüfen und bei Bedarf zurückhängen.
      await this.kern.delegiereAufgabe(id, ziel, ich.id);
      if (!(await kannLesen(a.mappeId))) {
        await this.kern.delegiereAufgabe(id, zielVon(a), ich.id, { vorherRolle: a.vorherRolle });
        nicht.push({
          id,
          grund:
            typeof ziel === 'string'
              ? t('meldungen.dienst.darf-die-mappe-nicht', { nach })
              : t('meldungen.dienst.niemand-darf-die-mappe', { nach }),
        });
        continue;
      }
      const von = await this.zielName(zielVon(a));
      await this.notiere(a.mappeId, ich.id, 'aufgabe', {
        text: t('meldungen.dienst.weitergegeben-von-an-2', { von, nach, text: historienAufgabentext(a) }),
        aufgabe: id,
        aufgabenart: a.art,
        ...AufgabenVertretung.wegDaten(a, ziel),
        aufgabentext: historienAufgabentext(a),
        sammel: true,
      });
      weitergegeben.push(id);
      mappenWeiter.push(a.mappeId);
    }
    await this.faelleNach(mappenWeiter);
    if (weitergegeben.length) {
      protokoll.modul('ablage').info('Aufgaben gesammelt weitergegeben', { an: nach, anzahl: weitergegeben.length, nicht: nicht.length });
      // An eine Rolle (#2244) ohne Sammelbenachrichtigung: Die Aufgaben stehen bei allen Mitgliedern.
      if (typeof ziel === 'string' && ziel !== ich.id) await this.sammelHinweisWeitergabe(ziel, ich.id, weitergegeben.length);
    }
    return { weitergegeben, nicht };
  }

  /** Sammelaktion „erledigt“ (#415): wie erledigeAufgabe je Aufgabe; was nicht geht, mit Grund. */
  async aufgabenErledigen(
    ids: unknown,
    ich: { id: string; rolle: string },
  ): Promise<{ erledigt: string[]; nicht: Array<{ id: string; grund: string }> }> {
    if (!Array.isArray(ids) || !ids.length) throw new Fachfehler(422, t('meldungen.dienst.bitte-mindestens-eine-aufgabe'));
    if (ids.length > SAMMEL_MAX) throw new Fachfehler(422, t('meldungen.dienst.hoechstens-aufgaben-auf-einmal', { SAMMEL_MAX }));
    const erledigt: string[] = [];
    const nicht: Array<{ id: string; grund: string }> = [];
    for (const id of [...new Set(ids.map(String))]) {
      try {
        await this.erledigeAufgabe(id, ich);
        erledigt.push(id);
      } catch (e) {
        if (!(e instanceof Fachfehler)) throw e;
        nicht.push({ id, grund: e.message });
      }
    }
    return { erledigt, nicht };
  }

  /**
   * Gebündelte Benachrichtigung (#415, #419; auch #422): eine offene Aufgabe je Empfänger, Mappe, Art und
   * Schlüssel. Ist schon eine offen, kommt keine zweite – `text` bekommt die bisherige und baut daraus den neuen
   * Text (etwa hochgezählt). Erst wenn der Empfänger sie erledigt hat, entsteht bei Bedarf wieder eine neue.
   */
  async benachrichtigeGebuendelt(e: {
    empfaengerId: string;
    mappeId: string;
    art: Aufgabenart;
    schluessel: string;
    von: string | null;
    text: (bisher: Aufgabe | undefined) => string | Promise<string>;
  }) {
    const offen = (await this.repo.offeneAufgaben({ mappeIds: [e.mappeId] })).find(
      (a) => a.art === e.art && a.feldKey === e.schluessel && a.empfaengerId === e.empfaengerId,
    );
    const text = (await e.text(offen)).slice(0, AUFGABE_MAX);
    if (offen) {
      if (offen.text !== text) await this.kern.aendereAufgabeText(offen.id, text);
      return offen.id;
    }
    const a = await this.neueAufgabe({
      id: randomUUID(),
      mappeId: e.mappeId,
      empfaengerId: e.empfaengerId,
      art: e.art,
      feldKey: e.schluessel,
      text,
      erstellt: '',
      erstelltVon: e.von,
      erledigt: null,
      erledigtVon: null,
    });
    return a.id;
  }

  /** Sammelbenachrichtigung der Weitergabe: an der Benutzer-Mappe dessen, der weitergegeben hat (#415). */
  private async sammelHinweisWeitergabe(ziel: string, von: string, n: number) {
    if (!(await this.repo.holeMappe(von))) return;
    const name = await this.name(von);
    await this.benachrichtigeGebuendelt({
      empfaengerId: ziel,
      mappeId: von,
      art: 'manuell',
      schluessel: SAMMEL_WEITERGABE,
      von,
      text: (bisher) => {
        const gesamt = n + Number(/(\d+) Aufgaben/.exec(bisher?.text ?? '')?.[1] ?? (bisher ? 1 : 0));
        return t('meldungen.dienst.hat-dir-aufgaben-weitergegeben', { anzahl: gesamt, name });
      },
    });
  }

  /** Meine offenen Aufgaben (mit denen der Administratoren, wenn ich einer bin). */
  async meineAufgaben(ich: { id: string; rolle: string }, z?: Zugriff) {
    const admin = await this.siehtOhneEmpfaenger(ich);
    const { rollen } = await this.teile.rollen.sicht(ich, admin);
    const liste = await this.teile.rollen.fuerAnzeige(ich, admin, await this.repo.offeneAufgaben({ benutzerId: ich.id, rollen, admin }));
    // Aufgaben zu Mappen, die man nicht lesen darf: ohne Titel (#127); automatische nur mit Hinweis (#798).
    const ok = await this.lesbare(
      z,
      liste.map((a) => a.mappeId),
    );
    return (await this.ohneLeserechtText(liste, ok, ich.id)).map((a) =>
      ok.has(a.mappeId) ? a : { ...a, mappeTitel: NICHT_SICHTBAR, verborgen: true },
    );
  }
}
