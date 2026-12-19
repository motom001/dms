/**
 * Dokumente groß ansehen (#2207): Ein Klick aufs Vorschaubild öffnet das Dokument im großen Fenster (`Fenster` aus
 * basis-app). Unten „Vorheriges“ und „Nächstes“ (auch mit ← und →), wo man in der Mappe gerade ist, und das Menü „⋯“
 * wie an der Zeile. Esc, „Schließen“ und die Zurück-Taste schließen es. Am Handy füllt es den Bildschirm.
 */
import { useEffect } from 'react';
import type { Dokument } from '../../../../shared/src/model';
import { anlagenVon } from '../../../../shared/src/anlagen';
import { t } from '../../sprache';
import { Fenster, Knopf, Menue, type MenuePunkt } from '../../bausteine';
import { Anzeige } from './Anzeige';
import { blaettern, fensterReihe, schliesstFenster } from './gross';
import { ansichtVon } from './hilfen';
import type { Kern } from './kern';
import { punkte } from './punkte';
import { Infozeile } from './teile';

export function GrossAnsicht({ k }: { k: Kern }) {
  const { a, p } = k;
  const reihe = fensterReihe(k.r.reihe, p.entfernt, (y) => !!(ansichtVon(y, false) ?? ansichtVon(y, true)));
  const i = reihe.findIndex((y) => y.id === a.gross);
  const roh = i >= 0 ? reihe[i] : undefined;
  const zu = () => a.setGross(undefined);
  const geh = (schritt: -1 | 1) => {
    const ziel = blaettern(reihe, i, schritt);
    if (ziel) a.setGross(ziel.id);
  };
  useEffect(() => {
    if (!roh) return;
    const taste = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role="menu"]')) return;
      if (e.key === 'ArrowLeft') geh(-1);
      else if (e.key === 'ArrowRight') geh(1);
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }); // ohne Abhängigkeiten: jedes Mal mit der aktuellen Reihe
  if (!roh) return null;
  const x = k.ocr.mitFrisch(roh);
  return (
    <Fenster
      groesse="gross"
      titel={x.name}
      einleitung={
        <span className="leise">
          <Infozeile x={x} s={k.ocr.standVon(x)} />
        </span>
      }
      schliessen={zu}
      hinweis={reihe.length > 1 && !a.handy ? t('ablage.dokumente.gross.blaettern') : undefined}
      knoepfe={
        <>
          <Aktionen k={k} x={x} zu={zu} />
          {reihe.length > 1 && (
            <>
              <span className="leise klein grossansicht-stelle" aria-live="polite">
                {t('ablage.dokumente.gross.stelle', { nr: i + 1, anzahl: reihe.length })}
              </span>
              <Knopf symbol="pfeil-links" gesperrt={i === 0} onClick={() => geh(-1)}>
                {t('ablage.dokumente.gross.vorheriges')}
              </Knopf>
              <Knopf art="haupt" symbol="pfeil-rechts" gesperrt={i === reihe.length - 1} onClick={() => geh(1)}>
                {t('ablage.dokumente.gross.naechstes')}
              </Knopf>
            </>
          )}
        </>
      }>
      <Anzeige
        key={x.id}
        x={x}
        sicht={ansichtVon(x, a.original.has(x.id))}
        imOriginal={a.original.has(x.id)}
        wechsle={() => a.wechsle(x)}
        laden={p.mitnehmen !== false && !k.stempelPflicht}
      />
    </Fenster>
  );
}

/**
 * „⋯“ im Fenster: dasselbe Menü wie an der Zeile. Was unter der Zeile aufgeht (Text, Seiten, Schwärzen …) schließt erst
 * das Fenster; ein neuer Tab und Herunterladen gehen im Fenster.
 */
function Aktionen({ k, x, zu }: { k: Kern; x: Dokument; zu(): void }) {
  const { p, a } = k;
  const sicht = ansichtVon(x, a.original.has(x.id));
  const ziele = k.r.reihe.filter((y) => !y.anlageZu && y.id !== x.id && !p.entfernt.includes(y.id));
  const alle = punkte(k, x, { anlagen: anlagenVon(p.dokumente, x.id), ziele, sicht, klickbar: !!sicht, auf: true });
  const imFenster: MenuePunkt[] = alle.map((m) =>
    schliesstFenster(m.key)
      ? {
          ...m,
          tu: (anlass) => {
            zu();
            return m.tu(anlass);
          },
        }
      : m,
  );
  return <Menue beschriftung={t('ablage.dokumente.mehr', { name: x.name })} nurSymbol punkte={imFenster} />;
}
