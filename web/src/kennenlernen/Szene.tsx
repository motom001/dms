import type { BildName } from '../../../shared/src/kennenlernen';
import { t } from '../sprache';
import s from './Szene.module.css';

/**
 * Die Szene des Kennenlernens (#2520): Ablago klopft, kommt herein und setzt sich an den Tisch – zu Hause bei Kerze und
 * Tasse, im Betrieb am Schreibtisch. Auf den Tisch kommt, wovon im Gespräch die Rede ist (`bild` an einer Antwort).
 * Reine Zeichnung, für Vorleseprogramme verborgen. Die Bewegung steht in Szene.module.css und fehlt bei „Bewegung
 * reduzieren“. Die Farben sind die der Zeichnung und deshalb hier fest; Wände und Holz wechseln mit hell und dunkel.
 */

/** Der Assistent mit Armen und Beinen, 120 × 146, Füße auf y = 140. */
function Gestalt({ beruflich }: { beruflich: boolean }) {
  return (
    <>
      <g className={s.beinl}>
        <path d="M47 104V131" stroke="var(--glied)" strokeWidth="7" strokeLinecap="round" />
        <path d="M36 139a8 7 0 0 1 8-8h7a3 3 0 0 1 3 3v5z" fill="var(--schuh)" />
      </g>
      <g className={s.beinr}>
        <path d="M73 104V131" stroke="var(--glied)" strokeWidth="7" strokeLinecap="round" />
        <path d="M66 139v-5a3 3 0 0 1 3-3h7a8 7 0 0 1 8 8z" fill="var(--schuh)" />
      </g>
      <path className={s.lasche} d="M20 52V40a10 10 0 0 1 10-10h20a8 8 0 0 1 6 3l6 7v12z" fill="var(--fig2)" />
      <g className={s.papier}>
        <rect x="42" y="18" width="42" height="44" rx="4" fill="#FFFFFF" stroke="#B9C6D3" transform="rotate(-7 63 40)" />
        <rect x="54" y="22" width="36" height="40" rx="4" fill="#FFF4D2" stroke="#DCC68D" transform="rotate(9 72 40)" />
      </g>
      <path d="M18 56a14 14 0 0 1 14-14H88a14 14 0 0 1 14 14V94a18 18 0 0 1-18 18H36a18 18 0 0 1-18-18z" fill="var(--fig)" />
      <path d="M26 52q34-9 68 0" stroke="#FFFFFF" strokeOpacity=".28" strokeWidth="3" strokeLinecap="round" fill="none" />
      <g className={s.lid}>
        <ellipse cx="46" cy="69" rx="9.5" ry="11" fill="#FFFFFF" />
        <ellipse cx="74" cy="69" rx="9.5" ry="11" fill="#FFFFFF" />
        <g className={s.pupille}>
          <circle cx="47.5" cy="70.5" r="5.6" fill="#17202B" />
          <circle cx="72.5" cy="70.5" r="5.6" fill="#17202B" />
          <circle cx="49.6" cy="68" r="2" fill="#FFFFFF" />
          <circle cx="74.6" cy="68" r="2" fill="#FFFFFF" />
        </g>
      </g>
      <ellipse cx="33" cy="83" rx="6" ry="3.8" fill="#FF9C8A" fillOpacity=".6" />
      <ellipse cx="87" cy="83" rx="6" ry="3.8" fill="#FF9C8A" fillOpacity=".6" />
      <path d="M50 85q10 11 20 0q-1.5-2-3.5-1.2q-6.5 2.2-13 0q-2-.8-3.5 1.2z" fill="#5A1F1B" />
      <path d="M55 89.3q5 2.8 10 0q-5-3.2-10 0z" fill="#FF9C8A" />
      {beruflich ? (
        <>
          <path d="M55 97h10l-2 6h-6z" fill="#C47F1F" />
          <path d="M57 103h6l4 15-7 6-7-6z" fill="#E8A33D" />
        </>
      ) : (
        <>
          <path d="M60 102l-13-6v13zM60 102l13-6v13z" fill="#E8A33D" />
          <circle cx="60" cy="102" r="3.6" fill="#C47F1F" />
        </>
      )}
      <g className={s.arml}>
        <path d="M22 76Q8 84 10 98" stroke="var(--glied)" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="10" cy="100" r="6.5" fill="var(--hand)" stroke="var(--glied)" strokeWidth="1.5" />
      </g>
      <g className={s.armr}>
        <path d="M98 76Q112 84 110 98" stroke="var(--glied)" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="110" cy="100" r="6.5" fill="var(--hand)" stroke="var(--glied)" strokeWidth="1.5" />
      </g>
    </>
  );
}

/** Der Assistent allein, etwa für die Sprechblase nach dem Gespräch. */
export const GestaltKlein = ({ beruflich, groesse }: { beruflich: boolean; groesse: number }) => (
  <svg className={s.zeichnung} width={groesse} height={groesse} viewBox="-2 14 124 128" aria-hidden="true" overflow="visible">
    <Gestalt beruflich={beruflich} />
  </svg>
);

const DINGE: Record<BildName, () => React.JSX.Element> = {
  schluessel: () => (
    <g>
      <circle cx="0" cy="-22" r="8" fill="none" stroke="#C99A2E" strokeWidth="5" />
      <path d="M0-14V0M0-4h7M0-9h5" stroke="#C99A2E" strokeWidth="4" strokeLinecap="round" />
    </g>
  ),
  haus: () => (
    <g>
      <path d="M-14 0V-17H14V0z" fill="#F7E3C2" />
      <path d="M-18-16L0-33 18-16z" fill="#C2412D" />
      <rect x="-4" y="-11" width="8" height="11" fill="#7B4B2A" />
      <rect x="7" y="-13" width="5" height="5" fill="#8DB8E0" />
    </g>
  ),
  auto: () => (
    <g>
      <path d="M-18-5v-6q0-3 4-4l5-7q1-2 4-2h8q3 0 5 3l4 6q5 1 6 4v6z" fill="#3C8D6B" />
      <path d="M-8-15l3-5h5v5zM3-15v-5h4l4 5z" fill="#DDEBF5" />
      <circle cx="-9" cy="-4" r="4.5" fill="#26303B" />
      <circle cx="10" cy="-4" r="4.5" fill="#26303B" />
    </g>
  ),
  rad: () => (
    <g fill="none" stroke="#C2412D" strokeWidth="2.5">
      <circle cx="-10" cy="-7" r="6.5" stroke="#26303B" />
      <circle cx="10" cy="-7" r="6.5" stroke="#26303B" />
      <path d="M-10-7l5-11h11l4 11M-5-18l5 11 6-11M-8-20h5M6-18l-1-5h5" />
    </g>
  ),
  koffer: () => (
    <g>
      <path d="M-6-22v-4h12v4" fill="none" stroke="#5F381E" strokeWidth="3" />
      <rect x="-16" y="-22" width="32" height="22" rx="3" fill="#9A6236" />
      <path d="M-16-12H16" stroke="#5F381E" strokeWidth="2" />
      <rect x="-3" y="-14" width="6" height="5" fill="#E8A33D" />
    </g>
  ),
  blume: () => (
    <g>
      <path d="M0-10V-26M0-18q7-1 8-7" stroke="#3C8D6B" strokeWidth="2.5" fill="none" />
      <circle cx="-4" cy="-29" r="4" fill="#E36F7E" />
      <circle cx="4" cy="-29" r="4" fill="#E36F7E" />
      <circle cx="0" cy="-34" r="4" fill="#E36F7E" />
      <circle cx="0" cy="-30" r="2.6" fill="#F6C85F" />
      <path d="M-7-12H7L5 0H-5z" fill="#8DB8E0" />
    </g>
  ),
  karton: () => (
    <g>
      <rect x="-17" y="-20" width="34" height="20" fill="#C99A63" />
      <path d="M-17-20l-4-7h15l6 7zM17-20l4-7H6L0-20z" fill="#DDB17C" />
      <path d="M-8-20v-8h9v8zM2-20v-11h9v11z" fill="#FFFFFF" stroke="#C3CAD4" />
      <rect x="-3" y="-20" width="6" height="8" fill="#E8D3B0" />
    </g>
  ),
  stapel: () => (
    <g stroke="#B9C6D3">
      <rect x="-16" y="-6" width="32" height="6" rx="1" fill="#FFFFFF" />
      <rect x="-14" y="-12" width="32" height="6" rx="1" fill="#FFF4D2" />
      <rect x="-17" y="-18" width="32" height="6" rx="1" fill="#FFFFFF" />
      <rect x="-15" y="-24" width="31" height="6" rx="1" fill="#DCEAF5" />
    </g>
  ),
  uhr: () => (
    <g>
      <path d="M-8-4l-3 4M8-4l3 4" stroke="#26303B" strokeWidth="3" strokeLinecap="round" />
      <circle cx="-8" cy="-28" r="4.5" fill="#C2412D" />
      <circle cx="8" cy="-28" r="4.5" fill="#C2412D" />
      <circle cx="0" cy="-15" r="13" fill="#C2412D" />
      <circle cx="0" cy="-15" r="9.5" fill="#FFFFFF" />
      <path d="M0-21v6l4 3" stroke="#26303B" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  lupe: () => (
    <g>
      <path d="M6-10L14 0" stroke="#7B4B2A" strokeWidth="5" strokeLinecap="round" />
      <circle cx="-2" cy="-19" r="10" fill="#DDEBF5" stroke="#26303B" strokeWidth="3.5" />
    </g>
  ),
  rechner: () => (
    <g>
      <rect x="-12" y="-32" width="24" height="32" rx="3" fill="#3A4452" />
      <rect x="-8" y="-28" width="16" height="7" fill="#CFE8D5" />
      <path
        d="M-6-16h.1M0-16h.1M6-16h.1M-6-10.5h.1M0-10.5h.1M6-10.5h.1M-6-5h.1M0-5h.1"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="6" cy="-5" r="2.2" fill="#E8A33D" />
    </g>
  ),
  hammer: () => (
    <g>
      <path d="M-10 0L4-24" stroke="#B97A44" strokeWidth="5" strokeLinecap="round" />
      <path d="M-6-26L8-34l9 8-5 5-4-3-6 4z" fill="#5A6475" />
    </g>
  ),
  schild: () => (
    <g>
      <path d="M-19 0l4-15h30l4 15z" fill="#E8A33D" />
      <path d="M-10-10h20M-11-5h15" stroke="#5F381E" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  ),
  helme: () => (
    <g>
      <path d="M-19-2a10 10 0 0 1 20 0z" fill="#E8A33D" />
      <path d="M-21-1H3" stroke="#C47F1F" strokeWidth="3" strokeLinecap="round" />
      <path d="M0-10a9 9 0 0 1 18 0z" fill="#3C8D6B" />
      <path d="M-2-9.5H20" stroke="#2A664D" strokeWidth="3" strokeLinecap="round" />
      <path d="M9-8V0" stroke="#5A6475" strokeWidth="2" />
    </g>
  ),
  karten: () => (
    <g>
      <rect x="-16" y="-20" width="25" height="16" rx="2" fill="#FFFFFF" stroke="#B9C6D3" transform="rotate(-9 -4 -12)" />
      <rect x="-6" y="-16" width="25" height="16" rx="2" fill="#DCEAF5" stroke="#9DB4C8" />
      <circle cx="1" cy="-9.5" r="3" fill="#1F4E79" />
      <path d="M7-11h9M7-7h7" stroke="#1F4E79" strokeWidth="1.8" />
    </g>
  ),
  becher: () => (
    <g>
      <path d="M-11-18H9v9q0 9-10 9t-10-9z" fill="#FFFFFF" stroke="#B9C6D3" />
      <path d="M9-14q7 0 5 5-1 3-6 3" fill="none" stroke="#B9C6D3" strokeWidth="2.5" />
      <path d="M-4-22q-2-4 0-7M3-22q-2-4 0-7" stroke="#98A2B2" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  tasse: () => (
    <g>
      <path d="M-7-12H7v6q0 6-7 6t-7-6z" fill="#8DB8E0" stroke="#5E8DB8" />
      <path d="M7-9q5 0 3.5 3.5-1 2-4 2" fill="none" stroke="#5E8DB8" strokeWidth="2" />
      <path d="M-6-9H6" stroke="#8A5A36" strokeWidth="2" />
    </g>
  ),
};

const WandZuHause = () => (
  <>
    <g>
      <rect x="452" y="60" width="112" height="124" rx="4" fill="#27425C" stroke="var(--flaeche)" strokeWidth="8" />
      <circle cx="532" cy="94" r="13" fill="#FFF1C9" />
      <path d="M474 90h.1M492 116h.1M548 138h.1M480 150h.1" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M508 60V184M452 122H564" stroke="var(--flaeche)" strokeWidth="5" />
      <path
        d="M438 48q26 70 2 150M578 48q-26 70-2 150"
        stroke="#E8A33D"
        strokeWidth="16"
        strokeOpacity=".8"
        fill="none"
        strokeLinecap="round"
      />
    </g>
    <g className={s.bild} transform="translate(-104 84)">
      <rect width="78" height="64" rx="3" fill="#FFF4D2" stroke="#7B4B2A" strokeWidth="6" />
      <path d="M10 54l18-24 14 16 10-10 18 18z" fill="#3C8D6B" />
      <circle cx="56" cy="20" r="6" fill="#E8A33D" />
    </g>
    <g transform="translate(610 330)">
      <path d="M-16-34H16L11 0H-11z" fill="#C2412D" />
      <path d="M0-34V-70M0-50q-20-4-24-24q20 2 24 24M0-56q18-6 20-26q-18 4-20 26" stroke="#3C8D6B" strokeWidth="3" fill="#3C8D6B" />
    </g>
  </>
);
const TuerZuHause = () => (
  <>
    <g>
      <rect x="-244" y="112" width="116" height="220" rx="4" fill="var(--flaeche)" />
      <rect x="-234" y="122" width="96" height="208" fill="var(--warm)" />
      <path className={s.lichtstrahl} d="M-234 330H-138L-40 372H-250z" fill="var(--warm)" />
    </g>
  </>
);
const TuerblattZuHause = () => (
  <>
    <g className={`${s.tuerblatt} ${s.li}`}>
      <rect x="-234" y="122" width="96" height="208" fill="#9C4A36" />
      <rect x="-222" y="136" width="32" height="74" rx="3" fill="#7F3827" />
      <rect x="-182" y="136" width="32" height="74" rx="3" fill="#7F3827" />
      <rect x="-222" y="228" width="72" height="88" rx="3" fill="#7F3827" />
      <circle cx="-186" cy="176" r="15" fill="none" stroke="#3C8D6B" strokeWidth="8" />
      <circle cx="-186" cy="191" r="4" fill="#E8A33D" />
      <circle cx="-148" cy="232" r="5" fill="#E8C15A" />
    </g>
    <g className={`${s.klopf} ${s.ze}`}>
      <path d="M-116 196l20-10M-114 214h24M-116 232l20 10" stroke="var(--tinte)" strokeWidth="5" strokeLinecap="round" />
      <text x="-84" y="221" fontSize="21" fontWeight="700" fill="var(--tinte)">
        {t('entdecken.kennenlernen.klopf')}
      </text>
    </g>
  </>
);
const TischZuHause = () => (
  <>
    <g className={s.tisch}>
      <path d="M34 306V354M366 306V354" stroke="var(--holz2)" strokeWidth="12" />
      <rect x="8" y="294" width="384" height="13" rx="5" fill="var(--holz)" />
    </g>
    <g className={`${s.decke} ${s.mi}`}>
      <path d="M18 293H382V340q-13 11-26 0t-26 0-26 0-26 0-26 0-26 0-26 0-26 0-26 0-26 0-26 0-26 0-26 0-26 0z" fill="var(--tuch)" />
      <path d="M18 326H382" stroke="var(--tuch2)" strokeWidth="5" />
      <path d="M18 293H382v5H18z" fill="#17202B" fillOpacity=".08" />
    </g>
    <g className={`${s.d1} ${s.faellt}`}>
      <path d="M18 297h18l-3-7h-12z" fill="#C99A2E" />
      <rect x="23" y="268" width="8" height="23" rx="1.5" fill="#FFFDF5" stroke="#E3D6B4" />
    </g>
    <g className={s.schein}>
      <circle cx="27" cy="258" r="30" fill="#FFD27A" fillOpacity=".28" />
      <path className={`${s.flamme} ${s.mi}`} d="M27 247q7 9 4 16a4.5 4.5 0 0 1-8 0q-3-7 4-16z" fill="#F59E2C" />
    </g>
  </>
);
const WandImBetrieb = () => (
  <>
    <g>
      <rect x="452" y="70" width="120" height="110" rx="4" fill="#DDEBF5" stroke="var(--flaeche)" strokeWidth="8" />
      <path d="M452 180V140l26-16 22 14 24-22 48 30v34z" fill="#9DB7A6" />
      <path d="M512 70V180M452 124H572" stroke="var(--flaeche)" strokeWidth="5" />
    </g>
    <g className={s.bild} transform="translate(-112 96)">
      <rect width="92" height="62" rx="3" fill="#FFFFFF" stroke="#A67A48" strokeWidth="5" />
      <path d="M14 44V30M30 44V20M46 44V26M62 44V14M78 44V22" stroke="#1F4E79" strokeWidth="7" />
    </g>
    <g transform="translate(600 330)">
      <path d="M-20-44H20L14 0H-14z" fill="#FFFFFF" />
      <path d="M0-44Q-34-70-30-104Q-6-86 0-44Q6-100 34-112Q36-72 0-44" fill="#3C8D6B" />
    </g>
  </>
);
const TuerImBetrieb = () => (
  <>
    <g>
      <rect x="-244" y="112" width="116" height="220" rx="4" fill="var(--flaeche)" />
      <rect x="-234" y="122" width="96" height="208" fill="var(--warm)" />
      <path className={s.lichtstrahl} d="M-234 330H-138L-40 372H-250z" fill="var(--warm)" />
    </g>
  </>
);
const TuerblattImBetrieb = () => (
  <>
    <g className={`${s.tuerblatt} ${s.li}`}>
      <rect x="-234" y="122" width="96" height="208" fill="#7FA0B5" />
      <rect x="-222" y="136" width="72" height="112" rx="3" fill="#E6F1F8" />
      <path d="M-214 232l40-86M-196 238l34-74" stroke="#FFFFFF" strokeWidth="5" strokeOpacity=".8" />
      <circle cx="-148" cy="232" r="5" fill="#E8C15A" />
    </g>
    <g className={`${s.klopf} ${s.ze}`}>
      <path d="M-116 196l20-10M-114 214h24M-116 232l20 10" stroke="var(--tinte)" strokeWidth="5" strokeLinecap="round" />
      <text x="-84" y="221" fontSize="21" fontWeight="700" fill="var(--tinte)">
        {t('entdecken.kennenlernen.klopf')}
      </text>
    </g>
  </>
);
const TischImBetrieb = () => (
  <>
    <g className={s.tisch}>
      <path d="M30 306V352M370 306V352" stroke="var(--holz2)" strokeWidth="13" />
      <rect x="36" y="304" width="328" height="44" fill="var(--holz2)" />
      <rect x="8" y="294" width="384" height="14" rx="5" fill="var(--holz)" />
    </g>
    <g className={`${s.decke} ${s.mi}`}>
      <rect x="150" y="296" width="100" height="6" rx="2" fill="#2A5F8F" />
    </g>
    <g className={`${s.d1} ${s.faellt}`}>
      <path d="M14 296V268h34v28z" fill="#3A4452" />
      <rect x="17" y="271" width="28" height="20" fill="#BFDDF2" />
      <path d="M8 297H54" stroke="#5A6475" strokeWidth="4" strokeLinecap="round" />
    </g>
    <g className={`${s.d2} ${s.faellt}`}>
      <rect x="210" y="286" width="34" height="13" rx="1" fill="#FFFFFF" stroke="#B9C6D3" />
      <path d="M215 290h20M215 294h14" stroke="#98A2B2" strokeWidth="1.5" />
    </g>
  </>
);

const PLAETZE = [296, 100, 330, 66, 362];
const TASSEN = [212, 188, 236, 164, 136];

/** `nick`: zählt mit jeder Antwort hoch, dann nickt die Figur. `tassen`: für jeden Menschen am Tisch eine. */
export function Szene({
  beruflich,
  dinge,
  tassen,
  nick,
  winkt,
}: {
  beruflich: boolean;
  dinge: readonly BildName[];
  tassen: number;
  nick: number;
  winkt: boolean;
}) {
  const [Wand, Tuer, Tuerblatt, Tisch] = beruflich
    ? [WandImBetrieb, TuerImBetrieb, TuerblattImBetrieb, TischImBetrieb]
    : [WandZuHause, TuerZuHause, TuerblattZuHause, TischZuHause];
  const bewegung = winkt ? s.winkt : nick ? (nick % 2 ? s.nicka : s.nickb) : '';
  return (
    <svg className={`${s.szene} ${s.zeichnung}`} viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect x="-1600" y="330" width="3600" height="500" fill="var(--boden)" />
      <path d="M-1600 334H2000" stroke="var(--flaeche)" strokeWidth="8" />
      <path d="M-1600 362H2000M-1600 390H2000" stroke="var(--boden2)" strokeWidth="2" />
      <Wand />
      <Tuer />
      <g className={s.geher}>
        <g className={`${s.huepf} ${s.mi}`}>
          <g className={`${bewegung} ${s.mi}`}>
            <svg x="125" y="150" width="150" height="182.5" viewBox="0 0 120 146" overflow="visible">
              <Gestalt beruflich={beruflich} />
            </svg>
          </g>
        </g>
      </g>
      <Tuerblatt />
      <Tisch />
      {!beruflich &&
        TASSEN.slice(0, tassen).map((x) => (
          <g key={x} transform={`translate(${x} 306)`}>
            <g className={`${s.faellt} ${s.sache}`}>{DINGE.tasse()}</g>
          </g>
        ))}
      {dinge.slice(0, PLAETZE.length).map((d, i) => {
        const Ding = DINGE[d];
        return (
          <g key={d} transform={`translate(${PLAETZE[i]} 297)`}>
            <g className={`${s.faellt} ${s.sache}`}>
              <Ding />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
