/** Ansichten der Ablage-Seitenleiste (#2001): ohne Benutzer und Rollen, solange niemand Benutzer verwaltet. */
import { ohneAbgeschaltete, ohneVerwaltungsAnsichten } from '../../../shared/src/ansichtwahl';
import { istEintrag, teileEintragId } from '../../../shared/src/sichten';
import { darfSeite } from '../../../shared/src/werkbankansicht';
import { useDaten } from '../daten';
import { useKonto } from '../konto';

/**
 * Die Ansichten, die die Ablage links und im Auswahlblatt am Handy zeigt. „Benutzer“ und „Rolle“ legt Ablago selbst an;
 * sie erscheinen hier nur im Verwaltungsmodus mit dem Bereich „Benutzer“ – in der Werkbank stehen sie immer.
 * Abgeschaltete Ansichten (#2314) fehlen hier für alle, auch für Administratoren.
 */
export function useAblageSichten(aktiv?: string) {
  const d = useDaten();
  const { verwaltungsmodus: m } = useKonto();
  // Ein Eintrag einer dynamischen Ansicht (#2652) steht und fällt mit seiner Ansicht.
  const offen = teileEintragId(aktiv)?.sichtId ?? aktiv;
  const an = ohneAbgeschaltete(d.sichten, offen);
  const sichten = m.darf && m.aktiv && darfSeite(m.bereiche, 'benutzer') ? an : ohneVerwaltungsAnsichten(an, d.typen, offen);
  const da = new Set(sichten.map((s) => s.id));
  return [...sichten, ...d.sichtenMitEintraegen(aktiv).filter((s) => istEintrag(s) && da.has(s.elternId!))];
}
