/** Ansichten der Ablage-Seitenleiste (#2001): ohne Benutzer und Rollen, solange niemand Benutzer verwaltet. */
import { ohneVerwaltungsAnsichten } from '../../../shared/src/ansichtwahl';
import { darfSeite } from '../../../shared/src/werkbankansicht';
import { useDaten } from '../daten';
import { useKonto } from '../konto';

/**
 * Die Ansichten, die die Ablage links und im Auswahlblatt am Handy zeigt. „Benutzer“ und „Rolle“ legt Ablago selbst an;
 * sie erscheinen hier nur im Verwaltungsmodus mit dem Bereich „Benutzer“ – in der Werkbank stehen sie immer.
 */
export function useAblageSichten(aktiv?: string) {
  const d = useDaten();
  const { verwaltungsmodus: m } = useKonto();
  return m.darf && m.aktiv && darfSeite(m.bereiche, 'benutzer') ? d.sichten : ohneVerwaltungsAnsichten(d.sichten, d.typen, aktiv);
}
