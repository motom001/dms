import { t } from '../../sprache';
import { Etikett, FeldGruppe, Umschalter } from '../../bausteine';

/**
 * Eine Frage als Knopfreihe (#2385): die Antworten nebeneinander von wenig nach viel, am Handy untereinander. Darunter
 * steht nur die gewählte Antwort mit vollem Namen und Erklärung. Für die Karte „Was Ablago darf“ (#1562) und den
 * Schritt „Was darf Ablago?“ des Einrichtungsassistenten (#1566) – eigene Datei, weil der Assistent ohne Konto zeichnet
 * (#881) und die Karte das Konto braucht.
 */
export function DarfFrage<A extends string>(p: {
  frage: string;
  antworten: readonly A[];
  bereich: 'pakete' | 'selbst';
  wert: A;
  vorgabe: A;
  gesperrt(a: A): boolean;
  /** Ergänzt die Erklärung, wenn beide Antworten zusammen mehr bedeuten. */
  zusatz?: string;
  /** Eine Folge der gewählten Antwort, die man vor der Wahl sehen soll (#2389): eigener, hervorgehobener Absatz. */
  folge?: string;
  setze(a: A): void;
}) {
  return (
    <FeldGruppe beschriftung={p.frage}>
      <Umschalter<A>
        wert={p.wert}
        setze={p.setze}
        beschriftung={p.frage}
        gross
        schmalUntereinander
        wahlen={p.antworten.map((a) => ({
          wert: a,
          text: t.frei(`werkbank.darf.${p.bereich}.${a}.kurz`),
          zusatz: a === p.vorgabe && <Etikett klein>{t('werkbank.darf.empfohlen')}</Etikett>,
          gesperrt: p.gesperrt(a),
        }))}
      />
      <p className="klein darf-erklaerung" aria-live="polite">
        <strong>{t.frei(`werkbank.darf.${p.bereich}.${p.wert}`)}:</strong> {t.frei(`werkbank.darf.${p.bereich}.${p.wert}.text`)}
        {p.zusatz && ` ${p.zusatz}`}
      </p>
      {p.folge && (
        <p className="klein darf-erklaerung">
          <strong>{p.folge}</strong>
        </p>
      )}
      {p.antworten.some((a) => p.gesperrt(a)) && <p className="leise klein">{t('werkbank.darf.anbieter')}</p>}
    </FeldGruppe>
  );
}
