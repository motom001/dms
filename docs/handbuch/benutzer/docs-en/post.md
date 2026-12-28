# Post

Everything that comes into Ablago or goes out is **post**: a scanned letter, an uploaded PDF, an email sent, a scan from the intake folder, an email fetched from a mailbox. So you don't have to look for the right folder and choose the right tab first: file the document as post and **assign it** when you have time.

![How post gets into your folders: take a photo, drag into the window, forward an email or scan; in "New post" Ablago asks "Where does it belong?" – new folder, existing folder or just done](grafiken/post.en.svg){ .grafik }

## New post {#neue-post}

In the Library, the view **New post** is above the other views (whoever administers Ablago can move it). It shows all post that nobody has assigned or completed yet. If there is any, the number next to it is highlighted in colour, as with [To do](eingang.md).

### Creating new post – from anywhere {#neue-post-anlegen-von-uberall}

Which way suits letters on paper best, phone or scanner, and which scanner settings work well is described under [How paper gets into Ablago](papier.md).

- **Drag files into the window:** drag one or more files **anywhere** into Ablago's browser window, no matter which page. The area **"Drop new documents here"** appears. When you let go, all files go **together into one new post**, which opens straight away.
- **Drag an email out of your email program:** if you drag an email from Outlook or another email program into the window, it arrives as a file (`.msg` from Outlook, otherwise usually `.eml`). Ablago turns it into the same post as from a [mailbox](#per-e-mail-ins-dms): subject, sender, date and text are on the post, every attachment becomes a document of its own, and the email itself is attached behind them as the [original email](#original-e-mail). Several emails at once become one post each; other files you drag along go together into one post as usual.
- **+ New** in the header → **Post**: choose files. On the phone and tablet the entry is called **Post – choose file or photo**; above it is **Photograph post** (see [Capturing post with your phone](#post-erfassen-am-handy)).
- **+ Post** at the top of the views with post does the same.

![Dropping files](bilder/post-ablegen.png)

??? info "File already there? Subject and sender"
    **Does a file already exist?** Before the post is created, Ablago checks every file. If one is already in a folder you may see, it asks: for each file it says where it is (with a link), and you tick **file anyway** or leave it out. **Continue** creates the post with the remaining files, **Cancel** creates nothing at all, a click on the link takes you to the existing folder.

    Ablago takes the subject from the first file name; you can change it at any time. **From** stays empty until you enter the sender – after all, you only captured the letter, you didn't send it (who captured it is shown under "Created" and in the history). The list *New post* then shows "–" there; the subject comes first. The channel is called *Uploaded*. Files over 100 MB or when the storage limit is reached are reported with a reason; the others are filed anyway.

??? info "Dropping onto an open folder"
    **On an open folder** with a document tab, the area splits: **Into this folder** puts the files into the tab as before (taken over with *Save folder*), **As new post** makes a new post from them.

    ![Two targets on a folder](bilder/post-ablegen-mappe.png)

    The area only appears when dragging files, not text or links, and only if you may create post. With Esc or when you leave the window, it disappears. In maintenance mode and while Ablago can't be reached, a short notice appears instead.

**+ New → folder …** creates a new, empty folder of a folder type you may create.

### Capturing post with your phone { #post-erfassen-am-handy }

The quickest way to photograph letters is **Photograph post** – as a large button at the top of the [home page](startseite.md) and as the first entry under **+ New**. It opens **the camera directly**, without the choice "Photo Library / Take Photo / Choose File".

1. Photograph the first page and confirm the photo.
2. At the bottom, the sheet with the pages taken appears. **Another page** photographs the next page **of the same letter** (e.g. the back). With **×** on a thumbnail you discard a page.
3. **Done – save as post**: all pages become **one PDF** and from it **one post** with the subject "Post from 01.11.2026, 20:52" (instead of "image"). You change the subject later when assigning.
4. **✓ Post saved** – tap **Photograph next receipt** to capture the next letter straight away as a separate post. **Assign now** opens the post, **Done** shows how many receipts you captured; they are under *New post*.

??? info "Several letters, forgotten page, merging two posts"
    This way you capture several letters one after another without opening a folder – you can assign them later on the computer or via *To do*. If you close the camera without a photo (or accidentally hit the library), the sheet stays open: **Take photo** or **Choose photo from library** – you don't start from the beginning. The phone shrinks every photo before uploading (longest side 2400 pixels); that saves time and space.

    **Forgot a page?** In a post, the phone shows **Add page**: the camera opens, and the new pages go **at the end of the PDF** of this post.

    **Merging two posts:** if the back ended up as a separate post, open the post with the front and tap **Merge with another post …** (also on the computer). Choose the other post – its pages (PDFs and photos) go at the end of the PDF, and the other post goes into the bin. Files that are neither PDF nor photo can't be appended this way; assign such post instead.

### Sharing from another app { #teilen }

If a letter arrives as a PDF in the app of your bank, insurer or energy supplier, you send it straight to *New post* from your phone:

1. In the app, tap **Share** on the PDF and choose **Ablago**.
2. Ablago opens on the page **Shared to Ablago** and shows which files have arrived. If you are not signed in, you sign in first; then it continues here.
3. Tap **Put into New post**. This becomes a post just like with **+ New → Post**, and it opens straight away.

You can share PDFs, photos and emails (`.eml`, `.msg`). Ablago only files them once you tap **Put into New post**. That way no other website can slip anything in. **Discard** drops everything.

??? info "Ablago is not in the list? And on the iPhone?"
    **Android:** Ablago appears when sharing once you have installed it as an app in Chrome or Edge (menu **⋮ → Install app** or **Add to home screen**) and opened Ablago once afterwards. If it is still missing, open Ablago once from the icon on the home screen and share again.

    **iPhone and iPad:** There a web app cannot be a share target, so Ablago is not in the list. You have two ways:

    - Save the PDF with **Share → Save to Files** and file it in Ablago with **+ New → Post – choose file or photo**.
    - For a letter on paper or on the screen of another device, use **Photograph post** (see [Capturing post with your phone](#post-erfassen-am-handy)).

### Into Ablago by email { #per-e-mail-ins-dms }

If whoever administers your Ablago has set up a [mailbox](https://help.ablago.app/admin/aktuell/en/postfaecher/) (e.g. `dms@…`), **you simply forward emails there** – or have invoices sent there right away. Every email becomes **exactly one** new post with the channel *Email*: subject, sender (under *From*) and date from the email, the text of the email on the post – and **every attachment a document of its own**. Three attachments give three documents, each with its file name and **in the order in which they appear in the email** (not sorted by name). Small embedded images such as logos in the signature do not become documents.

![Email with three attachments as one post, the original email at the very end](bilder/post-email-anhaenge.png)

<span id="original-e-mail"></span>
??? info "Original email and splitting"
    At the very end is the email itself as `.eml` (for a dropped Outlook email as `.msg`), marked **Original email** – once per post. It hangs as the last [enclosure](dokumente.md#anlagen) on the last attachment and goes along with it when you assign the post or take over that document. If the email came without attachments, it is the post's document itself. Recognition, classifying and AI never read the original email – its text is on the post already. To put it elsewhere, free it with **Make it a document of its own** or hang it elsewhere with **As enclosure of …**. When [taking over](#zuordnen), downloading "with enclosures" and [sending](versenden.md), it is listed with its label among what goes along and can be unticked there. Whether the original email comes along is set by whoever administers your Ablago on the mailbox (default: yes); for an email you drop yourself, it always comes along.

    **You split it yourself:** Ablago never turns one email into several posts by itself – a [separator sheet](#sammelscan-teilen) does not apply to the inbox either. If the attachments belong to different matters, use **⋯ → Split post from here …** on the first document that belongs elsewhere (see [Splitting a post from a document](#post-ab-hier-teilen)); you split a long PDF via **⋯ → Pages …** (see [Splitting a batch scan](#sammelscan-teilen)).

**Scan to email:** many scanners and multifunction devices send scans by e-mail. Enter the mailbox's address as the target – every scan becomes new post.

### Scanning into the intake folder {#scannen-in-den-eingangsordner}

If whoever administers your Ablago has set up an [Intake folder](https://help.ablago.app/admin/aktuell/en/eingangsordner/), you simply scan into this folder ("Scan to Folder" on the scanner). **Every file becomes a separate new post** with the channel *Folder*; Ablago takes the subject from the file name. If you scan into your own subfolder, e.g. `eingang/lena@example.org/`, the post is **for you** straight away and appears under "To do" for you. The file then disappears from the folder: depending on the setting, it is in `erledigt/` or deleted. What Ablago can't take over (e.g. an empty or too large file) ends up in `fehler/`.

### Requesting documents { #dokumente-anfordern }

If documents are with other people – your brother, the care service, the tax office or customers – they don't need an account in your Library. Send them an **upload link**: what they upload through it arrives as new post for you.

1. Open **New post** and choose **Request documents** at the top.
2. Enter a **title** (it is shown at the top of the upload page and becomes the subject of the post) and optionally a **text**, e.g. "Please upload the care insurance notices from 2026".
3. Choose **who receives the post** – yourself or another person in your Library. The post shows up under "To do" for them.
4. Set **how long** the link is valid (up to 90 days) and **how many files** may be uploaded at most (up to 50). Optionally a **password** (at least 8 characters) – send it separately from the link, e.g. by text message.
5. **Create link** and copy the link. It is shown only this once; Ablago does not store it in plain text.

Whoever opens the link only sees the **name of your Library**, your title and text and a field for uploading – nothing from the Library itself, not even what others have already uploaded. Optionally the person enters their name; it appears on the post under *From*. All files of one visit go into **one** post, their documents carry the origin *via an upload link*. The same limits as for normal uploads apply (at most 100 MB per file). The post's history shows which link it came through.

Under **Request documents → My upload links** you see your links with recipient, number of files and expiry. **Revoke** makes a link invalid immediately. A link also stops working when it has expired or is full or your account is deactivated. To everyone who opens it, an invalid link looks the same – whatever the reason.

You can request documents for everyone you may create post for. After several wrong passwords or very many files in a short time, Ablago slows down for a while so that nobody can use the link to guess or to overload it.

![+ New](bilder/neu-knopf.png)

Under the view **Post** you find all post, including assigned and completed post, with the sub-views **Received** and **Sent**.

## What a post shows {#was-an-einer-post-steht}

| Field | Meaning |
| --- | --- |
| **Subject** | title of the post |
| **Status** | *New* – not yet handled · *Assigned* – belongs to a folder · *Done* – nothing more to do |
| **Channel** | how it came into Ablago: *Uploaded*, *Email*, *Scan*, *Folder*, *Import*, *API*, *WebDAV* |
| **Direction** | *Incoming* or *Outgoing* |
| **Date, From, message** | as far as known; **From** is who sent the post |
| **To** | who the post is for – a person who takes care of it, or a [role](eingang.md#aufgabe-fuer-eine-rolle) |
| **To (address)** | only for sent emails: the addresses it went to |
| **Assigned to** | the folders the post belongs to |

Ablago sets channel and *Assigned to* itself. You can change everything else as with any folder.

**From** and **To** are called the same as on contracts and invoices (the same keys `von` and `an`).

## To someone { #fur-jemanden }

If you enter a user under **To**, the post appears under [To do](eingang.md) for them with the task **Post for you – please assign**. When it is assigned, completed or given to someone else, the task completes itself. If the user is absent, their stand-in gets it.

If you have roles of your own with members, you can also choose a **role** under **To**, e.g. "Accounting". Then everyone with this role sees the post under "To do", and one of them takes care of it for all ([task for a role](eingang.md#aufgabe-fuer-eine-rolle)).

The automation *Post for you* (Notifications package) creates the task; if it is switched off for you, new post only appears under **New post**, not under “To do” – ask whoever administers your Ablago then.

## Take over document { #zuordnen }

When you click a post in **New post**, the page **Take over document** opens – no matter whether the post was filed, photographed, scanned, emailed or came via the network drive. **Assign …** in a post and [Fill in from document](mappen.md#aus-dokument-ausfullen) in a folder open the same page. It always looks the same:

- **On the left** the usual views, with *New post* highlighted.
- **In the middle** the document; if the post has several, they are shown one below the other. [Enclosures](dokumente.md#anlagen) are collapsed behind their document ("Enclosure 1 · MOT report · 2 pages") and go with it when taking over; suggestions and frames only come from main documents. At the top right, **Open as post** opens the post itself – e.g. to change *To* or write a note –, and next to it you browse through *New post* with **‹ Post 1 of 3 ›**. As in a folder, each document is shown as pages in full width, one below the other – you scroll through all pages with the column, there is no second scroll bar. Above them is its header with the name, with an [archive version](dokumente.md#archivfassung-pdfa) the toggle **PDF/A · Original** (the archive version is shown), **Page 3 of 12** and **In new tab**; on a computer the header stays at the top while you scroll until the next document begins. Type a number into the page field and press Enter to jump to that page ([more](dokumente.md#ansehen-und-herunterladen)). An email with a finished archive version appears like a letter, as page images of the archive version – with text you can select. Under **Original** you read an email with header, text and attachments. This also applies to an Outlook email (`.msg`). If an original cannot be shown (such as a Word file), a sentence and **Download original** appear instead. At the very bottom there is the area **Drag more documents here**: what you drop there (or anywhere in the window, target *Into this post*) is added to this post as a further document.
- **On the right** at the top **Where does this belong?**, below it the folder the document goes into – as everywhere else with type, title (as it will be called after saving), tabs, fields and save bar. The star and **Folder** work once the folder is created.

If the letter contains something Ablago recognises – such as a customer or contract number – it suggests the matching folder right away. You only confirm the suggestion:

![Letter from Stadtwerke Musterstadt with customer number and contract number; on the right under “Existing folder” Ablago suggests “Stromvertrag Wohnung”, below it the short view of the contract and the button “Put it into “Stromvertrag Wohnung””](bilder/post-vorschlag.png)

If the post came by email, the [original email](#original-e-mail) is shown with its label in the middle below the document it hangs on, and it goes into the folder too. **The original email contains all attachments of the email. If not all of them belong in this folder, free it first or delete it.** The quickest way is to untick **Take original email along** there – it then stays in the post as a document of its own.

### Name in the folder { #name-in-der-mappe }

Below the header of each document you see **Name in the folder** – that is what it will be called after assigning, in the folder and on the [drive](laufwerk.md). If it still carries the name from the scanner or camera (`Scan_20260302_0001.pdf`), a suggestion is already there: the **date of the letter** and its **subject line**, for example `2026-03-02 Annual electricity statement.pdf`. Without a subject line, Ablago uses the kind of document and the sender.

- **If the suggestion fits,** there is nothing to do: with **Create folder** or **Put it into "…"** the document gets this name.
- **If it doesn't,** change it in the field or choose **Keep the current name**.
- **If the document already has a name of its own,** that name stays. The suggestion is offered next to it as **Use suggestion**.
- **If the tab has a [naming rule](dokumente.md#umbenennen),** the rule names the document. With **Name it yourself** you can still enter your own name.

The document is only renamed when you assign it. The original name stays under *About this document* and in the history, and [enclosures](dokumente.md#anlagen) keep their names. The suggestion is made without AI and without the internet. If Ablago recognises nothing, the current name stays.

When Ablago assigns post on its own, it only replaces names from the scanner or phone. This is listed under [To review](nachsehen.md), where you can undo it.

### Where does this belong? { #wohin-gehort-das }

First you decide where the post belongs. Next to the question there is a toggle with three choices; below it only what belongs to your choice appears, and at the bottom **one** blue button that does exactly that. As long as nothing is chosen, it is faded.

| Choice | What you do below | Button at the bottom |
| --- | --- | --- |
| **New folder** | choose the folder type, e.g. *Invoice* – the folder below is already filled in | **Create folder** |
| **Existing folder** | search for a folder that already exists, e.g. your electricity contract | **Put it into "…"** |
| **Just mark as done** | nothing – for advertising or things already dealt with | **Done** |

You can also use the toggle with the keyboard: Tab jumps to the chosen option, the arrow keys choose the next one. On a phone the three choices are stacked.

![“Where does this belong?” with “New folder”: suggestions as buttons, the prefilled folder below](bilder/post-zuordnen.png)

**New folder:** Below **Search folder types …** the three folder types that fit best appear as **Suggestions** – even if Ablago is not sure. One click chooses one, a second click deselects it. Ablago already chooses the best one and says below how it recognises it:

??? info "How Ablago recognises the folder type and how sure it is"
    - The name of the folder type appears as a **heading** in the document (say "Invoice" at the top of the letter or in the subject line) – also in the plural or as a synonym whoever administers your Ablago added under *Search* (say "Policy" for "Contract"). If no folder type appears as a heading, a name inside a compound word at the start of a line ("Geburtsurkunde" for "Urkunde") or in a short line ("Ihr Freistellungsauftrag wurde angepasst") counts as a weaker hint.
    - An **existing folder** that this folder type links to appears in the document – such as the contract number of your maintenance contract on an invoice.
    - With an **AI package** that whoever administers your Ablago has set up: a reason and a quote from the document.
    - With **Local AI – similarity**: which folder types similar documents you may read are in. What counts is how similar they are, not how many there are – many moderately similar bank statements don't turn an insurance certificate into a bank statement.
    - The **sender** is known: their post was filed in this folder type so far, for instance "Post from “Musterbank” was filed in this folder type 11 times so far". If it was filed in several types, all count, according to how often. If the same company sends invoices and contracts, Ablago compares a letter only with their earlier letters of the same kind. Your own account never counts as the sender, even if its IBAN is on the invoice. Only folders you may see count.
    - **Learned:** You or someone in your household already picked a different folder type for post from this sender – "Learned from a correction on …". This only counts for letters of the same kind: a learned invoice changes nothing about a contract from the same company. Likewise, for fields you correct or take from the document, Ablago remembers the word in front (such as "Vertragskonto:") and looks there first for the next letter from this sender; the field then says "learned from a correction on …". If it is not taken twice in a row, Ablago forgets it by itself; whoever administers your Ablago sees and deletes everything under *Learned* ([more](https://help.ablago.app/admin/aktuell/en/texterkennung/#gelerntes)).
    - A **QR code or barcode** on the document matches a field of the folder type – such as the link to the digital inspection report on a German MOT report: “Recognised by the QR code on page 1”. This works if whoever administers your Ablago has set up a package that reads codes (e.g. *Barcodes*), and it counts a lot.
    - Many words from **How to recognise it** are in the document – or a heading in the document calls it like one of the kinds listed there (say “Impfpass” for “Impfpass, Mutterpass oder Untersuchungsheft”). So Ablago also suggests a folder type that has no folder yet – then at most as *likely*.

    Below it, open **How sure is Ablago?**: it lists the best folder types – and the one you chose, if it isn't among them – as *sure*, *likely* or *unsure*; with **Show as a number** also in per cent, for instance "48 % – below the threshold of 60 %". Below the threshold Ablago doesn't preselect a type. For each type it says what spoke for it and what was missing, for instance "“Bank statement” is not a heading in the document", "No known “Account” found in the document (looked for IBAN)" or "Hardly fits “How to recognise it”". What speaks against a type **lowers the confidence**: if the heading is missing, no known required feature is in the document (a bank statement without a known account) or *How to recognise it* hardly fits, Ablago is more careful – then it says "Because something speaks against it, Ablago is more careful here." If several come together, the type is *unsure*. If a required feature is missing or there is no folder of this type yet, it is never *sure* – unless the package knows the letter exactly, such as a German pension notice: then this is enough even without a folder ("Standard letter “Rentenbescheid”: …"). A type is also never *sure* if the document has nothing for a required field such as a date, amount or number ("The document has nothing for the required field “Amount”"). With the package *Region Deutschland*, Ablago also recognises **advertising**: if the letter contains several hints such as “Newsletter abbestellen” or “Gutscheincode”, this speaks against every folder type, and none is *sure*. For similar documents it says how similar they are ("Very similar to 3 of 10 …" or "Only loosely similar …"). So you see why a type is missing – and whoever administers your Ablago sees what to add to the folder type. This information is only shown here, never in a log.

    Below that it says whether a **network service** helped with the folder type, for example the AI assistant: what it suggests, that it found nothing, or why Ablago didn't ask it. For the fields it says “Recognised with “…” (network service)”; after a fetch such as **Fetch from the KBA**, the number of fetched fields – Ablago read all others from the document.

    If something is wrong, open **How sure is Ablago?** and click **Report recognition**: tick what is wrong and copy the report. It names folder types, fields and certainty, but nothing from the letter. Ablago doesn't send it.

**No matching folder type:** If no type is above the threshold – for advertising, newsletters or customer magazines –, Ablago preselects nothing and says why: “No folder type fits well enough” or “This looks like advertising”. The post stays in *New post* until you decide; if you don't need it, choose **Just mark as done**. Ablago never files such post on its own, not even with *Do everything, I check afterwards*.

If none of the suggestions fits, search for the folder type in the search box. Only folder types that can be created from post and in which you may create folders are offered – never users, roles or post. Choosing another type replaces the folder below.

**Is a package missing?** If the letter clearly looks like a folder type that your Ablago doesn't have yet, but a package from the catalogue does – say a roadworthiness report without the package *Vehicles* –, the top of *Where does this belong?* says: "This looks like “Roadworthiness test” from the package “Vehicles”." So you know why the letter is in *New post*. Whoever manages the packages can **Install now and process** (Ablago then recognises the letter again) or **First show what's behind it**. Everyone else taps **Ask the administrators**; they see the request in the Workbench, and you see under [My reports](profil.md#fehler-melden) what became of it.

**Is an add-on missing?** Some packages help in a certain place, such as fetching data from the KBA on a vehicle's folder or *Bildformate* on a TIFF image without a preview. If one is missing, a sentence there says what it can do and which details go where. Whoever manages the packages chooses **View package** or **Don’t offer again**, everyone else **Ask the administrators**.

![“Existing folder”: the electricity contract as a suggestion, the short view below](bilder/post-vorhanden.png)

**Existing folder:** **Search folders …** searches all folder types that documents fit into – you don’t have to choose a type first. The folders Ablago found again in the letter, e.g. by sender, contract or customer number, appear as **Suggestions** (the same recognition as for [automatic assignment](#automatisch-zugeordnet)). The search results are grouped by folder type, each heading with a count: organisations, people, accounts and contracts first, then documents such as bank statements. You see three per type; **Show more** shows more of them. If the folder isn’t there, keep typing to narrow it down. Below the chosen folder, **What is linked to it?** lists the folders connected to it, e.g. a bank’s accounts and contracts. Clicking an entry chooses it as the target; **▸** opens what is linked to that one in turn. With the keyboard, the arrow keys move through the tree and Enter chooses. Once chosen, a short view shows the folder – type, title, a few details and which tab the documents go into. **Put it into "…"** puts the post there; then, too, [the post becomes the folder](#post-auflosen).

**Different details than stored:** if the letter gives a different **IBAN**, VAT ID, address or customer or contract number than the chosen folder or a folder linked to it – e.g. the sender of a contract –, the same notice as for [Fill from document](mappen.md) appears below the short view: both values, **Apply to "…"** and **This is correct**. A different IBAN is highlighted in red and both buttons ask again; check it another way before you transfer money. Ablago changes nothing by itself, and **Put it into "…"** works without answering the notice.

**Just mark as done:** Nothing is deleted. The post leaves *New post* and stays under *Post* with status *Done*. **Done** confirms this; the page then shows the next post. In the post itself (**Open as post**), **New again** resets it if there is something to do after all.

!!! tip "And the paper?"
    Once the letter is filed, you may wonder whether the original can go now. Keep certificates, references, a will and powers of attorney; bank statements, advertising and most invoices you usually no longer need on paper. The rules of thumb and the exceptions are under [Keep or destroy the original?](original.md).

### Taking values from the document { #werte-ubernehmen }

The folder is already filled in: dates, amounts, numbers and links (e.g. the issuer) that Ablago found in the text, plus the post's date. Ablago only suggests the post's subject for the first field of the title, and only if free text belongs there (e.g. *Description* for a contract) – never for a number such as the invoice number. Above the fields you see what still needs you: **Please look at** names the fields Ablago is unsure about, **Still empty** the empty required fields; a click jumps to the field. If it says “Everything recognised with certainty. You can save.”, nothing is missing. Uncertain values are marked **Please check** at the field, with where they were found. Certain ones – including those from a QR code or a fetch – only say **Recognised with certainty**; open it to see where the value comes from. **Take back** empties the field again. If a link follows from another one (such as the issuer from the contract), it comes along with "from Contract". If it follows from a date (such as the tax year from *To*), it says "from “To”: year 2012"; if that tax year doesn't exist yet, Ablago offers to create it. If the document shows a period ("01.07.2012 – 31.07.2012", also "vom 20.11.2026 bis einschl. 19.12.2026"), *From* gets the first and *To* the second date. If Ablago cannot read the period reliably (such as "bis ausschließlich", up to but excluding), *From* and *To* rather stay empty than wrong. If you enter *To* yourself – typed, picked in the calendar or dragged or marked from the document – Ablago suggests the matching tax year just the same.

- **Frames:** where a recognised value appears in the document, it has a coloured, numbered frame; the same number appears at the field. When you move the mouse over a frame, the field lights up – and the other way round. Clicking the number at the field (or pressing Enter) scrolls to where the value was found, even on a later page, and the frame lights up briefly; if that place is not on page 1, the page is shown at the field ("Page 3"). If several fields come from the same place (such as *From* and *To*), all their numbers appear there side by side ("2 3").
- **Drag:** you can drag a frame into any field, including a link field.
- **Choose a field, then click:** click into a field and then on a frame – the field takes the value.
- **Select:** if the document has text (a PDF with text, text from text recognition or the archive version of an email), you select words with the mouse. The field you chose last takes them; Ablago reads dates and amounts correctly, e.g. "03.11.2026" or "1.284,20 €". Ablago leaves out spaces, line breaks, commas, semicolons and colons at the start and end, as well as brackets and quotation marks without a counterpart – "12," becomes "12". A full stop at the end stays with text ("Hauptstr.") and is only dropped for numbers, dates, amounts, postcodes and IBANs. If the field has a pattern (for instance for the house number), Ablago takes only the matching part: "No. 12a," becomes "12a". If nothing matches, the text goes into the field as selected, and a note says it doesn't match the pattern. For an amount Ablago checks the sum: if the items and subtotals on the page add up to a different amount, a note says "the items on the page add up to …", and **Use …** enters the sum – for instance when text recognition read an 8 as a 9.

??? info "No folder yet for a link field?"
    If a folder for a link field is missing, choose **+ Create …** at the end of its list (if nothing matches, it says "No matching folder found." above it). The form of the new folder then appears **in the right column**, and the document stays visible in the middle. At the top there are breadcrumbs, e.g. **New post › Invoice › Contract partner (new)**, and below them the header with "New folder for "Issuer" in "Invoice". After saving you go back there." What Ablago recognised in the document – such as name, address and customer number from the letterhead – is already filled in and marked as **Suggestion** until you change the value. Dragging, clicking and selecting go into this folder: click into one of its fields and then onto the document.

    - **Save and back to "Invoice"** creates the new folder and takes you back to the invoice: the field shows the new folder, next to it ""…" created and filled in." The invoice itself is not saved yet.
    - **Discard draft** goes back one level without asking; the field stays empty.
    - If the new folder has a link field itself, you create a folder there in the same way – **at most three levels** (the folder from the post is the first). On the third level the list shows the reason instead of "+ Create …": save this folder first, then create the next one from it.
    - Clicking an earlier breadcrumb asks first whether to discard the drafts above it (**Discard drafts** or **Keep editing**) – nothing is lost without asking.
    - **On a phone** the top shows "‹ Invoice · Contract partner (new)" and "Level 2 of 3" on the right; "‹ Invoice" goes back with the same question. Below it you switch between **Document** and the new folder; **Discard draft** and **Save and back** stay at the bottom.

    Elsewhere (e.g. in a new folder via **+ New**), **+ Create …** still opens the [window for a new folder](mappen.md#auf-andere-mappen-verweisen).

??? info "Mark an area (address, bank details …)"
    **Mark area:** instead of selecting field by field, you drag a rectangle around a whole block. In the document header, to the right of the name, **Mark area** switches the mode on: below it you see which folder Ablago writes to, and the pointer becomes a crosshair. Drag a rectangle with the mouse, a pen or your finger – e.g. around the address. Ablago fills in only the matching fields of the **folder currently open** on the right (the invoice or e.g. the new contract partner), marks them as **Suggestion** and says what it recognised: "Address "Musterweg 1, 01234 Musterstadt" recognised – Street, House number, Postcode, Town filled in as suggestion. Please check." The mode then ends; **Undo** restores the fields as they were. Esc ends the mode without changes; very small rectangles are ignored.

    - Ablago recognises addresses (street with house number such as "12a" or "12-14", postcode and town, name or company before them), bank details (IBAN, BIC, bank), contact blocks (phone, fax, email) and invoice headers (invoice, customer and contract number, date). The small return line above the address ("Company · Street · Postcode Town") is not taken as the address.
    - If Ablago finds nothing in the rectangle, it says "Ablago found nothing in the area …" – drag the rectangle around the whole block. If the folder has no matching fields, Ablago says so too, e.g. "… but "Invoice" has no fields for an address."
    - Values are cleaned as when selecting (punctuation at the edges is dropped). Only text Ablago already has is read (the PDF's text layer or text recognition) – nothing leaves your Ablago.
    - **On a phone** you mark in the **Document** tab; afterwards the view switches to the folder with the note "Address filled in from the marked area – please check."

??? info "Link fields, duplicate folders, several documents"
    Below a **link field** you see **How Ablago recognises "…"**, e.g. "Contract number WV-1043" or "Customer number 100-4711 (via contract partner)" – values from fields with *Use to find existing folders*, with frames in the document. If Ablago finds several matching folders, **Also found: "…" take this instead** appears below.

    **Does the folder exist already?** If all values used to find an existing folder of the chosen type appear in the document, e.g. the same invoice number, the page warns: "Invoice number R-2026-0815 already exists: "…"". **Put it there instead** switches to *Existing folder* with that folder; **Put it into "…"** then puts the post there.

    **Several documents:** what was filed in one go is one post and becomes **one** folder; parent folders such as the contract are added as links. If a following document clearly belongs elsewhere, it is preceded by ""…" fits … better" with **Split off from here and put it into "New post" as new post**: this and the following documents go to *New post* as a new post "… (split off)"; the history of both says where they came from.

**Create folder** creates the folder, and the post becomes the folder – see below. The page then shows the next post.

### The post becomes the folder { #post-auflosen }

If you create a folder from a post – or put it into an **existing** one –, the post does not stay behind as a second place to find the documents: it becomes this folder. Before you create it, the save bar says so: "When you save, the post’s documents and history move here and the post goes to the Bin." Afterwards:

- The **documents** are in the folder's documents tab.
- The **whole history of the post** is in the folder's [history](zusammenarbeit.md#historie) – receipt, origin (mailbox, inbox folder, filing …), changes, notes and tasks, each marked *from post*. On top comes the entry "Created from post “…”", or "Post “…” moved in" for an existing folder. Notes, tasks and reminders of the post now belong to the folder; the task *Post for you* is done.
- The post itself goes to the [Bin](ablage.md#papierkorb). There it says "Turned into *Invoice* “…”" with a link to the folder. It **can’t be restored** – if the folder was newly created, delete it to undo this. If the Bin is switched off, the empty post is deleted straight away.
- The page then shows the **next post** in the order of *New post*, with a link to the folder at the top; the number next to *New post* goes down by one. After the last one it continues from the start. If there is no more post, the folder opens.
- You don't have to wait: while you check one post, Ablago already loads the following one, with page image, suggestion and recognised fields. If **Nothing on its own** is chosen under *What Ablago may do*, it only recognises it when you open it.

??? info "When the post stays"
    If only some of the documents go along via the interface (API), the rest go to *New post* as a **new post** – subject with "(split off)", date, *From* and *To* as before, with a link to its origin in its history.

    It stays with assigning (the post stays with status *Assigned* and links to the folder):

    - if you may **not delete** the post – the save bar says so before you save: "You may not delete the post: it stays and is assigned to this folder." The same applies if only some documents go along and you may not create post; then a notice tells you after saving;
    - when [assigned automatically](#automatisch-zugeordnet) – otherwise **Undo** would no longer work;
    - for sent emails – they stay as proof of what was sent.

<span id="vorschlage-beim-zuordnen"></span>
??? info "What Ablago looks for in the letter"
    As soon as a post's text is available (from text recognition, a PDF's text layer or an email's text), Ablago searches it – without AI and without the internet, only with patterns and by matching against your folders. On the page *Take over document* this goes into the folder's suggestions. In the post itself (**Open as post**) it appears in the box **Recognised**:

    - **From:** the sender – an organisation (or branch, person) whose customer number, IBAN, email address, website, phone number or name appears in the letter – with a reason, e.g. "found: customer number 100-4711". If others match too, they are listed under **Also possible**, each with its reason in brackets. A town alone does not count: a branch named only after its town, and a name that only follows a postcode ("12345 Musterstadt"), do not make a sender. **The letterhead takes precedence:** companies of a group often share an IBAN and a VAT ID. If the letterhead clearly names another company than the organisation found, that one does not count as certain: Ablago does not enter it, but offers it with a notice. If an existing organisation has the name in the letterhead, Ablago suggests that one, otherwise **Create as new organisation**. A customer number or email address in the letter still counts for more than the name. **Enter under “From”** writes the name into the post's field *From*. If none matches but the letterhead can be recognised reliably (e.g. the small sender line above the address field), it shows **Create as new organisation** – with name and address prefilled.
    - **Date** of the letter (not the service period or due date) – **Enter as date of the post** takes it over.
    - **Amount** (the total amount) and **numbers** such as customer, invoice or contract number.
    - **Outgoing?** If your own organisation or someone in your household is in the sender line, it is probably your own post. Ablago only says so – you change the direction of the post yourself, and Ablago never assigns such post automatically. Nor post that looks like advertising (several hints such as “Newsletter abbestellen”, with the package *Region Deutschland*). Ablago never suggests your own organisation as the sender, even if it is in the address field.
    - **Credit note:** if "Gutschrift", "Erstattung" or "Rückzahlung" (credit note, refund, repayment) is on the document, the amount arrives in the new folder with a minus sign – where the field allows negative amounts.

    What Ablago uses to recognise senders and other folders is set by the folder type: fields where whoever administers Ablago has set "Use to find existing folders" (the packages *Basis* & co. come with this). If you have just created an organisation or added a customer number, click **Recognise again** in the box. If “What Ablago may do” is set to *Do everything*, **Recognise again** applies that too: Ablago files post recognised with certainty and enters From, date and subject of the post. Only folders you may see are suggested.

### Assigned automatically {#automatisch-zugeordnet}

If the recognition is **certain**, Ablago can assign post itself – but only if whoever administers Ablago has switched this on for the target folder's type (default: off). Certain means: the sender is clearly recognised (e.g. by customer number or IBAN) **and** there is exactly one matching folder of this type – or exactly one whose number (e.g. contract number) appears in the letter. Ablago never creates new folders in doing so.

Afterwards, the task **Assigned automatically to "…" – please check** appears under [To do](eingang.md) – for the person under *To*, otherwise for the person who brought the post into Ablago (if they are absent, their stand-in). The same task appears at the top of the post with two buttons:

- **Fits** confirms the assignment.
- **Undo** takes the documents back into the post, removes the link and sets the status back to *New*. Ablago then no longer assigns this post by itself.

Why it was assigned ("Sender … clearly recognised (customer number 100-4711), only matching folder …") is shown in the box **Recognised** and in the [history](zusammenarbeit.md#historie) of the post and the folder. Post whose recipient may not read the target folder and post to folder types in archive mode are never assigned automatically.

### Assigning several posts at once { #mehrere-zuordnen }

When several letters of the same kind belong together, such as seven old bank statements for one account, you don't have to take each one over separately. Tick them in **New post** and choose **Assign …** in the bar above the list:

1. Choose the **folder type**, e.g. *Bank statement*. Ablago offers the types in which you may create folders from post.
2. Where the type refers to other folders, choose the **folder they all belong to**, e.g. the account. You can leave it empty: then Ablago reads it from each document.
3. **Assign:** For each post, Ablago creates a new folder, fills the other fields from its documents as in [Taking values from the document](#werte-ubernehmen) (date, numbers, amounts, otherwise the post's subject and date) and dissolves the post into it. With **Give documents with scanner names a fitting name** ticked, `Scan_0001.pdf` becomes, for example, `2026-03-02 Annual electricity statement.pdf` ([Name in the folder](#name-in-der-mappe)).

Ablago goes through the posts one after the other, with the same checks as by hand. Whatever did not work is listed below the list with a reason and stays in *New post*, for example while text recognition is still reading the documents or a required field is missing. At most 100 posts at once.

### One letter for several folders {#kopie-in-der-post-behalten}

Ablago files every document only once. If a letter belongs to **several** folders, e.g. to the invoice and the contract, put it into one and link to the other from there – the invoice has its field *Contract* for that. If a post holds separate matters (two letters in one scan), split them first with [Splitting a post from a document](#post-ab-hier-teilen) or **Split off from here**. Keeping a copy in the post is not possible on this page; only via the [interface](https://help.ablago.app/admin/aktuell/en/api/) can you assign without turning the post into the folder.

You delete unnecessary post like any folder.

### Blank pages { #leerseiten }

![Page strip with blank pages on the page “Take over document”](bilder/post-leerseiten.png)

Letters scanned on both sides often have blank backs. If the package **Leerseiten** is installed (whoever administers Ablago sets that up), it checks every page of new post and marks blank pages. On the page *Take over document* a line like **"3 blank pages detected · 3 left out when filing"** then appears above the document, and to the left of the pages a **page strip** with small pictures of all pages that scrolls along with the pages (on a phone horizontally above the document). The marked pages are faded and say **"Blank page – left out when filing"**.

- **Keep after all:** the page is not blank after all, say because of a pencil note? Then it stays.
- **Leave out too:** a page the package did not mark should go anyway – e.g. a cover sheet.

??? info "What happens to marked pages"
    This applies at once, but nothing is deleted yet. Only when you take the post over into a folder is the document created there **without** these pages. The original PDF stays as an **earlier version** of the document (as with [Edit PDF](dokumente.md#pdf-bearbeiten)), the folder's history says "3 blank pages removed", and text recognition, archive version and recognition work with the version without blank pages. Nothing is left out:

    - as long as the post stays post – even with *Just mark as done* everything stays as it is;
    - with [automatic assignment](#automatisch-zugeordnet) – nobody has looked yet;
    - if all pages are marked – a document never disappears completely.

    In the post itself (**Open as post**) the same strip appears below the document.

## Splitting a post from a document { #post-ab-hier-teilen }

If a post has several documents that belong to different matters (e.g. an email with an invoice and a cancellation confirmation), open the post and click **⋯ → Split post from here …** on the first document that belongs elsewhere; after a confirmation it starts. This and all following documents go to *New post* with their enclosures as a new post "… (split off)"; the documents before stay. The history of both says where they came from. For this the documents of a post always stand **as received** – for an email in the order of its attachments.

## Splitting a batch scan {#sammelscan-teilen}

If you scanned several letters at once, they arrive as **one post** with a long PDF. This is how you make separate posts from it:

1. Open the post and the tab with the PDF.
2. Next to the PDF, click **⋯ → Pages …**.
3. At the first page of each further letter, click **Split from here**. You can **delete** blank backs straight away and **rotate** crooked pages.
4. **Apply** and confirm the question.

??? info "Separator sheet, new posts and merging"
    With the package **Trennblatt** this happens by itself: a separator sheet between the letters starts a new post. This does not apply to the [email inbox](#per-e-mail-ins-dms) – an email stays one post, even if an attached PDF contains separator sheets. From Trennblatt 1.3.0 there is a second sheet for **enclosures** (barcode `ABLAGO-ANLAGE`, print template `anlagen-trennblatt.pdf` in the package; the normal separator sheet now defaults to `ABLAGO-TRENNEN`, you set both in the package settings). An enclosure separator sheet starts an enclosure to the document before it, several in a row give **enclosure 1, 2, 3** – see [Enclosures](dokumente.md#anlagen).

    Example garage: summary · enclosure sheet · MOT report · enclosure sheet · work done · enclosure sheet · parts order – this becomes one post with the summary as the main document and enclosures 1 to 3. A normal separator sheet ends the enclosures and starts the next post. If an enclosure sheet comes first, it counts as a normal separator sheet, and the post gets a note about it.

    For each part, a **new post** with status *New* is created: subject "Batch scan (part 1)", "Batch scan (part 2)" …, date, “From” and “To” as in the original post. You can then [assign](#zuordnen) each one as usual. The original post keeps the whole PDF, is *Done* and links to the new ones under "Assigned to" – nothing is lost. At the top there is a notice with links to the new posts.

    It also works the other way round: if two posts belong together (e.g. front and back scanned separately), open the first one, choose its PDFs and **Merge** – see [Edit PDF](dokumente.md#pdf-bearbeiten). Via the interface (API), a program can also merge PDFs from several posts; a post that becomes empty as a result is completed.

## Enclosure from here { #anlage-ab-hier }

If a letter and its enclosure are in **one** scanned PDF – say the garage invoice (pages 1–2) with the MOT report (pages 3–5) –, you turn the last pages into an enclosure in one step:

1. Open the post and click **⋯ → Pages …** next to the PDF.
2. At the first page of the enclosure, click **Enclosure from here**. The page then carries the mark "Enclosure 1"; the same for further enclosures (**Enclosure 2, 3** …). **No enclosure** removes the mark.
3. **Apply** and confirm the question.

![Pages of a post: enclosure 1 begins at page 3](bilder/post-anlage-ab-hier.png)

??? info "What you get"
    The same rules apply as for [splitting a batch scan](#sammelscan-teilen): a **new post** is created with the document (the pages before the first enclosure) and its enclosures "<name of the document> – Enclosure 1", "– Enclosure 2" …; the subject stays. The original post keeps the whole PDF as the earlier version, is *Done* and links to the new one; the history of both says what happened. If you also set **Split from here**, the enclosures belong to the part before them. This only works in a post, only with the permission *Edit* and only on a main document – an enclosure itself has no **Enclosure from here**. To undo it, use **Make it a document of its own** on the enclosure (see [Enclosures](dokumente.md#anlagen)).

    **If the document already has enclosures** – say the garage invoice came by email with the MOT report as enclosure 1, and pages 4–5 of the invoice are the parts order –, **Enclosure from here** works the same way. The existing enclosures **move along**: in the new post they hang on the document as before, in their order and with their names (with all versions and their text); the new ones follow behind them as enclosure 2, 3 … The question before applying says how many existing enclosures come along. If you also split with **Split from here**, the existing enclosures go into the first part (the new post that begins with the start of the document). The original post keeps the whole PDF without enclosures; the history of both posts names the enclosures that moved along. More than 99 enclosures on one document are not possible – Ablago says so beforehand and nothing is created. If you would rather have a moved enclosure on its own, use **Make it a document of its own** in the new post.

## Emails sent { #versendete-e-mails }

When you send a folder [by email](versenden.md), Ablago files the email as post: channel *Email*, direction *Outgoing*, status *Done*, assigned to the folder. Subject, recipients (under *To (address)*), sender (under *From*), date and message stay as they were sent. You can change status and *To*.

If a folder is deleted, the post is kept. Only the link to this folder is removed.

## Who may do what? {#wer-darf-was}

At first, everyone who works in your Ablago sees new post, even while it is not in a folder yet. **To** only says who takes care of it. Once you have assigned it to a folder, the permissions of that folder apply to the documents there. If only some should see new post, whoever administers Ablago sets that ([New post only for some](https://help.ablago.app/admin/aktuell/en/berechtigungen/#neue-post)).

Who sees, creates, edits and deletes post is governed by the [permissions](mappen.md#was-du-sehen-und-andern-darfst) of the folder type *Post*. To assign, you need the permission to edit the post **and** the target folder. For the post to [become](#post-auflosen) the folder – a new or an existing one –, you also need the permission to delete the post. To **split off** documents you need the permission to create post.
