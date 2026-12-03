/**
 * Dann-Karte „Auskunftsanfrage melden“ (#669): Eine Mappe (z. B. „Auskunftsersuchen“ aus dem gleichnamigen Paket)
 * meldet eine Anfrage nach Art. 15 DSGVO an die Datenschutz-Auskünfte der Werkbank – mit der Person aus einem
 * Verweisfeld, dem Eingang aus einem Datumsfeld (leer = heute) und dem Kanal aus einem beliebigen Feld. Der Kern legt
 * die Antwortfrist (Eingang + 1 Monat) als Aufgabe für die Administratoren an, wie „Anfrage eingegangen am“ in der
 * Werkbank. Mit `zurueckziehen` erledigt die Karte die Frist wieder, solange noch keine Auskunft erstellt ist.
 *
 * Erstellen und Zustellen bleiben in der Werkbank. Zurück an die Mappe geht nur der Zustand (Ereignis
 * `auskunft.zustand`, Platzhalter `{zustand}`) – nie Inhalte der Auskunft. Hier nur Bereinigen, Prüfen und Kurzform.
 */
import type { Feld, Mappentyp } from './model/basis';
import { t } from './texte';
import type { DannAuskunft } from './automatisierung-typen';

/** Karte aus einer Eingabe (Editor, Schnittstelle, Paket). */
export function bereinigeAuskunft(x: Record<string, unknown>, kid: string, id: (v: unknown) => string): DannAuskunft {
  const eingang = id(x.eingang),
    kanal = id(x.kanal);
  return {
    id: kid,
    art: 'auskunft',
    was: x.was === 'zurueckziehen' ? 'zurueckziehen' : 'melden',
    person: id(x.person),
    ...(eingang ? { eingang } : {}),
    ...(kanal ? { kanal } : {}),
  };
}

const feldIn = (typ: Pick<Mappentyp, 'felder'> | null, key: string | null | undefined): Feld | undefined =>
  key ? typ?.felder.find((f) => f.key === key) : undefined;

/** Was an der Karte nicht (mehr) passt: Mappentyp, Verweisfeld der Person, Datumsfeld des Eingangs, Feld des Kanals. */
export function auskunftProbleme(d: DannAuskunft, typ: Mappentyp | null): string[] {
  if (!typ) return [t('gemeinsam.automatisierung.auskunft-braucht-typ')];
  const p: string[] = [];
  const person = feldIn(typ, d.person);
  if (!d.person) p.push(t('gemeinsam.automatisierung.auskunft-person-waehlen'));
  else if (!person) p.push(t('gemeinsam.automatisierung.auskunft-feld-fehlt', { key: d.person, name: typ.name }));
  else if (person.typ !== 'referenz') p.push(t('gemeinsam.automatisierung.auskunft-kein-verweis', { label: person.label }));
  if (d.was === 'zurueckziehen') return p;
  const eingang = feldIn(typ, d.eingang);
  if (d.eingang && !eingang) p.push(t('gemeinsam.automatisierung.auskunft-feld-fehlt', { key: d.eingang, name: typ.name }));
  else if (eingang && eingang.typ !== 'datum') p.push(t('gemeinsam.automatisierung.auskunft-kein-datum', { label: eingang.label }));
  const kanal = feldIn(typ, d.kanal);
  if (d.kanal && !kanal) p.push(t('gemeinsam.automatisierung.auskunft-feld-fehlt', { key: d.kanal, name: typ.name }));
  else if (kanal?.typ === 'passwort') p.push(t('gemeinsam.automatisierung.auskunft-kanal-passwort', { label: kanal.label }));
  return p;
}

/** Kurzform: „Auskunftsanfrage melden (Person: Betroffene Person)“ bzw. „Auskunftsanfrage zurückziehen“. */
export function auskunftKurz(d: DannAuskunft, typ: Mappentyp | null): string {
  const person = feldIn(typ, d.person)?.label ?? (d.person || '?');
  return d.was === 'zurueckziehen'
    ? t('gemeinsam.automatisierung.auskunft-kurz-zurueckziehen', { person })
    : t('gemeinsam.automatisierung.auskunft-kurz-melden', { person });
}
