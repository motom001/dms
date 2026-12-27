import { SetupFlow, useSetup } from '@basis-app/ui';
import { SAMMELSCHRITTE, type Sammelschritt } from '../../../shared/src/einrichtungsplan';
import { t } from '../sprache';
import { meldungEinmal, nachDemLauf, stufen, type Stufe } from './ausfuehren';
import { uebernimmFrueherenStand } from './frueherer-stand';
import {
  darfUnbestaetigt,
  leereAntworten,
  leereSammlung,
  nichtsGeheimes,
  type Abschlussstand,
  type Ansicht,
  type Antworten,
  type Geheim,
  type Sammlung,
} from './sammlung';

/**
 * Stand des Einrichtungsassistenten (#804, #2563): Sammeln, Zusammenfassung und „Jetzt einrichten“ führt `SetupFlow` aus
 * `@basis-app/ui`; hier stehen Ablagos Antworten, Schritte und Stufen. Der Stand liegt im Speicher und – ohne Passwörter und
 * ohne Einstellungen der Pakete – in sessionStorage, damit Neuladen nichts verliert. Ein Abbruch vor „Jetzt einrichten“
 * hinterlässt so keine halbe Einrichtung: Angelegt ist bis dahin nichts.
 */

const SPEICHER = 'dms:assistent';
const speicher = () => {
  try {
    return sessionStorage;
  } catch {
    return null; // privates Fenster o. Ä.
  }
};

uebernimmFrueherenStand(SPEICHER, speicher());

/** Die Sammelschritte dieser Einrichtung: am PC (#2484) ohne „Dein Konto“. */
const schritteFuer = (technisch: Antworten['technisch']): readonly Sammelschritt[] =>
  technisch?.pc ? SAMMELSCHRITTE.filter((a) => a !== 'konto') : SAMMELSCHRITTE;

const zugriff = {
  antworten: () => ablauf.get().answers,
  geheim: () => ablauf.secrets,
  setzeGeheim: (x: Partial<Geheim>) => ablauf.setSecrets(x),
  setzeAbschluss: (x: Partial<Abschlussstand>) => setzeAbschluss(x),
};

// Der Ablauf fragt schon beim Aufbau nach seinen Schritten; den Stand gibt es erst danach.
const aufbau: { ablauf?: SetupFlow<Antworten, Sammelschritt, Stufe, Geheim> } = {};

/** `ablauf.get()` liest den Stand, `ablauf.secrets` die Passwörter – die gibt es nur im Speicher. */
export const ablauf: SetupFlow<Antworten, Sammelschritt, Stufe, Geheim> = new SetupFlow<Antworten, Sammelschritt, Stufe, Geheim>({
  empty: leereAntworten,
  noSecrets: nichtsGeheimes,
  steps: () => schritteFuer(aufbau.ablauf?.get().answers.technisch),
  stages: stufen(zugriff),
  errorText: meldungEinmal,
  interruptedText: () => t('einrichtung.lauf.neugeladen'),
  afterRun: (lauf) => nachDemLauf(zugriff, lauf),
  storage: speicher(),
  storageKey: SPEICHER,
  // Einstellungen der Pakete können Geheimnisse enthalten (Art „geheim“) – sie bleiben nur im Speicher.
  keep: (a) => {
    const { pakete } = a.sammlung;
    return pakete
      ? { ...a, sammlung: { ...a.sammlung, pakete: { ...pakete, eingabe: { ...pakete.eingabe, einstellungen: undefined } } } }
      : a;
  },
  // Felder, die eine neuere Version dazubrachte, bekommen ihre Vorgabe.
  revive: (x) => {
    const a = x as Partial<Antworten> | undefined;
    return a?.sammlung ? { ...leereAntworten(), ...a, sammlung: { ...leereSammlung(), ...a.sammlung } } : null;
  },
});
aufbau.ablauf = ablauf;
// Ein Stand von vor #2618: „Alles erledigen“ gewählt, aber nie bestätigt – der Schritt ist wieder offen.
if (darfUnbestaetigt(ablauf.get().answers.sammlung)) ablauf.reopen('darf');

export const setzeAntworten = (f: (a: Antworten) => Antworten) => ablauf.answer(f);
export const setzeSammlung = (f: (s: Sammlung) => Sammlung) =>
  ablauf.answer((a) => {
    const sammlung = f(a.sammlung);
    return sammlung === a.sammlung ? a : { ...a, sammlung };
  });
export const setzeAbschluss = (x: Partial<Abschlussstand>) => ablauf.answer((a) => ({ ...a, abschluss: { ...a.abschluss, ...x } }));

/** Ansicht, besuchte Schritte, Probleme, Lauf und unter `answers` alles Gesammelte. */
export const useAssistent = () => useSetup(ablauf);

/** „Zurück“; vor dem ersten Sammelschritt führt `zurWahl` zu „Neu oder Sicherung“. */
export function zurueckVon(von: Ansicht, zurWahl: () => void) {
  if (!ablauf.back(von)) zurWahl();
}
