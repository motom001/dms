# To review {#zum-nachsehen}

If [What Ablago may do](https://help.ablago.app/admin/aktuell/en/was-ablago-darf/#selbst) is set to **Do everything, I check afterwards**, Ablago handles recognised post on its own. So that nothing happens unnoticed, everything Ablago applied this way is listed under **To review** – newest first. There you check it and undo what is wrong.

You find the list on the left among the views under **To review** (it is there while something is open) and as a note on the [home page](startseite.md): “Ablago has done 3 things on its own. To review ›”. You only see entries for folders you may read.

## What Ablago does on its own { #was }

| Entry | What happened |
| --- | --- |
| **Post assigned** | The sender was recognised with certainty (for example by the customer number), and there was exactly one matching folder. The documents are there now. |
| **Fields filled in** | In the folder Ablago assigned the post to, some fields were empty. Ablago filled them from the document. Ablago never overwrites what was already there. |
| **Fields fetched** | A package offers data from a service on the network for a code on the document, such as the inspection report from the KBA, and the administration allowed it. Ablago fetched it once and entered it into empty fields – or into fields it had just read from the document itself. *Undo* then brings back the value it read. If the folder for a link was missing, such as the testing body, it is listed as **Folder created**. |
| **Folder created** | The folder type was recognised with certainty, but there was no matching folder yet. Ablago created one, entered the recognised values and assigned the post. |

??? info "More"
    Each entry says **why** Ablago decided so and which fields it set. “read exactly” means the value comes from an e-invoice or a code on the document, not from interpreting the text.

    Ablago only creates a new folder if the recipient of the post may see it too. Ablago never enters values it is unsure about on its own. It leaves out folder types set to **Never assign automatically here** and folder types in archive mode.

## Checking { #pruefen }

- **Correct** – all right. The entry is done.
- **Wrong** – Ablago undoes it and notes that it was wrong.
- **Undo** – only undo, without feedback.

??? info "More"
    You only see the buttons if you may edit the folder; whoever may only read it sees the list without buttons. Undo takes the same path as a change by hand: archive mode and the deadline lock apply. If something cannot be undone any more, it says so in words below:

    - If you undo assigned post, the fields Ablago filled into the folder from this post are undone as well.
    - A field someone has changed since stays as it is.
    - A created folder someone has changed since stays; the documents still go back to the post.
    - Otherwise the created folder goes to the [recycle bin](ablage.md#papierkorb), and the post is back under *New post*.

    For assigned post the recipient also gets the task **Assigned automatically – please check**. *Correct* and *Undo* there and here belong together: what you settle in one place is settled in the other too.

    Every change and every undo is recorded in the folder's [history](zusammenarbeit.md) (“automatic”).
