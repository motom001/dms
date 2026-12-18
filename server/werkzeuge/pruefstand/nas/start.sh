#!/bin/sh
# Prüfstand Erkennung auf dem eigenen Rechner oder NAS: je Lauf eine frische Ablago, danach ein Bericht. Siehe README.md.
#
#   ./start.sh                                  # Läufe „messen“ (ohne KI) und „ki-assistent“ (mit KI aus ki.env)
#   HOECHSTENS=50 ./start.sh                    # nur die ersten 50 Dokumente je Lauf
#   LAEUFE="ki-assistent" ./start.sh            # nur mit KI
#   ABLAGO_VERSION=0.354.0 ./start.sh           # Ablago in dieser Version (Image dms-komplett:<Version>)
#   SATZ=~/src/dms-grundlagen ./start.sh        # Demo-Satz aus einem lokalen Klon statt frisch von GitHub
#   OLLAMA_MODELL=granite4.1:3b ./start.sh      # KI-Assistent mit Ollama im eigenen Container (ohne ki.env)
#
# Der API-Schlüssel kommt am besten nur beim Aufruf mit (read -rs KI_SCHLUESSEL; export KI_SCHLUESSEL) und steht dann
# in keiner Datei. Die Ablago des Laufs (und mit ihr der Schlüssel in ihren Einstellungen) wird danach gelöscht.
set -eu
cd "$(dirname "$0")"
LAEUFE="${LAEUFE:-messen ki-assistent}"
STEMPEL=$(date +%Y-%m-%dT%H%M)
[ -n "${ABLAGO_VERSION:-}" ] && ABLAGO_IMAGE="${ABLAGO_IMAGE:-ghcr.io/motom001/dms-komplett:${ABLAGO_VERSION#v}}"
export STEMPEL HOECHSTENS="${HOECHSTENS:-}" ABLAGO_IMAGE="${ABLAGO_IMAGE:-ghcr.io/motom001/dms-komplett:latest}"
mkdir -p "ergebnis/$STEMPEL"
[ -f ki.env ] || touch ki.env
chmod 600 ki.env

# Weitergereicht an den Prüfstand, nur wenn gesetzt (überschreibt ki.env): Schlüssel aus der Umgebung des Aufrufs.
ext=
for v in KI_SCHLUESSEL ANTHROPIC_API_KEY; do
  eval "gesetzt=\${$v:-}"
  [ -n "$gesetzt" ] && ext="$ext -e $v"
done
# Ollama im eigenen Container: Anbieter, Adresse und Modell stehen damit fest, ein Schlüssel ist nicht nötig.
if [ -n "${OLLAMA_MODELL:-}" ]; then
  export KI_ANBIETER=openai KI_DIENST=http://ollama:11434/v1 KI_MODELL="$OLLAMA_MODELL" KI_KOSTENLOS=ja
  ext="$ext -e KI_ANBIETER -e KI_DIENST -e KI_MODELL -e KI_KOSTENLOS"
fi
case " $LAEUFE " in *ki-assistent*|*claude*|*dienst*)
  if [ -z "${OLLAMA_MODELL:-}" ] && ! grep -q '^KI_MODELL=..*' ki.env; then
    echo "Für den Lauf mit KI fehlt das Modell: Vorlage kopieren (cp ki.env.beispiel ki.env) oder OLLAMA_MODELL=… setzen" >&2
    exit 1
  fi
  if grep -q '^KI_SCHLUESSEL=..*' ki.env; then
    echo "Hinweis: Der Schlüssel steht in ki.env. Besser dort leer lassen und beim Aufruf mitgeben (siehe README.md)." >&2
  fi ;;
esac

# Satz aus einem lokalen Klon (Wurzel von dms-grundlagen, mit .git): nur lesend eingebunden.
satz=
if [ -n "${SATZ:-}" ]; then
  [ -d "$SATZ/demodaten" ] || { echo "SATZ=$SATZ: kein Klon von dms-grundlagen (Ordner demodaten fehlt)" >&2; exit 1; }
  satz="-v $(cd "$SATZ" && pwd):/satz:ro"
fi

aufraeumen() { docker compose --profile ollama down -v --remove-orphans >/dev/null 2>&1 || true; }
trap aufraeumen EXIT INT TERM

echo "Ablago-Image holen ($ABLAGO_IMAGE) …"
docker compose pull -q ablago
for lauf in $LAEUFE; do
  echo "== $lauf (${HOECHSTENS:-alle} Dokumente) =="
  aufraeumen
  docker compose up -d ablago >/dev/null
  case "-$lauf-" in *-ki-assistent-*|*-claude-*|*-dienst-*)
    if [ -n "${OLLAMA_MODELL:-}" ]; then
      echo "Ollama starten, Modell $OLLAMA_MODELL holen (bleibt in ./ollama) …"
      docker compose --profile ollama up -d ollama >/dev/null
      i=0
      until docker compose --profile ollama exec -T ollama ollama list >/dev/null 2>&1; do
        i=$((i + 1)); [ $i -gt 60 ] && { echo "Ollama startet nicht" >&2; break; }
        sleep 2
      done
      docker compose --profile ollama exec -T ollama ollama pull "$OLLAMA_MODELL" >/dev/null
    fi ;;
  esac
  # shellcheck disable=SC2086
  LAUF="$lauf" docker compose run --rm $ext $satz pruefstand || echo "!! Lauf $lauf gescheitert – Protokoll: ergebnis/$STEMPEL/$lauf.log"
  docker compose logs --no-color ablago > "ergebnis/$STEMPEL/$lauf.ablago.log" 2>&1 || true
done
aufraeumen
docker compose run --rm --no-deps pruefstand bericht
