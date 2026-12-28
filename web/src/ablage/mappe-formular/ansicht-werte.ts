/**
 * Neue Mappe aus einer Ansicht (#2651): Werte, mit denen sie beginnt, und was ihr noch fehlt, um in der Ansicht zu
 * erscheinen. Was eindeutig ist, steht in shared/src/sichten/vorbelegung.ts.
 */
import { useEffect, useState } from 'react';
import { feldLabel, sichtName } from '../../../../shared/src/beschriftung';
import { istLeer, type Mappentyp, type Werte } from '../../../../shared/src/model';
import {
  beschreibeBedingung,
  fehltFuerSicht,
  heuteIn,
  sichtVorbelegung,
  vorbelegteVerweise,
  type Feldbedingung,
  type Sicht,
} from '../../../../shared/src/sichten';
import { zielErlaubt } from '../../../../shared/src/verweisziele';
import { mappenApi, type Bezuege } from '../../api/mappen';
import { useDaten } from '../../daten';
import { useKonto } from '../../konto';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';

/** Nur, was es noch gibt und die Person lesen darf: Eine gelöschte Mappe lässt das Feld leer. */
function nurVorhandene(typ: Mappentyp, werte: Werte, da: Bezuege): Werte {
  const aus = { ...werte };
  for (const [k, ids] of Object.entries(vorbelegteVerweise(typ, werte))) {
    const f = typ.felder.find((x) => x.key === k)!;
    const gut = ids.filter((id) => da[id] && zielErlaubt(f, da[id].typId));
    if (gut.length) aus[k] = f.mehrfach ? gut : gut[0];
    else delete aus[k];
  }
  return aus;
}

/** Was fehlt, in Worten: ein leeres Feld mit seinem Namen, sonst die Bedingung („Art ist Miete“). */
function fehltText(
  fehlt: Feldbedingung[],
  typ: Mappentyp,
  werte: Werte,
  titel: (id: string) => string,
  typName: (id: string) => string | undefined,
) {
  const texte = fehlt.map((b) => {
    const f = typ.felder.find((x) => x.key === b.feld);
    return f && b.op !== 'leer' && istLeer(werte[b.feld]) && f.typ !== 'janein'
      ? feldLabel(f)
      : beschreibeBedingung(b, [typ], titel, undefined, typName);
  });
  return [...new Set(texte)].join(', ');
}

/**
 * Startwerte aus der Ansicht; null, solange die vorbelegten Mappen noch geholt werden. `hinweis` sagt beim Ausfüllen,
 * welche Angabe fehlt ('' = die Mappe erscheint in der Ansicht).
 */
export function useAnsichtWerte(typ: Mappentyp, ansicht: Sicht | undefined) {
  const d = useDaten();
  const { ich } = useKonto();
  // Einmal beim Öffnen: Ändert sich die Ansicht währenddessen, bleibt das Formular, wie es ist.
  const [werte] = useState(() => (ansicht ? sichtVorbelegung(d.sichtenMitEintraegen(ansicht.id), ansicht.id, typ, lage()) : {}));
  const [ids] = useState(() => [...new Set(Object.values(vorbelegteVerweise(typ, werte)).flat())]);
  const [da, setDa] = useState<Bezuege | null>(ids.length ? null : {});
  function lage() {
    return { heute: heuteIn(), ich: ich.id, merkmale: d.zaehler.merkmale };
  }
  useEffect(() => {
    if (!ids.length) return;
    let aktuell = true;
    const fertig = (x: Bezuege) => aktuell && setDa(x);
    mappenApi.verweise(ids).then(
      (r) =>
        fertig(
          Object.fromEntries(
            Object.entries(r).flatMap(([id, v]) =>
              v.sichtbarkeit === 'sichtbar' ? [[id, { titel: v.titel ?? '', typId: v.typId ?? '' }]] : [],
            ),
          ),
        ),
      () => fertig({}),
    );
    return () => {
      aktuell = false;
    };
  }, [ids]);
  if (!da) return null;
  const hinweis = (jetzt: Werte, bekannt: Bezuege) => {
    if (!ansicht) return '';
    const kennt = (id: string) => bekannt[id] ?? da[id];
    const fehlt = fehltFuerSicht(d.sichtenMitEintraegen(ansicht.id), ansicht.id, typ, jetzt, {
      ...lage(),
      typVon: (id) => kennt(id)?.typId || undefined,
    });
    if (!fehlt.length) return '';
    const felder = fehltText(
      fehlt,
      typ,
      jetzt,
      (id) => (kennt(id) ? titelOder(kennt(id).titel) : d.person(id)),
      (id) => d.typ(id)?.name,
    );
    return t('ablage.mappeformular.nicht-in-ansicht', { ansicht: sichtName(ansicht), felder });
  };
  return { werte: nurVorhandene(typ, werte, da), hinweis };
}
