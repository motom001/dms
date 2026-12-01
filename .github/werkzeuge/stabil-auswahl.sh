#!/usr/bin/env bash
# Auf welche Version wandert :stabil? (#907, #1401)
#   stabil-auswahl.sh <bisher stabil, z. B. 0.200.0> [jetzt, Sekunden seit 1970]  < Liste
# Liste auf stdin, eine Zeile je Release (Reihenfolge egal), durch Tabulator getrennt:
#   <version>  <veröffentlicht, ISO 8601>  <Labels des PR, mit Komma getrennt>
# Gewählt wird die höchste Version über der bisherigen, die
#  - mindestens MINDESTALTER Sekunden alt ist (Standard 259200 = 72 Stunden, #1401; 0 beim Sofort-Weg mit dem Label
#    „sofort-stabil“),
#  - die Regeln von stabil-pruefen.sh erfüllt (X.Y.Z, Release-Notes unter NOTIZEN/v<version>.md, kein „nicht-stabil“),
#  - gegen die kein schwerer Fehler offen ist (#1401): FEHLER = Datei mit den offenen Issues mit „bug“ und „schwere: hoch“
#    oder „schwere: kritisch“, eine Zeile je Issue, durch Tabulator getrennt:
#      <nummer>  <Ablago-Version aus dem Issue oder „-“>  <erstellt, ISO 8601>  <schwere>
#    Ein Issue betrifft die Version, wenn sie mindestens die Ablago-Version aus dem Issue ist (dort trat der Fehler auf,
#    also auch in allem danach). Ohne Angabe („-“; ein leeres Feld fiele bei Tabulatoren weg) gilt die neueste Version
#    der Liste, die beim Anlegen des Issues schon veröffentlicht war; gab es noch keine, betrifft es alle Kandidaten.
#    Ohne FEHLER (Sofort-Weg) keine Fehlerprüfung.
# Ist die höchste zurückgehalten, kommt die nächstältere dran – nie eine unter oder gleich der bisherigen.
# Je übersprungener Version steht der Grund auf stderr („<version>: <grund>“).
# Exit 0 = Version auf stdout; Exit 1 = nichts zu tun (Gründe auf stderr).
set -u
bisher="${1:-}"; jetzt="${2:-$(date -u +%s)}"
mindestalter="${MINDESTALTER:-259200}"; notizen="${NOTIZEN:-docs/releases}"; fehler="${FEHLER:-}"
pruefen="$(dirname "$0")/stabil-pruefen.sh"
# a > b nach Versionsnummer?
groesser() { [ "$1" != "$2" ] && [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | tail -1)" = "$1" ]; }
# Neueste Version der Liste, die zum Zeitpunkt $1 (Sekunden) schon veröffentlicht war; leer, wenn keine.
damals_neueste() { awk -F'\t' -v e="$1" '$2 <= e { print $1 }' "$alle" | sort -V | tail -1; }
# Offener schwerer Fehler gegen Version $1? Gibt „#<nummer> (schwere: …)“ aus.
schwerer_fehler() {
  [ -n "$fehler" ] && [ -s "$fehler" ] || return 1
  local nr fv erstellt schwere e
  while IFS=$'\t' read -r nr fv erstellt schwere || [ -n "${nr:-}" ]; do
    [ -n "$nr" ] || continue
    # Nur schwere Fehler zählen; die Abfrage liefert ohnehin nur diese, die Prüfung hier hält die Regel an einer Stelle.
    case "$schwere" in "schwere: hoch" | "schwere: kritisch") ;; *) continue ;; esac
    fv="${fv#v}"; geschaetzt=""
    if [ "$fv" = - ]; then
      e=$(date -u -d "$erstellt" +%s 2>/dev/null) || e=$jetzt
      fv=$(damals_neueste "$e"); geschaetzt=1
    fi
    if [ -n "$fv" ]; then groesser "$fv" "$1" && continue; fi
    if [ -n "$geschaetzt" ]; then
      echo "offenes Issue #$nr ($schwere, ohne Version; beim Melden neueste: ${fv:-keine})"
    else
      echo "offenes Issue #$nr ($schwere, gemeldet für $fv)"
    fi
    return 0
  done < "$fehler"
  return 1
}

kandidaten=$(mktemp); alle=$(mktemp); trap 'rm -f "$kandidaten" "$alle"' EXIT
# Auch eine letzte Zeile ohne Zeilenende zählt.
while IFS=$'\t' read -r v zeit labels || [ -n "${v:-}" ]; do
  v="${v#v}"
  [ -n "$v" ] || continue
  # Alle Releases mit Zeitpunkt, auch die unter dem bisherigen Stand: für Issues ohne Version.
  if t=$(date -u -d "$zeit" +%s 2>/dev/null); then printf '%s\t%s\n' "$v" "$t" >> "$alle"; fi
  if [ -n "$bisher" ] && ! groesser "$v" "$bisher"; then continue; fi
  printf '%s\t%s\t%s\n' "$v" "$zeit" "$labels" >> "$kandidaten"
done
[ -s "$kandidaten" ] || { echo "nichts zu tun – keine Version über ${bisher:-?}" >&2; exit 1; }

while IFS=$'\t' read -r v zeit labels; do
  t=$(date -u -d "$zeit" +%s 2>/dev/null) || { echo "$v: Zeitpunkt \"$zeit\" unlesbar" >&2; continue; }
  if [ $((jetzt - t)) -lt "$mindestalter" ]; then echo "$v: jünger als $((mindestalter / 3600)) Stunden" >&2; continue; fi
  if ! grund=$("$pruefen" "$v" true "$notizen/v$v.md" "$labels"); then echo "$v: $grund" >&2; continue; fi
  if grund=$(schwerer_fehler "$v"); then echo "$v: $grund" >&2; continue; fi
  echo "$v"; exit 0
done < <(sort -t $'\t' -k1,1 -V -r "$kandidaten")
echo "nichts zu tun – keine passende Version über ${bisher:-?}" >&2
exit 1
