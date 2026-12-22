import type { ReactNode } from 'react';
import { Etikett } from '../../bausteine';
import { passtPlakette, type KatalogPlaketten } from '../../../../shared/src/pakete';
import { gebietsschema } from '../../../../shared/src/sprache';
import { t } from '../../sprache';

/**
 * Plaketten aus dem Katalog (dms-registry #24): was die Katalog-CI täglich über ein Paket festhält – wer es pflegt, ob es
 * zur neuesten Ablago-Version passt und ob die Prüfung mit deren Installer grün ist. Ohne Telemetrie, ohne Bewertungen.
 * Die Liste „Verfügbar“ zeigt nur Warnungen ({@link PlakettenWarnungen}), die Paketseite alles ({@link PlakettenZeile}).
 */

const tag = (iso: string) => new Date(iso).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' });

function testsText(p: KatalogPlaketten): string {
  const mit = p.geprueft
    ? t('werkbank.pakete.plaketten.tests-am', { version: p.ablago ?? '', datum: tag(p.geprueft) })
    : t('werkbank.pakete.plaketten.tests-mit', { version: p.ablago ?? '' });
  return `${p.tests === 'gruen' ? t('werkbank.pakete.plaketten.tests-gruen') : t('werkbank.pakete.plaketten.tests-rot')} ${mit}`;
}

/** Nur die Warnungen (verwaist, Tests rot) – für die Liste „Verfügbar“. */
export function PlakettenWarnungen({ p }: { p?: KatalogPlaketten }) {
  return (
    <>
      {p?.pflege === 'verwaist' && (
        <>
          {' '}
          <Etikett art="warn" title={t('werkbank.pakete.plaketten.verwaist-erklaerung')}>
            {t('werkbank.pakete.plaketten.verwaist')}
          </Etikett>
        </>
      )}
      {p?.tests === 'rot' && (
        <>
          {' '}
          <Etikett art="warn" title={testsText(p)}>
            {t('werkbank.pakete.plaketten.tests-rot')}
          </Etikett>
        </>
      )}
    </>
  );
}

/** Zeile „Prüfung“ auf der Paketseite: alle Plaketten des Pakets aus dem Katalog. */
export function PlakettenZeile({ p, dms, bereich }: { p?: KatalogPlaketten; dms?: string; bereich?: string }) {
  if (!p) return null;
  const teile: ReactNode[] = [];
  if (p.pflege === 'verwaist')
    teile.push(
      <Etikett key="pflege" art="warn" title={t('werkbank.pakete.plaketten.verwaist-erklaerung')}>
        {p.verwaistSeit
          ? t('werkbank.pakete.plaketten.verwaist-seit', { datum: tag(p.verwaistSeit) })
          : t('werkbank.pakete.plaketten.verwaist')}
      </Etikett>,
    );
  else if (p.pflege)
    teile.push(
      <Etikett key="pflege">
        {p.pflege === 'offiziell' ? t('werkbank.pakete.plaketten.offiziell') : t('werkbank.pakete.plaketten.community')}
      </Etikett>,
    );
  const passt = passtPlakette(p, dms, bereich);
  if (passt)
    teile.push(
      <Etikett key="passt" art={passt.passt ? 'gut' : 'warn'} title={t('werkbank.pakete.plaketten.passt-erklaerung')}>
        {passt.passt
          ? t('werkbank.pakete.plaketten.passt', { version: passt.version })
          : t('werkbank.pakete.plaketten.passt-nicht', { version: passt.version })}
      </Etikett>,
    );
  if (p.tests)
    teile.push(
      <Etikett key="tests" art={p.tests === 'gruen' ? 'gut' : 'warn'} title={t('werkbank.pakete.plaketten.tests-erklaerung')}>
        {testsText(p)}
      </Etikett>,
    );
  if (!teile.length) return null;
  return (
    <>
      <dt>{t('werkbank.pakete.plaketten.titel')}</dt>
      <dd>{teile.flatMap((x, i) => (i ? [' ', x] : [x]))}</dd>
    </>
  );
}
