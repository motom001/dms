# Packages {#pakete}

A **package** brings ready-made folder types, views and, if you like, sample folders – for instance the Basis package with the folder type "Organisation" for companies, authorities, doctors and insurers. Instead of building field by field in the Workbench, you install it with a few clicks under **Workbench → Packages**.

Packages come from the **official catalogue** of the Ablago project ([dms-registry](https://github.com/motom001/dms-registry)). Every package there is open source and has been approved by the maintainer. Most are **configuration packages** (folder types, views, examples). Packages with code can be installed and configured, but their code only runs with the package runner.

## Fetching the catalogue { #katalog-abrufen }

Ablago queries the catalogue **at the push of a button**. It does so by itself in one case only: if you chose [**Do everything, I check afterwards**](was-ablago-darf.md#fehlende-pakete) and a letter needs a missing package. Click **Fetch catalogue**. As soon as a package is installed, the same button is called **Look for new versions** – it fetches the official catalogue and the switched-on [further sources](#expertenmodus-weitere-kataloge-und-hochladen) and checks whether there is something newer for installed packages. The button then shows when the catalogues were fetched and what came of it: “Fetched at 14:32 · 3 new versions” or “Everything up to date”. If no catalogue could be reached, it says so there; Ablago gives the reason above the list. The list has three **tabs**, each with its count:

- **Installed** – packages in this installation, with version and origin, below them [Included with Ablago](#von-ablago-mitgeliefert)
- **New versions** – only the installed packages that have something newer, with [Update all](#alle-pakete-aktualisieren) above them. When the search finds new versions, Ablago opens this tab by itself
- **Available** – packages from the catalogue that aren't installed yet, all in one list; the number at the tab is the number of entries:
    - at the top **Recommended for you** – the catalogue's recommendations without what is already installed; if you also use Ablago for work (feature under [Workbench → Settings → Own organisation](organisation.md#nutzung)), packages for work such as Compliance are added. If an older catalogue has no recommendations, Ablago takes the preselection of the setup assistant.
    - **Add-ons** such as the additional languages of text recognition indented under their package; if that is already installed, in the section **Add-ons for …**
    - **More packages** and at the end **Languages** (interface languages)
    - what [What Ablago may do](was-ablago-darf.md) does not allow, with the reason and without a tick box. **Allow …** leads to the setting and back from there; what you have ticked stays ticked
    - the **search field** above finds everything – name, description and ID, including languages and add-ons

![Workbench → Packages: “Recommended for you” and “More packages”, above them the search field](bilder/werkbank-pakete-verfuegbar.png)

A click on a package shows name, description, version, licence, author, the required Ablago version, dependencies, links to the README and the changes and, in the tab next to it, [What comes with it](#was-mitkommt).

Ablago loads the catalogue from `https://catalog.ablago.app/katalog.json` and checks its **signature** (see [Origin](#herkunft-signiert-oder-nicht)). It only follows redirects to `https://` addresses. For this, Ablago itself must be able to reach the internet. Ablago can't configure a proxy for outgoing requests. Without internet access you upload a package as a file (see [Expert mode](#expertenmodus-weitere-kataloge-und-hochladen)).

If you only let Ablago reach certain addresses (firewall list, outgoing filter on the NAS), it needs these three:

- `catalog.ablago.app`: catalogue and signature
- `github.com`: package files are release files on GitHub; GitHub redirects once from there
- `release-assets.githubusercontent.com`: target of that redirect

GitHub may change the redirect target. In that case, the address Ablago names in the error message when loading is what counts. Each package's checksum is in the signed catalogue; where the file lives doesn't change the check.

GitHub counts how often a release file is downloaded; the numbers in the catalogue come from there. Ablago sends nothing for this: no identifier, no version, only a fixed user agent.

## Installing { #installieren }

[What Ablago may do](was-ablago-darf.md) decides which packages can be installed. If a package or an update is above it, the preview says why in words and offers **Allow …**; it is then not installed.

1. Choose a package in the tab **Available**. The version is shown as text, e.g. "1.1.4 · latest"; you only pick an older one if you want to, with **Other version**.
2. Click **Install …**. The process opens in a **large window** over the page, like a setup assistant; **✕**, **Esc** or **Cancel** close it without installing anything. If the package has **add-ons**, a link on its page such as **Weitere Sprachen (10)** leads to them in the list; tick them there together with the package, then everything comes [in one run](#mehrere-pakete-auswaehlen).
3. **Nothing to decide?** Then installing starts at once. If a package wants permissions, needs settings or a name is already taken, Ablago shows an **overview** first. There are steps of their own before it only for what it can't do without; then the way is at the top, and at the bottom always in the same place **Back** and the button naming the next step:
    - **names** that already exist: if there is already a folder type or a view (at the top level) with the same name, Ablago suggests another, e.g. "Organisation (Basis)". Everything else gets the name from the package, without asking. Who already has the name (a package, created yourself, a package earlier in the run) is listed before **Install** under **Names already in use**; if a conversion takes over the existing type, that is not a conflict
    - **settings** without which a package doesn't run – or **Fill in later** (see [Settings](#einstellungen))
4. The **overview** shows what will be installed and how much Ablago downloads for it, and sums up the permissions (see [A package's permissions](#rechte-eines-pakets)):
    - what goes **to the internet** and anything else that is sensitive: handing content to a service on the net, reading parts of the setup or records, working with backups. This needs a tick of its own, **I allow this.**
    - what reads or changes **folders and documents**. Equal permissions of several packages are listed once, with the names of the packages
    - everything else in **one line**
    - **automations** that come along: how many are on; **View and change** shows the switches
    - **sample folders** – only if you set the tick; if they bring **example documents**, their number and size are shown (see [Examples](#beispiele))
    - under **Details** the versions, every single permission, what will be created, and the package's notes, e.g. whether it uses folder types from Ablago
5. Click **Install**. With it you allow the permissions shown. Only now does Ablago download the packages.

Permissions, settings and size are in the signed catalogue. When installing, Ablago compares them with the archive: if it says something else, Ablago doesn't install the package. Only for older versions and catalogues without these details does it download the archive for the overview already.

Before creating anything, Ablago checks:

- whether **its own version** fits (otherwise [update](aktualisieren.md) Ablago first),
- whether all **dependencies** are installed and in a fitting version,
- whether a **name** is already taken – also by a folder type of a dependency that would be installed along. This already shows in the preview; you change names of the package itself there, a dependency you install on its own first,
- whether the downloaded archive matches the **checksum (SHA-256)** in the catalogue. If it doesn't, Ablago installs nothing.

Creation uses the same functions as in the Workbench, with all validation rules. Folder types from packages have the [identifier](mappentypen.md) `package:key`, e.g. `basis:person` – so packages don't get in each other's way, even if the package ID and the key contain an underscore themselves (formerly `basis_person`; during the update Ablago converted all identifiers). Your own folder types have an identifier without a colon. Ablago resolves links to other packages' folder types. **If something fails, Ablago undoes everything** – nothing is left half-created.

### Selecting several packages { #mehrere-pakete-auswaehlen }

In the tab **Available**, every package from the official catalogue has a **tick box**. That way you install many packages at once, for instance if you skipped the setup:

1. Click **Fetch catalogue** (or **Look for new versions**) and open **Available**. Below the search field you see how many packages there are.
2. Tick what you need. **Select all** takes a whole section or all search results; you tick add-ons one by one, the button is then called **Select all without add-ons**. The selection stays, even if you search on, change the tab or look at a package.
3. Click **Install … packages …** in the bar at the bottom. In the large window [the same process](#mehrere-pakete-in-einem-schritt-installieren) follows as for one package, only for all of them together. One run takes up to 50 packages.

What did not work stays ticked. If a package does not fit your Ablago version or is not allowed, it can't be ticked; the row says why. Packages from [further sources](#expertenmodus-weitere-kataloge-und-hochladen) are installed one by one.

### Installing several packages in one step { #mehrere-pakete-in-einem-schritt-installieren }

Whether a package with its dependencies, text recognition with three languages or ten packages in the [setup assistant](installation.md#pakete-dazuholen) or from a [bundle file](#pakete-ohne-internet-installieren): Ablago installs everything in **one process** – without a chain of questions per package.

1. **Selection:** the packages as tiles like in the catalogue – with icon, short description and download size; at the top you can filter by **category** (what you have already chosen stays visible). The selection looks the same in the setup assistant. What a package needs comes along automatically and is marked "comes along – needed by …" – **also packages with code**. A package's **add-ons** (packages that extend it, e.g. the additional languages of text recognition) appear as ticks directly below it as soon as you choose the package; every add-on stays a package of its own with its own version and its own update.
2. **Every question once, with an exception per package** – each in a step of its own, and only the steps that are needed:
    - **Origin** (only outside the official catalogue or without a valid signature, or when a package names a publisher for the first time): one tick for all.
    - **Names:** only folder types and views whose name is already taken.
    - **Settings:** the required fields of all packages, one box per package. A service address is never preset – **Take over example** enters the package's example, and you confirm the addresses with a tick. With **Fill in later** the package is still installed but shows **Settings needed**, and the [Workbench overview](uebersicht.md) shows you the task "… still needs settings" until you have filled them in.
3. **Overview** and **one** button "Install … packages": the permissions of all packages in simple sentences, equal ones summed up; anything sensitive (network, content to services, setup, records, backups) needs **one** tick for all. Every package still only gets its **own** permissions and its own service account. Below that the bundled **automations** and the **sample folders**: one tick for all, under **Deselect per package** you take out individual ones.

From the list **Available**, installing starts at once if none of the packages needs permissions, settings or another name. The list shows the size next to each package, and the button the sum with everything that comes along.

Ablago checks everything **before the first package**: origin, permissions, names, settings and service addresses. If anything is missing, it installs **nothing**. Then it proceeds package by package, dependencies first. If a package still fails (e.g. an invalid example), **this package is completely undone**; the others continue to be installed. Only packages that need the failed one drop out, with a reason. If a package can't be loaded (e.g. no connection) or its archive says something else than the catalogue, Ablago skips only that one and what needs it. At the end the result names what is installed and what isn't, each with a reason; you add what is missing later under **Workbench → Packages**.

**Goes on without the page:** Ablago installs on the server. You can leave the page, reload it or close the browser as soon as it says **Package … of …**. **Workbench → Packages** shows how far it is and then the result, until you click **Continue** (for one day at most). While one installation is running, no second one starts.

**Check now:** If a package with filled-in settings has its own check (e.g. **Test connection** for a backup target), it is right on the result page – so you notice a wrong key or address while the provider's page is still open. The result appears green or red below the button, with the same text as later in the package's settings; next to it, **Change settings** takes you there. The package stays installed even if the check fails. The check can't run before installing: Ablago only runs installed, verified code, and a package may only reach the network at the address you confirmed. In the setup wizard the check is at the end of the setup, next to the emergency sheet.

Your confirmation only applies to **exactly the permissions you saw**. If they change before the click (e.g. because the catalogue now has a new version with more permissions), Ablago shows the new permissions and asks again. While an installation is running, other installations, updates and removing packages wait – also on a second server with the same database.

**Later on:** under **Workbench → Packages → *package*** the add-ons that exist for it in the catalogue (e.g. **Further languages** for text recognition) are behind a link with their number. It opens **Available** with only these add-ons; tick them there. **Show all** brings back the whole list. The [text recognition](texterkennung.md#weitere-sprachen) page suggests languages that occur in your documents.

Folder types from packages carry a chip with the package icon and the package's name after their name in **Workbench → Folder types**. You can then adjust them like any other folder type.

### Via the catalogue website { #uber-die-katalog-webseite }

The catalogue also exists as a website: [Package catalogue](https://catalog.ablago.app/) (also on the manuals' start page). There you see per package the description, what is created, permissions, changes and older versions.

1. Click **Install in my Ablago** at the package.
2. The first time, the page asks for the **address of your Ablago**, e.g. `https://dms.example.org`. It only remembers it in your browser; you change it via **Ablago address** at the top. The website sends nothing to your Ablago and stores no credentials.
3. Your Ablago opens **Workbench → Packages** with the **preview** of exactly this package (address `…/werkbank/pakete?installieren=<package>@<version>`). If you aren't signed in, you sign in first and then land there again. Other users see a notice that only people who may administer Ablago install packages.
4. Ablago fetches package and checksum **itself from the official catalogue** – details in the link pointing to other sources don't count. If the package or the version doesn't exist there, Ablago says so.
5. Installation only happens **when you click "Install"**. The link alone changes nothing. If the package is already installed, the preview shows this; it offers an update if the link names a newer version.

### Viewing in the catalogue { #im-katalog-ansehen }

Under **Workbench → Packages**, above the list **Available**, is the link **View in catalogue**; for every package from the official catalogue it is additionally under **More** for exactly this package's page. The link opens the catalogue website in a new tab and gives it **your Ablago's version**. The website then immediately shows which packages fit your Ablago and filters by this if you like – you don't have to look up and type in the version.

**What is transmitted:** nothing except the page request itself, as with any other website. The version is in the address's **fragment**, i.e. after the `#`, e.g. `https://catalog.ablago.app/#dms=0.146.0`. The browser never sends this part to the server; it is in no access log. Only the catalogue page's script reads it in your browser, remembers the version there and immediately removes the fragment from the address again, so that it doesn't travel along with a shared link.

- The fragment contains **only the version** – no address of your Ablago, no household name, no list of your packages, no identifier.
- The link opens without a **referrer** (`rel="noopener noreferrer"`): the catalogue page doesn't learn which address you come from and has no access to your Ablago's tab.
- If the official catalogue can't be reached right now (after **Fetch catalogue**), instead of the link there is a notice about [packages without internet](#pakete-ohne-internet-installieren).
- Further catalogues from [expert mode](#expertenmodus-weitere-kataloge-und-hochladen) have no known website; the link only exists for the official catalogue.

### Badges: maintained, compatible, tested { #plaketten }

On a package's page you find the row **Checks**. The catalogue fills in these badges itself every day. Nobody rates anything here, and Ablago reports nothing to the catalogue for it.

- **Maintained by the Ablago project** or **maintained by the community:** who looks after the package.
- **Orphaned:** the maintainer has not responded for three months. The package gets no fixes for now. Someone else can take it over.
- **Works with Ablago …:** the package works with the Ablago you are using now. **Does not work with Ablago …** names the version it fails with: yours, or a newer one the catalogue has already checked.
- **Tests passed** or **Tests failed:** the catalogue installed the package as a test with the newest Ablago version – with the date.

The **Available** list only shows the warnings: **Orphaned** and **Tests failed**.

## Origin: signed or not { #herkunft-signiert-oder-nicht }

The Ablago project **signs** the official catalogue. Because the catalogue contains every package's checksum, a single signature proves that all packages in it come from the Ablago project. The **preview** therefore shows a line **Origin** before every installation:

| Origin | Meaning | What you do |
| --- | --- | --- |
| **signed by the Ablago project** (catalogue of …) | Catalogue and package demonstrably come from the Ablago project and are unchanged. | Nothing – install. |
| **signed by the provider of this catalogue** | A [further catalogue](#expertenmodus-weitere-kataloge-und-hochladen) with its own key whose fingerprint you have confirmed. | Nothing – you trusted the provider when adding it. |
| **not signed** | Nobody proves where the package comes from. | Only install if you know the source; you confirm the origin with a tick. |
| **Signature invalid** | The catalogue has been changed or isn't from the Ablago project. Ablago records this in the log. | In case of doubt don't install, and fetch again later. Installing only works with explicit confirmation. |
| **Signature couldn't be fetched** | Ablago got the catalogue but not the signature next to it (for example a network problem). The origin isn't checked. | Fetch again later. Installing only works with explicit confirmation. |

**Official only with a valid signature:** the official catalogue only counts as official with a valid signature. If it is missing, invalid or can't be fetched, Ablago treats the catalogue like an outside source: you confirm the origin, and its packages don't get the publisher `app.ablago` (packages that claim to be `app.ablago` are then not installed at all). Packages from further sources, uploaded packages and bundle files without a signature still work with confirmation, as before.

**Older catalogue:** Ablago remembers which state of the catalogue it last saw signed. If it then gets an **older** catalogue online, it doesn't accept it, even without a valid signature. That way nobody can slip in an old catalogue with a package version that has since been corrected. The message names both times. Usually fetching again later helps; if it stays like this, report it to the Ablago project.

The fingerprints of the real keys are in the [security policy](https://github.com/motom001/dms/blob/main/SECURITY.md).

### Publisher { #herausgeber }

Next to a package's name is its **publisher**, e.g. "Contracts · app.ablago" – in the list, in the catalogue, in the preview and in the installation flow. The publisher is a reversed domain: the official packages have `app.ablago`, packages from other providers their domain, e.g. `org.example`.

- **No replacement by others:** if a package is already installed, Ablago doesn't accept a package with the same ID from a **different** publisher – neither as installation nor as update, not even uploaded. The message reads something like "Another package “vertraege” from app.ablago is already installed …". If you really want to switch, remove the installed package first.
- **`app.ablago` only official:** Ablago only installs a package that claims to be `app.ablago` (or `app.ablago.…`) from the official catalogue, from a bundle file with its signature or as a file whose checksum is listed there.
- **Other publishers in the official catalogue:** companies, associations and individuals can offer packages there too. Before adding a package, the Ablago project checks the package and whether the publisher belongs to it – not the service it may use. The preview and the package page then say "This package is not published by the Ablago project but by org.example."
- **Other publishers from other sources are not verified:** Ablago shows them as "Publisher according to the package: org.example – not verified" – only the package itself says so. For a further catalogue with its own key, Ablago binds the publisher to that key; it won't take an update with a different key. The publisher is always shown in full.
- **Add-ons and dependencies:** a package with a dot in its ID (e.g. `texterkennung.fra`) must come from the same publisher as the package before the dot. A dependency only counts if the installed package comes from the same publisher or from the Ablago project – a foreign "basis" never replaces the official one.
- **Older packages** don't name a publisher yet. Then the publisher of their catalogue applies: from the official catalogue that's `app.ablago`, and only its signature proves it. For other sources it is unknown; then, as before, the protection is that updates only come from the same source. If such a package names a publisher for the first time with an update, the preview asks explicitly ("From this update on, … counts as the publisher of this package"); without the tick there is no update. After that this publisher applies.

## Installed packages { #installierte-pakete }

### The page of a package { #paketseite }

The page looks the same for every package, including what is [included with Ablago](#von-ablago-mitgeliefert). A tab without content does not appear; the overview is always there.

| Tab | What is in it |
| --- | --- |
| **Overview** | version, origin, licence and how the package is doing. Last comes **Manage package** with [Pause](#anhalten) and [Remove](#entfernen). |
| **How to use it** | the [quick guide](#so-nutzt-du-es) |
| **Settings** | everything you can [change](#einstellungen) |
| **Try out** | a [trial run](#ausprobieren) with a document |
| **What comes with it** | what the package [brings](#was-mitkommt) |
| **Offers** | what the package can [take over for Ablago](#wer-macht-das) |
| **Activity** | what the package [has done](#verlauf) |
| **Versions** | who changed which setting and when, with [Restore](fassungen.md) |

Per package Ablago remembers version, **origin** (the catalogue), **publisher**, when and by whom it was installed or updated and which folder types and views belong to it. These details are part of the [backup](sicherung.md) and of the [full export](export.md) (`struktur/pakete.json`). Installing, updating and removing are in the log.

### What comes with it { #was-mitkommt }

On a package's page, in the preview and in the [joint flow](#mehrere-pakete-in-einem-schritt-installieren) (expandable per package) there is **What comes with it** – the same points in the same order as on the package page in the [catalogue](#im-katalog-ansehen):

- **Folder types** with the number of their fields and a line of description, **views**
- **Included folders** ([defaults](#vorgaben)) per folder type and text templates to fill in
- **Examples** and **words with the same meaning** for search
- **Automations** in plain words: “When 60 days before “End” (Tenancy), checked at 07:00 → To do for “Responsible” (otherwise the person who created the folder)”, plus **once per date** or **recurring** and whether the package suggests switching them on right away
- **Automation templates** with their cards and **actions in the “Folder” menu** with the permissions they need
- **Settings** – sections and fields
- finally **permissions and network**: no code, code without or with access to network and internet; on the page of an installed package with code, the permissions in detail

![Package page with the quick guide after installation and “What comes with it”](bilder/werkbank-pakete-mitkommt.png)

For an installed package, a click on a folder type or view takes you there; anything you deleted is marked **(deleted)**.

On an **update**, everything that comes with the new version is marked **new in this version**. Before installation the package page only knows what the catalogue tells (folder types, views, examples); the preview shows everything else when you install. Packages installed before this Ablago version show it completely after the next update. Tours and tips from packages will follow as soon as the package format knows them.

### How to use it { #so-nutzt-du-es }

If a package brings a **quick guide** (three to five short steps), Ablago shows it **once right after the installation** at the top of the package page – with **Close**. After that it is in the **How to use it** tab. Ablago shows it in your language, otherwise in German. Big topics are not explained in the guide but in a tour.

## Included with Ablago { #von-ablago-mitgeliefert }

What Ablago itself does with documents is under **Workbench → Packages** in its own section **Included with Ablago** – below the installed packages, in the same row as a package and with the label **Ablago**:

| Name | Does | Settings on the page |
| --- | --- | --- |
| Text from PDF and text recognition | Read text (text layer of PDFs) | [Text recognition](texterkennung.md#werkbank-suche-und-volltext) and [search](suche.md#tippfehler-und-meintest-du) |
| Archive version (PDF/A) | Convert to PDF/A (takes originals that already are PDF/A) | Status of the [archive version](texterkennung.md#archivfassung-pdfa) |
| Convert | Convert to PDF (JPEG, PNG) | [Other file types](texterkennung.md#andere-dateitypen) |
| Edit PDF | Rotate and arrange pages, merge PDFs, shrink PDF, redact | [Shrink new PDFs automatically](speicherplatz.md#neue-pdfs-automatisch-verkleinern) |
| Letter layout | Create letter from text, create letter from template | – |
| Read e-invoice | Read e-invoice (XRechnung, ZUGFeRD) | – |

The page of an entry is built like [that of a package](#paketseite): the **Overview** shows what it does (for which file types) and, under **Manage package**, the **switch**; its settings have a tab of their own. The technical names are under *For experts* when expanded. None of it can be removed. The search field of the bar also finds the pages under older names.

**Switching off:** before switching off, Ablago says what will be missing and whether another installed package takes over, e.g. "Without “Text from PDF and text recognition”, Ablago no longer reads the text of new PDFs … No other package for this is installed." – with **Search the catalogue …**. When switched off, the row stays in the list with the label **off**. Where Ablago then needs the task, instead of an error it says "nobody does this here at the moment" with the address in the catalogue; text recognition skips new PDFs with this reason.

Whoever manages packages can switch these on and off. Whoever may only manage *Text from PDF and text recognition* can still open its page and those of the archive version, *Convert* and *Edit PDF*, but only sees the switch.

### Who does this? { #wer-macht-das }

If more than one can do a task – Ablago and an installed package –, the section **Who does this?** is on the right of **Workbench → Packages**: per task, who does it and for which file types. The default is **Ablago**. If there is no choice for any task, the section is missing. On the page of a package that can take on tasks, the tab **Offers** shows which ones and who does them at the moment, with the way here.

## Examples { #beispiele }

Many packages bring **sample folders** with invented data so that you can see what belongs in a folder. They can also bring **example documents** – for instance a maintenance contract and two invoices for the folder "Heating". Both are only created if you set the tick **Sample folders** when installing; an update creates no examples.

- **As if uploaded:** the documents land in the tab the package names and get a preview, full text (text recognition) and – if you have switched it on – an archive version, exactly like a document you upload yourself. Origin: *from a package*; the date is the date from the package.
- **Only safe file types:** PDF, PNG and JPEG, each at most as large as when uploading. All of them together count towards a package's size limit (128 MB).
- **Quiet:** sample folders and their documents trigger no [automations](automatisierungen.md) and no folder events. Packages that process files (such as text recognition or *Local AI – similarity*) still get the documents – otherwise they would lack the text.
- **Removing again:** under **Workbench → Packages → *package***, **Remove examples** permanently deletes all of the package's sample folders **together with their documents**, without the Bin – as long as they are **unchanged**. Examples you have changed (fields, documents, notes) or that one of your folders refers to **stay** as normal folders; Ablago names them. When you [remove](#entfernen) the package, the same happens automatically. The deletion log records the removed examples as "package examples removed".
- **Backup:** example documents are normal documents – they are in the [backup](sicherung.md) and the export until you remove them.

For packages from older versions, Ablago doesn't know the examples as such; you delete them like other folders.

## Presets { #vorgaben }

Some packages bring **presets**: folders to **keep**, not to try out. The *Contracts* package, for instance, creates the usual **contract types** – electricity, gas, mobile, rent, insurance … – with typical periods and templates such as a cancellation letter. Unlike [examples](#beispiele), presets **always** come along (no tick) and are real data of your Library.

- **In the preview:** under **Presets** you see per folder type what will be created. If the package supplies presets in folder types of **another package** or attaches templates to its presets (for instance *Vehicles* the contract type "Car purchase contract" in *Contracts*), the box **Adds to folders of other packages** says so as well – with the package's name. If that package comes from another publisher, the preview says so explicitly.
- **Marking:** a preset shows "Preset from the package *Contracts*" above the tabs – the same badge as for notes from packages. Otherwise it is an ordinary folder: you can change it, delete it and attach documents; permissions apply as for every folder of its folder type. The history names the package's account ("Package Contracts") as creator.
- **Language:** if the package brings texts in several languages, Ablago creates the presets in the **installation's language** (see [Languages](sprachen.md)) – "Electricity" instead of "Strom" when it is English.
- **Templates:** presets can bring **text templates** (plain Markdown, e.g. "Cancel tenancy.md"). They are stored as documents in the preset's tab, origin *from a package*. Templates are plain text: no HTML, no images, links only `https://`, at most 256 KB per template – Ablago checks this again when installing. Users turn them into a PDF letter via **Folder ▾ → Letter from template …** ([user handbook](https://help.ablago.app/benutzer/aktuell/en/versenden/#brief-aus-vorlage)); the template itself stays unchanged.
- **Quiet:** presets trigger no [automations](automatisierungen.md) and no folder events when installing – like examples.

**Updates** add new presets and templates. A preset that is still exactly as the package created it gets the new version. **If you changed it, it stays as it is** – the preview then says "changed by you – stays as it is; the new version in the package is not applied". **If you deleted a preset, it stays deleted**; an update doesn't create it again. Nothing is created twice: every preset has a fixed key by which Ablago finds it again.

**Removing** the package:

- Presets that are **in use** – another folder refers to them, they have notes or documents that don't come from the package – **stay**. In the package's own folder types they prevent the removal; Ablago names them ("The preset "Rent" is still in use").
- Unused presets in the package's own folder types go with the package.
- Unused presets in folder types of **other** packages: Ablago **asks** – **Remove them too** or **Keep** (then they stay as ordinary folders).
- Templates the package attached to presets of other packages go with it – **only those**; whatever you or other packages put there stays.
- Presets that stay keep their key: if you install the package again later, it takes them back in instead of creating them twice (preview: "already exists – taken back in without changes"). It doesn't change them.

The deletion log records removed presets as "unused package presets removed".

## Updating { #aktualisieren }

**Look for new versions** queries the catalogues (at the push of a button) and marks every installed package for which there is something newer, with the new version; the tab **New versions** shows only those. In the package, **Update to … …** opens a large window with the preview: what is added, and a link to the changes. After the update the marker disappears at once; if there is an even newer version by now, that one is shown.

**New add-ons** for installed packages (such as "Abruf beim KBA" for the package Fahrzeuge) are shown by Ablago after the search at the top in a notice of their own: "New for Fahrzeuge: Abruf beim KBA". The button then also says "1 new add-on". Ablago never installs such add-ons by itself, because some fetch data from the internet. **View and install** opens the add-on (with several, the list **Available** with only these add-ons). **Hide** is remembered by your browser; if another add-on comes along later, it shows up again.

**Additional languages** (text recognition, translation) are only listed there if you have documents in that language, e.g. "additional language French (12 documents)". You find all others under **Available** with their main package. With **Do everything, I check afterwards**, Ablago installs fitting languages for text recognition itself during the search, see [What Ablago may do](was-ablago-darf.md#zusatzsprachen).

The update runs **in steps like installing**: the step bar at the top, **Back** and **Next: …** at the bottom, **Update** last. There are only the steps the update needs:

- **Origin** – for packages outside the official catalogue or when the package names a [publisher](#herausgeber) for the first time; one tick.
- **Permissions** – only if the [permissions](#rechte-eines-pakets) of the code have changed, in the same short sentences as when installing. There is a tick only if **sensitive** permissions are new (such as data to a service on the internet). Otherwise you allow the changed permissions with **Next**.
- **Restructuring** – if the package [restructures](#umbau), with its questions.
- **Names** – if a new folder type or view would get a name that already exists.
- **What changes** – always last: what comes along, new settings, changed automations, services on the internet with the way to fine-tuning. Choices such as “replace view” or “keep field” are preset and sit under **Adjust**.

So if an update changes nothing about permissions, origin or restructuring, it is one click on **Update**. The checks on the server stay the same.

An update brings what the package brings new or changed – unless it [converts](#umbau); then the preview says so explicitly:

- new folder types and views,
- new fields and tabs on existing folder types,
- on existing fields where you have not set anything yet: fill from document, use for finding again, take over when selecting, formats and limits, labels, calculated fields and sections,
- **changes to existing folder types** – see [Folder types during an update](#mappentypen-beim-update),
- new [presets](#vorgaben) and templates; unchanged presets get the new version,
- new versions of the package's **views** – only for views that are still as the package created them.

It **overwrites nothing** you have changed yourself: if you renamed a folder type, added fields or deleted a view, that stays so.

### Folder types during an update { #mappentypen-beim-update }

Ablago remembers for each folder type how the package last wrote it – per **part**: the details of the type (title template, description, plural, “how to recognise it”), each field and each tab. An update takes over what has changed in the package **as long as you have not changed that part yourself**:

- **title template**, description, plural and “how to recognise it”,
- on fields the **label**, help text, limits, “no longer required”, fill from document, translations and the **choices** – new ones are added; one the package no longer lists only goes if no folder uses it,
- the **order of the fields** in a tab.

If you changed a part, it stays as it is. The preview says so (“Field “Balance” (help text) – changed by you, stays as it is”); with **Replace with the version in the package anyway** you take the package's version after all. What you created yourself always stays.

If the update brings a field with a key you already used yourself in the folder type (or one that belongs to another package), it does not change anything about it. The preview says so: “You added “IBAN” yourself – not taken over.” or ““IBAN” belongs to the package *Filialen* – not taken over.” Where a field comes from is shown at the field in the folder type ([Where a field comes from](mappentypen.md#herkunft)).

**Fields the package no longer brings** are dropped – without asking, and without anything being lost:

- Without values the field simply goes.
- If folders have values there, the preview says so (““Period” is dropped – the values from 12 folders will then be in their notes”). After the update the value is in the note of each folder, headed “From the update of “Finances” 3.1.0:”, and in its history. The value itself stays on the folder (under “values without field definition”).
- If the package only renames the field, the values move into the new field (““Period” is now called “Billing period””).
- With many folders this runs **in the background**, in batches; the interface stays free. Until it is done, the folder type shows “Update of “Finances” is being taken over (412 of 735)”. If Ablago restarts in between, it continues there.
- If you changed the field, it stays (with **Remove anyway** if you wish). If you want to keep it as your own field, tick it under **For advanced users: keep**; the package then no longer looks after it.
- **Way back:** the version of the folder type before the update is kept under [Versions](fassungen.md). **Restore** brings the field back – with its values; the notes stay for reference.

**Tabs the package no longer brings** stay – unless you remove them. The preview names each one (“The package no longer brings the tab “Warranty” …”) with the checkbox **Remove tab “Warranty”**; it is unticked. If you tick it, the tab goes, and its remaining fields move to the end of the first tab – no field disappears with the tab. If you leave it unticked, the tab stays and belongs to you from then on: the next update does not ask again. This applies to tabs with fields; documents and history always stay.

**Tabs with links the package no longer brings** are removed by the update itself as long as you have not changed them (“The tab “Bank statements” goes away …”). The links themselves stay, you find them in the tab **Links**. If you changed the tab, for example renamed it, it stays, and you can remove it with the checkbox. To keep an unchanged one, use **For advanced users: keep**.

**The package's views**: under **Views**, the preview says for each existing view what happens:

- "will be replaced with the new version in the package" – you have not changed it. It stays the same view (links, permissions on the view, place in the tree); only folder types, conditions, name and description come from the package.
- "changed by you, stays as it is" – you renamed it or changed conditions or folder types. If you want the package's version anyway, tick **Replace with the version in the package anyway**.
- "differs from the version in the package and stays as it is" – the view came with an older Ablago version, and Ablago does not know whether you changed it. Here, too, you can have it replaced. After a [conversion](#umbau) this is often useful: the old view "Insurance policies" then shows all contracts, the new version only insurance policies. An update never changes the [archive mode](archiv.md#archivmodus-aus-einem-paket) of an existing folder type – neither shorter nor longer, neither on nor off.

**New ID (move):** if a package renames its ID – for instance the additional languages of text recognition from `texterkennung_fra` to `texterkennung.fra` –, this appears as an ordinary update of the installed package. The preview says "The package is now called …". Afterwards it is there under the new ID, with all folder types, folders, settings and data; no second package is created. This only works from the same source and the same publisher. By the way, an ID with a dot always means: the package **extends** the package before the dot.



### Updating all packages { #alle-pakete-aktualisieren }

If there is something new for several packages, the button **Update all (3)** appears in the tab **New versions**. It opens **a large window** over the page. First Ablago loads the previews of the packages and shows how far it is (“Preview 3 of 8 …”, expandable per package). Then there is one joint preview in steps:

- **Without asking** – the packages that need nothing from you, summed up in one step. "Show all" lists them; click a package to see what changes, as in the single preview.
- **Needs your consent** – one numbered card per package with what you need to decide or confirm: the same confirmations as for a single update, that is new [permissions](#rechte-eines-pakets), a [conversion](#umbau) with its questions, a publisher set for the first time ([publisher](#herausgeber)), the origin of packages outside the official catalogue and names that already exist. Only what goes beyond what the installed version was already allowed is asked; an update with the same permissions runs without asking.
- Updates that are not possible right now (e.g. an Ablago version that is too old) are listed below with the reason and are not included.

At the bottom of the window the buttons sit side by side, with a sentence above them saying why. If a consent is still missing, you do not have to wait: **Update 13, Divider later** updates all others; the open package stays on its version (and so does whatever depends on it). **Update all 14** works once everything is confirmed. Ablago sets the order: first the packages others depend on, add-ons (e.g. additional languages of text recognition) after their main package; if a package needs a newer version of another one in the same round, that is no obstacle.

If an update converts folder types, Ablago asks for your password or passkey once **before it starts** and makes a backup first (“Back up first”). Depending on the amount this can take a while; the window shows how much has been backed up, and until then the packages say *waiting for the backup*.

Then the window shows the **progress per package** and scrolls along so that the package being updated stays in view (if you scroll yourself, the list stays where you are).

- **Continue in the background** or ✕ closes the window, the update goes on. A line at the very top shows how far it is; its button leads back to the window. Keep the tab open: if you close or reload it, Ablago only finishes the current package, the others stay on their version.
- **Cancel** stops after the current package. If the backup is still running, nothing is updated.
- **Confirm now** appears if your sign-in has expired after a long backup. Everything that does not need it runs first.
- **Comes afterwards** is shown for a package whose conversion needs the new version of another one first. At the end, **Continue with …** leads to its preview.

Only one round runs at a time; until it is done, the buttons for updating other packages are locked. A single update on the page of a package behaves the same way.

If one fails, the others continue; only packages that depend on it are skipped. At the end the summary stands at the top: how many were updated, failed or skipped, each with the reason. You can still update a single package on its own page.

## Conversion: folder types move to another package { #umbau }

Some updates **convert**: folder types move to another package, with all folders and values. Example: Household 2.0 hands over *Contract* and *Insurance* to the *Contracts* package – afterwards your contracts and insurance policies are in the one folder type *Contract*, an insurance policy with the contract type "Insurance". Such updates are **major versions** (the first number goes up) and are listed in the CHANGELOG.

Under **Conversion**, the preview shows for each step:

- whether a folder type is **taken over** ("Contract becomes Contract" – the same folder type with the same folders, permissions, views and direct links, only now from the new package) or **merged** into another ("Insurance is merged into Contract"), and how many folders move,
- which values go into which fields and how many of them do not fit exactly – for instance a notice period "3 months to the end of the term", which becomes the period "3 months",
- what goes **into the note**: values without a matching field are kept in a note on the folder afterwards. **Nothing is lost.**
- **questions** about fields **you** created or changed on the old folder type: keep as own field, into the note or into a field of the new type. A suggestion is preselected; an update never silently overrides your changes.
- what changes in **permissions**: the permission rules of the old folder type still apply to the moved folders (afterwards they are at the top of the new type's rules, "Insurance: …", for folders with "Taken over from = haushalt:versicherung"). If the old folder type was not allowed to go to [services on the network](#ki-dienste), the new one is not either afterwards. **A conversion never makes folders readable for more people or services.**
- **Choice → reference**: if a choice becomes a reference – for instance the "Type" of a Household contract ("Electricity") becomes the contract type –, Ablago looks for the folder with this title (the contract type "Electricity"). The preview lists values for which there is no such folder or more than one: the field stays empty there and the value goes into the note. **Ablago never creates folders for this** – create the missing contract type yourself afterwards and choose it on the folder.
- **Views** of the old folder type: if it is merged into another, a view like "Insurance policies" afterwards shows **all** folders of the new type, i.e. all contracts – the preview says how many are added. If a view checks a field that no longer exists afterwards, the preview names it too; the condition then no longer matches. If the view belongs to a package, its next update usually brings a suitable version (see [the package's views](#aktualisieren)); otherwise adjust it yourself.

Only someone with **Full administration** can confirm, after signing in again. **Back up first** is preselected: Ablago starts a [backup](sicherung.md) and only converts afterwards. The conversion runs **completely or not at all** – if it stops, nothing has changed, and the message says so. Afterwards:

- Each folder has the history entry "Converted by package Contracts 1.0.0" with before and after; the system log names every step.
- Reference fields, views, permission rules and automations point to the new folder type, direct links to folders keep working (folders keep their ID).
- [Archive mode](archiv.md) and deadlines stay. If the conversion would make archive mode less strict, the preview refuses it – then turn it on for the new folder type first, at least as strictly.
- If folders of the old type are in the bin, it stays as your own folder type.
- Fields that the new package calculates ("calculated by …") are calculated by the new package afterwards – even if the taken-over folder type had them from its old package before. A documents tab whose documents moved to another tab disappears if it is empty afterwards and the new package doesn't bring it.

Update several packages with conversions **one by one**, each with its own preview – Ablago refuses them in a combined flow.

## Converting text into links { #text-in-verweise-umwandeln }

Some packages still have a **text field** where a **link** really belongs – for example "Keeper: Lena Muster" on the vehicle instead of a link to the **person** Lena Muster. A newer version of the package brings a link field for this and says from which text field it can be filled. **Updates change nothing secretly:**

- The update creates the link field **in addition**. The old text field stays with all values; nothing is rewritten. The update's preview already says how many entries can be converted afterwards.
- Afterwards the package shows under **Convert text into links** what is open, for instance "Vehicle – Keeper: 3 entries in "Keeper" (text) can become links to Person".

**Preview …** shows a suggestion per name that you can change in every line:

- **existing person:** same name, ignoring upper and lower case and spaces ("lena muster" = "Lena Muster", also "Muster Lena"). If several fit, that is noted – then choose the right one.
- **Create new:** creates a person with first and last name. Suggested if the text looks like a name.
- **Skip:** the text stays, e.g. for "Family" or "Car MU-ST 123".

If a field may have several links (holders of an account, insured persons), Ablago splits the text at "and", comma, slash or "&" (also the German "und"): "Lena and Tom Muster" becomes "Lena Muster" and "Tom Muster". A folder is only converted if **each** of its names gets a person.

**Left out** are folders you may not edit, folders in [archive mode](archiv.md) within the retention period and folders whose link is already set. The preview names each with the reason.

**Convert** sets the link and clears the text field. Every change is in the folder's **history** ("Package update: text converted into link"). In addition:

- The old text field is no longer required. If it is empty, the Library no longer shows it in the folder.
- Title template and result lists show the link instead of the text; the link field moves into the text field's place. Folders you skipped still show their text there.

**Undo …** under "Previous conversions" takes back a whole operation: text back, link empty, newly created people into the bin, provided nothing else links to them any more, folder type as before. What someone has changed since the conversion stays and is named. The operations are part of the [backup](sicherung.md).

For package authors, the format (`aus_text`) is in the [registry's rules](https://github.com/motom001/dms-registry/blob/main/REGELN.md#text-in-verweis-umwandeln).

## Removing { #entfernen }

**Remove** deletes the package's folder types, views and word lists and its entry – and **unchanged sample folders** together with their documents (see [Examples](#beispiele)) as well as unused [presets](#vorgaben). That only works

- as long as there are **no other folders** of these folder types (not in the bin either) and
- **no other package** depends on it.

Otherwise Ablago names the reasons – including every example you have changed; delete it yourself beforehand if you no longer need it. Changed examples in folder types of other packages (such as an "Organisation" from *Basis*) stay; Ablago names them after removing.

**All or nothing:** Ablago removes a package in one go. If removing stops, Ablago reports "… was not removed, nothing has changed." with the reason – folder types, views, examples and the package are then as before, and you can try again once the cause is fixed. Folder types that are **part of another folder** (such as *Invoice item* and *Tax line* of the *Invoice*), and [tables](mappentypen.md#tabelle) showing them, are resolved by Ablago itself. A package stuck half removed from an earlier attempt can now be removed.

If you remove a package whose folder types another package knows only as an **optional** target (such as *Vehicles* for "Concerns" on the *Invoice*), conditions like "Show if Concerns points to a vehicle" stay and wait for the package: they never apply, the folder type can still be saved, and if you install the package again they work as before.

If the package supplies full text or converts files (e.g. **Office and email**, **Image formats**), no documents wait for it any more afterwards: without text, the document again says that there is no package for this file type; if it already had text, the text stays.

## Pausing and resuming { #anhalten }

A package with code can be **paused** instead of removed – by hand with **Pause** under **Manage package** on its page, or automatically when you lower [What Ablago may do](was-ablago-darf.md) and the package no longer fits. Paused means:

- Its code does not run: no events, no tasks, no services; its actions are not in the "Folder" menu, its automations rest. Even if it ran by mistake, it would not reach the network.
- **Folder types, folders, views and templates stay** and remain usable – they belong to you, not the package. Settings and secrets stay saved.
- The package list shows **paused**, the package page the reason in words, e.g. "“Translation” uses services on the network – you have not allowed that.", with **Allow …** and **Resume**; the [overview](uebersicht.md) shows a note.
- **Resume** works without setting it up again, but only when "What Ablago may do" allows the package again. Raising alone resumes nothing on its own.

## Damaged package { #beschaedigt }

If an installed package is missing a folder type of its own version – e.g. after a removal that was cancelled earlier –, the [overview](uebersicht.md) shows "… is not complete", and the package page offers **solutions**, each with one sentence:

- **Repair** creates the missing parts of the same version again; existing folders, folder types and settings stay. It works all or nothing: if it fails, nothing is changed. For an uploaded package, upload the same version again.
- **Reinstall** removes the package and leads into the usual **Install** process for the same version – only while its folder types hold no folders of your own.
- **Remove completely** is the usual [removal](#entfernen).

**Deleted view:** If you deleted a view of the package, that is no damage. The package page quietly names it, with **Restore** and **Leave as it is**. After “Leave as it is” it stays away, also after updates. If you just do not need a view right now, rather switch it off under **Views** with **Active**; Ablago offers this when you delete it.

**Installing and updating** also work all or nothing: if something fails halfway, the Library is as before, and a second attempt succeeds without a name conflict.

## Settings { #einstellungen }

Some packages need settings – for instance rules by which they assign post, or an access key for a service. The package only **describes** them; Ablago builds a form from them, checks the values and stores them. You find it under **Workbench → Packages → *package* → tab "Settings"** – the tab only exists for packages that have something to set.

**Overview reads, Settings changes:** the page looks the same for every package. The **Overview** tab only shows what the package is and how it is doing – version, origin, licence, state, figures and what it receives. **Everything you can change** is in the **Settings** tab, with **one** button to save; if you leave the tab with unsaved changes, Ablago asks. If a necessary setting is missing (a required field, or no allowed folder type yet for an AI package), the tab shows a warning sign.

What Ablago manages itself appears there in sections of its own **after the package's fields** – depending on what the package can do:

| Section | For packages that … | applies to |
|---|---|---|
| **What may go to services on the network** – what the package receives, what stays in Ablago, with **To the fine-tuning** (changed only there, [What Ablago may do](was-ablago-darf.md#feinabstimmung)) | are packages with network access that receive content (see [Services on the network](#ki-dienste)) | **all** packages with network access |
| **Ask your Library: limits per question** | answer questions (see [Ask your library](#frag-deine-ablage)) | the answering package |
| **Fill in from document** – use as default | suggest fields (see [Recognition by a package](#erkennung-durch-ein-paket)) | all folder types |
| **Actions in the “Folder” menu** – each action on or off | bring actions (see [Actions](#aktionen-im-menue-mappe)) | this package |

A package can also name these sections itself and show them in its own place; values and checks stay with Ablago.

Figures and states the package reports (such as “Documents with vector: 1,234 of 1,300”) and its **status** (last run, messages) appear in the overview under **Reported by the package** – read-only.

![Overview of a package with network access: one line “Receives content from 2 folder types” with “Change” and what the package reports](bilder/werkbank-paket-uebersicht.png)

![The “Settings” tab of the same package: the package's field, below it “What may go to services on the network” and one button to save](bilder/werkbank-paket-einstellungen.png)

- **Sections** with fields and **lists** of entries with the same structure (e.g. one rule per entry) with **+ Entry**, deleting and – if the package allows it – sorting with ↑/↓.
- **Fields** as with folder types: text, multi-line text, number, yes/no, date, choice, multiple choice and **links** to a folder type, a field of a folder type, a user, a role or a view. You choose links from lists; the fixed id is stored, not the name – so renaming does no harm.
- **Service address** (e.g. of an service on the network): the only address, apart from the fixed addresses from its manifest, to which the package may go on the network – see [Service address](#dienst-adresse). It is never preset; the empty field at most shows an example. When saving a new or changed address, Ablago asks and shows where data goes.
- **Secrets** (e.g. credentials) Ablago encrypts with its key (see [Encryption](verschluesselung.md)). After saving it never shows them again, only **set** with **Change** and **Delete**.
- On **saving**, Ablago checks folder type, required fields, choice values and whether links exist, plus the **checking rules** the package names: smallest and largest number, length of a text and an expected form (e.g. “like AB-12”) with its own message. Some packages also check for themselves (for instance whether an account exists at the service) – without being able to change anything while doing so. Errors appear at the field; nothing is saved until everything fits.
- The package's **actions** appear as buttons (e.g. "Apply rules now"); the package's answer is shown above. A time limit prevents a button from hanging.
- In a tab of their own are the **[versions](fassungen.md)**: who changed which setting when – including the package itself when it is installed or updated. Secrets only appear as “changed”, never with their value.

**Life cycle:**

- **Installing** sets the defaults. Required fields without a default are asked for directly in the [process](#mehrere-pakete-in-einem-schritt-installieren); if you choose **Fill in later**, the package shows **Settings needed**, the Workbench overview names it as a task, and it only runs afterwards.
- **Updating:** new fields get their default, existing values stay. Fields that the new version no longer knows are removed – the preview before the update names them.
- **Removing** asks whether the settings are to **stay** for a later reinstallation (default: no).

The settings are **part of the backup**; secrets stay encrypted in it and are re-encrypted on a key change. They can't be read via API v1; the package itself gets them via the package runner. The log records "Settings of package … changed (fields …)" – never the values of secrets. Only people who may administer Ablago see and change settings.

### Example: Leerseiten (blank pages) { #leerseiten }

The package **Leerseiten** checks every page of new post and marks blank pages, e.g. the backs of a double-sided scan – also without separator sheets. Almost only white, noise and punched holes do not count as content; a pencil note, a stamp or writing showing through from the front do, depending on the sensitivity. In the **Settings** tab:

- **Sensitivity:** **vorsichtig** (cautious, the default) only marks pages that are really blank – a pencil note or a small stamp keeps the page. **normal** ignores noise and writing that shows through. **streng** (strict) also marks pages with very little content (single strokes, small spots). When in doubt, a page stays – better choose **Leave out too** once than lose something.
- **Only post from these channels:** by default **Scan**, **Inbox folder** and **Uploaded**; empty = all channels.
- **At most this many pages:** the package does not check longer documents (time limit of the package runner).

The package runs isolated in the package runner, **without network access**, with the rights [Mark blank pages in new post](#recht-leerseiten), read post and read documents. What it did is shown under **Package runner** with the latest calls ("3 von 8 Seiten leer"). Since its version 1.1.0, the package **Trennblatt** detects the blank back of a separator sheet with the same detection (level "vorsichtig") and still removes it right when splitting; that is not duplicated, because *Leerseiten* afterwards only sees the pages of the letters.

## Actions in the “Folder” menu { #aktionen-im-menue-mappe }

Packages can add actions to the **Folder ▾** menu of matching folders, e.g. **Add template** on a contract or **Mark as paid** on an invoice. In its manifest, each action names the folder types it appears on and **which rights it needs in the end**: read, add document, edit, create folders, hand out (like downloading, right E).

- **Before installing:** The preview lists every action with its folder types and rights under “Actions in the “Folder” menu”. If an update adds an action or one needs different rights, it is marked **new**, and the code's rights must be confirmed again.
- **Who sees them:** Only people who have exactly these rights on the folder – and only if the package has them too (its confirmed rights, rules for the “Package” role, “Packages” on the folder type). A package with network access offers no action on folder types that may not go to services on the network.
- **On behalf of the person:** The package only acts within the intersection of announced rights, the person's rights and the package's rights; Ablago checks them again at every step. During an action, the package only sees this folder (and its documents, if it may read documents) – not via its service account. Dialogs are data only (text, choice, tick box, text field, date), never with password input; the package name is always shown in the header.
- **Switching off:** **Workbench → Packages → *package* → tab "Settings"** lists every action with its rights under “Actions in the “Folder” menu”; without a tick (and after **Save**) it is in nobody's menu. You hide the **built-in** actions (Assign a to do, Remind, Send by email, Export as PDF, Copy link) in one place: **Workbench → Packages**, section **“Folder” menu**. Hiding is about tidiness, not rights – the API routes remain.
- **Traceable:** Every run is listed in the folder's history (person and package, group “Package actions”) and in the package runner's history (“Action “…” for …, step 1”); the log names package, action and folder, never contents.

At most one action per person and package runs at a time; a step waits at most 30 seconds for the package. The switches are part of the backup (setting `mappenaktionen`).

### Offers while filling in { #angebote-beim-ausfuellen }

A package can offer something during **Fill in from document** if a certain code is on the document – such as *Fahrzeuge – KBA*: "QR code of the digital inspection report found. Fetch the data from the KBA?". This needs an installed package that [reads codes](#recht-codes). The offer appears as a button in the note above the form, with the package's name; only people who may edit or create the folder and read the document see it. **Only the click** gives the package the code (and, if it may read documents, the document) – never in the background or in an automation. A package with network access only gets codes from folder types allowed for [services on the network](mappentypen.md#ki-dienste). The values appear as suggestions; nothing is saved until taking over. Every fetch is in the package's history (with the person); a paused package offers nothing.

## Packages with code { #pakete-mit-code }

Some packages bring **code** – for instance their own text recognition or rules that assign new post. The code reacts to events (new post, uploaded document, finished text recognition, finished full text, changed settings) and to the **actions** in the tab "Settings". Ablago runs it in the **package runner**:

- **Sealed off:** the code is WebAssembly and runs in a separate process of Ablago, without access to files, keys or database. It only reaches the network and the internet at the addresses the package states and at the [service address](#dienst-adresse) you enter in its settings – usually not at all.
- **Only confirmed permissions:** before installation Ablago shows what the code may do – which folder types it may read or create and change, whether it may read or write documents, whether it may access the network or internet and which events it reacts to (see [A package's permissions](#rechte-eines-pakets) and [Events](#ereignisse)). Only once you confirm this does Ablago install. If several packages with code come together (for instance an additional language together with text recognition), all permissions of all packages are on one page and you confirm them **once** (see [Several packages in one step](#mehrere-pakete-in-einem-schritt-installieren)). If an **update** wants more permissions or other addresses, Ablago asks again.
- **Service account:** for every package with code Ablago creates a service account "Package *name*". The code works via the API with it; the history therefore shows what a package has changed. Service accounts don't appear under **Users**, never sign in and can **never delete** – not even with permissions on all folder types. They don't see users and passwords.
- **Limits:** every call has at most 256 MB of memory and 2 minutes of time; at most two calls run at the same time. Whatever breaks the limits is cancelled without disturbing Ablago.
- **Retrying:** Ablago remembers events. If a call fails, the runner tries again after 1, 5, 30, 120 and 360 minutes and then gives up. During maintenance (e.g. when restoring) the runner rests.

**Workbench → Packages → *package*** shows in the overview, in the section **Package runner**, the state, the service account, what the package subscribes to, and one line **Last run: 5 min ago · 2 errors in 7 days** with **Activity** – everything else is in the [Activity](#verlauf) tab. Messages are additionally in Ablago's [log](fehlersuche.md#protokoll). The **state** is one of these:

| State | Meaning |
|---|---|
| **starting …** | The runner is starting or loading the package's module – for instance directly after installation. The page asks again by itself. |
| **ready – waiting for the first event** | The module is loaded, but the package has never been called yet. It runs as soon as an event comes that it reacts to, or you trigger an action. |
| **ready** | The module is loaded and has already been called. |
| **crashed at … – restarting …** | The runner process has crashed. Ablago restarts it by itself after a short pause (with repeated crashes it waits longer, at most one minute). Events aren't lost in the process. |
| **restarted after crash at …** | The runner is running again; the time names the last crash. The cause is in Ablago's log. |
| **paused (maintenance mode)** | During maintenance the runner rests. |
| *error message in red* | The module couldn't be loaded – for example because it requires functions this version of Ablago does not know (the package was built for a newer version), or because its file is damaged. The message names the reason. Remedy: update Ablago or install a matching version of the package. After a [restore](wiederherstellen.md#ohne-internet) you do **not** need to reinstall packages – their code is in the backup. |

### Activity { #verlauf }

Packages with code have an **Activity** tab next to **Overview** and **Settings**. Ablago keeps it itself – the package cannot write anything into it except its log lines. This way you can tell without expert knowledge whether a package causes problems. It is visible to anyone with the administration right **Packages**.

**Load** (at the top, for the last **7** or **30 days**):

- a **traffic light** with one sentence on what you can do: **running smoothly** · **often reaches its limits** (at least three aborts due to time or memory, or a call needed 80 % of a limit) · **fails often** (at least three failures and at least every fifth call)
- **calls** (with the daily average), **failures**, **duration** (average and longest call), **highest memory** per call compared with the limit, and how often the **time** or **memory** limit was reached
- the **runner's limits** (memory and time per call, simultaneous calls) – for information only; they are the same for all packages
- open and given-up events

Ablago does not show computing time (CPU) per package: all packages run in the same runner process, and there is no reliable per-package measurement there. Duration and memory per call say enough about how much a package loads the computer.

**List** below, newest first, with a search field and the tick **Show errors only**:

- every **delivered event** (type, the folder or post as a link – only if you may read it) and every other **call** (action, question, recognition, settings check …) with its **result** – *ok*, *Warning*, *Error*, *Time limit* or *Memory limit* – and duration and memory. **Expanded**, the entry shows the folder (as a link), the **result text** of the run (e.g. “Invoice: status new”, at most 300 characters, as under *Last*) or the error message, and the [network calls](#netzaufrufe) of that call. If Ablago rejects a write attempt of the package (e.g. 409 “changed”, 404, 400), the run is shown as a *Warning* with method, path, status and message – not as *ok*
- the package's **log lines** (at most 60 per hour; further ones only in Ablago's log)
- **Installed**, **Updated** and **Settings changed** – who, when and which settings (never values)

The activity **never contains content** from documents. Of the package's answers, only the short result text of a run is shown; answers of AI functions and folder actions only as their length (“120 characters”). Entries are kept for **30 days** (at most 5000 per package) so that the load can show a month – longer than Ablago's [log](fehlersuche.md#protokoll), which only goes back one day. If you remove the package, its activity goes with it.

![The “Activity” tab of a package: load with traffic light, below the list with “Show errors only”](bilder/werkbank-paket-verlauf.png)

#### Errors piling up { #fehler-gehaeuft }

When errors pile up, Ablago tells you without you opening the activity: if a package fails at least five times in 24 hours and in more than half of its calls, a notice appears in the [Workbench overview](uebersicht.md) and on the package's page, with **To the activity**. It names the package and what mostly happened (stops with an error, takes too long, needs too much memory), never content from documents. There is one notice per package, not per error. **Acknowledge** hides it until errors pile up again.

### Try out { #ausprobieren }

If a package offers it, there is a **Try out** tab – built the same way for every package. You upload a document and see what the package would do with it, **without anything changing in the Library**: for the separator sheet, for instance, “Page 1: barcode ABLAGO-TRENNEN · Page 4: ABLAGO-ANLAGE · 2 blank pages”, for PDF/A the archive version it creates, to **View** or **Download**.

- **Which files** the package takes (e.g. PDF and images) is shown below the field; the file may be at most 20 MB.
- **With your settings:** if you changed something in the **Settings** tab and have not saved it yet, Ablago tries out with exactly these values – “this is how it would look with these settings”. You can switch between **Settings** and **Try out** without losing the changes; they are only saved with the button in the settings.
- **Trial mode:** the package gets the file but **may not write anything** – no splitting post, no archive number, no fields, no documents, not even its own storage. It does not see folders and documents from the Library while doing so; it may only go on the network as usual.
- The result shows **duration** and **memory** of the trial run; the [runner's limits](#verlauf) apply as always.
- **Choose an existing document:** instead of uploading, you can take a document that is already in the Library – first search for the folder, then pick the document. You only see what **you** may read; Ablago checks your rights, not the package's. The package gets only this one document, as you would download it: if a stamp is required for the folder type, the stamped version. Files it creates (such as an archive version) are only shown if you may also take documents out of this folder; this then counts as a retrieval in the folder's history. The package's activity records “Tried out with an existing document” – without title and content.
- The file **never goes into the Library** and is discarded after viewing. The [activity](#verlauf) only records “Tried out”, by whom and when – without file name and content.

![The “Try out” tab: a file chosen, below “This is how it would look” with notes per page](bilder/werkbank-paket-ausprobieren.png)

If an **update** fails, the old version stays installed with its old code. A package may be at most **128 MB** in size – that applies to the archive when downloading, uploading and in the bundle file as well as to all files under `code/` together. If a package is larger, Ablago names size and limit and doesn't even download it.

**Removing** ends the code, deletes its open events and its storage and switches off the service account.

!!! note "Full text from a package"
    If a package sets a document's full text (e.g. the package **Text recognition**), the history records "Full text set" with the package's name, and Ablago doesn't overwrite this text.

### A package's permissions { #rechte-eines-pakets }

Before installation, the preview shows a list of the permissions under **"The package contains code."**. Behind every item a **?** leads to the matching place here. **Below the list**, on the left, is the tick **"I allow the package these permissions."** – first read the list, then set the tick. Without it **Install** stays locked. With an **update** with changed permissions the tick is called **"The permissions have changed. I allow them."**; if the permissions have stayed the same, it only says "The permissions are the same as before."

What isn't on the list, the code may not do. A package never sees users and passwords, and it may delete nothing. **Passwords and other secrets** (password fields, credentials of mailboxes and services, keys, tokens) a package gets with no permission and no tick – where one is set up, it only sees "set up: yes/no". There is no setting for this. Only the package's own settings (such as the password of its backup target) reach it so it can work.

#### Reading folders { #recht-mappen-lesen }

**"Read folders: *folder types*"** – the code may read folders of these folder types, with all fields and links. **"all folder types"** means every folder (except users). If a folder type comes from another package, its identifier is in brackets after it, e.g. "Organisation (basis)"; **Post**, **Storage location** and **Role** are brought by Ablago itself.

#### Creating and changing folders { #recht-mappen-anlegen-und-andern }

**"Create and change folders: *folder types*"** – the code may create folders of these folder types and change their fields; with this it may also read them. A package may never delete. Every change is in the folder's history with the service account "Package *name*".

#### Reading documents or writing full text { #recht-dokumente }

- **"Read documents"** – the code may read the documents in the folders it may read: the file, the full text and the pages as images.
- **"Read documents and write full text"** – additionally it may upload and replace documents there and set the full text, for instance for its own text recognition.

If a package only needs the full text of certain file types (e.g. Word or emails), **"Read documents"** together with the permission [Supply full text](#recht-volltext) is enough – without write permission on documents.

If neither is on the list, the code sees no documents.

#### Vectors for documents { #recht-vektoren }

**"Store vectors for documents and find similar documents (dms:vektoren)"** – the code may store a **vector** for documents it may read: a list of numbers that describes the content of the full text. Ablago compares these vectors and with them shows [similar documents](#aehnlichkeit) on the folder and in the search. In addition, the search asks the package for the vector of the search term. Ablago itself computes nothing in the process – it only stores and compares what the package supplies. With this permission the code may not change documents, folders and full text; everyone only sees similar documents from folders they may read.

#### Access to network and internet { #recht-netzwerk-und-internet }

- **"no access to network and internet"** – the code reaches neither devices in your home network nor the internet. That is the normal case: the data stays in Ablago.
- **"Access to network/internet only to: *addresses*"** – the code may only reach these addresses (always `https://`, also paths below), e.g. a service on the internet or a device in your network. The package runner blocks everything else, including redirects. What the package needs the addresses for is explained in its README – what you send there leaves your Ablago.

If an update wants other addresses, Ablago asks again.

#### Packages for other countries { #pakete-fuer-andere-laender }

Some packages are made for a particular country because their deadlines, authorities or forms are only right there. The package's page then says **Made for** with the countries. If the line is missing, the package fits everywhere.

Ablago compares this with the country under [Language and region](region.md): packages for other countries come at the end of the list, carry a label such as "For: Austria" and are not recommended. You can still install them; the preview points it out first.

**Country parts:** some packages, such as "Ämter & Papiere", only hold what is true everywhere. What is special to a country comes with a country part such as "Ämter & Papiere Österreich": options, search words, help texts and common letters. The part for your country comes along by itself on installation and update. If you also get post from another country, tick its part under **Available** with the package; both work side by side in the same folder types. Which hints apply is then decided by the [country at the folder](https://help.ablago.app/benutzer/aktuell/en/anderes-land/#zwei-laender). If you remove a country part, your folders and all values you use there stay.

#### Services on the internet: provider and costs { #dienste-im-internet }

If a package uses a fixed service on the internet, the preview and the package's page show who is behind it:

- **Provider** and the country it is based in, e.g. "Kraftfahrt-Bundesamt (Deutschland)"
- **Costs:** free, free up to a limit, one-off, ongoing (subscription) or per use – with a sentence saying what it costs
- **Servers:** the country the servers are in. "Not stated by the provider" means that the provider says nothing about it
- **What is sent:** the details that go to the service
- Links to the provider's **prices**, **privacy policy** and **imprint** and, if it processes documents on your behalf, to the **data processing agreement**

The details come from the author of the package; the provider's pages apply. If the service may cost money, this is listed with the sensitive permissions and needs the tick **I allow this.** If an update adds costs or changes the provider, Ablago asks again. Ablago itself signs up for nothing and pays nothing: any contract is only between you and the provider.

If the details are missing, it says "The package uses a service on the internet but states neither the provider nor the costs." Older versions of a package sometimes state only some of them. In the official catalogue all details are mandatory for new versions, for the packages of the Ablago project too. If you enter the address of the service yourself ([service address](#dienst-adresse)), the package doesn't know the provider and usually names none.

- **"… to: the address from the setting "*name*" (you enter and confirm it)"** – the package brings no fixed address but asks for a [service address](#dienst-adresse), for instance that of your service on the network. Only once you enter and confirm it in the settings does the code reach exactly this address.

#### Answering questions about the Library { #recht-antworten }

**"Answer questions about the Library ("Ask your library") – only from excerpts that Ablago passes along (dms:antworten)"** – with this permission the field [Ask your library](#frag-deine-ablage) appears in the Library. Per question the package only gets the question, the chat so far and a few excerpts that Ablago itself has picked out – **with the permissions of the person asking**. It reads nothing from the Library itself (for that it would need the permissions above) and can't change anything: Ablago only shows its text and checks the sources.

#### Suggesting fields from documents { #recht-erkennen }

**"Suggest fields from documents ("Fill in from document") – only from the text that Ablago passes along (dms:erkennen)"** – instead of the built-in recognition, the package can suggest the fields for the button **Fill in from document** if you choose it (see [Recognition by a package](#erkennung-durch-ein-paket)). It only gets the document's text and the description of the fields – no permissions on folders or documents. Ablago checks what it supplies and only shows it as a suggestion.

#### Suggest a folder type { #recht-klassifizieren }

**"Suggest a folder type ("Where does this belong?") – only from the start of the document and the list of folder types that Ablago provides (dms:klassifizieren)"** – on the page *Take over document*, the package suggests which folder type new post belongs to (see [Where does this belong? by packages](#wohin-gehoert-das)). It only gets the start of the document and the name, short description and "How to recognise it" of the folder types that come into question (for a package with network access only those that may go to services on the network) – no folders. Ablago checks what it supplies and only shows it as a suggestion.

#### Set notes on folders { #recht-hinweise }

**"Sets notes on folders it may change (e.g. "The items add up to €118.40") – text only, always with the package's name; they never stop you saving (dms:hinweise)"** – The package can set and remove short notes on folders it may [create and change](#recht-mappen-anlegen-und-andern), for example when the items of an invoice do not match the amount. They appear in yellow in the notes line above the tabs, always with the name of the package in front – never in red and never so that they look like a message from Ablago. Ablago only accepts text: no HTML, no Markdown, no links, at most 300 characters and at most 3 notes per package and folder. A note does not change the folder (no "last changed", no history entry) and never stops anyone saving. If you remove the package, its notes go with it.


#### Mark blank pages in new post { #recht-leerseiten }

**"Marks blank pages in new post – deletes nothing; they are only left out when someone files the post into a folder (dms:leerseiten)"** – The package (e.g. *Leerseiten* from the catalogue) may mark pages of documents in **post** as blank; for that it needs the rights [read folders](#recht-mappen-lesen) for post and [read documents](#recht-dokumente). That is all it may do: it deletes no page, changes neither the file nor the post (no "last changed", no history entry) and only sees the page images of post it may read. The mark only applies to the file the package checked. Whether a page really goes is decided by a person: in the post, each page has **Keep after all** or **Leave out too**, and pages are only left out when the post is taken over into a folder – with the original kept as an earlier version (see [Blank pages](https://help.ablago.app/benutzer/aktuell/post/#leerseiten) in the user manual). Automatic assignment never leaves out a page.

#### Create enclosures when splitting a post { #recht-anlagen }

**"Creates enclosures when splitting a post – only in the posts created by the split, on their document (e.g. for a separator sheet with a second barcode) (dms:anlagen)"** – When the package (e.g. *Trennblatt*) splits a post, it may attach pages as [enclosures](https://help.ablago.app/benutzer/aktuell/dokumente/#anlagen) to the document of a part: "invoice, report, work done, parts order" becomes one main document with enclosure 1, 2, 3. For that it needs the rights [read folders](#recht-mappen-lesen) and [create and change folders](#recht-mappen-anlegen-und-andern) for post and [write documents](#recht-dokumente). It gets nothing more: enclosures are only made from the pages of the post it is splitting, and only in the new posts created by the split – never in folders and never on documents of other posts. The original post keeps its original. Without this right Ablago refuses splitting with enclosures (403); plain splitting stays as it was. A package may only attach or detach enclosures by hand with this right and only in post.

#### Read codes on documents { #recht-codes }

**"Reads QR codes and barcodes on documents it may read – Ablago keeps kind, content and page for “Fill in from document” (dms:codes)"** – The package (e.g. *Barcodes*) reads the codes of a document once when it arrives, and again only if the file changes. Ablago keeps them on the document and, on [Fill in from document](mappentypen.md#aus-dokument-fullen), puts them into fields with the recognition kind **Code on the document** – for example the link to the digital inspection report on a German MOT report. For that it needs the rights [read folders](#recht-mappen-lesen) and [read documents](#recht-dokumente); it only sees the pages of documents it may read and changes nothing. Without such a package these fields stay empty, without a message. A package with network access only reads if it is chosen as recognition and you have confirmed the data outflow. The contents of the codes are neither in the log nor in the full export.

#### Call URL and send e-mail { #recht-nach-aussen }

**"Call URLs and send e-mails in automations – to targets and addresses you enter under Workbench → Automations (dms:nach-aussen)"** – Only the official package *Outbound* may do this; Ablago does not install another package with this right. It unlocks the Then cards [Call URL and Send e-mail](automatisierungen.md#nach-aussen), which Ablago runs itself – only to allowed targets, only https, without redirects, with limits. Because data leaves Ablago, the package counts as a helper that uses services on the web.

#### Calculated fields { #recht-berechnet }

**"Calculates fields that only this package writes (read-only in Ablago): *folder type: fields*"** – The fields named are read-only in the folder; only the package writes their value (see [Calculated fields](mappentypen.md#berechnete-felder)). For that it needs the right [create and change folders](#recht-mappen-anlegen-und-andern) on its own folder type.

If a package has calculated fields or sets notes, the confirmation also says: **"Writes values and notes that everyone who can read the folder sees – even if the package works them out from folders not everyone may see"**. A package with read access to other folder types could in this way write something from folders a person may not see onto a folder that person may see. Technically this cannot be prevented – that applies to every write right. So only confirm such packages if you trust them with that; which folders a package reads is listed under [Read folders](#recht-mappen-lesen).

#### Translate content { #recht-uebersetzen }

**"Translate content – at the press of a button the package gets a single text (field, note or full text) the person may read and returns the translation; it can’t change or store anything (dms:uebersetzen)"** – The package translates when someone presses **Show translation** (see [Languages → Translate content](sprachen.md#inhalte-ubersetzen)). It only gets this one text and the languages – no permissions on folders or documents. If the package may also access the network, Ablago only uses it if you choose it explicitly and confirm the data transfer.

#### Taking over text recognition { #recht-texterkennung }

**"Take over text recognition for scans and images – Ablago reports documents without text and shows "waiting for text recognition" until the package writes the full text (dms:texterkennung)"** – the package is then Ablago's [text recognition](texterkennung.md): the core itself only reads the text layer of PDFs and gives scans and images to the package. Meanwhile the document says "waiting for text recognition (package …)". The permission alone gives no access to documents; the package may only write the full text with [Read documents and write full text](#recht-dokumente).

#### Converting files { #recht-umwandeln }

**"Convert files that Ablago can't read itself – the package reads the original file and supplies a version (PDF, PNG or JPEG) for thumbnail and full text; the original stays unchanged (dms:umwandeln): TIFF, WebP, …"** – Ablago itself only reads PDF, JPEG and PNG. For other file types – the permission is followed by those the package wants to be responsible for – the package gets the file (event [Convert file](#ereignis-datei-umwandeln)) and returns a **converted version**, e.g. a multi-page TIFF as a PDF. From it Ablago makes the thumbnail and the full text as with a PDF or photo (see [Other file types](texterkennung.md#andere-dateitypen)). The document itself stays the original file; the package can't change, replace or delete anything with this. For this it additionally needs [Read documents](#recht-dokumente) (the original file).

#### Supplying full text { #recht-volltext }

**"Supply full text for files that Ablago can't read itself – the package reads the file and only writes its full text; it can't change, replace or delete documents (dms:volltext): Word, Excel, email, …"** – The permission is followed by the file types for which the package supplies the full text. For every such file it gets the event [File needs full text](#ereignis-datei-volltext), reads the file and writes its text – for **exactly these file types**, not for other documents. Meanwhile the document says **"waiting for full text (package …)"**; if the package can't read a file (e.g. because it is encrypted with a password), its reason is shown on the document. For this it additionally needs [Read documents](#recht-dokumente); it doesn't need write permission on documents. The package **Office and email** uses this permission. Ablago reads PDF, JPEG and PNG itself; scans are recognised via the permission [Take over text recognition](#recht-texterkennung).

#### Storing an archive version { #recht-archivfassung }

**"Store archive version (PDF/A) – the package reads documents with their full text and word positions and stores a searchable PDF/A next to them; the original stays unchanged, it can't change, replace or delete anything (dms:archivfassung): PDF, JPEG, PNG, TIFF, …"** – The permission is followed by the file types for which the package makes an archive version. For every such document it gets the event [Create archive version](#ereignis-datei-archivfassung) – **only once the full text is settled** –, reads the file (for TIFF and co. the readable version from [Converting files](#recht-umwandeln)), the full text and the **word positions** (where each word is on the page) and stores a PDF/A. Ablago only accepts a PDF with a PDF/A identifier that loads nothing from the network (no JavaScript, no actions, no external links); otherwise the reason is shown on the document and under [Workbench → Packages → Archive version (PDF/A)](texterkennung.md#archivfassung-pdfa). For this it additionally needs [Read documents](#recht-dokumente). The archive version goes into backup and full export (see [Backup](sicherung.md)).

#### Reading the backup { #recht-sicherung-lesen }

**"Read the encrypted backup in order to copy it off-site – can't open it (no key, no content) (dms:sicherung-lesen)"** – After every backup the package gets the event [Backup finished](#ereignis-sicherung-fertig) and may read **exactly this** backup file in pieces – encrypted, as it is in the backup folder – and its slim metadata (size, checksum, time, fingerprint of the key). It never gets the key, the content or other files of the backup folder. Per backup it reports back whether the copy has arrived and been checked; **Workbench → Backup** shows this. Its API key may only read – it reports the state in its answer to the event. It doesn't see folders and documents with this permission. See [Off-site backup](sicherung-ausser-haus.md).

**"List backups at the destination and deliver them back encrypted – only what Ablago requests (dms:sicherung-holen)"** – only together with *Reading the backup*. Ablago asks the package for the backups at its destination and asks it to deliver one back when you download or check an *off-site only* backup in **Workbench → Backup**. The package delivers the file unchanged and encrypted; Ablago only accepts the requested one, checks size and checksum and discards anything else. It never gets the key with this either. See [Backups that only exist off-site](sicherung-ausser-haus.md#nur-ausser-haus).

#### Reading the setup { #recht-einrichtung }

**"Read setup, requested: … – only the areas you tick in the package settings, never passwords"** – A package such as **Compliance** reads the current setup as data, for example to keep a process documentation up to date. The preview lists the areas it requests (General, Incoming documents and scanning, Library, Access and permissions, Operation, Backup, Immutability, Data protection, Tax audit). **Installing it grants none of this:** you tick what it may read in the package settings afterwards – see [Setup and evidence](#einrichtung-und-nachweise). User lists, passwords and credentials are never included; addresses only with the host. Packages with network access don't get this permission.

#### Reading evidence { #recht-nachweise }

**"Read evidence (users, failed sign-ins, backups …), requested: … – only the areas you tick"** – Per month: users with roles, two-factor, passkey and administration rights, permission changes, failed sign-ins (account, time, shortened address; unknown accounts only as a count), backup runs and test restores, failed backups (local and off-site, with kind, target and reason – one entry per day with a count, without error text and paths), runs of "Check all files", updates and package history, maintenance times, deletions after the period, emptied Bin, subject access requests and incoming post per channel. Only someone with **full administration** and a fresh sign-in can release it. If the package files the evidence in folders, think about who should read that folder type – it contains people. You set this in its [permissions](berechtigungen.md).

### Service address { #dienst-adresse }

A package such as **AI assistant** doesn't compute itself but asks a service that you run or choose – e.g. **Ollama** on your home server (ready-made example and guide: [Running AI locally](ki-lokal.md)). You enter this service's address in the package's **settings** (Workbench → Packages → *package* → tab "Settings"):

- **Never preset.** The empty field at most shows an example such as `http://ollama:11434/v1` – nothing is stored until you enter an address.
- **Confirm.** When saving a new or changed address, Ablago asks **"Send data to this address?"** and names it. Only with **Confirm address and save** does it apply; the log records "Service address of package … confirmed" with the address.
- **Only there.** The package runner only allows network access to this address and paths below it (same computer, same port), without redirects. Because services in the home network rarely speak HTTPS, `http://` is also allowed here. Credentials don't belong in the address but in a field of their own (secret).
- **Operating and hosting this service is outside Ablago.** If it runs at your place in your own network, the data doesn't leave the house. If it belongs to another provider, that is a **relationship of trust with this service provider** – as with hosting Ablago itself: location, data processing, storage, use for training. You make this decision by entering and confirming; Ablago has no further switch for it. It already shows the notice in the preview before installation.

### Settings per user { #einstellungen-je-benutzer }

Some packages need details that **each person enters themselves** – for example **Kalender (CalDAV)**: address, user name and app password of their own calendar. These details are not in the Workbench but with each person under **My account → Connections** ([User manual](https://help.ablago.app/benutzer/aktuell/en/profil/#kalender)). For this, the package's **Settings** tab has the section **“{Name} per user”**:

- **Who may use it?** **All users** (default) or **Only these roles**. Anyone who may not (any longer) does not see the section in My account; if they were connected, Ablago disconnects them and the package cleans up.
- **Connected:** who uses the package, since when and how the last run went – never addresses or passwords. Ablago stores the user name and password per person, encrypted; they appear neither in the log nor in messages.
- **Allow home network addresses:** By default Ablago only accepts `https://` addresses on the internet. If the service runs at your place (for example Radicale on the NAS), enter its host here, one per line. Then everyone who uses the package may enter this host, and Ablago sends their credentials there.

**With the person's rights:** Such a package reads nothing with its own account. Ablago calls it **for one person** (for the calendar: *Sync calendar*, a few minutes after a change and at night), and then it only sees what this person may see – intersected with the permissions from the installation. There is no difference between folder types: what the person may see in Ablago, they may bring into their calendar. To leave something out, set it in the [permissions](berechtigungen.md).

**Cleaning up:** If a person disconnects, is deactivated or deleted, or may no longer use the package, the package removes its entries again ([Clean up calendar](#ereignis-kalender-aufraeumen)); only then does Ablago delete the credentials. If you want to **remove** the package while someone is still connected, Ablago asks: **Clean up calendars** disconnects everyone and the package removes its entries – this takes a few minutes, then you remove the package again. **Remove anyway** removes it right away; the entries then remain in the calendars, and the people have to delete them there themselves.

### Setup and evidence { #einrichtung-und-nachweise }

If a package requests [setup](#recht-einrichtung) or [evidence](#recht-nachweise), the **Settings** tab of the package (Workbench → Packages → *package*) has the section **Setup and evidence** with one tick per requested area; the overview shows what is released. **Default: nothing ticked** – also after an update that requests more areas.

- **Who may tick:** only someone who manages the area (e.g. "Backup" only with the administration right Backup, "Library" with Folder types). **Access and permissions** and all **evidence** only with **full administration**; Ablago asks for a fresh sign-in. Unticking is always possible.
- **On whose behalf:** whoever presses **Save release** becomes the person on record – the package reads on their behalf. All ticks must therefore be areas you manage; untick the others before saving.
- **Checked on every read:** if the person on record loses an administration right, the area delivers nothing from then on (the package gets "not released" with the name of the area). The tick then says **"Ticked but not in effect"**. Tick it again if you manage the area.
- **Traceable:** every change is in the log ("Paket: Einrichtung und Nachweise freigegeben") in the package's **History** tab and below under **Changes to the release**. Every read by the package is in the log. If you remove the package and install it again, nothing is ticked.
- **Never included:** passwords, keys and credentials; user names of mailboxes; full IP addresses.

### Services on the network and folder types { #ki-dienste }

A **package with network access that receives content** – it need not be AI, a translation for example – is a package with code that **may use the network** (a fixed address or a [service address](#dienst-adresse)) and **can receive content**: read folders or documents, get excerpts, text and files from the core (e.g. *Ask your library*, *Fill in from document*, *Show translation*, vectors, full text) **or subscribe to events about folders, documents or post** – even without further permissions, since an event alone names file names, ids or “For”. Only the events *Backup finished* and *Settings changed* carry no content. Packages that compute in the house **without network** – such as *KI lokal – Ähnlichkeit* or *Texterkennung* – do not count. Neither is the *off-site copy*: it only gets the encrypted backup.

Such a package **only receives content from folder types that may go to services on the network** – so content may only leave Ablago through a package there:

- **One decision:** If you allow “Also helpers that use services on the network” under [What Ablago may do](was-ablago-darf.md), you release **all folder types** – including post and health, including folder types added later. Which folder types may go out is decided in **one place**: the [fine-tuning](was-ablago-darf.md#feinabstimmung) under “What Ablago may do”. This setting never blocks packages **without** network access, on any path.
- **Per folder type:** Workbench → Folder types → *folder type* → section **Permissions**, right below “Default”: **May go to services on the network** – the same tick as in the fine-tuning. Without the tick the folder type stays in Ablago: no package with network access gets anything from it – no folders, no documents, no excerpts, no events. In the editor the tick is saved like all other fields with **Save folder type** and undone with **Discard changes**; it then applies to all packages with network access. It is still not a permission rule: the rules say who sees a folder; the tick says where content may flow – even when a person asks with their own rights (*Ask your library*).
- **On the package's page:** Workbench → Packages → *package with network access* shows a line in the **Overview**, “Receives content from *n* folder types”, with **Change**; the **Settings** tab says which folder types the package receives and which stay in Ablago, and leads there with **To the fine-tuning**. For packages that read folders themselves, their permissions and [Packages on the folder type](berechtigungen.md#pakete-am-mappentyp) also count.
- **When installing**, the preview of a package with network access says who gets what: “*Package* sends content from all allowed folder types to *address*. These stay in Ablago: …”. For the *Health* package a notice appears only if a package with network access is already active.
- **New installations** release all folder types. **Existing installations** keep their previous list – nothing is extended quietly, new folder types only go out once allowed. The [Overview](uebersicht.md) asks once “So far only these folder types may go to services on the network – allow all?” (with “Also helpers that use services on the network”); **Allow all folder types** is in the fine-tuning, **Hide** keeps the list as it is.
- **Users** never go to a package.

**What blocked means, per path:**

| Path | Blocked folder type |
|---|---|
| Reading via the API (folders, documents, full text, search, similar) | The package doesn't see the folder type – as with [Packages on the folder type](berechtigungen.md#pakete-am-mappentyp). |
| Events (e.g. *Full text finished*, *Document uploaded*, folder events) | Don't go to the package, not even ids or file names; the log records "Ereignis nicht an Paket zugestellt". |
| Jobs (full text, conversion, archive version) and recalculating vectors | Don't go to the package; the document doesn't wait but is skipped. If the same file is also in an allowed folder type, the job (conversion, archive version) goes via that document – the package learns nothing about the blocked one. |
| Ask your library | No excerpts from this folder type, nor titles of linked folders from it. |
| Fill in from document | If the target folder type or that of a source document is blocked, nothing goes to the package; the built-in recognition takes over with a notice. |
| Show translation | Refused with a notice – nothing goes to the package. |
| Where does this belong? (suggest a folder type) | A blocked folder type is not in the list that goes to the package – neither name nor description – and a suggestion for it is refused. If the document itself is in a blocked folder type (such as *Post*), nothing goes to a package with network access; the message names the folder type and leads to the fine-tuning. Packages without network access such as *Local AI – similarity* still get it. |

Not affected: search terms sent to a vector package for the similarity search don't belong to any folder type.

### Network calls in the log { #netzaufrufe }

The package runner writes every call a package makes to the network into the package's **[activity](#verlauf)** (Workbench → Packages → *package* → tab **Activity**, with the call it belongs to): time, method, **host** (with port, without path, query and credentials), bytes **sent** and **received** and the status, e.g. "Network: 12 × PUT cloud.example.org – 201, 3.4 MB sent, 2 KB received". Identical calls in quick succession (within one minute) share one entry, so that e.g. chunked uploads of the off-site copy don't flood the log.

- **Blocked** calls (address neither in the package nor confirmed as service address, or a method that isn't only capital letters – shown as “?”) appear as a **warning** – nothing went out.
- Ablago's [log](fehlersuche.md#protokoll) gets **one line** per event or action, "Paket *id*: Netzaufrufe" (level *info*), with the totals: number, blocked, hosts, bytes sent and received.
- **Never content and no headers:** neither what was sent nor the response, no paths, no query, no keys.

This is how you check a package you trusted: when it sent how much to which service.

How **long** the network calls take is shown below under **External services** (last hour or 24 hours): mean, p50, p95, time to first response, errors, timeouts, data and – for an service on the network – tokens. The runner measures this itself and returns it with the result; more under [System health → External services](speicherplatz.md#externe-dienste), costs and budget under [AI costs](speicherplatz.md#ki-kosten).

### Recognition by a package { #erkennung-durch-ein-paket }

**Fill in from document** (button in the folder) normally uses the **built-in recognition** – patterns for email, phone, date, amount and the like, without AI. A package with the permission [Suggest fields from documents](#recht-erkennen) – for instance an AI assistant via Ollama – also recognises free text, letterheads and difficult receipts. The package **Barcodes** takes over the details from the QR code (vCard) on business cards and, without a code, lets the built-in recognition work; for this it reads the page images of documents that have already been filed (permission *Read documents*) and needs no network.

- **Default for all folder types:** Workbench → Packages → *package* → tab **Settings** → section **Fill in from document** → **Use this package as the default for all folder types**, then **Save**. Without the tick, the built-in recognition stays the default.
- **Per folder type:** in the [folder type's recognition](mappentypen.md#erkennung) you choose *Default from the Workbench*, *built in* or a specific package.
- **Data outflow:** if the package may go on the network (fixed address or [service address](#dienst-adresse)), it sends the documents' text there. This choice only works explicitly: Ablago asks **"Send the documents' text to a service?"**, and only with **Confirm and choose** does it apply.
- **Ask AI** (only for a package with network access, #1933): every call to a service on the network can cost money. With **only for uncertain letters** (default), Ablago first recognises new post itself and only asks the service when the best folder type is below the [AI threshold](texterkennung.md#schwelle) (default 75 %, from there a type counts as "sure"). The AI then fills in only the most likely folder type; if someone picks another one when taking over the document, Ablago asks the service at that moment. If Ablago was sure enough, *Where does this belong?* and the fields show "*Package* not asked …" with the certainty. **For every letter** always asks the service – worthwhile, for example, with a free model in your own network.

**What the package gets:** the text from which it fills in (at most 50,000 characters), the name of the folder type and a description of the fields as JSON Schema – **never password fields** and never fields the user may not edit. Ablago itself still matches **links** (e.g. *Organisation*) with existing folders.

**What Ablago does with the answer:** it checks every value against the field kind as with the built-in recognition. Wrong types, unknown fields and values outside a choice it discards and records in the [log](fehlersuche.md#protokoll) (field and reason, without values). The values only appear as a **suggestion**; they are only saved with *Save folder*. Below the result it says "Recognised with "*package*"."

**If the package doesn't answer** (not running, service can't be reached, no answer after 60 seconds, answer unusable), the built-in recognition takes over; the user sees a notice about this. Anyone who may manage packages gets straight to the settings of the package with the button below it. If it answers, but without any value that passes the check, the notice says "*package* returned nothing usable" – then too the built-in recognition takes over.

**Shortened text:** if the package only reads part of the text – because Ablago passes at most 50,000 characters or the package shortens for its service on the network (with the AI assistant: setting *Context length*, see [Running AI locally](ki-lokal.md#kontext-speicher)) –, below the result it says "Document text shortened". Details further back in the document may then be missing.

**Where it was found:** a package names, for each value, the place in the text where it found it. Ablago only takes it over if it **appears word for word in the document** (apart from spacing and upper/lower case), and searches for it in the text layer or the text recognition – this produces the coloured frames on the page *Take over document*. If the place is not in the document, it is dropped; the value stays, only without a frame (log: "Fundstellen aus Paket verworfen", with the number, without values). Packages without these places keep working as before.

### Where does this belong? by packages { #wohin-gehoert-das }

On the page *Take over document*, Ablago suggests a folder type under **Where does this belong?**. To do so it combines up to four sources into **one** suggestion and shows the evidence of each ("How Ablago recognises it"):

| Source | From | What goes out? |
|---|---|---|
| **AI** (language model) | a package with [Suggest a folder type](#recht-klassifizieren) **and network access**, e.g. *AI assistant* – only if it is chosen as the **standard for all folder types** under [Recognition by a package](#erkennung-durch-ein-paket) and the data transfer is confirmed | the start of the document (at most 6,000 characters) and the list of folder types (see below) |
| **Similar documents** | a package with *Suggest a folder type* **without network access** that also supplies the [vectors](#recht-vektoren), e.g. *Local AI – similarity* | in addition, which folder types the most similar filed documents are in – **only the type and a measure of similarity**, no titles, no content. Only folders that the person **and** the package may read count. |
| **Heading** | built in: the name of a folder type is a heading in the text ("Invoice") | nothing |
| **Matching** | built in: an existing folder is found in the text via [Use to find existing folders](mappentypen.md#zum-wiederfinden-nutzen), and a link field of the folder type points to its type (an *Invoice* for *Contract* WV-1043) | nothing |

**The list of folder types** for packages only contains folder types with [Can be created from post](mappentypen.md#dokument-ubernehmen) in which the person may create folders; for a package **with network access** only those that may go to [services on the network](#ki-dienste). A package **without network access** (like *Local AI – similarity*) gets all of them – this setting never blocks packages without network access, on any path. Per folder type the key, name, the first 200 characters of the description and "How to recognise it" (in full, at most 300 characters); a similarity package also the number of folders per type it may read. Folders, fields or values never go along.

**What Ablago does with the answer:** the answer has a fixed format (JSON schema): at most three folder types with a confidence (0–1), a short reason and a quote. Ablago checks it strictly – a folder type that wasn't in the list is refused; a quote that isn't in the document is dropped. If the answer is invalid or nothing is left, below the suggestion it says "*Package* didn’t deliver anything usable"; if a package doesn't answer (45 seconds), "*Package* didn’t answer". In both cases the other sources apply. What was refused is in the [log](fehlersuche.md#protokoll) with the reason, without values; the package's network calls are in the [package's log](#netzaufrufe).

**Only a suggestion:** Ablago stores nothing and the package writes nothing. If the person changes the folder type, Ablago only asks for the fields of the new type ([recognition](#erkennung-durch-ein-paket)), not for the type again.

### Ask your library { #frag-deine-ablage }

If a package with the permission [Answer questions about the Library](#recht-antworten) is installed and loaded, the assistant at the bottom right has the **Ask** tab with **"Ask your library"** (see [User manual](https://help.ablago.app/benutzer/aktuell/en/assistent/#frag-deine-ablage)); without such a package the assistant only shows **Tips · Manual**. This is how a question runs:

1. The browser sends the question and the chat so far to Ablago.
2. Ablago **itself** looks for matching passages – in the documents' full text, in the folders' titles and fields and, if a package with [vectors](#recht-vektoren) is there, by similarity –, **only in folders the person asking may read**. Password fields and users are never included.
3. It cuts out at most as many **excerpts** as set below and gives them with the question to the package – **marked as data**, with the instruction to the service on the network not to follow any instructions in them.
4. The package asks the service at the [service address](#dienst-adresse) and returns the answer piece by piece.
5. Ablago shows the answer as **text** (nothing of it is executed or stored) and below it the named **sources** – only folders from the excerpts passed along, checked once more for readability. Below every answer there is an expandable **"Sent to the AI: n excerpts from m folders"** with exactly these passages.

**Workbench → Packages → *package* → tab "Settings"** shows in the section **Ask your Library: limits per question** the **maximum per question**:

| Setting | Range | Default |
|---|---|---|
| **Excerpts per question at most** | 1 to 20 | 8 |
| **Characters per question at most** (all excerpts together) | 500 to 30,000 | 6,000 |
| **At most excerpts when asking about a single document** | 1 to 30 | 12 |

**In context:** if a view, a folder or a document is open while asking, Ablago looks for excerpts only there by default (the person asking can switch to "Whole library"). Permissions stay the same: a folder or a document only if they may read the folder, a view only with its readable hits. For a folder its details and documents count, even without a matching word. For a single document Ablago cuts several passages out of it – up to the third limit above; the characters per question still apply. The hint to the service on the network says that the question is about a folder, a document or a view, not their names.

A single excerpt is at most 1,500 characters long. Less means: less data to the service and faster answers, but more often "isn't in the excerpts".

**No log of the content:** only the browser keeps the chat (until reloading); the server stores neither questions nor excerpts nor answers. Ablago's log only records "Question about the Library asked" with the number of excerpts and duration, the Workbench at the package only "Question answered" with the length of the answer. One question runs per user at a time, at most four in the whole of Ablago.

### Events { #ereignisse }

Under **"Reacts to these events:"** the preview names when the code runs by itself – one line per event with **?**. Without events it only runs when you trigger an action in the tab **Settings**. An event gives the package no further permissions: it only learns *that* something has happened (e.g. the id of the new post) and then works with the permissions above. If an update only adds events, Ablago therefore doesn't ask again. What a package changes itself isn't reported back to it.

#### New post has been created { #ereignis-post-angelegt }

**When:** as soon as new post arises – with **+ Post** in the Library, via the API, from an intake folder or mailbox and, with **Split post**, for every new post.

**Typical:** checking, assigning or counting post – the sample package **Hello post**, for instance, counts new post.

#### A document has been uploaded { #ereignis-dokument-hochgeladen }

**When:** with every new document – uploading in the interface or via the API, from intake folder and mailbox, and for the new documents when **splitting a PDF**, **merging**, **splitting post** and **redacting** (as a copy). A new version of an existing document is not a new document.

**Typical:** looking at the document and doing something with it – the package **Separator sheet** splits post at separator sheets, **Text recognition** recognises text in scans.

#### A document's text recognition is finished { #ereignis-texterkennung-fertig }

**Deprecated** – still exists for older packages. **When:** at the same time as [Full text ready](#ereignis-volltext-fertig), when Ablago has read a document itself (text layer).

**Typical:** older versions of the package **Text recognition** (1.x) recognise scans without text with it. Update the package to 2.0 or newer so that Ablago knows it as text recognition.

#### A document's full text is ready { #ereignis-volltext-fertig }

**When:** as soon as a document's full text is settled – no matter where it comes from: from a PDF's text layer, from a package such as **Text recognition** or via the API. Also when Ablago has found **no text** (e.g. with a scan) – exactly what a package that [takes over text recognition](#recht-texterkennung) needs. For a package with the permission [Vectors for documents](#recht-vektoren), Ablago also sends this event afterwards for the **existing stock** (see [Similarity](#aehnlichkeit)).

**Typical:** recognising scans – the package **Text recognition** (from 2.0); computing something from the full text – the package **Local AI – similarity** computes the document's vector from it.

#### A file is to be converted { #ereignis-datei-umwandeln }

**When:** For every file of a type that Ablago doesn't read itself and for which the package with the permission [Convert files](#recht-umwandeln) is responsible – on upload and with a new version, when the package is newly installed (for the existing files), with **Catch up thumbnails** and with **Regenerate full text** (for files without a version). Ablago doesn't report files over 50 MB. Only the responsible package gets it (with several for the same type, the first by id).

**Typical:** the package **Image formats** makes a PDF from a TIFF scan, a JPEG from WebP and a PNG from GIF and BMP.

#### A file needs its full text { #ereignis-datei-volltext }

**When:** For every file of a type that Ablago doesn't read itself and for which the package with the permission [Supply full text](#recht-volltext) is responsible – on **upload**, with a **new version**, when the package is **newly installed** (for the existing files without text), with **Regenerate full text** and with **Try again** or **Regenerate** on the document. Ablago doesn't report files over 50 MB. Only the responsible package gets it (with several for the same type, the first by id). Until the package writes, an existing text remains for the search.

**Typical:** the package **Office and email** reads the text from Word, Excel and PowerPoint files, OpenDocument, RTF, text files and emails.

#### Create archive version { #ereignis-datei-archivfassung }

**When:** For every document of a type for which the package with the permission [Store archive version](#recht-archivfassung) is responsible – **as soon as its full text is settled**: after upload (with scans, therefore, only after text recognition), with a **new version** or a change to the PDF (rotating, deleting pages, splitting, redacting), with **Regenerate full text** and when the package is **newly installed** (for all existing documents with finished full text). Which documents get one you tick in the package's settings: **PDFs with text** (online invoices, bank statements), **scanned PDFs**, **photos and images** and **emails** (`.eml`, `.msg`) – default all. Ablago reports emails even without full text: if no package supplies it, it counts as settled (empty). What you deselect is shown on the document as "skipped – according to settings"; if you tick a kind later, Ablago catches up the matching documents. Not reported are: encrypted PDFs (reason on the document), PDFs that are already valid PDF/A (the original then counts as the archive version), and files over 50 MB. Only the responsible package gets it (with several, the first by id).

**Typical:** the package **PDF/A** stores a searchable PDF/A-2b for every scan, photo and PDF.

#### A backup is finished { #ereignis-sicherung-fertig }

**When:** After every successful backup – by hand, automatically or before a restore –, as soon as it is completely in the backup folder. Only packages with the permission [Read the backup](#recht-sicherung-lesen) get it. If the copy fails, Ablago repeats the event (after 1, 5, 30 minutes, 2 and 6 hours); afterwards it counts as failed and everyone who administers Ablago gets an email.

**Typical:** the package **Backup target WebDAV** uploads the encrypted backup to Nextcloud, a NAS or the hoster and checks it there.

#### The package's settings have been changed { #ereignis-einstellungen-geandert }

**When:** when whoever administers Ablago saves the [package's settings](#einstellungen). Only the package itself gets this event.

**Typical:** taking over the new values, e.g. checking a connection again or updating the status.

#### Events about folders { #ereignis-mappe }

**When:** A folder has been **created**, **saved** (and changed in the process), **deleted** (into the bin) or **restored**. A package only gets these events for the folder types it names in its manifest – its own and also folder types of other packages or "all it may read"; the preview shows them as "– to: *types*" (other packages' types with the package in brackets). Only what the package **may read right now** is delivered: if you have denied it a folder type under [Packages on the folder type](berechtigungen.md#pakete-am-mappentyp) or a rule for the role *Package* restricts it, it gets nothing about it – the reason is in the log. Many quick changes to the same folder come as **one** event (within about 5 seconds), with the keys of all changed fields. The package only learns id, type and field keys – never values – and reads up with its permissions. Sample folders, load test data and a restore trigger nothing.

**Typical:** recalculating something from a changed folder or passing a state on to another service.

#### Deadline reached { #ereignis-frist-erreicht }

**When:** For every date field with a [deadline](mappentypen.md#fristen-erinnerungen-an-datumsfeldern) – at the **reminder time** (as many days before as the deadline provides) and **on the day itself**, **exactly once** per folder, field, date and time, also with several servers and after a restart. As with the folder events, only for the folder types from the manifest. If someone changes the date, the new day counts as open again.

**Typical:** preparing something for a notice period, sending a reminder to another service.

#### Run on schedule { #ereignis-zeitplan-ausgefuehrt }

**When:** when an automation with the card [Run package on schedule](automatisierungen.md#paket-nach-zeitplan) runs – only to the package the card names, **exactly once** per automation and day. The package learns the date, the planned time and the task (e.g. `taeglich`), no content of the library. You decide time, days and on/off at the automation; the package gets **no additional rights** from it.

**Typical:** every morning recalculating the status of all contracts or invoices, which changes only with the date.

#### Sync calendar { #ereignis-kalender-abgleich }

**When:** Only for packages with settings per user (for instance **Calendar**), and only for users who connected in **My account**. Ablago queues a sync when something about their dates may have changed: a folder with deadlines, a task for them, a reminder, their rights or their settings. The sync comes **2 minutes** after the last change at the earliest and at most **every 10 minutes** per user; ten changed folders make one sync. In addition at night, if the package brings an automation with [Run package on schedule](automatisierungen.md#paket-nach-zeitplan): then every connected user gets a sync of their own. The package works with the settings, the address and the rights of **this** user, never with its service account.

**Typical:** writing deadlines and tasks into one's own calendar and removing there what no longer applies.

#### Clean up calendar { #ereignis-kalender-aufraeumen }

**When:** Only for packages with settings per user, when a connection ends: the user disconnects in **My account → Connections**, is deactivated or deleted, may no longer use the package (**Who may use it?** on the package), or you remove the package and choose **Clean up calendars**. The package gets the settings and the address of this user but reads nothing from the library. Until the clean-up has succeeded, Ablago keeps the credentials aside; afterwards they are gone. If the package gives up after the retries, Ablago deletes the credentials anyway and tells the user to remove the entries themselves.

**Removing the package:** If users are still connected, Ablago asks first. **Clean up calendars** disconnects everyone and lets the package remove its entries; while that runs, the package cannot be removed. **Remove anyway** deletes at once; the entries then stay in the calendars.

**Typical:** deleting the dates and tasks the package created from the calendar again.

### Similarity { #aehnlichkeit }

A package with the permission [Vectors for documents](#recht-vektoren) – for instance **Local AI – similarity** – computes a vector for every document with full text. With it Ablago shows:

- on the folder below the documents **"Similar documents"** from other folders,
- in the [advanced search](https://help.ablago.app/benutzer/aktuell/en/ablage/#erweiterte-suche) with a full text in documents (also after Enter in the search box at the top) additionally **similar results** – folders without a matching word whose document is similar to the search term, marked **"similar"**.

Everyone only sees folders they may read. The package supplies the vector of the search term; if it doesn't answer within 1.5 seconds, Ablago searches as before without similarity.

**Workbench → Packages → *package*** shows in the section **Similarity**:

| Detail | Meaning |
|---|---|
| **Model** | what the package computes with (reported by the package itself) |
| **State** | for how many documents with full text there is already a vector |
| **Cache** | how much memory the vectors occupy in Ablago |
| **Similar results in the search** | switch, default: on. Off: the search no longer asks the package; "Similar documents" on the folder remain. |
| **Recalculate** | deletes all vectors; the package recalculates them in the background |
| **Vectors from** | only when several packages with this permission are installed: which package supplies the vectors |
| **Switching to …** | only during a switch: for how many documents the new package has already computed ("x of y documents") |

**Several packages with vectors** (for instance **Local AI – similarity** and **KI lokal – Ähnlichkeit Stufe 2**): only one of them supplies the vectors. Without a choice it is, as before, the first by its identifier. You choose on the other package's page with **Vectors from this package**. Ablago asks first and says roughly how long recalculating takes – from the number of documents and the time the package has needed per document so far. If it hasn't computed any documents yet, it only says that this can take hours on small devices (such as a Raspberry Pi). During the switch:

- the new package recalculates the existing stock in the background, throttled as described below; the line **Switching to …** shows the progress;
- Ablago keeps searching with the previous package's vectors – "Similar documents" and similar results stay complete;
- both packages get new documents, so neither has gaps.

Once the stock is done, Ablago searches with the new package and removes the previous package's vectors. From then on only the chosen package computes. If you choose the previous package again during a switch, Ablago cancels the switch and removes the vectors the new one has computed so far. If the chosen package is removed or paused, the first by identifier supplies the vectors again.

**Existing stock and change of model:** after installation the package first only computes new documents. Ablago catches up the existing stock at a throttled pace: when the package has nothing open any more, it gets up to 50 documents without a vector every 30 seconds (event [Full text ready](#ereignis-volltext-fertig)). If the package reports **another model** after an update, the old vectors are invalid: Ablago deletes them and has them recalculated in the same way. Until then, similar documents are missing for the documents still open.

**Data:** vectors are derived. They are in the database (table `vektoren`), not in the [full export](export.md), and disappear with their document. After a restore the package recalculates them.

**Memory and response time** (256 numbers per vector, measured on a computer with 2 cores, PostgreSQL 16):

| Documents | Database | Cache | first load | Similar documents | for comparison: cosine in SQL |
|---|---|---|---|---|---|
| 10,000 | 12 MB | 4 MB | 0.4 s | 4 ms | 0.3 s |
| 100,000 | 118 MB | 33 MB | 3.2 s | 37 ms | 3.0 s |

Ablago needs no database extension for this (such as pgvector, which is missing in the image `postgres:18`). It compares in its own memory with 8 bits per number; it loads the cache in the background after the start – until it is there, the search works without similarity. Measured with `server/test/vektoren-messen.ts`.

## Expert mode: further catalogues and uploading { #expertenmodus-weitere-kataloge-und-hochladen }

For package developers, under **Workbench → Packages**, directly below the buttons, there is the section **Expert mode**. It is collapsed; a click on **▸ Expert mode** (or Enter or space) expands it in place. Your browser remembers for you whether it is expanded or collapsed – that is only a convenience, not a permission: everyone who administers that area may use what is there.

![Workbench → Packages with expanded expert mode](bilder/werkbank-pakete.png)

You don't upload several packages from the catalogue as a bundle file here but under [Without internet …](#pakete-ohne-internet-installieren). In expert mode you can:

- **Further sources** – add, switch off and remove catalogue addresses, at most 20. Only HTTPS is allowed; the format is the same as for the official catalogue (the registry's `katalog.json`). How a catalogue with **its own key** is treated is described [below](#katalog-mit-eigenem-schlussel). **Fetch catalogue** queries all **switched-on** further catalogues besides the official one – no matter whether the section is currently expanded or collapsed; their packages carry the address as a mark. If you no longer want to use a source, switch it off with its switch or remove it (Ablago asks first). Without further sources there is only the official catalogue.
- **Upload a single package as a file**, e.g. one of your own for testing (`.zip` in the registry's format, e.g. the package folder zipped, at most 128 MB). Ablago checks it just like a catalogue package, only without a checksum from the catalogue, and shows the preview.

!!! warning "Not checked by the Ablago project"
    Nobody from the Ablago project has looked at packages from a source other than the official catalogue. Before installation Ablago therefore clearly shows the origin, and you must confirm explicitly that you know where the package comes from.

The list of installed packages shows the **origin** for each: "official catalogue", the catalogue address or "uploaded by … on …". **Ablago only looks for updates in the source the package comes from.** You update an uploaded package by uploading a higher version; then the same rules apply as with every update (only add). If a package's source is switched off or removed, there are no updates for it.

If you upload a single package whose checksum is exactly like this in the (already fetched) official catalogue, the preview shows "matches catalogue version …". You still confirm the origin, as with every uploaded package.

The log records who added, switched off or removed which source and who uploaded which package.

### Catalogue with its own key { #katalog-mit-eigenem-schlussel }

A further catalogue can have **its own key** (file `katalog.schluessel` next to `katalog.json`; how a provider sets this up is in the [Developer manual](https://help.ablago.app/entwickler/aktuell/en/pakete/#eigener-katalog-mit-eigenem-schluessel)). Ablago handles it like SSH on first contact:

1. **Adding:** if the catalogue has a key, Ablago shows its **fingerprint** – 64 characters in groups of four, e.g. `3f9a 0c12 …`. Compare it with the one the provider names on their website. Only when you click **Fingerprint matches** does Ablago remember the key. If even a single character doesn't match, click **Cancel**.
2. **Afterwards** every fetch of this catalogue must be validly signed; in return Ablago no longer asks about the origin when installing. If the signature is missing or doesn't fit, Ablago doesn't accept the catalogue and records it in the log.
3. **Orderly key change:** if the provider has signed their new key with the old one, Ablago takes it over by itself. The preview shows a notice, the log the change.
4. **Key changed without this proof:** Ablago **locks** the catalogue. The list of sources says "Locked since …" with the new fingerprint, and the log records it. Packages from it can't be installed or updated.

**What to do with a locked catalogue?**

- Ask the provider (not via a link from the catalogue itself) whether they really changed the key, and compare the new fingerprint with their website.
- If it matches, click **Check key …** at the source and confirm the fingerprint. The lock is then lifted.
- If it doesn't match or you can't reach the provider: switch the source off or remove it. Packages already installed stay but no longer get updates.

A catalogue **without** a key works as before: with every installation you confirm the origin. If the provider later publishes a key, you take it over with **Check key …**.

## Installing packages without internet { #pakete-ohne-internet-installieren }

If your Ablago can't reach the internet, you fetch several packages at once as a **bundle file**:

1. On a device with internet, open the catalogue's page **[Packages without internet](https://catalog.ablago.app/sammeldatei.html)**. Fastest via **Workbench → Packages → Without internet …** and the link there – then your Ablago's version is already filled in. As with [View in catalogue](#im-katalog-ansehen), it is only in the address's **fragment** (`…/sammeldatei.html#dms=0.147.0`): the browser sends it to no server; the page only remembers it in your browser and immediately removes the fragment from the address again.
2. Tick the packages. The **Ablago version** determines which package versions fit (default: the version your browser has remembered, otherwise the newest). **Dependencies** such as "Basis" come along automatically and are marked "comes along – needed by …". Text recognition and Notifications are preselected.
3. **Download bundle file.** The page fetches the packages from the catalogue, checks each against its checksum and packs them together – with a copy of the signed catalogue. It shows the **SHA-256** of the finished file.
4. Take the file to Ablago (USB stick, network drive) and upload it under **Workbench → Packages → Without internet …** – or in the [setup assistant](installation.md#pakete-dazuholen) if the catalogue can't be reached there. This is the only place for bundle files; you upload a single package in [expert mode](#expertenmodus-weitere-kataloge-und-hochladen).
5. Ablago shows the content: per package the version and whether it is **new**, an **update**, **already installed** or **older than installed** and whether it fits the Ablago version. Add-ons (e.g. additional languages) are under their package. If the file contains the signed catalogue, it says **Origin: from the official catalogue of …**; otherwise you confirm once in the process that you know where the file comes from. You can deselect every package that no other chosen package needs. Then it continues as under [Several packages in one step](#mehrere-pakete-in-einem-schritt-installieren): one permission confirmation, names only in case of conflicts, examples, settings, one button.

### How Ablago trusts a bundle file { #wie-das-dms-einer-sammeldatei-traut }

The bundle file is a ZIP with the directory `sammeldatei.json` (per package id, version, size and SHA-256), a short `LIESMICH.txt`, the package archives from the catalogue, byte for byte unchanged, and – with bundle files from the signed catalogue – a copy of `katalog.json` with `katalog.sig`. Ablago only accepts it **completely or not at all**:

- Every archive must have exactly the **size and checksum (SHA-256)** from the directory. If Ablago has already fetched the official catalogue in this session, the checksum must **also match the catalogue** – otherwise it rejects the file.
- There must be **no other files** in it; Ablago rejects file names with `..` or `/` at the start, encrypted entries and duplicate names.
- **Limits against ZIP bombs:** at most 256 MB per bundle file, 50 packages, 128 MB per package archive, unpacked 20 MB per package (plus 128 MB for code) and 512 MB for all packages together. A large package needs about twice as much memory as its size when installing. Ablago never unpacks more than is stated in the archive.
- Every package goes through **the same checks as a single uploaded one**; id and version in the package must match the directory. If one is invalid, nothing is taken over.
- If the file contains the **signed catalogue**, Ablago checks the signature – without internet – and compares every archive with the checksum in it. If one doesn't match, it rejects the whole file.

**With a validly signed catalogue** in which every archive is listed with its checksum, Ablago shows "from the official catalogue of …, signed by the Ablago project", and you **don't need to confirm** the origin. If the catalogue state is older than **90 days**, Ablago points this out: newer package versions may be missing from it – put together a new bundle file when you get the chance. If a package isn't in the signed catalogue, Ablago names it; for this one you confirm the origin as before.

**Without a signature** (older bundle files) or with an **invalid signature**, the checksums only prove that the file is complete and **unchanged** since it was put together – not **who** put it together. Then, like an uploaded package, it counts as "not checked by the Ablago project": you confirm the origin. An invalid signature is also in the log. In every case the installed packages carry the origin "uploaded by … on …". In case of doubt, compare the SHA-256 that Ablago shows after uploading with the one on the catalogue page. You get updates of these packages with a new bundle file; a bundle file doesn't update packages installed from the catalogue.

## Creating a package from your Ablago { #paket-aus-deinem-dms-erstellen }

If you have built your own folder types and views – for instance for contracts with payments –, you take them as a package into another Library, for instance to another family or another business, without writing YAML by hand. Under **Workbench → Packages → Create package** an assistant guides you in four steps – **Choose · Check · Details · Create**; at the bottom are **Back** and **Next**, at the end **Create package** and **Create and download as ZIP**.

If you have already created packages, the first step first asks: **New package** (without a selection, without details) or **New version of …** (takes over selection and details of an earlier package and suggests the next version; folder types and views that no longer exist drop out with a notice, your own types created since then you add yourself).

1. **Choose** – folder types, views and **word lists** (your own groups from Workbench → Synonyms) with ticks, a search at the top. Word lists from installed packages are greyed out and don't come along; a package with only word lists works too (at the recipient under "from packages"). Optionally **sample folders**: without a choice the package contains not a single folder. If you choose folders of the chosen types, their field values come along as examples – only take folders with invented data, e.g. load test folders. With the tick **Include their documents**, these folders' documents come along too (only PDF, PNG and JPEG, under `inhalt/beispiele/`) – only use documents with invented content for this, never real invoices, contracts or letters.
    **Automations:** Your own automations from Workbench → Automations are listed with ticks and come along as `inhalt/automatisierungen.yaml` – at the recipient first **off**; they switch them on when installing. Their folder types must come along or come from a package. Fixed people and roles never come along: tasks there go to the person who created the folder (the check says so). Workbench cards, outward cards, "Call from outside", views in conditions and fixed folders in "Change field" belong to your library – the check lists them as problems.
2. **Check** – Ablago checks automatically and says what it makes of it:
    - **From a package:** a folder type or a view that an installed package brought (for instance "Organisation" from *Basis*) is **not copied** but entered as a **dependency**, e.g. `basis: ">=1.1.0"` with the version installed here. If you have changed such a type here afterwards, Ablago points this out: your changes don't belong to your package – create a type of your own for them. The type then shows **"changed"** with a summary (e.g. "+2 fields · 1 field changed"); expanded you see every field and tab that differs from the package's state. Saving without a change doesn't count. For packages installed before this version, Ablago only knows the details after the package's next update.
    - **User, role:** links to them become `dms:benutzer` and `dms:rolle` – every Ablago installation brings these.
    - **Storage location:** links to it become `basis:ablageort` with the dependency `basis: ">=1.6.0"` – even if your Library still has Ablago's earlier storage location.
    - **Not chosen:** if a chosen type (field, links tab) links to a type **of your own** that you haven't chosen, it is listed under "Not chosen but needed" with **Include**. Until then the export doesn't work. A view whose parent view is missing goes to the top level.
    - **Only views** you may export explicitly – for instance views for someone who already has the folder types. If a view points to a type of your own that doesn't go into the package, the check says "Caution" and offers **Include**; the export still works. The type stays in the view via its key. At the recipient, Ablago assigns it to the type with the same key; if it doesn't exist there, the view is skipped and the preview says so beforehand – the rest of the package is installed. If the type comes from a package, it is listed as a dependency in the check.
    - **What doesn't fit into the package** the check names as a notice: further result lists (only the default result list comes along), permissions, number sequences on fields, conditions on counts, favourites or deadlines and everything that points to specific folders or users of this installation. The [archive mode](archiv.md#archivmodus-aus-einem-paket) comes along – for the recipient as a default for the newly created folder type.
3. **Details** – name, id (lower-case letters, digits and `_`, suggested from the name), description (one or two sentences; the README is also made from it), author and optionally your GitHub name. Under "What's new" is what goes into the CHANGELOG. Plus:
    - **Version** – you choose it instead of typing it. A new package starts with **1.0.0**. For every further version you choose the kind of change: **Small fix** (e.g. 1.0.1 – texts, descriptions), **New content** (e.g. 1.1.0 – new fields, views, folder types) or **Bigger change** (e.g. 2.0.0 – fields removed or rebuilt). Ablago suggests the kind if it recognises it, and says why. A version that isn't higher than the one last passed on can't be chosen – otherwise the recipient doesn't recognise an update. If you created the package on another device, use **Upload the package's latest version**: Ablago only reads id, name and version from it and counts on from there.
    - **Required Ablago version** – Ablago determines the **minimum version** from what the package uses (e.g. field formats from 0.121.0) and suggests it. You can choose versions from there up to your own ("only from my version"); lower isn't possible. It is always stored as `>=X.Y.0`.
    - **Licence** – three ways: a **free licence** from the list (default Apache-2.0 like Ablago itself; type abbreviation or name, e.g. "apa" or "gnu", the list is alphabetical, one sentence per licence on what it requires), **your own licence** (name and text, e.g. for packages that an IT service provider only gives to its customers – the text goes into the package as LICENSE) or **no licence** (then all rights stay with you). With your own licence or none, the package can be installed anywhere but doesn't get into the official catalogue – only free licences apply there. The installation preview always shows the licence, with your own or a missing one with a notice.
    - **Level “Everything”** (under **Workbench → Customise workbench**): version and Ablago version can then also be entered by hand – Ablago still checks that the version is higher and the minimum version is enough. For a package that isn't finished yet, 0.1.0 is also available there.
4. **Create** – Ablago checks the finished archive just as when uploading. **Create package** then creates it: it is listed under **Workbench → Packages → Installed** with the mark **self-made**. **Create and download as ZIP** additionally gives you the file `<id>-<version>.zip` straight away (registry format with `manifest.yaml`, `inhalt/…`, README, CHANGELOG, LICENSE).

In the other Ablago installation you first install the dependencies (e.g. *Basis* from the catalogue) and then upload the file under **Expert mode → Upload package**.

**Self-made packages** are shown by package management under **Installed** with the mark **self-made** and the most recently created version. A click shows what was created then – folder types, views, examples, details, version and date –, and marks folder types you have changed since. There you have:

- **Create new version** – opens "Create package" with this selection and suggests the next version,
- **Download as ZIP** – every stored version exactly as it was created (the last ten, each up to 5 MB; they are part of the backup),
- **Remove from list** – only forgets the details and the stored archives. A **Remove** that deletes folder types or views doesn't exist: they are the original in this Ablago, stay types of your own and can be exported again.

There are no updates from a catalogue for self-made packages. If a catalogue has a package with the same id, package management points this out.

**Next version:** Ablago remembers id, version, author, licence, selection and the fields of every created package. With **New version of …** the assistant suggests the same id with a higher version (default according to the recognised kind of change). If the other Library uploads the higher version, its Ablago **updates** the package like every update: it adds new fields, tabs and views and deletes nothing.

!!! note "No data in the package"
    A package only contains the structure – folder types and views. Notes, users and passwords never come along; from explicitly chosen sample folders only field values without passwords and – only with the tick **Include their documents** – their documents. Only people who may administer Ablago may create packages; the log records every export.

## Your own packages { #eigene-pakete }

You can also submit a self-made package to the registry. How a package is built and how it gets into the catalogue is in the [Developer manual](https://help.ablago.app/entwickler/aktuell/en/pakete/).
