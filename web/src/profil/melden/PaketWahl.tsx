import { useEffect, useRef, useState } from 'react';
import type { Anlass, MeldePaket } from '../../../../shared/src/anliegen';
import { kontoApi } from '../../api/konto';
import { Etikett, Feld, Knopf } from '../../bausteine';
import { t, tn } from '../../sprache';
import { nachAt, passendePakete } from './paketsuche';

/**
 * Text einer Meldung mit Verweis auf ein Paket (#2494). Drei Wege dorthin: `@` im Text öffnet die Auswahl; in eigenen
 * Worten schlägt Ablago eines vor und fragt nach („Meinst du das Paket Fahrzeuge?“); ohne passendes Paket bleibt es beim
 * Text. Die Pakete kommen aus dem Katalog, den Ablago zuletzt geholt hat – geöffnet wird dafür keine Verbindung.
 */
/** So lange nach dem letzten Tastendruck vergleicht Ablago den Text mit dem Katalog. */
const PAUSE_MS = 600;

export function MeldeText({
  text,
  setze,
  waehle,
  beschriftung,
  platzhalter,
  optional,
  onPaste,
}: {
  text: string;
  setze(text: string): void;
  waehle(p: MeldePaket): void;
  beschriftung: string;
  platzhalter: string;
  optional?: boolean;
  onPaste?: React.ClipboardEventHandler<HTMLTextAreaElement>;
}) {
  const feld = useRef<HTMLTextAreaElement>(null);
  const [pakete, setPakete] = useState<MeldePaket[]>([]);
  const [suche, setSuche] = useState<{ start: number; wort: string } | null>(null);
  const [aktiv, setAktiv] = useState(0);
  useEffect(() => {
    let da = true;
    // Ohne Liste gibt es keine Auswahl nach @; melden geht trotzdem.
    kontoApi.meldePakete().then(
      (x) => da && setPakete(x),
      () => da && setPakete([]),
    );
    return () => {
      da = false;
    };
  }, []);
  const treffer = suche ? passendePakete(pakete, suche.wort) : [];
  const jetzt = Math.min(aktiv, treffer.length - 1);

  function nimm(p: MeldePaket) {
    const el = feld.current;
    if (!suche || !el) return;
    setze(`${text.slice(0, suche.start)}${p.name} ${text.slice(el.selectionStart)}`);
    setSuche(null);
    waehle(p);
    el.focus();
  }
  function taste(e: React.KeyboardEvent) {
    if (!treffer.length) return;
    const schritt = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (schritt) setAktiv((jetzt + schritt + treffer.length) % treffer.length);
    else if (e.key === 'Escape') setSuche(null);
    else if (e.key === 'Enter' || e.key === 'Tab') nimm(treffer[jetzt]);
    else return;
    // Esc schließt nur die Auswahl, nicht das Fenster „Mein Konto“.
    e.preventDefault();
    e.stopPropagation();
  }
  return (
    <Feld beschriftung={beschriftung} optional={optional} hinweis={pakete.length ? t('profil.melden.at-hinweis') : undefined}>
      {(v) => (
        <div className="wahl">
          <textarea
            id={v.id}
            aria-describedby={v['aria-describedby']}
            ref={feld}
            rows={6}
            value={text}
            maxLength={5000}
            placeholder={platzhalter}
            onChange={(e) => {
              setze(e.target.value);
              setSuche(nachAt(e.target.value, e.target.selectionStart));
              setAktiv(0);
            }}
            onKeyDown={taste}
            onPaste={onPaste}
            onBlur={() => setTimeout(() => setSuche(null), 150)}
            aria-autocomplete="list"
            aria-controls={treffer.length ? 'melde-pakete' : undefined}
            aria-activedescendant={treffer.length ? `melde-paket-${jetzt}` : undefined}
          />
          {treffer.length > 0 && (
            <div className="wahlliste" role="listbox" id="melde-pakete" aria-label={t('profil.melden.paket-waehlen')}>
              {treffer.map((p, i) => (
                <div
                  key={p.id}
                  id={`melde-paket-${i}`}
                  role="option"
                  aria-selected={i === jetzt}
                  className={`wahloption erwaehn-option${i === jetzt ? ' an' : ''}`}
                  onMouseEnter={() => setAktiv(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => nimm(p)}>
                  <span>
                    {p.name} {p.da && <Etikett klein>{t('profil.melden.schon-da')}</Etikett>}
                  </span>
                  {p.beschreibung && <span className="leise klein erwaehn-zusatz">{p.beschreibung}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Feld>
  );
}

/** Das gewählte Paket unter dem Text, sonst der Vorschlag aus den eigenen Worten. */
export function PaketVerweisZeile({
  text,
  anlass,
  paket,
  setze,
}: {
  text: string;
  anlass: Anlass;
  paket: MeldePaket | null;
  setze(p: MeldePaket | null): void;
}) {
  const vorschlag = usePaketVorschlag(anlass === 'fehler' || paket ? '' : text);
  const [nein, setNein] = useState<ReadonlySet<string>>(new Set());
  if (paket)
    return (
      <div className="melde-paket">
        <Etikett art="info" entfernen={() => setze(null)} entfernenText={t('profil.melden.paket-entfernen', { name: paket.name })}>
          {t('profil.melden.paket', { name: paket.name })}
        </Etikett>
        {paket.da && anlass !== 'fehler' && <p className="leise klein">{t('profil.melden.ist-schon-da', { name: paket.name })}</p>}
      </div>
    );
  return (
    // Der Bereich steht immer da, damit Screenreader den Vorschlag ansagen.
    <div aria-live="polite">
      {vorschlag && !nein.has(vorschlag.id) && (
        <div className="hinweis info">
          <p>
            {tn('profil.melden.meinst-du', { paket: <strong>{vorschlag.name}</strong> })}{' '}
            {vorschlag.da ? t('profil.melden.ist-schon-da', { name: vorschlag.name }) : vorschlag.beschreibung}
          </p>
          <div className="knoepfe">
            <Knopf onClick={() => setNein(new Set([...nein, vorschlag.id]))}>{t('profil.melden.nein')}</Knopf>
            <Knopf onClick={() => setze(vorschlag)}>{t('profil.melden.ja')}</Knopf>
          </div>
        </div>
      )}
    </div>
  );
}

function usePaketVorschlag(text: string): MeldePaket | null {
  const [vorschlag, setVorschlag] = useState<MeldePaket | null>(null);
  const worte = text.trim();
  useEffect(() => {
    if (worte.length < 4) {
      setVorschlag(null);
      return;
    }
    let da = true;
    const uhr = setTimeout(() => {
      kontoApi.meldeVorschlag(worte).then(
        (x) => da && setVorschlag(x.paket),
        () => da && setVorschlag(null),
      );
    }, PAUSE_MS);
    return () => {
      da = false;
      clearTimeout(uhr);
    };
  }, [worte]);
  return vorschlag;
}
