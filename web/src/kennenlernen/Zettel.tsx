import {
  antwortSchluessel,
  JEMAND,
  kennenlernText,
  type FrageAngabe,
  type GespraechSeite,
  type Kennenlernen,
  type MappenAngabe,
  type Stelle,
} from '../../../shared/src/kennenlernen';
import { istGefuellt, zeilenAus, type Durchgang, type Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { antwortText, einsetzen, folgenAus } from '../../../shared/src/kennenlernen-folgen';
import { vorschlaege } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { t } from '../sprache';
import { weiterText } from './texte';
import s from './Kennenlernen.module.css';

/** Eine beantwortete Frage in Kurzform; die erste einer Seite steht ohne ihren Text. */
function kurzeAntwort(d: Durchgang, f: FrageAngabe, x: GespraechSeite, erste: boolean): string {
  if (f.art === 'haushalt' || f.still) return '';
  const a = d.lies(f.schluessel, x);
  if (f.art === 'zeilen')
    return zeilenAus(a)
      .filter((z) => z.wer && z.wer !== JEMAND)
      .map((z) => [d.zeilen(f, x).find((y) => y.schluessel === z.zeile)?.text, z.anbieter].filter(Boolean).join(': '))
      .join(', ');
  const ohneAllein = f.art === 'auswahl' ? { ...f, antworten: f.antworten?.filter((y) => !y.allein) } : f;
  const text = antwortText(ohneAllein, a, sprache());
  if (!text) return '';
  // Bei einem „Ja“, einer Zahl oder einem Datum steht die Frage dabei, sonst sagt die Zeile nichts.
  const mitFrage = f.art === 'zahl' || f.art === 'datum' || (!erste && text.length <= 4);
  const davor = kennenlernText(f, 'kurz', sprache()) || (mitFrage ? kennenlernText(f, 'text', sprache()) : '');
  return [davor, text].filter(Boolean).join(': ');
}

/** Name der Mappe, die auf einer Seite entsteht; null, solange er fehlt. */
export const mappenname = (d: Durchgang, mappe: MappenAngabe, x: Stelle): string | null =>
  einsetzen(mappe.name, (k) => (k === 'person' ? (x.person ?? d.stand.ich) : antwortText(d.frage(k), d.lies(k, x), sprache())));

/** Antworten in Kurzform: je Frage eine Zeile. */
export function kurz(d: Durchgang, seiten: Schritt[]): string[] {
  return seiten.flatMap((x: Schritt) => {
    if (x.an) return [t('entdecken.kennenlernen.weitergeben.zettel', { was: weiterText(x.seite, 'kurz'), name: x.an })];
    // Wo eine Mappe entsteht, genügt ihr Name.
    if (x.seite.mappe) return [mappenname(d, x.seite.mappe, x)].filter((y) => y !== null);
    return x.fragen
      .map((f, i) => kurzeAntwort(d, f, x, i === 0))
      .filter(Boolean)
      .map((text) => (x.person ? `${x.person}: ${text}` : text));
  });
}

const beantwortet = (d: Durchgang, x: Schritt) => x.fragen.some((f) => istGefuellt(d.stand.antworten[antwortSchluessel(f.schluessel, x)]));

/** Ablagos Spickzettel: was es bisher weiß. Nur zum Mitlesen, deshalb für Vorleseprogramme eine eigene Region. */
export function Zettel({ fragen, d, ohne = [] }: { fragen: Kennenlernen; d: Durchgang; ohne?: string[] }) {
  const aus = vorschlaege(folgenAus(fragen, d.stand, sprache(), { ohneVertrauliches: true })).filter((v) => !ohne.includes(v.schluessel));
  const vertraulich = (fragen.themen ?? []).filter((x) => x.vertraulich && d.schritte.some((y) => y.thema === x && beantwortet(d, y)));
  const mappen = [
    ...aus.filter((v) => v.art === 'mappe').map((v) => v.text),
    ...vertraulich.map((x) => t('entdecken.kennenlernen.zettel.vertraulich', { thema: kennenlernText(x, 'titel', sprache()) })),
  ];
  const wissen = kurz(
    d,
    d.schritte.filter((x) => !x.thema?.vertraulich && (!x.seite.mappe || x.an)),
  );
  const leute = d.leute.map((m) => [m.name, m.nachname].filter(Boolean).join(' '));
  const teile: Array<[string, string[]]> = [
    [t('entdecken.kennenlernen.zettel.leute'), leute],
    [t('entdecken.kennenlernen.art.mappe'), mappen.filter((x) => !leute.includes(x))],
    // Was schon als Mappe dasteht, steht nicht noch einmal hier.
    [t('entdecken.kennenlernen.zettel.wissen'), [...new Set(wissen)].filter((x) => !mappen.includes(x))],
    [t('entdecken.kennenlernen.zettel.fehlt'), aus.filter((v) => v.art === 'fehlt').map((v) => v.text)],
  ];
  const da = teile.filter(([, l]) => l.length);
  const beruflich = fragen.fuer === 'beruflich';
  const titel = beruflich ? t('entdecken.kennenlernen.zettel.beruflich') : t('entdecken.kennenlernen.zettel');
  const leer = beruflich ? t('entdecken.kennenlernen.zettel.leer.beruflich') : t('entdecken.kennenlernen.zettel.leer');
  return (
    <section className={s.zettel} aria-label={titel}>
      <h3>{titel}</h3>
      {!da.length && <p>{leer}</p>}
      {da.map(([abschnitt, l]) => (
        <div key={abschnitt}>
          <strong>{l.length > ZEILEN ? `${abschnitt} (${l.length})` : abschnitt}</strong>
          <ul>
            {l.slice(-ZEILEN).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
/** So viele Zeilen je Abschnitt zeigt der Zettel; die neuesten zuletzt. */
const ZEILEN = 4;
