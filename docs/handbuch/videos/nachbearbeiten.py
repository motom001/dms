"""Kürzt die Wartezeiten aus den Rohvideos und macht MP4 und Vorschaubild (#2028).

    python3 nachbearbeiten.py <zielordner>

Liest <zielordner>/roh/<id>.webm und <id>.json (aus aufnehmen.mjs) und schreibt <zielordner>/seite/videos/<id>.mp4,
<id>.jpg, <id>.gif und <zielordner>/zeiten.json mit Dauer und Startzeit jedes Schritts nach dem Kürzen.

Gekürzt wird, wo sich das Bild länger als WARTEN Sekunden nicht ändert (Laden, Installieren): davon bleiben
BLEIBT Sekunden stehen. Kürzere Pausen zum Lesen bleiben unangetastet, und nach jedem neuen Schritt bleibt
mindestens LESEN Sekunden lang alles stehen, damit man den Text im Schrittbalken lesen kann.

Das GIF ist eine leichte, stumme Vorschau in 800 Pixeln Breite und anderthalbfacher Geschwindigkeit. Die README zeigt
sie für „Neue Post ablegen“ (GitHub spielt kein MP4 von fremden Servern ab); so bleibt sie mit jedem Lauf aktuell.

Steht bei einem Video in videos.json `loop`, entsteht daraus ein kurzer, stummer Loop für die Startseite (#1914):
<zielordner>/seite/loops/<id>.webm und <id>.jpg als Standbild. `loop` nennt die Schritte, die darin vorkommen.
"""
import json
import os
import re
import subprocess
import sys

WARTEN = 6.0
BLEIBT = 3.0
LESEN = 4.5

# Loops für die Startseite: höchstens so lang (Sekunden) und so groß (Bytes); längere Ausschnitte laufen schneller.
LOOP_DAUER = 8.0
LOOP_GROESSE = 1_000_000
# Der Schrittbalken aus hilfe.mjs (48 Punkte bei 125 % Skalierung) fehlt im Loop, und damit die Zeit zum Lesen seines Texts.
LOOP_BALKEN = 60
LOOP_VORLAUF = 1.0

ziel = sys.argv[1] if len(sys.argv) > 1 else 'ausgabe'
roh = os.path.join(ziel, 'roh')
aus = os.path.join(ziel, 'seite', 'videos')
os.makedirs(aus, exist_ok=True)


def dauer(datei):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', datei],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def stillstand(datei):
    """Abschnitte [von, bis], in denen sich das Bild nicht ändert."""
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', datei, '-vf', f'freezedetect=n=0.002:d={WARTEN}', '-an', '-f', 'null', '-'],
                       capture_output=True, text=True)
    von = [float(x) for x in re.findall(r'freeze_start: ([\d.]+)', r.stderr)]
    bis = [float(x) for x in re.findall(r'freeze_end: ([\d.]+)', r.stderr)]
    ende = dauer(datei)
    return [(a, bis[i] if i < len(bis) else ende) for i, a in enumerate(von)]


def neu(t, schnitte):
    """Zeit t im gekürzten Video."""
    weg = 0.0
    for a, b in schnitte:
        if t >= b:
            weg += b - a
        elif t > a:
            return a - weg
    return t - weg


def loop(mp4, ziel, schritte, zeiten, laenge):
    """Schneidet die genannten Schritte (ab 1) aus dem fertigen Video zu einem Loop, dazu ein Standbild vom Ende."""
    teile = []
    for n in schritte:
        ende = zeiten[n] if n < len(zeiten) else laenge
        teile.append((min(zeiten[n - 1] + LOOP_VORLAUF, ende), ende))
    tempo = max(1.0, sum(b - a for a, b in teile) / LOOP_DAUER)
    auswahl = '+'.join(f'between(t,{a:.2f},{b:.2f})' for a, b in teile)
    filter_ = (f"select='{auswahl}',setpts=N/FRAME_RATE/TB/{tempo:.3f},fps=24,"
               f'crop=iw:ih-{LOOP_BALKEN}:0:{LOOP_BALKEN},scale=1280:-2:flags=lanczos')
    # Bildschirminhalte sind meist weit unter der Grenze; ist eine Aufnahme unruhiger, wird sie etwas stärker verdichtet.
    for crf in (32, 38, 44, 50):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp4, '-vf', filter_, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0',
                        '-crf', str(crf), '-row-mt', '1', '-cpu-used', '2', '-pix_fmt', 'yuv420p', ziel + '.webm'], check=True)
        if os.path.getsize(ziel + '.webm') <= LOOP_GROESSE:
            break
    else:
        # Die Videos sollen trotzdem fertig werden; auf dem Webspace bleibt dann der bisherige Loop.
        print(f'::warning title=Loop::{os.path.basename(ziel)} ist größer als {LOOP_GROESSE} Bytes – weniger Schritte in „loop“ (videos.json)')
        os.remove(ziel + '.webm')
        return
    d = dauer(ziel + '.webm')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, d - 0.5):.2f}', '-i', ziel + '.webm', '-frames:v', '1',
                    '-q:v', '4', ziel + '.jpg'], check=True)
    print(f'  Loop aus Schritt {", ".join(map(str, schritte))}: {d:.1f} s, Tempo {tempo:.1f}, {os.path.getsize(ziel + ".webm") // 1000} KB')


loops = {v['id']: v['loop'] for v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'videos.json'), encoding='utf-8'))
         if 'loop' in v}
zeiten = {}
for name in sorted(os.listdir(roh)):
    if not name.endswith('.webm'):
        continue
    vid = name[:-5]
    if not os.path.exists(os.path.join(roh, vid + '.json')):
        continue  # abgebrochene Aufnahme
    quelle = os.path.join(roh, name)
    marken = json.load(open(os.path.join(roh, vid + '.json')))['schritte']
    schnitte = []
    for a, b in stillstand(quelle):
        a += BLEIBT
        # Nicht in die Lesezeit eines Schritts schneiden, der in diesem Stillstand beginnt.
        for t in marken:
            if a - LESEN < t < b:
                a = max(a, t + LESEN)
        if b - a > 0.5:
            schnitte.append((a, b))
    auswahl = '*'.join(f'not(between(t,{a:.2f},{b:.2f}))' for a, b in schnitte) or '1'
    mp4 = os.path.join(aus, vid + '.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', quelle, '-vf', f"select='{auswahl}',setpts=N/FRAME_RATE/TB",
                    '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4],
                   check=True)
    schritte = [round(neu(t, schnitte), 1) for t in marken]
    d = dauer(mp4)
    # Vorschaubild: kurz nach Beginn des dritten Schritts (dort ist meist schon etwas zu sehen).
    bild_bei = min(d - 0.5, (schritte[2] if len(schritte) > 2 else d / 3) + 2.0)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{bild_bei:.2f}', '-i', mp4, '-frames:v', '1', '-vf', 'scale=960:-2',
                    '-q:v', '4', os.path.join(aus, vid + '.jpg')], check=True)
    # Wenige Farben ohne Dithering: Bildschirminhalte bleiben scharf, die Datei klein (rund 3 MB für eine halbe Minute).
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp4, '-vf',
                    'setpts=PTS/1.5,fps=8,scale=800:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];'
                    '[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', os.path.join(aus, vid + '.gif')], check=True)
    zeiten[vid] = {'dauer': round(d), 'schritte': schritte}
    if vid in loops:
        os.makedirs(os.path.join(ziel, 'seite', 'loops'), exist_ok=True)
        loop(mp4, os.path.join(ziel, 'seite', 'loops', vid), loops[vid], schritte, d)
    print(f'{vid}: {dauer(quelle):.0f} s → {d:.0f} s, {len(schnitte)} Wartezeiten gekürzt')

json.dump(zeiten, open(os.path.join(ziel, 'zeiten.json'), 'w'), indent=1)
