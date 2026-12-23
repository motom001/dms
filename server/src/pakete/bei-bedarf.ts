/**
 * Fehlende Pakete im Moment des Bedarfs (#2389), je nach „Was Ablago darf“: Bei „Alles erledigen, ich prüfe danach“ holt
 * Ablago ein Paket selbst aus dem offiziellen Katalog, sobald ein Brief es wirklich braucht (`FehlendePakete`, #1920) –
 * auch über das Internet und ohne Klick. Diese Folge steht an der Antwort; wer sie mit diesem Satz gewählt hat, wird
 * nicht noch einmal gefragt. Wer „Alles erledigen“ schon vorher gewählt hatte, kannte sie nicht: Dort bietet Ablago
 * fehlende Pakete weiter nur an, bis jemand den einmaligen Hinweis in der Übersicht bestätigt.
 *
 * Ob Ablago gerade darf, sagt `bedarfLage` (darf.ts); installiert wird über `verwaltung/bedarfspakete.ts`. Was jemand entfernt, kommt nicht wieder von selbst.
 */
import type { Einstellungen } from '../einstellungen/einstellungen';

/** Schlüssel des einmaligen Hinweises in der Übersicht. */
export const BEDARF_HINWEIS = 'pakete.bei-bedarf';
/** Einstellung: Jemand hat „Alles erledigen“ mit dieser Folge gewählt oder den Hinweis bestätigt. */
const BEKANNT_EINSTELLUNG = 'pakete_bei_bedarf';
/** Einstellung mit den Ids entfernter Pakete. */
const ENTFERNT_EINSTELLUNG = 'pakete_entfernt';

/** Die Folge ist bekannt: Ablago darf fehlende Pakete selbst holen, solange „Alles erledigen“ gilt. */
export async function merkeBedarfBekannt(einst: Einstellungen | undefined, von: string): Promise<void> {
  await einst?.schreibe(BEKANNT_EINSTELLUNG, { von, am: new Date().toISOString() });
}

export const istBedarfBekannt = async (einst: Einstellungen) => !!(await einst.lies(BEKANNT_EINSTELLUNG));

export async function entferntePakete(einst: Einstellungen | undefined): Promise<string[]> {
  const v = await einst?.lies(ENTFERNT_EINSTELLUNG);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** Beim Entfernen: Dieses Paket nicht wieder von selbst holen (anbieten schon). */
export async function merkeEntferntesPaket(einst: Einstellungen | undefined, id: string): Promise<void> {
  const bisher = await entferntePakete(einst);
  if (!bisher.includes(id)) await einst?.schreibe(ENTFERNT_EINSTELLUNG, [...bisher, id]);
}
