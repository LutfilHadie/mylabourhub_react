# MyLabourHub user guide

*A guide to the public portal and the Data Analysis module. Last reviewed December 2026.*

## Who this guide is for

MyLabourHub has two halves, and which one you need depends on whether you are reading statistics or producing them.

**Part 1 is the public website.** Anyone can use it, with no account. It is where you find a publication, read the latest labour indicators, check when the next release is due, and look up what a term means. If you came here to download a report or see a figure, Part 1 is all you need.

**Part 2 is the Data Analysis module** (*Modul Analisis Data*). It sits behind the admin login and is for DOSM staff who analyse data rather than read it: load a dataset, cross-tabulate it, chart it, query it in SQL, Python, R or SAS, and assemble the result into a report you can export as Word or PDF.

The interface is in Bahasa Melayu, with an English switch on the public site. This guide is in English and quotes the on-screen labels in Malay exactly as they appear, so **Simpan Set Data** below is the button you will be looking for on screen.

One thing worth knowing before you start Part 2: everything you do in the Data Analysis module runs **inside your own browser**. Your dataset is downloaded to your machine and the calculations happen there. Nothing you type into the query console is sent to the server, and no data leaves DOSM.

# Part 1 — Using the MyLabourHub website

## Getting around

Everything on the public site hangs off six menus in the blue bar at the top. Hover or tap one to open it.

| Menu | What is under it |
| --- | --- |
| **Laman Utama** | The home page — headline indicators and the newest publications |
| **Mengenai Kami** | What MyLabourHub is and who maintains it |
| **Modul Interaktif** | Visualisasi, Eksplorasi Statistik, Dashboard OGA, MyStudentHub |
| **Penerbitan** | Penerbitan DOSM, Nota Teknikal, Piawaian & Klasifikasi, Kertas Kajian, Newsletter, Infografik |
| **Komunikasi** | Kenyataan Media, Liputan Media, Hubungi Kami & Maklum Balas, KAYRA-GPT |
| **Komuniti** | Community links and related sites |

Three controls sit to the right of the menus:

1. **BM | EN** switches the language. It changes the interface labels and, where a publication has both, its title. The switch stays set as you move between pages.
2. **The magnifier** opens site search, for when you would rather type than browse.
3. **Log Masuk** is the staff login. You only need it for Part 2 of this guide; everything in Part 1 works signed out.

At the very bottom of every page sit **HUBUNGI KAMI**, **MAKLUM BALAS**, **SOALAN LAZIM**, **PENAFIAN**, **DASAR PRIVASI** and **PETA LAMAN** — contact, feedback, FAQ, disclaimer, privacy policy and a site map. If a menu is not showing you what you expect, PETA LAMAN lists every page in one place.

## Reading the home page

The band headed **INDIKATOR UTAMA** carries the headline labour figures, six at a time, with arrows at either end to scroll through the rest. Each card gives you four things: the indicator name with its unit, the figure, the release it comes from (**Keluaran: April 2026**), and how it moved since the previous release.

The indicators run well past the first six — labour force, employed, unemployed, outside the labour force, participation rate, unemployment rate, employment-to-population ratio, jobs, filled jobs, vacancies, jobs created, labour productivity per hour and per worker, formal workers, and median monthly wage.

**The arrow and the colour say different things.** The arrow is direction only: ▲ up, ▼ down, ▬ unchanged. The colour says whether that direction is good news for that particular indicator, which is not always up:

| Indicator | Favourable direction | So a ▲ shows as |
| --- | --- | --- |
| Penganggur, Kadar Pengangguran | Down | A concern |
| Luar Tenaga Buruh, Kekosongan | Neither — genuinely ambiguous | Uncoloured |
| Everything else | Up | Good |

This matters when you are scanning quickly. Unemployment rising by 0.65% carries an upward arrow, but it is not an improvement, and the card is coloured accordingly. The two indicators left uncoloured are deliberate: people outside the labour force and unfilled vacancies can move either way for good or bad reasons, so the site does not pretend otherwise.

Below the indicators, **Kenali MyLabourHub** introduces the portal, **APLIKASI PERKHIDMATAN** links the service applications, and **Penerbitan Terkini** lists the most recent publications — usually the quickest route to whatever was released this month.

## Finding a publication

Start from **Penerbitan** in the top menu and pick the kind of document you want. Each category is its own page with its own filters.

| Category | What it holds |
| --- | --- |
| **Penerbitan DOSM** | The main statistical reports and releases |
| **Infografik** | One-page visual summaries |
| **Newsletter** | Periodic newsletters |
| **Nota Teknikal** | Technical notes, and the terms and concepts glossary |
| **Piawaian & Klasifikasi** | Classification standards |
| **Kertas Kajian** | Research and working papers |

### Narrowing the list

Every category page opens with a **TAPIS HASIL** panel — filter the results. It has four controls, and they combine:

1. **Carian** — free text, matched against the title. You do not need to click into it first: **press `/` anywhere on the page** and the cursor jumps straight to the search box.
2. **Tahun** — the reference year.
3. **Suku Tahun** or **Bulan** — quarter or month, depending on how often that series is published.
4. **Tema** — the subject theme, such as *Penawaran Buruh* or *Kos Buruh*.

Set to **Semua** (All), a filter is off. The count above the results tells you where you stand — *Memaparkan 1 - 15 daripada 163 rekod* means 163 records matched and you are looking at the first fifteen.

### Opening a record

Each row carries the publication title, a **Hits** count showing how many times it has been opened, and a **Papar** button that opens it. Below the list, « ‹ 1 2 3 4 5 › » moves between pages.

The breadcrumb at the top of the page — *PENERBITAN > PENERBITAN DOSM > PENAWARAN BURUH* — is clickable at every level, so you can step back up to the whole category without losing your place in the menu.

If nothing matches, the **PERMINTAAN DATA** box at the foot of the page points you to **eStatistik**, where you can request data that is not published here.

## The interactive modules

**Modul Interaktif** holds the dashboards you explore on screen rather than download. Each one opens as a tile page: you pick a theme, and the dashboard loads in place.

### Visualisasi

Nine themes, each showing its latest release date on the tile: *Penawaran Buruh*, *Permintaan Buruh*, *Produktiviti Buruh*, *Siswazah*, *Sektor Informal*, *Kos Buruh*, *PMKS*, *SDG* and *Edisi Khas*.

Pick one and the interactive dashboard opens. These are live dashboards, not pictures — you can filter, change the slicers and hover a bar to read its value. They honour the **BM | EN** switch, so set the language before you open one and you get that version.

### Eksplorasi Statistik

The same idea with seven themes, built for working through a subject rather than reading a prepared view: *Penawaran Buruh*, *Permintaan Buruh*, *Produktiviti Buruh*, *Siswazah*, *Sektor Informal*, *Kos Buruh* and *PMKS*.

Use Visualisasi when you want the story a theme tells; use Eksplorasi when you want to dig into a particular cut of it.

### Dashboard OGA and MyStudentHub

Two further entries in the same menu. **Dashboard OGA** presents the Other Government Agencies view, and **MyStudentHub** links to the student-facing portal.

> A dashboard needs a moment to load the first time, and it is doing real work in your browser while it does. If a tile looks blank, give it a few seconds before reloading.

## Knowing when the next release is due

**Kalendar Penerbitan** answers one question: what comes out, and when. Use it to plan around a release rather than checking the site each morning.

The page opens on the current month. The controls are few:

- **‹ and ›** step back and forward a month.
- **Hari Ini** jumps straight back to today, wherever you have wandered to.
- **Cari di sini** searches the entries.

The grid runs **AHAD** to **SABTU** — Sunday to Saturday. A release appears on its date, by name, so *Statistik Tenaga Buruh, Oktober 2026* sitting on the 11th means it is published that day.

Above the grid is a row of coloured theme chips — *penawaran-buruh*, *permintaan-buruh*, *produktiviti-buruh*, *lmr*, *ews*, *gaji-upah*, *sektor-informal* and *siswazah*. Each entry in the calendar carries the colour of its theme, so you can pick out the series you care about without reading every title.

Under the grid, **Akan Datang** lists what is still to come in the month you are viewing. When it reads *Tiada penerbitan bulan ini*, nothing further is scheduled for that month — which is an answer, not an error.

## Looking up what a term or a figure means

Two pages exist for the moment when a number is clear but its meaning is not.

### Terma & Konsep — the glossary

Under **Penerbitan > Nota Teknikal**, this is the official definition of every term DOSM uses in these statistics. It matters more than it sounds: *penduduk bekerja* and *tenaga buruh* are not interchangeable, and the definitions here are the ones the figures were compiled against.

The page gives you two ways in:

- **Carian** — type part of a term.
- **The A–Z strip** — jump to a letter, or **SEMUA** for the full list.

Results come as a two-column table, **Terma** and **Definisi**, with the full definition rather than a summary. Definitions are long because they are precise — the entry for *aktiviti hartanah* spells out exactly which activities count and which do not.

### Metadata — what each dataset contains

The **Metadata** page lists the indicators and tells you, for each one, what you can actually break it down by.

| Column | What it tells you |
| --- | --- |
| **ID** | Which group the entry belongs to, e.g. *Indikator* |
| **NAMA DI DATASET** | The name as it appears in the data |
| **JENIS DATA** | *Number*, *Percentage*, and so on |
| **KETERANGAN DATA** | The dimensions available for that indicator |

That last column is the one to read before you plan an analysis. *Tenaga Buruh*, for instance, is available by sex, citizenship, age group, ethnic group, educational attainment, highest certificate and strata — but *Nisbah Guna Tenaga kepada Penduduk* is available by sex, citizenship, age group, ethnic group and strata only. Checking here first saves you looking for a cut that was never published.

**DOWNLOAD CSV** at the top of the page gives you the whole metadata table as a file.

## Media coverage and getting in touch

The **Komunikasi** menu holds everything said about these statistics, by DOSM and by others.

- **Kenyataan Media** — DOSM's own press statements, the official wording that accompanies a release.
- **Liputan Media** — how the press reported it. Entries link out to the original article, and **Keratan Akhbar** holds scanned newspaper cuttings.
- **KAYRA-GPT** — the assistant, for asking questions in plain language.

Use Kenyataan Media when you need the official line to quote; use Liputan Media when you need to know how a figure was received.

### Contact and feedback

**Hubungi Kami & Maklum Balas** carries the contact form, and the same details sit in the footer of every page:

- **mylabourhub@dosm.gov.my**
- **03 8885 7000**
- **data.mbls@dosm.gov.my** for data enquiries

The footer also links **SOALAN LAZIM** (frequently asked questions), **PENAFIAN** (disclaimer) and **DASAR PRIVASI** (privacy policy). It is worth reading the FAQ before writing in — the most common questions about revisions and reference periods are answered there.

> Feedback submissions are rate-limited to guard against automated abuse. If you send several in quick succession you will be asked to wait before the next one; a single considered message always goes through.

# Part 2 — Using the Data Analysis module

## How the module fits together

**Modul Analisis Data** is reached from the admin sidebar after you sign in at **Log Masuk**. It is for DOSM staff with an admin account; it is not part of the public site.

```mermaid
flowchart LR
    U["Muat Naik Set Data"] --> D["Set Data"]
    P["Import Jadual Portal"] --> D
    D --> T["Tabulasi Silang"]
    D --> V["Visualisasi"]
    D --> K["Konsol Kueri"]
    T --> L["Laporan"]
    V --> L
    K --> L
    L --> E["Word / PDF"]
    T -. "Simpan set data" .-> D
    K -. "Simpan set data" .-> D
```

*Every analysis starts with a dataset and ends in a report. The three tools in the middle can be used in any order.*

The shape is worth holding in mind before you start. There are two ways to get data in and only one destination, but the three tools in between are not a sequence — use whichever suits the question, in any order, or just one of them.

The loop back matters too: a cross-tab or a query result can be saved as a **new dataset** and analysed in turn, which is how you build a summary and then work on the summary.

**Everything happens in your browser.** The dataset is downloaded to your machine and every calculation — SQL, Python, R, SAS, every chart — runs there. No code you write is sent to the server, and no data goes to any outside party. The one exception is the AI narrative in Step 6, which sends only the findings you have already put in the report, never the dataset; it is clearly marked where it applies.

## Step 1 — Getting data in

Nothing works until there is a dataset, so this is always where you start. There are two routes, and the two buttons at the top right of **Set Data** are both of them.

### Route A — Muat Naik Set Data (upload a file)

Click **Muat Naik Set Data**, then either drag a file onto the drop area or click it to browse.

**Accepted formats:** CSV, TSV, Excel (`.xlsx`), JSON and Parquet. Anything else is refused with *Format tidak disokong*. The size ceiling is shown on the drop area itself — **200 MB** unless your administrator has changed it — and a file over it is refused with *Fail melebihi had*.

The file is read **in your browser**, immediately, before anything is saved. You then see what was found: *3,482 baris, 14 lajur*, a chip per column with its detected data type, and a live preview of the first rows.

**If it is an Excel file**, two extra controls appear, and both re-read the file as you change them:

- **Helaian Excel** — which sheet to use. The first is chosen for you.
- **Baris pengepala** — which row holds the column names. The default is 1; set it to 3 if your sheet has two title rows above the headers.

**Check the preview before you save.** This is the moment to catch a wrong sheet or a header row that pulled in the title instead of the column names — the column chips will show everything as text if the header row is wrong. **Pilih fail lain** swaps the file without closing the dialogue.

Then fill in four fields:

| Field | What to put |
| --- | --- |
| **Nama set data** *(required)* | A readable name. Defaults to the filename. |
| **Nama jadual** | The table name you will type in SQL, Python, R and SAS. Leave it blank and one is generated from the name. |
| **Keterangan / sumber data** | Where the data came from, e.g. *Survei Tenaga Buruh 2025, Jadual 3.1*. Worth filling in — it is what tells a colleague months later what this actually is. |
| **Akses** | **Peribadi** (only you and Superadmin) or **Dikongsi** (all admins can see it). Defaults to Peribadi. |

**Simpan Set Data** saves it and takes you to its profile page.

### Route B — Import Jadual Portal (bring in a portal table)

**Import Jadual Portal** takes a read-only copy of one of the portal's own database tables — the publications, media and terms tables that run the website — and saves it as a dataset.

The tables are listed by group with their row counts; click one and it imports. Nothing you do to the copy can affect the live portal.

> The user and session tables are not on the list and cannot be imported. This is enforced on the server against a fixed list, not merely hidden in the interface, so staff accounts and the audit log can never be pulled into an analysis.

## Step 2 — Read the profile before you analyse

Saving a dataset drops you on its profile page. It is tempting to skip straight to the charts; five minutes here will save you explaining a wrong figure later.

The page has four parts.

**Maklumat Set Data** gives you the essentials in a strip: **Nama jadual** (the name you type in queries), **Baris**, **Lajur**, **Saiz**, **Pemilik**, **Dikemaskini** and **Akses**.

**Penemuan Automatik** is the module reading the dataset for you and saying what stands out — before you have asked anything.

**Profil Lajur** is the part that earns its keep. One row per column:

| Column | Why it matters |
| --- | --- |
| **Lajur**, **Jenis** | Name and detected type. A number column typed as text will not aggregate — catch it here. |
| **Unik (anggaran)** | Distinct values. A "state" column with 200 of them is not states. |
| **% Hilang** | Missing values, with a bar. **Read this column first.** An average over a column that is 40% empty is an average of the 60% that is there. |
| **Min, Q1, Median, Purata, Q3, Maks** | The distribution. If Purata sits far from Median, the column is skewed and the mean will mislead. |
| **Sisihan Piawai** | Standard deviation. |

**Pratonton Data** shows the first 500 rows, for when you simply want to see what the records look like.

### Exporting and editing

**CSV** and **Excel** download the whole dataset. **Profil ke Laporan** sends the findings and the column profile into a report in one click — a tidy way to document what you were working from.

If you own the dataset, **Edit** lets you change the name, table name, description and access.

> Changing the table name breaks saved queries and code that refer to the old one. The dialogue warns you; the queries will not update themselves.

The three buttons at the top right — **Tabulasi**, **Carta**, **Kueri** — carry this dataset straight into the next three steps, already selected.

## Step 3 — Cross-tabulation

**Tabulasi Silang** builds a pivot table: pick what goes down the side, what goes across the top, and what gets counted. If you have used a pivot table in Excel, this will feel familiar — with one important difference noted at the end.

### Building the table

Choose a dataset in **Set Data** on the left. Its columns appear underneath, and there are two ways to place one:

- **Drag it** onto one of the three boxes, or
- **Click it** — a text column goes to **Baris**, a number column goes to **Nilai**.

The three boxes:

| Box | Takes | Notes |
| --- | --- | --- |
| **Baris** | The dimensions down the side | As many as you like; they nest |
| **Lajur** | The dimension across the top | One only |
| **Nilai** | What to measure | Leave it empty and you get a record count |

The table recalculates as you change it — there is no "run" button. Each measure in **Nilai** carries its own aggregation, which you change on the pill itself: **Jumlah** (sum), **Purata** (average), **Bilangan** (count) or **Bilangan Unik** (distinct count).

### Shaping the result

Four controls sit under the boxes:

1. **Tunjuk jumlah** — show or hide row and column totals.
2. **Paparan** — **Nilai** for the figures themselves, or percentages: **% baris**, **% lajur**, **% jumlah besar**. Row percentages answer "of this group, what share"; column percentages answer "of this category, which groups".
3. **Susun** — **Label (A–Z)**, **Nilai menurun** or **Nilai menaik**.
4. **Penapis** — opens the filter editor; the heading shows how many are active, so a filter can never be quietly on.

**Set semula** clears everything back to an empty table.

### The thing Excel gets wrong

**Totals are computed, not added up.** When your measure is an average or a median, the total row is the average of the underlying records — not the average of the averages above it, which is a different and usually wrong number. The same holds for medians, which cannot be summed at all. You do not have to do anything to get this; it is simply how the totals are calculated.

### Getting the result out

Once a table is on screen, the buttons above it do the rest:

- **SQL** shows the query that produced it — useful for checking the logic, or as a starting point in the query console.
- **CSV** and **Excel** download it.
- **Simpan set data** saves the result as a new dataset, so you can analyse your own summary.
- **Carta** carries this exact arrangement into the chart builder, already set up.
- **Ke Laporan** sends the table, and any findings, into a report.

**Penemuan Automatik** appears below when the table has a single row dimension — the module stating in words what the table shows.

> *Terlalu banyak nilai lajur* means your column dimension has too many distinct values to display. Filter it, or move that column to **Baris**, where there is no such limit.

## Step 4 — Building a chart

**Visualisasi** works like the cross-tab page: dataset on the left, drop zones in the middle, live preview below. The difference is that you pick a chart type first, **and the drop zones change to match it**. If the boxes are not what you expected, you have probably chosen a different type than you meant to.

### The sixteen types

| Type | Malay label | Use it for |
| --- | --- | --- |
| Bar, Horizontal bar, Stacked bar | Bar, Bar Mendatar, Bar Bertindan | Comparing categories; stacked when the parts sum to a whole |
| Line, Area | Garisan, Kawasan | Change over time |
| Pie, Donut | Pai, Donut | Shares of one total, when there are few categories |
| Scatter | Serakan | Two numbers against each other |
| Heatmap | Peta Haba | Two dimensions crossed, intensity as colour |
| Treemap | Treemap | Nested proportions |
| Funnel | Corong | Stages and the drop between them |
| Box plot | Plot Kotak | Distribution and outliers, optionally by group |
| Histogram | Histogram | Distribution of one number |
| Radar | Radar | Several measures on one subject |
| Gauge | Tolok (KPI) | A single figure against a target |
| Table | Jadual | The underlying numbers, no chart |

### Filling the boxes

What appears depends on the type:

- **Most charts** ask for **Paksi X / Kategori**, **Ukuran**, and optionally **Siri / Warna** to split into multiple series.
- **Pie, donut, funnel and treemap** ask for **Kategori** and a single **Ukuran**.
- **Scatter** asks for two number columns — **Paksi X (nombor)** and **Paksi Y (nombor)** — plus an optional **Warna mengikut**.
- **Histogram** asks only for **Nilai (nombor)**; **box plot** adds an optional **Kumpulan**.
- **Gauge** asks for one measure.

Leave **Ukuran** empty and the chart counts records.

### Formatting

**Format & penapis** opens the rest:

- **Tajuk carta**, **Subtajuk**, **Label paksi X**, **Label paksi Y** — set these before exporting. A chart in a report wants a real title, not the auto-generated one.
- **Kumpul tarikh mengikut** — appears only when your X axis is a date: **Hari**, **Minggu**, **Bulan**, **Suku tahun** or **Tahun**. This is how you turn daily records into a monthly line.
- **Susun** and **Had kategori** — ordering, and how many categories to show (50 by default). Raise the limit or filter rather than wondering where a category went.
- **Bilangan selang** — histogram bins, 20 by default.
- **Nilai maksimum tolok** — the gauge's ceiling; leave blank for automatic.
- **Label data**, **Petunjuk**, **Licin** — value labels, legend, and smoothing for lines and areas.
- **Penapis** — the same filter editor as the cross-tab page.

### Checking and keeping it

Three tabs above the preview: **Carta**, **Data** (the numbers behind it) and **SQL** (the query). Looking at **Data** when a chart seems wrong usually settles it in seconds.

- **PNG** downloads the picture; **Data** downloads the numbers as CSV.
- **Simpan** saves the chart with a name and an access setting. Saved charts appear in a gallery below, grouped by dataset, and **Carta Baharu** starts a fresh one.
- **Ke Laporan** sends it into a report.

When you open a saved chart you own, **Simpan** offers **Kemaskini** to update it or **Simpan sebagai baharu** to branch off a copy. A chart someone else shared with you is marked **baca sahaja** — you can open and adapt it, but saving makes your own copy rather than changing theirs.

## Step 5 — The query console

**Konsol Kueri** is for the analysis the builders cannot express. Four languages, all running in your browser:

| Language | Engine | What you get |
| --- | --- | --- |
| **SQL** | DuckDB | `PIVOT`, `SUMMARIZE`, window functions, `QUANTILE_CONT`, `CORR`, `REGR_SLOPE` |
| **Python** | Pyodide | pandas, numpy, matplotlib; scipy, statsmodels and scikit-learn load automatically when you `import` them |
| **R** | WebR | Base R and `stats`; base plots are displayed automatically; more packages via `webr::install("dplyr")` |
| **SAS** | A SAS subset on DuckDB | `DATA` step (SET, WHERE, IF, KEEP/DROP/RENAME, assignments) and `PROC SORT / PRINT / MEANS / SUMMARY / FREQ / UNIVARIATE / CORR / CONTENTS / SQL` |

### Attaching data

**Set Data Dilampirkan** on the left lists every dataset you can see, each with a checkbox. Tick one and it becomes available to your code under its table name — shown in the list beneath its title. Tick several to join across them.

The console writes you a starter snippet for the language and dataset you have chosen, so you are never looking at an empty editor.

### How each language hands you the data

- **SQL** — each dataset is a table: `SELECT * FROM nama_jadual`.
- **Python** — each is a pandas DataFrame under its table name.
- **R** — each is a `data.frame`.
- **SAS** — each is a dataset; `WORK` datasets persist while the page stays open.

### Showing a result

This is the part that catches people out. Output does not appear by itself:

- **Python and R** — use `show(df, "title")`, or name your final frame `result`. `print()` works for text.
- A matplotlib or base-R **plot** is captured automatically.
- Seeing *Tiada output* means your code ran without error but never showed anything.

### Running it

**Jalankan**, or **Ctrl + Enter**. Tab indents by four spaces.

Python and R download their engine the first time you run them — **10 to 30 seconds for Python, 10 to 40 for R**, once per session. The status line tells you this is what is happening. SQL has no such wait.

Variables persist between runs, which is convenient until it isn't: the **refresh** button beside the language tabs restarts the engine and clears everything, for when a stale variable is confusing you.

### What you can do with the output

Every result carries its own actions. A **table** offers **CSV**, **Excel**, **Simpan set data** (turn it into a dataset you can chart) and **Ke Laporan**. An **image** offers **PNG** and **Ke Laporan**. **Kod ke Laporan** puts the code itself into a report, which is how you make an analysis reproducible by someone else.

The run time appears beside the output, in seconds.

### Saving queries

**Simpan** stores the code, the language and which datasets were attached, under a name and an access setting. Saved queries are listed on the left; clicking one loads it back exactly as it was. As with charts, you can **Kemaskini** your own or **Simpan sebagai baharu** to branch.

> Nothing you type here reaches the server. The code runs in your browser against data already downloaded to your machine — which is also why a very large dataset is limited by your computer's memory rather than the server's.

## Step 6 — Assembling a report

A report is where the pieces become a document. You rarely start here: most reports begin as a **Ke Laporan** click from a table, chart or query result, which either creates a report or appends to one you already have.

### What a report is made of

The page shows the document as it will print, under a *Jabatan Perangkaan Malaysia · MyLabourHub* header. Click any text to edit it in place — the title, the summary beneath it, any paragraph.

It is built from blocks, each labelled in the margin:

| Block | Holds |
| --- | --- |
| **Tajuk** | A section heading, at two levels |
| **Teks** | A paragraph you write |
| **Penemuan** | A bulleted findings list |
| **Carta** | A chart, live, not a picture |
| **Jadual** | A data table |
| **Rajah** | An image, e.g. a matplotlib plot from the console |
| **Kod** | The code that produced a result |
| **Naratif AI** | A generated draft, marked as such |

Hover a block for its tools: **Naik** and **Turun** to move it, **Salin** to duplicate, **Padam** to remove, and on a heading, **Tukar aras** to switch between levels.

**Charts and tables are numbered for you** — *Rajah 1*, *Jadual 1* — and renumber themselves when you reorder. Each takes a caption underneath, which is where the source belongs.

The bar at the foot adds blocks directly: **Tajuk**, **Teks**, **Penemuan**, and **Carta disimpan** to pull in any chart you have saved.

### Saving

It saves itself about four seconds after you stop typing, and **Ctrl + S** saves immediately. The badge in the header tells you where you stand — **Belum disimpan**, **Menyimpan…**, or **Disimpan** with the time.

### Exporting

Two buttons in the sidebar:

- **Cetak / Simpan PDF** opens your browser's print dialogue. For a PDF, choose *Save as PDF* as the destination.
- **Muat turun Word (.docx)** downloads an editable Word file, charts and tables included. In the Word version, lines you began with ` -  ` become proper bullet lists.

### The AI narrative

If your server has it enabled, **Jana Naratif** writes a draft in prose from what is already in the report. You choose a style — **Ringkasan eksekutif**, **Penemuan utama** or **Kesimpulan** — a language (Bahasa Melayu or English), and can add an instruction such as *fokus pada belia 15–24 tahun*.

What it is given is listed on the card: the findings, tables, charts and notes in the report, counted as pieces of evidence. **The dataset itself is never sent.** It needs at least one piece of evidence, so add a table or chart first.

The result is appended at the end, marked **Naratif AI** with the model and time, and is fully editable. **Check every figure in it before the report goes out** — the interface says this too, and it means it.

> If the card reads *Naratif AI belum diaktifkan*, the feature is switched off on this server. That is a configuration choice by your system administrator, not a fault, and every other part of the report works regardless.

### Status and access

**Tetapan** in the sidebar sets **Status** — **Draf** or **Siap** — and **Akses**, **Peribadi** or **Dikongsi**. A report shared with you that you do not own opens read-only, and says so at the top.

## Who can see your work

Datasets, charts, queries and reports each carry the same two-value **Akses** setting, and it is set per item, not per account.

| Setting | Who can see it |
| --- | --- |
| **Peribadi** | You, and Superadmin |
| **Dikongsi** | Every admin |

New items default to **Peribadi**. You can change it at any time — on a dataset through **Edit**, on a report in **Tetapan**, on a chart or query in its save dialogue.

**Seeing is not editing.** A shared item stays its owner's: you can open it, work with it and save your own copy, but you cannot overwrite theirs. Charts shared with you are marked **baca sahaja**, and shared reports open read-only. Where you own something, **Kemaskini** updates it; where you do not, **Simpan sebagai baharu** is your route.

### What deleting takes with it

This is worth knowing before you tidy up:

- **Deleting a dataset** also deletes every chart built on it. Saved queries and reports survive — though a query will fail until you attach a replacement, since its table is gone.
- **Deleting a chart** does not touch copies already placed in reports. A report keeps its own copy of what you put in it.

Neither can be undone, and both dialogues say so.

> One boundary is worth stating plainly: the portal's user accounts and the audit log cannot be brought into this module at all. They are excluded on the server, not merely left off the import list, so no analysis — yours or anyone's — can reach staff records.

## A worked example

To show how the six steps join up, here is one short piece of work from a spreadsheet to a Word document: *unemployment by state and year, with a note on which states moved most*.

1. **Load it.** *Set Data* → **Muat Naik Set Data**, drop in the `.xlsx`. It is a workbook, so set **Helaian Excel** to the right sheet and **Baris pengepala** to 3, because the sheet has a title and a blank row above the headers. The preview now shows real column names rather than *Column1, Column2*. Name it *Pengangguran mengikut negeri 2015–2025*, put the source in **Keterangan**, leave access at **Peribadi**, and save.
2. **Check it.** On the profile, **Profil Lajur** shows `kadar_pengangguran` as a number — good — and **% Hilang** at 0% for every column except 2015, which is 14% empty. Worth knowing before you draw any conclusion about that year.
3. **Tabulate it.** **Tabulasi** from the profile. Drag `negeri` to **Baris**, `tahun` to **Lajur**, `kadar_pengangguran` to **Nilai**, and set the pill to **Purata**. Set **Susun** to **Nilai menurun** so the highest-rate states come first. The total row is the true average across records, not an average of the column averages.
4. **Chart it.** **Carta** carries the arrangement across. Switch the type to **Garisan**, which suits a trend, and the zones are already filled. Give it a real **Tajuk carta** and a **Label paksi Y** of *Kadar pengangguran (%)*. **Simpan** it as *Kadar pengangguran mengikut negeri, 2015–2025*.
5. **Go further than the builders.** The question "which states moved most" is a change between two years, which no drop zone expresses. **Kueri**, SQL, tick the dataset, and compute it directly — first and last year per state, the difference, ordered. Run with **Ctrl + Enter**, then **Ke Laporan** on the result table.
6. **Write it up.** The report already holds your table. Add the saved chart with **Carta disimpan**, write a **Teks** block explaining the 2015 gap you found in step 2, and caption both exhibits with the source. **Muat turun Word (.docx)**.

The whole thing stays on your machine until the moment you share the report — and the 2015 caveat, which is the part a reader would otherwise have challenged, is in the document because the profile page showed it to you in step 2.

## When something does not work

| What you see | What it means | What to do |
| --- | --- | --- |
| *Format tidak disokong* | The file is not one of the five accepted types | Save it as CSV or `.xlsx` and try again |
| *Fail melebihi had 200 MB* | Too large | Split it, or filter it down before uploading |
| Every column typed as text | **Baris pengepala** is pointing at the wrong row | Change it in the upload dialogue; the preview re-reads at once |
| *Tiada output* after a run | The code ran fine but displayed nothing | Use `show(df, "title")`, name a frame `result`, or `print()` |
| Python or R hangs on the first run | The engine is downloading | Wait 10–40 seconds. It happens once per session |
| Results that ignore your edits | A stale variable from an earlier run | Press **refresh** beside the language tabs to restart the engine |
| *Terlalu banyak nilai lajur* | Too many distinct values across the top | Filter it, or move that column to **Baris** |
| A category missing from a chart | **Had kategori** is capping the list at 50 | Raise the limit, or filter |
| The chart preview stays empty | The drop zones for that chart type are not all filled | The empty-state line names what is still needed |
| A saved query suddenly fails | Its dataset was renamed or deleted | Update the table name in the code, or re-attach the dataset |
| A chart you had is gone | Its dataset was deleted, which deletes its charts | Rebuild it from a re-uploaded dataset |
| **baca sahaja** on a chart | It belongs to someone else | **Simpan sebagai baharu** to make your own copy |
| *Naratif AI belum diaktifkan* | The AI feature is switched off on this server | Everything else still works; ask your administrator if you need it |
| **Belum disimpan** that will not clear | The report is not saving | Press **Ctrl + S**; if it persists, check you still have access to it |
| The browser slows on a big dataset | The work happens on your machine | Filter in SQL and **Simpan set data** to work with a smaller slice |

### Two general points

**A blank dashboard on the public site** is usually still loading rather than broken. Give it a few seconds before reloading.

**If you are signed out unexpectedly** in the admin panel, sign in again from **Log Masuk**. Reports autosave a few seconds after each change, so you will usually lose nothing — but **Ctrl + S** before you step away is a cheap habit.

### Getting help

For the statistics themselves, **data.mbls@dosm.gov.my**. For the site, **mylabourhub@dosm.gov.my** or **03 8885 7000**.
