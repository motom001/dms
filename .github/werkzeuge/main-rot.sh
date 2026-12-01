#!/usr/bin/env bash
# Roter Lauf auf main (#1772), aufgerufen vom Workflow „main ist rot“. Erwartet GH_TOKEN, GH_REPO, ERGEBNIS
# (failure|success), LAUF_ID, LAUF_URL, SHA und ANLASS. Höchstens ein offenes Issue mit genau diesem Titel.
set -euo pipefail

TITEL='main ist rot'
FUSS='Dieses Issue legt der Workflow „main ist rot“ an (#1772) und schließt es, sobald main wieder grün ist. Regel: Entwicklerhandbuch → Loslegen → Prüfen.'

offen=$(gh api "repos/$GH_REPO/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" \
  --jq "[.[] | select(.pull_request == null and .title == \"$TITEL\")][0].number // empty")

if [ "$ERGEBNIS" = success ]; then
  if [ -n "$offen" ]; then
    gh api -X POST "repos/$GH_REPO/issues/$offen/comments" -f body="main ist wieder grün: $LAUF_URL (Commit $SHA)." >/dev/null
    gh api -X PATCH "repos/$GH_REPO/issues/$offen" -f state=closed -f state_reason=completed >/dev/null
    echo "Issue #$offen geschlossen."
  else
    echo "main ist grün, kein offenes Issue."
  fi
  exit 0
fi

# Fehlgeschlagene Jobs mit dem ersten fehlgeschlagenen Schritt.
jobs=$(gh api "repos/$GH_REPO/actions/runs/$LAUF_ID/jobs?per_page=100" --jq \
  '[.jobs[] | select(.conclusion == "failure") | "- **\(.name)**: \(([.steps[]? | select(.conclusion == "failure") | .name][0]) // "–") ([Protokoll](\(.html_url)))"] | join("\n")')
commit=$(gh api "repos/$GH_REPO/commits/$SHA" --jq '.commit.message | split("\n")[0]')
pr=$(gh api "repos/$GH_REPO/commits/$SHA/pulls" --jq '[.[] | select(.merged_at != null) | "#\(.number)"] | join(", ")' 2>/dev/null || true)

text="Der Lauf $LAUF_URL ($ANLASS) auf main ist rot.

**Commit:** $SHA – $commit${pr:+
**Pull Request:** $pr}

**Fehlgeschlagen:**
${jobs:-– (keine Angabe)}

Offene Pull Requests, die danach laufen, erben diesen Fehler. Bitte rasch beheben oder den verursachenden Pull Request zurücknehmen (Revert)."

if [ -n "$offen" ]; then
  gh api -X POST "repos/$GH_REPO/issues/$offen/comments" -f body="$text" >/dev/null
  echo "Kommentar an Issue #$offen."
else
  nr=$(gh api -X POST "repos/$GH_REPO/issues" -f title="$TITEL" -f body="$text

$FUSS" -f 'labels[]=bug' -f 'labels[]=Entwickler' --jq .number)
  echo "Issue #$nr angelegt."
fi
