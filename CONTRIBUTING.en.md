# Contributing

[Deutsch](CONTRIBUTING.md) · **English**

Thank you for your interest in Ablago! **Issues and pull requests are welcome in German or English.** How contributing works here is described in detail in the **[developer manual](https://help.ablago.app/entwickler/aktuell/en/)**. Ablago consists of several public repositories – which one is there for what and where you start is under **[Our repositories](https://help.ablago.app/entwickler/aktuell/en/repositories/)**. The essentials in brief:

1. **Start with an issue**, written as a user story ("As a … I want …, so that …") with acceptance criteria. This applies to feature requests and bugs alike.
2. **Discussion happens in the issue** until it is clear what will be built.
3. **Only issues in status *Backlog* or later get implemented.** New issues start as *Draft*; a collaborator of the repository (such as the maintainer [@motom001](https://github.com/motom001)) moves them to *Backlog* once it is clear what will be built. That is the approval. A pull request for an issue still in *Draft* goes back to draft automatically until the issue is refined (see below).
4. **Pull request** with `Closes #…`, tests, an updated manual and – if it changes the program – a notes snippet `docs/releases/neu/<branch>.md` (first line `art: patch`, `art: minor` or `art: keine`, below it the release notes). Anything new brings a tip in `shared/entdecken/tipps.yaml` with the issue number; otherwise the snippet says `tipp: keiner – <reason>`. The version number is assigned on merge (developer manual → Release). Only the maintainer merges.

## Where an issue stands

Every issue carries GitHub's **status** (the field at the top of the issue, #2113):

| Status | Meaning | Set by |
|---|---|---|
| Draft | an idea that still needs refinement; every new issue starts here | GitHub on creation, whoever refines it |
| Backlog | worked out and ready to build, nobody on it yet | collaborators of the repository |
| Todo | someone has taken it and is planning | whoever takes it |
| In progress | being built | whoever opens the draft pull request with `Closes #…` (GitHub does not always do it) |
| In review | done, waiting for CI, review or the reporter's confirmation | whoever marks the pull request ready for review; for the confirmation the workflow "Abnahme" |
| Done / Not planned | finished or dropped | GitHub on merge / the maintainer |

So every pull request is opened **as a draft first**, with `Closes #…` in its description. Drafts get the fast checks only. If a linked issue is still in *Draft*, the check "Issue status" puts the pull request back to draft and says why, so no heavy checks run for something that is not yet clear.

Once an issue is worked out (it says what will be built and how to tell that it works), a collaborator moves it to *Backlog* themselves; no separate approval per issue is needed. What still needs a decision by the maintainer, or what they have put off, stays in *Draft*. Issues and suggestions from outside are looked at by a collaborator first.

Through the API (for tools and agents): `gh api -X PATCH repos/<owner>/<repo>/issues/<n> -f status="Todo"`. The names come from `gh api repos/<owner>/<repo>/planning-statuses` (Draft, Backlog, Todo, In progress, In review). Read the status with `gh api repos/<owner>/<repo>/issues/<n> --jq .status`.

### Confirmation for reports from outside

Whoever opens an issue for the first time automatically gets a thank-you that explains what happens next. If a bug report lacks important details (Ablago version, installation type, what Ablago is used with), the reply asks for them (workflow "Begrüßung", greeting, #2370). After that a human replies. The language comes from the field "Sprache · Language" of the form, otherwise from the text, and is kept as a label on the issue (`language: german`, `language: english`). If it is wrong, change the label: all further automatic texts follow it.

If someone from outside opened the issue, the merge means it is **implemented**, not yet **done**. *Done* means the problem is solved for the reporter (#2367).

1. The pull request carries `Closes #…` as always. After the merge the workflow "Abnahme" (acceptance) reopens the issue: status *In review*, label `abnahme: offen` (not asked yet).
2. Once the version has arrived where the reporter gets it (for example in the TrueNAS catalogue, not already at the release), the maintainer sets the label `abnahme: angefragt` (asked). The workflow then asks the reporter whether the problem is solved and names the first version whose release note mentions the issue (#2372). Only then does the time limit start.
3. The reporter answers with a number: **1** solved, **2** solved and something new noticed, **3** not solved or other problems caused. With 1 and 2 the workflow closes the issue, with 3 it goes back to *Backlog*. Only the reporter's answer counts. If they write something else, the issue stays open and a collaborator decides.
4. Without an answer the workflow sends a reminder after **11 days** and closes the issue after **14 days**. If the reporter gets in touch later, it is reopened.

## New dependencies only with a reason

Ablago gets by with very little third-party code – this protects against supply-chain attacks and keeps maintenance and the image small. A **new runtime dependency** (an npm package under `dependencies`, or an Alpine package via `apk add` in the `Dockerfile`) is therefore only accepted with a reason given in the pull request:

- **What for** is it needed?
- **Why not** with what Node.js already provides, or with the dependencies and tools already in use?
- **Licence** – compatible with Apache-2.0?
- **Maintenance** – latest release, number of maintainers?
- **Its own dependencies** – what else does it bring into the image?

The pull request template asks for this; the "Abhängigkeiten" (dependencies) check points out new dependencies in the PR. The current list with the purpose of each is in the [developer manual](https://help.ablago.app/entwickler/aktuell/en/abhaengigkeiten/#abhaengigkeiten).

## Checking style and dependencies

Before the pull request, `npm run pruefen` checks the quick rules in about a minute (release snippet, formatting, baseline lists – the same as the first CI job). `npm run format` formats the code (Prettier), and `npm run lint` (OXLint with type information) and `npm run lint:abh` (dependency-cruiser) pass without errors. Whatever existed when they were introduced is listed in `lint-bestand.json` or `.dependency-cruiser-known-violations.json` and is not reported – new code is fully strict, and the lists must not grow: **move yes, add no**. Exceptions in the code only with a reason (`// eslint-disable-next-line rule -- reason`). Details in the [developer manual](https://help.ablago.app/entwickler/aktuell/en/stil/).

## Graphics and images per language

Graphics containing text exist per language: `name.svg` in German, `name.en.svg` in English (e.g. `personas-skala.svg` and `personas-skala.en.svg`, generated by `docs/handbuch/werkzeuge/personas_grafiken.py`). `README.md` embeds the German ones, `README.en.md` only the `.en` versions. The only exception are screenshots of the user interface: as long as they exist in German only (#357), `README.en.md` shows the German image with a note that the interface is currently available in German only. A test (`server/test/readme-sprachen.test.ts`) checks this.

By contributing, you license your contribution under the [Apache-2.0](LICENSE). With your **first pull request** you agree once to our [Contributor License Agreement (CLA)](https://github.com/motom001/dms-grundlagen/blob/main/mitmachen/cla.md): a bot asks for it in the pull request and you reply with one sentence. This then covers all Ablago repositories. Please do not commit real documents or personal data.

Ablago's user interface (#729) and its manuals (#730) are available in German and English. You do not need to speak German to report a bug, suggest a feature or send a pull request.

## Draft first

Open pull requests as drafts while you are still pushing and mark them *ready for review* when they are done: the long checks (full smoke tests, image probe, manual) only run then, and all repositories share the runners (developer manual → Getting started → “Draft first”).

## main stays green

If `main` turns red after a merge, a workflow opens an issue “main ist rot”. Whoever caused the failure fixes it right away; if that cannot be done quickly, the pull request is reverted and the fix follows as a new pull request (developer manual → Getting started → “main is red”).

## Code of conduct

Our [code of conduct](CODE_OF_CONDUCT.md) applies to how we treat each other. The German text there is a translation of the [Contributor Covenant 2.1](https://www.contributor-covenant.org/version/2/1/code_of_conduct/) – read the English original there. Reports go to [dms.github@thomas.meissner.me](mailto:dms.github@thomas.meissner.me), in German or English.
