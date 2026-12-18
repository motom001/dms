#!/usr/bin/env python3
"""
Handbücher für die Offline-Hilfe im Image bauen (#219).

    python3 docs/handbuch/werkzeuge/offline.py <ziel>
    python3 docs/handbuch/werkzeuge/offline.py --mit-bildern <ziel>

Baut alle vier Handbücher ohne Screenshots nach <ziel>/<handbuch>/, ihre Übersetzungen (#730) nach
<ziel>/<handbuch>/<sprache>/ und die Startseiten nach <ziel>/index.html und <ziel>/<sprache>/index.html –
für die Auslieferung unter /hilfe/ im DMS. Arbeitet auf einer Kopie von
docs/, damit „Neu in dieser Version“ das Arbeitsverzeichnis nicht verändert. Prüft danach,
dass jeder lokale Verweis (/hilfe/…) auf eine vorhandene Seite zeigt.

Mit --mit-bildern (#2115) dieselbe Fassung mit den Bildschirmfotos – für das Release-Asset hilfe-mit-bildern.tar.gz,
das ein Admin in Ablago nachladen kann. Die Bilder müssen dafür schon so in den Handbüchern liegen wie für die
Online-Fassung (docs/handbuch/<handbuch>/docs/bilder/, Schritt „Handbücher bauen“ in handbuch.yml). Gleiche Dateien
werden zu harten Links, damit das Archiv jedes Bild nur einmal enthält. <ziel>/ablago-hilfe.json nennt die Version.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[3]
HANDBUECHER = ['benutzer', 'admin', 'installieren', 'entwickler']
# Weitere Sprachen (#730): je Handbuch mkdocs.<sprache>.offline.yml, Startseite start/<sprache>/index.html.
SPRACHEN = ['en']


# Kennzeichen der Fassung mit Bildern (#2115): Ablago liefert sie nur aus, wenn die Version passt.
KENNZEICHEN = 'ablago-hilfe.json'


def main():
    argumente = [a for a in sys.argv[1:] if a != '--mit-bildern']
    mit_bildern = '--mit-bildern' in sys.argv[1:]
    ziel = Path(argumente[0] if argumente else 'hilfe').resolve()
    version = json.loads((WURZEL / 'package.json').read_text())['version']
    m = re.match(r'^(\d+)\.(\d+)\.', version)
    ordner = f'v{m.group(1)}.{m.group(2)}' if m else 'aktuell'
    shutil.rmtree(ziel, ignore_errors=True)
    ziel.mkdir(parents=True)

    with tempfile.TemporaryDirectory() as tmp:
        kopie = Path(tmp)
        # Ohne Bilder bleibt jeder Ordner „bilder“ draußen; mit Bildern nur der Sammelordner docs/handbuch/bilder – die
        # Handbücher haben ihre Kopie schon unter <handbuch>/docs/bilder/.
        quelle = WURZEL / 'docs' / 'handbuch'

        def weglassen(ordner_: str, namen: list[str]) -> set[str]:
            raus = {'site', 'node_modules'}
            if not mit_bildern or Path(ordner_) == quelle:
                raus.add('bilder')
            return raus & set(namen)

        shutil.copytree(quelle, kopie / 'docs' / 'handbuch', ignore=weglassen)
        if mit_bildern:
            bilder_anhaengen(kopie / 'docs' / 'handbuch')
        shutil.copytree(WURZEL / 'docs' / 'releases', kopie / 'docs' / 'releases')
        shutil.copy(WURZEL / 'package.json', kopie / 'package.json')
        subprocess.run([sys.executable, str(kopie / 'docs/handbuch/werkzeuge/neu.py'), ordner], check=True)
        for h in HANDBUECHER:
            env = {**os.environ, 'ABLAGO_HILFE_HANDBUCH': h, 'ABLAGO_HILFE_VERSION': ordner, 'ABLAGO_HILFE_BILDER': '1' if mit_bildern else ''}
            # Erst Deutsch (räumt <ziel>/<handbuch>/ leer), dann jede Übersetzung in ihren Unterordner.
            fassungen = [('mkdocs.offline.yml', ziel / h)] + [(f'mkdocs.{s}.offline.yml', ziel / h / s) for s in SPRACHEN]
            for datei, aus in fassungen:
                if not (kopie / 'docs/handbuch' / h / datei).is_file():
                    continue
                subprocess.run(['mkdocs', 'build', '--strict', '--quiet', '-f', str(kopie / 'docs/handbuch' / h / datei), '-d', str(aus)], check=True, env=env)
                (aus / 'sitemap.xml').unlink(missing_ok=True)
                (aus / 'sitemap.xml.gz').unlink(missing_ok=True)
                schlanker(aus)

    # Startseiten: „aktuell“ gibt es offline nicht – die Handbücher liegen direkt unter /hilfe/<handbuch>/.
    for unter in [''] + [f'{s}/' for s in SPRACHEN]:
        quelle = WURZEL / 'docs/handbuch/start' / unter / 'index.html'
        if not quelle.is_file():
            continue
        start = quelle.read_text(encoding='utf-8')
        start = re.sub(rf'href="((?:\.\./)*)({"|".join(HANDBUECHER)})/aktuell/', r'href="\1\2/', start)
        start = start.replace('data-ordner="aktuell/"', 'data-ordner=""')
        (ziel / unter).mkdir(parents=True, exist_ok=True)
        (ziel / unter / 'index.html').write_text(start, encoding='utf-8')
    for f in (WURZEL / 'docs/handbuch/start').iterdir():  # Logo und Favicon der Startseite (#689), 404 und Suche (#841)
        if f.is_file() and f.name not in ('index.html', '404.html'):
            shutil.copy(f, ziel / f.name)
    # Seite „nicht gefunden“ (#841): Adressen ab /hilfe/, ohne „aktuell“ und ohne Umleitung alter Adressen; die Version
    # füllt „Kaputten Link melden“ vor. Ablago liefert sie für unbekannte Adressen unter /hilfe/ aus (server/src/oberflaeche/hilfe.ts).
    (ziel / '404.html').write_text(nicht_gefunden_offline((WURZEL / 'docs/handbuch/start/404.html').read_text(encoding='utf-8'), version), encoding='utf-8')

    if mit_bildern:
        gleiche = verlinke_gleiche(ziel)
        (ziel / KENNZEICHEN).write_text(json.dumps({'version': version, 'bilder': True}) + '\n', encoding='utf-8')
        print(f'Gleiche Dateien als harte Links: {gleiche}')

    fehler = pruefe(ziel)
    # Nichts von außen (#698): Die Hilfe im Programm lädt keine Schrift, kein Skript, kein Bild von fremden Diensten.
    sys.path.insert(0, str(Path(__file__).parent))
    import fremd
    fehler += fremd.pruefe([p for p in ziel.rglob('*') if p.suffix in ('.html', '.css')], offline=True)
    # Harte Links (--mit-bildern) nur einmal zählen.
    groesse = sum({p.stat().st_ino: p.stat().st_size for p in ziel.rglob('*') if p.is_file()}.values())
    print(f'Offline-Hilfe {ordner}{" mit Bildern" if mit_bildern else ""}: {sum(1 for _ in ziel.rglob("*.html"))} Seiten, {groesse / 1e6:.1f} MB')
    if fehler:
        print('\n'.join(f'::error title=Offline-Hilfe::{f}' for f in fehler[:50]))
        sys.exit(1)


def nicht_gefunden_offline(html: str, version: str) -> str:
    """Die Seite „nicht gefunden“ für /hilfe/ (#841): andere Wurzel, kein Ordner „aktuell“, Version für die Meldung."""
    for alt, neu in (('<base href="/">', '<base href="/hilfe/">'), ('data-ordner="aktuell/"', 'data-ordner=""'), ('data-version=""', f'data-version="{version}"')):
        if alt not in html:
            sys.exit(f'start/404.html: {alt} fehlt')
        html = html.replace(alt, neu, 1)
    return re.sub(rf'href="({"|".join(HANDBUECHER)})/aktuell/"', r'href="\1/"', html)


def bilder_anhaengen(handbuecher: Path):
    """Mit Bildern (#2115): Die Offline-Hooks bekommen den Hook für scharfe, große Bilder dazu – wie online, als letzten."""
    fehlt = [h for h in HANDBUECHER if not (handbuecher / h / 'docs' / 'bilder').is_dir()]
    if fehlt:
        sys.exit(f'--mit-bildern: keine Bilder unter docs/handbuch/<handbuch>/docs/bilder/ für {", ".join(fehlt)}')
    for datei in handbuecher.glob('*/mkdocs*.offline.yml'):
        text = datei.read_text(encoding='utf-8')
        if not text.rstrip().endswith('_hook.py'):
            sys.exit(f'{datei.name}: die Liste „hooks“ muss am Ende stehen')
        datei.write_text(text.rstrip() + '\n  - ../werkzeuge/bild_gross_hook.py\n', encoding='utf-8')


def verlinke_gleiche(ziel: Path) -> int:
    """Gleiche Dateien (dieselben Bilder in Benutzer- und Administratorhandbuch …) als harte Links: tar packt sie einmal."""
    import hashlib
    erste: dict[tuple[int, str], Path] = {}
    gleiche = 0
    for p in sorted(ziel.rglob('*')):
        if not p.is_file() or p.is_symlink():
            continue
        schluessel = (p.stat().st_size, hashlib.sha256(p.read_bytes()).hexdigest())
        if schluessel in erste:
            p.unlink()
            os.link(erste[schluessel], p)
            gleiche += 1
        else:
            erste[schluessel] = p
    return gleiche


def schlanker(ordner: Path):
    """Was offline niemand braucht: Quellkarten, Mermaid-Quellen der Grafiken (#1399) und Suchsprachen außer Deutsch."""
    for p in [*ordner.rglob('*.map'), *ordner.rglob('*.mmd')]:
        p.unlink()
    lunr = ordner / 'assets' / 'javascripts' / 'lunr'
    behalten = {'lunr.de.min.js', 'lunr.stemmer.support.min.js', 'lunr.multi.min.js'}
    for p in lunr.rglob('*.js'):
        if p.name not in behalten:
            p.unlink()


def pruefe(ziel: Path) -> list[str]:
    """Jeder Verweis auf /hilfe/… zeigt auf eine vorhandene Datei oder Seite."""
    fehler = set()
    for html in ziel.rglob('*.html'):
        for pfad in re.findall(r'(?:href|src)="(/hilfe/[^"#?]*)', html.read_text(encoding='utf-8')):
            p = ziel / pfad[len('/hilfe/'):]
            if not (p.is_file() or (p / 'index.html').is_file()):
                fehler.add(f'{html.relative_to(ziel)}: {pfad} fehlt')
    return sorted(fehler)


if __name__ == '__main__':
    main()
