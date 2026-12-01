# Usability principles { #grundsaetze }

Ablago keeps gaining new functions and settings. So that usability does not fall by the wayside, these principles apply to the core, to packages and to all clients. What they look like in detail is described in the [pattern catalogue](musterkatalog.md). They are built with the [building blocks](bausteine.md). Who they are for is explained under [Who we build for](personas.md).

The first yardstick is **Lena**: no IT background, she knows folders and her banking app, but no document management. In a small household she often administers Ablago herself. That is why the workbench, too, has to make sense to her.

## The principles { #liste }

### 1 · Three columns everywhere: work from left to right { #dreiteilung }

- **Left:** choose where I am (navigation, views, areas).
- **Middle:** the overview, the list of what is there.
- **Right:** look at and edit the single item. This is where you finish.
- Anyone using Ablago always knows: **start on the left, work through to the right, finish on the right.**
- This applies in the filing, in the workbench and in My account. Filing and workbench use the same component (`Dreiteilung`).
- On a phone the three columns become steps one after another, with Back.

**Three levels, not four.** The group is on the left, its subcategories or entries in the middle, the setting itself on the right. If a list sits *inside* a group, a fourth level threatens (group → mailboxes → mailbox → setting). Then:

- **Large collections** that keep growing (folder types, views, users) get their own entry on the left. The middle is the list, the single item is on the right.
- **Small collections** (mailboxes, designs, number ranges …) appear in the middle as a section with their entries directly below. A click opens the entry's settings on the right.
- **Long single pages** are split into their subcategories in the middle; only the chosen one is shown on the right.

### 2 · Group the workbench by tasks, not by technology { #nach-aufgaben }

Workbench groups are named after what you want to get done (setting up the filing, users and security, backing up data …), not after the technology behind it. A group has at most seven entries, and a topic lives in exactly one entry (pattern catalogue [C2](musterkatalog.md#c2)).

### 3 · Every setting has exactly one place { #ein-ort }

- No duplicate places to enter something. Elsewhere there are only **references** to it ("set under …").
- Personal things belong in My account, things for the whole filing in the workbench. Where there are both (e.g. time of the summary: default in the workbench, your own in My account), both places say what applies where.
- A state is shown and changed in exactly one place (pattern catalogue [C9](musterkatalog.md#c9)).

### 4 · Simple first, everything else on request { #einfach-zuerst }

- Whoever administers chooses **which areas of the workbench they see**. The levels follow the personas: Beginner, Household, Self-employed, Business and Everything (`shared/src/werkbankansicht.ts`), matching the choice in the setup assistant.
- **Hiding is not switching off.** Functions keep running; links, help and search lead there.
- **Problems always come through.** Warnings from hidden areas still appear in the overview, with "show".
- **What is in use stays visible** or gets a note (e.g. a mailbox that has been set up).
- The handbook says: "If you need …, show …".
- Advanced terms (API, console, debug) do not belong on Lena's path.

### 5 · One word per thing { #begriffe }

- One word per thing, the same in interface, handbook, help and messages: folder, folder type, view, tab, document, post, task, deadline, reminder, workbench, filing … The source is the [glossary](https://help.ablago.app/benutzer/aktuell/en/begriffe/) (`docs/glossar.yml`).
- Watch out for similar words, e.g. "To do" (tasks), "inbox folder" (post from a folder), "mailboxes" (email) and "New post".
- The same terms count the same everywhere (pattern catalogue [D5](musterkatalog.md#d5)).

### 6 · Who we write for: the personas { #personas }

- For every topic, go back to the [personas](personas.md): For whom? Does it go too far? Turn it back? Keep the focus or shift it on purpose?
- Does Lena understand every word on her path without explanation? Classify new terms before the release: everyday word, with explanation, or technical term. Avoid technical terms on her path or always explain them.
- Terms have to fit Lena **and** a business.

### 7 · Consistent patterns { #muster }

- **Saving:** one pattern everywhere, the [save bar](bausteine-speicherleiste.md): button at the bottom, active only after a change, message afterwards. Or deliberately "takes effect immediately" for switches, but not mixed on one page (pattern catalogue [C5](musterkatalog.md#c5)).
- **Dangerous actions:** Nothing on the page is red. The button looks like a secondary button with an icon and always asks in Ablago's own dialog, never in the browser's `confirm()` window. Only there is the confirm button filled red. What happened is recorded in the history ([Principles for buttons](bausteine.md#leitsaetze)).
- **State:** warnings on the left in the navigation and in the overview, the same colours with the same meaning (good, note, warning, error).
- **Help:** every section has its "?" leading to the right place in the handbook. Headings in interface and handbook are the same.
- **Texts:** addressing the user as "you", short, technical terms only with an explanation, numbers and dates in the format of the language ([Texts and languages](texte.md)).
- **Empty states** explain the next step.
- **Icons:** single-colour via the `<Symbol>` component (Lucide) instead of colourful emoji. They adapt to light, dark and designs. The test `web/test/symbole.test.ts` blocks new emoji in the interface.

### 8 · On the phone { #handy }

- **Nothing is wider than the screen.** Bars with many entries scroll sideways within themselves; tiles are single-column. The smoke tests also check at phone width.
- **Drop-down menus stay on screen**, aligned to the right edge of the button or as a sheet from the bottom.
- **Fixed bars cover nothing.** On a phone the save bar is a single line and only appears when there are unsaved changes.
- **Separate capturing from sorting:** on the go, quick capture counts (one tap to the camera, series, more pages). Assigning comes later.
- **No silent pre-filling with wrong content** (e.g. sender = whoever uploaded). Better leave it empty and show it as "missing".
- Touch targets at least 44 × 44 px ([On the phone](bausteine.md#handy)).

### 9 · Accessibility { #barrierefreiheit }

Keyboard, visible focus, labels for screen readers and sufficient contrast belong in the [building blocks](bausteine.md#regeln). Whoever uses them gets them for free; whoever builds around them loses them.

### 10 · Language profiles: same language, different words { #sprachprofile }

*Planned.* What exists today is the formal "Sie" version of German (`de-formal`, [Texts and languages](texte.md)).

- Besides German and English there are meant to be **profiles per audience** within one language: "Private" for families and "Business" for companies.
- A profile is **not a separate translation** but the base text plus a small replacement list (about 20 to 40 terms), e.g. household / business, du / Sie, "name of the household" / "name of the business", examples such as washing machine / company car.
- It is chosen **once per installation**, in the setup assistant, and can be changed later in the workbench, not per person.
- The source is the glossary: one column per profile for each term.
- Phrase texts **neutrally** where possible ("Create folder", "Save") so the difference stays small.

### 11 · Administration in areas { #verwalten }

Administering is a right of a person, split by the areas of the workbench ([Who may administer Ablago?](https://help.ablago.app/admin/aktuell/en/verwalten/)). For new workbench pages this means:

- Cut areas so that each is a sensible unit for a right.
- The server checks the same as the interface, on every route, with a test. Hiding a page is no protection.
- Whatever leads to all data by a detour carries the mark "Gives access to all data".
- API and console follow the same rules.

### 12 · Think of tips and tours in every client { #tipps-und-rundgaenge }

Ablago can do a lot. People should get to know it **along the way and at their own pace**, without the handbook and without interruptions. That is why **every client** (web interface, phone apps, office add-ins, Homey, Home Assistant …) checks at design time and with every larger change whether and how it offers tips and tours. Where it makes no sense (e.g. pure counters in Homey), the issue says briefly why not. Technical details: [Tours and tips](entdecken.md).

- **Calm comes first:** at most one tip at a time and at most one a day. Shown quietly (normal text colour, no icon, no frame, no motion). **The sentence itself is the link**; there is no extra button. Hide with ×, switch off entirely in My account or in the client's settings. Nothing pops up by itself. Tours from packages are **offered**, never started. The only exception is the first tour on the first visit, and even that can be cancelled at any time with "Later" and "Skip".
- **Browse on your own:** in a fixed place in the help menu there is **"Discover Ablago"**, with "New since your last visit", the tours and all tips, including hidden ones.
- **Only what the person can use:** tips and steps depend on rights, installed packages and enabled functions. Jonas gets no workbench tips.
- **Everyday language, not release notes:** "Did you know? You can …" or "New: …", at most two sentences, terms from the glossary, addressing the user as "you".
- **Short:** a tour shows the most important places, not everything. At most eight steps.
- **Data, not code:** tips and tours are descriptive files (YAML) with **fixed anchor points** instead of HTML IDs. Sharpening them is a small patch. Packages bring both along.
- **New functions:** every visible new function brings its tip in the same pull request. Existing tips and tours that a change would make wrong are updated or removed in the same pull request.
- **Merging:** at every review ([checklist](#pruefliste), point 15) tips and tours that belong together by topic are merged, so that many small tips do not turn into a long list.
- **No telemetry:** what someone has seen or hidden stays in their own Ablago or on the device.
- **Accessible:** keyboard, screen reader, visible focus; "reduce motion" is respected.
- **In clients:** tips and tours come from Ablago through the API, filtered for the person. A client shows them in its own calm form, e.g. the app as a quiet line on its home screen and as a tour on first launch. Its own texts only for what exists only in the client (e.g. share target, scanning).

### 13 · Clients: respect the platform's habits { #plattform }

- **The persona is also a user of her platform.** For every client we also check: what is she used to there, what can she cope with, what puts her off?
- **The same in language and meaning, like the platform in how it is used.** Terms, content, logo, meaning of colours and calm are the same everywhere. Navigation, gestures, back, controls, system icons, settings, sharing and sign-in follow the respective platform (Apple HIG, Material Design, Homey, Home Assistant, Fluent).
- **Do not carry one platform's interaction concept over to another** just because a shared code base would make it easy. Shared code yes, shared interaction only where both platforms expect it.
- Check question: does the client feel at home on its platform?

### 14 · One look per client: repeat patterns, do not reinvent them { #gleiches-gleich }

- **What has been solved once looks and behaves the same everywhere in the client:** search field (same icons, same place, same clearing), list rows, field cards, reference fields, sections with a count, main button at the bottom, confirmations, empty states.
- **No screen gets a variant of its own** just because it was built later.
- **The basis is the [pattern catalogue](musterkatalog.md)**, extended per platform for clients. A new pattern only comes when no existing one fits, and then for all places.
- Check question: are there two presentations of the same thing in the same client?

## Checklist for a review { #pruefliste }

A usability review happens on request, not on a fixed schedule. Before version 1.0 there is a complete one ([#476](https://github.com/motom001/dms/issues/476)). The review is **task-based rather than page by page**: a fixed list of typical tasks (set up sending email, invite a person and give them rights, unblock a blocked address, plan a backup and do a test restore, connect a mailbox, create a folder type with a required field and a number range, make a view visible to one role only, create a full export, "storage running low – what now?"), each with its path and number of clicks.

1. **Paths:** How does an administering person reach every setting? Is the path still sensible and short?
2. **Context:** Are options that belong together still together?
3. **Handbook → code:** Does everything the handbook describes still exist exactly like that?
4. **Code → handbook:** Is everything in the interface described in the handbook?
5. **Terms:** One word per thing, the same everywhere ([principle 5](#begriffe)).
6. **Defaults:** Does every new setting have a sensible default, so a household never has to touch it?
7. **State visible:** Do problems (backup too old, storage low, mailbox error) appear consistently on the left in the navigation and in the overview?
8. **Empty states:** Does every empty list say what to do?
9. **Error messages:** understandable, with a next step, without technical jargon.
10. **Phone:** Does every path also work on a phone?
11. **Help icons:** Do they lead to the right place in terms of content?
12. **Screenshots in the handbook:** Do they still show the current interface?
13. **Size of the workbench:** How many entries are on the left? If it gets confusing, regroup.
14. **Terms from Lena's view:** Does she understand every word on her path without explanation?
15. **Tips and tours:** Do they still point to the right place and fit the rights? Does every client offer them where it makes sense? Can tips or tours that belong together by topic be merged ([principle 12](#tipps-und-rundgaenge))?
16. **Same things the same:** Are there two presentations of the same thing in the same client ([principle 14](#gleiches-gleich))?

### What is already checked automatically { #automatisch }

- Every help spot in the interface points to an existing page and an existing anchor in the handbook (`shared/src/hilfe.ts`, check `docs/handbuch/werkzeuge/hilfe-pruefen.ts`).
- The handbooks build with `--strict`, so without dead links between them.
- Vague time references ("coming later" etc.) are listed by `docs/handbuch/werkzeuge/zeitangaben.py`.
- Buttons, fields and colours are checked by type checking, ESLint and smoke tests ([Principles for buttons](bausteine.md#leitsaetze)).
- Not automatic: whether the handbook describes something that no longer exists (point 3), and whether new settings are described (point 4).
