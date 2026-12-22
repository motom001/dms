import { useState } from 'react';
import { feldLabel, typName } from '../../../shared/src/beschriftung';
import { fuellfelder } from '../../../shared/src/erkennung';
import { kiSaetze, meldeText, type KiSatz } from '../../../shared/src/erkennungsmeldung';
import type { Klassifizierung } from '../../../shared/src/klassifizierung';
import type { Mappentyp } from '../../../shared/src/model';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import type { TypVorschlaege } from '../api/werkbank';
import { Fenster, HakenFeld, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { Link } from '../ort';
import { t } from '../sprache';

interface HilfeProps {
  klass: Klassifizierung;
  zielTyp?: Mappentyp;
  /** Was für den gewählten Typ ausgelesen wurde. */
  felder?: TypVorschlaege | null;
}

/** Unter „Wohin gehört das?“ (#2347): ob ein Dienst im Netz geholfen hat, und „Erkennung melden“. */
export function NetzHilfe({ klass, ...rest }: Omit<HilfeProps, 'klass'> & { klass: Klassifizierung | null | undefined }) {
  if (!klass) return null;
  return (
    <>
      <NetzStand klass={klass} />
      <ErkennungMelden klass={klass} {...rest} />
    </>
  );
}

/**
 * Hat ein Dienst im Netz beim Mappentyp geholfen (#2347)? Eine kurze Zeile je KI-Paket. Ist es gar nicht als Standard
 * gewählt, steht das nur bei denen, die es ändern können, mit dem Weg dorthin.
 */
function NetzStand({ klass }: { klass: Klassifizierung }) {
  const d = useDaten();
  const { ich } = useKonto();
  const satz = (s: KiSatz) => {
    const name = s.paket.name;
    if (s.art === 'vorschlag') {
      const typ = d.typ(s.typId);
      return typ ? t('ablage.uebernehmen.ki.vorschlag', { name, typ: typName(typ) }) : t('ablage.uebernehmen.ki.gefragt', { name });
    }
    if (s.art === 'nichts') return t('ablage.uebernehmen.ki.nichts', { name });
    if (s.art === 'aus') return t('ablage.uebernehmen.ki.aus', { name });
    return t('ablage.uebernehmen.ki.gefragt', { name });
  };
  return kiSaetze(klass)
    .filter((s) => s.art !== 'aus' || hatGesamt(ich))
    .map((s) => (
      <p key={s.paket.id} className="leise klein ue-weg-hinweis">
        {satz(s)}
        {s.art === 'aus' && (
          <>
            {' '}
            <Link to={`/werkbank/pakete/${encodeURIComponent(s.paket.id)}`} className="verweis">
              {t('ablage.uebernehmen.ki.einstellungen')}
            </Link>
          </>
        )}
      </p>
    ));
}

/** „Erkennung melden“ (#2347): Knopf und Fenster. Zeigt den Bericht vor dem Kopieren; Ablago schickt nichts. */
function ErkennungMelden({ klass, zielTyp, felder }: HilfeProps) {
  const [offen, setOffen] = useState(false);
  return (
    <>
      <div>
        <Knopf groesse="klein" onClick={() => setOffen(true)}>
          {t('ablage.uebernehmen.melden.knopf')}
        </Knopf>
      </div>
      {offen && <MeldeFenster klass={klass} zielTyp={zielTyp} felder={felder} schliessen={() => setOffen(false)} />}
    </>
  );
}

function MeldeFenster({ klass, zielTyp, felder, schliessen }: HilfeProps & { schliessen(): void }) {
  const d = useDaten();
  const { version } = useKonto();
  const [typFalsch, setTypFalsch] = useState(false);
  const [falsch, setFalsch] = useState<ReadonlySet<string>>(new Set());
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  // Mappentypen aus Paketen mit ihrer Kennung, eigene nur nummeriert (wie beim Bericht zu „Neue Post“, #1879).
  const kennung = (id: string) => {
    const x = d.typ(id);
    return x?.paket && x.schluessel ? x.schluessel : null;
  };
  const liste = zielTyp ? fuellfelder(zielTyp).map((x) => x.feld) : [];
  const text = meldeText({
    klass,
    gewaehlt: zielTyp?.id,
    typFalsch,
    engine: felder?.engine?.art === 'paket' ? felder.engine.id : null,
    felder: liste.map((f) => ({
      schluessel: zielTyp && kennung(zielTyp.id) ? f.key : null,
      sicherheit: felder?.vorschlaege[f.key]?.sicherheit,
      falsch: falsch.has(f.key),
    })),
    kennung,
    version: version ?? undefined,
  });
  const umschalten = (key: string) => {
    const neu = new Set(falsch);
    if (!neu.delete(key)) neu.add(key);
    setFalsch(neu);
    setMeldung(undefined);
  };
  async function kopieren() {
    try {
      await navigator.clipboard.writeText(text);
      setMeldung({ art: 'gut', text: t('ablage.uebernehmen.melden.kopiert') });
    } catch {
      setMeldung({ art: 'schlecht', text: t('ablage.uebernehmen.melden.nicht-kopiert') });
    }
  }
  return (
    <Fenster
      titel={t('ablage.uebernehmen.melden.titel')}
      einleitung={t('ablage.uebernehmen.melden.einleitung')}
      verlauf={false}
      schliessen={schliessen}
      hinweis={
        meldung && (
          <span className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
            {meldung.text}
          </span>
        )
      }
      knoepfe={
        <>
          <Knopf onClick={schliessen}>{t('ablage.uebernehmen.melden.schliessen')}</Knopf>
          <Knopf art="haupt" onClick={() => void kopieren()}>
            {t('ablage.uebernehmen.melden.kopieren')}
          </Knopf>
        </>
      }>
      <HakenFeld beschriftung={t('ablage.uebernehmen.melden.typ-falsch')}>
        <input
          type="checkbox"
          checked={typFalsch}
          onChange={(e) => {
            setTypFalsch(e.target.checked);
            setMeldung(undefined);
          }}
        />
      </HakenFeld>
      {liste.map((f) => (
        <HakenFeld key={f.key} beschriftung={t('ablage.uebernehmen.melden.feld-falsch', { feld: feldLabel(f) })}>
          <input type="checkbox" checked={falsch.has(f.key)} onChange={() => umschalten(f.key)} />
        </HakenFeld>
      ))}
      <pre className="ue-meldetext" tabIndex={0} aria-label={t('ablage.uebernehmen.melden.bericht')}>
        {text}
      </pre>
    </Fenster>
  );
}
