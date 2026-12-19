/**
 * Auskunftsanfragen aus Automatisierungen (#669): Die Dann-Karte „Auskunftsanfrage melden“ legt an der betroffenen
 * Person die Antwortfrist an – wie „Anfrage eingegangen am“ in der Werkbank, aber für die Administratoren (Aufgabe ohne
 * Empfänger) und mit dem Anlass `{ art: 'auskunft', anfrage }`, der auf die meldende Mappe zeigt. Darüber gehen die
 * Zustände zurück (kern/historie.ts → Ereignis `auskunft.zustand`). Zurückziehen erledigt die Frist, solange es seit
 * der Anfrage keine Auskunft für die Person gibt.
 *
 * Erstellen und Zustellen bleiben in der Werkbank; die Karte erfährt nie Inhalte einer Auskunft.
 */
import { randomUUID } from 'node:crypto';
import { datumText } from '../../../shared/src/archiv';
import { FRIST_SCHLUESSEL, fristBis, zustandAusHistorie } from '../../../shared/src/auskunft';
import type { Aufgabe } from '../../../shared/src/model';
import { heuteIn } from '../../../shared/src/sichten';
import type { Kern, Zugriff } from '../kern';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import type { EreignisseDienst } from '../ereignisse/index';
import type { MappenHistorie } from '../mappen';
import type { ZugriffDienst } from '../zugriff';

/** Was die Anfragen vom Datenschutz brauchen (ein schmaler Ausschnitt seiner Teile). */
interface AnfragenTeile {
  rechte: Pick<ZugriffDienst, 'pruefeRecht'>;
  historie: Pick<MappenHistorie, 'notiere'>;
  ereignisse: Pick<EreignisseDienst, 'neueAufgabe'>;
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const KANAL_MAX = 200;

interface AnfrageMelden {
  /** Die Mappe, die die Anfrage meldet (z. B. „Auskunftsersuchen“). */
  anfrage: string;
  /** Die betroffene Person (Mappe). */
  person: string;
  /** Eingang JJJJ-MM-TT; sonst heute. */
  eingang: string | null;
  kanal: string;
  z: Zugriff;
  von: string;
  automatisierung?: string;
  trocken?: boolean;
}

/** Ergebnis: angelegt (oder schon vorhanden), mit Antwortfrist und dem Titel der Person, wie das Konto ihn sieht. */
interface AnfrageErgebnis {
  aufgabe: string | null;
  vorhanden: boolean;
  bis: string;
  titel: string;
}

/** Eigene Bitte um Auskunft aus Mein Konto (#2201): seit wann, Antwort bis. */
export interface SelbstAnfrage {
  angefragt: string;
  bis: string;
}

const istAnfrageVon = (a: Aufgabe, anfrage: string) => a.anlass?.art === 'auskunft' && a.anlass.anfrage === anfrage;

export class AuskunftAnfragen {
  constructor(
    private readonly kern: Kern,
    private readonly teile: AnfragenTeile,
  ) {}

  /** Antwortfrist an der Person anlegen – höchstens eine offene je meldender Mappe. Rechte: Person lesen dürfen. */
  async melden(e: AnfrageMelden): Promise<AnfrageErgebnis> {
    const m = await this.teile.rechte.pruefeRecht(e.z, e.person, 'R');
    const eingang = e.eingang && DATUM.test(e.eingang) ? e.eingang : heuteIn();
    const bis = fristBis(eingang);
    const titel = m.titel || t('meldungen.dienst.ohne-titel');
    const schon = (await this.kern.repo.offeneAufgaben({ mappeIds: [m.id] })).find((a) => istAnfrageVon(a, e.anfrage));
    if (schon) return { aufgabe: schon.id, vorhanden: true, bis: schon.datum ?? bis, titel };
    if (e.trocken) return { aufgabe: null, vorhanden: false, bis, titel };
    const kanal = e.kanal.trim().slice(0, KANAL_MAX);
    const text =
      t('meldungen.dienst.auskunft-nach-art-15-2', { wert: titel, datumText: datumText(bis), datumText2: datumText(eingang) }) +
      (kanal ? t('meldungen.dienst.auskunft-kanal', { kanal }) : '');
    // Ohne Empfänger = Administratoren; feldKey wie in der Werkbank, damit die Liste der Auskünfte die Frist findet.
    const a = await this.teile.ereignisse.neueAufgabe({
      id: randomUUID(),
      mappeId: m.id,
      empfaengerId: null,
      art: 'manuell',
      feldKey: FRIST_SCHLUESSEL,
      text,
      datum: bis,
      anlass: { art: 'auskunft', anfrage: e.anfrage, ...(e.automatisierung ? { automatisierung: e.automatisierung } : {}) },
      erstellt: '',
      erstelltVon: e.von,
      erledigt: null,
      erledigtVon: null,
    });
    await this.teile.historie.notiere(m.id, e.von, 'aufgabe', {
      text: t('meldungen.dienst.fuer', { name: await this.kern.name(null), text }),
      aufgabe: a.id,
      aufgabenart: 'manuell',
      fuer: null,
      aufgabentext: text,
    });
    await this.melde(e.anfrage, m.id, 'angefragt', null, e.von);
    protokoll.modul('datenschutz').info('Auskunftsanfrage gemeldet', { mappeId: m.id, anfrage: e.anfrage, frist: bis });
    return { aufgabe: a.id, vorhanden: false, bis, titel };
  }

  /**
   * „Auskunft anfragen“ in Mein Konto (#2201): Ist „Meine Daten exportieren“ aus, bittet die Person selbst um eine
   * Auskunft. Wie eine gemeldete Anfrage: Antwortfrist an ihrer eigenen Mappe für die Administratoren, Anlass zeigt auf
   * sie selbst. Höchstens eine offene; eine zweite Bitte gibt die offene zurück. Keine Rechteprüfung: es ist die eigene.
   */
  async selbstAnfragen(person: string, von: string): Promise<SelbstAnfrage> {
    const schon = await this.selbstStand(person);
    if (schon) return schon;
    const m = await this.kern.repo.holeMappe(person);
    if (!m) throw new Error(`Keine Mappe zur Person ${person}`);
    const eingang = heuteIn();
    const bis = fristBis(eingang);
    const text =
      t('meldungen.dienst.auskunft-nach-art-15-2', {
        wert: m.titel || t('meldungen.dienst.ohne-titel'),
        datumText: datumText(bis),
        datumText2: datumText(eingang),
      }) + t('meldungen.dienst.auskunft-kanal', { kanal: t('meldungen.dienst.auskunft-kanal-mein-konto') });
    const a = await this.teile.ereignisse.neueAufgabe({
      id: randomUUID(),
      mappeId: m.id,
      empfaengerId: null,
      art: 'manuell',
      feldKey: FRIST_SCHLUESSEL,
      text,
      datum: bis,
      anlass: { art: 'auskunft', anfrage: person },
      erstellt: '',
      erstelltVon: von,
      erledigt: null,
      erledigtVon: null,
    });
    await this.teile.historie.notiere(m.id, von, 'aufgabe', {
      text: t('meldungen.dienst.fuer', { name: await this.kern.name(null), text }),
      aufgabe: a.id,
      aufgabenart: 'manuell',
      fuer: null,
      aufgabentext: text,
    });
    protokoll.modul('datenschutz').info('Auskunft in Mein Konto angefragt', { mappeId: m.id, frist: bis });
    return { angefragt: a.erstellt || new Date().toISOString(), bis };
  }

  /** Die offene eigene Bitte um Auskunft (#2201), sonst `null`. */
  async selbstStand(person: string): Promise<SelbstAnfrage | null> {
    const a = (await this.kern.repo.offeneAufgaben({ mappeIds: [person] })).find((x) => istAnfrageVon(x, person));
    return a ? { angefragt: a.erstellt, bis: a.datum ?? fristBis(a.erstellt.slice(0, 10)) } : null;
  }

  /**
   * Zurückziehen: offene Fristen dieser Anfrage erledigen – nur, solange es seit der Anfrage keine Auskunft für die Person
   * gibt (dann ist die Anfrage beantwortet oder in Arbeit, und das entscheidet die Werkbank). Ergebnis: erledigt bzw. stehen geblieben.
   */
  async zurueckziehen(anfrage: string, von: string, trocken = false): Promise<{ erledigt: number; bleibt: number }> {
    const offen = (await this.kern.repo.offeneAufgaben({})).filter((a) => istAnfrageVon(a, anfrage));
    if (!offen.length) return { erledigt: 0, bleibt: 0 };
    let erledigt = 0,
      bleibt = 0;
    for (const a of offen) {
      // Je Person alle Einträge zur Auskunft seit der Anfrage – ohne Obergrenze über alle Personen.
      const beantwortet = (await this.kern.repo.historie(a.mappeId, { arten: ['auskunft'] })).some(
        (h) => h.zeit >= a.erstellt && zustandAusHistorie(h.daten as Record<string, unknown>) !== null,
      );
      if (beantwortet) {
        bleibt++;
        continue;
      }
      erledigt++;
      if (trocken) continue;
      await this.kern.erledigeAufgabe(a.id, null);
      await this.teile.historie.notiere(a.mappeId, von, 'aufgabe', {
        text: t('meldungen.dienst.auskunft-zurueckgezogen', { text: a.text }),
        aufgabe: a.id,
        aufgabenart: a.art,
        fuer: a.empfaengerId,
        aufgabentext: a.text,
        zurueckgezogen: true,
      });
      await this.melde(anfrage, a.mappeId, 'zurueckgezogen', null, von);
      protokoll.modul('datenschutz').info('Auskunftsanfrage zurückgezogen', { mappeId: a.mappeId, anfrage });
    }
    return { erledigt, bleibt };
  }

  private async melde(anfrage: string, person: string, zustand: string, auskunft: string | null, von: string | null) {
    await this.kern.ereignis('auskunft.zustand', { mappe: anfrage, typ: await this.kern.typVon(anfrage), person, zustand, auskunft }, von);
  }
}
