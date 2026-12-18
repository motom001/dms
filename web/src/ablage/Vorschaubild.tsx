import { useEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { kernTyp } from '../../../shared/src/dateiumwandlung';
import { vorschauUrl } from '../api/dokumente';
import { t } from '../sprache';
import { Symbol } from '../Symbol';
import { Knopf } from '../bausteine';
import { GROSS_BREITE, grossLage, VORSCHAU_NACH_MS } from './dokumente/gross';

/**
 * Kleines Vorschaubild der ersten Seite (#332), 40 × 52 px.
 * Gibt es (noch) keins, steht dort ein Dateisymbol mit der Endung. Direkt nach dem Hochladen
 * entsteht das Bild im Hintergrund – deshalb zwei weitere Versuche nach kurzer Zeit.
 * Andere Dateitypen (#577) haben eins, wenn ein Paket sie umgewandelt hat: ein Versuch; das Bild ist als Vorschau
 * aus der umgewandelten Fassung gekennzeichnet.
 * Archivfassung (#1216, z. B. E-Mails): Ist sie fertig, entsteht das Bild daraus – Versuche wie direkt nach dem
 * Hochladen. Wartet sie noch, wenige weitere Versuche in größeren Abständen; kommt sie mit dem nächsten Abruf der
 * Liste als fertig, beginnt es von vorn – ohne die Mappe neu zu laden.
 *
 * Mit `oeffnen` (#2207) ist das Bild ein Knopf, der das Dokument im großen Fenster öffnet.
 * Mit `gross` (#2207): Bleibt der Mauszeiger kurz auf dem Bild, erscheint daneben die erste Seite groß. Nur mit Maus
 * (`hover: hover`), nicht am Handy; sie fängt keine Klicks.
 */

const endung = (name: string, mime: string) => {
  const e = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1];
  if (e) return e.toUpperCase();
  return mime === 'application/pdf' ? 'PDF' : mime.startsWith('image/') ? 'BILD' : 'DATEI';
};

export function Vorschaubild({
  d,
  gross,
  oeffnen,
}: {
  d: { id: string; name: string; mime: string; sha256: string; archivfassung?: { stand: string } | null };
  /** Bild für die große Vorschau beim Darüberfahren (#2207). */
  gross?: string | null;
  /** Klick aufs Bild öffnet das Dokument im großen Fenster (#2207). */
  oeffnen?: () => void;
}) {
  const bild = <Kleinbild d={d} />;
  const klein = oeffnen ? (
    <Knopf art="eigen" className="vorschaubild-knopf" nurSymbol={t('ablage.dokumente.gross.oeffnen', { name: d.name })} onClick={oeffnen}>
      {bild}
    </Knopf>
  ) : (
    bild
  );
  return gross ? <MitGrosserVorschau url={gross}>{klein}</MitGrosserVorschau> : klein;
}

function MitGrosserVorschau({ url, children }: { url: string; children: ReactElement }) {
  const wurzel = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [lage, setLage] = useState<{ top: number; left: number } | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const zeige = () => {
    if (typeof matchMedia === 'function' && !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = wurzel.current?.getBoundingClientRect();
      if (!r) return;
      const hoehe = Math.min(GROSS_BREITE * 1.42, innerHeight * 0.9);
      setLage(grossLage(r, { breite: innerWidth, hoehe: innerHeight }, hoehe));
    }, VORSCHAU_NACH_MS);
  };
  const weg = () => {
    clearTimeout(timer.current);
    setLage(null);
  };
  return (
    <span className="vorschaubild-platz" ref={wurzel} onMouseEnter={zeige} onMouseLeave={weg} onMouseDown={weg}>
      {children}
      {lage &&
        createPortal(
          <img
            className="vorschaubild-gross"
            src={url}
            alt=""
            aria-hidden="true"
            width={GROSS_BREITE}
            style={{ top: lage.top, left: lage.left }}
          />,
          document.body,
        )}
    </span>
  );
}

function Kleinbild({ d }: { d: { id: string; name: string; mime: string; sha256: string; archivfassung?: { stand: string } | null } }) {
  const kern = kernTyp(d.mime);
  const archiv = d.archivfassung?.stand;
  const moeglich = kern || archiv === 'fertig';
  // Wartet die Archivfassung, kommt das Bild erst mit ihr (#1216): seltener nachsehen (5, 10, 20, 40, 80 s).
  const wartet = !moeglich && archiv === 'wartet';
  const versuche = moeglich ? 2 : wartet ? 5 : 0;
  const [versuch, setVersuch] = useState(0);
  // Ohne erkannten Dateityp (octet-stream) gibt es auch keine Fassung: gleich das Dateisymbol – außer mit Archivfassung
  // (#946: E-Mails liegen oft als octet-stream mit Endung .eml da).
  const ohne = d.mime === 'application/octet-stream' && !archiv;
  const [fehlt, setFehlt] = useState(ohne);
  useEffect(() => {
    setVersuch(0);
    setFehlt(ohne);
  }, [d.id, d.sha256, moeglich, ohne]);
  useEffect(() => {
    if (!fehlt || versuch >= versuche) return;
    const timer = setTimeout(
      () => {
        setVersuch((v) => v + 1);
        setFehlt(false);
      },
      wartet ? 5000 * 2 ** versuch : 2500 * (versuch + 1),
    );
    return () => clearTimeout(timer);
  }, [fehlt, versuche, wartet, versuch]);
  return fehlt ? (
    // Ohne Bild (#1212): Dateisymbol (Lucide) mit der Endung darunter, statt nur Schrift.
    <span className="vorschaubild ohne" aria-hidden="true">
      <Symbol name="dokument" />
      <span>{endung(d.name, d.mime)}</span>
    </span>
  ) : (
    <img
      className="vorschaubild"
      src={vorschauUrl(d, versuch)}
      alt=""
      title={kern ? undefined : t('volltext.vorschau.fassung')}
      width={40}
      height={52}
      loading="lazy"
      decoding="async"
      onError={() => setFehlt(true)}
    />
  );
}
