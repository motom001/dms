import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { kontoApi } from '../api/konto';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { Feld, Knopf } from '../bausteine';
import { BILD_KANTE, pruefeBild, type ProfilbildStand } from '../../../shared/src/profilbild';
import { Profilbild } from './Profilbild';
import s from './Profilbild.module.css';

/** Kante der Vorschau beim Zuschneiden (CSS-Pixel); das Ergebnis hat immer BILD_KANTE. */
const VORSCHAU = 200;
const ZOOM_MAX = 4;

interface Zuschnitt {
  bild: HTMLImageElement;
  url: string;
  zoom: number;
  x: number;
  y: number;
}

/** Grundmaß: das Bild deckt die Vorschau bei Zoom 1 ganz ab (kürzere Seite = Kante). */
const grund = (b: HTMLImageElement) => VORSCHAU / Math.min(b.naturalWidth, b.naturalHeight);

/** Verschiebung so begrenzen, dass immer die ganze Vorschau bedeckt bleibt. */
function begrenze(z: Zuschnitt): Zuschnitt {
  const m = grund(z.bild) * z.zoom;
  const rx = Math.max(0, (z.bild.naturalWidth * m - VORSCHAU) / 2);
  const ry = Math.max(0, (z.bild.naturalHeight * m - VORSCHAU) / 2);
  return { ...z, x: Math.min(rx, Math.max(-rx, z.x)), y: Math.min(ry, Math.max(-ry, z.y)) };
}

/** Zeichnet den Ausschnitt in ein Quadrat der Kante `kante` – für Vorschau und Ergebnis dieselbe Rechnung. */
function zeichne(ctx: CanvasRenderingContext2D, z: Zuschnitt, kante: number) {
  const f = kante / VORSCHAU;
  const m = grund(z.bild) * z.zoom * f;
  const w = z.bild.naturalWidth * m;
  const h = z.bild.naturalHeight * m;
  ctx.clearRect(0, 0, kante, kante);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(z.bild, kante / 2 - w / 2 + z.x * f, kante / 2 - h / 2 + z.y * f, w, h);
}

/** Ergebnis: quadratisches PNG mit BILD_KANTE – ohne Metadaten, weil es neu gezeichnet wird. */
function alsPng(z: Zuschnitt): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = c.height = BILD_KANTE;
  const ctx = c.getContext('2d');
  if (!ctx) return Promise.reject(new Error(t('profil.profilbild.fehler.art')));
  zeichne(ctx, z, BILD_KANTE);
  return new Promise((ja, nein) => c.toBlob((b) => (b ? ja(b) : nein(new Error(t('profil.profilbild.fehler.art')))), 'image/png'));
}

/** Zuschneiden: Vorschau im Kreis – ziehen, Pfeiltasten, + und −, Regler für die Größe. */
function Zuschneiden({ z, setze }: { z: Zuschnitt; setze(n: Partial<Zuschnitt>): void }) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const zug = useRef<{ x: number; y: number } | null>(null);
  const dichte = devicePixelRatio || 1;
  useEffect(() => {
    const ctx = leinwand.current?.getContext('2d');
    if (ctx) zeichne(ctx, z, VORSCHAU * dichte);
  }, [z, dichte]);
  const runter = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    zug.current = { x: e.clientX, y: e.clientY };
  };
  const ziehe = (e: PointerEvent<HTMLCanvasElement>) => {
    const z0 = zug.current;
    if (!z0) return;
    zug.current = { x: e.clientX, y: e.clientY };
    setze({ x: z.x + e.clientX - z0.x, y: z.y + e.clientY - z0.y });
  };
  const taste = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const d = e.shiftKey ? 20 : 5;
    const schritte: Record<string, Partial<Zuschnitt>> = {
      ArrowLeft: { x: z.x - d },
      ArrowRight: { x: z.x + d },
      ArrowUp: { y: z.y - d },
      ArrowDown: { y: z.y + d },
      '+': { zoom: Math.min(ZOOM_MAX, z.zoom + 0.1) },
      '-': { zoom: Math.max(1, z.zoom - 0.1) },
    };
    if (!schritte[e.key]) return;
    e.preventDefault();
    setze(schritte[e.key]);
  };
  const los = () => (zug.current = null);
  return (
    <div className={s.zuschnitt}>
      <canvas
        ref={leinwand}
        className={s.leinwand}
        width={VORSCHAU * dichte}
        height={VORSCHAU * dichte}
        style={{ width: VORSCHAU, height: VORSCHAU }}
        tabIndex={0}
        role="img"
        aria-label={t('profil.profilbild.ausschnitt')}
        onPointerDown={runter}
        onPointerMove={ziehe}
        onPointerUp={los}
        onPointerCancel={los}
        onKeyDown={taste}
      />
      <p className="leise klein">{t('profil.profilbild.ziehen')}</p>
      <Feld beschriftung={t('profil.profilbild.zoom')}>
        <input type="range" min={1} max={ZOOM_MAX} step={0.01} value={z.zoom} onChange={(e) => setze({ zoom: Number(e.target.value) })} />
      </Feld>
    </div>
  );
}

/** Ohne Zuschneiden: das Bild (oder die Initialen), woher es kommt und warum man es hier nicht ändert. */
function Stand({ p, vertretung }: { p: ProfilbildStand; vertretung: boolean }) {
  const { ich } = useKonto();
  const herkunft = p.bild && p.quelle && p.quelle !== 'eigen' ? t(`profil.profilbild.quelle.${p.quelle}`) : '';
  return (
    <div className={s.zeile}>
      <Profilbild id={ich.id} name={ich.name || ich.email} stand={p.bild} kante={96} />
      <div className={s.spalte}>
        {herkunft && <p className="leise klein">{herkunft}</p>}
        {!p.bild && <p className="leise klein">{t('profil.profilbild.keines')}</p>}
        {!p.selbst && !vertretung && <p className="leise klein">{t('profil.profilbild.nur-verwaltung')}</p>}
        {vertretung && <p className="leise klein">{t('profil.profilbild.vertretung')}</p>}
      </div>
    </div>
  );
}

/** Ein Bild laden; bei einer falschen Art oder einem kaputten Bild kommt der Fehlertext zurück. */
function ladeBild(datei: File): Promise<Zuschnitt> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(datei.type)) return Promise.reject(new Error(t('profil.profilbild.fehler.art')));
  const url = URL.createObjectURL(datei);
  const bild = new Image();
  return new Promise((ja, nein) => {
    bild.onload = () => ja({ bild, url, zoom: 1, x: 0, y: 0 });
    bild.onerror = () => {
      URL.revokeObjectURL(url);
      nein(new Error(t('profil.profilbild.fehler.art')));
    };
    bild.src = url;
  });
}

/** Zugeschnittenes Bild prüfen (wie der Server) und speichern. */
async function speichere(z: Zuschnitt) {
  const png = await alsPng(z);
  const p = pruefeBild(new Uint8Array(await png.arrayBuffer()));
  if ('fehler' in p) throw new Error(t(`profil.profilbild.fehler.${p.fehler}`));
  await kontoApi.profilbildSetzen(png);
}

/**
 * Mein Konto → Konto → Profilbild (#431): Bild wählen, im Kreis zuschneiden (ziehen, zoomen, Pfeiltasten), speichern
 * oder entfernen. Das Zuschneiden geschieht im Browser; der Server prüft Art, Größe und Kante und entfernt Metadaten.
 * Wenn die Verwaltung das Setzen nicht erlaubt, steht nur da, woher das Bild kommt.
 */
export function ProfilbildBlatt() {
  const { profilbild, vertretung, aktualisieren } = useKonto();
  const [zuschnitt, setZuschnitt] = useState<Zuschnitt>();
  const [sendet, setSendet] = useState(false);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const wahl = useRef<HTMLInputElement>(null);
  const url = zuschnitt?.url;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  if (!profilbild?.an) return null;
  const darf = profilbild.selbst && !vertretung;

  async function tu(fn: () => Promise<string>) {
    setSendet(true);
    setMeldung(undefined);
    try {
      setMeldung({ art: 'gut', text: await fn() });
      await aktualisieren();
    } catch (e) {
      setMeldung({ art: 'schlecht', text: (e as Error).message });
    } finally {
      setSendet(false);
    }
  }
  const gewaehlt = (datei: File | undefined) => {
    setMeldung(undefined);
    if (datei) ladeBild(datei).then(setZuschnitt, (e: Error) => setMeldung({ art: 'schlecht', text: e.message }));
  };
  const setze = (n: Partial<Zuschnitt>) => setZuschnitt((z) => z && begrenze({ ...z, ...n }));

  return (
    <div className="blatt">
      <h2 className="h3">{t('profil.gliederung.profilbild')}</h2>
      <p className="leise">{t('profil.profilbild.erklaerung')}</p>
      {zuschnitt ? <Zuschneiden z={zuschnitt} setze={setze} /> : <Stand p={profilbild} vertretung={!!vertretung} />}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
      {darf && (
        <div className="knoepfe">
          <input
            ref={wahl}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              gewaehlt(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {zuschnitt ? (
            <>
              <Knopf
                art="haupt"
                laeuft={sendet}
                onClick={() =>
                  void tu(async () => {
                    await speichere(zuschnitt);
                    setZuschnitt(undefined);
                    return t('profil.profilbild.gespeichert');
                  })
                }>
                {t('profil.profil.speichern')}
              </Knopf>
              <Knopf art="neben" onClick={() => setZuschnitt(undefined)}>
                {t('profil.profilbild.abbrechen')}
              </Knopf>
            </>
          ) : (
            <>
              <Knopf art="haupt" symbol="kamera" onClick={() => wahl.current?.click()}>
                {profilbild.bild ? t('profil.profilbild.anderes') : t('profil.profilbild.waehlen')}
              </Knopf>
              {profilbild.bild && (
                <Knopf
                  art="gefahr"
                  symbol="geloescht"
                  rueckfrage={{ titel: t('profil.profilbild.entfernen.frage'), ja: t('profil.profilbild.entfernen') }}
                  onClick={() =>
                    void tu(async () => {
                      await kontoApi.profilbildEntfernen();
                      return t('profil.profilbild.entfernt');
                    })
                  }>
                  {t('profil.profilbild.entfernen')}
                </Knopf>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
