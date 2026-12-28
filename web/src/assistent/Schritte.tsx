import { SetupChoice, SetupForm } from '@basis-app/ui';
import { useState } from 'react';
import { istLand } from '../../../shared/src/laender';
import { REGION_STANDARD } from '../../../shared/src/region';
import { EINGEBAUTE_SPRACHEN, sprache } from '../../../shared/src/sprache';
import { sprachname } from '../../../shared/src/beschriftung';
import { t, wechsleSprache } from '../sprache';
import { Abschluss, LaufAnsicht } from './Abschluss';
import { DarfSchritt } from './DarfSchritt';
import { gesperrteLeiste, sammelLeiste } from './formular';
import { OptionalSchritt, PaketeSchritt } from './PaketeOptional';
import { Rahmen } from './rahmen';
import { AblageSchritt, KontoSchritt, NutzungSchritt } from './SammelSchritte';
import { Feld, LandAuswahl } from '../bausteine';
import { ablauf, setzeAbschluss, setzeAntworten, setzeSammlung, useAssistent } from './stand';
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
 * Dazu das Land (#2635), nur hier gefragt: Danach richten sich Feiertage, Ämter und die Fragen zum Kennenlernen.
 * `uebernehmen` (am PC, #2484): Angemeldet bestimmt der Server die Sprache; er erfährt sie darum schon hier.
 */
export function SprachSchritt({ uebernehmen }: { uebernehmen?: (spr: string) => Promise<void> }) {
  const { sammlung } = useAssistent().answers;
  const [wahl, setWahl] = useState<string>(EINGEBAUTE_SPRACHEN.includes(sprache() as never) ? sprache() : 'de');
  const [land, setLand] = useState(() => sammlung.optional.land ?? (sammlung.landGewaehlt ? REGION_STANDARD.land : vermutetesLand()));
  return (
    <Rahmen
      aktiv="sprache"
      titel={t('einrichtung.sprache.titel')}
      unter={t('einrichtung.sprache.unter')}
      leiste={() => ({ locked: t('einrichtung.gesperrt.sprache') })}>
      <SetupForm
        onNext={async () => {
          await uebernehmen?.(wahl);
          setzeLand(land);
          setzeAntworten((s) => ({ ...s, spracheGewaehlt: true }));
          wechsleSprache(wahl);
        }}
        texts={TEXTE}>
        <SetupChoice
          legend={t('einrichtung.sprache.frage')}
          hint={t('einrichtung.sprache.spaeter')}
          options={EINGEBAUTE_SPRACHEN.map((code) => ({ value: code as string, label: sprachname(code, code), lang: code }))}
          value={wahl}
          onChange={setWahl}
        />
        <Feld beschriftung={t('werkbank.region.land')} hinweis={t('einrichtung.sprache.land')}>
          <LandAuswahl id="einrichtung-land" wert={land} setze={setLand} />
        </Feld>
      </SetupForm>
    </Rahmen>
  );
}

/** Das Land aus der Sprache des Browsers („de-AT“); `en-US` ist oft nur die Vorgabe und sagt nichts. Sonst Deutschland. */
function vermutetesLand(): string {
  const regionen = (typeof navigator === 'undefined' ? [] : navigator.languages).map((l) => l.split('-').pop() ?? '');
  return regionen.find((r) => istLand(r) && r !== 'US') ?? REGION_STANDARD.land;
}

/** Ein anderes Land verwirft, was am alten hing: Region und die selbst gewählten Pakete (Ämter, Vorlagen). */
function setzeLand(neu: string) {
  setzeSammlung((x) => {
    if ((x.optional.land ?? REGION_STANDARD.land) === neu) return { ...x, landGewaehlt: true };
    const { land: _land, regionName: _name, ...optional } = x.optional;
    return {
      ...x,
      landGewaehlt: true,
      pakete: null,
      optional: { ...optional, ...(neu === REGION_STANDARD.land ? {} : { land: neu }), bundesland: '' },
    };
  });
  const { answers } = ablauf.get();
  if (answers.sammlung.paketeAuswahl === 'selbst' && !answers.sammlung.pakete) ablauf.reopen('pakete');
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
