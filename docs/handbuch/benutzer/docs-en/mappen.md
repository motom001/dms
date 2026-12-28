# Folders {#mappen}

A folder collects everything about one thing: the details, the documents and the connections to other folders.

![Open folder with tabs](bilder/ablage.png)

## Structure of a folder {#aufbau-einer-mappe}

At the top is the folder's **title**. You don't have to write it yourself: Ablago puts it together from the details, for example from the invoice number and date – "R-2026-117 of 02.03.2026". If a detail changes, the title changes with it.

Below it are the **index values** every folder has: when and by whom it was created and last changed. Uploaded and removed documents count as changes too, but notes and tasks don't. A click on a name opens that user's folder. With the **star** to the right of the title you remember the folder as a [favourite](ablage.md#favoriten).

Then come the **tabs** – the folder's dividers. There are four kinds:

| Tab | What it contains |
| --- | --- |
| **Details** (e.g. "Contract", "Master data") | fields to fill in |
| **Documents** (e.g. "Contract documents") | uploaded files, see [Documents](dokumente.md) |
| **Links** (e.g. "Invoices") | other folders that link to this folder |
| **History** | who changed what on the folder when, see [History](zusammenarbeit.md#historie) |

After document and link tabs it says how much is in them. A red dot shows on which tab a field isn't right yet.

## Creating a folder {#eine-mappe-anlegen}

1. On the left, choose the view of the folder type, for example *Invoice*.
2. At the top of the list, click **+** with the name of the folder type, here **+ Invoice**.
3. Fill in the fields. Fields marked **(optional)** may stay empty, all others need a value. Below some fields there is a hint about what belongs in them.
4. Click **Save folder**.

??? info "Archive – keep until"
    If a folder shows **Archive · keep until 31.12.YYYY**, it must be kept until then: until that day, neither the folder nor its documents can be deleted; you replace documents as a new version. After that, whoever has the permission may delete it; whoever administers Ablago finds all expired folders collected under **Workbench → Retention expired**. It is best to correct a wrong date right away: after 24 hours it can only make the period longer. If the period is wrong, [whoever administers Ablago can lift it](https://help.ablago.app/admin/aktuell/en/archiv/#frist-aufheben).

    If it says **Archive · keep, period starts with ‹field›** (for example *Ended on*), the period isn't running yet: the folder is locked while the field is empty – for example for a running contract. Once you enter the date, the period starts; this is recorded in the history.

??? info "Order of the choice"
    The choice of a link field shows the folders by title, numbers by size (“Tax year 9” before “Tax year 10”) – or as whoever administers Ablago set it on the field, such as the newest *Tax year* on top. If the field is far down, the choice opens upwards; if the list is longer than the space, you scroll inside it.

??? info "Only matching folders"
    Some link fields only offer certain folders, e.g. for the field *Doctor* only contract partners who are doctors, or for a person only the branches of the chosen organisation. If a chosen folder shows in yellow what it doesn't match – such as "doesn’t match “Organisation”" or "doesn’t match this field’s selection rule" –, it remains valid and you can still save; you can only newly choose what matches. If you may edit the folder, "Note: Branch doesn’t match “Organisation”." also appears above the tabs – a click takes you to the field.

??? info "Suggested from …"
    Some link fields bring details along: if you choose the *Contract type* "Mobile" for a contract, the usual notice periods are already in empty fields, marked **suggested from Contract type Mobile**. Check them and change whatever is different for you; **Take back** clears the field again. Anything you have already entered always stays. If you choose another contract type before saving, Ablago replaces the suggestions you haven't touched with those of the new one. The same applies with **Fill in from document** and on the page **Take over document**. You only see values you may read.

??? info "Copy into the linked folder"
    Some papers keep another folder up to date: when you file a registration certificate for your vehicle, above **Save folder** you see what would change at the vehicle – such as the number plate or the next inspection. If the field was empty there, the suggestion is ticked; if something else is there, it says "New value according to … of …", and you tick it yourself if it should apply. Ablago changes the other folder only when saving and only what is ticked – never silently. If a check value doesn't match, such as the VIN, Ablago warns you: maybe the wrong vehicle is linked. If another paper of the same kind is newer, an older one suggests nothing.

??? info "Sequential numbers"
    If a field says "Assigned on saving", the folder automatically gets the next number there when saved, e.g. an invoice number. The number can't be changed afterwards.

![Creating a new invoice](bilder/mappe-neu.png)

If something isn't right – a required field is empty, a number too large, a number already taken –, the reason appears directly at the field, and nothing is saved.

### Fill in from document { #aus-dokument-ausfullen }

If you have a **business card**, a till receipt or a letter in front of you, you don't have to type it out: in a saved folder, **Fill in from document** is always in the menu **Folder ▾** – for every folder type, organisations included, whether the folder already has documents or not; for some folder types with its own name, e.g. **Scan business card**. In a new folder it is a button above the form.

**In a saved folder** it opens the review view [Take over document](post.md#zuordnen): the document in the middle, this folder on the right, **Back to the folder** at the top. At the top you choose the document – separated into **This folder** and **Linked folders** (e.g. the invoice on a contract; only documents you may see). Next to it, **Upload new document** (on the phone also **Take photo**) uploads a file; Ablago then asks whether it should **also be saved in the folder**. *Save in the folder* puts it into the documents tab, with text recognition and frames; *Only for filling in* only reads it, the suggestions appear on the right and the file is not saved. Suggestions, coloured frames at the places found, dragging, clicking and selecting work there as for post; only this folder is filled in, saved with **Save folder**. This way you can also complete a quickly created organisation from a letter later.

**In a new folder** it works like this:

1. Tap the button. On the phone, **Take photo** opens the camera directly; **Another photo** adds e.g. the back. On the computer you choose a file – a photo, a PDF or a vCard (`.vcf`).
2. **Recognise details.** Ablago reads the text (offline, without AI) and looks for matching details: name, position, phone, mobile, email, website, address, date, amount, numbers.
3. **Understood.** Empty fields are now filled in. Uncertain values are listed at the top under **Please look at** and marked **Please check** at the field, with the passage of text; for certain values, open **Recognised with certainty** to see the passage. **Undo** empties the field again. If a field is already filled in, your value stays – below it, **In the document** shows the other value with **Take over**; **Take over all alternatives** does this for all of them.
4. **Links**, e.g. *Organisation* for a person: if the company already exists (recognised by name, website or email domain), it is suggested. If it doesn't exist yet, **Create "Organisation" with these details** creates it after a confirmation.
5. **Save folder.** Only now is anything saved. The photo or file is then in the folder's document tab – unless you have unticked "file in the tab …".

??? info "Business card, e-invoice, credit note and more"
    Which fields recognition fills in is set by whoever administers Ablago on the folder type; it never fills in password fields. If they have chosen a package for it, such as an AI assistant, "Recognised with "…"." appears below the result – even then these are only suggestions. The document's text then goes to the package's service on the network – on the home network it stays with you; whether it is a provider whoever administers your Ablago sees at the package's service address. If the package doesn't respond, the built-in recognition takes over, and a sentence tells you so. If something goes wrong (blurry photo, no text), the reason is in the box – try again with more light and the card held straight.

    **Business card with a QR code:** many cards carry a QR code with all contact details (vCard). If whoever administers Ablago has chosen the package **Barcodes**, Ablago takes the details from this code instead of from the recognised text – phone numbers and names are then correct character for character. Below the result, "Recognised with "Barcodes"." appears; the passage names the line from the vCard. The package reads documents that are already in the folder or in a post: so first file the photo of the card (or open the post it arrived in) and then click **Fill in from document** with this document. If the card has no QR code or something else is in it (a web address, a GiroCode), Ablago reads the text as usual, and a sentence tells you so.

    **Fetching data:** some packages can fetch more data for a code on the document – such as *Fahrzeuge – KBA* for the QR code on a German MOT report. The note above the form then says, for example, "QR code of the digital inspection report found. Fetch the data from the KBA?" with a button and the package's name. Only when you click do the access details go to the service. If [What Ablago may do](https://help.ablago.app/admin/aktuell/en/was-ablago-darf/) is set to *Do everything, I check afterwards* and services on the network are allowed, Ablago no longer asks: it fetches the data straight away and you only check. The values appear like other suggestions with **Undo**; what you have already changed yourself stays. If fetching doesn't work, a sentence says why – your other suggestions stay.

    **E-invoice (XRechnung, ZUGFeRD):** if you choose an e-invoice as a file (`.xml`) or a PDF with an embedded invoice (ZUGFeRD, Factur-X), Ablago reads the details straight from the data instead of from the text – invoice number, date, due date, amounts, VAT, IBAN and the issuer. The passage then reads "E-invoice: …". If the folder type has a table for items (such as *Items* on an invoice), the box says "Create … items from the document … when saving" – they are only created with **Save folder**; untick it if you don't want them. If the folder already has items, the tick is off ("The folder already has … items – create them anyway?"), so nothing is created twice. Without an e-invoice, Ablago still reads items if the letter has a table like doctors' and dentists' invoices (GOÄ, GOZ): per line date, code, service, factor, quantity and amount. If the lines add up to an amount that appears in the letter, that is the invoice total. The file itself stays unchanged in the documents tab. An e-invoice as `.xml` gets its readable summary (issuer, number, amounts, items) as full text: search finds it, and "Where does this go?" has something to go on.

    **Does it add up?** Ablago checks whether the recognised values fit together. If net and tax add up to the total, both are "sure"; if they don't, all three are shown as "unsure", with the note "Net, tax and total amount don’t add up – please check". A date more than two years in the future or before 1950 is at most "unsure", and so are the start and end of a period if the end lies before the start. A mileage or meter reading lower than an earlier one for the same vehicle is at most "unsure" ("Lower than an earlier reading – please check"), and so is a number that text recognition split with a space ("93 63"). Spaces as thousands separators ("12 345") are read correctly. If items and subtotals add up to a total, Ablago finds it even without the word "total"; if it is misread (one digit different), Ablago takes the sum, "unsure" with a note. **Enclosures** such as terms and conditions, cancellation policy, privacy notices or explanations (heading, many §, footer "as of …") are only read if the rest of the document yields nothing; a value from there is at most "unsure" and names the page ("Only on page 2, which looks like an enclosure"). A notice of legal remedies does not count, it names a deadline. An IBAN with a wrong check digit is never suggested. Answers from an AI package are checked in the same way. Values from an e-invoice are not checked this way – they are exact in the data.

    **Credit note:** if "credit note", "refund" or "repayment" (Gutschrift, Erstattung, Rückzahlung) appears at the top of the document (or next to the amount), Ablago enters the amount with a minus sign – only in fields that allow negative amounts – and says so at the field: ""Gutschrift" on the document – taken over as a negative amount".

    **Your own organisation and household:** Ablago never suggests your own organisation or the people with an account in your Library as the sender (*from*, such as *Issued by*) – even if their name is in the address field. If they appear at the top as the issuer (in the small sender line, or as the seller in an e-invoice), it is probably an **outgoing** document: your organisation is then suggested in the field, with low certainty and the note "outgoing? Please check.", and *to* gets the other party. Ablago never decides this silently – check it before you save.

    **Default account for transfers:** If you pay most invoices from one account, tick **Default for transfers** at that account. If an invoice says *Paid by* bank transfer and Ablago recognises no other account, it suggests this one – uncertain, with the note "marked as default ("Default for transfers")", so that you check it. If a person has an account of their own (they are its only holder), that one can be a default too: if they are in the address field, Ablago takes their account, otherwise the household's – the joint account or one without a holder. There is **one** default per person and one for the household: if you tick it at another account for the same people, Ablago removes it from the previous one, tells you after saving and notes it in that account's history. Accounts you may not edit stay as they are.

    **Belongs to this:** if an invoice shows the number of a delivery note that already exists, the box says "Delivery note "…" belongs to this – link it when saving". When you save, Ablago enters the invoice on the delivery note under *Belongs to invoice*. The other way round, Ablago suggests on a new delivery note the invoice whose documents mention its number.

    **Different details than stored:** if the document gives a different **IBAN**, VAT ID, address or customer or contract number than the linked folder – usually the sender –, a notice appears above the form, e.g. "The document gives a different IBAN than the one stored for "Example City Utilities"." with both values. Ablago changes nothing by itself: **Apply to "…"** writes the new value into the linked folder (you need the right to edit it), **This is correct** hides the notice. A different IBAN is highlighted in red, because fraudsters use fake bank details: check it another way, for example by phone on the number you know, before you transfer money. For an IBAN both buttons ask again. If the stored name ends with a comma or another punctuation mark, Ablago offers it without. This works with the built-in recognition, without AI; your own accounts don't count.
    **Medical case (Belongs to):** if an invoice comes from a practice with an open medical case, Ablago suggests that case under *Belongs to* – with low certainty and the source "matching case with …, the sender". If the letter says "Patient: …" or names a person in the address field, only that person's cases count; an invoice for a child thus goes to the child's case, even when it is addressed to you. Ablago suggests closed cases only if the invoice date falls within their period – handy when you add old papers. If several fit, the most recent one is shown, with "one of … matching cases – please check". If a therapy number that already exists is in the letter, that therapy comes first. It stays a suggestion: check it before you save. The same holds for other folder types with a *Status* that point to the sender.

### The fields {#die-felder}

| Field | How to enter it |
| --- | --- |
| Text, long text | freely; some texts have a maximum length or must be unique |
| Formatted text | with a toolbar: bold, italic, heading, list, numbered list, quote, link; **@** mentions someone (see below) |
| Number | with a decimal separator, e.g. `12,5` |
| Amount | number and currency, e.g. `98,00 EUR`; a credit note or refund with a minus (`-25,00`) – this works where the field says "Enter it with a minus" |
| Period | number and unit, e.g. `3` and *months* for a notice period |
| Percentage | the number, e.g. `19` or `7,5` – "19%" works too |
| Date | type it (day, month, year) or pick it in the calendar – a click into the field or on the calendar icon opens it, with the week number before each week. Some date fields only need **month and year**, e.g. *Next inspection*: there you type `04/2028` (also `4/2028` or `04.2028`), in the calendar any day picks its month, and it shows as "04/2028". Reminders and lists use the last day of the month. |
| Yes/no | tick the box. A box nobody has ever ticked is empty: Ablago and packages may fill it. Only once you tick it or untick it again is it a fixed “yes” or “no”. |
| Choice list | choose a value (or several) from the list |
| Link | search for and choose another folder (see below) |
| Password | type it in; it is stored encrypted (see below) |
| Table | nothing to enter – it shows folders that belong here, such as the items of an invoice (see below) |

??? info "Special fields: formats, calculated fields, tables, notices"
    Some text fields have a **format**: email, phone, website, IBAN or postcode. On the phone the matching keyboard then appears, and Ablago rejects obviously wrong entries – such as letters in a phone number – with a hint about what to do. Next to an email address, phone number or website there is a button with which you write, call or open the page straight away. An IBAN is shown in groups of four; a German postcode has exactly 5 digits; for other countries you enter the country. Some date fields have limits; a birthday, for example, may not be in the future. What is already saved stays until you change the field.

    **Fields that grow with you:** some fields and sections only appear when they fit – if you choose the contract type *Rent*, for example, the section *Rent* appears straight away. If you later choose something else, it disappears again, but the values you entered don’t: in its place it says “Section Rent is hidden – 3 values stay saved · **show**”. A click on *show* brings it back. Hidden fields are not required. When you **create** a folder, a hidden field gets no value – no suggestion and no default either; recognised values in it are only saved if you reveal it with *show*. A yes/no field set to “No” does not count as entered in the history. This is only tidiness in the form: exports and data access requests contain all values. What is shown when is set by the administration on the folder type.

    **Calculated fields:** A package works out some values itself, for example *Cancel by* or the *status* of a contract. You cannot change such fields; underneath it says "calculated by Verträge". Change the details they come from instead (start, term, notice period …) – the package then calculates again. If it says "no longer calculated", the package no longer calculates it; the value stays until the administration releases the field.

    **After a package conversion**: if the administration has updated a package that converts folder types – for instance insurance policies that are now contracts –, your folder is in the new folder type afterwards, with the same address. Its **history** says "Converted by package …" with all values before and after. Whatever did not fit any new field is in a **note** on the folder. The read-only field *Taken over from* ("calculated by Ablago in the package conversion") says where the folder came from – the permissions from back then still apply to it.

    **Combined fields:** Ablago puts some fields together from others itself, for example an *identifier* from sender and invoice number. Underneath it says "combined from …"; the value changes at once when you change one of the parts. If the same combination already exists, saving shows "This combination of Sender and Invoice number already exists" on the first field involved – with the title of the existing folder if you may see it. If the field refers to a folder you may not see, it says "folder not visible" there.

    **Tables between the fields:** Some folders show a table in the middle of their fields, for example the *items* of an invoice. Each row is a folder of its own; a click opens it. With **+ Item** below the table you add a new one – it opens in a small window and already belongs to this invoice; after saving it appears in the table. With many rows, **Show more** fetches the next 50. On a phone there is a list with the first two columns instead of the table. You only see the rows you may read, and **+ Item** only if you may create such folders. If there are rows you may not read, a note above the table says something like "You can see 3 of 7 Items. You don’t have permission to see the rest." – so you know why, for example, the sum of the items does not match the invoice total. Ablago deliberately does not show what is in the other rows. If you need them, ask whoever administers your Ablago – they can give you the rights. The table does not add up totals; for a new invoice you add items after saving.

    ![Invoice with the table Items and "+ Item"](bilder/mappe-tabelle.png)

    **Notes from packages:** Above the tabs there may be a yellow note from a package, for example "Rechnungen · The items add up to €118.40, the invoice says €120.80". The name of the package is always in front. Such a note never stops you saving; the package removes it again as soon as it no longer applies.

    <span id="pflichtangaben"></span>
    **Mandatory invoice details:** If you also use Ablago professionally, the package *Rechnungen und Bestellungen* (in its latest version) checks whether the invoices you receive carry the details you need to deduct input tax (§ 14 of the German VAT Act). If something is missing, a note above the tabs says, for example, "Possibly missing for input tax deduction: tax number or VAT ID of the issuer, supply date". Then look at the invoice and enter the detail – or ask the issuer for a corrected invoice. Up to €250 gross, fewer details are enough. Invoices without VAT, insurance premiums, credit notes and invoices you wrote yourself are not checked. Ablago only checks whether the details are there, not whether they are correct. This is not tax advice. The administration can switch it off in the settings of the package.

    **Read the items from the invoice:** In the **Folder** menu of an invoice, **Read out invoice items** (latest version of the package) reads article, quantity and price from the document. Ablago first shows what it found and whether the sum matches the invoice amount; only the lines you leave ticked are added. Existing items stay as they are. With an e-invoice the values are exact; with a scan, give them a quick check.

<span id="formatierter-text"></span>
??? info "Formatted text"
    Some longer texts can be formatted. Above the field there is a small **toolbar**: select text and click **B** (bold), *I* (italic), a heading, a list, a numbered list, a quote or a link. With **Write** and **Preview** you switch between input and the finished view. The field then contains a simple notation, e.g. `**bold**` – that's correct. **Preview** shows what it looks like.

    ![Formatted text with toolbar](bilder/formatiert.png)

    If you type **@** and the first letters of a name, you choose a user. They then get a [task](eingang.md) on this folder.

    In lists and in the search, the text appears without formatting.

<span id="passworter"></span>
??? info "Passwords"
    In a **password field** (e.g. the password of a customer portal), only "••••••••" appears after saving. The **eye** shows the password; Ablago records every display in the folder's history (who, when, which folder – not the password). **Change** takes a new password, **Remove password** deletes it on saving (until then **Undo** works).

    ![Password field](bilder/passwortfeld.png)

    Passwords never appear in the title, in lists or in the search. If the field says "not possible", whoever administers Ablago hasn't set up a key for passwords yet.

### Linking to other folders { #auf-andere-mappen-verweisen }

A **link** connects two folders – the invoice with its contract, the contract with the contract partner. Click into the field (e.g. “Find contract …”): on top, under **Suggestions**, are the matching folders you opened last, below them, under **All**, every folder that fits. Often one click is enough; otherwise type a few letters of the title – then only the matches are left, and the first one is already highlighted. With the keyboard, the **arrow keys** move through the list, **Enter** takes the highlighted entry, **Esc** closes the list – only the list: your input and your changes to the folder stay; only a second Esc discards as usual.

![House, boiler, maintenance contract, invoice and specialist firm are connected with each other by links](grafiken/zusammenhang.en.svg){ .grafik }

A link that has been set shows the folder's title as a link, with the symbol of its folder type in front. The small **cross** after it removes the link; the cursor is then in the empty search field, the list is open, and you choose again. There is no separate “Change”.

For fields that allow **several links** (e.g. *For invoices* on a payment), you repeat this. The search field stays at the top directly below the label; the chosen folders appear **below it**, each with a small **cross** to remove it. This is how you choose several entries from a list everywhere, including the folder types in the [advanced search](ablage.md#erweiterte-suche).

If the folder doesn't exist yet, choose the last entry of the suggestions, e.g. **+ Create contract …** – it is always there, even when there are results. If Ablago finds nothing for what you typed, “Contract “xyz” not found” is at the top with **+ Create contract “xyz” …** below it: what you typed is then already the name of the new folder, if its title consists of a single text field. The entry opens a small window over the page – with header, tabs, fields and save bar like any folder. Drag it aside by its header to see what's behind it. **Save folder** creates the new folder, closes the window and fills it into the field; the folder you are working on stays open and unsaved. **Discard draft**, ✕ or **Esc** close the window without changes, and the cursor is back at the field. The entry is only there if you may create folders of this type.

??? info "Links from other fields and to several folder types"
    **Fields that follow from another one:** some links follow from another – if you choose the branch for a person, the organisation it belongs to fills in, with "from Branch" below it. That only happens if the field is empty; if another organisation is already there, Ablago asks "Change Organisation?". If you enter a different organisation by hand, Ablago asks whether to clear the branch – with **Keep** it stays and the field shows the yellow notice. Which fields are connected like this is set by whoever administers Ablago.

    **Fields with several folder types:** some fields link to folders of different types – for instance *concerns* on an invoice to the car, the heating, the flat or a contract. The suggestions are then grouped by type (e.g. *Vehicle*, *Flat*), and within each group the folders you opened most recently come first. Next to each chosen folder you see its type with a symbol, so you can tell "Golf" (vehicle) from "Golf" (contract). **+ Create …** is at the end of the suggestions for every type you may create folders in. If the field says *all of the same type*, Ablago only offers folders of the first folder's type after the first one. Folders you may not see appear, as everywhere, only as "(not visible)" – without title and without type.

A click on a link that has been set opens the other folder.

## Changing {#andern}

Open the folder, change the details and click **Save folder**. As long as something isn't saved, "Unsaved changes" appears at the bottom. **Discard changes** restores the saved state.

If you want to leave the folder with unsaved changes, Ablago asks.

Next to the title are the star for the [favourites](ablage.md#favoriten) and the menu **Folder ▾** (assign task, remind, send by email, export as PDF, copy link). Every folder also has the tabs **Notes** (with a number) and **History** – see [Notes, mentions, history](zusammenarbeit.md) and [Email, PDF and link](versenden.md). On the phone, the row of tabs scrolls horizontally; a shadow at the edge shows that more follow. Menus such as **Folder ▾**, **⋯**, **+ New** and your user menu open on the phone as a sheet from the bottom with large entries; tapping next to it closes it. The bar with **Delete folder**, **Discard** and **Save** is always at the bottom on the phone, as on the computer.

Some details are only for reading and have a dashed border – for example name and email address in a user's folder. Next to them it says where they are changed.

<span id="gleichzeitig-bearbeiten"></span>
??? info "Editing at the same time"
    The same folder may be open in several places at the same time – on the laptop and on the phone, in two windows or for two people in the household. When saving, Ablago only sends the fields you **changed in this window**. Everything else stays as it is currently saved.

    **Example:** Lena has the folder "Car insurance" open on her laptop. On her phone she changes the **premium** and saves. Afterwards she changes only the **note** on the laptop and saves. Both are kept – the laptop doesn't set the premium back to the old value, and no question comes.

    If you both changed **the same field**, Ablago asks before overwriting anything:

    > Jonas changed "Premium" at 17:04 to "412,00 €". You wanted to enter "398,00 €".

    For each field choose **Take mine** or **Keep Jonas's value** and click **Save like this**. If it was you yourself on another device, it says **Take the value from here** or **Keep the other value**. Your other changes and those of the others are merged without a question. **Back to editing** doesn't save anything yet – your entries stay. What applied is recorded in the [history](zusammenarbeit.md#historie) like every change.

    This applies to all fields, including links and multiple selections (there the whole field counts) and the fields the title is made from. There is no lock ("being edited"); Ablago only asks when two changes really concern the same field. Automatic processes such as automatically assigning post or packages don't reset fields you have changed in the meantime either.

### Changing several folders at once { #mehrere-andern }

If the same field should get the same value in many folders – such as the **cost centre** for all invoices of a year – select the folders in the [filing](ablage.md) and click **Change fields …** in the bar at the bottom. Only whoever has full administration or a role with the right **Change several folders at once** sees the button (see [Roles](benutzer-und-rollen.md#rollen)).

1. **Choose a field.** Only fields that exist as the same field in all selected folders are offered (same key, same field type, same link targets or choice values). Calculated, protected and unique fields are left out.
2. **How to change?** **Only fill empty fields**, **Overwrite, also where a value is set** or **Clear the field**.
3. **Enter the value.** Below it you see how many folders already have a value, how many will change and which are skipped – with the reason, for example a missing right. If automations run on this change, they are listed; "sends outside" means they send e-mails or call an address on the web.
4. **Change … folders …** asks once more and then starts.

Each folder is changed as if by hand: with your rights, the validation rules, an entry in the [history](zusammenarbeit.md#historie) and the automations – folder by folder, so an automation that sends e-mails does not send them all at once. The run continues in the background even if you close the window; when it is done you get a notification. **Cancel run** stops after the current folder; what has been changed stays.

At the end you see how many folders were changed, **not applied** or skipped, and why. If someone [changed a folder in the meantime](#gleichzeitig-bearbeiten), Ablago does not overwrite it on its own: **Overwrite anyway …** starts a new run for exactly those folders. If an automation changed the value again afterwards or failed, this is shown with a link to its log.

## Translate content { #inhalte-ubersetzen }

If a letter, a note or a field is in another language, press **Show translation** below it – the button appears on long text fields (on single-line ones only from a few words on), on notes and on a document's full text as soon as your library has a translation package. It translates into your language from [My account](profil.md#sprache), only when you press the button.

- **Marked:** Above the translation it says **Machine-translated – not binding** (with the original's language, if known). For long texts you see the progress section by section.
- **Original:** If you move the mouse over the translation or tap it on your phone, the stored original text appears. With the keyboard you reach it via **Show original**. **Back to the original** hides the translation.
- **For reading only:** Only the original is ever stored and edited. The translation can't be taken over as a value; the field still contains the original.
- **Where the text goes:** If the package translates on your library's device, the text doesn't leave it. If whoever administers your Ablago uses a service on the network, the translation says where the text went.
- Only what you may read is translated. If you don't need the button, switch it off under [My account](profil.md#ubersetzung-anzeigen).

## Links { #verknupfungen }

The tab **Links** shows all folders that link to this folder. For the contract partner you thus see their contracts and invoices, for the contract its invoices – without having to enter them there.

![A contract partner's contracts](bilder/verknuepfungen.png)

Depending on the setup, the folders of a group appear as a simple list of titles or as a **table** with columns, such as the invoices with amount, date and *paid*. A click on a row opens the folder.

![A contract partner's invoices as a table](bilder/verknuepfungen-tabelle.png)

**What is filled stands on top:** the group with the newest entry first, in each group the ten newest folders. **Show more** gets further ones, and a click on the name folds a group.

**Not filled yet:** below, there is a small button for every folder type that has nothing here yet, such as **+ Appraisal**. A click creates a new folder that already links to this folder. In the filled groups you do that with **+ Create …** in the heading – for example a new invoice for this contract. Post only appears once some is assigned.

For a new folder the tab is still empty: links only arise once the folder is saved and others link to it.

### Parts of a folder { #teile }

Some folders always belong to another one – such as the **items** of an invoice. Such **parts** only appear at their **parent folder** (usually as a table with "+ Item"), not in the views, under *Recently opened* or in search. If you search for something that is in an item, you find the invoice; the results list then says "found in Invoice item "3. Drill"". If you open a part directly, **Part of …** is shown at the top with a link back to the parent folder. You create new parts at the parent folder. If you delete it, its parts go with it – and come back with it when you restore it from the Bin. Which folder types are parts is set by whoever administers your Ablago.

??? info "Belonging or reference"
    Every link has a kind, which whoever administers Ablago sets in the Workbench; it is not shown on the folder. **Belonging** means: belongs to it (the invoice belongs to the contract). **Reference** means: only has to do with it (the invoice comes from this issuer). This helps with evaluations such as "everything about the house", so that not every invoice from the same tradesperson turns up there – and when [deleting with linked folders](#mit-verknupften-mappen-loschen): only what belongs to it is deleted along with it.

### In an emergency { #im-notfall }

On a person’s folder the menu **Folder** has **In an emergency**. The page gathers what relatives need in an emergency: living will, lasting power of attorney, will, donor and emergency card – with type, date, where the original is, who knows the place and who holds power of attorney. Below, **Whom to call** lists who can help, with phone and email.

What appears on the page comes from the packages, such as **Directives**, **Powers of attorney** and **Health**. It shows everything that points to the person and still applies; revoked directives and powers are left out. You only see what you may read. Folders you may not read, the page only counts.

**Print** puts the page in black and white on one sheet, without links and hints. Keep it with the originals or give it to someone you trust. Printing is allowed for whoever may also export the person as PDF.

The page is not the [emergency sheet](begriffe.md#notfallblatt) of the Workbench: administrators need that one to restore Ablago itself.

## Deleting { #loschen }

At the bottom left of the folder is **Delete folder**. After a confirmation, the folder goes with its documents into the [Bin](ablage.md#papierkorb); there it can be restored for a while. If the bin is switched off, it is gone for good immediately.

In the confirmation you choose the **reason** – *No longer needed*, *Period expired*, *At the request of the data subject* or *Other* – and can add a short remark. Both are recorded in the deletion log, with which whoever administers your Ablago can prove that and why something was deleted; the folder's title and contents are not in it. So don't write any names in the remark.

??? info "When deleting is not possible right now"
    If deleting isn't possible right now, the button is locked: dashed border, padlock and a small **ⓘ** next to it. A click on the button or the ⓘ opens the reason right at the button; Esc or a click elsewhere closes it again:

    - **Other folders still link to it.** The explanation lists them – with links there (for many, the first eight and "and … more"). Remove the link there first. That way no contract can disappear that still has invoices. Sent emails and other [post](post.md) don't prevent deleting.
    - **Archive mode:** the retention period is still running; before that, the folder can't be deleted by anyone.
    - **Permissions:** you may not delete folders of this folder type. Whoever administers Ablago sets this.
    - **Parts you may not delete:** if the folder has [parts](#teile), they go with it when you delete it. If you may not delete one of them, everything stays, and Ablago says how many there are.

    ![Locked button "Delete folder" with a dashed border, padlock and the opened explanation](bilder/mappe-loeschen-warum.png)

    Users and system roles can't be deleted in the Library at all; the button is missing there.

### Merging duplicates { #zusammenfuhren }

If you created an organisation or person twice, for example while quickly assigning new post, you can turn them into one. Open the folder that should stay and choose **Merge with another …** in the **Folder** menu:

1. **Find the duplicate folder:** the second folder of the same folder type.
2. **Preview:** Where the two have different values, you choose for each field which one stays. Below it says what comes along: documents, notes, open tasks and references from other folders and post.
3. **Merge:** The documents, notes and tasks move to the folder that stays, and all references from other folders and post point to it afterwards. The second folder goes to the [bin](#loschen); restored, it is empty.

The [history](zusammenarbeit.md#historie) of both folders shows an entry **merged**, the one that stays with the values you discarded. You may merge if you may change both folders and delete the second one – and may change every folder that refers to the second one. If a right is missing, the preview says why. Users, roles and post cannot be merged.

### Delete with linked folders { #mit-verknupften-mappen-loschen }

If you want to get rid of a folder **with everything attached to it** – such as a contract partner you haven't had anything to do with for years, including contracts, invoices and documents –, use **Folder ▾ → Delete with linked folders …** (set apart at the very bottom of the menu, with a bin icon). If the folder can't be deleted on its own because others still link to it, the same way is also available under **Why is deleting locked?** at the delete button. You need the permission to delete the folder.

![Preview as a tree: what goes along and what stays](bilder/mit-verknuepften-loeschen.png)

??? info "Step by step"
    1. **Preview as a tree:** Ablago collects all folders that belong to this folder, and the folders that in turn belong to those (contract partner → contracts → invoices → delivery notes …), with the number of their documents. You set the **depth** (default 5 levels); you expand and collapse branches with ▸/▾. Every folder appears only once, even with circles.
        - **Only downwards:** only what links to the deleted folder is deleted along with it. Folders it links to itself (e.g. a category, a storage location or, when deleting an invoice, the contract partner) never belong to it – not even via a folder deleted along with it: an invoice's delivery note goes along, but its link to the contract partner is not followed.
        - **Only via belonging:** only links of the [link kind](begriffe.md#verweisart) **Belonging** lead to deletion (the invoice belongs to the contract). If a folder is only attached via a **reference** – e.g. a contract with this contract partner as *contact person*, post with *For* or *Assigned to* –, it stays; only the link is removed. Ablago doesn't collect what is attached to it.
    2. **Markings** per folder:
        - ✅ **will be deleted**.
        - 📎 **only connected via reference** – always stays, only the link is removed (with the field, e.g. "via contact person (reference)"). If you remove the tick, the link stays too – and with it the folder it points to.
        - 🔗 **also attached to other folders** – e.g. an invoice that also links to another contract. Suggestion: **only remove the link, keep the folder**; in the selection field you can choose to **delete it along** instead.
        - 🔒 **retention period still running** ([archive mode](begriffe.md#archivmodus)) – is **never** deleted; next to it, it says from when it may go.
        - ⛔ **no delete permission** – is never deleted.
    3. **Selecting:** every folder has a box (default: on). If you remove the tick, it stays. **What stays holds on to what it links to:** if an invoice stays (deselected, locked or without permission), its contract and the contract partner stay too – with the reason why. The same applies if a folder outside the preview (too deep, not visible) still links to it. Links are only removed where you chose "only remove link".
    4. **Summary:** at the bottom it says what will happen, e.g. "37 folders and 112 documents will be put in the bin; 3 stay because of the retention period; 2 links will be removed."
    5. **Confirm:** to confirm, you type the folder's name.

    **Reminder at the end of the period:** if the folder stays because folders below it are still in their retention period, Ablago creates a [reminder](begriffe.md#erinnerung) on it for the day after the latest end of the period – "Müller GmbH can be deleted from 01.01.2032 – run "Delete with linked folders" again". On that day it appears under "To do"; a click opens the folder, and you delete again.

    Everything goes into the [Bin](ablage.md#papierkorb) as **one operation**: there, **Restore all** restores all folders and documents together – including the links between them and the links that were removed from folders that stay. The history of every folder says "put in the bin – deleted with linked folders" with the number of folders and documents. If the bin is switched off, deleting is permanent immediately; the confirmation says so.

If the button is missing, folders of this folder type may not be deleted.

## What you may see and change { #was-du-sehen-und-andern-darfst }

Whoever administers Ablago can set per folder type who may create, read, edit and delete folders and see passwords in them – for example, that only the accounts team edits invoices or that confidential folders are only seen by those responsible. What applies to you is shown under My account in [My permissions](profil.md#meine-rechte).

They can also set permissions on every **view**: who **sees** it, who may **create** there with **+ ‹folder type›** and who may **export** from it. But a view never shows you folders you may not read on the folder type.

This is how you notice it:

- **Folders you may not read** don't appear in lists, search, counters and favourites. If a folder links to one of them, it says *Folder not visible* without a link, in the history too.
- **Without edit permission**, a folder only displays its fields and documents; "Read only" appears at the bottom. Notes and tasks still work.
- **Without delete permission**, "Delete folder" is locked (dashed with a padlock; the ⓘ next to it says why), **without create permission** the button for creating (e.g. "+ Invoice") is missing, **without see-passwords permission** the eye on password fields is missing.
- **Without export permission**, the export buttons are missing in a view; views you may not see are missing from the tree.
- If your permissions depend on a field (such as "Responsible") and you would take away your own read or edit permission with a change, Ablago asks before saving.
- When choosing users (responsible, mentions, stand-in, tasks), only those you may see appear.
- You always see your **Bin**; but what you restore from it you only see afterwards if you may read the folder.
