import type { Benutzer } from '../../../shared/src/model';
import { useBereiche, type BereichListe } from '../bausteine';
import { t } from '../sprache';
import { Anmeldeart } from './Anmeldeart';
import { AufgabenEmpfaengerBlock, type AufgabenEmpfaengerZustand } from './AufgabenEmpfaenger';
import { BenutzerprofilBlock } from './Benutzerprofile';
import { BenutzerDuerfenBlock, type DatenEinstellungenZustand } from './DatenEinstellungen';
import { Kopf } from './Kopf';

type Teil = 'benutzer-duerfen' | 'profil' | 'aufgaben-empfaenger' | 'anmeldeart';

/**
 * Werkbank → Einstellungen → Benutzer (#2305): alles, was für alle Benutzer gilt, an einer Stelle – was sie selbst dürfen
 * (eigener Export), Profil, Aufgaben ohne Empfänger und die Anmeldeart. Personen und Rollen stehen unter „Benutzer und
 * Sicherheit → Benutzer“. Je Abschnitt gilt das bisherige Verwaltungsrecht (`benutzer` bzw. `benutzerprofile`) weiter; das
 * Recht auf die ganze Seite öffnet alle.
 */
export function BenutzerRegelnPanel({
  benutzer,
  aufgabenEmpfaenger,
  daten,
  regeln,
  profil,
}: {
  benutzer: Benutzer[];
  aufgabenEmpfaenger: AufgabenEmpfaengerZustand;
  daten: DatenEinstellungenZustand;
  /** Darf alles außer dem Profil. */
  regeln: boolean;
  profil: boolean;
}) {
  const teile: BereichListe<Teil> = [
    ...(regeln ? ([['benutzer-duerfen', t('werkbank.daten.benutzer.titel')]] as const) : []),
    ...(profil ? ([['profil', t('werkbank.benutzerregeln.profil')]] as const) : []),
    ...(regeln
      ? ([
          ['aufgaben-empfaenger', t('werkbank.aufgabenempfaenger.titel')],
          ['anmeldeart', t('werkbank.benutzerregeln.anmeldeart')],
        ] as const)
      : []),
  ];
  const b = useBereiche(teile, 'benutzerregeln', 'seite', { offen: true });
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.benutzerregeln.titel')} ueber={t('werkbank.region.ueber')} hilfe="werkbank.benutzerregeln">
        <p className="leise">{t('werkbank.benutzerregeln.einleitung')}</p>
      </Kopf>
      {b.leiste(undefined, t('werkbank.benutzerregeln.bereiche'))}
      {regeln && <BenutzerDuerfenBlock z={daten} klappe={b.klappe('benutzer-duerfen')} />}
      {profil && <BenutzerprofilBlock klappe={b.klappe('profil')} />}
      {regeln && <AufgabenEmpfaengerBlock z={aufgabenEmpfaenger} benutzer={benutzer} klappe={b.klappe('aufgaben-empfaenger')} />}
      {regeln && <Anmeldeart klappe={b.klappe('anmeldeart')} />}
    </div>
  );
}
