/**
 * Text einer Aufgabe für eine Rolle (#2244): Alle Mitglieder lesen denselben Text. Ein Platzhalter erscheint darin nur mit
 * Inhalt, wenn ihn **jedes** Mitglied sehen darf – sonst steht dort dasselbe wie bei dem, der ihn nicht sehen darf (#795).
 */
export interface GefuellterText {
  text: string;
  /** Wie viele Platzhalter dabei verborgen blieben. */
  verborgen: number;
  /** Darf die Mappe gelesen werden? */
  mappe: boolean;
}

/** `fuelle` füllt einen Text mit den Rechten eines Mitglieds; ohne Mitglieder (`null`) mit denen dessen, der sie vergibt. */
export async function textFuerRolle<M>(
  text: string,
  mitglieder: M[],
  fuelle: (text: string, m: M | null) => Promise<GefuellterText>,
): Promise<GefuellterText> {
  if (!mitglieder.length) return fuelle(text, null);
  const strengster = async (teil: string) => {
    const alle: GefuellterText[] = [];
    for (const m of mitglieder) alle.push(await fuelle(teil, m));
    return { alle, streng: alle.reduce((a, b) => ((Number(!b.mappe) - Number(!a.mappe) || b.verborgen - a.verborgen) > 0 ? b : a)) };
  };
  const ganz = await strengster(text);
  if (ganz.alle.every((x) => x.text === ganz.alle[0].text)) return ganz.streng;
  // Die Mitglieder sehen Verschiedenes: Platzhalter einzeln, je der strengste Stand.
  const teile: GefuellterText[] = [];
  for (const teil of text.split(/(\{[^{}]+\})/)) {
    if (teil.startsWith('{')) teile.push((await strengster(teil)).streng);
    else teile.push({ text: teil, verborgen: 0, mappe: true });
  }
  return {
    text: teile.map((x) => x.text).join(''),
    verborgen: teile.reduce((n, x) => n + x.verborgen, 0),
    mappe: ganz.streng.mappe,
  };
}
