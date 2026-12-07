/**
 * GiroCode (EPC-QR, #1900): der QR-Code „Einfach per Bank-App einscannen“ auf Rechnungen und Mahnungen. Er enthält in
 * fester Form, was eine Überweisung braucht – Empfänger, IBAN, Betrag und Verwendungszweck (EPC069-12, Version 001 und
 * 002). Ablago liest ihn, wenn ein Paket mit `dms:codes` (z. B. „Barcodes“) die Codes des Dokuments gelesen hat.
 *
 * Aufbau, eine Angabe je Zeile: `BCD`, Version, Zeichensatz, `SCT`, BIC (ab 002 freiwillig), Name des Empfängers,
 * IBAN, Betrag (`EUR123.45`), Zweck-Code, strukturierte Referenz (RF…), Verwendungszweck als Text, Hinweis an den
 * Nutzer. Reine Funktionen ohne Abhängigkeiten.
 */

export interface GiroCode {
  /** Empfänger der Überweisung – fast immer der Aussteller. */
  name: string;
  iban: string;
  bic?: string;
  /** Betrag, wenn angegeben (0,01 bis 999.999.999,99). */
  betrag?: { betrag: number; waehrung: string };
  /** Strukturierte Referenz (RF…) bzw. Verwendungszweck als Text – im Code steht höchstens eins von beiden. */
  referenz?: string;
  zweck?: string;
}

const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;

/** Betrag aus der Zeile „EUR123.45“; nichts, wenn er fehlt oder unter einem Cent liegt. */
function betragAus(zeile: string): GiroCode['betrag'] {
  const b = /^([A-Z]{3})(\d{1,9}(?:\.\d{1,2})?)$/.exec(zeile.trim());
  const betrag = b ? Number(b[2]) : 0;
  return b && betrag >= 0.01 ? { betrag, waehrung: b[1] } : undefined;
}

/** Inhalt eines Codes als GiroCode lesen; null, wenn es keiner ist (oder Pflichtangaben fehlen). */
export function liesGiroCode(inhalt: string): GiroCode | null {
  const z = inhalt
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((x) => x.trim());
  while (z.length < 11) z.push('');
  if (z[0] !== 'BCD' || !['001', '002'].includes(z[1]) || z[3] !== 'SCT') return null;
  const [name, iban] = [z[5], z[6].replace(/\s/g, '').toUpperCase()];
  if (!name || !IBAN.test(iban)) return null;
  const betrag = betragAus(z[7]);
  return {
    name: name.slice(0, 70),
    iban,
    ...(z[4] ? { bic: z[4] } : {}),
    ...(betrag ? { betrag } : {}),
    ...(z[9] ? { referenz: z[9].slice(0, 35) } : {}),
    ...(z[10] ? { zweck: z[10].slice(0, 140) } : {}),
  };
}

/**
 * Eine Nummer aus dem Verwendungszweck (für die Rechnungsnummer): die Referenz, sonst ein einzelnes Wort mit Ziffer
 * hinter „Rechnung“, „Re.“, „RG“, „Nr.“ oder allein. Nichts, wenn der Zweck nur Text ist.
 */
export function nummerAusZweck(g: GiroCode): string | null {
  if (g.referenz) return null; // RF-Referenzen sind Prüfnummern der Bank, keine Rechnungsnummern.
  const z = g.zweck ?? '';
  const m =
    /(?:rechnung(?:s-?nr\.?|snummer)?|re\.?-?nr\.?|re\.|rg\.?|rechn\.?|nr\.)[\s:]*([A-Za-z0-9][A-Za-z0-9/.-]*\d[A-Za-z0-9/.-]*)/i.exec(z) ??
    /^\s*([A-Za-z0-9][A-Za-z0-9/.-]*\d[A-Za-z0-9/.-]*)\s*$/.exec(z);
  const w = m?.[1]?.replace(/[./-]+$/, '');
  return w && w.length >= 3 && w.length <= 40 ? w : null;
}
