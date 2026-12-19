/**
 * Was Werkbank → Anmeldeschutz → Wie ihr euch anmeldet zeigt (#2200) – ohne React, damit es sich prüfen lässt.
 */
export type Schutzart = 'passwort' | 'voll' | 'ohne';

/** Hinweis unter der Wahl: nur das Lockern aus „E-Mail-Adresse und Passwort“ fragt einmal nach dem Passwort. */
export function anmeldeartHinweis(
  darf: boolean,
  schutzart: Schutzart,
): 'profil.anmeldung.nur-verwaltung' | 'werkbank.anmeldeart.lockern' | 'profil.anmeldung.fuer-alle' {
  if (!darf) return 'profil.anmeldung.nur-verwaltung';
  return schutzart === 'voll' ? 'werkbank.anmeldeart.lockern' : 'profil.anmeldung.fuer-alle';
}

/**
 * Passwort abschalten: mit genau einem Konto Text und Knopf, mit mehreren nur ein leiser Satz, warum es nicht geht –
 * nie eine Überschrift ohne Aktion. Wer nicht ändern darf, sieht nichts davon.
 */
export function abschaltenZeigen(darf: boolean, konten: number): 'knopf' | 'mehrere' | null {
  if (!darf) return null;
  return konten === 1 ? 'knopf' : 'mehrere';
}
