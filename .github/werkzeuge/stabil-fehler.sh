#!/usr/bin/env bash
# Schwere Fehler für die Wahl von :stabil (#1401):
#   stabil-fehler.sh <owner/repo>          fragt GitHub (gh) nach Issues mit „bug“ und „schwere: hoch“ bzw.
#                                          „schwere: kritisch“
#   stabil-fehler.sh -                     liest stattdessen die Issues als JSON-Liste von stdin (Test)
# Ausgabe je Issue eine Zeile für FEHLER in stabil-auswahl.sh, durch Tabulator getrennt:
#   <nummer>  <Ablago-Version oder „-“>  <erstellt, ISO 8601>  <schwere>  [<behoben, ISO 8601>]
# Die Ablago-Version steht in der Fehlervorlage als Zeile „Ablago-Version: 0.291.3“ (auch „v0.291.3“); sonst gilt die
# erste Version X.Y.Z in einer Zeile mit „Ablago“ und „Version“ (z. B. aus der Übersicht für GitHub). Pull Requests zählen nicht,
# ebenso Issues, die als „not planned“ oder „duplicate“ geschlossen sind.
# Behobene Fehler stehen mit dem Zeitpunkt in der Liste (#2569): Eine Version, die davor erschienen ist, enthält sie noch.
# Wartet das Issue nur noch auf die Abnahme des Erstellers (Label „abnahme: …“, #2367), ist es wieder offen und der
# Zeitpunkt der Behebung nicht mehr abzulesen; dann zählt der des Anlegens, denn vorher kann nichts behoben worden sein.
set -euo pipefail
quelle="${1:?owner/repo oder -}"
umwandeln() {
  jq -r '.[] | select(.pull_request | not)
    | select(.state_reason != "not_planned" and .state_reason != "duplicate")
    | (if any(.labels[].name; startswith("abnahme: ")) then .created_at else .closed_at end) as $behoben
    | [.number, .created_at,
       ([.labels[].name] | map(select(. == "schwere: kritisch" or . == "schwere: hoch")) | sort | first // ""),
       (.body // "" | gsub("\r"; "") | split("\n") | map(select(test("ablago[^\\n]*version"; "i")))
         | map(capture("v?(?<v>[0-9]+\\.[0-9]+\\.[0-9]+)") | .v) | first // "-")]
    | "\(.[0])\t\(.[3])\t\(.[1])\t\(.[2])\(if $behoben then "\t" + $behoben else "" end)"'
}
if [ "$quelle" = - ]; then umwandeln; exit 0; fi
for schwere in "schwere: kritisch" "schwere: hoch"; do
  gh api --paginate -X GET "repos/$quelle/issues" -f state=all -f labels="bug,$schwere" -f per_page=100 | umwandeln
done | sort -u -t $'\t' -k1,1n
