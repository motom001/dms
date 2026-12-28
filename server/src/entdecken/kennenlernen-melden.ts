/**
 * Was nach dem Kennenlernen noch fehlt (#2657): je Mappe eine Benachrichtigung „Bitte vervollständigen“ unter „Zu
 * erledigen“ der Person, die sich kümmert. Wie sie aussieht, bestimmt die Automatisierungsvorlage des Fragen-Pakets. Was
 * so nicht ankommt – ältere Pakete ohne die Vorlage, Vorlage abgeschaltet, keine Mappe –, bleibt auf der Startseite.
 */
import type { Folgen, KontoWert, OffenePunkte } from '../../../shared/src/kennenlernen-folgen';
import type { KennenlernenErgebnis } from '../../../shared/src/kennenlernen-stand';
import { AUFGABE_MAX, type Benutzer } from '../../../shared/src/model';
import type { ViaVorlage } from '../aufgaben';
import { t } from '../sprache/sprache';

/** Schlüssel der Automatisierungsvorlage in einem Paket mit Fragen (`inhalt/ablaufvorlagen.yaml`). */
const VORLAGE = 'vervollstaendigen';

/** Der Benutzer eines Menschen aus dem Gespräch (#2629), wenn es genau einen gibt. */
export type KontoVon = (wer: KontoWert) => string | undefined;

export interface MeldenOptionen {
  /** Wendet die Vorlage an; liefert die Mappen, an denen es geklappt hat. */
  wendeAn(b: Benutzer, kennung: string, liste: ViaVorlage[]): Promise<Set<string>>;
  /** Welche dieser Mappen darf die Person sehen? */
  lesbar(b: Benutzer, ids: string[]): Promise<Set<string>>;
}

export interface Auftrag {
  paket: string;
  folgen: Folgen;
  ohne: string[];
  mappen: KennenlernenErgebnis['mappen'];
  gemeldet: KennenlernenErgebnis['gemeldet'];
  kontoVon: KontoVon;
  /** Wer geantwortet hat: bekommt, worum sich niemand sonst kümmert. */
  antwortet: string;
}

interface JeMappe {
  punkte: OffenePunkte[];
  wer?: KontoWert;
}

const kontoIn = (f: Folgen, schluessel: string): KontoWert | undefined =>
  Object.values(f.mappen.find((m) => m.schluessel === schluessel)?.werte ?? {}).find((w) => typeof w === 'object' && 'konto' in w) as
    KontoWert | undefined;

/** Ordnet zu, was fehlt: je Mappe, die es jetzt gibt. */
function jeMappe({ folgen, ohne, mappen }: Auftrag): Map<string, JeMappe> {
  const aus = new Map<string, JeMappe>();
  for (const p of folgen.offen) {
    const schluessel = p.mappen.find((k) => mappen[k]);
    if (!schluessel || (p.fehlt && ohne.includes(`fehlt:${p.fehlt}`))) continue;
    const x = aus.get(mappen[schluessel]) ?? { punkte: [], wer: kontoIn(folgen, schluessel) ?? p.wer };
    x.punkte.push(p);
    aus.set(mappen[schluessel], x);
  }
  return aus;
}

/** Meldet Neues und liefert, was damit nicht mehr auf der Startseite stehen muss. */
export async function melde(
  o: MeldenOptionen,
  b: Benutzer,
  a: Auftrag,
): Promise<{ erledigt: Set<string>; gemeldet: Record<string, string[]> }> {
  const alle = jeMappe(a);
  const lesbar = await o.lesbar(b, [...alle.keys()]);
  const gemeldet = { ...a.gemeldet };
  const liste = [...alle].flatMap(([mappeId, { punkte, wer }]): ViaVorlage[] => {
    const texte = [...new Set(punkte.map((p) => p.text))];
    const neu = texte.filter((x) => !gemeldet[mappeId]?.includes(x));
    if (!neu.length || !lesbar.has(mappeId)) return [];
    const konto = wer && a.kontoVon(wer);
    const text = (l: string[]) => {
      const was = l.join(', ');
      return (wer && !konto ? t('meldungen.entdecken.kennenlernen-fuer', { name: wer.konto, was }) : was).slice(0, AUFGABE_MAX);
    };
    // Abgehaktes kommt nicht wieder: Ist nichts mehr offen, geht es nur um das Neue.
    return [{ mappeId, empfaengerId: konto ?? a.antwortet, text: (offen) => text(offen ? texte : neu) }];
  });
  for (const id of await o.wendeAn(b, `${a.paket}:${VORLAGE}`, liste))
    gemeldet[id] = [...new Set([...(gemeldet[id] ?? []), ...alle.get(id)!.punkte.map((p) => p.text)])];
  const da = (p: OffenePunkte) => [...alle].some(([id, x]) => x.punkte.includes(p) && gemeldet[id]?.includes(p.text));
  const offen = new Set(a.folgen.offen.filter((p) => !da(p)).map((p) => p.fehlt));
  return { erledigt: new Set(a.folgen.offen.flatMap((p) => (p.fehlt && !offen.has(p.fehlt) ? [`fehlt:${p.fehlt}`] : []))), gemeldet };
}
