# To review {#zum-nachsehen}

If [What Ablago may do](https://help.ablago.app/admin/aktuell/en/was-ablago-darf/#selbst) is set to **Do everything, I check afterwards**, Ablago handles recognised post on its own. So that nothing happens unnoticed, everything Ablago applied this way is listed under **To review** – newest first. There you look through it and undo what is wrong. **You don't have to confirm anything:** what you leave alone stays filed as it is and disappears from the list after 30 days.

You find the list on the left among the views under **To review** (it is there while something is open) and as a note on the [home page](startseite.md): “Ablago has done 3 things on its own. To review ›”. You only see entries for folders you may read.

Click a folder or a letter and it opens next to the list, so you can compare the values found with the document. On a phone, **Back to the list** takes you back to the same place.

## What Ablago does on its own { #was }

| Entry | What happened |
| --- | --- |
| **Post assigned** | The sender was recognised with certainty (for example by the customer number), and there was exactly one matching folder. The documents are there now. |
| **Fields filled in** | In the folder Ablago assigned the post to, some fields were empty. Ablago filled them from the document. Ablago never overwrites what was already there. |
| **Fields fetched** | A package offers data from a service on the network for a code on the document, such as the inspection report from the KBA, and the administration allowed it. Ablago fetched it once and entered it into empty fields – or into fields it had just read from the document itself. *Undo* then brings back the value it read. If the folder for a link was missing, such as the testing body, it is listed as **Folder created**. |
| **Document named** | The document still had its name from the scanner or phone, such as `Scan_0001.pdf`. Ablago gave it a [fitting name](post.md#name-in-der-mappe), for example `2026-03-02 Jahresabrechnung Strom.pdf`. The name before is shown below it, and *Undo* brings it back. Ablago does not change names that already say something. |
| **Package installed** | The letter needed a missing package, and the administration allowed Ablago to fetch it by itself. There is no *Undo* here: you remove it under **Workbench → Packages**. |
| **Folder created** | The folder type was recognised with certainty, but there was no matching folder yet. Ablago created one, entered the recognised values and assigned the post. |

??? info "More"
    Each entry says **why** Ablago decided so, which fields it set and **where** the details come from: read from the document, or from a package, with its name. “network service” means the package asked a service on the internet, such as an AI assistant or the KBA. “read exactly” means the value comes from an e-invoice or a code on the document, not from interpreting the text.

    Long titles and values are shortened to one line. **Show in full** opens them for that entry.

    If Ablago only enters **From**, **Date** or **Subject** in a letter, this is not in the list and does not count. Tick **Show everything** to see that too, along with what is done and older. It is always in the letter's history.

    Ablago only creates a new folder if the recipient of the post may see it too. Ablago never enters values it is unsure about on its own. It leaves out folder types set to **Never assign automatically here** and folder types in archive mode.

## Checking { #pruefen }

- **Correct** – all right. The entry is done; nothing changes in the folder.
- **Undo** – Ablago takes back what it did. This still works after *Correct*, with **Show everything** ticked.
- **All correct** – confirms all entries in the list at once. **Take back** reverses that right afterwards.

??? info "More"
    You only see the buttons if you may edit the folder; whoever may only read it sees the list without buttons. Undo takes the same path as a change by hand: archive mode and the deadline lock apply. If something cannot be undone any more, it says so in words below:

    - If you undo assigned post, the fields Ablago filled into the folder from this post are undone as well, and the documents get their old names back.
    - A field someone has changed since stays as it is.
    - A document someone has renamed or moved to another folder since keeps its name.
    - A created folder someone has changed since stays; the documents still go back to the post.
    - Otherwise the created folder goes to the [recycle bin](ablage.md#papierkorb), and the post is back under *New post*.

    Ablago learns nothing from these buttons. It learns when you assign a letter to a new folder yourself.

    For assigned post the recipient also gets the task **Assigned automatically – please check**. *Correct* and *Undo* there and here belong together: what you settle in one place is settled in the other too. Only *Take back* does not reopen the task, and an open task stays even when the entry disappears after 30 days.

    Every change and every undo is recorded in the folder's [history](zusammenarbeit.md) (“automatic”).
