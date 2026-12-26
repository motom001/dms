import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackupPage, type BackupSaveBar, type BackupSectionId, type BackupState } from '@basis-app/workbench';
import type { SicherungStand } from '../../api/betrieb';
import { t, tn } from '../../sprache';
import { Link, useUngespeichert } from '../../ort';
import { Hilfe } from '../../Hilfe';
import type { Hilfeort } from '../../../../shared/src/hilfe';
import { NOTFALLBLATT_SEITE } from '../../../../shared/src/werkbankansicht';
import { Bereich, KnopfLink, Schalter, Speicherleiste, useBereiche, type BereichListe } from '../../bausteine';
import { rueckfrage } from '../../rueckfrage';
import { Kopf } from '../Kopf';
import { useEntfernte } from '../SicherungEntfernt';
import { Wiederherstellen } from '../Wiederherstellung';
import { useVerwaltetVerschluesselung, type SicherungZustand } from './zustand';
import { sicherungsHinweise, type SicherungsHinweis } from './hinweise';
import { AusserHaus, ersteTeil, externTeil, ortAngaben, speicherAngaben } from './Abschnitte';
import { alsAntwort, sicherungApi } from './antwort';
import { sicherungsTexte } from './texte';
import { Heruntergeladen, InhaltZelle, OrtZelle } from './Zellen';

/**
 * Werkbank → Sicherung. The page comes from `@basis-app/workbench` (#2565), which grew out of this one. Here is what
 * belongs to Ablago: its state and routes with German names (`antwort.ts`), words (`texte.ts`), sections that fold with
 * a jump bar (#2307), notices, off-site copies through packages (#585, #976) and restoring (#107).
 */

/** Anker je Bereich: Die bisherigen gelten weiter, in Adressen, Hilfen und Tests. */
const ANKER = {
  now: 'jetzt',
  list: 'liste',
  test: 'probe',
  plan: 'zeitplan',
  storage: 'speicher',
  location: 'ort',
  offsite: 'ausser-haus',
  restore: 'wiederherstellen',
} as const satisfies Record<BackupSectionId, string>;
type SicherungBereich = (typeof ANKER)[BackupSectionId];
/** Verweise der Seite selbst (`#backup-plan`) führen zu denselben Bereichen. */
const MARKEN = Object.fromEntries(Object.entries(ANKER).map(([id, anker]) => [`backup-${id}`, anker]));

const HILFEN: Partial<Record<BackupSectionId, Hilfeort>> = {
  test: 'sicherung.probe',
  plan: 'sicherung.zeitplan',
  storage: 'sicherung.speicher',
  location: 'sicherung.ort',
  offsite: 'sicherung.extern',
  restore: 'werkbank.wiederherstellung',
};

const sicherungBereiche = (): BereichListe<SicherungBereich> => [
  ['jetzt', t('werkbank.sicherung.stand')],
  ['liste', t('werkbank.sicherung.sicherungen-2')],
  ['probe', t('werkbank.sicherung.probe-wiederherstellung')],
  ['zeitplan', t('werkbank.sicherung.zeitplan')],
  ['speicher', t('werkbank.sicherung.speicherplatz')],
  ['ort', t('werkbank.sicherung.speicherort')],
  ['ausser-haus', t('werkbank.sicherung.extern.titel')],
  ['wiederherstellen', t('werkbank.wiederherstellung.wiederherstellen')],
];

/** Lässt sich der Stand nicht laden, bleibt Wiederherstellen trotzdem erreichbar. */
const FEST = { offen: true, fest: true, umschalten: () => undefined };

export function SicherungPanel({ z }: { z: SicherungZustand }) {
  if (z.fehler)
    return (
      <div className="einspaltig">
        <div className="hinweis schlecht">
          <p>{z.fehler}</p>
        </div>
        <Bereich id="wiederherstellen" titel={t('werkbank.wiederherstellung.wiederherstellen')} klappe={FEST}>
          <Wiederherstellen />
        </Bereich>
      </div>
    );
  if (!z.stand) return <p className="leise">{t('werkbank.sicherung.lade')}</p>;
  return <Seite z={z} s={z.stand} />;
}

/** Frage und Folgen der Seite in Ablagos Rückfrage: Der erste Absatz ist die Frage. */
const fragen = (frage: string) => {
  const [titel, ...text] = frage.split('\n\n');
  return rueckfrage({ titel, text: text.join(' '), ja: t('werkbank.sicherung.endgueltig-loeschen'), gefahr: true });
};

/** Worte, die vom Recht und vom Stand abhängen: Verschlüsselung (#993) und „Lokal nur die neueste“ (#1194). */
const seitenTexte = (mitNotfallblatt: boolean, nurNeueste: boolean) =>
  sicherungsTexte({
    ...(!mitNotfallblatt && {
      'workbench.backup.plan.sheet-first': `${t('werkbank.sicherung.erst-wenn-verschluesselung-fertig')} ${t('werkbank.sicherung.keine-berechtigung-verschluesselung')}`,
    }),
    ...(nurNeueste && {
      'workbench.backup.plan.keep-newest-help': `${t('werkbank.sicherung.extern.nurneueste.hilfe')} ${t('werkbank.sicherung.extern.nurneueste.wirkt')}`,
    }),
  });

/** Die Seite in Bereichen mit Sprungleiste (#2307); die bisherigen Anker bleiben. */
function Seite({ z, s }: { z: SicherungZustand; s: SicherungStand }) {
  const mitNotfallblatt = useVerwaltetVerschluesselung();
  const [geladen, setGeladen] = useState<string>();
  const b = useBereiche(sicherungBereiche(), 'sicherung', 'seite', { offen: true, marken: MARKEN });
  const entfernte = useEntfernte(s, z.laden, setGeladen);
  const stand = useSeitenstand(z, s);
  const nurNeueste = !!s.zustand.nurNeueste?.wirksam;
  const texte = useMemo(() => seitenTexte(mitNotfallblatt, nurNeueste), [mitNotfallblatt, nurNeueste]);
  // #1509 (C9): Scheitert die erste Sicherung, steht die Ursache hier am Stand – der rote Hinweis nur in der Übersicht.
  // Der nächste Schritt „Kopie außer Haus“ steht hier im Abschnitt „Außer Haus“, nur in der Übersicht als Hinweis.
  const hinweise = sicherungsHinweise(s.zustand, mitNotfallblatt).filter(
    (h) => h.schluessel !== 'sicherung.erste-fehler' && h.schluessel !== 'sicherung.ausser-haus',
  );
  const eintrag = (name: string) => s.liste.find((x) => x.name === name);
  const zurueckgeholt = geladen ? eintrag(geladen) : undefined;
  const mitOrt = !!s.zustand.extern?.ziele.length || s.liste.some((x) => x.extern) || !!entfernte.rows?.length;
  return (
    <div className="einspaltig">
      <BackupPage
        texts={texte}
        routes={sicherungApi}
        state={stand}
        ask={fragen}
        head={<Seitenkopf />}
        notices={hinweisListe(s, hinweise)}
        top={b.leiste(undefined, t('werkbank.sicherung.bereiche'))}
        section={({ id, title, mark, children }) => {
          const ort = HILFEN[id];
          return (
            <Bereich id={ANKER[id]} titel={title} kurz={mark} hilfe={ort && <Hilfe ort={ort} />} klappe={b.klappe(ANKER[id])}>
              {children}
            </Bereich>
          );
        }}
        stateBefore={ersteTeil(s.zustand)}
        stateAfter={externTeil(s.zustand)}
        emergencySheetHref={mitNotfallblatt ? NOTFALLBLATT_SEITE : undefined}
        list={{
          content: (x) => <InhaltZelle e={eintrag(x.name)} />,
          onlyFile: (x) => (eintrag(x.name)?.schlank ? t('werkbank.sicherung.extern.zurueck') : t('werkbank.sicherung.nur-datei')),
          offsite: mitOrt
            ? (x) => {
                const e = eintrag(x.name);
                return e && <OrtZelle e={e} s={s} />;
              }
            : undefined,
          downloaded: (x, schliessen) => {
            const e = eintrag(x.name);
            return e && <Heruntergeladen e={e} schliessen={schliessen} />;
          },
          ...entfernte,
          foot: (
            <>
              {entfernte.foot}
              {zurueckgeholt && <Heruntergeladen e={zurueckgeholt} schliessen={() => setGeladen(undefined)} />}
            </>
          ),
        }}
        saving={{
          bar: (leiste) => <Leiste {...leiste} />,
          ask: ({ title, text, yes, no }) => rueckfrage({ titel: title, text, ja: yes, nein: no, gefahr: true }),
        }}
        onOff={({ label, on, disabled, onChange }) => <Schalter an={on} gesperrt={disabled} setze={onChange} beschriftung={label} />}
        storageFacts={speicherAngaben(s)}
        locationFacts={ortAngaben(s)}
        offsite={<AusserHaus x={s.zustand.extern} />}
        restore={<Wiederherstellen />}
      />
    </div>
  );
}

/** Der Stand kommt aus `useSicherung`, das auch den Fortschritt abfragt; die Seite liest ihn nur. */
function useSeitenstand(z: SicherungZustand, s: SicherungStand): BackupState {
  const answer = useMemo(() => alsAntwort(s), [s]);
  const laden = useRef(z.laden);
  useEffect(() => {
    laden.current = z.laden;
  }, [z.laden]);
  return { answer, failed: false, reload: z.laden, setAnswer: () => void laden.current() };
}

function Seitenkopf() {
  return (
    <Kopf titel={t('werkbank.sicherung.sicherung')} ueber={t('werkbank.sicherung.werkbank')} hilfe="werkbank.sicherung">
      <p className="leise">
        {tn('werkbank.sicherung.eine-sicherung-enthaelt-die', {
          link: (
            <Link to="/werkbank/verschluesselung" className="verweis">
              {t('werkbank.sicherung.verschluesselung')}
            </Link>
          ),
        })}
      </p>
    </Kopf>
  );
}

/** Ablagos Speicherleiste, die auch vor dem Verlassen der Seite mit offenen Änderungen fragt. */
function Leiste({ id, draft, busy, message }: BackupSaveBar): ReactNode {
  useUngespeichert(draft.changed);
  return (
    <Speicherleiste
      ent={{ neu: false, geaendert: draft.changed, verwerfen: () => draft.discard('button'), tasten: draft.onKeyDown }}
      gegenstand={id === 'plan' ? t('werkbank.sicherung.zeitplan') : t('werkbank.sicherung.probe-zeitplan')}
      sendet={busy}
      meldung={message && { art: message.tone === 'bad' ? 'schlecht' : 'gut', text: message.text }}
    />
  );
}

/** Ohne Schlüssel keine Sicherung; darunter die Hinweise zur Sicherung (wie in der Übersicht). */
function hinweisListe(s: SicherungStand, hinweise: SicherungsHinweis[]) {
  return (
    <>
      {!s.zustand.schluessel && (
        <div className="hinweis warn">
          <p>
            {tn('werkbank.sicherung.erzeuge-ihn-zuerst-unter', {
              b: <strong>{t('werkbank.sicherung.ohne-schluessel-keine-sicherung')}</strong>,
            })}
          </p>
          <KnopfLink to="/werkbank/verschluesselung" groesse="klein">
            {t('werkbank.sicherung.zur-verschluesselung')}
          </KnopfLink>
        </div>
      )}
      {hinweise.map((h, i) => (
        <div key={i} className={`hinweis ${h.art === 'info' ? 'info' : h.art}`}>
          <p>{h.text}</p>
          {h.ziel && (
            <KnopfLink to={h.ziel} groesse="klein">
              {h.knopf}
            </KnopfLink>
          )}
        </div>
      ))}
    </>
  );
}
