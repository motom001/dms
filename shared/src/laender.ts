import { gebietsschema, sprache } from './sprache';

/**
 * Alle Länder nach ISO 3166-1 (zwei Buchstaben), dazu XK für den Kosovo wie in der EU üblich (#2436). Wählbar ist jedes
 * Land; Regionen und Feiertage bringt sein Regionspaket mit. Die Namen kommen aus `Intl` in der Sprache der Person.
 */
const KENNUNGEN: readonly string[] = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG ' +
  'CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM ' +
  'GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC ' +
  'LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ ' +
  'OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC ' +
  'TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');
const BEKANNT: ReadonlySet<string> = new Set(KENNUNGEN);

export const istLand = (v: unknown): v is string => typeof v === 'string' && BEKANNT.has(v);

/** Name eines Landes in der Sprache der Oberfläche, z. B. „Österreich“; Unbekanntes bleibt, wie es ist. */
export function landname(land: string, in_: string = sprache()): string {
  try {
    return new Intl.DisplayNames([in_], { type: 'region' }).of(land) ?? land;
  } catch {
    return land;
  }
}

/** Alle Länder als Kennung → Name, nach Namen sortiert. */
export function laenderNamen(): Record<string, string> {
  return Object.fromEntries(KENNUNGEN.map((k) => [k, landname(k)] as const).sort((a, b) => a[1].localeCompare(b[1], gebietsschema())));
}

/** Weitere Landessprachen, wo die eine aus `Intl.Locale` (`maximize`) nicht reicht. */
const WEITERE_SPRACHEN: Readonly<Record<string, readonly string[]>> = {
  BE: ['fr', 'de'],
  CA: ['fr'],
  CH: ['fr', 'it', 'rm'],
  CY: ['tr'],
  ES: ['ca', 'eu', 'gl'],
  FI: ['sv'],
  IE: ['ga'],
  IL: ['ar'],
  LU: ['de', 'lb'],
  XK: ['sr'],
};

/** Weitere Namen eines Landes für die Suche (#2616): Englisch und die Landessprachen, etwa „Switzerland“, „Suisse“, „Svizzera“. */
export function andereLandnamen(land: string): string[] {
  const sprachen = ['en', landessprache(land), ...(WEITERE_SPRACHEN[land] ?? [])];
  return [...new Set(sprachen.filter((x) => x !== null).map((x) => landname(land, x)))];
}

function landessprache(land: string): string | null {
  try {
    return new Intl.Locale(`und-${land}`).maximize().language;
  } catch {
    return null;
  }
}
