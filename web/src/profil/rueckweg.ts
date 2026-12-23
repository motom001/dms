/**
 * Weg zurück zur Ablage aus „Mein Konto“ (#1302): die zuletzt besuchte Seite der Ablage, sonst ihre Startseite.
 *
 * App.tsx merkt sich jede Seite der Ablage; sie steht unter dem Fenster „Mein Konto“ (#2198), und sein ✕ führt dorthin. Gemerkt wird für
 * diesen Tab (sessionStorage), damit der Weg auch nach dem Neuladen einer Konto-Seite stimmt.
 */
const SCHLUESSEL = 'dms.letzte-ablage';
let letzte: string | null = null;

export function merkeAblage(adresse: string) {
  letzte = adresse;
  try {
    sessionStorage.setItem(SCHLUESSEL, adresse);
  } catch {
    /* ohne Speicher: nur bis zum Neuladen */
  }
}

export function letzteAblage(): string {
  if (!letzte) {
    try {
      letzte = sessionStorage.getItem(SCHLUESSEL);
    } catch {
      /* ohne Speicher */
    }
  }
  return letzte?.startsWith('/ablage') ? letzte : '/ablage';
}

/**
 * Die Seite der Ablage unter dem Fenster „Mein Konto“ (#2198). Ohne Sicht leitet die Ablage weiter – unter dem Fenster
 * darf sie das nicht, sonst schlösse es sich. Darum gleich ihre Startseite bzw. „Zu erledigen“.
 */
export function ablageUnterKonto(adresse: string, mitStart: boolean): string {
  const pfad = adresse.split('?')[0].replace(/\/+$/, '');
  if (pfad === '/ablage') return mitStart ? '/ablage/start' : '/ablage/eingang';
  return adresse;
}

/**
 * Weg zurück aus „Ablago entdecken“ (#2405): die Seite, von der man kam – auch aus der Werkbank oder „Mein Konto“, denn
 * der Assistent führt von überall dorthin. Ohne Merker die letzte Seite der Ablage.
 */
const SCHLUESSEL_ENTDECKEN = 'dms.vor-entdecken';
let vor: string | null = null;

export function merkeVorEntdecken(adresse: string) {
  vor = adresse;
  try {
    sessionStorage.setItem(SCHLUESSEL_ENTDECKEN, adresse);
  } catch {
    /* ohne Speicher: nur bis zum Neuladen */
  }
}

export function vorEntdecken(): string {
  if (!vor) {
    try {
      vor = sessionStorage.getItem(SCHLUESSEL_ENTDECKEN);
    } catch {
      /* ohne Speicher */
    }
  }
  return vor && /^\/(ablage|werkbank|profil)(\/|\?|$)/.test(vor) ? vor : letzteAblage();
}
