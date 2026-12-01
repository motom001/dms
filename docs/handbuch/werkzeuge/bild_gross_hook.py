"""
mkdocs-Hook: Bildschirmfotos scharf zeigen und groß ansehen.

Die Bildschirmfotos (bilder/…) entstehen mit Skalierung 125 % (aufnehmen.mjs, SCHAERFE = 1.25). Damit sie im
Handbuch nicht größer erscheinen als im Fenster, bekommt jedes Bild seine Pixelbreite geteilt durch SCHAERFE als `width` – auf
schmalen Bildschirmen schrumpft es weiter auf Textbreite. Ein Klick öffnet das Bild in voller Größe: Der Hook
legt um jedes Bild aus bilder/ einen Link auf dieselbe Datei. Keine Bibliothek, kein Skript – ein normaler
Link, der auch ohne JavaScript funktioniert. Die Offline-Hilfe hat keine Bilder und braucht den Hook nicht.

Bilder, die schon in einem Link stehen, bekommen keinen zweiten.
"""
import posixpath
import re
import struct

SCHAERFE = 1.25
TITEL = {'de': 'Groß ansehen', 'en': 'View full size'}

BILD = re.compile(r'<img\b[^>]*\bsrc="([^"]*bilder/[^"]+?\.png)(#[^"]*)?"[^>]*>')
LINK_AUF = re.compile(r'<a\b', re.I)
LINK_ZU = re.compile(r'</a>', re.I)

_pfade: dict[str, str] = {}


def on_files(files, **_):
    """Merkt sich je ausgelieferter Adresse (z. B. bilder/ablage.png) die Datei auf der Platte."""
    _pfade.clear()
    for f in files:
        if f.dest_uri.endswith('.png'):
            _pfade[f.dest_uri] = f.abs_src_path
    return files


def _breite(pfad: str | None) -> int | None:
    """Pixelbreite aus dem Kopf der PNG-Datei – ohne Bildbibliothek."""
    if not pfad:
        return None
    try:
        with open(pfad, 'rb') as d:
            kopf = d.read(24)
    except OSError:
        return None
    if len(kopf) < 24 or kopf[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>I', kopf[16:20])[0]


def _in_link(html: str, pos: int) -> bool:
    davor = html[:pos]
    auf = [m.start() for m in LINK_AUF.finditer(davor)]
    if not auf:
        return False
    return not LINK_ZU.search(davor, auf[-1])


def on_page_content(html, page, config, **_):
    titel = TITEL.get(config['theme']['language'], TITEL['de'])
    seite = posixpath.dirname(page.file.dest_uri)
    teile = []
    letzte = 0
    for m in BILD.finditer(html):
        src = m.group(1)
        img = m.group(0)
        if ' width=' not in img:
            breite = _breite(_pfade.get(posixpath.normpath(posixpath.join(seite, src))))
            if breite:
                img = img.replace('<img', f'<img width="{round(breite / SCHAERFE)}"', 1)
        teile.append(html[letzte:m.start()])
        if _in_link(html, m.start()):
            teile.append(img)
        else:
            teile.append(f'<a class="bild-gross" href="{src}" title="{titel}">{img}</a>')
        letzte = m.end()
    teile.append(html[letzte:])
    return ''.join(teile)
