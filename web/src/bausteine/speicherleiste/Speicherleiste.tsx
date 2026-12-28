import { saveBarState, useDraft, type SaveBarTexts } from '@basis-app/ui';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { geheZu, loeseWache, useUngespeichert } from '../../ort';
import { rueckfrage } from '../../rueckfrage';
import { t } from '../../sprache';
import type { SymbolName } from '../../Symbol';
import { Knopf, type GefahrRueckfrage, type KnopfSperre } from '../knopf/Knopf';
import s from './Speicherleiste.module.css';
import type { LoeschAnlass } from '../../../../shared/src/loeschprotokoll';

/**
 * Baustein Speicherleiste (#370, aus Bausteinen seit #1210): ein Muster für alle Anlege-/Bearbeiten-Formulare.
 *
 *   const ent = useEntwurf(gespeichert, e, { neu, zuruecksetzen: () => setE(gespeichert), liste: '/werkbank/…' });
 *   <form onSubmit={…} onKeyDown={ent.tasten}>
 *     …
 *     <Speicherleiste ent={ent} gegenstand="Nummernkreis" />
 *   </form>
 *
 * `useEntwurf` fragt beim Verlassen mit ungespeicherten Änderungen nach (Rückfrage aus #355),
 * Esc im Formular verwirft (mit Rückfrage, wenn geändert). Nach erfolgreichem Speichern mit
 * anschließendem Seitenwechsel vorher `loeseWache()` aufrufen.
 *
 * Seit #1210 (Leitsätze 1, 3, 4, 6): Hauptknopf blau („<Gegenstand> speichern/anlegen“), „Verwerfen“ als Knopf mit
 * Rand (Art Neben, ohne Symbol, ohne Rückfrage – nur Esc mit Änderungen fragt), beide ohne Änderung blass (nichts zu
 * tun). Was geändert ist, was „Verwerfen“ und Esc tun und wann die Knöpfe aktiv sind, entscheidet `@basis-app/ui`
 * (`useDraft`, `saveBarState`, #2464). Links ein fester Platz für „… löschen“ (`loeschen`): ein Gefahr-Knopf in normaler Größe mit Rückfrage, auf
 * einer Linie mit den anderen; gesperrt aus einem Grund gestrichelt mit Schloss und ⓘ.
 */

const texte = (): SaveBarTexts => ({
  save: t('oberflaeche.speicherleiste.speichern'),
  create: t('oberflaeche.speicherleiste.anlegen'),
  saveItem: t('oberflaeche.speicherleiste.gegenstand-speichern', { gegenstand: '{item}' }),
  createItem: t('oberflaeche.speicherleiste.gegenstand-anlegen', { gegenstand: '{item}' }),
  saving: t('oberflaeche.speicherleiste.speichere'),
  creating: t('oberflaeche.speicherleiste.lege-an'),
  discardChanges: t('oberflaeche.speicherleiste.knopf-aenderungen-verwerfen'),
  discardDraft: t('oberflaeche.speicherleiste.knopf-entwurf-verwerfen'),
  resetHint: t('oberflaeche.speicherleiste.felder-auf-den-gespeicherten'),
  backHint: t('oberflaeche.speicherleiste.nichts-anlegen-und-zurueck'),
  nothingChanged: t('oberflaeche.speicherleiste.nichts-geaendert'),
  unsaved: t('oberflaeche.speicherleiste.ungespeicherte-aenderungen'),
  askDiscardChanges: t('oberflaeche.speicherleiste.aenderungen-verwerfen'),
  askDiscardDraft: t('oberflaeche.speicherleiste.entwurf-verwerfen'),
  askChangesText: t('oberflaeche.speicherleiste.die-felder-gehen-auf'),
  askDraftText: t('oberflaeche.speicherleiste.was-du-eingegeben-hast'),
  askYes: t('oberflaeche.speicherleiste.verwerfen'),
  askNo: t('oberflaeche.speicherleiste.weiter-bearbeiten'),
});

export interface Entwurf {
  neu: boolean;
  geaendert: boolean;
  /** Verwerfen: bei „Neu“ zurück zur Liste, sonst auf den gespeicherten Stand. */
  verwerfen(ausloeser?: 'knopf' | 'esc'): Promise<void>;
  /** Als `onKeyDown` an das Formular: Esc = Verwerfen. */
  tasten(e: KeyboardEvent): void;
}

/**
 * Neuer gespeicherter Stand von außen (z. B. eine wiederhergestellte Fassung, #1006): Ist im Entwurf nichts geändert,
 * gilt gleich der neue Stand; sonst bleibt der Entwurf, und „Verwerfen“ zeigt den neuen.
 *
 * Liefert `sichere(gesendet, speichern)` für das eigene Speichern (#2470): Der Server kann dabei etwas ändern (etwa
 * Leerzeichen am Ende entfernen). `speichern` schickt den Entwurf ab und setzt den neuen gespeicherten Stand aus der
 * Antwort; danach übernimmt der Entwurf, was wirklich gespeichert ist – außer es wurde inzwischen weitergetippt, auch
 * wenn das wieder der alte Text ist. Scheitert das Speichern, bleibt der Entwurf.
 */
export function useGespeichertNachziehen<T>(
  gespeichert: T,
  aktuell: T,
  setze: (x: T) => void,
): <R>(gesendet: T, speichern: () => Promise<R>) => Promise<R> {
  const text = JSON.stringify(gespeichert);
  const vorher = useRef(text);
  const speichert = useRef(false);
  useEffect(() => {
    if (vorher.current === text) return;
    if (!speichert.current && JSON.stringify(aktuell) === vorher.current) setze(gespeichert);
    vorher.current = text;
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn sich der gespeicherte Stand ändert
  // Als Zustand statt sofort: erst der nächste Durchlauf kennt den neuen gespeicherten Stand und den neuesten Entwurf.
  const [fertig, setFertig] = useState<{ gesendet?: string }>();
  useEffect(() => {
    speichert.current = false;
    if (fertig?.gesendet !== undefined && JSON.stringify(aktuell) === fertig.gesendet) setze(gespeichert);
  }, [fertig]); // eslint-disable-line react-hooks/exhaustive-deps -- einmal je Speichern
  return async (gesendet, speichern) => {
    speichert.current = true;
    try {
      const antwort = await speichern();
      setFertig({ gesendet: JSON.stringify(gesendet) });
      return antwort;
    } catch (x) {
      setFertig({});
      throw x;
    }
  };
}

/**
 * Version, auf der der Entwurf beruht (#2496): Speichert inzwischen jemand anderes, kommt mit dem Nachladen eine neue
 * Version, der Entwurf beruht aber noch auf der alten. `gilt()` liefert die Version zum Mitschicken – mit der alten
 * antwortet der Server mit 409, statt dass die Änderung der anderen Person verloren geht. Die neue Version gilt, sobald
 * im Entwurf nichts (mehr) geändert ist oder sich am gespeicherten Inhalt nichts geändert hat. Nach dem eigenen Speichern
 * `gespeichert(inhalt, version)` aufrufen: Was inzwischen weitergetippt wurde, beruht auf diesem Stand.
 */
export function useEntwurfsVersion<T>(gespeichert: T, aktuell: T, version: number | undefined) {
  const text = JSON.stringify(gespeichert);
  const entwurf = JSON.stringify(aktuell);
  const basis = useRef({ text, version });
  useEffect(() => {
    if (text === basis.current.text || text === entwurf) basis.current = { text, version };
  }, [text, entwurf, version]);
  return {
    gilt: () => basis.current.version,
    gespeichert: (inhalt: T, neueVersion: number) => {
      basis.current = { text: JSON.stringify(inhalt), version: neueVersion };
    },
  };
}

export function useEntwurf<T>(
  gespeichert: T,
  aktuell: T,
  o: { neu?: boolean; zuruecksetzen(): void; liste?: string; aus?: boolean },
): Entwurf {
  const { liste } = o;
  const draft = useDraft(gespeichert, aktuell, {
    isNew: !!o.neu,
    off: !!o.aus,
    leaveGuard: false, // die Frage des Browsers stellt useUngespeichert, weil loeseWache() sie nach dem Speichern abstellt
    texts: texte(),
    reset: o.zuruecksetzen,
    ...(liste && {
      close: () => {
        loeseWache();
        geheZu(liste);
      },
    }),
    ask: ({ title, text, yes, no }) => rueckfrage({ titel: title, text, ja: yes, nein: no, gefahr: true }),
  });
  useUngespeichert(draft.changed);
  return {
    neu: draft.isNew,
    geaendert: draft.changed,
    verwerfen: (ausloeser = 'knopf') => draft.discard(ausloeser === 'esc' ? 'esc' : 'button'),
    tasten: draft.onKeyDown,
  };
}

/** „… löschen“ in der Speicherleiste (#1210): Gefahr-Knopf mit Rückfrage am festen Platz links. */
export interface SpeicherleisteLoeschen {
  /** Beschriftung mit Gegenstand: „Nummernkreis löschen“. */
  text: string;
  rueckfrage: GefahrRueckfrage;
  /**
   * Erst nach „Ja“ in der Rückfrage; darf ein Promise liefern („läuft“ und Fehler am Knopf). Mit `rueckfrage.mitGrund`
   * kommt der Anlass fürs Löschprotokoll mit (#1211).
   */
  onClick(anlass?: LoeschAnlass): void | Promise<unknown>;
  /** Gesperrt aus einem Grund (z. B. noch verwendet): gestrichelt mit Schloss und ⓘ, Erklärung am Knopf. */
  gesperrt?: string | KnopfSperre | false | null;
  /** Symbol; Vorgabe Papierkorb. */
  symbol?: SymbolName;
}

export interface SpeicherleisteProps {
  ent: Entwurf;
  gegenstand?: string;
  sendet?: boolean;
  ungueltig?: boolean;
  /** Hauptknopf auch ohne Änderung aktiv. */
  speicherbar?: boolean;
  speichern?: () => void;
  /** Fester Platz links für „… löschen“ (#1210). */
  loeschen?: SpeicherleisteLoeschen;
  /** Weitere Knöpfe rechts, vor „Verwerfen“ (z. B. „Als Standard festlegen“). */
  weitere?: ReactNode;
  /** `schlecht` und `warn` stehen auch am Handy da, anderes blendet die schmale Leiste aus. */
  meldung?: { art: string; text: string };
  /** Eigene Beschriftung des Hauptknopfs (selten; sonst „<Gegenstand> anlegen/speichern“). */
  haupttext?: string;
  /**
   * `id` des Formulars, wenn die Leiste außerhalb davon steht (#1000): Editoren mit Bereichen haben unten eine Leiste
   * für alles, während Bereiche mit eigenen Sofortaktionen (eigene kleine Formulare) nicht im Formular liegen dürfen.
   */
  formular?: string;
  /** Nur lesen (#1211, Mappe ohne Recht zum Bearbeiten): nur „… löschen“ und der Status, kein Verwerfen und Speichern. */
  nurLesen?: boolean;
  /** Sprungziel für Rundgänge (`data-anker`, z. B. `mappe.speicherleiste`). */
  anker?: string;
}

/**
 * Solange ein neuer Eintrag angelegt wird, ist alles um die Leiste herum gesperrt (`inert`, #2497): Danach wechselt die
 * Seite zum neuen Eintrag, und was inzwischen getippt wurde, wäre weg. Gesperrt wird bis hinauf zum Formular bzw. bis zu
 * dem Bereich, in dem Formular und Leiste stehen; die Leiste selbst bleibt lesbar („Lege an …“). Scheitert das Anlegen,
 * geht der Fokus zurück ins Feld.
 */
function useSperreBeimAnlegen(leiste: RefObject<HTMLElement | null>, an: boolean, formular?: string) {
  useLayoutEffect(() => {
    const form = formular ? document.getElementById(formular) : leiste.current?.closest('form');
    if (!an || !leiste.current || !form) return;
    const fokus = document.activeElement;
    const gesperrt: Element[] = [];
    for (let el: Element = leiste.current; el.parentElement; el = el.parentElement) {
      for (const x of el.parentElement.children) if (x !== el && !x.hasAttribute('inert')) gesperrt.push(x);
      if (el.parentElement.contains(form)) break;
    }
    for (const x of gesperrt) x.setAttribute('inert', '');
    return () => {
      for (const x of gesperrt) x.removeAttribute('inert');
      if (fokus instanceof HTMLElement && fokus.isConnected && document.activeElement === document.body) fokus.focus();
    };
  }, [an, formular, leiste]);
}

/**
 * Aktionsleiste am unteren Rand des Formulars, bleibt beim Scrollen sichtbar (Vorbild: Ansichten- und
 * Mappentyp-Editor). Links „… löschen“, in der Mitte der Status, rechts „Verwerfen“ und der Hauptknopf mit dem
 * Gegenstand im Namen. Ohne `speichern` ist der Hauptknopf ein Submit-Knopf des umgebenden Formulars.
 */
export function Speicherleiste({
  ent,
  gegenstand,
  sendet,
  ungueltig,
  speicherbar,
  speichern,
  loeschen,
  weitere,
  meldung,
  haupttext,
  formular,
  nurLesen,
  anker,
}: SpeicherleisteProps) {
  const k = saveBarState(
    { isNew: ent.neu, changed: ent.geaendert, busy: sendet, invalid: ungueltig, savable: speicherbar },
    texte(),
    gegenstand,
  );
  const leiste = useRef<HTMLDivElement>(null);
  useSperreBeimAnlegen(leiste, ent.neu && !!sendet, formular);
  return (
    <div ref={leiste} className={`speicherleiste ${s.leiste}`} data-anker={anker}>
      {loeschen && (
        <Knopf
          art="gefahr"
          symbol={loeschen.symbol ?? 'geloescht'}
          rueckfrage={loeschen.rueckfrage}
          gesperrt={loeschen.gesperrt}
          onClick={(_e, anlass) => loeschen.onClick(anlass)}
          className={s.loeschen}>
          <span className={s.loeschtext}>{loeschen.text}</span>
        </Knopf>
      )}
      <span className={`status ${meldung?.art === 'schlecht' || meldung?.art === 'warn' ? meldung.art : ''}`} role="status">
        {meldung?.text ?? k.status}
      </span>
      {!nurLesen && (
        <div className={`knoepfe ${s.knoepfe}`}>
          {weitere}
          <Knopf
            className={s.verwerfen}
            gesperrt={!k.discard.active}
            title={k.discard.active ? k.discard.hint : undefined}
            onClick={() => void ent.verwerfen()}>
            {k.discard.label}
          </Knopf>
          <Knopf
            art="haupt"
            type={speichern ? 'button' : 'submit'}
            form={speichern ? undefined : formular}
            gesperrt={!k.main.active && !sendet}
            laeuft={sendet}
            laeuftText={k.main.busyLabel}
            onClick={speichern}>
            {haupttext ?? k.main.label}
          </Knopf>
        </div>
      )}
    </div>
  );
}
