# How Ablago checks itself {#so-pruft-ablago-sich-selbst}

Ablago manages documents you don't want to lose. That's why the project checks every change before it goes into a version, and regularly measures whether Ablago stays fast and easy to use. This page shows which checks there are, when they run, what they measure and where you find the results. Tool names appear only in brackets, for anyone who wants to look them up.

## At a glance {#auf-einen-blick}

| Check | What it ensures | When |
| --- | --- | --- |
| [Tests](#tests) | Every function does what it should – also on days like 29 February or with broken PDFs. | on every change; special cases weekly |
| [Smoke tests](#rauchtests) | Ablago can be used in the browser from setup to backup – on a computer and on a phone. | on every change and before every version |
| [Accessibility](#barrierefreiheit) | Ablago works with keyboard and screen reader, contrasts are right, and on a phone every touch target is big enough. | in the smoke tests |
| [Fixed building blocks](#feste-bausteine) | Buttons, fields and dialogs look and behave the same everywhere. | on every change |
| [Performance](#leistung) | Ablago stays fast – on the server (load test) and in the browser (interface measurement). | weekly and before larger versions |
| [Security](#sicherheit) | No known vulnerabilities in Ablago and in what it ships with. | on every change and weekly |
| [Update and `:stabil`](#update-und-stabil) | Updating from the previous version works, and `:stabil` only gets what has proven itself. | with every version and weekly |
| [People](#usability-tests-und-abnahme) | New workflows are understandable for beginners. | on request |

The required checks must be green before a change is accepted. Whatever runs weekly reports findings in the run's summary; the project turns them into issues – security holes only together with the fix.

## Tests { #tests }

- **On every change** more than 400 test files run for the server, the interface and the shared parts (Node.js test runner) – against a real database (PostgreSQL) and against the in-memory store. The CI also checks fixed rules, for example: all texts in German and English, every limit in one place, no growing exception lists (workflow *Prüfen und Image bauen*).
- **Weekly** special cases are added:
    - **Broken PDFs:** Ablago gets thousands of deliberately damaged PDF files and must neither crash nor hang (fuzz tests, workflow *Fuzz-Tests*).
    - **Odd texts and e-invoices:** document recognition gets thousands of randomly altered texts, e-invoices and package answers and must neither throw errors, hang nor become noticeably slow (workflow *Fuzz-Tests*).
    - **Clock set ahead:** All server tests run again on days when calendar calculations tend to break – end of month, 29 February, New Year, start and end of daylight saving time (workflow *Tests mit verstellter Uhr*).
    - **Test coverage:** A report shows where tests are still missing in the server (workflow *Testabdeckung*). It doesn't turn anything red; it shows where to add more.

## Smoke tests { #rauchtests }

A smoke test uses Ablago like a person: a real browser (Chromium) opens Ablago, clicks, types and checks what is visible. First it goes through the setup wizard, then around 40 areas – filing, new mail, search, workbench, packages, backup and export, tours and tips, the workbench on the phone and more (`web/rauchtest/bereiche/`). A second run uses two processes, as on a larger device.

- **When:** on every change and when building every image, before it is published (workflow *Prüfen und Image bauen*).
- **What a red smoke test means:** A workflow people use every day no longer works – or a button, message or window doesn't look as agreed. The change is not accepted until it is green again. For every failure the run keeps a screenshot.
- Every smoke test also makes sure the server reports no unexpected errors and the browser shows no errors in the console.

## Accessibility { #barrierefreiheit }

- **Checked against WCAG 2.2, levels A and AA:** In the smoke tests a tool (axe) checks the most important pages and dialogs, in the light and in the dark design – contrasts, labels, roles for screen readers, headings. A violation turns the smoke test red.
- **Touch targets on the phone:** On a screen 390 pixels wide every touch target must be at least 44 × 44 pixels and nothing may stick out over the edge.
- **Keyboard:** A smoke test also checks new dialogs and workflows with the keyboard alone – focus in the right place, Esc closes.

## Fixed building blocks { #feste-bausteine }

The interface is built from a fixed set of building blocks – button, field, confirmation, step bar and so on –, described in the developer manual under [Design and building blocks](https://help.ablago.app/entwickler/aktuell/en/bausteine/). Pages don't rebuild anything of their own. A guard in the smoke tests reports buttons and links that break the shared rules – for example a link without a target or a create button without “+”. That way a “Delete” looks the same everywhere and asks the same way everywhere.

## Performance { #leistung }

The project measures performance in two places, both weekly and by hand before larger versions:

- **Load test (server):** Many simultaneous requests against filing with 5,000, 50,000 and 200,000 folders. For a household, 95 % of answers should come in under 0.3 s, for a small business with a large export at the same time under 1 s. If the weekly run gets clearly slower than the first measurement (more than 20 %), it turns red; whether the goals are met is in the report (workflow *Lasttest*). You can [run the load test yourself](lasttest.md) – on your own device.
- **Interface measurement (browser):** The most common workflows – start page, search, open a folder, assign new mail, workbench – are used in the browser and measured step by step: how long until the result, how quickly the page reacts to input, also with a processor slowed down four times (like an older phone). Goal: usable in under 1 s, reaction to input under 0.2 s. If a workflow gets more than 20 % and at least 100 ms slower, the run turns red (workflow *Oberfläche messen*).

### Measurement results over time { #messergebnisse }

Here are the results in one place, newest first. The complete tables per device are under [What Ablago can handle](verkraftet.md) (load test) and in the reports under [`docs/messungen/`](https://github.com/motom001/dms/tree/main/docs/messungen) (interface). Values from different devices are only partly comparable.

| Date | Ablago | What | Device | Result |
| --- | --- | --- | --- | --- |
| 18 Nov 2026 | 0.297.1 | Interface | container, 2 cores (not a NAS) | start page 507 ms, folder with 60 documents 1,148 ms, assign new mail (100 pages) 384 ms until usable (median) |
| 15 Nov 2026 | 0.290.2 | Interface | container, 2 cores (not a NAS) | start page 527 ms, folder with 60 documents 1,220 ms, assign new mail (100 pages) 2,921 ms until usable (median) |
| 15 Nov 2026 | 0.287.0 | Load test, one and two processes | UGREEN DXP4800 Plus (NAS) | small p95 90 or 66 ms, medium p95 408 or 285 ms, limit 250 or 450 simultaneous |
| 3 Nov 2026 | 0.153.0 | Load test | UGREEN DXP4800 Plus (NAS) | small p95 76 ms, medium p95 423 ms, limit 225 simultaneous |
| 3 Nov 2026 | 0.146.0 | Load test | GitHub runner, 4 cores | small p95 60 ms, medium p95 586 ms, limit 200 simultaneous |
| 2 Nov 2026 | 0.139.0 | Load test | GitHub runner, 4 cores | small p95 95 ms, medium p95 2,384 ms (before speeding up) |

The weekly runs on GitHub's machines show their result in the summary of each run under [Actions](https://github.com/motom001/dms/actions). The project adds new measurements here and in the linked tables. Your own measurements are welcome: in the collection issue [Load test results](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results).

## Security { #sicherheit }

- **On every change:** an analysis of the source code for typical security mistakes (CodeQL), a check of new dependencies (workflow *Abhängigkeiten*) and, when building every image, a comparison with known vulnerabilities (Trivy).
- **Weekly:** The images operators actually get (`:stabil` and `:latest`) are compared against a second, independent database (Grype), plus the most important components directly against the US vulnerability database (NVD) – also between two versions (workflow *Sicherheitsabgleich*). A rating of how the project is maintained (OpenSSF Scorecard) also runs weekly.
- **Vulnerabilities** you report confidentially, as described in the [security policy](https://github.com/motom001/dms/security/policy). They are fixed first and only made public together with the fix.

## Update and `:stabil` { #update-und-stabil }

- Every new image is started during the build as an **update from the previous version**: the database is migrated, and afterwards the filing must be complete.
- **`:stabil`** only moves to a version that is at least seven days old, has no severe bug against it, whose update is tested and that the maintainer has approved or not rejected for seven more days (workflow *:stabil befördern*). How to choose between `:stabil` and `:latest` is described under [Updating and backing up](aktualisieren.md).
- If `main` turns red, the CI opens an issue right away (workflow *main ist rot*).

## Usability tests and acceptance { #usability-tests-und-abnahme }

Machines check whether something works – not whether people understand it. That's why:

- **Now and then the project watches test persons**, above all beginners without experience with document management. What they find hard becomes a public issue. Names and recordings of the test persons are not published.
- **Larger changes to the interface are checked by a second person before they are accepted**, against the personas – workflow, wording, phone and keyboard.
- The yardstick is the project's [personas](https://help.ablago.app/en/personas/) – above all a family sorting out their papers for the first time.

## Where to find the results {#wo-du-die-ergebnisse-findest}

- **Every check of a change:** in the pull request under “Checks” on [GitHub](https://github.com/motom001/dms/pulls).
- **Weekly runs:** under [Actions](https://github.com/motom001/dms/actions), with a summary per run.
- **Measurement results:** [above, over time](#messergebnisse), with links to the complete tables.
- **Findings:** as public [issues](https://github.com/motom001/dms/issues).
