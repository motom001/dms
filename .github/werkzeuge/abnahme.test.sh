#!/usr/bin/env bash
# Test für abnahme.sh mit einem nachgestellten gh: Antworten kommen aus Dateien, schreibende Aufrufe landen in einer Liste.
set -u
cd "$(dirname "$0")" || exit 1; f=0
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
export GH_REPO=o/r D="$d" PATH="$d:$PATH"
cat > "$d/gh" <<'G'
#!/usr/bin/env bash
shift; art=GET; pfad=""; jqa=.; felder=""
while [ $# -gt 0 ]; do case "$1" in
  -X) art=$2; shift ;;
  --jq) jqa=$2; shift ;;
  -f | -F) case "$2" in query=*) ;; *) felder="$felder $2" ;; esac; shift ;;
  --paginate) ;;
  *) pfad=$1 ;;
esac; shift; done
if [ "$art" != GET ]; then echo "$art ${pfad#repos/o/r/issues/}$felder" >> "$D/geschrieben"; exit 0; fi
case "$pfad" in
  graphql) datei=graphql ;; */events*) datei=events ;; */comments) datei=comments ;;
  */issues) datei=liste ;; *) datei=issue ;;
esac
jq -r "$jqa" "$D/$datei"
G
chmod +x "$d/gh"

pruefe() { local name=$1 soll=$2; shift 2; : > "$d/geschrieben"
  ./abnahme.sh "$@" > "$d/aus" 2>&1 || { echo "FEHLER: $name bricht ab: $(cat "$d/aus")"; f=1; }
  local ist; ist=$(grep -v '^DELETE' "$d/geschrieben")
  [ "$ist" = "$soll" ] || { echo "FEHLER: $name"; echo "  ist:      $ist"; echo "  erwartet: $soll"; f=1; }; }
issue() { jq -n --arg a "$1" --arg t "$2" --arg g "$3" \
  '{state: "closed", state_reason: $g, author_association: $a, user: {type: $t}}' > "$d/issue"; }
durch() { jq -n --argjson c "$1" '{data: {repository: {issue: {timelineItems: {nodes: [{closer: $c}]}}}}}' > "$d/graphql"; }
vor() { jq -rn --argjson t "$1" 'now - $t * 86400 | floor | todateiso8601'; }
gefragt() { jq -n --arg s "$(vor "$1")" '[{event: "labeled", label: {name: "abnahme: angefragt"}, created_at: $s},
  {event: "labeled", label: {name: "bug"}, created_at: "2020-01-01T00:00:00Z"}]' > "$d/events"; }
antwort() { jq -n --arg a "$1" --arg s "$(vor "$2")" '[{created_at: $s, author_association: $a, user: {type: "User"}}]' > "$d/comments"; }

auf=$'PATCH 5 state=open\nPOST 5/labels labels[]=abnahme: offen\nPATCH 5 status=In review'
durch '{"__typename": "PullRequest"}'
issue NONE User completed;         pruefe 'von außen, Merge' "$auf" geschlossen 5
issue CONTRIBUTOR User completed;  pruefe 'Beitragender, Merge' "$auf" geschlossen 5
issue OWNER User completed;        pruefe 'Maintainer' '' geschlossen 5
issue COLLABORATOR User completed; pruefe 'Collaborator' '' geschlossen 5
issue CONTRIBUTOR Bot completed;   pruefe 'Bot' '' geschlossen 5
issue NONE User not_planned;       pruefe 'verworfen' '' geschlossen 5
issue NONE User completed; durch null; pruefe 'von Hand geschlossen' '' geschlossen 5
grep -q 'DELETE 5/labels/abnahme%3A%20angefragt' "$d/geschrieben" || { echo 'FEHLER: Label bleibt nach der Abnahme'; f=1; }

zu='PATCH 5 state=closed state_reason=completed'
echo '[{"number": 5}, {"number": 6, "pull_request": {}}]' > "$d/liste"; echo '[]' > "$d/comments"
gefragt 15; pruefe 'Frist vorbei' "$zu" frist
gefragt 13; pruefe 'Frist läuft' '' frist
gefragt 15; antwort NONE 3;  pruefe 'Ersteller hat geantwortet' '' frist
gefragt 15; antwort NONE 16; pruefe 'Antwort vor der Nachfrage' "$zu" frist
gefragt 15; antwort OWNER 3; pruefe 'nur der Maintainer schrieb' "$zu" frist
[ "$f" = 0 ] && echo "abnahme: alle Fälle richtig"; exit $f
