import { ABWEICHUNGEN_MAX, kannPflicht, OBEN_MAX } from '../../../shared/src/abweichungen';
import { feldLabel } from '../../../shared/src/beschriftung';
import type { Feld as FeldDef, Feldabweichung, Mappentyp } from '../../../shared/src/model';
import { Feld, FeldGruppe, HakenFeld, Knopf } from '../bausteine';
import { t } from '../sprache';
import { AnzeigeEditor } from './Anzeige';
import { SprachText } from './Beschriftung';

const plaetze = Array.from({ length: OBEN_MAX }, (_, i) => i + 1);

/**
 * „Je nach Mappe anders“ (#2655) am Feld im Typ-Editor: unter einer Bedingung ein anderer Name oder Hilfetext, ein Platz
 * oben, Pflicht oder gar nicht zu sehen. Die Bedingungen sind die von „Anzeigen, wenn …“; Listen, Suche und Export behalten den allgemeinen Namen.
 */
export function AbweichungenEditor({
  f,
  id,
  setze,
  alleFelder,
  typen,
}: {
  f: Pick<FeldDef, 'key' | 'label' | 'beschriftungen' | 'hilfe' | 'typ' | 'pflicht' | 'berechnetVon' | 'ausgeblendet' | 'abweichungen'>;
  id: (x: string) => string;
  setze(patch: { abweichungen?: Feldabweichung[] }): void;
  alleFelder: FeldDef[];
  typen: Mappentyp[];
}) {
  const liste = f.abweichungen ?? [];
  const speichere = (neu: Feldabweichung[]) => setze({ abweichungen: neu.length ? neu : undefined });
  const aendere = (i: number, patch: Partial<Feldabweichung>) => speichere(liste.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const voll = liste.length >= ABWEICHUNGEN_MAX && t('mappentypen.abweichung.hoechstens', { anzahl: ABWEICHUNGEN_MAX });
  return (
    <FeldGruppe
      beschriftung={t('mappentypen.abweichung.titel')}
      hinweis={t('mappentypen.abweichung.hilfe')}
      hilfe="mappentyp.abweichungen"
      className="abweichungen"
      anker="mappentyp.abweichungen">
      {liste.map((a, i) => (
        <div
          key={i}
          className="abweichung"
          role="group"
          aria-label={t('mappentypen.abweichung.eintrag', { nr: i + 1, feld: feldLabel(f) })}>
          <AnzeigeEditor
            regel={a.wenn}
            setze={(wenn) => aendere(i, { wenn: wenn ?? { modus: 'alle', bedingungen: [] } })}
            typ={{ felder: alleFelder }}
            eigene={[]}
            typen={typen}
            texte={{ titel: t('mappentypen.abweichung.wenn'), leer: t('mappentypen.abweichung.ohne-bedingung') }}
          />
          <div className="raster">
            <SprachText
              beschriftung={t('mappentypen.abweichung.name')}
              optional
              id={id(`abw-label-${i}`)}
              wert={a.label ?? ''}
              placeholder={feldLabel(f)}
              teil="label"
              beschriftungen={a.beschriftungen}
              setzeWert={(label) => aendere(i, { label: label || undefined })}
              setzeBeschriftungen={(b) => aendere(i, { beschriftungen: b as Feldabweichung['beschriftungen'] })}
            />
            <SprachText
              beschriftung={t('mappentypen.abweichung.hilfetext')}
              optional
              id={id(`abw-hilfe-${i}`)}
              wert={a.hilfe ?? ''}
              placeholder={f.hilfe}
              teil="hilfe"
              beschriftungen={a.beschriftungen}
              setzeWert={(hilfe) => aendere(i, { hilfe: hilfe || undefined })}
              setzeBeschriftungen={(b) => aendere(i, { beschriftungen: b as Feldabweichung['beschriftungen'] })}
            />
            <Feld beschriftung={t('mappentypen.abweichung.platz')} id={id(`abw-oben-${i}`)}>
              <select value={a.oben ?? ''} onChange={(e) => aendere(i, { oben: Number(e.target.value) || undefined })}>
                <option value="">{t('mappentypen.abweichung.platz-bleibt')}</option>
                {plaetze.map((n) => (
                  <option key={n} value={n}>
                    {t('mappentypen.abweichung.platz-oben', { nr: n })}
                  </option>
                ))}
              </select>
            </Feld>
          </div>
          {!f.pflicht && kannPflicht(f) && (
            <HakenFeld beschriftung={t('mappentypen.abweichung.pflicht')} id={id(`abw-pflicht-${i}`)}>
              <input type="checkbox" checked={!!a.pflicht} onChange={(e) => aendere(i, { pflicht: e.target.checked || undefined })} />
            </HakenFeld>
          )}
          <HakenFeld beschriftung={t('mappentypen.abweichung.verbergen')} id={id(`abw-verbergen-${i}`)}>
            <input type="checkbox" checked={!!a.verbergen} onChange={(e) => aendere(i, { verbergen: e.target.checked || undefined })} />
          </HakenFeld>
          <div className="knoepfe">
            <Knopf groesse="klein" onClick={() => speichere(liste.filter((_, j) => j !== i))}>
              {t('mappentypen.abweichung.entfernen')}
            </Knopf>
          </div>
        </div>
      ))}
      <div className="knoepfe">
        <Knopf groesse="klein" gesperrt={voll} onClick={() => speichere([...liste, { wenn: { modus: 'alle', bedingungen: [] } }])}>
          {t('mappentypen.abweichung.hinzu')}
        </Knopf>
      </div>
    </FeldGruppe>
  );
}
