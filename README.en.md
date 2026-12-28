# Ablago

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/marke/ablago-logo-mit-schriftzug-dunkel.svg">
  <img src="docs/marke/ablago-logo-mit-schriftzug.svg" alt="Ablago" width="240">
</picture>

*Ablago – document filing for home and small businesses*

[Deutsch](README.md) · **English**

<!-- Badges (#252): line 1 status, line 2 security, line 3 openness. -->
[![Release](https://img.shields.io/github/v/release/motom001/dms?label=Release&sort=semver)](https://github.com/motom001/dms/releases/latest)
[![Checks](https://img.shields.io/github/actions/workflow/status/motom001/dms/image.yml?branch=main&label=Checks)](https://github.com/motom001/dms/actions/workflows/image.yml)
[![Manual](https://img.shields.io/github/actions/workflow/status/motom001/dms/handbuch.yml?branch=main&label=Manual)](https://help.ablago.app/)<br>
[![CodeQL](https://github.com/motom001/dms/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/motom001/dms/security/code-scanning?query=tool%3ACodeQL)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/motom001/dms/badge)](https://scorecard.dev/viewer/?uri=github.com/motom001/dms)
[![Security](https://img.shields.io/badge/Security-SECURITY.en.md-2ea44f)](SECURITY.en.md)<br>
[![License](https://img.shields.io/badge/License-Apache--2.0-blue)](LICENSE)
[![Support](https://img.shields.io/badge/Support-GitHub_Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/motom001)
[![As seen on Open Source Alternatives](https://www.opensourcealternatives.to/badge-osa.svg)](https://www.opensourcealternatives.to)

**Your documents take care of themselves – and speak up when you need them.**

Ablago is a document management system (DMS): a digital filing cabinet for letters, contracts and invoices, at home and in a small business. It runs on your own device, is free of charge, and your data stays with you.

**Letters are recognized and filed** · **Deadlines and tasks at a glance** · **Stays with you, open and free** · **On your computer and your phone**

> [!TIP]
> <details>
> <summary><b>Quick start:</b> install Ablago in a few minutes <sub>· click to expand</sub></summary>
>
> <br>
>
> **With Docker** (PC, mini PC, Raspberry Pi, server) – a single container with Ablago and its database:
>
> ```sh
> docker run -d --name dms --restart unless-stopped --stop-timeout 60 -p 8080:3000 \
>   -v /path/to/dms/files:/data/files \
>   -v /path/to/dms/geheim:/data/geheim \
>   -v /path/to/dms/sicherung:/data/sicherung \
>   -v /path/to/dms/postgres:/data/postgres \
>   ghcr.io/motom001/dms-komplett:stabil
> ```
>
> **Debian 13 or Ubuntu 24.04, without Docker:**
>
> ```sh
> sudo apt install -y curl
> sudo curl -fsSLo /usr/share/keyrings/ablago.gpg https://apt.ablago.app/ablago.gpg
> sudo curl -fsSLo /etc/apt/sources.list.d/ablago.sources https://apt.ablago.app/ablago-stabil.sources
> sudo apt update && sudo apt install ablago
> ```
>
> Then open `http://<device>:8080`: the setup wizard guides you through the rest.
>
> **Windows:** download `Ablago-Setup-<version>.exe` from the [latest release](https://github.com/motom001/dms/releases/latest) and run it ([guide](https://help.ablago.app/installieren/aktuell/en/windows-programm/)). Ablago then opens in your browser.
>
> **umbrelOS, ZimaOS, CasaOS:** Ablago from the [Ablago App Store](https://github.com/motom001/dms-appstore) with one click.
>
> All ways, including for your NAS: **[How do I get a DMS?](https://help.ablago.app/installieren/aktuell/en/)**
>
> </details>

Instead of loose files in folders, you create **folders with structure** ("Mappen"): for the contract, the invoice, the heating system, the tradesperson. Mappen link to each other. From the heating system you find the maintenance contract, from there every invoice and the tradesperson who issued it. And Ablago reminds you of the notice period in good time.

> Ablago's user interface and its manuals are available in **German** and **English**; each person picks their language under My account. Issues and pull requests are welcome in German or English – see [CONTRIBUTING.en.md](CONTRIBUTING.en.md).

<!-- Screenshot from the manual workflow (#290): retaken with every release, sample data only. The user interface
     exists in German only, so the screenshot is German and marked as such (#574); readme.en.png follows with #357. -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://help.ablago.app/benutzer/aktuell/bilder/readme-dunkel.png">
  <img alt="Ablago filing view with its German user interface: views on the left, the list in the middle, an open Mappe with its details and documents on the right" src="https://help.ablago.app/benutzer/aktuell/bilder/readme.png">
</picture>

*Screenshot of the German user interface (German only) – the interface itself is also available in English.*

<a href="https://cdn.ablago.app/en/#neue-post-ablegen"><img alt="Video: File new post. Ablago recognizes a garage invoice, suggests its type and details, and one click creates the folder." src="https://cdn.ablago.app/videos/neue-post-ablegen.gif" width="800"></a>

**File new post, in half a minute:** Ablago recognizes the invoice and makes suggestions, you check and file it. [Full-size video](https://cdn.ablago.app/en/#neue-post-ablegen) · [all videos](https://cdn.ablago.app/en/) *(German user interface, German only.)*

## Who is it for?

- **At home:** contracts, invoices and letters in one place, deadlines such as notice periods or the vehicle inspection at a glance, and the whole family finds what they need.
- **Small businesses:** quotes, delivery notes and invoices in order, an archive that supports you in filing according to the German GoBD rules, and a template for the procedure documentation.
- **Tech enthusiasts:** Docker Compose on a NAS, mini PC or Raspberry Pi, an open interface (API), your own packages and the full export in open formats. More under [For tech enthusiasts](#for-tech-enthusiasts).

<img alt="Who we build Ablago for, on a scale from private to business: core focus on beginner families, family members and household admins; focus on looking after parents, landlords, the self-employed and small businesses; supported for mid-sized companies; not in focus for large enterprises" src="docs/handbuch/benutzer/docs/grafiken/personas-skala.en.svg" width="100%">

Ablago is built for **families** and for **self-employed people and small businesses**. It also fits well if you **look after your parents** or **rent out a few flats**. We **support** mid-sized companies; Ablago is not made for **large enterprises**. Why the self-employed and small businesses joined the focus in November 2026: many features already help exactly them (archive mode, procedure documentation, rights per role, mailboxes, deputies, sign-in via a provider, automations), and the load tests show that Ablago copes with much larger installations ([what Ablago can handle](https://help.ablago.app/admin/aktuell/en/verkraftet/)). When in doubt, simplicity for families still wins.

Whether it suits you is shown in [Is Ablago right for me?](https://help.ablago.app/en/warum/wofuer/#ist-das-dms-etwas-fur-mich) – with the [5-minute test](https://help.ablago.app/en/warum/wofuer/#der-5-minuten-test).

## What you get

- **Find things fast:** Search finds words even in scanned paper documents.
- **Never miss a deadline:** Notice periods, warranties and your own reminders show up under "To do" in good time.
- **File incoming mail quickly:** Upload, take a photo with your phone, drag e-mails from Outlook into the window, from an e-mail mailbox or from the scanner via an inbox folder.
- **Together with your family:** Everyone has their own account and sees what they are meant to see.
- **Safely kept:** Encrypted backups, an emergency sheet to print and a test restore that shows the backup actually works.
- **Your data belongs to you:** Everything can be exported at any time in open formats and is readable without Ablago.

Everything on one page: **[What Ablago can do](https://help.ablago.app/en/warum/kann/)**.

## Privacy built in

Ablago is designed for data protection (Art. 25 GDPR) – for your family's data just as for tenants and customers:

- **No telemetry:** Ablago sends no usage data, not even anonymous data and not periodically. Without your permission it never connects to the internet: you start the version check against GitHub yourself at the push of a button, and it fetches the package catalogue when you look for packages or choose **Set it up** at the end of the introduction (without internet it tries that again later, until it works or you stop it) – by itself only if you choose **Do everything, I check afterwards** and a letter needs a missing package. It uses services on the internet, such as an AI helper, only if you allow helpers with internet under **What Ablago may do**. Packages with an address of their own send nothing before you enter it. Others ask a fixed service such as the German motor transport authority; with **Do everything, I check afterwards** Ablago installs these by itself too if a letter needs them.
- **Self-hosted:** Your documents live on your device – no tracking, no advertising, no AI services. Who sees what is controlled by permissions per Mappe type.
- **Access request under Art. 15:** Everything about a tenant, customer or contact as a ZIP with a cover sheet – reviewed, redacted, with a record.
- **Retain, lock, delete:** Archive mode with deletion lock until the retention period ends, the list "Retention expired" and a recycle bin – building blocks for your deletion concept, with a template.
- **Take your data with you:** Every person gets their data – by exporting it themselves if you allow it, otherwise as an access request under Art. 15. Whoever manages Ablago exports everything (full export) – in open formats.

Software alone does not make data protection – your processes are part of it. What Ablago offers and what you handle yourself: **[Data protection in Ablago](https://help.ablago.app/admin/aktuell/en/datenschutz/)**.

## How to get a DMS

| You have … | This is how |
| --- | --- |
| a home server with **umbrelOS, ZimaOS or CasaOS** | from the [Ablago App Store](https://github.com/motom001/dms-appstore) with one click: [umbrelOS](https://help.ablago.app/installieren/aktuell/en/umbrel/), [ZimaOS](https://help.ablago.app/installieren/aktuell/en/zimaos/), [CasaOS](https://help.ablago.app/installieren/aktuell/en/casaos/) |
| a **NAS** from Synology, UGREEN, QNAP, TrueNAS or Unraid | paste a ready-made template into the Docker interface: [guides](https://help.ablago.app/installieren/aktuell/en/) |
| a **PC, Raspberry Pi or server with Docker** | [a single container](https://help.ablago.app/installieren/aktuell/en/komplett/), for advanced users [two containers with Docker Compose](https://help.ablago.app/installieren/aktuell/en/docker/) |
| a **PC with Windows** | [as a program](https://help.ablago.app/installieren/aktuell/en/windows-programm/) just for you, without admin rights, or [as a service](https://help.ablago.app/installieren/aktuell/en/windows-server/) for your whole home network. The installers are not signed yet, so Windows asks once before running them. |
| a **computer with Debian or Ubuntu** | [without Docker, using `apt`](https://help.ablago.app/installieren/aktuell/en/linux-paket/); updates come with the system's own |
| **no server of your own** | [Without your own server: Ablago at a provider](https://help.ablago.app/installieren/aktuell/en/anbieter/) – three ways and a checklist of what to look for in a provider |

All ways at a glance: **[How do I get a DMS?](https://help.ablago.app/installieren/aktuell/en/)**

## What Ablago is not

- **Not a cloud service.** It runs at your home – or, if you like, at a provider you choose yourself. The project runs no service that sees your documents.
- **No licence fees**, no subscription. Anyone who wants to can support it voluntarily.
- **Not a "GoBD-certified" archive.** For self-employed people there is an archive mode and a template for the procedural documentation (German "Verfahrensdokumentation") – tools, not a certificate.
- **Not built for large companies.**

## For tech enthusiasts

- **Design Mappe types yourself:** fields, links, tabs, title templates and result lists – in the workbench ("Werkbank"), without programming. Ready-made **packages** from the [package catalogue](https://github.com/motom001/dms-registry).
- **Incoming mail** from mailboxes (IMAP) and an inbox folder, **versioning** of documents, **advanced search** across fields and full text.
- **Permissions** per Mappe type and view with rules and a test run; **two-factor sign-in** and **sign-in via a provider** (OpenID Connect).
- **Archive mode** with deletion lock until the retention period ends, **customisable workbench** in five levels from Beginner to Everything.
- **Console** `dms` in the container for emergencies and operations, **API** `/api/v1` with API keys.
- One image for **amd64 and arm64**, public at `ghcr.io/motom001/dms`.

## Frequently asked questions

**Does Ablago cost anything?**<br>
No. Ablago is open source (Apache-2.0 licence), with no subscription, no paid edition and no features unlocked only for money. All you need is a device to run it on. If you would like to support the project, you can donate via [GitHub Sponsors](https://github.com/sponsors/motom001).

**How do I install Ablago?**<br>
On a home server with umbrelOS, ZimaOS or CasaOS with one click from the app store. On a NAS or any computer with Docker as a single container. On Debian or Ubuntu without Docker with `apt install ablago`. On Windows as a program for your PC or as a service for your whole home network. After that, the setup wizard in your browser guides you through the rest. All ways: [How do I get a DMS?](https://help.ablago.app/installieren/aktuell/en/)

**Are my documents safe with Ablago?**<br>
Ablago runs on your own device and sends nothing out: no usage data, no advertising, no AI in the core. Backups are encrypted, an emergency sheet to print helps with restoring, and a test restore shows that the backup works. Every change to the code goes through tests and security checks that anyone can look up on GitHub.

**How is Ablago different from a classic document management system?**<br>
A classic document management system organizes each document with tags. Ablago organizes by the thing it is about: the contract, the car, the heating system. Documents belong to that Mappe, Mappen link to each other, and Ablago works out deadlines such as notice periods or the vehicle inspection itself and reminds you. The detailed comparison: [Ablago and a classic document management system](https://help.ablago.app/en/warum/vergleich/)

**Can I bring my existing documents?**<br>
Yes, as files: upload them or put them in the inbox folder. Ablago recognizes the text and suggests where they belong. A migration from another document management system that carries over tags and fields does not exist yet. And the other way round: with the full export you can take everything out of Ablago at any time, in open formats.

## Manuals

All manuals are available in German and English; the English pages are marked as machine-translated, improvements welcome.

- **[What is a DMS for?](https://help.ablago.app/en/warum/wofuer/)** – when it helps in everyday life, with a self-check.
- **[How do I get a DMS?](https://help.ablago.app/installieren/aktuell/en/)** – installing on a home server, NAS or any computer with Docker.
- **[User manual](https://help.ablago.app/benutzer/aktuell/en/)** – working in the Library: folders, documents, search, tasks, profile.
- **[Administrator manual](https://help.ablago.app/admin/aktuell/en/)** – setup and operation, updating and backing up, workbench, troubleshooting, API.
- **[Developer manual](https://help.ablago.app/entwickler/aktuell/en/)** – contributing: way of working, architecture, packages and release.

Inside Ablago, **Hilfe** (help) in the menu under your own name leads there. What was added in which version is listed in the **[releases](https://github.com/motom001/dms/releases)**.

## Docker and image tags

The images under `ghcr.io/motom001` are public; you do not need to sign in to the registry. To get started, **one container** with Ablago and its database is enough ([template](deploy/komplett/docker-compose.yml), [guide](https://help.ablago.app/installieren/aktuell/en/komplett/)). For advanced users there are **two containers** with a separate database ([template](deploy/nas/docker-compose.yml), [guide](https://help.ablago.app/installieren/aktuell/en/docker/)). How the two differ: [One or two containers?](https://help.ablago.app/installieren/aktuell/en/#ein-oder-zwei-container)

Which image tag (the same applies to `ghcr.io/motom001/dms-komplett`):

| Tag | Points to | For whom |
|---|---|---|
| `:stabil` | the tested version, one to two weeks after the release | default in all templates |
| `:latest` | the most recently released version, moves with the weekly release (Tuesdays) | anyone who always wants the newest |
| `:<version>` | exactly this version, e.g. `:0.290.14` from the [releases](https://github.com/motom001/dms/releases) | anyone who decides when to update |
| `:main` | every state of `main`, even without a release | for testing only |

Without a tag, Docker uses `:latest`. Don't mix them up: the “Latest” marker on the releases on GitHub is on the stable version (`:stabil`, “(stabil)” in its title), the image tag `:latest` on the newest. Everything else is in the administrator manual under [Setup and operation](https://help.ablago.app/admin/aktuell/en/installation/) and [Updating and backing up](https://help.ablago.app/admin/aktuell/en/aktualisieren/#image-tag).

## Security and openness

Ablago manages personal documents – which is why everything can be checked openly: the source code, how it is built and what is checked along the way. Automatically checked are our code (CodeQL), the libraries (Dependabot, `npm audit`), the finished images (Trivy) and secrets committed by accident (secret scanning with push protection). Every image carries a signed **provenance attestation** and a **bill of materials** (SBOM); how to verify them and how to **report a vulnerability confidentially** is described in [SECURITY.en.md](SECURITY.en.md). The [OpenSSF Scorecard](https://scorecard.dev/viewer/?uri=github.com/motom001/dms) regularly and publicly rates how the project handles security. Which other checks and measurements there are – smoke tests, accessibility, load test – and where the results are: **[How Ablago checks itself](https://help.ablago.app/admin/aktuell/en/selbstpruefung/)**.

## Requests and bugs

As an [issue](https://github.com/motom001/dms/issues/new/choose) in the form of a user story with acceptance criteria – in German or English. What gets implemented is what has moved from status *Draft* to *Backlog*. What comes next and in which order is in the [roadmap](ROADMAP.md) (German). How contributing works is described in [CONTRIBUTING.en.md](CONTRIBUTING.en.md) and in the [developer manual](https://help.ablago.app/entwickler/aktuell/en/).

## Join in

You use Ablago? **[Tell us how](https://github.com/motom001/dms/discussions/new?category=show-and-tell)** – voluntarily, with a short form, all fields optional. What others have told is listed under **[Who uses Ablago?](https://github.com/motom001/dms/discussions/categories/show-and-tell)**. Ablago itself reports nothing: no telemetry, not even anonymous.

## Development

Requirements: Node.js 26 (LTS), Docker.

```sh
npm install
docker compose up db            # only the database
ABLAGO_DATABASE_URL=postgres://dms:dms@localhost:5432/dms npm run dev -w server
npm run dev -w web              # user interface at http://localhost:5173
```

Tests: `npm test`. Architecture, tests against PostgreSQL, packages and the way to a release are described in the [developer manual](https://help.ablago.app/entwickler/aktuell/en/).

**New version:** Increase the version number in the three `package.json` files and write `docs/releases/v<version>.md` – release, image, manual and the screenshot above are created automatically after the merge. While doing so, briefly check whether "What you get", "For tech enthusiasts", the frequently asked questions and the quick start are still correct – in both language versions of this README; everything detailed belongs in the manual, not here.

Important: **Do not commit real documents or personal data** – only code and sample data.

## Support

Ablago is and remains free to use. If you would like to support development voluntarily, you can do so via [GitHub Sponsors](https://github.com/sponsors/motom001) – once or monthly, with an amount of your choice. Donations from personal GitHub accounts arrive without deductions. In the application, the note appears only in the workbench, not in the filing view.

### How the project is funded

Development costs time and money – for test devices, servers and tools. Part of that is meant to come back through voluntary support, without the software ever costing anything or setting conditions:

- **Donations** via GitHub Sponsors are the preferred way: voluntary, open and without anything in return.
- **Test devices** I gladly accept, for example from manufacturers of NAS and mini servers. Whoever provides a device gets my honest opinion – including critical opinion – and does not buy a recommendation with it.
- **Recommendations** I only make for devices I use or have tested myself, and I give reasons. Should I ever use affiliate links, they are labelled as such right at the link, do not change the price and have no influence on my assessment. The application itself contains no advertising and no affiliate links.

## License

[Apache License 2.0](LICENSE) (Apache-2.0), notices in [NOTICE](NOTICE). Versions up to and including 0.92.0 are licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-only).

Anyone may use, modify and redistribute Ablago, including in their own products. Whoever redistributes it includes the license and the notices from NOTICE and marks modified files. Publishing the source code of a modified version is not required.
