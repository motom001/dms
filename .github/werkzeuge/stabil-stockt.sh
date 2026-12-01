#!/usr/bin/env bash
# :stabil rückt nicht vor (#1401), aufgerufen vom Workflow „:stabil befördern“ (Wochenlauf und Handstart, nicht beim
# Sofort-Weg). Erwartet GH_TOKEN, GH_REPO, ERGEBNIS (vorgerueckt|stockt), BISHER, LISTE (Kandidaten wie für
# stabil-auswahl.sh), GRUENDE (stderr von stabil-auswahl.sh) und LAUF_URL; JETZT (Sekunden seit 1970) optional.
# Wartet ein Release schon zwei Wochen über dem bisherigen :stabil – also zwei Wochenläufe ohne Vorrücken –, legt das
# Skript ein Issue an bzw. kommentiert das offene, mit den Gründen. So hält ein vergessenes offenes Issue :stabil nicht
# unbemerkt fest. Rückt :stabil vor, schließt es das offene Issue. Höchstens ein offenes Issue mit genau diesem Titel.
set -euo pipefail

TITEL=':stabil rückt nicht vor'
FUSS='Dieses Issue legt der Workflow „:stabil befördern“ an (#1401) und schließt es, sobald :stabil wieder vorrückt. Regel: Entwicklerhandbuch → Release → :stabil.'
WARTEN=$((14 * 24 * 3600))
jetzt="${JETZT:-$(date -u +%s)}"

offen=$(gh api "repos/$GH_REPO/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" \
  --jq "[.[] | select(.pull_request == null and .title == \"$TITEL\")][0].number // empty")

if [ "$ERGEBNIS" = vorgerueckt ]; then
  if [ -n "$offen" ]; then
    gh api -X POST "repos/$GH_REPO/issues/$offen/comments" -f body=":stabil ist wieder vorgerückt: $LAUF_URL" >/dev/null
    gh api -X PATCH "repos/$GH_REPO/issues/$offen" -f state=closed -f state_reason=completed >/dev/null
    echo "Issue #$offen geschlossen."
  fi
  exit 0
fi

# Ältestes Release über dem bisherigen :stabil; ohne eines wartet nichts.
aeltestes=$(cut -f2 "$LISTE" | while read -r z; do [ -n "$z" ] && date -u -d "$z" +%s; done | sort -n | head -1)
if [ -z "$aeltestes" ] || [ $((jetzt - aeltestes)) -lt "$WARTEN" ]; then
  echo "Kein Release wartet seit zwei Wochen – kein Issue."
  exit 0
fi
tage=$(((jetzt - aeltestes) / 86400))

text=":stabil steht weiter auf ${BISHER:-?}, obwohl es seit $tage Tagen neuere Releases gibt ($LAUF_URL).

**Warum keine Version vorrückt:**
$(sed 's/^/- /' "$GRUENDE")

Meist hält ein offenes Issue mit \`schwere: hoch\` oder \`schwere: kritisch\` die Versionen zurück. Ist es behoben, schließen; gilt es nicht (mehr) für diese Versionen, die Ablago-Version im Issue richtigstellen oder die Schwere senken."

# Seit dem Wochen-Release läuft stabil.yml täglich: ein schon offenes Issue im Zeitplan nur dienstags kommentieren,
# nicht jeden Tag (Handstart kommentiert immer).
if [ -n "$offen" ] && [ "${GITHUB_EVENT_NAME:-}" = schedule ] && [ "$(date -u +%u)" != 2 ]; then
  echo "Issue #$offen ist offen – im Zeitplan kommentiert der Lauf nur dienstags."
  exit 0
fi

if [ -n "$offen" ]; then
  gh api -X POST "repos/$GH_REPO/issues/$offen/comments" -f body="$text" >/dev/null
  echo "Kommentar an Issue #$offen."
else
  nr=$(gh api -X POST "repos/$GH_REPO/issues" -f title="$TITEL" -f body="$text

$FUSS" -f 'labels[]=bug' -f 'labels[]=Haushalts-Admin' --jq .number)
  echo "Issue #$nr angelegt."
fi
