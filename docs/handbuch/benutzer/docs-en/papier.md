# How paper gets into Ablago { #so-kommt-papier-in-ablago }

A letter is on the table, and it should go into Ablago. There are three ways to do this. Choose the one you already have everything for: usually that is your phone.

| Way | What you need | Good for |
|---|---|---|
| [Take a photo with your phone](#mit-dem-handy) | just your phone | single letters, right after opening them |
| [With a scanner](#mit-einem-scanner) | a scanner or multifunction device on your network | many pages, stacks, letters printed on both sides |
| [As a file from your computer](#als-datei-vom-rechner) | a PDF or photo on your computer | what you have already scanned or downloaded |

Whichever way you choose: the letter arrives as **[post](post.md)** and is listed under *New post*. You move it into the right folder later, when you have time.

## Take a photo with your phone { #mit-dem-handy }

Open Ablago in your phone's browser and tap **Photograph post** on the home page. The camera opens straight away.

??? info "More"
    1. Take a photo of the first page.
    2. If the letter has more pages, tap **Another page**.
    3. **Done – save as post**: all pages become one PDF.

    What this looks like in detail is described under [Capturing post with your phone](post.md#post-erfassen-am-handy).

    **How to get a readable photo:**

    - Lay the letter flat on a dark, plain surface, such as a table.
    - Make sure there is bright light from above or from a window, but without shadows from you or the phone.
    - Hold the phone straight above the sheet so that the whole page is in the picture.

    Many phones also have their own scan function that straightens pages and saves them as a PDF, for example in the Files app. You file such a PDF with **+ New → Post – choose file or photo**.

## With a scanner { #mit-einem-scanner }

A scanner is worth it if many pages arrive often. Devices that can scan to the network themselves work well with Ablago. On the scanner this is usually called:

- **Scan to Folder** (also "scan to network folder" or "SMB"): the scanner puts every scan into a folder. That is Ablago's [intake folder](post.md#scannen-in-den-eingangsordner), and every file becomes new post.
- **Scan to email**: the scanner sends every scan by email to a [mailbox](post.md#per-e-mail-ins-dms) that Ablago collects.

The person who manages Ablago for you sets this up once: the intake folder or mailbox in Ablago and the target in the scanner. After that you just put in the paper and press the button on the scanner. If there is a folder of your own, the post goes straight to your *To do*.

### Good settings on the scanner { #gute-einstellungen-am-scanner }

| Setting | Recommendation | Why |
|---|---|---|
| File format | **PDF**, all pages of a scan in one file | One letter stays one document. |
| Resolution | **300 dpi** | Enough for text recognition and for printing. More only makes the files bigger; Ablago reduces a 600 dpi scan to 300 dpi for text recognition anyway. |
| Colour | **Greyscale** for letters with text, **colour** only for coloured receipts or photos | Greyscale is easy to read and much smaller. |
| Both sides (duplex) | **on**, if the scanner can do it | With the **Blank pages** package, Ablago detects empty back pages and leaves them out when taking over ([Blank pages](post.md#leerseiten)). |

**Several letters at once?** If you scan a whole stack in one go, it arrives as one post. How to split it into single letters, also automatically with separator sheets, is described under [Splitting a batch scan](post.md#sammelscan-teilen).

### Which scanner? { #welcher-scanner }

There is no list of tested scanners yet. When buying one, look for these points:

- **Scan to Folder** or **scan to email** directly on the device, without a computer having to run for it.
- A **feeder** for several sheets (often called "ADF") if you scan stacks.
- **Scanning both sides** in one pass (duplex).

Do you have a scanner that works well with Ablago, or can you lend one? Then [help us](https://github.com/motom001/dms/discussions/2092) write a tested guide for it.

## As a file from your computer { #als-datei-vom-rechner }

If the letter is already a PDF or photo on your computer, just drag the file into the Ablago window, on any page. Or use **+ New → Post** and choose the file. More under [Creating new post](post.md#neue-post-anlegen-von-uberall).

## Scan directly from the browser? { #direkt-aus-dem-browser }

Unfortunately that is not possible. A browser may not access a scanner on your computer directly, not even through the usual drivers (TWAIN or WIA). This is why Ablago cannot offer a "Scan now" button.

??? info "More"
    What works instead:

    - Scan as a PDF with the program that came with your scanner, then drag the file into Ablago.
    - Or let the program save straight into the intake folder if it is connected as a network folder for you.

    Whether Ablago can address network scanners directly in the future is being looked into in [this idea](https://github.com/motom001/dms/issues/1599).

## And then: can the paper go? { #kann-das-papier-weg }

Once the letter is filed in Ablago, you often no longer need the paper. Keep certificates, references, a will and powers of attorney in the original, though. What can go and what you'd better keep is under [Keep or destroy the original?](original.md).
