import { useEffect } from 'react';
import type { EntdeckenStand } from '../../../shared/src/entdecken';
import { kennenlernText, type Kennenlernen } from '../../../shared/src/kennenlernen';
import { Durchgang, themenAus } from '../../../shared/src/kennenlernen-ablauf';
import { SEITE_THEMEN, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { kontoApi } from '../api/konto';
import { Knopf } from '../bausteine';
import { besuchSeiten } from '../entdecken/besuch';
import { ladeEntdecken, useEntdecken } from '../entdecken/stand';
import { t } from '../sprache';
import { danachVorbei, merke, oeffneKennenlernen, useKennenlernen } from './stand';
import { GestaltKlein } from './Szene';
import s from './Kennenlernen.module.css';

/** Der Rundgang, der auf der Ablage gleich von selbst käme. */
const wartenderRundgang = (stand: EntdeckenStand | null) =>
  stand?.starten ?? stand?.beimBesuch?.find((b) => b.seite === 'ablage' && !b.leise)?.schluessel ?? null;

/**
 * Öffnet das Kennenlernen einmal von selbst, beim ersten Besuch der Ablage (#2520), und hält solange die Rundgänge an:
 * Beides zugleich wäre zu viel. Nach dem Gespräch fragt Ablago erst, ob es herumführen darf ({@link RundgangFrage}).
 */
export function useKennenlernenBeimBesuch(o: { pfad: string; aus: boolean }): { haeltAn: boolean } {
  const x = useKennenlernen(o.aus);
  const { stand } = useEntdecken();
  const neu = !o.aus && x.gespraech?.stand.zustand === 'neu' && besuchSeiten(o.pfad)[0] === 'ablage';
  useEffect(() => {
    if (neu) oeffneKennenlernen();
  }, [neu]);
  const fragt = x.danach && !!wartenderRundgang(stand);
  return { haeltAn: !x.geladen || x.offen || neu || fragt };
}

/** „Soll ich dir kurz zeigen, wo alles ist?“ – nur direkt nach dem Gespräch und nur, wenn ein Rundgang aussteht. */
export function RundgangFrage({ pfad }: { pfad: string }) {
  const x = useKennenlernen(true);
  const { stand } = useEntdecken();
  const r = wartenderRundgang(stand);
  if (!x.danach || x.offen || !r || besuchSeiten(pfad)[0] !== 'ablage') return null;
  const beruflich = x.gespraech?.fragen.fuer === 'beruflich';
  const spaeter = async () => {
    // „Später“ beim Rundgang heißt: wieder bei der nächsten Anmeldung.
    await kontoApi.rundgangMerken(r, 'spaeter');
    await ladeEntdecken();
    danachVorbei();
  };
  return (
    <section className={s.blase} aria-label={t('entdecken.kennenlernen.assistent')}>
      <div>
        <GestaltKlein beruflich={beruflich} groesse={56} />
        <p role="status">{beruflich ? t('entdecken.kennenlernen.rundgang.beruflich') : t('entdecken.kennenlernen.rundgang')}</p>
      </div>
      <div className={s.wege}>
        <Knopf art="haupt" onClick={danachVorbei}>
          {t('entdecken.kennenlernen.rundgang.ja')}
        </Knopf>
        <Knopf onClick={spaeter}>{t('entdecken.kennenlernen.spaeter')}</Knopf>
      </div>
    </section>
  );
}

/** Ruhiges Angebot auf der Startseite, solange das Gespräch nicht zu Ende ist. Wer sich allein umsieht, bekommt keins. */
export function KennenlernenAngebot() {
  const x = useKennenlernen(true);
  if (!x.gespraech || x.offen) return null;
  const { fragen, stand } = x.gespraech;
  if (stand.zustand === 'fertig') return stand.still ? null : <NochEtwas fragen={fragen} stand={stand} />;
  if (stand.zustand !== 'pause') return null;
  const begonnen = !!stand.seite;
  const angebot = fragen.fuer === 'beruflich' ? t('entdecken.kennenlernen.angebot.beruflich') : t('entdecken.kennenlernen.angebot');
  return (
    <section className={s.angebot}>
      <div>
        <h2>{begonnen ? t('entdecken.kennenlernen.weitermachen') : angebot}</h2>
        <p>{begonnen ? t('entdecken.kennenlernen.weitermachen.text') : t('entdecken.kennenlernen.angebot.text')}</p>
      </div>
      <Knopf onClick={() => oeffneKennenlernen()}>
        {begonnen ? t('entdecken.kennenlernen.weitermachen.knopf') : t('entdecken.kennenlernen.angebot.knopf')}
      </Knopf>
    </section>
  );
}

/** Eingerichtet, aber es gibt noch Themen (#2522): „Magst du noch etwas erzählen?“, mit einem Tipp ausgeblendet. */
function NochEtwas({ fragen, stand }: { fragen: Kennenlernen; stand: KennenlernenStand }) {
  const d = new Durchgang(fragen, { ich: '', antworten: stand.antworten, andere: stand.andere, mehr: stand.mehr, weiter: stand.weiter });
  const offen = themenAus(d).filter((x) => !stand.themen?.includes(x.thema.schluessel));
  if (!offen.length) return null;
  const liste = new Intl.ListFormat(sprache()).format(offen.map((x) => kennenlernText(x.thema, 'titel', sprache())));
  const beruflich = fragen.fuer === 'beruflich';
  return (
    <section className={s.angebot}>
      <div>
        <h2>{beruflich ? t('entdecken.kennenlernen.nachtrag.beruflich') : t('entdecken.kennenlernen.nachtrag')}</h2>
        <p>{t('entdecken.kennenlernen.nachtrag.text', { liste })}</p>
      </div>
      <Knopf onClick={() => oeffneKennenlernen(SEITE_THEMEN)}>{t('entdecken.kennenlernen.nachtrag.knopf')}</Knopf>
      <Knopf onClick={() => merke({ still: true })}>{t('entdecken.kennenlernen.nachtrag.aus')}</Knopf>
    </section>
  );
}
