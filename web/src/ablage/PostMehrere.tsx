import { useMemo, useState } from 'react';
import { feldLabel, typName } from '../../../shared/src/beschriftung';
import { darfErstellen, kannAusPost, type Mappentyp, type Wert, type Werte } from '../../../shared/src/model';
import { mappenApi, type Bezuege } from '../api/mappen';
import { werkbankApi } from '../api/werkbank';
import { Feld, FeldGruppe, HakenFeld, Knopf, Knopfleiste } from '../bausteine';
import { zieltypen } from './zieltypen';
import { useDaten } from '../daten';
import { t, tn } from '../sprache';
import { MappenWahl } from './MappeFormular';
import { gemeinsameFelder, ordneMehrereZu, POST_MEHRERE_HOECHSTENS, type PostMehrereErgebnis } from './post-mehrere';

/** Die Wege zum Server für das Zuordnen mehrerer Post (#1650). */
const api = {
  mappe: (id: string) => mappenApi.mappe(id),
  vorschlaege: (typId: string, e: { dokumente: string[] }) => werkbankApi.vorschlaege(typId, e),
  abgleich: (e: { dokumente: string[]; typ: string }) => mappenApi.abgleich(e),
  dokumentnamen: (dokumente: string[]) => mappenApi.dokumentnamen(dokumente),
  mappeAnlegen: (m: { typId: string; werte: Werte }) => mappenApi.mappeAnlegen(m),
  zuordnen: (postId: string, e: Parameters<typeof mappenApi.zuordnen>[1]) => mappenApi.zuordnen(postId, e),
};

/** Typen, in die Post gehen kann (#937) und in denen ich anlegen darf – mit Dokumentenregister für die Dokumente. */
function postZiele(typen: Mappentyp[]): Mappentyp[] {
  return typen.filter((x) => kannAusPost(x) && darfErstellen(x) && x.register.some((r) => r.art === 'dokumente'));
}

/**
 * Mehrere Post auf einmal zuordnen (#1650): Mappentyp wählen, dazu die Mappe, zu der alle gehören (ein Verweisfeld des
 * Typs, z. B. das Konto der Kontoauszüge). Je Post entsteht eine neue Mappe; die übrigen Felder füllt die Erkennung.
 */
export function PostMehrere({ ids, fertig }: { ids: string[]; fertig(e?: PostMehrereErgebnis): void }) {
  const d = useDaten();
  const ziele = useMemo(() => postZiele(d.typen), [d.typen]);
  const [typId, setTypId] = useState(ziele[0]?.id ?? '');
  const typ = ziele.find((x) => x.id === typId);
  const [fest, setFest] = useState<Werte>({});
  const [bekannt, setBekannt] = useState<Bezuege>({});
  const [benennen, setBenennen] = useState(true);
  const [laeuft, setLaeuft] = useState<number | null>(null);
  const post = d.typen.find((x) => x.system === 'post');
  const zuViele = ids.length > POST_MEHRERE_HOECHSTENS;

  async function los() {
    if (!typ || !post) return;
    setLaeuft(0);
    try {
      const r = await ordneMehrereZu(ids, { typ, fest, postTypId: post.id, benennen }, api, setLaeuft);
      await d.neuLaden();
      fertig(r);
    } finally {
      setLaeuft(null);
    }
  }

  return (
    <section className="exportdialog blatt" role="dialog" aria-label={t('ablage.postmehrere.titel', { anzahl: ids.length })}>
      <div className="blattkopf zeile-zwischen">
        <h2 className="h3">{t('ablage.postmehrere.titel', { anzahl: ids.length })}</h2>
        <Knopf onClick={() => fertig()} gesperrt={laeuft !== null && t('ablage.postmehrere.laeuft-noch')}>
          {t('ablage.postmehrere.schliessen')}
        </Knopf>
      </div>
      {zuViele ? (
        <div className="hinweis warn">
          <p>{t('ablage.postmehrere.hoechstens', { zahl: POST_MEHRERE_HOECHSTENS })}</p>
        </div>
      ) : !ziele.length ? (
        <div className="hinweis warn">
          <p>{t('ablage.postmehrere.kein-typ')}</p>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void los();
          }}>
          <div className="raster">
            <Feld beschriftung={t('ablage.postmehrere.mappentyp')} className="eigenschaft breit">
              <select
                value={typId}
                disabled={laeuft !== null}
                onChange={(e) => {
                  setTypId(e.target.value);
                  setFest({});
                }}>
                {ziele.map((x) => (
                  <option key={x.id} value={x.id}>
                    {typName(x)}
                  </option>
                ))}
              </select>
            </Feld>
            {typ && (
              <GemeinsameFelder
                typ={typ}
                fest={fest}
                setze={(k, v) => setFest((w) => ({ ...w, [k]: v }))}
                bekannt={bekannt}
                merke={(id, b) => setBekannt((x) => ({ ...x, [id]: b }))}
              />
            )}
            {typ && !typ.register.find((r) => r.art === 'dokumente')?.namensregel && (
              <HakenFeld
                className="eigenschaft breit"
                beschriftung={t('ablage.postmehrere.benennen')}
                hinweis={t('ablage.postmehrere.benennen-hinweis')}>
                <input type="checkbox" checked={benennen} disabled={laeuft !== null} onChange={(e) => setBenennen(e.target.checked)} />
              </HakenFeld>
            )}
          </div>
          {typ && (
            <p className="leise klein">
              {tn('ablage.postmehrere.so-geht-es', { anzahl: ids.length, typ: <strong>{typName(typ)}</strong> })}
            </p>
          )}
          {laeuft !== null && (
            <p className="klein" role="status">
              {t('ablage.postmehrere.fortschritt', { fertig: laeuft, anzahl: ids.length })}
            </p>
          )}
          <Knopfleiste>
            <Knopf onClick={() => fertig()} gesperrt={laeuft !== null && t('ablage.postmehrere.laeuft-noch')}>
              {t('ablage.postmehrere.abbrechen')}
            </Knopf>
            <Knopf
              art="haupt"
              type="submit"
              gesperrt={!typ && t('ablage.postmehrere.typ-waehlen')}
              laeuft={laeuft !== null}
              laeuftText={t('ablage.postmehrere.fortschritt', { fertig: laeuft ?? 0, anzahl: ids.length })}>
              {t('ablage.postmehrere.zuordnen', { anzahl: ids.length })}
            </Knopf>
          </Knopfleiste>
        </form>
      )}
    </section>
  );
}

/** Je Verweisfeld des Typs die Mappe, zu der alle gehören – leer lassen geht: Dann füllt die Erkennung das Feld. */
function GemeinsameFelder({
  typ,
  fest,
  setze,
  bekannt,
  merke,
}: {
  typ: Mappentyp;
  fest: Werte;
  setze(k: string, v: Wert): void;
  bekannt: Bezuege;
  merke(id: string, b: { titel: string; typId: string }): void;
}) {
  const d = useDaten();
  return (
    <>
      {gemeinsameFelder(typ).map((f) => {
        const ziele = zieltypen(d, f);
        if (!ziele.length) return null;
        const wert = fest[f.key];
        return (
          <FeldGruppe key={f.key} beschriftung={feldLabel(f)} hinweis={t('ablage.postmehrere.feld-hinweis')} className="eigenschaft breit">
            <MappenWahl
              id={`postmehrere-${f.key}`}
              ziel={ziele[0]}
              ziele={ziele.length > 1 ? ziele : undefined}
              mehrfach={!!f.mehrfach}
              wert={typeof wert === 'string' || Array.isArray(wert) ? (wert as string | string[]) : undefined}
              bekannt={bekannt}
              merke={merke}
              setze={(v) => setze(f.key, (v ?? null) as Wert)}
              feldName={feldLabel(f)}
              eingabeLabel={feldLabel(f)}
              sicht={`feld:${typ.id}:${f.key}`}
            />
          </FeldGruppe>
        );
      })}
    </>
  );
}
