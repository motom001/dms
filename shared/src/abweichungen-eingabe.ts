/** Abweichungen am Feld (#2655) aus einer Eingabe (Schnittstelle, Paket, Oberfläche): bereinigen und Fehler nennen. */
import { ABWEICHUNGEN_MAX, OBEN_MAX } from './abweichungen';
import { anzeigeEingabeFehler, bereinigeAnzeige } from './anzeige';
import { ausgangAus, bereinigeBeschriftungen, type AbweichungsTeile } from './beschriftung';
import type { Feldabweichung } from './model';
import { t } from './texte';

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const istPlatz = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= OBEN_MAX;

/** Ohne Bedingung oder ohne Wirkung fällt eine Abweichung weg; leer → undefined. */
export function bereinigeAbweichungen(roh: unknown): Feldabweichung[] | undefined {
  if (!Array.isArray(roh)) return undefined;
  const aus = roh.slice(0, ABWEICHUNGEN_MAX).flatMap((x): Feldabweichung[] => {
    const wenn = istObjekt(x) ? bereinigeAnzeige(x.wenn) : undefined;
    if (!istObjekt(x) || !wenn) return [];
    const label = ausgangAus(x.beschriftungen, 'label', text(x.label));
    const hilfe = ausgangAus(x.beschriftungen, 'hilfe', text(x.hilfe));
    if (!label && !hilfe && x.pflicht !== true && x.verbergen !== true && !istPlatz(x.oben)) return [];
    const b = bereinigeBeschriftungen<AbweichungsTeile>(x.beschriftungen, [
      ...(label ? ['label' as const] : []),
      ...(hilfe ? ['hilfe' as const] : []),
    ]);
    return [
      {
        wenn,
        ...(label ? { label } : {}),
        ...(hilfe ? { hilfe } : {}),
        ...(istPlatz(x.oben) ? { oben: x.oben } : {}),
        ...(x.pflicht === true ? { pflicht: true } : {}),
        ...(x.verbergen === true ? { verbergen: true } : {}),
        ...(b ? { beschriftungen: b } : {}),
      },
    ];
  });
  return aus.length ? aus : undefined;
}

/** Was `bereinigeAbweichungen` weglassen würde – für Pakete ein Fehler, statt still wegzufallen. `weitere`: wie bei der Anzeige. */
export function abweichungenEingabeFehler(roh: unknown, weitere: string[] = []): string[] {
  if (roh === undefined || roh === null) return [];
  if (!Array.isArray(roh)) return [t('gemeinsam.abweichungen.liste')];
  const aus = roh.flatMap((x: unknown, i) => {
    const stelle = (grund: string) => t('gemeinsam.abweichungen.stelle', { nr: i + 1, grund });
    if (!istObjekt(x)) return [stelle(t('gemeinsam.bedingungspruefung.kein-objekt'))];
    const fehler =
      !istObjekt(x.wenn) || !Array.isArray(x.wenn.bedingungen) || !x.wenn.bedingungen.length
        ? [t('gemeinsam.abweichungen.wenn')]
        : anzeigeEingabeFehler(x.wenn, weitere);
    if (x.oben !== undefined && !istPlatz(x.oben)) fehler.push(t('gemeinsam.abweichungen.oben', { max: OBEN_MAX }));
    for (const k of ['pflicht', 'verbergen'] as const)
      if (x[k] !== undefined && typeof x[k] !== 'boolean') fehler.push(t('gemeinsam.abweichungen.ja-nein', { angabe: k }));
    if (!text(x.label) && !text(x.hilfe) && x.oben === undefined && x.pflicht !== true && x.verbergen !== true)
      fehler.push(t('gemeinsam.abweichungen.ohne-wirkung'));
    return fehler.map(stelle);
  });
  return roh.length > ABWEICHUNGEN_MAX ? [...aus, t('gemeinsam.abweichungen.zu-viele', { max: ABWEICHUNGEN_MAX })] : aus;
}
