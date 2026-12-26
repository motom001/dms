/**
 * Meine Geräte (#1922): welche Geräte und Programme sich mit Ablago verbinden und was jedes darf – an genau einer
 * Stelle. Die Person wählt nie selbst eine Schlüsselstufe: Ablago kennt seine Clients und gibt jedem genau die Rechte,
 * die er braucht. Ein neuer Client bringt hier seinen Eintrag mit.
 */

/** Stufen eines Schlüssels, die ein Gerät bekommen kann (Teilmenge der Stufen in `apischluessel.ts`). */
type GeraeteRecht = 'einliefern' | 'zaehler' | 'lesen' | 'schreiben';

interface GeraeteArtBasis {
  /** Kennung, die der Client beim Koppeln nennt und die am Schlüssel steht. */
  kennung: string;
  /** Anzeigename, zugleich Name des Schlüssels. */
  name: string;
  /** Gruppe im Assistenten „Neues Gerät verbinden“. */
  gruppe: 'mailprogramm' | 'handy' | 'zuhause' | 'assistent';
  /** Was der Schlüssel darf. */
  recht: GeraeteRecht;
}

/** Verbindet sich per Code (#1921): Das Gerät zeigt einen Code, die Person bestätigt ihn in Ablago. */
export interface KoppelArt extends GeraeteArtBasis {
  koppeln: true;
  /** Wo es den Client gibt. */
  download: string;
}

/**
 * Verbindet sich mit einem Schlüssel, den die Person dort einträgt (#2197): Ablago legt ihn mit der passenden Stufe an,
 * zeigt ihn einmal und merkt sich, wofür er ist – so steht das Programm unter Meine Geräte.
 */
export interface SchluesselArt extends GeraeteArtBasis {
  koppeln: false;
  /** Anleitung für die andere Seite, falls es eine öffentliche gibt. */
  anleitung?: string;
}

export type GeraeteArt = KoppelArt | SchluesselArt;

/** Thunderbird-Erweiterung „An Ablago“ (motom001/dms-clients#64): schickt Mails in „Neue Post“. */
export const THUNDERBIRD: KoppelArt = {
  kennung: 'thunderbird',
  name: 'Thunderbird',
  gruppe: 'mailprogramm',
  recht: 'einliefern',
  koppeln: true,
  download: 'https://github.com/motom001/dms-clients/releases',
};

/**
 * Ablago-App für iPhone und iPad (motom001/dms-clients#81, #2369): scannen, teilen, suchen, Zu erledigen. Sie liest und
 * ändert, was die Person selbst darf – „nur lesen“ könnte nichts einscannen und nichts abhaken.
 */
export const IPHONE: KoppelArt = {
  kennung: 'iphone',
  name: 'iPhone',
  gruppe: 'handy',
  recht: 'schreiben',
  koppeln: true,
  download: 'https://github.com/motom001/dms-clients/blob/main/ios/README.md',
};

/**
 * Link im QR-Code der Seite „iPhone verbinden“ (#2369): öffnet die App mit der Adresse. Die Einladung (#2467) gilt einmal
 * und kurz; mit ihr meldet sich das Gerät bei genau der Seite, die den QR-Code zeigt. Erlauben muss die Person dort.
 */
export const appLink = (adresse: string, einladung: string) =>
  `ablago://verbinden?adresse=${encodeURIComponent(adresse)}&einladung=${encodeURIComponent(einladung)}`;

/** Gilt die Adresse nur auf dem Rechner, auf dem der Browser läuft? Ein iPhone erreicht sie dann nicht. */
export const nurAufDiesemRechner = (adresse: string) =>
  /^(localhost|.+\.localhost|\[::1\]|127\.\d+\.\d+\.\d+)$/.test(new URL(adresse).hostname);

/** Dieselbe Adresse mit dem Namen, unter dem andere Geräte im Netz den Rechner erreichen (#2488). */
export function adresseImNetz(adresse: string, name: string): string {
  const u = new URL(adresse);
  u.hostname = name;
  return u.origin;
}

/** Höchstlänge für den Namen, den eine Person ihrem Gerät gibt. */
export const GERAETENAME_MAX = 60;

/** Homey Pro (motom001/dms-clients, homey): zeigt die Zahlen – Schlüssel „nur Zähler“. */
export const HOMEY: SchluesselArt = {
  kennung: 'homey',
  name: 'Homey',
  gruppe: 'zuhause',
  recht: 'zaehler',
  koppeln: false,
  anleitung: 'https://github.com/motom001/dms-clients/blob/main/homey/README.md',
};

/** Home Assistant (motom001/dms-clients-homeassistant): zeigt die Zahlen – Schlüssel „nur Zähler“. */
export const HOME_ASSISTANT: SchluesselArt = {
  kennung: 'home-assistant',
  name: 'Home Assistant',
  gruppe: 'zuhause',
  recht: 'zaehler',
  koppeln: false,
  anleitung: 'https://github.com/motom001/dms-clients-homeassistant/blob/main/README.md',
};

/** CustosHome (#2197): liest über MCP Post, Aufgaben und Mappen, um Fragen zu beantworten – Schlüssel „nur lesen“. */
export const CUSTOSHOME: SchluesselArt = {
  kennung: 'custoshome',
  name: 'CustosHome',
  gruppe: 'assistent',
  recht: 'lesen',
  koppeln: false,
};

const GERAETE: readonly GeraeteArt[] = [THUNDERBIRD, IPHONE, HOMEY, HOME_ASSISTANT, CUSTOSHOME];

export const geraeteArt = (kennung: unknown): GeraeteArt | undefined =>
  typeof kennung === 'string' ? GERAETE.find((g) => g.kennung === kennung) : undefined;

/** Nur Arten, die sich per Code koppeln – alles andere lehnt das Koppeln ab. */
export function koppelArt(kennung: unknown): KoppelArt | undefined {
  const a = geraeteArt(kennung);
  return a?.koppeln ? a : undefined;
}

/** Nur Arten mit einem Schlüssel zum Eintragen (#2197). */
export function schluesselArt(kennung: unknown): SchluesselArt | undefined {
  const a = geraeteArt(kennung);
  return a && !a.koppeln ? a : undefined;
}

/** Zeichen eines Kopplungscodes: ohne 0/O, 1/I/L und U/V, die man verwechselt. */
export const KOPPEL_ZEICHEN = 'ABCDEFGHJKMNPQRSTWXYZ23456789';
export const KOPPEL_LAENGE = 8;

/** Code, wie er dasteht: `K7PX-3MNA`. */
export const zeigeKoppelcode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Code, wie ihn jemand eingibt (klein, mit Strich oder Leerzeichen) → wie gespeichert; null, wenn er so nicht passt. */
export function koppelcodeAus(eingabe: unknown): string | null {
  if (typeof eingabe !== 'string') return null;
  const c = eingabe.toUpperCase().replace(/[\s-]/g, '');
  if (c.length !== KOPPEL_LAENGE) return null;
  for (const z of c) if (!KOPPEL_ZEICHEN.includes(z)) return null;
  return c;
}

/** Ungenutzt seit so vielen Tagen: Ablago schlägt vor, das Gerät zu trennen (#1922). */
export const LANGE_NICHT_TAGE = 90;
