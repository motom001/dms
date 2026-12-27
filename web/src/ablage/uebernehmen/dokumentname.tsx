/**
 * Name in der Mappe (#2598): Beim Zuordnen steht unter dem Kopf jedes Dokuments, wie es in der Mappe heißen wird. Trägt es
 * noch den Namen vom Scanner, steht dort der Vorschlag aus dem Dokument; einen gewählten Namen lässt Ablago stehen und
 * bietet den Vorschlag daneben an. Umbenannt wird erst beim Zuordnen, im selben Schritt.
 */
import { useEffect, useMemo, useState } from 'react';
import { nurHauptdokumente, stammUndEndung } from '../../../../shared/src/anlagen';
import { registerName } from '../../../../shared/src/beschriftung';
import type { Dokument, Mappentyp, Register } from '../../../../shared/src/model';
import { mappenApi } from '../../api/mappen';
import { Feld, Knopf } from '../../bausteine';
import { useDaten } from '../../daten';
import { t } from '../../sprache';
import s from './Dokumentname.module.css';
import { gewaehlteNamen, nameFuer, type Namen } from './namenswahl';
import { useWennRuhig } from './ruhig';
import { ausVorrat, schluessel } from './vorausladen';
import type { useWohin } from './wohin';

export interface Namenslage {
  vorschlaege: Namen;
  eigene: Namen;
  setze(id: string, name: string): void;
  /** Register der Zielmappe mit eigener Namensregel; sonst undefined. */
  regel?: Register;
}

/** Register der Zielmappe, in das die Dokumente kommen – wenn es eine Namensregel hat. */
function regelRegister(typen: Mappentyp[], wohin: Wohin, neu: Mappentyp | undefined): Register | undefined {
  const typ = wohin.ziel === 'vorhanden' ? typen.find((x) => x.id === wohin.vorhandenZiel?.typId) : neu;
  const register = typ?.register.find((r) => r.art === 'dokumente');
  return register?.namensregel ? register : undefined;
}

type Wohin = Pick<ReturnType<typeof useWohin>, 'ziel' | 'vorhandenZiel'>;

/**
 * Vorschläge laden und merken, was die Person einträgt; `namen` geht mit dem Zuordnen. Ohne `lage` steht kein Name da:
 * an einer Mappe und bei „Nur erledigen“ wird nichts zugeordnet.
 */
export function useDokumentnamen(post: boolean, doks: Dokument[], erkennKey: string, wohin: Wohin, zielTyp: Mappentyp | undefined) {
  const { typen } = useDaten();
  const [vorschlaege, setVorschlaege] = useState<Namen>({});
  const [eigene, setEigene] = useState<Namen>({});
  const wennRuhig = useWennRuhig();
  useEffect(() => {
    if (!post || !erkennKey) return;
    let aktuell = true;
    ausVorrat(schluessel.namen(erkennKey), () => mappenApi.dokumentnamen(erkennKey.split(','))).then(
      (r) => wennRuhig(() => aktuell && setVorschlaege(r.namen)),
      // Ohne Vorschlag bleibt der bisherige Name im Feld.
      () => {},
    );
    return () => {
      aktuell = false;
    };
  }, [post, erkennKey, wennRuhig]);
  const regel = regelRegister(typen, wohin, zielTyp);
  const namen = useMemo(() => gewaehlteNamen(nurHauptdokumente(doks), vorschlaege, eigene, !!regel), [doks, vorschlaege, eigene, regel]);
  const lage: Namenslage = { vorschlaege, eigene, setze: (id, name) => setEigene((e) => ({ ...e, [id]: name })), regel };
  return { lage: post && wohin.ziel !== 'erledigen' ? lage : undefined, namen };
}

export function NameInMappe({ x, lage }: { x: Dokument; lage: Namenslage }) {
  const [bisher, endung] = stammUndEndung(x.name);
  const vorschlag = lage.vorschlaege[x.id];
  const name = nameFuer(x, lage.vorschlaege, lage.eigene);
  if (lage.regel && lage.eigene[x.id] === undefined)
    return (
      <div className={`${s.zeile} ${s.darunter}`}>
        <p className="klein">{t('ablage.uebernehmen.name.regel', { register: registerName(lage.regel) })}</p>
        <Knopf groesse="klein" onClick={() => lage.setze(x.id, name)}>
          {t('ablage.uebernehmen.name.selbst')}
        </Knopf>
      </div>
    );
  const vorgeschlagen = !!vorschlag && name === vorschlag && name !== bisher;
  const hinweisId = `name-${x.id}`;
  return (
    <div className={s.zeile}>
      <Feld className={s.feld} beschriftung={t('ablage.uebernehmen.name.beschriftung')}>
        <input
          value={name}
          maxLength={180}
          placeholder={bisher}
          aria-describedby={vorgeschlagen ? hinweisId : undefined}
          onChange={(e) => lage.setze(x.id, e.target.value)}
        />
      </Feld>
      {endung && (
        <span className={`mono ${s.endung}`} aria-hidden="true">
          {endung}
        </span>
      )}
      <div className={s.darunter}>
        {vorgeschlagen && (
          <p className="klein leise" id={hinweisId}>
            {t('ablage.uebernehmen.name.vorschlag', { name: x.name })}
          </p>
        )}
        {name !== bisher && (
          <Knopf groesse="klein" onClick={() => lage.setze(x.id, bisher)}>
            {t('ablage.uebernehmen.name.behalten')}
          </Knopf>
        )}
        {vorschlag && name !== vorschlag && (
          <Knopf groesse="klein" className={s.knopf} onClick={() => lage.setze(x.id, vorschlag)}>
            {t('ablage.uebernehmen.name.nehmen', { name: vorschlag })}
          </Knopf>
        )}
      </div>
    </div>
  );
}
