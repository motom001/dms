#!/usr/bin/env python3
"""
Seite „Begriffe“ im Benutzerhandbuch (#276) aus docs/glossar.yml.

    python3 docs/handbuch/werkzeuge/glossar.py            # schreibt benutzer/docs/begriffe.md
    python3 docs/handbuch/werkzeuge/glossar.py --pruefen  # meldet Fehler im Glossar, schreibt nichts

Die Seite ist eingecheckt, damit das Handbuch auch lokal vollständig ist; die CI erzeugt sie vor dem Bauen neu.

Wörter aus Beruf und Alltag (#1917): Aus `andere_sagen` beider Glossare entsteht shared/src/andere-sagen.json – so
findet Ablago selbst (Assistent, Werkbank-Suche) unter „Wiedervorlage“ die Erinnerung. Ein Test in shared/test prüft,
dass die Datei zum Glossar passt.

Englisch (#730): docs/glossar.en.yml ordnet jedem deutschen Begriff Wort und Beschreibung auf Englisch zu;
daraus entsteht benutzer/docs-en/begriffe.md mit denselben Ankern wie die deutsche Seite. Fehlt ein Begriff
dort, steht er auf Englisch mit seiner deutschen Beschreibung. Offene Fragen und „nicht verwenden“ betreffen
die deutschen Wörter und stehen nur auf der deutschen Seite.
"""
import re, sys, unicodedata
from pathlib import Path

import yaml

WURZEL = Path(__file__).resolve().parents[3]
QUELLE = WURZEL / 'docs' / 'glossar.yml'
ZIEL = WURZEL / 'docs' / 'handbuch' / 'benutzer' / 'docs' / 'begriffe.md'
QUELLE_EN = WURZEL / 'docs' / 'glossar.en.yml'
ZIEL_EN = WURZEL / 'docs' / 'handbuch' / 'benutzer' / 'docs-en' / 'begriffe.md'
ZIEL_WOERTER = WURZEL / 'shared' / 'src' / 'andere-sagen.json'

BEREICHE = {
    'grundbegriffe': 'Grundbegriffe',
    'ablage': 'Arbeiten in der Ablage',
    'werkbank': 'Verwaltung (Werkbank)',
    'betrieb': 'Betrieb und Sicherheit',
}
EINSTEIGER = {
    'alltag': ('✓', 'Alltagswort'),
    'erklaeren': ('~', 'mit Erklärung'),
    'fachwort': ('✗', 'Fachwort'),
}
BEGEGNET = {'alle': 'alle', 'admin': 'Verwaltung', 'fortgeschritten': 'Fortgeschrittene'}


def datum(iso) -> str:
    j, m, t = str(iso).split('-')
    return f'{int(t)}.{int(m)}.{j}'


def anker(text: str) -> str:
    """Wie mkdocs: Kleinbuchstaben, Umlaute ohne Punkte (ü → u), Rest zu Bindestrichen."""
    t = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def lies() -> dict:
    return yaml.safe_load(QUELLE.read_text(encoding='utf-8'))


def offen(g: dict) -> list[dict]:
    return [k for k in g.get('konflikte', []) if not k.get('entschieden')]


def entschieden(g: dict) -> list[dict]:
    return [k for k in g.get('konflikte', []) if k.get('entschieden')]


def pruefe(g: dict) -> list[str]:
    fehler, namen = [], set()
    nummern = {k['nr'] for k in offen(g)}
    for b in g['begriffe']:
        n = b.get('begriff', '?')
        if n in namen:
            fehler.append(f'{n}: doppelt')
        namen.add(n)
        for feld in ('bereich', 'beschreibung', 'einsteiger', 'begegnet'):
            if not b.get(feld):
                fehler.append(f'{n}: „{feld}“ fehlt')
        if b.get('bereich') not in BEREICHE:
            fehler.append(f'{n}: unbekannter Bereich {b.get("bereich")}')
        if b.get('einsteiger') not in EINSTEIGER:
            fehler.append(f'{n}: unbekannte Einstufung {b.get("einsteiger")}')
        if b.get('begegnet') not in BEGEGNET:
            fehler.append(f'{n}: unbekanntes „begegnet“ {b.get("begegnet")}')
        for k in b.get('konflikt', []):
            if k not in nummern:
                fehler.append(f'{n}: offene Frage {k} gibt es nicht (oder sie ist schon entschieden)')
    for b in g['begriffe']:
        for v in b.get('verwandt', []):
            if v not in namen:
                fehler.append(f'{b["begriff"]}: verwandter Begriff „{v}“ steht nicht im Glossar')
    return fehler


def seite(g: dict) -> str:
    namen = {b['begriff'] for b in g['begriffe']}
    z = [
        '# Begriffe',
        '',
        '<!-- Erzeugt aus docs/glossar.yml mit docs/handbuch/werkzeuge/glossar.py – bitte dort ändern. -->',
        '',
        'Hier steht, was die Wörter in Ablago bedeuten. Oberfläche, Handbücher und Meldungen verwenden sie genau so.',
        '',
        'Hinter jedem Begriff steht, wie gut ihn jemand versteht, der zum ersten Mal mit einem DMS arbeitet:',
        '',
        '- **✓ Alltagswort**: versteht man sofort.',
        '- **~ mit Erklärung**: Die Oberfläche erklärt es kurz, zum Beispiel mit **?**.',
        '- **✗ Fachwort**: Dafür gibt es kein besseres Wort, oder es betrifft nur Fortgeschrittene.',
        '',
        'Außerdem steht dort, wer dem Begriff begegnet: alle, nur wer Ablago verwaltet (Verwaltung) oder nur Fortgeschrittene (Expertenmodus, Technik).',
        '',
    ]
    for schluessel, titel in BEREICHE.items():
        z += [f'## {titel}', '']
        for b in sorted((b for b in g['begriffe'] if b['bereich'] == schluessel), key=lambda b: b['begriff'].lower()):
            zeichen, wort = EINSTEIGER[b['einsteiger']]
            kopf = f'<a id="{anker(b["begriff"])}"></a>**{b["begriff"]}**'
            z.append(f'{kopf} · {zeichen} {wort} · {BEGEGNET[b["begegnet"]]}  ')
            text = b['beschreibung'].strip()
            if b.get('profile'):
                # Sprachprofile gibt es im Code noch nicht (#300) – deshalb als geplant kennzeichnen.
                text += ' Geplant: Je nach Sprachprofil soll es „' + '“ oder „'.join(b['profile'].values()) + '“ heißen.'
            if b.get('andere_sagen'):
                text += ' Andere sagen dazu: ' + ', '.join(b['andere_sagen']) + '.'
            z.append(text + ('  ' if b.get('verwandt') or b.get('konflikt') else ''))
            extra = []
            if b.get('verwandt'):
                extra.append('Siehe auch: ' + ', '.join(f'[{v}](#{anker(v)})' for v in b['verwandt'] if v in namen) + '.')
            if b.get('konflikt'):
                extra.append('Noch offen: ' + ', '.join(f'[Frage {k}](#offen-{k})' for k in b['konflikt']) + '.')
            if extra:
                z.append(' '.join(extra))
            z.append('')
    z += [
        '## Noch offen',
        '',
        'Manche Wörter stehen für mehr als eine Sache oder klingen zu ähnlich. Das wollen wir nach und nach klären. Bis dahin gelten die Begriffe oben.',
        '',
    ]
    for k in offen(g):
        z.append(f'<a id="offen-{k["nr"]}"></a>**{k["nr"]}. {k["titel"]}**  ')
        z.append(f'Vorschlag: {k["vorschlag"]}')
        z.append('')
    if entschieden(g):
        z += [
            '## Entschieden',
            '',
            'Diese Fragen sind geklärt. Die alten Wörter stehen unten unter „nicht verwenden“.',
            '',
        ]
        for k in entschieden(g):
            z.append(f'<a id="offen-{k["nr"]}"></a>**{k["nr"]}. {k["titel"]}** ({datum(k["entschieden"])})  ')
            z.append(k['entscheidung'])
            z.append('')
    z += [
        '## Für alle, die Texte schreiben',
        '',
        'Wer Oberfläche, Handbuch, Hilfetexte oder Release-Notizen schreibt, verwendet die Begriffe oben und nicht die Wörter in der Spalte „nicht verwenden“. Neue Begriffe kommen mit dem Release ins Glossar: [`docs/glossar.yml`](https://github.com/motom001/dms/blob/main/docs/glossar.yml).',
        '',
        '| Begriff | nicht verwenden | im Code |',
        '|---|---|---|',
    ]
    for b in sorted(g['begriffe'], key=lambda b: b['begriff'].lower()):
        if b.get('nicht_verwenden') or b.get('code'):
            nv = ', '.join(b.get('nicht_verwenden', [])) or '–'
            code = f'`{b["code"]}`' if b.get('code') else '–'
            z.append(f'| {b["begriff"]} | {nv} | {code} |')
    z += ['', f'*Stand: {g["stand"]}*' if isinstance(g.get('stand'), str) else '', '']
    return '\n'.join(z)


BEREICHE_EN = {'grundbegriffe': 'Basic terms', 'ablage': 'Working in the Library', 'werkbank': 'Administration (workbench)', 'betrieb': 'Operation and security'}
EINSTEIGER_EN = {'alltag': ('✓', 'everyday word'), 'erklaeren': ('~', 'with explanation'), 'fachwort': ('✗', 'technical term')}
BEGEGNET_EN = {'alle': 'everyone', 'admin': 'administration', 'fortgeschritten': 'advanced users'}


def seite_en(g: dict, en: dict) -> str:
    """Englische Seite „Terms“ (#730): englisches Wort, deutsches Wort der Oberfläche, Beschreibung."""
    uebersetzt = en.get('begriffe', {})
    wort = lambda n: (uebersetzt.get(n) or {}).get('begriff') or n
    namen = {b['begriff'] for b in g['begriffe']}
    z = [
        '# Terms',
        '',
        '<!-- Erzeugt aus docs/glossar.yml und docs/glossar.en.yml mit docs/handbuch/werkzeuge/glossar.py – bitte dort ändern. -->',
        '',
        'This page explains what the words in Ablago mean. Each term is followed by the German word in *italics* – that is how it appears in the German interface and on the screenshots in this manual.',
        '',
        'Each term also says how well someone understands it who is working with a DMS for the first time:',
        '',
        '- **✓ everyday word**: understood straight away.',
        '- **~ with explanation**: the interface explains it briefly, for example with **?**.',
        '- **✗ technical term**: there is no better word, or it only concerns advanced users.',
        '',
        'It also says who comes across the term: everyone, only whoever administers Ablago (administration) or only advanced users (expert mode, technology).',
        '',
    ]
    for schluessel, titel in BEREICHE_EN.items():
        z += [f'## {titel} {{#{anker(BEREICHE[schluessel])}}}', '']
        for b in sorted((b for b in g['begriffe'] if b['bereich'] == schluessel), key=lambda b: wort(b['begriff']).lower()):
            e = uebersetzt.get(b['begriff']) or {}
            zeichen, art = EINSTEIGER_EN[b['einsteiger']]
            kopf = f'<a id="{anker(b["begriff"])}"></a>**{wort(b["begriff"])}**'
            if wort(b['begriff']) != b['begriff']:
                kopf += f' (*{b["begriff"]}*)'
            z.append(f'{kopf} · {zeichen} {art} · {BEGEGNET_EN[b["begegnet"]]}  ')
            text = (e.get('beschreibung') or b['beschreibung']).strip()
            if not e.get('beschreibung'):
                text += ' *(Description in German only.)*'
            if e.get('andere_sagen'):
                text += ' Elsewhere also called: ' + ', '.join(e['andere_sagen']) + '.'
            z.append(text + ('  ' if b.get('verwandt') else ''))
            if b.get('verwandt'):
                z.append('See also: ' + ', '.join(f'[{wort(v)}](#{anker(v)})' for v in b['verwandt'] if v in namen) + '.')
            z.append('')
    z += [
        '## Open questions and words to avoid {#noch-offen}',
        '',
        'Which German words are still being discussed, which questions have been decided and which words the German texts avoid is listed on the [German page](../../begriffe/). It concerns the German wording.',
        '',
        f'*As of: {g["stand"]}*' if isinstance(g.get('stand'), str) else '',
        '',
    ]
    return '\n'.join(z)


def andere_sagen(g: dict, en: dict) -> str:
    """Wörter aus Beruf und Alltag je Sprache: Wort → Begriffe in dieser Sprache (#1917), sortiert."""
    def eintragen(ziel: dict, woerter, begriff: str):
        for w in woerter or []:
            ziel.setdefault(w, [])
            if begriff not in ziel[w]:
                ziel[w].append(begriff)
    de, englisch = {}, {}
    uebersetzt = (en or {}).get('begriffe', {})
    for b in g['begriffe']:
        eintragen(de, b.get('andere_sagen'), b['begriff'])
        e = uebersetzt.get(b['begriff']) or {}
        eintragen(englisch, e.get('andere_sagen'), e.get('begriff') or b['begriff'])
    ordnen = lambda d: {k: sorted(d[k]) for k in sorted(d, key=str.lower)}
    import json
    return json.dumps({'de': ordnen(de), 'en': ordnen(englisch)}, ensure_ascii=False, indent=2) + '\n'


def main():
    g = lies()
    fehler = pruefe(g)
    if fehler:
        print('Fehler im Glossar:', *fehler, sep='\n  ')
        sys.exit(1)
    if '--pruefen' in sys.argv:
        print(f'Glossar in Ordnung: {len(g["begriffe"])} Begriffe, {len(offen(g))} offene Fragen, {len(entschieden(g))} entschieden')
        return
    ZIEL.write_text(seite(g), encoding='utf-8')
    print(f'Geschrieben: {ZIEL.relative_to(WURZEL)}')
    if ZIEL_EN.parent.is_dir():
        en = yaml.safe_load(QUELLE_EN.read_text(encoding='utf-8')) if QUELLE_EN.is_file() else {}
        ZIEL_EN.write_text(seite_en(g, en or {}), encoding='utf-8')
        fehlt = [b['begriff'] for b in g['begriffe'] if b['begriff'] not in (en or {}).get('begriffe', {})]
        print(f'Geschrieben: {ZIEL_EN.relative_to(WURZEL)}' + (f' ({len(fehlt)} Begriffe ohne englische Beschreibung)' if fehlt else ''))
    en = yaml.safe_load(QUELLE_EN.read_text(encoding='utf-8')) if QUELLE_EN.is_file() else {}
    ZIEL_WOERTER.write_text(andere_sagen(g, en or {}), encoding='utf-8')
    print(f'Geschrieben: {ZIEL_WOERTER.relative_to(WURZEL)}')


if __name__ == '__main__':
    main()
