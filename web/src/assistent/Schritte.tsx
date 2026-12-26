import { LanguageStep } from '@basis-app/ui';
import { EINGEBAUTE_SPRACHEN, sprache } from '../../../shared/src/sprache';
import { sprachname } from '../../../shared/src/beschriftung';
import { t, wechsleSprache } from '../sprache';
import { Abschluss, LaufAnsicht } from './Abschluss';
import { DarfSchritt } from './DarfSchritt';
import { gesperrteLeiste, sammelLeiste } from './formular';
import { OptionalSchritt, PaketeSchritt } from './PaketeOptional';
import { Rahmen } from './rahmen';
import { AblageSchritt, KontoSchritt, NutzungSchritt } from './SammelSchritte';
import { ablauf, setzeAbschluss, setzeAntworten, useAssistent } from './stand';
import { TEXTE } from './texte';
import { Zusammenfassung } from './Zusammenfassung';

/**
 * Einrichtungsassistent (#119, #804): Sprache, dann sammeln, Zusammenfassung, „Jetzt einrichten“ und Abschluss. Seit
 * #1279 in Teilen: Rahmen und Schrittleiste (rahmen.tsx), das Formular je Schritt (formular.tsx), die Schritte
 * (SammelSchritte.tsx, DarfSchritt.tsx, PaketeOptional.tsx mit PaketeVorschlag.tsx, Zusammenfassung.tsx) und Fortschritt
 * mit Abschluss (Abschluss.tsx).
 * Diese Datei bleibt die Tür für einrichtung.tsx. Seit #2563 kommen Aufbau, Ablauf und allgemeine Schritte aus
 * `@basis-app/ui`; hier bleiben Ablagos eigene Schritte.
 */
export { Rahmen, zurSprache, type Leiste } from './rahmen';

/* ---------- Sprache (#729) ---------- */

/**
 * Erster Schritt (#729): In welcher Sprache richtest du ein? Sie wird die Sprache der Installation und deine eigene;
 * weitere Sprachen erlaubst du danach in der Werkbank. Ein Wechsel lädt die Seite neu – Gesammeltes bleibt erhalten.
 * `uebernehmen` (am PC, #2484): Angemeldet bestimmt der Server die Sprache; er erfährt sie darum schon hier.
 */
export function SprachSchritt({ uebernehmen }: { uebernehmen?: (spr: string) => Promise<void> }) {
  return (
    <Rahmen
      aktiv="sprache"
      titel={t('einrichtung.sprache.titel')}
      unter={t('einrichtung.sprache.unter')}
      leiste={() => ({ locked: t('einrichtung.gesperrt.sprache') })}>
      <LanguageStep
        languages={EINGEBAUTE_SPRACHEN.map((code) => ({ code, name: sprachname(code, code) }))}
        value={EINGEBAUTE_SPRACHEN.includes(sprache() as never) ? sprache() : 'de'}
        hint={t('einrichtung.sprache.spaeter')}
        onNext={async (wahl) => {
          await uebernehmen?.(wahl);
          setzeAntworten((s) => ({ ...s, spracheGewaehlt: true }));
          wechsleSprache(wahl);
        }}
        texts={TEXTE}
      />
    </Rahmen>
  );
}

/* ---------- Ganzer Ablauf nach „Neu einrichten“ ---------- */

/**
 * Sammeln, Zusammenfassung, Fortschritt und Abschluss – vor und nach dem Anlegen des eigenen Kontos dieselbe
 * Oberfläche, der Stand liegt außerhalb der Komponente (stand.ts). `zurWahl` führt zurück zu „Neu oder Sicherung“.
 */
export function Sammelassistent({
  zurWahl,
  abschliessen,
  version = null,
  imEinrichtungsmodus,
}: {
  zurWahl: () => void;
  abschliessen: () => Promise<void>;
  version?: string | null;
  imEinrichtungsmodus?: boolean;
}) {
  const st = useAssistent();
  const { sammlung: s, technisch } = st.answers;
  if (st.run && !st.changing) return st.run.finished ? <Abschluss abschliessen={abschliessen} version={version} /> : <LaufAnsicht />;
  const ansicht = st.changing ?? st.view;
  const p = { s, zurWahl, leiste: st.changing ? gesperrteLeiste(t('einrichtung.gesperrt.lauf')) : sammelLeiste(st.visited, zurWahl) };
  const k = `${ansicht}-${st.changing ?? ''}`;
  if (ansicht === 'ablage')
    return <AblageSchritt key={k} {...p} datei={st.changing || technisch?.pc ? undefined : { imEinrichtungsmodus }} />;
  if (ansicht === 'konto') return <KontoSchritt key={k} {...p} />;
  if (ansicht === 'nutzung') return <NutzungSchritt key={k} {...p} />;
  if (ansicht === 'darf') return <DarfSchritt key={k} {...p} />;
  if (ansicht === 'pakete') return <PaketeSchritt key={k} {...p} />;
  if (ansicht === 'optional') return <OptionalSchritt key={k} {...p} />;
  return <Zusammenfassung key={k} {...p} />;
}

/** Nach dem Anmelden ohne gespeicherten Stand (anderer Browser, alter Assistent): nur noch Schlüssel und Notfallblatt. */
export function unterbrochenerLauf() {
  setzeAntworten((x) => ({ ...x, neu: true }));
  setzeAbschluss({ unterbrochen: true });
  void ablauf.resume(['schluessel']);
}
