# Text recognition and maintenance {#texterkennung-und-wartung}

So that the search also finds the text of documents, Ablago creates a **full text** for every new document – in the background, without anyone having to wait:

The settings are under **Workbench → Packages → Included with Ablago → Text from PDF and text recognition** – together with the [search](suche.md) (typos, word index; the [synonyms](suche.md#gleichbedeutende-worter) have an area of their own). The [archive version](#archivfassung-pdfa) and the [other file types](#andere-dateitypen) have their own page next to it (*Archive version (PDF/A)*, *Convert*), "Shrink new PDFs automatically" is at *Edit PDF* (see [Included with Ablago](pakete.md#von-ablago-mitgeliefert)). The *maintenance operations* are under **Workbench → Maintenance and troubleshooting → Maintenance**.

--8<-- "ausgeblendet-schritt.md"

- **PDFs:** Ablago reads the existing **text layer** itself (poppler) – immediately. PDFs that a program or a scanner created with text are thus searchable straight away.
- **Scans and photos** (scanned PDF pages, JPEG, PNG) have no text layer. Their text is recognised by the package **Text recognition (German and English)** (identifier `texterkennung`) from the [catalogue](pakete.md). It runs on your own device; no document goes outside for it.
- **Other files** (e.g. Word, Excel, TIFF) get no full text for now.

## Text recognition as a package {#texterkennung-als-paket}

The package **Text recognition** (Tesseract as WebAssembly in the [package runner](pakete.md)) takes over text recognition. For this it needs the permission [Take over text recognition](pakete.md#recht-texterkennung). This is how it works:

1. For PDFs, Ablago reads the **text layer** – immediately, without waiting. If a PDF has text, it is searchable straight away.
2. Ablago reports every document to the package (event [Full text ready](pakete.md#ereignis-volltext-fertig)) – even if it found no text.
3. Documents **without text** (scans, photos) – and PDFs containing scanned pages besides text pages – show **"waiting for text recognition (package …)"** until the package writes the full text. Afterwards the document says "Text recognition by package …". For long documents the package shows there how far it is (e.g. "page 20 of 64").
4. What the package recognises (language, straightening pages, whether it also re-recognises PDFs with text, resolution) you set **at the package**: **Workbench → Packages → Text recognition → Settings**.

Without the package, scans and photos stay without text ("waiting for text recognition – no package installed"); PDFs with text are still searchable.

### Poor scanner text {#scannertext}

Many scanners write their own text into the PDF, and it is often poor: "lhre" instead of "Ihre", words torn apart, rubbish characters from the margin and barcodes. So for scanned pages – one picture across the whole page with text over it – Ablago checks how good this text is. If it is poor, the package Text recognition reads **only these pages** again, and **the better text is kept**. *About this document* then says "scanner text was poor, recognised again" or "recognised again, scanner text was better".

- PDFs made by programs and scans that were read well keep their text.
- There is nothing to set. Everything happens on your device, without a language model.
- What is already in **New post** Ablago checks once in the background. Filed documents stay as they are; *Recreate* at a document reads a single one again.
- German and English texts are judged. In other languages Ablago only notices rubbish characters.
- Without the package the text stays, and the document says "scanner text is poor".

**How fast?** The package is somewhat slower than the former built-in text recognition because it runs sealed off as WebAssembly: on a computer with 2 cores (amd64) it needed about 31–35 seconds for 10 scanned pages, the built-in one 25–26 seconds there; a single page takes about 4–6 seconds from uploading to text. It recognised just as well. It recognises long documents in sections; the package runner's time limit doesn't apply. More measurements are in the package's README.

![Workbench → Packages → Text from PDF and text recognition](bilder/werkbank-texterkennung.png)

## Other file types {#andere-dateitypen}

Ablago itself only reads **PDF, JPEG and PNG**. For other file types there is a thumbnail and full text if a **package for converting** is installed (permission [Convert files](pakete.md#recht-umwandeln)): the package makes a **converted version** (PDF, PNG or JPEG) of the file, from which the thumbnail and the full text are created – for a scan via the package Text recognition. The document stays the original file; downloading, passing on and versions always concern the original.

| File type | Preview and full text with | Version |
| --- | --- | --- |
| PDF, JPEG, PNG | Ablago itself (scans and photos: package **Text recognition**) | – |
| TIFF (also multi-page, e.g. from the scanner), WebP, GIF (first image), BMP | package **Image formats** (plus for the text: package **Text recognition**) | TIFF → PDF, WebP → JPEG, GIF and BMP → PNG |
| HEIC/HEIF (photos from the iPhone) | no package yet – see below | – |
| Word, Excel, PowerPoint, OpenDocument, RTF, text, emails (`.eml`, `.msg`) | full text: package **Office and email** (no preview yet) | – (the package reads the original) |

For Office files and emails, the package makes no version but **only supplies the full text** (permission [Supply full text](pakete.md#recht-volltext)). It reads the original file for this. Until it writes the text, the document says "Full text: waiting for package · waiting for full text (package Office and email)". Ablago gives it every such file – on upload, with a new version, with **Regenerate full text**, with **Try again** and **Regenerate** on the document and on installation for all existing files without text. If the package can't read a file, its reason is shown on the document, e.g. "Full text by package Office and email: Word can't be read: encrypted with a password". Up to 5 million characters per document go into the full text (as for all documents).

This is what it looks like:

1. Without a matching package, the document says "Full text: skipped" with the notice which package helps (e.g. "TIFF files get preview and full text with the package "Image formats""); next to the document is the file icon.
2. If you install the package, **all existing files** of these types go to the package – new ones straight away on upload. Until the version is there, the document says "waiting for conversion (package …)".
3. With the version, the thumbnail (notice on hovering: "Preview from a package's converted version") and the full text are created. The document then says, e.g., "Text from the PDF · from the converted version (Image formats 1.0.0)" with the link **View version**; the folder's history says "converted version created".
4. If the package can't read a file (e.g. damaged), its reason is shown on the document ("Conversion by package Image formats: …"). **Try again** gives the file to the package once more.

**Workbench → Packages → Included with Ablago → Convert → Other file types** shows per file type how many documents there are and which package converts them or supplies their full text – or which package from the catalogue could, with **Install package**.

**Backup:** the versions are with the documents in the Library's folder (`/data/files/<Library id>/fassungen`) and go into the [backup](sicherung.md#was-eine-sicherung-enthalt) and the [full export](export.md) (there as `<file>.fassung.pdf` next to the original). After a restore everything is as before – view version, full text and preview –, even **without** the package or with a newer version that would convert differently today. Older backups without versions can still be restored; then **Workbench → Maintenance → Maintenance operations → Catch up thumbnails** fetches the versions from the package, provided it is installed (the full text is part of every backup and stays).

**Why no package for HEIC yet?** HEIC photos are compressed with HEVC (H.265). The free libraries for it (libheif, libde265) are under LGPL, and for HEVC there are patent pools that also want to license software decoders – we are clarifying this before a package goes into the official catalogue. Until then: on the iPhone, choose "Most Compatible" under *Settings → Camera → Formats* (then it saves JPEG), or upload via the browser – Safari usually already converts photos from the library to JPEG.

## Archive version (PDF/A) { #archivfassung-pdfa }

With a package such as **PDF/A** (permission [Store archive version](pakete.md#recht-archivfassung)), every document additionally gets an **archive version**: a searchable PDF/A, a format for long-term retention with an invisible text layer exactly on the words. The original stays unchanged as the document.

- **When:** only once the full text is settled – for scans, therefore, after text recognition. For this, Ablago gives the package the **word positions** from the text layer or from text recognition. For TIFF and co., the package takes the readable version from [Other file types](#andere-dateitypen).
- **Which:** in the package's settings you tick what gets an archive version: **PDFs with text**, **scanned PDFs**, **photos and images** (with the file extensions) and – if the package can do it – **emails** (`.eml`, Outlook `.msg`) – default all. Whoever deselects PDFs with text saves space (for PDFs the storage requirement roughly doubles). If you tick a kind later, Ablago catches up the documents. If a PDF is already valid PDF/A, it counts as its own archive version. **Encrypted PDFs** get none; the reason is shown on the document. **Digitally signed PDFs** get one for display; the signature is checked on the original.
- **Emails**: a package that can do it (e.g. PDF/A) sets a filed email as pages like a letter – sender, date (in the time zone under Workbench → Language and region) and subject at the top, the text below; attachments are listed at the end. It never loads images from the internet. This lets you **view** the email in Ablago ("View: archive version (PDF/A)"); **Show original** downloads the `.eml` or `.msg` file. It doesn't need the full text for this: without a package such as *Office and email* the email still gets its archive version; with one it waits until the text is there. An email filed by hand stays **one** document – its attachments aren't split off (in the [mailbox](postfaecher.md) they become separate documents as before). An email is a file of type `message/rfc822` or `application/vnd.ms-outlook`, and one without an exact type (`application/octet-stream`) ending in `.eml` or `.msg`.
- **Never loading anything:** the archive version only contains what is in the file itself. It doesn't take over links to content on the internet, JavaScript and actions on opening – Ablago rejects an archive version with such content. If the original had any, the document says "Contained links to external content that were not taken over"; the addresses are only in the log (module *archivfassung*).
- **Check:** Ablago only accepts a PDF with a PDF/A identifier (XMP metadata, unfiltered), unencrypted, up to 100 MB and 1000 pages. The full conformance check is done by the package itself (e.g. with veraPDF in its CI).
- **Thumbnail**: if there is no other source for the small image of the first page – above all for **emails** –, it is created from the archive version. Order: the file itself (PDF, JPEG, PNG) → unlocked or [converted version](#andere-dateitypen) → archive version; otherwise the file extension is shown. On hovering it says "Preview from a package's converted version", as for converted versions. If the archive version only comes later, the image follows – even if an earlier attempt ended without an image. **Without a package for the archive version**, the file extension stays.
- **Existing documents:** documents that already have an archive version but no thumbnail yet are caught up by Ablago by itself in the background – every 10 minutes a batch of at most 400, **with low priority**: only when no new documents are waiting for their image, one after the other with a one-second pause and at a lower priority (`pdftoppm`, see [Many simultaneous requests](technik.md#last)). On a Raspberry Pi with many emails this takes a few hours; Ablago stays usable meanwhile. The next point shows the progress ("Catching up thumbnails from the archive version: 120 created, 380 still to go"). With several servers on one database, only one works per run.
- **Workbench → Packages → Included with Ablago → Archive version (PDF/A)** shows the package, how many archive versions there are, how many are waiting, skipped or rejected – and the documents with the reason.
- **Backup and full export:** the archive version belongs to the backup (with test restore) and is in the full export as `<file>.pdfa.pdf` next to the original. The [access copy under Art. 15](datenschutz.md) stays as it is: documents as filed.
- **Non-embedded fonts**: older versions had no fonts in the image. PDFs that don't include their fonts (often Helvetica or Arial in invoices) therefore got page images, thumbnails and an archive version **without text**; the original and the search were never affected. After the update Ablago looks for such PDFs once (`pdffonts`) and recreates them – in the background, every 10 minutes at most 100 PDFs checked and 10 started again, with half a second pause per PDF. The previous archive version stays until the new one passes the check; the folder history names the reason ("Archive version recreated (missing fonts)"). This only runs when the fonts are there (see [Built-in tools](fehlersuche.md#werkzeuge)); if they are missing, no new archive version is created for such PDFs – the reason is shown at the document.
- **After changes to the original** (new version, rotating, deleting pages, splitting, redacting), the old archive version no longer applies; the original is shown until the package has created a new one.

## Workbench → Packages → Text from PDF and text recognition { #werkbank-suche-und-volltext }

The page is an **overview**; recognition settings are no longer here (they are at the package):

- **Text recognition for scans and images:** which package takes over text recognition, with a link to its settings, and how many documents are waiting for it right now. If the package is missing, the notice with **Install now** is shown here.
- **Where the text comes from:** how many documents have their text from the PDF, from the package, from the former built-in text recognition, are without text, are waiting for text recognition or had an error.
- **Recognised languages** with their documents and the notice if the package lacks language data (see [Further languages](#weitere-sprachen)).
- **Queue** and **jobs** (see below).
- Below that **Search: typos** – similar spellings and when “Did you mean …?” appears (see [Search](suche.md#tippfehler-und-meintest-du)) – and the way to the synonyms.

If a [built-in tool](fehlersuche.md#werkzeuge) is missing (e.g. the one for reading PDFs), a notice at the top of the page says what follows and what helps – and a message on the workbench [Overview](uebersicht.md#meldungen) says so too; if all are there, the page says nothing about them.

Whether a documents tab creates a full text at all you set on the [Folder type](mappentypen.md#register) (*Create full text*, default: on).

**Switched off:** the switch is at the top of the page. If "Text from PDF and text recognition" is switched off and no other package does "Read text", Ablago no longer reads the text layer of new PDFs: the documents are then **skipped**, with the reason ("nobody does this here at the moment") and the address in the catalogue – not an error, no retry. After switching it on again, [Regenerating full text](#volltext-neu-erzeugen) catches them up.

If the queue is stopped, a notice at the top of the page and at *Regenerate full text* says why: **switched off** (with **Switch on**) or **paused while maintenance mode is on** (with **End maintenance mode**). A maintenance mode that is only announced doesn't stop the queue.

## Recognising the language automatically {#sprache-automatisch-erkennen}

Ablago recognises from the text itself which language a document is written in – offline and without outside services: it counts typical short words (articles, prepositions, greetings) and special characters. It distinguishes German, English, French, Spanish, Italian, Dutch, Turkish, Polish, Portuguese, Russian, Ukrainian and Arabic. With very little text (e.g. only numbers) the language stays open.

The recognised language is shown **on the document** next to the status of the full text (e.g. "Full text: ready · 2 pages · French"), also for PDFs with a text layer. It is a field of its own of the document, and the **full-text search uses the word stems of this language**: in the French letter "cheval" also finds "chevaux", in the English one "invoice" also "invoices". Without a recognised language, German applies.

The package **Text recognition** uses the same recognition with *Language: Automatic* – for every page individually: it first reads a page in the language of the page before (at the start German), recognises the language and reads the page a second time in the recognised language if it is a different one and the package has its language data – the better result applies. It straightens pages lying sideways or upside down beforehand.

### Documents in several languages { #mehrere-sprachen }

A document doesn't just have one language: the language is fixed **per page**, on a mixed page also two (for instance a German letter with an enclosed French letter, or a bilingual confirmation). The document then shows the language with the most text and the others: "Full text: ready · 3 pages · German, also contains French". The search uses **per page the word stems of its language** – "Beglaubigung" finds the German page, "ambassades" the French one.

- For **PDFs with a text layer**, Ablago recognises each page's language itself (paragraph by paragraph; a second language counts from about a fifth of the page's text).
- For **scans**, the package **Text recognition** reports the languages per page: it reads every page in its language (second pass when the language changes) and a mixed page with both languages at once if that is clearly more reliable. For this it needs the language data (e.g. the additional language French); without it, it reads the page in German, and the search still uses the word stems of the recognised language.
- If the language changes completely between two pages, the **post** shows the notice "A separate letter probably begins from page 2 – split post?". Splitting **never happens by itself**: the button only opens the page view with the suggestion; the notice can be hidden for everyone.
- **Existing stock:** existing documents keep their one language and their search index; the update rebuilds nothing (migration 053 in fractions of a second). Whoever wants older scans read per page too starts **Regenerate full text → For all documents** (see below; depending on the amount, this takes hours). PDFs with a text layer get their page languages this way within seconds.

Packages and the [interface](api.md) state the language with the full text (`PUT /dokumente/{id}/volltext` with `sprache`) or set it individually (`PUT /dokumente/{id}/sprache`, e.g. `{ "sprache": "fra" }`, `null` = not stated; with `weitere` also the further languages). This is recorded in the folder's history. How packages report languages per page is described in the Developer manual (packages with code → languages per page).

## Further languages {#weitere-sprachen}

The package **Text recognition (German and English)** contains German, English and orientation detection. Further languages come from the catalogue as **additional languages**, one package per language, e.g. **Text recognition – additional language French** (`texterkennung.fra`). They exist for French, Spanish, Italian, Dutch, Portuguese, Polish, Turkish, Russian, Ukrainian and Arabic (identifier `texterkennung.` and the language code: `fra`, `spa`, `ita`, `nld`, `por`, `pol`, `tur`, `rus`, `ukr`, `ara`). Your own image or mounted language files are no longer needed.

**Installing:** when installing text recognition – under **Workbench → Packages** or in the setup assistant – Ablago asks right below it **Further languages?** and installs the ticked languages in the same step, with one confirmation for all permissions. Later this works under **Workbench → Packages → Text recognition → Further languages → Choose …** (see [Several packages in one step](pakete.md#mehrere-pakete-in-einem-schritt-installieren)). Every language stays a package of its own with its own version and its own update. With **Do everything, I check afterwards**, Ablago installs a language [itself](was-ablago-darf.md#zusatzsprachen) once there are three documents in it and you look for new versions.

**Whether more languages slow down recognition:** which language a page has, the package recognises from the text read, using short word lists for all the languages named above – always for all, whether their language data is installed or not. More additional languages therefore make this recognition neither slower nor less accurate. An additional language only costs time where it is needed: if the package recognises a page as French and French is installed, it reads the page a second time in French and takes the more reliable reading.

Under **Workbench → Packages → Text from PDF and text recognition → Recognised languages** you see how many documents exist in which language and whether the package has their language data. A click on the language shows which documents are meant, with a link to the folder. If language data is missing, the page makes a suggestion, e.g. "12 documents in French – the package Text recognition reads them better with 'Text recognition – additional language French' (texterkennung.fra)", with a link to this package. The package also names missing language data in the result and in the package runner's log ("Language data missing: fra (additional package texterkennung.fra)").

After installing an additional language, **Regenerate full text → For all documents** (see below) re-recognises the existing documents – or you restart individual ones under **Jobs → ready**.

## Time limit per job { #zeitgrenze }

A text recognition job must not run forever – otherwise the whole queue waits for a single hanging document. Under **Time limit per job** you set how long one may take at most: a **base value** in minutes (default 5, allowed 1 to 240) and **plus per page** seconds (default 30, allowed 0 to 600). With the defaults a document with 20 pages may therefore take 5 minutes + 20 × 30 s = 15 minutes. If Ablago doesn't know the number of pages, the base value applies.

If a job runs longer, Ablago cancels it:

- The document shows *error* with the reason "Failed – time limit: the job ran longer than … minutes and was cancelled." On the document it can be **tried again**, here with **Restart**.
- The next job starts immediately.
- The [log](fehlersuche.md#protokoll) contains a warning (module `texterkennung`).
- If cancellations pile up – from 3 in 24 hours –, the [overview](uebersicht.md) shows a notice. If very large documents are the reason, increase the time limit; if a package hangs, look at its history.

If a package reads the texts, the limits of the [package runner](pakete.md) apply in addition.

## Missing packages { #fehlende-pakete }

If a letter in *New post* clearly fits a folder type from a package that isn't installed, *Where does this belong?* says so – for everyone who sees the letter ([Post](https://help.ablago.app/benutzer/aktuell/en/post/#wohin-gehort-das)). "Clearly" means: the letter calls itself like the type (its name or one of the document kinds from *How to recognise it*) **and** many details from *How to recognise it* are in it, together at least 75 % – and that is surer than any installed folder type. For this, Ablago only compares with the folder types of the official catalogue it last fetched (when opening the packages or during setup); it never fetches the catalogue just for the comparison, and nothing from the letter goes out.

If you chose **Do everything, I check afterwards**, [Ablago fetches the package by itself](was-ablago-darf.md#fehlende-pakete), as far as your answer to question 1 allows, and recognises the letter again right away.

Only those who manage the packages may install; **Install now and process** leads through the same flow as in the Workbench and recognises the letter again afterwards. Family members **ask** for it: the request is shown under [Reports](fehlersuche.md#meldungen) and on the [overview](uebersicht.md) with the way to the package until it is installed or you say *Not now*. To switch it off: **Ablago suggests missing packages** on this page. With *What Ablago may do: nothing on its own* the suggestion is off entirely.

### Add-ons where they are missing { #ergaenzungen }

Some packages help in one place only. Ablago offers them there as long as no installed package does the job:

| Package | Where the offer appears |
| --- | --- |
| *Fahrzeuge – Abruf beim KBA* | on the folder and the letter for a vehicle or a vehicle inspection, if the detail it needs is there |
| *Barcodes* | after *Fill in from document*, if an empty field comes from a QR code or barcode |
| *Bildformate* | on a TIFF, WebP, GIF or BMP image without a preview |
| *Office und E-Mail* | on a Word, Excel, PowerPoint, OpenDocument or e-mail file without full text |

- The offer says beforehand whether the package works only on your premises, or which details it sends to which service.
- **View package** leads to the preview in the Workbench. After installing, you return to the same place. Family members **ask** for it.
- **Don’t offer again** applies to everyone. On this page, **Missing packages** lists what Ablago no longer offers, with **Offer again**.
- Here too, Ablago only compares with the catalogue it last fetched. It doesn't offer anything beyond your answer to question 1, anything you removed, or anything at all with *nothing on its own*.

## Expert mode: thresholds for the folder type and the service on the network { #schwelle }

At the very bottom of the page, **Expert mode** opens the **Threshold for the suggestion**: from this certainty on, Ablago preselects a folder type under *Where does this belong?* (default 30 %, allowed 5 to 95 %). Below it, Ablago only lists the best types to choose from. **Back to the default** restores 30 %. How sure Ablago was for a document is shown there under **How sure is Ablago?** ([Post](https://help.ablago.app/benutzer/aktuell/en/post/)). Usually a better sentence under *How to recognise it* on the folder type helps more than another threshold.

Below it is **Ask AI below (per cent)** (#1933): if an service on the network is the default and [Ask AI](pakete.md#erkennung-durch-ein-paket) is set to *only for uncertain letters*, Ablago only asks it for new post when the best folder type it recognises itself is below this certainty. Default 75 % – from there a type counts as "sure". Higher means asking more often and higher costs, lower means less often.

## Learned { #gelerntes }

Ablago learns from corrections – always, without a switch, but traceable and deletable:

- **Folder type:** If someone picks a different folder type than suggested under *Where does this belong?* (or one Ablago was not *sure* about), Ablago remembers this type for the sender of the post. For the next letter from this sender it is a strong hint.
- **Fields:** If someone corrects a value from *Fill from document* or takes it from the document (drag, click, mark), Ablago remembers the word in front of it, such as "Vertragskonto:". For the next letter from this sender Ablago looks behind it first.
- **Always explained:** Wherever something learned counts, it says so – for the folder type "Learned from a correction on …", at the field "learned from a correction on …: follows “Vertragskonto:”".
- **Unlearns by itself:** If something learned is not taken twice in a row, Ablago withdraws it.

**Learned** on this page lists everything per sender: what was learned, when, by whom and from which folder, withdrawn entries with their date. A filter searches by sender, folder type or word. **Delete** removes one entry, **Forget everything for this sender** all entries of a sender. Learned entries contain nothing from documents except the word in front of a value. They are in the [backup](sicherung.md) and in the [full export](export.md) (`struktur/gelerntes.json`).

## Hit rate { #trefferquote }

When mail is assigned, Ablago notes what it suggested and what was chosen (correction log):

- **Folder type:** the suggestion of *Where does this belong?* with its level (*sure*, *likely* or no suggestion) and the route that spoke for it most strongly – and the type chosen.
- **Folder:** the suggested target folder and the one chosen, and whether the folder was newly created.
- **Fields** of a new folder: for each suggestion from *Fill in from document*, whether it was **taken over**, **changed** or **rejected** (withdrawn).

Under **Hit rate** on this page you see how often the suggestions fitted in the **last 30 days** – overall, per level, per route, per folder type and per field. This shows whether *sure* really is sure and which folder type or field needs help (often a better sentence under *How to recognise it*). Automatic assignments and *Do everything* do not count – nobody chose there.

The log stores **only identifiers** (folder type, folder, field), the level and the result – **no values from documents**. It is kept for at most **twelve months**, is part of the [backup](sicherung.md) and the [full export](export.md) (`struktur/korrekturen.json`) and can be emptied with **Delete log**. What was learned is not affected.

## Why is this still in New post? { #neue-post }

If a lot of post stays in **New post** – for example when you scan old files all at once –, this section shows **what holds it up**. Ablago goes through every item in *New post* as if you were filing it right now and records the reasons for each:

- **Document without text:** text recognition is missing or not finished yet.
- **Poor scanner text:** the text in the PDF has many reading mistakes and no folder type is certain. With the package Text recognition Ablago reads such pages [again itself](#scannertext).
- **No folder type recognised**, **only likely**, or **two folder types almost equal**.
- **Matching folder type only in a package:** the letter fits a folder type of a package that is not installed yet (such as *Meter reading* from *House*). For this, Ablago fetches the [catalogue](pakete.md) once when you start – as when you open the catalogue; nothing from your Library leaves the device.
- **Number recognised, but no folder for it:** the letter contains, say, a contract or policy number, but no folder holds it.
- **No folder of this type yet**, **sender not in Ablago yet** or **no sender recognised**.
- **Required fields not in the document** or **fields only recognised with doubt**.

For each item, the **main reason** is the one that has to be solved first (no text, no folder type; no folder type, no fields). At the top you see which reason is most common, below that the matching packages with a link to the catalogue, the kinds of numbers without a folder, the split by year in the letter and the individual items with a link.

**Read only:** nothing changes – no post, no folder, nothing learned. Ablago works without a language model. It runs as a background job and can be cancelled. Only the latest result is stored, with identifiers, numbers and reasons; **Delete result** removes it.

**Copy report** and **Save report** output the numbers and one line per item – **without titles, names, numbers or amounts**. Each item only shows its running number (as in the list *Individual items*) and its identifier – a random ID you can use to find the letter again under `/ablage/mappe/<identifier>` when you talk about it. Your own folder types are only numbered (“eigener Typ 1”). So you can pass the report on without any document leaving the device.

## Expert mode: self-test { #selbsttest }

How well does Ablago recognise **your own Library**? Made-up test sets mainly show whether something gets worse – how good it is in real life only your own folders show. The **self-test** measures this:

1. Ablago takes the filed folders with documents – a **sample** of 200 (the same on every run, so runs can be compared) or **all** – and for each folder pretends its documents are new mail: *Where does this belong?* and *Fill in from document* for the filed folder type.
2. The result is compared with what is filed. **The folder itself does not count as an example** – not when finding folders again, for similarity, for the sender, for what was learned, nor in the number of folders of its type.
3. It runs as a background job and can be **cancelled**. It **only reads**: no folder, nothing learned, nothing about the mail changes.

At the top the result shows how often the right folder type comes **first**, how often among the **first three** and – most important – **“sure, but wrong”**: Ablago was *sure* and still wrong. That is where people rely on Ablago. Below are the numbers per folder type, the most frequent **mix-ups**, per field *right*, *wrong* and *missing*, and the **misses** with a link to the folder (only folders you may read).

**File without asking:** The column per folder type says whether Ablago, with “Do everything, I check afterwards”, creates a new folder of this type without asking – only from 20 examples and under 1 % “sure, but wrong” in both directions, and not after two corrections in 30 days (see [What Ablago may do](was-ablago-darf.md)). “Sure, but wrong” counts both per type: documents of this type recognised with certainty as another, and other documents recognised with certainty as this type.

**Threshold:** If “sure, but wrong” is above 1 %, the self-test suggests a higher [threshold](#schwelle) at which it would be below – and says how many documents would then still get a suggestion. **Set threshold to …** applies it; *Back to the default* undoes it at any time.

**Nothing leaves the device.** Without the tick at **With language model**, Ablago only measures what it can do itself – even if a language model is selected. With the tick the same rules apply as for new mail: a package with internet access only gets text with confirmed data transfer and only from folder types allowed for services on the network. Ablago sends no numbers anywhere. **Copy numbers** puts only the numbers on the clipboard – without titles or content; your own folder types and fields are only numbered (“eigener Typ 1”), because their names can reveal personal things. That way they can be shared in an issue.

Only the latest result is stored, with identifiers and numbers; **Delete result** removes it.

## Jobs {#auftrage}

Under **Jobs** you see, in a list of fixed height, the documents per status (*error*, *waiting*, *running*, *waiting for text recognition*, *skipped*, *ready*) – with folder (as a link), size, time and the **reason** for errors or skipped documents.

- Select documents and **Restart**: they go back into the queue.
- **Remove** waiting ones **from the queue** or **cancel** running ones: they then count as *skipped* ("Cancelled by whoever administers Ablago"); a running process (pdftotext) is ended. With *waiting for text recognition*, Ablago discards the not yet delivered message to the package; text from the PDF stays.
- **Restart** explicitly has the full text regenerated: a package then also re-recognises documents that already have text.
- **Restart all errors** queues all documents with errors again.

**If the database is at capacity:** if many processes save at once (a stack of scans, load test data, an import), the database may exceptionally cancel saving a result. Ablago then tries again a few more times by itself with a short pause. If that doesn't work either, the document shows *error* with the reason "Text recognised but not saved – the database was at capacity" and an entry in the log – never silently without full text. **Restart** or **Restart all errors** catches up. This also applies when a package writes the text: it then gets the answer 503 and sends again.

**Password-protected PDFs** are recognised by Ablago and skipped with the reason "The PDF is protected with a password" instead of reporting an error – a new attempt wouldn't change anything.

All text recognition messages are in the [log](fehlersuche.md) under the module `texterkennung`.

On the document, all users see the status (*waiting*, *running*, *waiting for text recognition*, *ready*, *error*, *skipped*) and where the text comes from ("Text from the PDF", "Text recognition by package …"); with an error, text recognition can be **tried again** there, and a ready text can be displayed. Whoever may edit the folder can explicitly have a document's full text regenerated with **Regenerate**. If the same file is already in another folder with full text, Ablago takes over this text.

## Maintenance operations {#wartungsoperationen}

**Workbench → Maintenance → Maintenance operations** collects work on the whole stock that you start when needed:

- **Regenerate full text** – for documents without text or for all, see below.
- **Recreate archive versions** – e.g. after an update of the package for the [archive version](#archivfassung-pdfa), see below.
- **Catch up thumbnails** creates, for older PDFs and images, the small image of the first page shown next to every document. New documents get it straight after upload, older ones otherwise on first display. The images are created one after the other with `pdftoppm` (poppler, included in the image). Files of other types without a version (e.g. TIFF) are given to the [package for converting](#andere-dateitypen), if one is installed; files with an [archive version](#archivfassung-pdfa) (e.g. emails) get their image from it.
- **Check all files** reads every stored file, including older versions, and compares it with its checksum. That way it becomes apparent if a file was changed on the storage or is missing. More under [Check all files](archiv.md#alle-dateien-prufen).
- **Assign numbers afterwards** gives a number to folders created before their field got a number sequence. More under [Assign numbers afterwards](nummernkreise.md#nummern-nachtraglich-vergeben).
- **Clean up “From”** clears wrong entries under *From* on older post, see below.
- **Values that don't fit the format** lists stored values that don't fit a format or date limits, see below.

All run in the background; Ablago stays usable meanwhile.

### Regenerating full text { #volltext-neu-erzeugen }

Runs as for a new document: Ablago reads the text layer again and gives the document to the package for text recognition.

- **For documents without text** – all documents whose full text is empty: never read, scans for which there was no package yet, or after an error. This includes [other file types](#andere-dateitypen) such as TIFF: without a version they go to the package for converting, with a version that is read. Replaces the former "Catch up full text".
- **For all documents** – after a confirmation with the number. This is an **explicit renewal**: the package then also re-recognises documents that already have text – even if "Discard existing full text and recognise anew" is off for it. Useful, for instance, after a new language package. The good text of downloaded PDFs, such as online invoices, is replaced by text recognition too and can get worse. If only some scans were read badly, restart those under **Jobs → ready**. Until the package is finished, the previous text remains for the search.

Only documents in tabs that create a full text. It runs as a **job with progress** ("Reading text layer and passing to text recognition: 120 of 800") and can be **cancelled**; Ablago stays usable. The job itself is fast – the time is needed by text recognition afterwards: the package **Text recognition** manages about **10 pages in 35 seconds** (amd64, 2 cores), so 1,000 pages in about an hour. How far it is you see under **Workbench → Packages → Text from PDF and text recognition** ("waiting for text recognition").

If no package for text recognition is installed, the page says so with the way to **Workbench → Packages**.

### Recreate archive versions { #archivfassungen-neu-erstellen }

For example after an update of the **PDF/A** package that makes better archive versions (e.g. in colour instead of grey), or after a fixed error: the package recreates existing [archive versions](#archivfassung-pdfa). It uses the full text and word positions that are already there – **text recognition does not run again**.

- **Which archive versions?** **All**, only those **created before a certain day** or those **created with a certain version** of the package (the list shows the versions that occur in the stock). Below, it says how many match.
- **Recreate archive versions** asks with the number and, like other sensitive actions, requires a **fresh sign-in**. It then runs as a **job with progress** and can be **cancelled**; Ablago stays usable. The files go to the package one after another, throttled.
- The **previous archive version stays** until the new one passes the check. If the new one fails, the old one stays and the reason is shown on the document. Archive versions that are the original itself (it already was PDF/A) are left out.
- Every new archive version appears in the folder's **history** with the reason: “Archive version recreated (Workbench → Maintenance): …”.

Without a package for archive versions the button is disabled; the page names the reason and the way to **Workbench → Packages**.

**Right at the update:** If the package announces that a new version improves existing archive versions, the update preview under **Workbench → Packages** offers the checkbox **Recreate existing archive versions**, with the number (unchecked by default). If checked, the same job as here starts after the update, only for archive versions made with an older version; the history then shows “Archive version recreated (update of PDF/A to 1.3.0): …”. For this, too, Ablago asks for a fresh sign-in. If another job is running at that moment, Ablago says so after the update; then you start it here later.

### Clean up “From” { #absender-bereinigen }

In older versions, for uploaded post without a sender, Ablago entered the **name of whoever created it** – for post from the intake folder "Intake folder". But *From* is whoever sent the letter. Since then, new post stays empty there as long as nobody enters the sender.

For the existing stock, **Clean up “From”** shows a preview: incoming post with channel *Uploaded*, *API*, *WebDAV* or *Folder* whose *From* is exactly the creator's name (or "Intake folder"). Post from mailboxes and sent emails are never included. Remove the tick where the name is right after all, and tap **Clear “From”**. Afterwards the history of every post says what was in the field before and who cleaned up.

### Values that don't fit the format { #angaben-die-nicht-zum-format-passen }

If a field gets a [format or date limits](mappentypen.md#formate-und-datumsgrenzen) – set by yourself or with a package update –, stored values stay valid. This list shows them per folder type and field: the folder (a click opens it in the Library), the value and what doesn't fit, e.g. "A German postcode has exactly 5 digits" or "The date may not be in the future". At most 200 folders are shown per field.

You don't have to correct anything immediately: as soon as someone changes the field in the folder, the value must fit. Other fields of the folder can be saved as before.
