/**
 * Was Ablago darf (#1562): lesen alle, die verwalten (Karte in der Übersicht); ändern nur „Gesamte Verwaltung“
 * (verwaltungsbereiche.ts). Erhöhen nur mit frischer Anmeldung, dazu Journal und Mail an alle mit Verwaltungsrecht.
 */
import { t } from '../sprache/sprache';
import { darfStand, setzeDarf } from '../pakete/index';
import { gehaeufteFehler } from '../pakete';
import { Fachfehler } from '../grundlagen/fehler';
import { istNachholArt } from '../../../shared/src/nachholen';
import type { Darf, PaketStufe } from '../../../shared/src/darf';
import {
  EMPFOHLENE_PAKETE,
  fehlendeTeile,
  istBeschaedigt,
  hatSchnittstelle,
  type InstalliertesPaket,
  type PaketAngehalten,
} from '../../../shared/src/pakete';
import type { Dienst } from '../dienst/dienst';
import { ich, ok, verlangeFrisch } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { holeNach, nachholbar } from './nachholen';

const antwort = (d: Darf) => `${t(`werkbank.darf.pakete.${d.pakete}`)} · ${t(`werkbank.darf.selbst.${d.selbst}`)}`;

export function darfRouten(k: RoutenKontext): Route[] {
  const { dienst, konten, wer, x } = k;
  const pakete = () => dienst.kern.repo.listePakete();
  const nachholen = { dienst, pakete: k.pakete, texterkennung: x.texterkennung };
  return [
    {
      methode: 'GET',
      pfad: '/api/werkbank/darf',
      zugang: 'admin',
      handler: async () => ok(await darfStand(dienst.kern.einstellungen)),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/darf',
      zugang: 'admin',
      handler: async (a) =>
        ok(
          await setzeDarf(dienst.kern.einstellungen, a.body, {
            pakete,
            einrichtungOffen: async () => !!x.einrichtung && (await x.einrichtung.stand()).offen,
            frisch: () => verlangeFrisch(konten, a, 'rechte'),
            // Senken (#1563): Pakete über der neuen Grenze anhalten, nach der Liste im Dialog.
            ...(x.pakete
              ? {
                  anhalten: async (betroffen: Array<{ id: string; stufe: PaketStufe }>) => {
                    for (const b of betroffen) await x.pakete!.halteAn(b.id, ich(a), 'darf', b.stufe);
                    return betroffen.map((b) => b.id);
                  },
                }
              : {}),
            // Nach außen (#1564): eingeschaltete Automatisierungen mit Karten nach außen stehen beim Senken in der Liste.
            ...(x.automatisierungen ? { nachAussen: async () => (await x.automatisierungen!.mitNachAussen()).filter((y) => y.aktiv) } : {}),
            // „Alles erledigen“ (#1568): vorher nennen, was dann direkt ändert.
            direkt: (neu) => wasDirektAendert(dienst, neu),
            von: ich(a).email,
            mail: async (alt, neu) => {
              const von = ich(a).name || ich(a).email;
              await dienst.mailAnVerwaltende(
                'uebersicht',
                () => t('werkbank.darf.mail.betreff'),
                () => t('werkbank.darf.mail.text', { von, vorher: antwort(alt), nachher: antwort(neu) }),
              );
            },
          }),
        ),
    },
    // Nachholen (#2487): was Ablago mit der geltenden Antwort gleich erledigen könnte; je Punkt ein Aufruf nach dem Klick.
    { methode: 'GET', pfad: '/api/werkbank/darf/nachholen', zugang: 'admin', handler: async () => ok(await nachholbar(nachholen)) },
    {
      methode: 'POST',
      pfad: '/api/werkbank/darf/nachholen/:art',
      zugang: 'admin',
      handler: async (a) => {
        if (!istNachholArt(a.params.art)) throw new Fachfehler(404, t('werkbank.darf.fehler.wert'));
        return ok(await holeNach(nachholen, a.params.art, wer(a)));
      },
    },
  ];
}

const GESEHEN = 'darf_hinweis_gesehen';

/**
 * Für die Übersicht der Werkbank: der Stand (Karte „Was Ablago darf“), ob der einmalige Hinweis nach dem Update noch
 * steht (#1562), ob die Installation von einer älteren Version kommt (#1511: nur dann Umstiegs-Hinweise) und welche
 * empfohlenen Pakete fehlen (#1511: installierte verschwinden aus der Liste; Texterkennung: jedes Paket dafür).
 */
export async function darfUebersicht(dienst: Dienst) {
  const darf = await darfStand(dienst.kern.einstellungen);
  const gesehen = !!(await dienst.kern.einstellungen?.lies(GESEHEN));
  const alle = await dienst.kern.repo.listePakete();
  const ids = new Set(alle.map((p) => p.id));
  const texterkennung = !!(await dienst.volltexte.texterkennungPaket());
  return {
    darf,
    darfNeu: darf.herkunft === 'update' && !gesehen,
    umstieg: darf.herkunft === 'update',
    empfohlenFehlt: EMPFOHLENE_PAKETE.filter((id) => (id === 'texterkennung' ? !texterkennung : !ids.has(id))),
    // Beschädigte Pakete (#1551): eigene Mappentypen fehlen.
    beschaedigt: await beschaedigtePakete(dienst, alle),
    // Angehaltene Pakete (#1563) mit dem Grund in Worten – unter „Hinweise“ in der Übersicht.
    angehalten: alle.flatMap((p) => (p.angehalten ? [{ id: p.id, name: p.name, grund: angehaltenGrund(p.name, p.angehalten) }] : [])),
    // Gehäufte Fehler (#1314): ein Hinweis je Paket, „Zur Kenntnis nehmen“ blendet ihn aus, bis sie sich erneut häufen.
    fehlerGehaeuft: await paketeMitFehlern(dienst, alle),
  };
}

/** Pakete, bei denen sich Fehler häufen (#1314), mit Name, Art und Zahlen. */
async function paketeMitFehlern(dienst: Dienst, alle: InstalliertesPaket[]) {
  const g = await gehaeufteFehler(dienst.kern.repo);
  return alle.flatMap((p) => {
    const f = g.get(p.id);
    return f ? [{ id: p.id, name: p.name, ...f }] : [];
  });
}

/** Pakete, denen ein eigener Mappentyp fehlt (#1551); eine gelöschte Ansicht zählt nicht (#2643). */
async function beschaedigtePakete(dienst: Dienst, alle: InstalliertesPaket[]) {
  const typIds = new Set((await dienst.mappentypen.listeTypen()).map((x) => x.id));
  const sichtIds = new Set((await dienst.sichtenVerwaltung.listeSichten()).map((x) => x.id));
  return alle.flatMap((p) => (istBeschaedigt(fehlendeTeile(p, typIds, sichtIds)) ? [{ id: p.id, name: p.name }] : []));
}

/** Warum ein Paket angehalten ist, in Worten (#1563). */
const angehaltenGrund = (name: string, a: PaketAngehalten) =>
  a.grund === 'darf' && a.stufe ? t(`werkbank.darf.grund.${a.stufe}`, { name }) : t('werkbank.darf.angehalten.hand', { name });

/** „Zur Kenntnis nehmen“ am Hinweis „Neu: Was Ablago darf“ – danach steht er nicht mehr da. */
export async function darfHinweisGesehen(dienst: Dienst, von: string) {
  await dienst.kern.einstellungen?.schreibe(GESEHEN, { von, am: new Date().toISOString() });
}

/**
 * Was bei „Alles erledigen, ich prüfe danach“ direkt ändert (#1568), in Worten: Ablago selbst (mit den Mappentypen, die
 * ausgenommen sind) und Pakete, deren Erkennung dann direkt übernommen wird. Automatisierungen mit gedeuteten Ergebnissen
 * gibt es noch nicht (Leistungen in Automatisierungen kommen mit #1571).
 */
async function wasDirektAendert(dienst: Dienst, neu: Darf): Promise<string[]> {
  const folgt = await dienst.mappentypen.zuordnenFolgt();
  const aus = (await dienst.kern.repo.listeTypen()).filter((x) => !x.system && !x.archiv && !folgt(x.id)).map((x) => `„${x.name}“`);
  const pakete = (await dienst.kern.repo.listePakete()).filter(
    (p) => !p.angehalten && (hatSchnittstelle(p.laeufer, 'dms:erkennen') || hatSchnittstelle(p.laeufer, 'dms:klassifizieren')),
  );
  return [
    aus.length ? t('werkbank.darf.direkt.ablago-ausser', { typen: aus.join(', ') }) : t('werkbank.darf.direkt.ablago'),
    ...pakete.map((p) => t('werkbank.darf.direkt.paket', { name: p.name })),
    // Fehlende Pakete selbst holen (#2389) – auch über das Internet.
    ...(neu.pakete === 'keine' ? [] : [t(`werkbank.darf.selbst.alles.pakete.${neu.pakete}`)]),
  ];
}
