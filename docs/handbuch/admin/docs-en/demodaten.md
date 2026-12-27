# Demo data

Under **Workbench → Build the Library → Demo data** you load consistent, invented documents to try Ablago with before you file your own. The area is already in the bar at the level **Beginner**.

![Workbench → Demo data](bilder/werkbank-demodaten.png)

## Look first, then fetch { #abrufen }

On opening, the page says what to expect: all families, companies and addresses are invented, about 550 documents from seven personas, published on GitHub in the project [dms-grundlagen](https://github.com/motom001/dms-grundlagen). The list is smaller than 1 MB, a persona is about 2 to 10 MB depending on its size, and you can [remove everything again](#wieder-entfernen) at any time. The help shows what the documents look like under [Demo data](https://help.ablago.app/en/demodaten/ausprobieren/).

Ablago only goes online when you click **Fetch available demo data**. It fetches the list by itself on opening only if, under [**What may Ablago do?**](was-ablago-darf.md), you allow packages with access to the internet and Ablago may do everything by itself.

## Personas and life stories

The demo data tells of the everyday life of invented people, for example Lena with her family in a rented flat, Petra, who looks after her mother, or the Brandt joinery. Each **persona** has a card with one sentence about who that is and the number of documents. Opened, it shows their **life stories**, such as “Mobile contract” or “Washing machine”: a piece of story with the letters, invoices and emails that belong to it.

You choose one or more personas or just single life stories. A whole persona includes its life stories.

## What happens when loading

- **Packages come along.** Before you load, the page says which packages Ablago installs for it, with everything they need. There is no choice of your own, as when [installing packages](pakete.md). The limit from **What may Ablago do?** applies: the page names what lies above it, and the folders for it will then be missing.
- **Folders.** Ablago creates the folders the life story names: people, organisations, contracts, insurance and so on. If an organisation with the same name already exists, Ablago takes the existing one.
- **Documents.** The letters, invoices and emails are then already in their folders. Ablago never puts anything invented into a folder that existed before; such documents go to **New post**.
- **New post.** For each persona or life story, the latest few documents stay in **New post**, plus one piece of advertising. When you open one, the right folder is already suggested (“the solution from the demo data”). So you practise assigning, as later with your own post.
- **Quiet.** The demo data triggers no automations and no notifications.
- **Checked.** Ablago fetches the ZIP file from the latest release and checks its checksum. If it does not match, Ablago creates nothing.

As long as demo data is there, the [Overview](uebersicht.md) and a note above **New post** remind you of it, with a button to this page.

## Without internet

**Without internet: upload a ZIP file** is on the page from the start, also before you fetch anything or when Ablago cannot reach the list. Download the ZIP file of a persona or life story on another device (link on the page) and choose it there. **Check** shows which packages come along, **Load demo data** creates everything. Without internet, packages can only be installed if the catalogue is reachable; what is already installed is enough for the matching folders.

## Try email

Under **Try email** there is an example email (`.eml`) to download. Drag it, or an email from Outlook or Thunderbird, into the Ablago window: Ablago files it as post, with its attachments.

## Remove again { #wieder-entfernen }

**Remove demo data** deletes, after a question, all **unchanged** demo folders and the post still untouched in New post, with their documents, for good, without the recycle bin, with an entry in the deletion log. **Your own data stays untouched.** What you changed also stays and is named in the message, together with the folders it or one of your own folders refers to. Values that a package calculates, such as “Cancel by”, do not count as a change.

Example folders from packages that an earlier version created as “example Library” are shown in a section of their own, also for removing.

## In the setup assistant

The assistant does not ask about demo data, and none comes by itself. Only if a [setup file](einrichtungsdatei.md) asks for it does Ablago load Lena's documents right after the packages. If that does not work, for example without internet, the reason is shown at the step and the setup goes on; you can load the demo data here later.

## Origin

The demo data comes from the public repository [dms-grundlagen](https://github.com/motom001/dms-grundlagen) and is licensed under CC BY 4.0. All people, companies and addresses are invented.

!!! info "Demo data or load test data?"
    The demo data is for **trying out**: consistent documents as they occur in life. For measurements with many thousands of folders the [load test](lasttest.md#lasttest-daten) creates its own load test data.
