import { useCallback, useState, type ReactNode } from 'react';
import {
  kontextTyp,
  type AutomatisierungAnsicht,
  type Kontextdaten,
  type Lauf,
  type Schritt,
} from '../../../../shared/src/automatisierung';
import type { Mappentyp } from '../../../../shared/src/model';
import { MappenWahl } from '../../ablage/MappeFormular';
import { automatisierungApi } from '../../api/automatisierung';
import type { Bezuege } from '../../api/mappen';
import { beschriftungVon, Fenster, HakenFeld, Knopf } from '../../bausteine';
import { t } from '../../sprache';
import { AufrufParameterZeile } from '../AutomatisierungAufruf';
import type { EditorZustand } from './editor-zustand';
import { dannName, ohneMappeWenn, zeit } from './hilfen';

/**
 * Testen im Editor (#707, #709, #2310): Mappe wählen, dann zeigt jede Karte im Ablauf, was sie täte. Ungespeicherte
 * Änderungen gehen mit, solange es ein Probelauf ist; „Ab hier testen“ beginnt bei einer Karte.
 */

type Ergebnis = { tone?: 'good' | 'bad'; text: ReactNode };
const TON: Partial<Record<Schritt['zustand'], 'good' | 'bad'>> = { ok: 'good', fehler: 'bad' };

export function useTesten(x: Pick<EditorZustand, 'a' | 'e' | 'ent'>, nachher: () => void) {
  const { a, e, ent } = x;
  const [offen, setOffen] = useState<{ ab?: string } | null>(null);
  const [letzter, setLetzter] = useState<{ lauf: Lauf; stand: string } | null>(null);
  // Das Ergebnis gilt für den getesteten Stand: Wer danach etwas ändert, sieht es nicht mehr.
  const stand = JSON.stringify({ ...e, aktiv: true });
  const lauf = letzter?.stand === stand ? letzter.lauf : null;
  return {
    offen,
    lauf,
    oeffne: (ab?: string) => setOffen({ ab }),
    schliesse: () => setOffen(null),
    verberge: () => setLetzter(null),
    /** Ergebnis einer Karte; `und` hat eines für alle Bedingungen zusammen. */
    ergebnis(teil: Schritt['teil'], karte?: string): Ergebnis | undefined {
      const s = lauf?.schritte.find((y) => y.teil === teil && (!karte || y.karte === karte));
      if (!s) return undefined;
      const tone = TON[s.zustand];
      return { ...(tone ? { tone } : {}), text: s.text || t.frei(`automatisierung.ui.schritt.${s.zustand}`) };
    },
    async starte(mappeId: string, trocken: boolean) {
      const ergebnis = await automatisierungApi.automatisierungWiedergeben(a!.id, {
        mappeId,
        trocken: trocken || ent.geaendert,
        ...(offen?.ab ? { ab: offen.ab } : {}),
        ...(ent.geaendert ? { entwurf: e } : {}),
      });
      setLetzter({ lauf: ergebnis, stand });
      setOffen(null);
      nachher();
    },
  };
}
export type TestZustand = ReturnType<typeof useTesten>;

/** Kopfzeile des Ergebnisses über dem Ablauf. */
export function TestErgebnis({ test }: { test: TestZustand }) {
  const l = test.lauf;
  if (!l) return null;
  return (
    <div className={`hinweis ${l.zustand === 'fehlgeschlagen' ? 'schlecht' : 'info'}`} role="status">
      <p>
        {t(l.trocken ? 'automatisierung.ui.testen.ergebnis' : 'automatisierung.ui.testen.ergebnis-echt', {
          zeit: zeit(l.gestartet),
          zustand: t.frei(`automatisierung.ui.zustand.${l.zustand}`),
        })}{' '}
        {l.fehler}
      </p>
      <AufrufParameterZeile l={l} />
      <Knopf groesse="klein" onClick={test.verberge}>
        {t('automatisierung.ui.testen.weg')}
      </Knopf>
    </div>
  );
}

/** Fenster „Testen“: Mappe wählen, Probelauf oder echt, starten. */
export function TestFenster({ x, k, test }: { x: EditorZustand; k: Kontextdaten; test: TestZustand }) {
  const { a, e, ent, typ } = x;
  const [mappe, setMappe] = useState('');
  const [trocken, setTrocken] = useState(true);
  const [fehler, setFehler] = useState<string>();
  const [laeuft, setLaeuft] = useState(false);
  if (!a || !test.offen) return null;
  const ab = [...e.dann, ...e.sonst].find((c) => c.id === test.offen?.ab);
  const ohneMappe = ohneMappeWenn(e.wenn);
  const los = async () => {
    setFehler(undefined);
    setLaeuft(true);
    try {
      await test.starte(mappe, trocken);
    } catch (y) {
      setFehler((y as Error).message);
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <Fenster
      titel={ab ? t('automatisierung.ui.testen.ab', { karte: dannName(ab) }) : t('automatisierung.ui.testen.titel')}
      einleitung={t(ohneMappe ? 'automatisierung.ui.wiedergeben.beispiel' : 'automatisierung.ui.wiedergeben.text')}
      schliessen={test.schliesse}
      knoepfe={
        <Knopf art="haupt" gesperrt={!mappe && !ohneMappe} laeuft={laeuft} onClick={los}>
          {t('automatisierung.ui.testen.los')}
        </Knopf>
      }>
      <div className="stapel">
        {!ohneMappe && (
          <Testmappe a={a} typ={typ} vorschlagen={typ?.id === kontextTyp(a.wenn, k.typen)?.id} mappe={mappe} setMappe={setMappe} />
        )}
        <HakenFeld beschriftung={t('automatisierung.ui.trocken')} hinweis={t('automatisierung.ui.trocken.hilfe')}>
          <input
            type="checkbox"
            checked={trocken || ent.geaendert}
            disabled={ent.geaendert}
            onChange={(y) => setTrocken(y.target.checked)}
          />
        </HakenFeld>
        {ent.geaendert && <p className="hinweis info klein">{t('automatisierung.ui.testen.entwurf')}</p>}
        {fehler && (
          <p className="fehlertext" role="alert">
            {fehler}
          </p>
        )}
      </div>
    </Fenster>
  );
}

/** Auswahl wie ein Verweisfeld (#709); vorgeschlagen werden nur Mappen, die die Automatisierung sehen darf. */
function Testmappe({
  a,
  typ,
  vorschlagen,
  mappe,
  setMappe,
}: {
  a: AutomatisierungAnsicht;
  typ: Mappentyp | null;
  /** Vorschläge des Servers gelten für den gespeicherten Mappentyp; ist er im Entwurf ein anderer, die übliche Suche. */
  vorschlagen: boolean;
  mappe: string;
  setMappe: (id: string) => void;
}) {
  const [bekannt, setBekannt] = useState<Bezuege>({});
  const quelle = useCallback((suche: string) => automatisierungApi.automatisierungTestmappen(a.id, suche), [a.id]);
  if (!typ) return <p className="leise klein">{t('automatisierung.ui.wiedergeben.ohne-typ')}</p>;
  return (
    <div className="feld">
      <label htmlFor="ausprobieren-mappe" id={beschriftungVon('ausprobieren-mappe')} className="sr">
        {t('automatisierung.ui.wiedergeben.suchen')}
      </label>
      <MappenWahl
        id="ausprobieren-mappe"
        ziel={typ}
        mehrfach={false}
        wert={mappe || undefined}
        bekannt={bekannt}
        ohneAnlegen
        merke={(id, y) => setBekannt((alt) => ({ ...alt, [id]: y }))}
        setze={(v) => setMappe(typeof v === 'string' ? v : '')}
        platzhalter={t('automatisierung.ui.wiedergeben.suchen')}
        quelle={vorschlagen ? quelle : undefined}
        leer={t('automatisierung.ui.wiedergeben.leer', { typ: typ.name })}
      />
    </div>
  );
}
