/**
 * Herkunft je Feld (#1760, Teil 1 von #654): Woher kommt ein Feld eines Mappentyps – aus einem Paket oder selbst
 * angelegt? Ablago merkt sich das im Paketstand der installierten Pakete (`typStand`, #653): Steht das Feld dort bei
 * einem Paket, gehört es diesem Paket; sonst hat die Verwaltung es angelegt (oder beim Update „behalten“, #1658).
 * Kennungen werden dafür nie umbenannt – die Kennung ist der Schlüssel der Werte in jeder Mappe.
 *
 * Eigene Datei ganz ohne Abhängigkeiten (auch ohne Typ-Importe), damit das Modell sie ohne Kreis nennen kann.
 */
/** Woher ein Feld kommt: aus einem Paket (Id und Name) oder selbst angelegt. */
export type FeldHerkunft = { art: 'paket'; paket: string; name: string } | { art: 'selbst' };

/** Was von einem Mappentyp gebraucht wird (Ausschnitt aus `Mappentyp`). */
interface TypMitFeldern {
  id: string;
  paket?: string;
  felder: Array<{ key: string; system?: boolean }>;
}
/** Was von einem installierten Paket gebraucht wird (Ausschnitt aus `InstalliertesPaket`, Paketstand #653). */
interface PaketMitStand {
  id: string;
  name: string;
  typStand?: Record<string, { felder: Array<{ key: string }> }>;
}

/** Hat irgendein Paket einen Paketstand für diesen Typ? Ohne (eigener Typ, Installation vor #653) gibt es keine Herkunft. */
const mitStand = (typId: string, pakete: PaketMitStand[]) => pakete.filter((p) => p.typStand?.[typId]);

/**
 * Herkunft eines Felds: das Paket, in dessen Paketstand es steht, sonst selbst angelegt. Stehen mehrere Pakete dafür,
 * gewinnt eines, das nicht das Ursprungspaket des Typs ist – wer ein Feld übernommen hat, dem gehört es (#654).
 */
function herkunftVon(key: string, typ: Omit<TypMitFeldern, 'felder'>, pakete: PaketMitStand[]): FeldHerkunft {
  const bei = pakete.filter((p) => p.typStand![typ.id].felder.some((f) => f.key === key));
  const p = bei.find((x) => x.id !== typ.paket) ?? bei[0];
  return p ? { art: 'paket', paket: p.id, name: p.name } : { art: 'selbst' };
}

/**
 * Herkunft je Feld eines Typs (ohne Systemfelder). Undefined, wenn kein Paket einen Stand für den Typ hat – bei rein
 * eigenen Typen stünde sonst an jedem Feld „selbst angelegt“, bei Installationen vor #653 wüsste man es nicht.
 */
export function feldHerkunft(typ: TypMitFeldern, pakete: PaketMitStand[]): Record<string, FeldHerkunft> | undefined {
  const mit = mitStand(typ.id, pakete);
  if (!mit.length) return undefined;
  return Object.fromEntries(typ.felder.filter((f) => !f.system).map((f) => [f.key, herkunftVon(f.key, typ, mit)]));
}

/**
 * Konfliktprüfung beim Update (#1760): Felder, die das Paket mitbringt, deren Kennung am Typ schon vorhanden ist und
 * die nicht zu diesem Paket gehören (nicht in seinem Paketstand) – selbst angelegt oder einem anderen Paket. Das Update
 * übernimmt daran nichts („Updates ändern nichts heimlich“). Ohne Paketstand (vor #653) gibt es keine Konflikte: Dann
 * bleibt es beim Verhalten davor („bleibt so, ob du es geändert hast, ist nicht bekannt“).
 */
export function fremdeFelder(
  paketFelder: Array<{ key: string }>,
  aktuell: Pick<TypMitFeldern, 'felder'>,
  stand: { felder: Array<{ key: string }> } | undefined,
): Set<string> {
  if (!stand) return new Set();
  return new Set(
    paketFelder
      .filter((pf) => aktuell.felder.some((f) => f.key === pf.key && !f.system) && !stand.felder.some((f) => f.key === pf.key))
      .map((pf) => pf.key),
  );
}
