# What Ablago may do {#was-ablago-darf}

Instead of asking separately for every package and every folder type, you decide **once** what Ablago may do. Ablago keeps to this in the server – even if someone bypasses the interface – and during setup no longer asks each time within this limit. If you later install a new package with code in the workbench, the preview shows its permissions and you confirm them once with a tick – also within the limit. That way you know what each package may do.

The card **What Ablago may do** is at the very top of the [workbench overview](uebersicht.md). It shows your two answers as two sentences. **Change …** shows the two questions as rows of buttons, from little to much. Below, it says what the chosen answer means, with its full name: the button **Only here** stands for “Also helpers that only work here”. Only people with **Full administration** may change it; everyone who administers can see the card.

## What suits us? { #was-passt }

**If in doubt: the recommended answers.** With **Only here** and **Propose** everything stays in Ablago, and nothing is applied without you. You can [change](#aendern) both at any time.

Which packages may Ablago use?

| This is how it is for you | This fits |
| --- | --- |
| For now we only want to file things and set up everything ourselves. | **None** |
| Ready-made templates such as Household or Contracts are enough for us. | **Templates only** |
| Ablago should help us, but our documents should not leave the device. | **Only here** (recommended) |
| We want to ask an AI assistant, back up outside our home or fetch data, such as the inspection report from the KBA. | **Also on the network** |

How much should Ablago do on its own?

| This is how it is for you | This fits |
| --- | --- |
| We file every letter ourselves and do not want proposals. | **Nothing** |
| We want to save typing but take a quick look at every letter. | **Propose** (recommended) |
| We get a lot of post, and looking it over afterwards is enough for us. | **Do everything** |

**Before you choose Do everything:** if a letter needs a missing package, Ablago then connects to the catalogue on the internet by itself and installs it without asking. Your first answer decides which packages these may be – with **Also on the network** this includes packages that send data to services on the network. More under [Missing packages](#fehlende-pakete).

**Documents nobody else should see:** even with **Also on the network** you can keep individual folder types in Ablago, such as health. You decide that in the [fine-tuning](#feinabstimmung).

## Question 1: Which packages may Ablago use? { #pakete }

| Answer | What is added |
| --- | --- |
| **None – only Ablago itself** | You set up folder types and workflows yourselves. What comes with Ablago, such as text recognition, still works. |
| **Templates only** | Plus ready-made folder types and views such as Household or Contracts – without code of their own. |
| **Also helpers that only work here** (recommended, default) | Plus packages with code of their own, such as a separator sheet or an AI on this device. Nothing leaves Ablago. |
| **Also helpers that use services on the network** | Plus packages that use services on the network – on the internet or in your home: backup to a remote target, mail through a sending service, an AI assistant. They get content from all folder types. You decide in the [fine-tuning](#feinabstimmung) which folder types may go out. Ablago itself then also looks things up online without asking during setup, such as your [mail server](e-mail-versand.md#server-und-port-finden). |

With any other answer, Ablago asks for each case before it looks something up online during setup, and says what goes out.

Ablago reads from the package itself where it belongs: without code of its own it is a template, with code and without addresses on the network a helper that only works here, with addresses on the network (including a service address from the settings) a helper that uses services on the network – whether the service runs on the internet or in your home, such as an AI on the NAS.

- **Installing and updating:** a package above the limit cannot be installed. The preview says why in words, e.g. "“Translation” uses services on the network – you have not allowed that.", and offers **Allow …**.
- **Updates:** if an update lifts a package above the limit (for example it newly uses services on the network), Ablago does not install it: "The update for “Translation” newly uses services on the network – you have not allowed that." The installed version keeps running.
- **What comes with Ablago** (built-in helpers) runs with every answer: text recognition, PDF/A, full text and conversion from the official catalogue, without internet – including their add-ons such as further languages for text recognition. A package from another publisher that replaces such a helper follows question 1.

## Fine-tuning: Which folder types may go to services on the network? { #feinabstimmung }

“Also helpers that use services on the network” is **one decision**: packages with network access such as the AI assistant receive content from **all folder types** – including post and health, including folder types added later. If individual folder types should stay in Ablago, decide that here:

1. Workbench → Overview → card **What Ablago may do** → open **Fine-tuning: Which folder types may go to services on the network?**.
2. Remove the tick for the folder types that should stay in Ablago – for example *Health* and *Post*. This takes effect immediately for all packages with network access. Next to the heading it says how many may go out: “All”, “All except 2” or “None”.

The tour **Decide what may go to services on the network** (assistant → Tips) shows the way too. The folder type has the same tick under *Permissions* (“May go to services on the network”); there it is saved with **Save folder type**. The page of a package with network access and the message “Nothing went to …: the document is in the folder type …” lead here with **To the fine-tuning**.

- **Packages without network access** – such as *Local AI – similarity* or text recognition – are never affected by the fine-tuning: they receive all folder types, according to their permissions.
- **When installing** a package with network access, the preview says who gets what, e.g. ““AI assistant” sends content from all allowed folder types to the address from the setting “Service address”. These stay in Ablago: Health.” For the *Health* package a notice appears if a package with network access is already active.
- **Existing installations** keep their previous list; new folder types only go out there once allowed. The overview asks once “So far only these folder types may go to services on the network – allow all?”. **Allow all folder types** in the fine-tuning switches to “all folder types”; if one should stay in Ablago, remove its tick afterwards.
- Who *sees* a folder is still up to the [permissions](berechtigungen.md) – there is no second, hidden block for services on the network there.

## Question 2: How much should Ablago do on its own? { #selbst }

- **Nothing on its own**
- **Recognise and propose** (recommended, default)
- **Do everything, I check afterwards**

| Answer | What Ablago does |
| --- | --- |
| **Nothing on its own** | Ablago recognises nothing and proposes nothing; you assign post yourselves. What bundled routines do keeps running: reminders from packages, “Post for you” and exactly read values that a routine applies. |
| **Recognise and propose** | Ablago recognises post and proposes in **Where does this belong?** where it belongs and what goes into the fields. Nothing is applied until you confirm it. |
| **Do everything, I check afterwards** | Ablago assigns post recognised with certainty on its own, fills **only empty fields** there from the document (never overwrites), enters **From**, **date** and **subject** in the post itself as long as nothing, only the day of arrival or the scanner's file name is there (as the subject: folder type and sender, or the letter's own subject line if no folder type is recognised), gives documents that still have their name from the scanner or phone a fitting name, and creates a new folder if the folder type is recognised with certainty and there is no fitting folder yet. This is listed under [To review](https://help.ablago.app/benutzer/aktuell/en/nachsehen/) – with **Undo**; nobody has to confirm it. **If a letter needs a missing package, Ablago connects to the catalogue on the internet by itself and installs it without asking** ([Missing packages](#fehlende-pakete)). |

**Services on the network:** If question 1 also says **Also helpers that use services on the network**, Ablago also fetches data a package offers for a code on the document – for example the inspection report from the KBA for the QR code of a vehicle inspection. Once per folder, right after assigning or creating it. If the post is still in *New post*, Ablago fetches the data while you check it without asking, for the next post already in advance. Without this permission the offer waits for the button. Fetched values go into empty fields and only replace what Ablago has just read itself (such as a misread mileage). If the folder for a link is missing, such as the testing body, Ablago creates it. Folder types that may not go out according to the [fine-tuning](#feinabstimmung) are left out; every fetch is listed under [External services](speicherplatz.md#externe-dienste) and under To review.

Values Ablago is unsure about are never applied on its own. Folder types with **Never assign automatically here** and folder types in archive mode stay with the proposal even with “Do everything”.

**New folders only after a passed self-test:** Ablago creates a new folder without asking only for folder types the [self-test](texterkennung.md#selbsttest) confirms: at least 20 examples and under 1 % “sure, but wrong” – in both directions, so neither this type recognised wrongly nor another document wrongly taken for this type. Without a self-test, with an aborted one or with too few examples, it stays with the proposal. If you correct a folder type recognised with certainty twice in 30 days, Ablago proposes it again until a new self-test confirms it. Whether a folder type is filed without asking is shown in the self-test in the column **File without asking**.

Before you raise to **Do everything, I check afterwards**, Ablago shows what will then change directly: Ablago itself (with the folder types that are excluded) and the packages that recognise or classify documents. It is saved only with **Understood, save**.

What Ablago can do right afterwards, such as going through existing post, is offered in the card [as a list to tick](#nachholen). For a single post, **Recognise again** does the same.

### Region Deutschland { #region-deutschland }

The package **Region Deutschland** (Germany) comes with Ablago. It keeps the public holidays of the federal states up to date and helps to recognise advertising in new post. Installations with the country Germany and German as the default language that do not have it yet get it after the update depending on your answers:

| Answer | What happens with the package |
| --- | --- |
| Question 1: **None – only Ablago itself** | Nothing, not even a notice. |
| Question 2: **Nothing on its own** | Nothing, not even a notice. |
| Question 2: **Recognise and propose** | The overview offers it. **Install** is enough; after **No, thanks** Ablago does not ask again. |
| Question 2: **Do everything, I check afterwards** | Ablago installs it itself when it starts. The overview says so afterwards until you hide the notice. |

- Your federal state and the due dates of your deadlines stay as they are.
- No internet connection is needed for this.
- If you decline or remove the package, it is not offered again. You can still install it under [Packages](pakete.md).
- If you only switch to “Do everything, I check afterwards” later, Ablago installs the package at the next start unless you have already declined it.

### Missing packages { #fehlende-pakete }

With **Do everything, I check afterwards**, Ablago fetches a package by itself as soon as a letter in *New post* needs it. It then recognises the letter again. This happens in three cases:

- **A folder type is missing:** the letter clearly fits a folder type from a [package that isn't installed](texterkennung.md#fehlende-pakete), for example a bank statement and *Finances*.
- **An add-on helps:** the letter clearly belongs to a folder type for which the catalogue has an add-on. For a vehicle inspection that is the KBA package for *Vehicles*. If no package reads the QR code yet, *Barcodes* comes along.
- **A file has no preview or text:** Ablago doesn't read the file type itself, but a package does, such as *Bildformate* for TIFF or *Office und E-Mail* for Word. This applies to every new document, not only to post.

How far Ablago goes depends on your answer to question 1:

| Question 1 | What Ablago installs by itself |
| --- | --- |
| **None – only Ablago itself** | nothing |
| **Templates only** | packages without code of their own, such as *Finances* or *Health* |
| **Also helpers that only work here** | plus packages with code of their own that send nothing out, such as *Contracts* or *Barcodes* |
| **Also helpers that use services on the network** | plus packages that send data to services on the network, such as the KBA package. The link from the QR code of the inspection report goes there. Folder types that stay in Ablago according to the [fine-tuning](#feinabstimmung) do not go out. |

- Ablago does not ask. What was added is listed at the post under [To review](https://help.ablago.app/benutzer/aktuell/en/nachsehen/) and under **Workbench → Packages**.
- Only the request for the list and the package goes to the catalogue, nothing from the letter.
- If the package needs further packages, they come along. If one of them may not be added, Ablago installs none.
- **It stays with the offer** if you first have to enter something (an address or credentials, such as for the AI assistant), if names already exist, if the package would send e-mails or calls on its own, and for everything that [always stays a decision of its own](#immer).
- What you remove, Ablago does not install by itself again.
- With **Recognise and propose** Ablago offers missing packages at the letter and [add-ons where they are missing](texterkennung.md#ergaenzungen); with **Nothing on its own** nothing happens.
- **Already chose Do everything before?** Then the overview asks once whether you agree. Until you choose **Agree**, Ablago only offers missing packages.

### Additional languages for text recognition { #zusatzsprachen }

With **Do everything, I check afterwards**, Ablago installs an additional language for [text recognition](texterkennung.md#weitere-sprachen) itself if there are at least three documents in that language. This happens when someone clicks **Look for new versions** under **Workbench → Packages** – for languages, Ablago does not query the catalogue on its own. The page then says what was added.

- With the other answers, Ablago only offers the fitting language.
- This only concerns packages from the official, signed catalogue that contain nothing but language data: no permissions and no network. You install all other add-ons yourselves.
- If you remove a language, Ablago does not install it or show it in the notice again. You still find it at the package Text recognition under **Goes with it**.

### Assign post automatically { #post-zuordnen }

The answer applies to **all folder types** – you do not have to switch on “Do everything” again per folder type. Ablago assigns post when recognition is certain (sender unambiguous, exactly one fitting folder); the recipient gets the task **Assigned automatically – please check** with **Undo**. If exactly one folder links to the sender – such as their contract – the post goes there, otherwise to the sender itself. With **Nothing on its own** and **Recognise and propose**, Ablago does not assign by itself but proposes in **Where does this belong?**.

On the folder type only the **exception** remains: in the section *Recognition*, **Never assign automatically here**, e.g. for contracts (see [Folder types](mappentypen.md#erkennung)). If there are such exceptions, they are listed in the card under **Assign post automatically: exceptions**; **Align all** removes them.

**Existing installations:** Where the former switch “Assign post automatically” was off, “Never assign automatically here” applies – nothing is switched to automatic silently. Where it was on, Ablago now only assigns with “Do everything, I check afterwards”. The overview says so once; **View exceptions** leads to the card, **Hide** leaves everything as it is.

## What always stays a decision of its own { #immer }

With every answer, Ablago still asks separately about:

- a third-party or unsigned catalogue and a publisher that did not exist before,
- permissions on administration or on backups,
- the Health package if a package with network access is already active – a notice in the preview, with the way to the [fine-tuning](#feinabstimmung),
- everything that already needs a fresh sign-in today.

## Changing { #aendern }

- **Raising** needs a fresh sign-in. The change is recorded with the old and new value in the evidence journal (access and permissions), and everyone with administration rights gets an email. Nothing happens on its own: no package is installed, no folder type released.
- **Lowering** takes effect immediately and is recorded in the journal. If installed packages no longer fit the new answer, Ablago names them beforehand with the reason; **Pause and save** [pauses](pakete.md#anhalten) them – their folder types, folders and settings stay.

### What is possible now { #nachholen }

After raising, the card shows what is **newly possible** and asks: **Should Ablago do this now?** Below, it lists what is due. Everything is ticked; untick what Ablago should leave alone.

| Item | When it is listed |
| --- | --- |
| **Resume paused packages** | They were paused because they were not allowed, and now they are. |
| **Repair damaged packages** | A package from the catalogue is missing folder types or views. |
| **Install recommended packages** | They are missing, and Ablago may [fetch packages itself](#fehlende-pakete). [Region Germany](#region-deutschland) is also listed with “Recognise and propose”. |
| **Read documents with an error again** | Text recognition failed on them. |
| **Go through letters in New post** | They are not assigned yet. Depending on your answer, Ablago assigns them or only proposes. |

**Do the selected items** runs the items one after the other. Each shows whether it is running, done or what did not work. **Not now** closes the list. **Check what needs doing** brings it back at any time.

Packages paused by hand and removed packages stay as they are. Updates are not in the list because they need a preview: [Packages](pakete.md).

## During setup { #einrichtung }

The setup assistant asks both questions in the step [What may Ablago do?](installation.md#was-darf-ablago), before the packages. Afterwards Ablago sets up the [technical packages](installation.md#pakete-dazuholen) itself, matching the first answer and only from the official, signed catalogue; what is not allowed it leaves out and names the reason. This only happens during setup: no packages are added on their own later, with three exceptions: [Region Deutschland](#region-deutschland), which comes with Ablago, [missing packages](#fehlende-pakete) a letter needs, and fitting [additional languages](#zusatzsprachen).

## Provider and setup file { #anbieter }

The [setup file](einrichtungsdatei.md) holds both answers under `darf`. A provider who runs Ablago for others sets maximum values there with `hoechstens`. The server enforces them; higher answers are greyed out in the card, and below it says “Your provider has locked the greyed-out answers.”

## After the update { #update }

Installations that existed before this version get answers that change nothing: "Also helpers that use services on the network" for question 1 – as much as was possible before – and "Recognise and propose" for question 2. Nothing is paused, nothing becomes stricter or looser without asking. Once, the overview shows the note "New: What Ablago may do – please take a look once". New installations start with the recommended answers.
