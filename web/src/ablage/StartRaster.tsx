import { useCallback, useState, type ReactNode } from 'react';
import {
  ALTE_EINSTELLUNG,
  START_EINSTELLUNG,
  entfernt,
  hinzugefuegt,
  istVorgabe,
  kachelSchluessel,
  mitDarstellung,
  mitGroesse,
  startKacheln,
  umgesetzt,
  verschoben,
  type StartKachel,
} from '../../../shared/src/startkacheln';
import { useDaten } from '../daten';
import { t } from '../sprache';
import { Knopf } from '../bausteine';
import { Ansage, useZiehen } from '../ziehen';
import { KachelDazu, KachelLeiste, useKachelName } from './StartAnpassen';

/**
 * Raster der Startseite (#2142): die Kacheln des Benutzers in seiner Reihenfolge und Größe, darunter unauffällig
 * „Startseite anpassen“. Im Anpassen-Modus trägt jede Kachel eine Leiste (Griff, ‹ ›, Größe, Darstellung, ×), die Kachel
 * selbst ist nur Vorschau (`inert`), und unten steht „Kachel hinzufügen“.
 *
 * Was eine Kachel zeigt, entscheidet der Aufrufer (`inhalt`); `null` heißt „für diesen Benutzer gerade nichts“ – dann
 * fehlt die Kachel, im Anpassen-Modus steht ein Satz, warum, damit man sie entfernen kann.
 */
export interface KachelZusatz {
  /** Die Mappe einer angehefteten Kachel ist nicht (mehr) lesbar. */
  fehlt(): void;
  /** Titel der angehefteten Mappe für die Leiste. */
  titel(text: string): void;
  /** Steht die Mappe schon als unlesbar fest? */
  unlesbar: boolean;
}

/** Zustand des Rasters: Kacheln aus den Einstellungen, Speichern, Ansagen, Titel und unlesbare Mappen. */
function useStartRaster(anfangs: boolean) {
  const d = useDaten();
  const kacheln = startKacheln(d.einstellungen);
  const alteWahl = typeof d.einstellungen[ALTE_EINSTELLUNG] === 'string' && d.einstellungen[ALTE_EINSTELLUNG] !== 'favoriten';
  const [anpassen, setAnpassen] = useState(anfangs);
  const [ansage, setAnsage] = useState('');
  const [titel, setTitel] = useState<Record<string, string>>({});
  const [unlesbar, setUnlesbar] = useState<ReadonlySet<string>>(new Set());
  const fehlt = useCallback((id: string) => setUnlesbar((u) => (u.has(id) ? u : new Set([...u, id]))), []);
  const merkeTitel = useCallback((id: string, x: string) => setTitel((alt) => (alt[id] === x ? alt : { ...alt, [id]: x })), []);
  const kachelName = useKachelName();
  const name = (k: StartKachel) => kachelName(k, titel);
  // Gleich der Vorgabe: nichts speichern, damit eine spätere neue Vorgabe auch hier ankommt.
  const speichere = (l: StartKachel[]) => {
    if (istVorgabe(l)) {
      d.setzeEinstellung(ALTE_EINSTELLUNG, null);
      d.setzeEinstellung(START_EINSTELLUNG, null);
    } else d.setzeEinstellung(START_EINSTELLUNG, l);
  };
  const zurVorgabe = () => {
    d.setzeEinstellung(ALTE_EINSTELLUNG, null);
    d.setzeEinstellung(START_EINSTELLUNG, null);
    setAnsage(t('ablage.startseite.anpassen.vorgabe-ansage'));
  };
  const ziehen = useZiehen({
    raster: true,
    fertig: (quelle, ziel, wo) => {
      speichere(umgesetzt(kacheln, quelle, ziel, wo === 'vor' ? 'vor' : 'nach'));
      const k = kacheln.find((x) => kachelSchluessel(x) === quelle);
      if (k) setAnsage(t('ablage.startseite.anpassen.verschoben', { name: name(k) }));
    },
  });
  return { kacheln, alteWahl, anpassen, setAnpassen, ansage, setAnsage, unlesbar, fehlt, merkeTitel, name, speichere, zurVorgabe, ziehen };
}

const FEHLT_TEXT = {
  sicht: 'ablage.startseite.anpassen.ansicht-fehlt',
  mappe: 'ablage.startseite.anpassen.mappe-fehlt',
  zuletzt: 'ablage.startseite.anpassen.zuletzt-leer',
} as const;
const fehltText = (k: StartKachel) =>
  t(k.art in FEHLT_TEXT ? FEHLT_TEXT[k.art as keyof typeof FEHLT_TEXT] : 'ablage.startseite.anpassen.nicht-da');

function AnpassenKopf({ vorgabe, fertig, zurVorgabe }: { vorgabe: boolean; fertig(): void; zurVorgabe(): void }) {
  return (
    <div className="start-anpassen-kopf hinweis" role="region" aria-label={t('ablage.startseite.anpassen')}>
      <p>{t('ablage.startseite.anpassen.erklaerung')}</p>
      <div className="knoepfe links">
        <Knopf art="haupt" onClick={fertig} data-anker="startseite.fertig">
          {t('ablage.startseite.anpassen.fertig')}
        </Knopf>
        <Knopf art="neben" gesperrt={vorgabe} onClick={zurVorgabe}>
          {t('ablage.startseite.anpassen.vorgabe')}
        </Knopf>
      </div>
    </div>
  );
}

export function StartRaster({
  inhalt,
  anpassenAnfangs = false,
}: {
  inhalt(k: StartKachel, name: string, zusatz: KachelZusatz): ReactNode;
  anpassenAnfangs?: boolean;
}) {
  const r = useStartRaster(anpassenAnfangs);
  const { kacheln, anpassen, ziehen } = r;
  const sichtbar = kacheln.flatMap((k) => {
    const key = kachelSchluessel(k);
    const x = inhalt(k, key, {
      fehlt: () => r.fehlt(k.art === 'mappe' ? k.id : key),
      titel: (text) => r.merkeTitel(k.art === 'mappe' ? k.id : key, text),
      unlesbar: k.art === 'mappe' && r.unlesbar.has(k.id),
    });
    if (x) return [{ k, key, x }];
    return anpassen ? [{ k, key, x: <p className="start-fehlt leise">{fehltText(k)}</p> }] : [];
  });
  return (
    <>
      {anpassen && (
        <AnpassenKopf vorgabe={istVorgabe(kacheln) && !r.alteWahl} fertig={() => r.setAnpassen(false)} zurVorgabe={r.zurVorgabe} />
      )}
      <Ansage text={r.ansage} />
      {sichtbar.length === 0 && !anpassen && <p className="leise">{t('ablage.startseite.anpassen.leer')}</p>}
      <div className={`start-raster${anpassen ? ' anpassen' : ''}`}>
        {sichtbar.map(({ k, key, x }, i) => {
          const e = ziehen.eintrag(key);
          const name = r.name(k);
          return (
            <div
              key={key}
              data-zieh-gruppe={e['data-zieh-gruppe']}
              data-zieh-id={e['data-zieh-id']}
              data-zelle={key}
              data-groesse={k.groesse}
              className={`start-zelle groesse-${k.groesse}${e.className ? ` ${e.className}` : ''}`}>
              {anpassen && (
                <KachelLeiste
                  k={k}
                  name={name}
                  stelle={i}
                  anzahl={sichtbar.length}
                  z={ziehen}
                  verschiebe={(n) => {
                    const neu = verschoben(kacheln, key, n);
                    r.speichere(neu);
                    r.setAnsage(
                      t('ablage.startseite.anpassen.stelle', { name, stelle: neu.findIndex((y) => kachelSchluessel(y) === key) + 1 }),
                    );
                  }}
                  setzeGroesse={(g) => r.speichere(mitGroesse(kacheln, key, g))}
                  setzeDarstellung={(y) => r.speichere(mitDarstellung(kacheln, key, y))}
                  entferne={() => {
                    r.speichere(entfernt(kacheln, key));
                    r.setAnsage(t('ablage.startseite.anpassen.entfernt', { name }));
                  }}
                />
              )}
              {anpassen ? (
                <div className="start-inhalt" inert>
                  {x}
                </div>
              ) : (
                x
              )}
            </div>
          );
        })}
      </div>
      {anpassen ? (
        <KachelDazu
          liste={kacheln}
          dazu={(k) => {
            r.speichere(hinzugefuegt(kacheln, k));
            r.setAnsage(t('ablage.startseite.anpassen.dazu-ansage', { name: r.name(k) }));
          }}
        />
      ) : (
        <p className="start-anpassen-link">
          <Knopf art="eigen" className="verweis klein" onClick={() => r.setAnpassen(true)} data-anker="startseite.anpassen">
            {t('ablage.startseite.anpassen')}
          </Knopf>
        </p>
      )}
    </>
  );
}
