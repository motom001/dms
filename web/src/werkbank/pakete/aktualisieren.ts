/** Ein Paket aktualisieren (#1168, #2501) – für „Alle aktualisieren“ und die Paketseite gleich, als Schritt einer Runde. */
import { ApiFehler, stilleAnfrage } from '../../api/anfrage';
import type { KontoStatus } from '../../api/konto';
import { paketeApi } from '../../api/pakete';
import type { Lauf } from '../../paket-runde';
import { t } from '../../sprache';
import { archivNeuText } from '../paket-vorschau/teile';
import { alsMeldung, sicherungVorher, type VorschauAntwort } from '../PaketVorschau';
import type { RundenHelfer } from './alle-runde';

/** Das Paket nach dem Update; `archivNeu`, wenn danach Archivfassungen neu entstehen. */
export type Aktualisiert = Awaited<ReturnType<typeof paketeApi.paketAktualisieren>>;

/** Update mit den Antworten aus der Vorschau; das Ergebnis als Zustand mit Text. `fertig` bekommt das Paket danach. */
export async function aktualisierePaket(
  id: string,
  version: string,
  x: VorschauAntwort | null | undefined,
  fertig?: (p: Aktualisiert) => void,
): Promise<Lauf> {
  try {
    const r = await paketeApi.paketAktualisieren(id, version, x?.bestaetigt, x?.rechteBestaetigt, {
      automatisierungen: x?.automatisierungen,
      herausgeberBestaetigt: x?.herausgeberBestaetigt,
      umbauBestaetigt: x?.umbauBestaetigt,
      umbauEntscheidungen: x?.umbauEntscheidungen,
      sichtenErsetzen: x?.sichtenErsetzen,
      typTeileErsetzen: x?.typTeileErsetzen,
      felderBehalten: x?.felderBehalten,
      archivNeu: x?.archivNeu,
    });
    fertig?.(r);
    return {
      zustand: 'fertig',
      text: [t('werkbank.pakete.alle.fertig', { version: r.version }), archivNeuText(r.archivNeu)].filter(Boolean).join(' '),
    };
  } catch (f) {
    const m = alsMeldung(f);
    return { zustand: 'fehler', text: m.text, gruende: m.gruende };
  }
}

/** Sicherung und Anmeldung der echten Ablage für eine Runde. */
export const RUNDEN_HELFER: RundenHelfer = {
  sichere: sicherungVorher,
  // Still: Die Nachfrage zählt nicht als Aktivität und hält den Verwaltungsmodus nicht offen.
  anmeldung: async () => {
    try {
      const { benutzer, verwaltungsmodus: v } = await stilleAnfrage<KontoStatus>('/api/konto/status');
      return { person: benutzer?.id ?? null, aktiv: !!v?.aktiv, frisch: !!v?.frisch };
    } catch (e) {
      if (e instanceof ApiFehler && e.status === 401) return { person: null, aktiv: false, frisch: false };
      return null;
    }
  },
};
