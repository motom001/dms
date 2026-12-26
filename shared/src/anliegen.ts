/**
 * Melden an einer Stelle (#2494): drei Anlässe – etwas klappt nicht, ein Paket fehlt, ein Wunsch – und der Verweis auf
 * ein Paket. Server und Oberfläche teilen hier die Angaben und den Vergleich eines Texts mit dem Katalog.
 */
import { falte } from './suche';

export const ANLAESSE = ['fehler', 'paket', 'wunsch'] as const;
export type Anlass = (typeof ANLAESSE)[number];

/** Verweis auf ein Paket: Die Kennung zählt, der Name ist der Stand beim Melden (ein umbenanntes Paket bleibt gemeint). */
export interface PaketVerweis {
  id: string;
  name: string;
  /** Mappentyp, nach dem ein Brief in „Neue Post“ aussieht (#1920). */
  typName?: string;
}

/** Was aus einer Bitte um ein Paket wurde: installiert oder „Jetzt nicht“. */
export type Ausgang = 'da' | 'nicht';

/** So lang darf der Satz bei „Jetzt nicht“ sein. */
export const ANTWORT_MAX = 300;

/** Was sich Ablago je Paket des offiziellen Katalogs für das Melden merkt. */
export interface MeldePaket {
  id: string;
  name: string;
  beschreibung?: string;
  /** Schon installiert? */
  da?: boolean;
}

/** Ein Paket mit den Texten, an denen man es in eigenen Worten erkennt. */
export interface PaketWorte extends MeldePaket {
  typen: Array<{ name: string; erkennbarAn?: string }>;
}

/** Wörter, die in fast jeder Bitte stehen und nichts über das Paket sagen. */
const FUELLWOERTER = new Set(
  falte(
    'aber alle alles auch besser bitte brauche brauchen damit dass dein deine dem den der die das diese dieser dort eine einem einen einer ' +
      'eines etwas fehlt für gerne geht gerät geräte geräten größer habe haben hätte hier hinzufügen ich ihr immer kann kleiner können könnte ' +
      'könnten legen lesen machen man mein meine meinem meinen meiner meines mich mir möchte möchten mit nach neue neuen nicht noch oder ohne ' +
      'paket pakete papiere sachen schön schöner schreiben schrift sehen sein sich sind sollte speichern text über unser unsere unserem ' +
      'unseren und unter unterlagen verwalten von vom wäre wann was wenn wer wie wir wird wollen wünsche würde zum zur ablage ablago ablegen ' +
      'abgelegt ansicht dokument dokumente mappe mappen mappentyp brief briefe ordner sammeln seite suche ' +
      'about able add also and archive document documents file files folder folders for from have letter letters like my need our package ' +
      'packages page papers please read some something store that the them there things this want with would write your you',
  ).split(' '),
);
/** Endungen, die ein Wort nicht ändern („Autos“, „Verträge“, „Impfungen“). */
const ENDUNG = /(ungen|ung|en|er|es|em|e|n|s)$/;
const stamm = (w: string) => (w.length > 4 ? w.replace(ENDUNG, '') : w);

const woerter = (text: string): string[] =>
  falte(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !FUELLWOERTER.has(w))
    .map(stamm);

/** Gleich, oder das eine steckt am Anfang bzw. Ende des anderen („Versicherung“ in „Kfz-Versicherungsschein“). */
const trifft = (a: string, b: string): boolean => {
  if (a === b) return true;
  const [kurz, lang] = a.length < b.length ? [a, b] : [b, a];
  return kurz.length >= 5 && (lang.startsWith(kurz) || lang.endsWith(kurz));
};

/** Gewicht je Fundstelle: Name vor Mappentyp vor Beschreibung vor „Woran man ihn erkennt“. */
const GEWICHTE = { name: 4, typ: 3, beschreibung: 2, erkennbar: 1.5 } as const;
/** Ab so vielen Punkten fragt Ablago nach. */
const MINDESTENS = 2;

/**
 * Welches Paket ist mit diesem Text gemeint? Ohne KI und ohne Netz: Wörter des Texts gegen Name, Mappentypen,
 * Beschreibung und „Woran man ihn erkennt“. Ein Wort, das viele Pakete kennen („Rechnung“), zählt wenig. Nur ein
 * eindeutig bestes Paket zählt; sonst `null` – Ablago behauptet keinen Treffer.
 */
export function paketAusText(text: string, pakete: readonly PaketWorte[]): PaketWorte | null {
  const gesucht = [...new Set(woerter(text))];
  if (!gesucht.length) return null;
  const punkte = new Map<PaketWorte, number>();
  const listen = pakete.map((p) => ({
    p,
    stellen: [
      [GEWICHTE.name, woerter(p.name)],
      [GEWICHTE.typ, p.typen.flatMap((x) => woerter(x.name))],
      // Helfer ohne eigene Mappentypen beschreiben sich mit Allerweltswörtern („auf dem Gerät“): Ein Wort allein genügt nicht.
      [p.typen.length ? GEWICHTE.beschreibung : GEWICHTE.beschreibung / 2, woerter(p.beschreibung ?? '')],
      [GEWICHTE.erkennbar, p.typen.flatMap((x) => woerter(x.erkennbarAn ?? ''))],
    ] as Array<[number, string[]]>,
  }));
  for (const w of gesucht) {
    const treffer = listen.flatMap(({ p, stellen }) => {
      const stelle = stellen.find(([, l]) => l.some((x) => trifft(w, x)));
      // Das ganze Wort zählt etwas mehr als ein Teil davon.
      return stelle ? [{ p, g: stelle[0] + (stelle[1].includes(w) ? 0.5 : 0) }] : [];
    });
    // Selten = aussagekräftig: Ein Wort in einem Paket zählt voll, eines in vier Paketen halb.
    for (const { p, g } of treffer) punkte.set(p, (punkte.get(p) ?? 0) + g / Math.sqrt(treffer.length));
  }
  const hoechste = Math.max(0, ...punkte.values());
  if (hoechste < MINDESTENS) return null;
  const beste = [...punkte].filter(([, n]) => n === hoechste).map(([p]) => p);
  // Gleichauf zählt nur das Hauptpaket vor seinen Ergänzungen („uebersetzen“ vor „uebersetzen.fr“).
  return beste.find((p) => beste.every((x) => x === p || x.id.startsWith(`${p.id}.`))) ?? null;
}
