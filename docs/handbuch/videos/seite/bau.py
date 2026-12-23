"""Baut die Videoseite für cdn.ablago.app (#2028): Deutsch unter /, Englisch unter /en/.

    python3 bau.py <zielordner> [version] [alte-zeiten.json] [englisch-ordner] [alte-zeiten-en.json]

Mit version (z. B. 0.355.0, die gerade erschienene) gibt es den Bereich „Neu in …“ für Videos mit dieser „seit“.

Texte aus ../videos.json, Dauer und Zeiten der Schritte aus <zielordner>/zeiten.json (nachbearbeiten.py).
Schreibt <zielordner>/seite/index.html und en/index.html; die Videos liegen schon in <zielordner>/seite/videos/.
Ist eine Aufnahme gescheitert, bleibt ihr altes Video auf dem Webspace liegen: Mit alte-zeiten.json (die zeiten.json der
bisherigen Seite) steht es weiter auf der Seite. Videos ganz ohne Aufnahme fehlen. Die zusammengeführten Zeiten
landen als seite/zeiten.json neben der Seite, für den nächsten Lauf.

Der englische Ordner kommt aus einer zweiten Aufnahme mit englischer Oberfläche (ABLAGO_SPRACHE=en); seine Videos
landen unter seite/en/videos/, seine Zeiten in seite/en/zeiten.json. Fehlt ein englisches Video, zeigt die englische
Seite das deutsche.
"""
import json, os, shutil, sys, html
HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = sys.argv[1] if len(sys.argv) > 1 else 'ausgabe'
ZIEL = os.path.join(WURZEL, 'seite')
VERSION = (sys.argv[2] if len(sys.argv) > 2 else '').lstrip('v')
ZEITEN = json.load(open(os.path.join(WURZEL, 'zeiten.json'), encoding='utf-8'))
ALT = sys.argv[3] if len(sys.argv) > 3 else ''
if ALT and os.path.exists(ALT):
    try:
        alt = json.load(open(ALT, encoding='utf-8'))
    except ValueError:
        alt = {}
    for vid, z in alt.items():
        if vid not in ZEITEN:
            print(f'{vid}: keine neue Aufnahme, das bisherige Video bleibt')
            ZEITEN[vid] = z
videos = [v for v in json.load(open(os.path.join(HIER, '..', 'videos.json'), encoding='utf-8')) if v['id'] in ZEITEN]


def zeiten_lesen(pfad):
    try:
        return json.load(open(pfad, encoding='utf-8'))
    except (OSError, ValueError):
        return {}


# Englische Aufnahmen: neue aus dem englischen Ordner, sonst die der bisherigen Seite.
WURZEL_EN = sys.argv[4] if len(sys.argv) > 4 else ''
ZEITEN_EN = zeiten_lesen(os.path.join(WURZEL_EN, 'zeiten.json')) if WURZEL_EN else {}
for vid, z in (zeiten_lesen(sys.argv[5]) if len(sys.argv) > 5 else {}).items():
    ZEITEN_EN.setdefault(vid, z)

T = {
 'de': dict(lang='de', title='Videos zu Ablago', desc='Kurze Videos zu den Funktionen von Ablago, ohne Tracking und ohne Cookies.', home='/',
   vorspann='Zum Zuschauen', h1='Ablago in kurzen Videos',
   unter='Jede Funktion in einer halben Minute bis ein paar Minuten gezeigt, mit erfundenen Beispieldaten. Die Videos entstehen bei jeder neuen Version automatisch neu und zeigen immer die aktuelle Oberfläche. Fehler entdeckt? Unter jedem Video kannst du ihn melden.',
   melden='Fehler im Video entdeckt?', melden_issue='Auf GitHub melden', melden_mail='per E-Mail',
   betreff='Fehler im Video: {titel}', mailtext='Hallo Thomas,\n\nim Video „{titel}“ ist mir bei {zeit} ein Fehler aufgefallen:\n\n\n\nSeite: {url}\n\nVielen Dank!',
   warum=[('Ohne Tracking','Die Videos liegen auf unserem eigenen Webspace in Deutschland. Kein YouTube, keine Cookies, keine Statistik.'),
          ('Ohne Cookie-Banner','Weil nichts von Google oder anderen Diensten geladen wird, gibt es nichts wegzuklicken: Das Video läuft sofort.'),
          ('Mit Handbuch','Unter jedem Video geht es im Handbuch weiter, mit allen Einzelheiten zu der Funktion.')],
   suche='Videos durchsuchen, z. B. Frist, Fahrzeug, Neue Post …', suche_l='Videos durchsuchen', bereich_l='Bereich', alle='Alle',
   stichw='Stichwörter', version='Deine Ablago-Version', version_ph='z. B. 0.290.14', v_hat='Was es in meiner Version gibt', v_neu='Was seit meiner Version neu ist',
   v_hilfe='Steht in Ablago unter Werkbank › Übersicht.', zuruecksetzen='Filter zurücksetzen',
   ein='Video', mehr='Videos', keins='Kein Video passt zu diesen Filtern.', abspielen='abspielen',
   weiter='Im Handbuch weiterlesen ›', laden='Video herunterladen (MP4)', zurueck='‹ Alle Videos', schritte='Schritte im Video', seit='Seit Version', aufg='aufgenommen mit', neu_in='Was in Version {v} neu war', neu_bereich='Neu in {v}', neu='Neu',
   footer='Videos: <a href="https://creativecommons.org/licenses/by/4.0/deed.de" rel="license">CC BY 4.0</a>, Ablago-Projekt. Du darfst die Videos gern teilen, zeigen und in eigenen Videos weiterverwenden, auch zugeschnitten oder übersetzt. Wir bitten nur um die Nennung „Ablago“ und einen Link auf <a href="https://ablago.app">ablago.app</a>. Wir freuen uns über jede Verwendung!'),
 'en': dict(lang='en', title='Ablago videos', desc='Short videos about the features of Ablago, without tracking and without cookies.', home='/en/',
   vorspann='Watch', h1='Ablago in short videos',
   unter='Each feature shown in half a minute to a few minutes, with made-up sample data. The videos are recorded again automatically with every new version and always show the current interface. Found a mistake? You can report it below each video.',
   warum=[('No tracking','The videos are stored on our own web space in Germany. No YouTube, no cookies, no statistics.'),
          ('No cookie banner','Nothing is loaded from Google or other services, so there is nothing to click away: the video plays right away.'),
          ('With the manual','Below each video, the manual continues with every detail of the feature.')],
   suche='Search videos, e.g. deadline, vehicle, new post …', suche_l='Search videos', bereich_l='Area', alle='All',
   stichw='Keywords', version='Your Ablago version', version_ph='e.g. 0.290.14', v_hat='What my version has', v_neu='What is new since my version',
   v_hilfe='Shown in Ablago under Workbench › Overview.', zuruecksetzen='Reset filters',
   ein='video', mehr='videos', keins='No video matches these filters.', abspielen='play',
   weiter='Continue in the manual ›', laden='Download video (MP4)', zurueck='‹ All videos', schritte='Steps in the video', seit='Since version', aufg='recorded with', neu_in='What was new in version {v}', neu_bereich='New in {v}', neu='New',
   melden='Found a mistake in the video?', melden_issue='Report it on GitHub', melden_mail='by email',
   betreff='Mistake in video: {titel}', mailtext='Hello Thomas,\n\nin the video "{titel}" I noticed a mistake at {zeit}:\n\n\n\nPage: {url}\n\nThank you!',
   footer='Videos: <a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>, Ablago project. You are welcome to share and show the videos and to use them in your own videos, also cut or translated. We only ask you to name “Ablago” and link to <a href="https://ablago.app">ablago.app</a>. We are happy about every use!'),
}

# Gemeinsamer Kopf und Fuß aller Ablago-Seiten; geschrieben von motom001/dms-website (werkzeuge/rahmen.py), dort ändern.
RAHMEN = os.path.join(HIER, 'rahmen')
CSS = open(os.path.join(RAHMEN, 'rahmen.css'), encoding='utf-8').read() + open(os.path.join(HIER, 'seite.css'), encoding='utf-8').read()
JS = open(os.path.join(HIER, 'seite.js'), encoding='utf-8').read()
e = html.escape

def daten(sp):
    out = []
    for v in videos:
        s = v[sp]; texte = s['schritte']
        englisch = sp == 'en' and v['id'] in ZEITEN_EN
        z = ZEITEN_EN[v['id']] if englisch else ZEITEN[v['id']]; zeiten = z['schritte']
        out.append(dict(id=v['id'], pfad='/en/videos/' if englisch else '/videos/', dauer=z['dauer'], seit=v['seit'], handbuch=v['handbuch'][sp],
                        titel=s['titel'], bereich=s['bereich'], kurz=s['kurz'], text=s['text'], stichwoerter=s['stichwoerter'],
                        schritte=[[t, x] for t, x in zip(zeiten, texte)]))
    return out

def rahmen(teil, sp):
    text = open(os.path.join(RAHMEN, f'{teil}.{sp}.html'), encoding='utf-8').read().rstrip()
    # Der Datenschutzhinweis der Webseite hat einen eigenen Abschnitt für die Videos.
    return (text.replace('{{DE}}', '/').replace('{{EN}}', '/en/').replace('{{ZUSATZ}}', f"<p>{T[sp]['footer']}</p>")
            .replace('datenschutz.html"', 'datenschutz.html#videos"').replace('privacy.html"', 'privacy.html#videos"'))

def seite(sp):
    t = T[sp]
    warum = ''.join(f'<div><b>{e(a)}</b>{e(b)}</div>' for a, b in t['warum'])
    texte = {k: t[k] for k in ('alle','ein','mehr','keins','abspielen','weiter','laden','zurueck','schritte','seit','neu_in','neu_bereich','neu','title','home','melden','melden_issue','melden_mail','betreff','mailtext')}
    texte['version'] = VERSION
    return f'''<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t['title'])}</title>
<meta name="description" content="{e(t['desc'])}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" hreflang="de" href="https://cdn.ablago.app/">
<link rel="alternate" hreflang="en" href="https://cdn.ablago.app/en/">
<style>{CSS}</style>
</head>
<body>
{rahmen('kopf', sp)}
<main>
  <div id="liste">
  <section class="kopf">
    <div class="innen">
      <p class="vorspann">{t['vorspann']}</p>
      <h1>{t['h1']}</h1>
      <p class="unter">{t['unter']}</p>
      <div class="warum">{warum}</div>
    </div>
  </section>
  <section>
    <div class="innen">
      <div class="suche">
        <input type="search" id="suche" placeholder="{t['suche']}" aria-label="{t['suche_l']}">
        <div class="chips" id="bereiche" role="group" aria-label="{t['bereich_l']}"></div>
      </div>
      <details class="filter" id="stichwort-filter">
        <summary>{t['stichw']} <span class="gewaehlt" id="gewaehlt"></span></summary>
        <div class="chips" id="stichwoerter" role="group" aria-label="{t['stichw']}"></div>
      </details>
      <details class="filter" id="versions-filter">
        <summary>{t['version']} <span class="gewaehlt" id="v-gewaehlt"></span></summary>
        <div class="version">
          <label>{t['version']} <input id="version" inputmode="decimal" placeholder="{t['version_ph']}" size="12"></label>
          <label><input type="radio" name="vmodus" value="hat" checked> {t['v_hat']}</label>
          <label><input type="radio" name="vmodus" value="neu"> {t['v_neu']}</label>
          <p class="leise">{t['v_hilfe']}</p>
        </div>
      </details>
      <p class="zahl"><span id="zahl" aria-live="polite"></span> <button type="button" class="leer" id="zuruecksetzen" hidden>{t['zuruecksetzen']}</button></p>
      <div class="raster" id="raster"></div>
    </div>
  </section>
  </div>
  <section id="detail" hidden><div class="innen" id="detail-innen"></div></section>
</main>
{rahmen('fuss', sp)}
<script id="daten" type="application/json">{json.dumps(daten(sp), ensure_ascii=False)}</script>
<script id="texte" type="application/json">{json.dumps(texte, ensure_ascii=False)}</script>
<script>{JS}</script>
</body>
</html>
'''

os.makedirs(os.path.join(ZIEL, 'en'), exist_ok=True)
for bild in ('favicon.svg', 'favicon.ico', 'apple-touch-icon.png'):
    shutil.copy(os.path.join(HIER, bild), os.path.join(ZIEL, bild))
# Source Sans 3 vom eigenen Server, wie auf ablago.app und help.ablago.app (#2416)
shutil.copytree(os.path.join(HIER, 'schriften'), os.path.join(ZIEL, 'schriften'), dirs_exist_ok=True)
open(os.path.join(ZIEL, 'index.html'), 'w', encoding='utf-8').write(seite('de'))
open(os.path.join(ZIEL, 'en', 'index.html'), 'w', encoding='utf-8').write(seite('en'))
json.dump(ZEITEN, open(os.path.join(ZIEL, 'zeiten.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for ordner in ('videos', 'loops'):  # loops: kurze Ausschnitte für die Startseite (#1914)
    if WURZEL_EN and os.path.isdir(os.path.join(WURZEL_EN, 'seite', ordner)):
        shutil.copytree(os.path.join(WURZEL_EN, 'seite', ordner), os.path.join(ZIEL, 'en', ordner), dirs_exist_ok=True)
if ZEITEN_EN:
    json.dump(ZEITEN_EN, open(os.path.join(ZIEL, 'en', 'zeiten.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'Videoseite gebaut: {len(videos)} Videos in {ZIEL}')
