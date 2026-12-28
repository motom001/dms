/**
 * Einträge dynamischer Ansichten (#2652): je Wert des Felds, der lesbare Mappen hat, ein Eintrag mit deren Zahl. Gezählt
 * wird mit den Bedingungen der Ansicht und dem Lesefilter der Person; ein Verweis erscheint nur, wenn sie auch die
 * Zielmappe lesen darf – sonst stünde deren Titel im Baum.
 */
import type { Mappentyp } from '../../../shared/src/model';
import {
  type Aufloesung,
  EINTRAEGE_MAX,
  jeFeldVon,
  klauselnFuer,
  ordneEintraege,
  type Sicht,
  type Sichteintrag,
} from '../../../shared/src/sichten';
import type { Zugriff } from '../kern';
import type { Repo } from '../repo';
import type { ZugriffDienst } from '../zugriff';
import { fingerabdruck, type Gueltigkeit, type Haushaltsstand, Zaehlerspeicher, zeitabhaengig } from '../zwischenspeicher/zaehlerspeicher';

export class Sichteintraege {
  /** Zahlen je Ansicht; gleiche Eingaben (Klauseln, Feld, Lesefilter), gleiche Zahl – wie bei den Ansichten (#742). */
  private readonly speicher: Zaehlerspeicher<Array<{ wert: string; anzahl: number }>>;

  constructor(
    private readonly d: { repo(): Repo; rechte(): ZugriffDienst; gueltigkeit(): Gueltigkeit },
    stand: Haushaltsstand,
  ) {
    this.speicher = new Zaehlerspeicher<Array<{ wert: string; anzahl: number }>>(stand);
  }

  /** Einträge aller sichtbaren dynamischen Ansichten, je Id der Ansicht. */
  async alle(
    l: { sichten: Sicht[]; verborgen: Set<string>; typen: Map<string, Mappentyp>; aufloesung: Aufloesung },
    z?: Zugriff,
  ): Promise<Record<string, Sichteintrag[]>> {
    const lesen = z?.lesen ?? null;
    const dynamisch = l.sichten.flatMap((s) => {
      const feld = l.verborgen.has(s.id) || s.aus ? undefined : jeFeldVon(s, l.typen);
      return feld ? [{ s, feld }] : [];
    });
    const gezaehlt = await Promise.all(
      dynamisch.map(async ({ s, feld }) => {
        // Nur die Ansicht selbst: Ihre Unteransichten stehen daneben und haben eigene Zahlen.
        const klauseln = klauselnFuer([s], s.id, l.typen, l.aufloesung);
        const r = await this.speicher.hole(
          fingerabdruck({ v: 1, klauseln, feld: feld.key, lesen }),
          async () => ({
            wert: await this.d.repo().zaehleJeWert(klauseln, feld.key, lesen, EINTRAEGE_MAX),
            zeitabhaengig: zeitabhaengig(s.bedingungen),
          }),
          this.d.gueltigkeit(),
        );
        return { s, feld, werte: r.wert };
      }),
    );
    const ziele = [...new Set(gezaehlt.flatMap((x) => (x.feld.typ === 'referenz' ? x.werte.map((w) => w.wert) : [])))];
    const bezuege = ziele.length ? await this.d.repo().bezuege(ziele) : new Map<string, { titel: string }>();
    const lesbar = await this.d.rechte().lesbare(z, [...bezuege.keys()]);
    return Object.fromEntries(
      gezaehlt.map(({ s, feld, werte }) => [
        s.id,
        ordneEintraege(
          feld,
          feld.typ === 'auswahl'
            ? werte
            : werte.flatMap((w) => (lesbar.has(w.wert) ? [{ ...w, titel: bezuege.get(w.wert)?.titel ?? '' }] : [])),
        ),
      ]),
    );
  }
}
