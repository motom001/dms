# Submitting a contribution {#beitrag-einreichen}

## First contribution in 30 minutes { #erster-beitrag-in-30-minuten }

1. **Install the prerequisites** from [Getting started](loslegen.md#voraussetzungen): Node.js 26, Docker (for PostgreSQL), `qpdf` and `poppler-utils`.
2. **Fetch and start:** `git clone`, `npm install`, `docker compose up -d db`, then `npm run dev` – Ablago runs at http://localhost:5173.
3. **Pick an issue:** ideally one labelled `good first issue` that is already in status *Backlog*. Say briefly in the issue that you are taking it.
4. **Create a branch** and make your change. The terms in the code are German; the [developer glossary](woerterbuch.md) gives the English word for each.
5. **Check:** `npm run pruefen` (one minute: release snippet, formatting, baseline lists), then `npm test -w server` or just the affected test file, `npm run typecheck` and `npm run lint`. For changes to the interface `npm run rauchtest -- <area>`.
6. **Open the pull request** – the points below show what belongs to it. With your first pull request you agree once to the [CLA](#cla).

## Before the pull request {#vor-dem-pull-request}

- The issue is in status **Backlog** or later, no longer in *Draft*. Open the pull request as a draft first, with `Closes #…`.
- **Guard rails kept** ([What every contribution keeps to](index.md#was-jeder-beitrag-einhalt)): no new way outside without explicit consent and without a line in [Ways outside](nach-draussen.md#wege-nach-draussen), no telemetry, nothing from outside servers, open formats in the export, no secret change on updates.
- A branch of its own, e.g. `abwesenheit-vertreter`, from current `main`.
- **Tests** for what is new, in memory and, where data is stored, also against PostgreSQL.
- `npm run pruefen` is green (#1777), `npm test` and `npm run typecheck` pass locally, `npm run lint` and `npm run lint:abh` report no errors. Existing violations are on a list that must not grow – move yes, add no ([Style and dependencies](stil.md#bestand)).
- **No new dependency without justification:** whoever adds an npm package under `dependencies` or an Alpine package in the `Dockerfile` answers the questions under [Dependencies](abhaengigkeiten.md) in the PR description. The check in the PR points this out.
- **Manual** updated wherever something visible changes: User, Administrator or Installation manual. New ? symbols need an entry in `shared/src/hilfe.ts`.
- **English manual** maintained too (#730): next to `docs/`, every manual has the folder `docs-en/` with the same structure. Whoever changes a German page changes the English one too – or notes in the pull request that the translation is still missing. `python3 docs/handbuch/werkzeuge/anker.py en` enters the German anchors into new English headings, `--pruefen` reports pages whose structure differs.
- **Release notes:** whoever changes the program adds a snippet `docs/releases/neu/<branch>.md` – first line `art: minor`, `art: patch` or `art: keine`, below it the notes from the users' point of view. The version number is only assigned on merge; nobody touches the numbers in the `package.json` files by hand ([Release](release.md)).
- **New page, new route:** what belongs to it is under [Adding something new](checklisten.md).

## The pull request { #der-pull-request }

- Short German title, e.g. *"0.15.0: Abwesenheit mit Vertreter (#78)"*.
- Description following the template, with `Closes #…`.
- Keep it small: rather two PRs than one that changes a lot at once.
- The checks must be green. If CI fails, the reason is an annotation in the run.

## Agreeing to the CLA { #cla }

Anyone who opens their first pull request for Ablago agrees once to the **Contributor License Agreement (CLA)**.

**How it works:**

1. You open your first pull request.
2. The "CLA" workflow posts a comment with a sentence to copy, and the **CLA** check is red.
3. You post that sentence as a comment in the pull request: `I have read the CLA Document and I hereby sign the CLA` (or in German `Ich habe das CLA gelesen und stimme ihm zu.`).
4. The check turns green and the comment says thanks. From then on no Ablago repository asks again, not even for new commits.

**Why:** Ablago is meant to stay open. That requires proof that every contribution may be distributed with Ablago. The Apache-2.0 already says so; the CLA records it explicitly, with the date and a link to your comment.

**What it means:** You keep the rights to your contribution and grant Ablago a perpetual licence to use it, including patents your contribution touches. You confirm that the contribution is your own or that third-party parts are marked, and that your employer agrees if it holds rights to your work. You owe no support or warranty. The text is the Apache Software Foundation's Individual CLA, adapted to Ablago. Full text, explanation and the corporate CLA: [Zustimmung zum CLA](https://github.com/motom001/dms-grundlagen/blob/main/mitmachen/cla.md).

**Technical details:** The GitHub login, GitHub account ID, date, pull request and comment link are stored in the `cla-unterschriften` branch of the repository. The workflow reads the branches of all Ablago repositories, so one agreement is enough. It never checks out code from the pull request. The maintainer and the Dependabot and GitHub Actions bots are exempt. If a commit is not linked to any GitHub account, the comment says so; after adding the e-mail address to your account, comment `recheck`.

## Style {#stil}

- **Language:** interface, manual, release notes and commit messages in German; the English manual in `docs-en/` in British English. Identifiers in the code are German too (`mappe`, `schreibe`, `laden`). Technical terms without a good German word stay as they are.
- **Terms:** use the words from the [glossary](https://help.ablago.app/benutzer/aktuell/en/begriffe/) and not those listed there under "don't use". A new term goes into `docs/glossar.yml` with the same pull request, with a description and the rating for beginners (see [Who we build for](https://help.ablago.app/en/personas/)), and its English word into `docs/glossar.en.yml`. `python3 docs/handbuch/werkzeuge/glossar.py` creates the page "Terms" from it in both languages; it is checked in and goes into the pull request too – CI checks that it matches the glossary.
- **The name (#687):** the program is called **Ablago** – one word, only the A in capitals, not "Ablago DMS" and not "ABLAGO". Where the context is missing (page title, store entry, search), the description goes next to it: "Ablago – document filing for home and small businesses", in German "Ablago – Dokumentenablage für zu Hause und kleine Betriebe". If a text means the program itself, it says "Ablago" ("in Ablago"); if the kind of program is meant ("How do I get a DMS?"), "DMS" stays. **These stay**, so that nobody has to change anything: repository names (`dms`, `dms-registry` …), API paths, environment variables `DMS_…`, image names (`ghcr.io/motom001/dms`, `dms-komplett`), package identifiers, permissions (`dms:…`), identifiers in files and barcodes (`DMS-ASN:`, `DMS-TRENNEN`, `DMS-SICHERUNG`). Since the switch (#692), the default target folder for mailboxes, the drive's (WebDAV) sign-in realm and the Unraid templates are also called "Ablago"; the key's check word is "Ablago", old backups with "DMS" stay readable. Logo and colours only come from the folder `marke/` in the repository dms-website.
- **Texts for users:** short, friendly, without jargon, from the reader's point of view ("Save your work").
- **Texts belong in the language file:** whoever writes or changes a text puts it into `shared/src/sprachen/de/<area>.json` and retrieves it with `t('<area>.<key>')` – see [Texts and language files](texte.md#texte-und-sprachdateien). CI checks missing and unused keys.
- **Icons:** single-coloured and from one collection – `<Symbol name="…" />` from `web/src/Symbol.tsx` (shapes from Lucide, colour = text colour, `aria-hidden`; the label carries the meaning). No emoji in the interface; CI checks this (`web/test/symbole.test.ts`). Colour only with meaning, e.g. warning or success.
- **Code:** strict TypeScript, small functions, identifiers that say what they are.
- <span id="kommentare"></span>**Comments explain the why** – what the code does not say itself: a reason, a limit, a trap, a deliberately different solution. The issue number is there **in addition**, so the discussion can be found, never instead of the explanation:

    ```ts
    // Abwesenheit (#78): Die Aufgabe geht an den Vertreter, nicht an die abwesende Person – sonst bliebe sie liegen.
    ```

    Not: `// #78` on its own, and not a retelling of what the line below does. The rule applies to new and changed code; existing comments are not rewritten afterwards. Comments in the code are German, like the identifiers.
- **Commits:** one summary line, below it bullet points if needed.

## Afterwards {#danach}

The maintainer looks at the PR, asks questions or changes small things themselves and merges. From then on everything else runs automatically.
