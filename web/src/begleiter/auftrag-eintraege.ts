import { fortschrittText, type AuftragVerlauf } from '../../../shared/src/auftrag';
import type { SicherungsLauf } from '../api/betrieb';
import type { BeendeteRunde, PaketRunde } from '../paket-runde';
import { rundeLaeuft } from '../paket-runde';
import { rundenText } from '../PaketRundeZeile';
import { t } from '../sprache';
import { bytes } from '../werkbank/sicherungFormat';

/**
 * Was unter „Aufträge“ beim Assistenten steht (#2507): Sicherung, Paket-Updates dieses Tabs und die übrigen Aufträge im
 * Hintergrund als eine Liste, dazu, was zuletzt zu Ende ging. Jeder Eintrag führt dorthin, wo er hingehört: Hat dieser Tab ihn
 * angestoßen, genau auf jene Seite, sonst auf die Seite seiner Art.
 */
export interface Eintrag {
  schluessel: string;
  titel: string;
  pfad: string;
  /** `wartet`: braucht eine Bestätigung der Person. */
  zustand: 'laeuft' | 'wartet' | 'fertig' | 'fehler' | 'abgebrochen';
  /** Stand, solange er läuft, bzw. der Grund, wenn er scheiterte. */
  text?: string;
  fertig?: number;
  gesamt?: number;
  /** Ende (ISO) – nur, wenn er vorbei ist. */
  beendet?: string;
  /** Das Fenster der laufenden Paket-Runde wieder öffnen. */
  runde?: boolean;
}

export interface Quellen {
  runde: PaketRunde | null;
  runden: readonly BeendeteRunde[];
  /** `null`: keine Auskunft, weil der Verwaltungsmodus nicht läuft. */
  auftraege: AuftragVerlauf | null;
  sicherung: SicherungsLauf | null;
  /** Kennung → Seite, von der aus dieser Tab ihn angestoßen hat. */
  pfade: Readonly<Record<string, string>>;
}

/** Seite je Art, wenn der Auftrag nicht aus diesem Tab kommt. */
const SEITE: Readonly<Record<string, string>> = {
  'volltext-neu': '/werkbank/wartung',
  'archiv-neu': '/werkbank/wartung',
  'dateien-pruefen': '/werkbank/wartung',
  nummern: '/werkbank/wartung',
  selbsttest: '/werkbank/texterkennung',
  postdiagnose: '/werkbank/texterkennung',
  'pdf-verkleinern': '/werkbank/grenzen',
  vollexport: '/werkbank/vollexport',
  auskunft: '/werkbank/auskuenfte',
  'demo-erzeugen': '/werkbank/demodaten',
  'demo-entfernen': '/werkbank/demodaten',
};
const seiteVon = (art: string) => SEITE[art] ?? '/werkbank';

/** So viele beendete Einträge stehen da. */
const ZULETZT_MAX = 8;

function sicherungEintrag(l: SicherungsLauf, pfade: Quellen['pfade']): Eintrag {
  const fest = {
    schluessel: `sicherung:${l.gestartet}`,
    titel: t('oberflaeche.auftrag-fertig.sicherung'),
    pfad: pfade[l.gestartet] ?? '/werkbank/sicherung',
  };
  if (l.status === 'laeuft')
    return {
      ...fest,
      zustand: 'laeuft',
      ...(l.gesamt
        ? {
            text: t('werkbank.pakete.alle.sicherung-stand', { bytes: bytes(l.bytes), gesamt: bytes(l.gesamt) }),
            fertig: Math.min(l.bytes, l.gesamt),
            gesamt: l.gesamt,
          }
        : { text: t('werkbank.pakete.alle.sicherung-laeuft') }),
    };
  return { ...fest, zustand: l.status, text: l.fehler, beendet: l.beendet ?? l.gestartet };
}

function rundeLaufend(r: PaketRunde): Eintrag {
  const erledigt = r.pakete.filter((p) => !['wartet', 'laeuft'].includes(p.lauf.zustand)).length;
  return {
    schluessel: 'runde',
    titel: rundenTitel(r.pakete.length, r.pakete.length === 1 ? r.pakete[0]!.name : null),
    pfad: r.pfad,
    zustand: r.phase === 'bestaetigen' ? 'wartet' : 'laeuft',
    text: rundenText(r),
    runde: true,
    ...(r.phase === 'pakete' ? { fertig: erledigt, gesamt: r.pakete.length } : {}),
  };
}

const rundenTitel = (anzahl: number, name: string | null) =>
  name ? t('oberflaeche.auftraege.paket', { name }) : t('werkbank.pakete.alle.fenster-titel', { anzahl });

const rundeBeendet = (r: BeendeteRunde): Eintrag => ({
  schluessel: `runde:${r.beendet}`,
  titel: rundenTitel(r.anzahl, r.name),
  // „Alle aktualisieren“ zeigte nur noch, was jetzt aussteht: Die Liste der Pakete passt besser.
  pfad: r.name ? r.pfad : '/werkbank/pakete',
  zustand: r.fehler ? 'fehler' : r.fertig ? 'fertig' : 'abgebrochen',
  text: r.anzahl > 1 || r.fehler ? t('oberflaeche.auftraege.von', { fertig: r.fertig, anzahl: r.anzahl }) : undefined,
  beendet: r.beendet,
});

/** Was läuft, und was zuletzt zu Ende ging, neuestes zuerst. */
export function alleAuftraege(q: Quellen): { laeuft: Eintrag[]; zuletzt: Eintrag[] } {
  const laeuft: Eintrag[] = [];
  const zuletzt: Eintrag[] = q.runden.map(rundeBeendet);
  if (q.runde && rundeLaeuft(q.runde)) laeuft.push(rundeLaufend(q.runde));
  if (q.sicherung) (q.sicherung.status === 'laeuft' ? laeuft : zuletzt).push(sicherungEintrag(q.sicherung, q.pfade));
  const a = q.auftraege?.laeuft;
  if (a)
    laeuft.push({
      schluessel: a.id,
      titel: a.titel,
      pfad: q.pfade[a.id] ?? seiteVon(a.art),
      zustand: 'laeuft',
      text: a.gesamt || a.phasen.length ? fortschrittText(a) : undefined,
      ...(a.gesamt ? { fertig: a.fertig, gesamt: a.gesamt } : {}),
    });
  for (const x of q.auftraege?.zuletzt ?? [])
    zuletzt.push({
      schluessel: x.id,
      titel: x.titel,
      pfad: q.pfade[x.id] ?? seiteVon(x.art),
      zustand: x.abgebrochen ? 'abgebrochen' : x.status,
      text: x.fehler,
      beendet: x.beendet ?? x.gestartet,
    });
  zuletzt.sort((x, y) => (y.beendet ?? '').localeCompare(x.beendet ?? ''));
  return { laeuft, zuletzt: zuletzt.slice(0, ZULETZT_MAX) };
}
