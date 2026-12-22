/**
 * Hat ein Dienst im Netz beim Erkennen geholfen, und „Erkennung melden“ (#2347). Reine Teile ohne Oberfläche: der eine Satz
 * je KI-Paket unter „Wohin gehört das?“ und der Bericht zum Weitergeben. Der Bericht nennt nur Mappentypen, Felder, Wege
 * und Sicherheiten – nie Werte, Zitate, Begründungen, Titel oder Namen aus dem Brief.
 */
import type { Klassifizierung } from './klassifizierung';

/**
 * Stand eines KI-Pakets ohne eigenen Hinweis: `vorschlag` – gefragt, sein bester Mappentyp; `gefragt` – gefragt, seine
 * Vorschläge sind nicht unter den besten; `nichts` – gefragt, nichts gefunden; `aus` – nicht als Standard gewählt.
 */
export type KiSatz = { paket: { id: string; name: string } } & (
  { art: 'vorschlag'; typId: string } | { art: 'gefragt' | 'nichts' | 'aus' }
);

/** Je KI-Paket ein Satz. Wege mit Hinweis (gespart, gesperrt, keine Antwort) erklären sich schon selbst und fehlen hier. */
export function kiSaetze(klass: Pick<Klassifizierung, 'wege' | 'typen'>): KiSatz[] {
  const erg: KiSatz[] = [];
  for (const w of klass.wege) {
    const paket = w.paket;
    if (w.weg !== 'ki' || !paket || w.hinweis) continue;
    if (w.stand === 'aus') erg.push({ paket, art: 'aus' });
    else if (w.stand === 'leer') erg.push({ paket, art: 'nichts' });
    else if (w.stand === 'ok') {
      const [beste] = klass.typen
        .flatMap((x) =>
          x.belege.filter((b) => b.weg === 'ki' && b.paket?.id === paket.id).map((b) => ({ typId: x.typId, sicherheit: b.sicherheit })),
        )
        .sort((a, b) => b.sicherheit - a.sicherheit);
      erg.push(beste ? { paket, art: 'vorschlag', typId: beste.typId } : { paket, art: 'gefragt' });
    }
  }
  return erg;
}

interface MeldeFeld {
  /** Schlüssel des Felds bei einem Mappentyp aus einem Paket, sonst null (eigene Felder werden nur nummeriert). */
  schluessel: string | null;
  /** Wie sicher Ablago beim Wert war; fehlt, wenn es nichts vorgeschlagen hat. */
  sicherheit?: string;
  falsch: boolean;
}

export interface Meldeangaben {
  klass: Pick<Klassifizierung, 'wege' | 'typen' | 'vorschlag' | 'schwelle'>;
  /** Der gewählte Mappentyp. */
  gewaehlt?: string;
  typFalsch: boolean;
  felder: readonly MeldeFeld[];
  /** Womit die Felder ausgelesen wurden: Kennung des Pakets oder null für die eingebaute Erkennung. */
  engine: string | null;
  /** Kennung eines Mappentyps aus einem Paket; null bei eigenen (wie beim Bericht zu „Neue Post“, #1879). */
  kennung(typId: string): string | null;
  version?: string;
}

const prozent = (x: number) => `${Math.round(x * 100)} %`;

/** Der Bericht zum Weitergeben. Wie der Bericht zu „Neue Post“ immer deutsch: Er ist für die Entwicklung. */
export function meldeText(a: Meldeangaben): string {
  const eigene = new Map<string, number>();
  const typ = (id: string) => {
    const k = a.kennung(id);
    if (k) return k;
    if (!eigene.has(id)) eigene.set(id, eigene.size + 1);
    return `eigener Typ ${eigene.get(id)}`;
  };
  const feld = (f: MeldeFeld, i: number) => f.schluessel ?? `eigenes Feld ${i + 1}`;
  const v = a.klass.vorschlag;
  return [
    `Erkennung eines Briefs${a.version ? ` (Ablago ${a.version})` : ''}`,
    `Vorgeschlagen: ${v ? `${typ(v.typId)} ${prozent(v.sicherheit)}` : 'kein Mappentyp'}`,
    `Gewählt: ${a.gewaehlt ? typ(a.gewaehlt) : 'keiner'}`,
    `Mappentyp falsch erkannt: ${a.typFalsch ? 'ja' : 'nein'}`,
    '',
    'Beste Mappentypen:',
    ...a.klass.typen.map(
      (x) =>
        `- ${typ(x.typId)} ${prozent(x.sicherheit)}: ${x.belege.map((b) => `${b.paket?.id ?? b.weg} ${prozent(b.sicherheit)}`).join(', ')}`,
    ),
    '',
    `Wege: ${a.klass.wege.map((w) => `${w.paket?.id ?? w.weg} ${w.stand}`).join(', ')}`,
    `Felder ausgelesen mit: ${a.engine ?? 'eingebaut'}`,
    '',
    'Felder:',
    ...a.felder.map((f, i) => `- ${feld(f, i)}: ${f.sicherheit ?? 'nichts gefunden'}${f.falsch ? ' · FALSCH' : ''}`),
  ].join('\n');
}
