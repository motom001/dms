#!/usr/bin/env bash
# Abnahme bei Meldungen von außen, aufgerufen vom Workflow „Abnahme“. Erwartet GH_TOKEN und GH_REPO.
#   abnahme.sh geschlossen <nummer>   Issue von außen, das ein Merge geschlossen hat: wieder öffnen, Status „In review“,
#                                     Label „abnahme: offen“. Von Hand geschlossene bleiben zu.
#   abnahme.sh frist                  Issues mit „abnahme: angefragt“ schließen, wenn der Ersteller 14 Tage nach dem
#                                     Setzen des Labels nicht geantwortet hat.
# Schreibt nie Kommentare: Die Nachfrage beim Ersteller stellt der Maintainer (CONTRIBUTING, „Abnahme bei Meldungen von außen“).
set -euo pipefail

TAGE=14
issues="repos/$GH_REPO/issues"

label_weg() { gh api -X DELETE "$issues/$1/labels/$2" >/dev/null 2>&1 || true; }
labels_weg() {
  label_weg "$1" 'abnahme%3A%20offen'
  label_weg "$1" 'abnahme%3A%20angefragt'
}

geschlossen() {
  local nr=$1 issue durch
  issue=$(gh api "$issues/$nr")
  if ! jq -e '.state == "closed" and .state_reason == "completed" and .user.type != "Bot"
      and (.author_association | IN("OWNER", "MEMBER", "COLLABORATOR") | not)' <<< "$issue" >/dev/null; then
    echo "#$nr: nicht von außen oder nicht als erledigt geschlossen."
    return
  fi
  # Wodurch geschlossen? Nur die GraphQL-API nennt den Pull Request oder Commit; von Hand geschlossen ist es null.
  # shellcheck disable=SC2016
  durch=$(gh api graphql -f owner="${GH_REPO%/*}" -f name="${GH_REPO#*/}" -F nr="$nr" -f query='
    query($owner: String!, $name: String!, $nr: Int!) {
      repository(owner: $owner, name: $name) { issue(number: $nr) {
        timelineItems(last: 1, itemTypes: CLOSED_EVENT) { nodes { ... on ClosedEvent { closer { __typename } } } }
      } }
    }' --jq '.data.repository.issue.timelineItems.nodes[0].closer.__typename // ""')
  if [ -z "$durch" ]; then
    labels_weg "$nr"
    echo "#$nr: von Hand geschlossen, bleibt zu."
    return
  fi
  gh api -X PATCH "$issues/$nr" -f state=open >/dev/null
  label_weg "$nr" 'abnahme%3A%20angefragt'
  gh api -X POST "$issues/$nr/labels" -f 'labels[]=abnahme: offen' >/dev/null
  gh api -X PATCH "$issues/$nr" -f status='In review' >/dev/null || echo "::warning::#$nr: Status In review nicht gesetzt."
  echo "#$nr: umgesetzt, wartet auf die Abnahme."
}

frist() {
  local nr seit antworten
  for nr in $(gh api -X GET "$issues" -f state=open -f labels='abnahme: angefragt' -f per_page=100 \
    --jq '.[] | select(.pull_request | not) | .number'); do
    seit=$(gh api --paginate "$issues/$nr/events?per_page=100" \
      --jq '.[] | select(.event == "labeled" and .label.name == "abnahme: angefragt") | .created_at' | sort | tail -n 1)
    if ! jq -ne --arg seit "$seit" --argjson tage "$TAGE" 'now - ($seit | fromdateiso8601) >= $tage * 86400' >/dev/null; then
      echo "#$nr: gefragt am $seit, Frist läuft."
      continue
    fi
    # Jede Antwort von außen seit der Nachfrage: Der Maintainer entscheidet, nicht die Frist.
    antworten=$(gh api -X GET "$issues/$nr/comments" -f since="$seit" -f per_page=100 | jq --arg seit "$seit" '[.[]
      | select(.created_at > $seit and .user.type != "Bot"
          and (.author_association | IN("OWNER", "MEMBER", "COLLABORATOR") | not))] | length')
    if [ "$antworten" -gt 0 ]; then
      echo "::warning::#$nr: Antwort seit der Nachfrage – bitte ansehen und von Hand schließen oder nach Backlog schieben."
      continue
    fi
    gh api -X PATCH "$issues/$nr" -f state=closed -f state_reason=completed >/dev/null
    labels_weg "$nr"
    echo "#$nr: $TAGE Tage ohne Antwort, geschlossen."
  done
}

case "${1:-}" in
  geschlossen) geschlossen "${2:?Nummer des Issues}" ;;
  frist) frist ;;
  *) echo "Aufruf: abnahme.sh geschlossen <nummer> | frist" >&2; exit 2 ;;
esac
