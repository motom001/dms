# Running the load test yourself {#lasttest-selbst-durchfuhren}

How much does Ablago cope with **on your device**? The computers on which the project measures every week are not a NAS. With the load test you measure yourself – for instance before buying a new device, before a move or when Ablago seems slow to you. You can report the result voluntarily; the table [What Ablago copes with](verkraftet.md) is made from these reports.

!!! warning "Only in a test container of its own – never in your real installation"
    The load test creates a household of its own with load-test accounts (plus 30 accounts for the simulated people) and up to 200,000 load test folders (level `extrem`: up to 1 million), changes load test folders when saving, tries out wrong passwords (to check [sign-in protection](anmeldeschutz.md)) and loads the device to its limit for minutes. Start a **new container of its own** for it and delete it again afterwards. The load test checks this itself: if Ablago is already set up and not by the load test, or there are more than 200 folders that aren't load test folders, it stops **before** it creates anything. If the variable `ABLAGO_LASTTEST` is accidentally set in your real installation, Ablago therefore keeps running completely normally; the [Workbench overview](uebersicht.md) then reports that the load test didn't start and that you should remove the variable.

## The levels {#die-stufen}

| Level | represents | Load | Data | Target |
| --- | --- | --- | --- | --- |
| `klein` | household (2–5 people) | 25 simultaneous requests, mixed as in everyday life | 5,000 folders | 95 % of answers faster than 0.3 s, no errors |
| `mittel` | small business (10–15 people) | 100 at once, plus one large export after another | 50,000 folders | 95 % faster than 1 s, less than 0.1 % errors |
| `gross` | load limit | more simultaneous requests every 2 minutes (5, 10, 25, 50, 75 …) until 95 % no longer stay below 3 s, more than 1 % fail or the [overload protection](technik.md#last) kicks in; then briefly 1000 at once | 200,000 folders | what is measured is **where the limit lies** – target: at least 200 at once; required: no crash, recovering by itself |
| `extrem` | very large stock | like `gross` | 500,000 or 1,000,000 folders | like `gross` – a measurement, not a target; only if you choose it explicitly (not in `alle`) |

**With saving:** every level first measures exactly as before – reading only. Then follows a second run **with saving**: the same number of simultaneous requests (with `gross` and `extrem` as many as the limit was), about 10 % of them writing – changing a folder, setting a star, creating or deleting a note, creating and completing a task – and 5 % the first page of a folder's history. It is a line of its own in the result, e.g. `mittel + Speichern`, and has a target of its own (table below). Afterwards the load test undoes its changes so that the next level measures the same data. That way the existing lines stay comparable with older measurements.

**Further runs:** after that, each level adds further runs with the same number of simultaneous requests, again as separate lines with a target of their own. Each puts one typical load **on top**; the runs before them don't change and stay comparable with older measurements:

- **`… + Pakete und Tabellen`:** for this run the load test installs a small **load-test package with code**. It is part of the load test itself (also in the image) and needs no network. It reacts to "folder changed" and then queries the folder types. About 5 % of the requests change a folder, 10 % open the table field **Rechnungen (Lasttest)** on a contract. The load test creates this field itself the first time. People without a role don't see large invoices there and get the hint "You see n of m". Afterwards the load test removes the package again and reverts its changes.
- **`… + Anmeldeschutz`:** once per run the load test first fills the evidence journal of the current month with 1,800 failed sign-ins, close to the limit of 2,000. Then the people read as usual while 10 failed sign-ins run at the same time, half with a known and half with an unknown account. Each attempt comes from its own made-up address so that sign-in protection does not lock. It measures failed attempts per second, "open folder" of the others and lost evidence entries.
- **`… + Programme`** (programs)**:** the people read as usual. Alongside, 10 programs with an **API key** of their own ask for news every 5 seconds, all at the same moment – like a home automation system or a phone app with a fixed interval. It measures the people and the answers to the programs. Afterwards the load test removes the keys again.
- **`… + Ähnlichkeitssuche`** (similarity search)**:** the load test first fills the **search vectors** of the load test documents with made-up values (at most 10,000). The people read, and some of their requests search for similar documents; new vectors keep being added alongside. This needs no AI program, so its computing time is not part of the measurement. Afterwards the vectors disappear again.
- **`… + neue Post`** (new mail)**:** a made-up email with a PDF arrives every 10 seconds while the people read. It measures how long Ablago takes to read and **recognize** the email with its attachment, and whether the people notice.
- **`… + ohne Anmeldung`:** the people read as usual for at most 60 seconds. Alongside, two groups send 100 requests each at the same time **without sign-in** to addresses that query the database even without sign-in (sign-in page, sign-in, passkey, link from the email, retrieval, call from outside): one group from **one** IP range, one from **many**. It measures whether the signed-in people can keep working (no errors, no 503, p95 below 3 s), how long requests wait for a database connection and how Ablago answers the flood (429, 503). The target: for the people everything keeps working. The flood only goes to Ablago on your own computer or home network; if `--ziel` points elsewhere, the run is skipped.

**Targets per run:** every run has a target – 95 % of answers faster than:

| Targets (p95) | reading | + Speichern | + Pakete und Tabellen | + Anmeldeschutz | + Programme | + Ähnlichkeitssuche | + neue Post | + ohne Anmeldung | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `klein` | 0.3 s | 0.3 s | 0.4 s | 0.75 s | 0.4 s | 0.4 s | 0.4 s, recognized in 15 s | 3 s | none |
| `mittel` | 1 s | 1 s | 1 s | 1 s | 1 s | 1 s | 1 s, recognized in 30 s | 3 s | less than 0.1 % |
| `gross` | limit at least 200 at once | 6 s | 6 s | 4 s | 6 s | 6 s | 6 s, recognized in 120 s | 3 s | less than 1 % (at the limit the overload protection may kick in) |
| `extrem` | – | – | – | – | – | – | – | – | – |

With `gross` the further runs use as many simultaneous requests as the limit was – there even reading is close to 3 s, hence the higher values. With `+ Anmeldeschutz` in addition no evidence entries may be lost. With `+ Programme` the value also applies to the answers to the programs. “Recognized in” means: 95 % of the emails are recognized after this time. With `+ ohne Anmeldung` no request of a signed-in person may fail at any level. The targets of the first four columns come from the measurements so far on the maintainer's NAS and GitHub's computers: for `klein` and `mittel` the highest value times 2, for `gross` times 1.5, rounded up. A container with only 2 cores also meets them with `klein`. The three newer runs have the same targets as the runs next to them; they will be adjusted once measurements from several devices are available. The column **Goal** of the sequence on the load test page names the target value of every run and, at the end, whether it was met.

**Rare work is not included.** What only administrators do, and only now and then, such as the preview of several package updates, is not part of the load test. Instead there are fixed time budgets in the project's automatic checks: there the preview of 8 package updates has to be done in under 2 seconds.

**Target and CI limit:** the **target** is what the project promises. The weekly measurement on GitHub's computers additionally checks a **CI limit**: the first run there plus 20 % – for `klein` 0.3 s (like the target), for `mittel` first 2.86 s, since the speed-up 1 s like the target. The same rule applies to the runs with saving, with packages and tables, with sign-in protection and to the limit of `gross`; since the measurements on GitHub plus 20 % lie below the target there, the CI limit is the same as the target everywhere today (for the limit: at least 200). Only if it is missed does the run turn red; over time it only becomes stricter, until it reaches the target. The level `extrem` has neither a target nor a CI limit. A missed target means: the project has to make Ablago faster there – if the maintainer's NAS misses a target, an issue to speed it up is opened; the target is not relaxed. What GitHub's computers and reported devices manage is under [What Ablago copes with](verkraftet.md).

"Mixed as in everyday life" means: start page, lists, opening folders, searching, thumbnails and downloading documents. 25 simultaneous requests correspond to about 2–5 people clicking right now – one click triggers several requests.

**Accounts of their own:** like a real person, each simulated person signs in with an **account of its own** and has its own session. For this the load test creates 30 accounts with made-up names (*Person 01 (Lasttest)* … with addresses under `example.org`): two in three with the role *Steuern und Finanzen*, one in three without a role – with the same rights as before, so without additional refusals. If more people are active at the same time (from `mittel`), they share the accounts in turn. At the end the test signs the people out again. Queries for the measurements (Workbench), the export alongside and the tidying up still use the administration's own session in administration mode. Until then all people shared three accounts; simultaneous changes then waited for each other (for the same "own change" marker and the same session), which doesn't happen with real users. You recognise **results with accounts of their own** by the line *Personen: je Person ein eigenes Konto …* (people: an account of its own per person) in the result block; older ones aren't directly comparable, above all for *… + Speichern*.

## Prerequisites {#voraussetzungen}

- Ablago from version 0.144.0 for the way in the browser (from 0.132.0 the [way for advanced users](#fur-fortgeschrittene) works).
- Space for the test container: about 1 GB for `klein` and `mittel`, 3–5 GB for `gross`, for `extrem` about 3 GB (500,000 folders) or 5 GB (1 million), and enough memory (4 GB or more).
- Quiet on the device: if a NAS backup, a media server or downloads run alongside, you measure them too. Also pause your own Ablago meanwhile if nobody is working with it right now.

## Step by step – in the Docker interface and the browser {#schritt-fur-schritt-in-der-docker-oberflache-und-im-browser}

You need **no console, no folders and no commands** – only a new container with **one** environment variable.

1. **Create a container** – in your NAS's Docker interface (e.g. *Docker* on UGREEN, *Container Manager* on Synology, *Container Station* on QNAP) create a new container from the image:

    | Setting | Value |
    | --- | --- |
    | Image | `ghcr.io/motom001/dms-komplett:stabil` (Ablago and database in one container) |
    | Name | e.g. `dms-lasttest` |
    | Port | a free port of the NAS, e.g. `8099`, to port `3000` in the container |
    | Environment variable | `ABLAGO_LASTTEST` = `klein` (or `mittel`, `gross`, `alle`, `extrem` – see [The levels](#die-stufen)) |
    | Folders (volumes) | **none** |
    | Restart policy | off or "never" |

    Without connected folders everything runs inside the container and disappears with it – your folders on the NAS stay untouched.

2. **Open the page** – in the browser `http://<address of the NAS>:8099`, e.g. `http://nas.home.arpa:8099`. If the container is just starting, the address already shows the page “Ablago is starting …” with the step (with dms-komplett e.g. “Creating the database”) – it moves on to the load test page by itself. Instead of the sign-in you then see the page **Load test**. The heading names your choice, e.g. “Load test: all levels (small → medium → large)” or “Load test: small”. Below it is only the version of the running container (e.g. “Ablago 0.244.0” – so you can see that the right image is measuring; it is also in the result and stays on screen after shutting down). The order of the page stays the same from start to end, nothing jumps: first what is happening right now with the **estimated remaining time** for the whole run (at the end “The test is finished”), then the field for your device (step 3), then the place for the **result** (while the test runs: “The result appears here as soon as the test is finished”), then the **sequence** and finally **Measured right now**.

    Under **Sequence** every planned step and run is a row of a table from the start, per level in the order in which it runs, with a short sentence on what happens and what for. The first column shows the state: **done** with tick and duration, **running** with progress, **open** in grey. For runs it shows the number of simultaneous requests, the kind (reading, with saving, with packages, with failed sign-ins, with programs, with similarity search, with new mail, overload), the duration, requests per second, p50, p95, errors and the **goal**: first the target value, e.g. “p95 < 300 ms”, at the end also a green tick with **met** or a red cross with **missed**. Where there is no goal it says “measurement only”. With `alle` each level is a group of its own with a rough remaining time (“about 20–35 minutes left”); the running one is expanded. When a new level begins, the finished one collapses and the new one expands; whatever you expanded or collapsed yourself stays that way. The running run is shown only in its row: progress and “… left” in the duration column. With `gross` it is not known beforehand how many runs there will be: the next three are shown in grey, the rest in one row “runs until the limit is reached”. Once the limit is reached, the others are “not needed” – as are steps a run skips (e.g. setting up when the container is already set up). On the phone the table scrolls in its own frame.

    ![Load test page in the browser](bilder/lasttest-seite.png)

3. **Describe the device** – the field is near the top, right below the state of the test. Under **Describe your device** enter model and equipment, e.g. `UGREEN DXP4800 Plus, 16 GB RAM`. **No names, addresses or computer names** – the text is in the result you publish. What you type is in the result block immediately. Below it the **storage type** (HDD, SSD or NVMe): the test recognises it as far as that is possible from inside the container; otherwise you choose it – "don't know" works too. The test enters CPU model, cores and memory itself.

4. **Wait** – `klein` takes about 14–20 minutes, `mittel` 27–47 minutes (creating 50,000 folders), `gross` 44–82 minutes (creating 200,000 folders, then 2 minutes per step), `alle` correspondingly longer; this includes a good 2 minutes per level for the run with saving and a good 4 minutes for packages, tables and sign-in protection and a good 4 minutes for programs, similarity search and new mail, plus 1–3 minutes once to fill the evidence journal. `extrem` needs 1–2.5 hours on fast hardware with 500,000 folders and about twice as long with a million – on a small NAS clearly longer too. You can close the page and open it again later.

    If you leave it open in a background tab, you see the state **in the tab title**, such as “Load test · medium · 12 min left – Ablago”. At the end it says “✓ Load test finished” or “✗ Load test canceled”, and the icon in the tab carries a dot until you look at the page. With **Notify me when the test is finished** your browser tells you too. The button only appears if the browser allows notifications – over `http://` in the home network most don't offer that.

    From setup onwards – also while the load test folders are being created and while Ablago waits for full text and background work – the page shows under **Measured right now** what is going on in the container – without `top` and without the Docker log: the container's **CPU** and **memory** with a curve as under Workbench → System health → Load, as a third curve the **database connections** (in use as a percentage of those allowed, below it waiting queries and connections in use), **p95 of the last 10 seconds** (how fast Ablago is answering right now – the sequence shows p95 only once the run is finished), **What is using the CPU** (the same groups as in the result, see [CPU per group](#ergebnis-lesen)) and the **latest warnings and errors** from the log. Level and run are not repeated here; they are in the sequence. Before the first run **p95** shows “–”; CPU, memory, database connections and **What is using the CPU** are already there – so even with `extrem` you can see during the long preparation that something is happening. The values come from the same measurement the test takes every 2 seconds during the runs; the page doesn't poll anything extra and so doesn't distort the measurement. Between two runs the last values stay on screen.

    Further variables, only if you need them: `ABLAGO_LASTTEST_MAPPEN` = `1000000` measures `extrem` with a million instead of 500,000 folders; `ABLAGO_LASTTEST_JOURNAL` = a number fills the evidence journal before the run "+ Anmeldeschutz" with that many instead of 1,800 failed sign-ins; `ABLAGO_LASTTEST_SPEICHERN` = `nein` leaves out the runs with saving; `ABLAGO_LASTTEST_DAUER` changes the seconds per run (default 120).

5. **Copy the result** – once the test is done, **Load test result** shows one result: at the top the short block for the device report, below it the details (the whole report with all runs) for follow-up questions. At first only the lines up to “RAM …” are visible; **Show the whole result** expands the rest. **Copy** and **Download as file** always take everything – that suits a comment below your post. The button **Form “Load test result”** first copies only the short block up to and including the line with ```` ``` ```` before opening, because a field in the GitHub form holds at most 65,536 characters, and a whole run with `alle` has about 121,000. Below it the page then says “Block copied – paste it into the form”; in the form you paste it into the field **Ergebnisblock** (result block). If the result still says “bitte ergänzen” (please add) for device or storage, a sentence at the **Copy** button says so; **Go to the field** jumps to the field – you can copy anyway. Next to it are the links to the form and to the category [Load test results](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results). Copying also works over `http://` in the home network, where the browser otherwise blocks the clipboard. In load test mode the container's log no longer shows an error about the database without a volume, only the note “Load test: the database deliberately lives only inside the container”. How to read and report the result is described [below](#ergebnis-lesen).

    ![Load test page with the result to copy](bilder/lasttest-ergebnis.png)

6. **End the test** – **End test and shut down container**. Before that the page asks once more (**End and shut down**); if you haven't copied or downloaded the result yet, the question says so – then better **Cancel** first and copy it. Afterwards it says "Thank you for measuring with us!": the container shuts down, you can close the page; the result stays visible and copyable on the page. Started with `--rm`, the container is gone afterwards; otherwise delete it in the Docker interface and, if needed, the image too.

??? note "This is what the page looks like in dark mode and on the phone"
    ![Load test page, dark appearance](bilder/lasttest-seite-dunkel.png)

    ![Load test page on the phone](bilder/lasttest-handy.png)

### With one command in the console {#mit-einem-befehl-in-der-konsole}

The same in one line – `--rm` deletes the container as soon as you end the test on the page:

```sh
docker run -d --rm --name dms-lasttest -p 8099:3000 -e ABLAGO_LASTTEST=klein ghcr.io/motom001/dms-komplett:stabil
```

Then continue with step 2. You delete the image if needed with `docker image rm ghcr.io/motom001/dms-komplett:stabil`.

### Measuring a specific disk {#einen-bestimmten-datentrager-messen}

Without folders, everything is where Docker keeps its containers – on many NAS the system SSD or the first storage volume. If you want to measure another disk specifically (e.g. the hard disks instead of the system SSD), connect **an empty folder** on this disk to `/data` in the container – that is the only reason for a folder:

```sh
docker run -d --rm --name dms-lasttest -p 8099:3000 -e ABLAGO_LASTTEST=klein \
  -v /volume1/dms-lasttest:/data ghcr.io/motom001/dms-komplett:stabil
```

The test then recognises the storage type of this disk, and the result is additionally in this folder as a file under `ergebnis/`. Delete the folder after the test.

### Where else the result is {#wo-das-ergebnis-sonst-noch-steht}

If you closed the page before copying the result: it is also in the container's **logs** (in the Docker interface under *Log* or *Logs*) and as a file in the container under `/data/ergebnis/lasttest-<level>.md` – the same result as on the page (block at the top, report below), with device and storage as soon as you have entered them on the page. If the container restarts after ending (restart policy), it doesn't measure again but shows the result again.

## For advanced users {#fur-fortgeschrittene}

The load test is in the image as the command `dms-lasttest`. That way you measure without the page in the browser – for instance the variant with a separate database, with your own options or from another computer.

1. **Start a test installation** – with its own name, its own port and its own empty folders, e.g.:

    ```sh
    docker run -d --name dms-test -p 8099:3000 \
      -v /path/to/dms-test/files:/data/files \
      -v /path/to/dms-test/geheim:/data/geheim \
      -v /path/to/dms-test/sicherung:/data/sicherung \
      -v /path/to/dms-test/postgres:/data/postgres \
      -e ABLAGO_LASTTEST_DATEN=ja \
      ghcr.io/motom001/dms-komplett:stabil
    ```

    `ABLAGO_LASTTEST_DATEN=ja` switches on the generators for load test folders; without the variable they only exist in the way via the browser (`ABLAGO_LASTTEST`). If you want to measure the variant with a separate database, take your template (Compose file) as a project of its own, e.g. `dms-test`, with other folders and another port – the way in the browser with `ABLAGO_LASTTEST` also works there. Don't set it up – the load test does that.

2. **Start a level** – in the test container, i.e. on the same device:

    ```sh
    docker exec -it dms-test dms-lasttest klein --geraet "Model of your device" --speicher SSD
    ```

    Instead of `klein`, `mittel`, `gross`, `alle` (the three one after another) or `extrem` work (with `--mappen 1000000` a million instead of 500,000 folders). At the first start the load test sets up the fresh Ablago itself; it reads the setup code from the folder `geheim`. If folders are missing for a larger level, it adds the load test folders and waits until Ablago has finished its background work. `dms-lasttest --pruefen` only checks whether the load test would be allowed to run here and creates nothing.

3. **Read the result** – at the end there is a report and below it the block **Load test result**.

4. **Clean up:** stop and delete the test container (`docker rm -f dms-test`), delete the test installation's folders.

Options: `--geraet "…"` and `--speicher HDD|SSD|NVMe` enter device and storage into the result block (otherwise it says "please add"). `--dauer <seconds>` changes the measuring time of `klein` and `mittel` (default 120; in the way via the browser with the variable `ABLAGO_LASTTEST_DAUER`). `--start`, `--schritt` and `--schritt-dauer` change the ramp of `gross` (default: 5 and 10, then from 25 in steps of 25, 120 seconds each; with `--start` it begins exactly there), `--bis <n>` limits it. `--ohne-speichern` leaves out the runs with saving. `--ohne-zusatz` leaves out the runs with all further loads (packages, sign-in protection, programs, similarity search, new mail, without sign-in), `--journal <n>` fills the evidence journal with n instead of 1,800 failed sign-ins. `--bericht <file>` saves the report.

Running the load test on another computer against the test installation also works (`--ziel http://…:8099`); then the CPU model is missing in the result, and the network is measured too.

### With a separate database (Compose) {#mit-getrennter-datenbank-compose}

In load test mode with `dms-komplett`, Ablago, PostgreSQL and the load generator run in the same container and share cores and memory – so the limit measured is not purely the limit of the device. With a separate database, PostgreSQL runs in a container of its own (on the same device). An example as a project of its own, e.g. `dms-test` – with its own port and **a volume for `/data`** and one for the database:

```yaml
# Load test with a separate database – only as a test project of its own, never next to your real Library.
services:
  db:
    image: postgres:18
    restart: unless-stopped
    # #894: counts the most expensive queries for the load test (dms-komplett loads it by itself).
    command: postgres -c shared_preload_libraries=pg_stat_statements
    environment:
      POSTGRES_DB: dms
      POSTGRES_USER: dms
      POSTGRES_PASSWORD: lasttest
      # Database in the volume below: otherwise postgres:18 stores it under /var/lib/postgresql/18/docker.
      PGDATA: /var/lib/postgresql/data
    volumes:
      - lasttest-postgres:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U dms -d dms"]
      interval: 5s
      retries: 10

  app:
    image: ghcr.io/motom001/dms:stabil
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
    environment:
      ABLAGO_DATABASE_URL: postgres://dms:lasttest@db:5432/dms
      ABLAGO_LASTTEST: klein
    volumes:
      # Documents, keys, result – belongs to the database above and must stay or go together with it.
      - lasttest-data:/data
    ports:
      - "8099:3000"

volumes:
  lasttest-postgres:
  lasttest-data:
```

Start with `docker compose up -d`, then continue with step 2 above (page in the browser). `restart: unless-stopped` restarts Ablago after a crash; after **End test and shut down container** the container also restarts and shows the result again. Clean up with `docker compose down -v` – that also deletes both volumes.

!!! warning "Database and files belong together"
    With the volumes, the database **and** the documents are kept between two runs; the next run reuses the load test folders. If you leave out the volumes, **both** containers have to be recreated before every run – `docker compose down`, then `docker compose up -d`. If only the `app` container is recreated, the database stays but the documents' files are missing. Ablago keeps running (the affected documents answer with “The file for this document is missing”), but the measurement counts errors instead of load. The load test checks this at the start and warns with “Documents without a file: n – is `/data` mounted as a volume?”.

## Load test data {#lasttest-daten}

The load test creates its load test folders itself; the workbench no longer has a page for them. To try Ablago out with consistent documents, use the [demo data](demodaten.md).

The generators behind it exist only in load test mode, that is with `ABLAGO_LASTTEST` or `ABLAGO_LASTTEST_DATEN=ja`. Otherwise the endpoints answer "not found":

| Endpoint | What |
| --- | --- |
| `POST /api/werkbank/demo` | creates up to 50,000 load test folders per run, with documents if wanted; a seed (`startwert`) makes the run repeatable |
| `POST /api/werkbank/demo/abschaetzung` | estimates folders, documents, size and free space beforehand |
| `GET /api/werkbank/demo` | counts the load test folders per folder type |
| `DELETE /api/werkbank/demo` | removes all load test folders with their documents, at once and without the bin |
| `POST /api/werkbank/demo/vektoren` | fills the search vectors of up to 10,000 documents with made-up values |
| `PUT /api/werkbank/demo/vektoren/<document>` | sets the search vector of one document |
| `DELETE /api/werkbank/demo/vektoren` | removes all search vectors; Ablago computes them again when needed |
| `POST /api/beispiele` | creates the example folder types *Contract partner*, *Contract*, *Invoice* and *Payment* in an empty archive |

Load test folders are marked, trigger no events for packages and are not in the deletion log. The system folder types *User*, *Role* and *Post* get none. They can always be removed, also without load test mode.

## Reading the result {#ergebnis-lesen}

- **p50, p95, p99:** half, 95 % or 99 % of the answers came faster than this value. p95 is the most important: it shows what it feels like when things are sluggish.
- **Error rate:** share of requests with a server error or no answer at all. Rejected requests ("very busy right now", 503) count separately. They no longer appear in the log as errors but as a **notice** from the overload protection – at most one line per minute with the number of rejections; they are intended.
- **Target met / missed** (every run except with `extrem`): whether your device manages the targets of the table above. Missed doesn't mean broken – Ablago is then slower with so many simultaneous requests than the project aims for. The report also names the project's **CI limit** (e.g. "target p95 < 1000 ms, CI limit 1000 ms"); it applies to the measurement on GitHub's computers, not to your device. Especially if your device misses the target, your report in the category [Load test results](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results) helps.
- **Limit** (`gross`, `extrem`): this many simultaneous requests the device still manages with 95 % of answers below 3 s, plus the requests per second. Below that it says why the next step was too much, and how fast Ablago recovered after 1000 simultaneous requests. In load test mode, Ablago, PostgreSQL and the load generator that sends the requests run in the same container and share its cores and memory – the limit is the limit of this set-up, not of the device alone.
- **… + Speichern:** the same load with about 10 % writing requests – p50, p95, p99 and error rate as in the line above, behind it in brackets p50 and p95 of the writing requests only. The distance to the line above shows how much saving slows down the others' reading. The line *With saving: memory …* only applies to these runs; *Ablago memory at most* counts, as before, only the runs without saving.
- **… + Pakete und Tabellen:** p50, p95, p99 and error rate as above, behind it in brackets p50 and p95 of the table field and how many pages of the table had the hint "n of m". Indented below, **Paketaufrufe** (package calls): how often Ablago called the package, how long a call took (p50, p95), how many failed, and how many **entries in the package history** were created.
- **… + Anmeldeschutz:** failed attempts per second with p50 and p95, how many with a known and unknown account, the p95 of "open folder" of the other people during that time and the **lost evidence entries**. These are failed sign-ins the evidence journal could not record; the right value is 0. Behind it: how fast filling the journal ran beforehand.
- **… + Programme:** p50, p95, p99 and error rate of the people, then p50 and p95 of the answers to the programs.
- **… + Ähnlichkeitssuche:** as above, then p50 and p95 of the similarity searches and how many documents had a search vector.
- **… + neue Post:** as above, then how many emails arrived and after how many seconds 95 % of them were recognized.
- **… + ohne Anmeldung:** p50 and p95 of the people, errors and 503, how long requests waited for a database connection, and for each flood group the number of requests with the answers (e.g. "200 × 812, 503 × 3100"). At the end it says "Personen arbeitsfähig" (people can keep working) or "Personen nicht arbeitsfähig".
- **extrem load test data:** how long creating the load test folders took, how long Ablago had to work in the background afterwards and how large database and documents are.
- **Ablago memory at most:** this much Ablago's processes occupied together. The project's requirement of **at most 1.5 GB** (1,536 MB; at every stage, before only at `gross`) applies **per process**: with several processes the test checks each one on its own; the line *Arbeitsspeicher je Prozess höchstens* (memory per process at most) names the highest process and the limit for all together (processes × 1,536 MB). For `gross` the report shows both as *Arbeitsspeicher (Pflicht)* (memory, requirement). Until then the report compared the sum with 1,536 MB and wrongly reported "verfehlt" (missed) with two processes. This number only depends on Ablago, not on how much the device has left for database and caches.
- **Container memory at most:** this much the **whole container** needed – this number matches what your NAS's Docker interface shows. It is usually clearly higher than "Ablago at most": with `dms-komplett`, PostgreSQL runs in the same container and keeps data in memory (in brackets as *PostgreSQL*), and the operating system includes the **file cache**, which it releases again immediately when needed. *Programs* is the part that is really occupied. Node.js only returns memory late after the load, which is why the NAS's display stays high for a while after the test too. If the value can't be read in the container, it says "not available".
- **Event loop p99** (how long requests had to wait at most because the server was computing) shows, together with the memory, where it gets tight. Notes on the settings for this are under [System health → Settings and bottlenecks](speicherplatz.md#einstellungen-und-engpasse).
- **Engpass …** (bottleneck, indented under a level; for `gross`, for the step at the limit): where things got stuck in this run, across all of Ablago's processes. *Warten auf DB-Verbindung* (waiting for a DB connection) – how long queries waited for a free database connection (p95 as the upper bound of a class, e.g. "≤ 20 ms", and the longest value). *Verbindungen belegt bis … von …* (connections in use) – how many were working at the same time, in brackets how many queries were waiting at most. *Sperren* (locks) – how many database sessions were waiting for a lock at the same time and how long the longest one did (samples every 2 seconds). *CPU* – computing time of PostgreSQL (only if it runs in the same container), Ablago and the whole container over the run, in per cent of **one** core (200 % = two cores fully used). *Neustarts von Prozessen* (restarts of processes) – how often a process crashed and restarted, with number and code or signal (SIGKILL usually means the kernel ended it because of too little memory). *Speicher je Prozess* (memory per process) – at most, per process (*Hauptprozess* – main process – only distributes, then *Prozess 1:*, *Prozess 2:* …), in brackets the share of Node.js's heap (*Halde*), e.g. "Hauptprozess 32 MB, Prozess 1: 1588 MB (Halde 977), Prozess 2: 862 MB (Halde 370)". If there were errors, a line **Fehler …** (errors) below names their kind: status (e.g. 500, 502), broken connections (e.g. ECONNRESET) and requests without an answer; for `gross` also for the step at which it stopped (*Engpass … (Abbruch)*). If waiting for connections is high while PostgreSQL's CPU isn't full, connections are missing; if the CPU is full, more connections or processes don't help.
- **Teuerste Abfragen …** (most expensive queries, indented under a level; for `gross`, for the step at the limit): the three database queries that together needed the most computing time in this run – for each its share of the computing time of all queries, how often it ran and how long on average (*Ø*), followed by its beginning. The report lists the **ten most expensive** for each run as a table: total time (*Gesamt*), count (*Anzahl*), average (*Mittel*), rows (*Zeilen*) and share (*Anteil*). The values come from PostgreSQL's extension `pg_stat_statements`; the load test resets them before each run. Queries only appear **normalised** – instead of values there is `$1`, `$2` …, strings are replaced by `'…'` – and shortened to 120 characters; so no content from your Library appears there. If a query with a small average is at the top, it runs very often; if the average is high, the query itself is slow.
  - `dms-komplett` loads `pg_stat_statements` at start (also with an existing database) and creates the extension.
  - **Database in a container of its own:** without the module the line reads `Teuerste Abfragen: – (pg_stat_statements nicht geladen, so einschalten: …)` (not loaded, switch it on like this); the load test still runs. Switch it on with `command: postgres -c shared_preload_libraries=pg_stat_statements` on the database service (as in the example above), then recreate the database container. Ablago creates the extension itself at the next load test if the role is allowed to (otherwise as superuser in Ablago's database: `CREATE EXTENSION pg_stat_statements;`).
  - **Cost:** with the module loaded, PostgreSQL counts every query – this costs little (usually 1–2 % computing time, a few MB of shared memory for up to 5000 queries). Ablago only reads and resets the values in the load test or when people with the *System status* administration right ask for them, never during normal operation. If you don't want it, leave out `command:` or remove it again after the load test.
- **CPU je Gruppe …** (CPU per group, indented under a level, for the same run as *Teuerste Abfragen*): who uses the computing time in the container – like `top`, but by group and over the whole run, in per cent of **one** core, followed by the memory at most (RSS; shared memory counts more than once). The groups: *Ablago Hauptprozess* (main process) and *Ablago Prozess 1, 2 …* (each Ablago process on its own), *Lastgenerator* (load generator – the test script sending the requests, in load test mode inside the same container), *PostgreSQL* (all database processes together, in brackets how many; only if it runs in the same container – otherwise the line says "im eigenen Container – nicht messbar", in its own container – cannot be measured), *Texterkennung* (text recognition: tesseract, ocrmypdf), *Seiten-/Vorschaubilder* (page and preview images: pdftoppm, qpdf, gs …) and *andere Programme* (other programs: everything else, including short-lived programs that start and end between two polls). It is read from `/proc` inside the container, on Linux only; elsewhere it says "nicht verfügbar" (not available). The report lists the groups for each run as a table. If the load generator itself needs a lot, it shares the cores with Ablago – the limit is then partly its own. If *PostgreSQL* is close to the number of cores × 100 %, more Ablago processes don't help.
- **Protokoll: …** (log, one line at the end): warnings and errors Ablago wrote to its log during the run – from all processes, identical messages counted together, the three most frequent with count, level (*Warnung* – warning, *Fehler* – error), module and text; if there were none, it says "keine Warnungen und Fehler" (no warnings or errors). If a process crashed, *Neustarts:* (restarts) follows with number and reason – code or signal and, if the process could still report it, the kind of exception (e.g. "Prozess 2 Code 1, TypeError"). The report lists the **20 most frequent** as a table with first occurrence and run, plus all crashes and restarts. **No internals:** only the message text is counted, without its details – Ablago replaces paths, addresses, e-mail addresses, checksums, ids, numbers and anything in quotation marks (e.g. `Datei fehlt: <Pfad>`); names and folder contents don't appear. Of an exception only its kind remains (e.g. `Error ENOENT`), not its message. For **Lange Anfrage** (long request) and **Langer Datenbankzugriff** (long database access) the duration stays: summarised with the highest and average duration, e.g. "31× Warnung [datenbank] Lange Anfrage: GET /api/mappen/:id dauerte bis 1.240 ms (Ø 610 ms)" – instead of the path with ids you see the method and route pattern. The highest duration counts since Ablago started, the average for the run. Ablago writes these two as **one line per minute and kind** (count, highest and average duration) instead of each one on its own – under load the writing itself cost time. They are counted just the same; a message may appear up to a minute later and counts for the run in which it first occurred. Anything only the test's measuring session triggers in administration mode (e.g. "Im Verwaltungsmodus: fremde Mappe" – another person's folder in administration mode) is not counted in load test mode – it's still in the container's log. What exactly happened is still in the container's log.

## Reporting the result {#ergebnis-zuruckmelden}

The block **Load test result** contains **no personal data** and **no addresses, computer or household names** – only Ablago version, image, where the database runs, device (what you write into the device field), CPU, cores, memory, kind of storage, number of folders and documents, per level p50/p95/p99 and error rate (without and with saving), the limit, the peak memory, the event loop and for each run the bottleneck (connections, locks, computing time, memory per process) and per level the three most expensive queries (normalised only, without values), the computing time per group and the most frequent warnings and errors from the log (kind and text only, without details). It is at the top of the result; **Copy** on the page takes it together with the report below. Paste both unchanged into the form [Load test result](https://github.com/motom001/dms/discussions/new?category=messergebnisse-load-test-results) on GitHub or as a comment into the category [Load test results](https://github.com/motom001/dms/discussions/categories/messergebnisse-load-test-results), where all measurements come together. If that is too long for GitHub (a post has at most 65,536 characters, a whole run with `alle` often more), paste only the block at the top – up to and including the line with ```` ``` ```` – and keep the downloaded file for questions. The report also contains no names, addresses or computer names. The contribution is public; everything is voluntary – Ablago itself reports nothing.
