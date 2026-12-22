# Search {#suche}

The Library's search forgives typos and other spellings. What it does in the process you set under **Workbench → Packages → Included with Ablago → Text from PDF and text recognition → Search**, the synonyms under **Workbench → Synonyms** (in the group *Post and intake*; from the level [*Household*](uebersicht.md#werkbank-anpassen), in *Business* and *Everything* always). How users search is described in the [User manual](https://help.ablago.app/benutzer/aktuell/en/ablage/#suchen).

## What always applies {#was-immer-gilt}

Without any setting, the search evens out:

- **Umlauts, accents and ß:** "Gebuhr" finds "Gebühr", "Strasse" finds "Straße", "Ozdemir" finds "Özdemir" – in titles, details, notes and the full text.
- **Hyphens:** "Kfzversicherung" finds "Kfz-Versicherung" and vice versa.
- **Word forms** in the full text: "invoices" finds "invoice" – in the document's language (German if none is recognised). For documents in several languages per page in its language; the search covers all of the document's languages (see [Text recognition → Documents in several languages](texterkennung.md#mehrere-sprachen)).
- **Enclosures:** Ablago also searches pages with terms and conditions, a cancellation policy or privacy notices, but they count less: as the match, the search first shows a document whose letter contains what you are looking for, and only then one that mentions it on an [enclosure](https://help.ablago.app/benutzer/aktuell/en/begriffe/#beiblatt) only. The same goes for the passages used by *Ask your library*; "Similar documents" compares without enclosures. Ablago searches documents of several pages from before this version as it did until now: it does not know where their pages end. Do not start **Regenerate full text → For all documents** for this ([Text recognition](texterkennung.md#volltext-neu-erzeugen)): it also reads PDFs again whose text is already good, and that text can get worse.

## Typos and "Did you mean …?" { #tippfehler-und-meintest-du }

If the search finds **nothing**, it continues with similar words from your Library (similarity via letter groups, pg_trgm) and says so above the hits: "No exact hits for 'washing machien'. Similar spellings are shown." It also suggests **"Did you mean 'washing machine'?"**; a click searches for exactly this word. If there are exact hits, it stays with them – exact hits always come first.

The search also knows **word forms**: "invoices" suggests "invoice", and in German "Rechnungen" suggests "rechnung". PostgreSQL determines the word stem in the languages of your Library (German first, plus every language that text recognition found in your documents). Another form of the same word comes before a similar spelling; compounds such as "Rechnungsbetrag" do not count as a form of "Rechnung".

**Sounds alike:** on top come words that sound the same – using the *Cologne phonetics*, a sound key for German names: “Meier” also finds “Mayer”, “Maier” and “Meyer”. They come after the similarly spelled ones. Ablago computes the sound key itself (function `dms_koelner`), so no further database extension is needed – this works even without `pg_trgm`.

![Workbench → Packages → Text from PDF and text recognition → Search: typos](bilder/werkbank-suche.png)

Under **Suggest “Did you mean …?”** you choose when the suggestion appears:

- **only when nothing was found** (default) – as above.
- **also when a similar spelling finds more** – even with exact hits, the search looks for the best similar spelling and suggests it if it finds **more** folders: "Did you mean 'washing machine'? That finds 12 folders." The hits stay the exact ones; only folders the person may read are counted. This helps when some things are filed with a different spelling (e.g. from text recognition). In return, the search counts once more on the first page and can take a little longer.

The similar words come from the **word index**: all words of four letters or more from titles, details and full texts. It grows by itself – new words are added in the background every few seconds, so that simultaneous saving doesn't block each other (if Ablago runs several processes, the others suggest them within a minute at the latest); words of deleted folders remain until you count afresh with **Rebuild** (that takes a few seconds for large libraries). How many words it knows is shown below the choice: "For suggestions, Ablago knows 12,345 words from your folders and documents." With the switch **Similar spellings (“Did you mean …?”)** you switch the typo search off; the choice for “Did you mean …?” is then locked.

Similar-sounding names (Meier, Mayer, Maier) are only found if they are also spelled similarly.

## Synonyms { #gleichbedeutende-worter }

A **group** of synonyms, e.g. *car, auto, vehicle* or *service charges, operating costs*, makes sure that searching for one of the words also finds the others. The groups have an area of their own: **Workbench → Post and intake → Synonyms** (before, they were at the bottom of the page *Search and full text*, which now has a link). It is laid out like the other collections in the Workbench:

![Workbench → Synonyms](bilder/werkbank-woerter.png)

- **In the middle** each group has a line: the first word in bold, the others quieter behind it (**Invoice** · Receipt · Bill), below it the source – *Your own* or the package's name. The **search field** above finds every word of a group, not just the first, and highlights it; with **Source** you show only your own groups or those of one package. **+ Word group** adds a group.
- **On the right** the words of the chosen group are listed one below the other. You can change words, add one with **+ Word**, remove one with **×** and change the order with **↑**/**↓** – the group is listed under its first word. If a word is already in another group, you see that below it with a link there; that is allowed, the search then takes the words of both groups.
- **Saving** checks: at least two and at most 20 words, each 2 to 60 characters, no word twice (upper/lower case and umlauts don't count: *car* and *CAR* are the same word).
- **Remove** asks first.
- **Edited at the same time:** if someone else has saved the group in the meantime, Ablago doesn't silently overwrite it but says so – as with [folder types](mappentypen.md). **Discard changes** shows the new state; then apply your change again.

On a phone the list and the group come one after the other; **← To the list** returns.

Groups apply to simple searches. Whoever uses quotation marks or a minus (see [search syntax](https://help.ablago.app/benutzer/aktuell/en/ablage/#im-text-der-dokumente-suchen)) searches for exactly what was entered.

**Groups from packages:** [packages](pakete.md) can bring ready-made groups (word lists), e.g. for vehicles or letting. They are in the same list with the package's name but can only be viewed: they change with an update of the package and disappear when you remove the package. If one does not suit you, switch it off with **Active**: it stays in the list, marked *off*, but the search no longer uses it. It stays off after updates of the package too, even if the package adds or drops single words. **Copy as your own group** creates a copy you can change; when you save it, Ablago switches the package's group off so that only yours applies.

**Who may:** like any other area, this one can be granted on its own as a [management right](benutzer.md). Whoever was allowed to manage *Search and full text* before the update may also manage *Synonyms*; if you had shown or hidden *Search and full text* in the bar, the same applies to the new area.

## Technology { #technik }

- **PostgreSQL:** the extension `unaccent` folds umlauts, `pg_trgm` finds typos and parts of words – more under [Database extensions](#erweiterungen-der-datenbank).
- **Search index:** the update to 0.127.0 rebuilds the documents' search index once (document language, umlauts, hyphens) and fills the word index. Depending on the Library this takes a few seconds to minutes; during that time Ablago doesn't start yet. Measurements are in the release notes.
- **Backup:** the word index doesn't belong in the backup; on restoring it is recreated from folders and documents. The synonyms are in the backup and the [full export](export.md) (`struktur/synonyme.json`).

## Database extensions { #erweiterungen-der-datenbank }

The search uses two PostgreSQL extensions:

| Extension | what for | if it is missing |
| --- | --- | --- |
| `pg_trgm` | typos and "Did you mean …?", fast search for parts of words ("oven" finds "microwave oven") | no similar spellings, parts of words without an index (slower) |
| `unaccent` | umlauts, accents and ß ("Muller" finds "Müller") | Ablago folds itself, only the common letters |

Both are "trusted" from PostgreSQL 13: the owner of the database creates them without superuser rights – also with [your own database](installation.md#datenbank-anbindung). `postgres:18` and `dms-komplett` include them. Ablago creates them in its own schema **`erweiterungen_dms`**. That matters for [restoring](wiederherstellen.md): it swaps the schema `public` and deletes the old one including its content – an extension there would disappear with it. In older libraries, `pg_trgm` was still in `public`; after a restore the typo search was then silently off. The update to 0.131.1 moves it and creates it anew if it is already missing.

**Check:** on every start, Ablago creates a missing `pg_trgm` anew and moves extensions from `public` to `erweiterungen_dms` (the indexes for them are then created in the background). If that doesn't work, there is a notice with a remedy under **Workbench → system health**, plus a notice in the overview and in the [log](fehlersuche.md#protokoll) (module *datenbank*). The [test restore](wiederherstellen.md#probe-wiederherstellung) also reports missing extensions.

**Remedy**, if the notice stays:

- **Permission missing:** Ablago's database user needs the permission `CREATE` on its database (as the owner of the database it has it). Then restart Ablago.
- **Extension not installed:** with your own PostgreSQL installation, both belong to the package `postgresql-contrib` (included in the server package on Debian/Ubuntu).
- **Owned by another user:** if the database administration created the extension itself in `public`, Ablago can't move it. Then the administration moves it: `ALTER EXTENSION pg_trgm SET SCHEMA erweiterungen_dms;` – for `unaccent`, restart Ablago afterwards; it adapts its search function on start.
- If `unaccent` is missing from the beginning, the search works anyway; Ablago doesn't add the extension retrospectively.
