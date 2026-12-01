#!/usr/bin/env bash
# Stabile Version auf der Release-Seite kennzeichnen (#1656). GitHub zeigt am stabilen Release das feste Schild
# „Latest“, das sich nicht umbenennen lässt und wie „neueste“ klingt. Deshalb trägt das stabile Release zusätzlich
# „(stabil)“ im Titel und als erste Zeile der Notizen den Satz in ZEILE. Alle übrigen Releases verlieren beides
# wieder; nur genau diese Zeile und der Zusatz gehen weg, der übrige Text bleibt.
#
#   stabil-titel.sh setzen <owner/repo> <X.Y.Z>   kennzeichnet v<X.Y.Z>, entfernt die Kennzeichnung überall sonst
#   stabil-titel.sh markieren | entfernen         Filter für ein Release als JSON ({name, body}) auf stdin (Test)
#
# Aufgerufen von stabil.yml und stabil-zuruecksetzen.yml, nachdem das Release „Latest“ geworden ist. Ändert keine
# Pre-releases und keine Entwürfe.
set -euo pipefail

ZEILE='Stabile Version – empfohlen für den Alltag. Neuere Versionen sind frisch und noch in Bewährung.'
ZUSATZ=' (stabil)'

# jq-Filter: Text ohne die Zeile (samt Leerzeilen dahinter) bzw. mit ihr; Titel mit bzw. ohne Zusatz.
# Zeilenenden \r\n (im Browser bearbeitete Notizen) zählen wie \n.
# shellcheck disable=SC2016 # $b, $z und $s sind jq-Variablen, keine der Shell.
ohne='def ohne: (.body // "") as $b
  | if ($b | startswith($z)) and (($b | length) == ($z | length) or ($b[($z | length):] | test("^\r?\n")))
    then $b[($z | length):] | sub("^(\r?\n)+"; "") else $b end;
  def titel: (.name // "") | if endswith($s) then .[0:(length - ($s | length))] else . end;'

markieren() { jq -c --arg z "$ZEILE" --arg s "$ZUSATZ" "$ohne"' . as $t |
  {name: ((titel | if . == "" then "Ablago " + ($t.tag_name // "") else . end) + $s), body: (ohne as $r | if $r == "" then $z else $z + "\n\n" + $r end)}'; }
entfernen() { jq -c --arg z "$ZEILE" --arg s "$ZUSATZ" "$ohne"' {name: titel, body: ohne}'; }

case "${1:-}" in
  markieren) markieren ;;
  entfernen) entfernen ;;
  setzen)
    repo=${2:?owner/repo fehlt}; version=${3:?Version fehlt}
    [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "::error::Version ${version} ist keine Versionsnummer X.Y.Z" >&2; exit 1; }
    # Die letzten 100 veröffentlichten Releases genügen: Gekennzeichnet ist höchstens das bisher stabile, und
    # :stabil liegt nie so weit zurück. Bei einem Fehler auf halbem Weg setzt ein erneuter Lauf alles richtig.
    gh api "repos/$repo/releases?per_page=100" -q '.[] | select(.draft | not) | select(.prerelease | not) | {id, tag_name, name, body} | @json' |
      while IFS= read -r r; do
        tag=$(jq -r .tag_name <<< "$r")
        if [ "$tag" = "v$version" ]; then neu=$(markieren <<< "$r"); else neu=$(entfernen <<< "$r"); fi
        # Nur schreiben, was sich ändert – sonst bekäme jedes Release bei jedem Lauf einen neuen Zeitstempel.
        [ "$neu" = "$(jq -c '{name: (.name // ""), body: (.body // "")}' <<< "$r")" ] && continue
        gh api -X PATCH "repos/$repo/releases/$(jq -r .id <<< "$r")" --input - <<< "$neu" > /dev/null
        echo "::notice title=Release-Titel::$tag → $(jq -r .name <<< "$neu")"
      done
    ;;
  *) echo "Aufruf: $0 setzen <owner/repo> <X.Y.Z> | markieren | entfernen" >&2; exit 2 ;;
esac
