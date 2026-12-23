import { feldLabel } from '../../../../shared/src/beschriftung';
import { istLeer } from '../../../../shared/src/model';
import { passendesAngebot } from '../../../../shared/src/paketangebot';
import { t } from '../../sprache';
import { ausRoh } from '../../werte';
import { PaketAngebotHinweis, usePaketangebote } from '../PaketAngebot';
import type { Kern } from './kern';

/** Ergänzung an der Mappe anbieten (#2403): am Brief in „Neue Post“, an der Mappe und nach „Aus Dokument ausfüllen“. */
export function ErgaenzungAnbieten({ z }: { z: Kern }) {
  const { typ, zuordnen, imFenster } = z.p;
  const liste = usePaketangebote(!z.nurLesen && !imFenster && !typ.system);
  const x = passendesAngebot(liste, {
    typId: typ.id,
    felder: typ.felder.filter((f) => !z.ausgeblendet.has(f.key)),
    leer: (f) => istLeer(ausRoh(f, z.roh[f.key])),
    neu: !!zuordnen,
    ausgefuellt: !!z.adMeldung,
  });
  if (!x) return null;
  const namen = x.felder.map((f) => feldLabel(f));
  const satz = x.aktion
    ? t('ablage.paketangebot.aktion', { aktion: x.aktion, paket: x.a.name })
    : t('ablage.paketangebot.codes', { feld: namen[0], paket: x.a.name });
  return <PaketAngebotHinweis key={x.a.paket} a={x.a} satz={satz} felder={namen} />;
}
