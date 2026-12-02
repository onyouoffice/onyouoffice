# Onyou Office

Onyou Office is an open-source desktop office suite for macOS, Windows and Linux.

<p align="center"><a href="../../README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.ar.md">العربية</a> · <a href="README.ru.md">Русский</a> · <a href="README.it.md">Italiano</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.cs.md">Čeština</a> · <b>Bahasa Indonesia</b> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.he.md">עברית</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.hu.md">Magyar</a></p>

> This translation is not ready yet. The text below is the English README.

<p align="center">
  <a href="#download"><b>Download</b></a> ·
  <a href="#skills"><b>Skills</b></a> ·
  <a href="#command-line-and-agent-skill"><b>CLI</b></a> ·
  <a href="#mcp-server"><b>MCP</b></a> ·
  <a href="https://onyouoffice.com"><b>Website</b></a> ·
  <a href="../../PRIVACY.md"><b>Privacy</b></a>
</p>

Onyou Office is a free, open-source alternative to Microsoft Office for macOS,
Windows and Linux. It opens and saves native `.docx`, `.xlsx` and `.pptx`
files, edits PDF, Markdown and HTML, and puts an AI agent next to every
document — not a chat box bolted on the side, but an editor that reads the
file, makes the change, and shows you exactly what it touched. ODF files
(`.odt`, `.ods`, `.odp` and the `.ott`/`.ots`/`.otp` templates) open as
editable OOXML copies, and so do legacy Word `.doc`/`.dot`, Excel 97 `.xls`
and PowerPoint 97–2003 `.ppt` files and Hancom documents (`.hwp`, `.hwpx`);
the imports are open-only — saving writes OOXML, never the source format.

- **Real formats, byte-preserving.** Only what you edit is rewritten. Everything
  else in the file survives byte-for-byte, so documents keep working in Word,
  Excel and PowerPoint.
- **AI you can review.** Edits land as tracked changes and diffs with one-click
  rollback. Spreadsheets get live formulas, not pasted numbers. Decks and pages
  are generated onto the canvas and stay fully editable. Hide a Docs selection
  or a Sheets cell range from the model and the AI sees only a named
  placeholder; the original words stay in the file and come back. Hiding
  masks the text when the Docs editor's own AI reads the document; the chat,
  files read from disk, the CLI, MCP tools and headless export can still see
  these words, so do not rely on it to keep secrets from the AI.
- **Local by design.** Files open, edit, save and convert on your machine.
  PDF → Word / Excel / PowerPoint, Markdown → Word and HTML → Word all run
  on-device. AI calls go only to the provider you choose; [PRIVACY.md](../../PRIVACY.md)
  lists everything else that leaves the machine, such as update checks.
- **Find files by what they say.** The home screen searches the names,
  folders and full text of your `.docx`, `.xlsx`, `.pptx`, PDF, Markdown and
  HTML files from a local SQLite index, CJK included. Optionally, the top hits
  are reranked by **[TypeSafe Jev](https://typesafe.ai/)**, the System One
  judgment model, so the file that answers your question comes first.
- **Ask your files, with sources.** Star a set of documents and **Ask AI** on
  the home screen answers questions across them, citing the file behind every
  claim so you can open it and check.
- **Your choice of provider.** Use Codex with ChatGPT or bring your own key for Claude, OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax,
  Grok, Mistral, OpenRouter, Requesty, Opper, Cheaper Inference, Atlas Cloud, or any OpenAI-compatible endpoint, local
  servers included.
- **Scriptable and agent-ready.** The app ships an `onyouoffice` command line and
  a skill for Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode
  and Windsurf, so a coding agent can create, convert, read and edit real
  Office files on your machine without opening a window.

**Get it:** [macOS](https://github.com/onyouoffice/onyouoffice/releases/latest) (Apple Silicon and Intel) ·
[Windows](https://github.com/onyouoffice/onyouoffice/releases/latest) (x64 and Arm) ·
[Linux](https://github.com/onyouoffice/onyouoffice/releases/latest) (deb, rpm, AppImage) —
details and requirements in [Download](#download).

## Features

Six apps, one AI panel, a file search reranked by TypeSafe Jev, an Ask AI
that answers from your starred files with sources, and a command line for
your coding agent.

### 1 · Docs — open and edit `.docx` with an AI you can review

- **Opens the file as Word lays it out** — two-column sections, full-bleed images, shaded tables, headers and footers, pagination on Word's line metrics. Styles, comments, tracked changes, equations, ink and content controls round-trip untouched. A **Mailings** tab turns the document into a merge template: pick a `.xlsx` or `.csv` recipient list, insert real `MERGEFIELD`s, preview record by record, and merge to one document or one `.docx` per record.
- **Ask for the edit** — the AI reads the blocks it needs, rewrites the Overview and inserts a new bulleted section. Every AI turn is a snapshot you can roll back; with **Track changes** on, edits arrive as Word-style revisions. Ask for a mind map instead and the answer is an interactive diagram of the whole document: collapsible branches, zoom and pan, a node click asks a follow-up, and citations jump back to the block they came from.

### 2 · Sheets — `.xlsx` with live formulas and charts, not pasted numbers

- **Build it** — from one sentence the agent adds a Summary sheet with real `SUMIF`s by region and category, inserts a column chart, and applies the 43 changes as a single undoable batch.
- **Ask it** — questions about the workbook come back with the reasoning and the exact cells used as clickable citations. Under the hood: an in-house Rust `.xlsx` engine, pivot tables, slicers, conditional formatting, formula tracing, and pictures embedded in cells as Excel's native rich values — Excel reopens them still in the cell. Cell notes can carry a picture, shown under the note's popup.

### 3 · Slides — from a prompt to a `.pptx` deck

- **One line in** — "Create a 10-slide investor pitch deck for Aurora Home…". Onyou Office plans the storyline, researches the numbers, and drafts every slide onto the canvas as a real `.pptx`.
- **A finished deck out** — eleven designed slides with consistent typography, imagery and a closing call to action; keep editing with masters, layouts, smart guides and non-destructive cropping, or ask the panel to restyle, rewrite and reorder. Insert a `.glb` and it is a real 3D model: turn it by dragging in the editor, stored the way PowerPoint stores 3D, still 3D in PowerPoint.

**Slide Show → Record** narrates the deck slide by slide, with pause and
resume. The narration and the auto-advance timings it measures are saved into
the `.pptx`, and PowerPoint plays them back the same way.

### 4 · PDF — edit PDF text in place, convert PDF to Word on-device

- **Edit inside the page** — Edit text mode outlines every text block for in-place retyping; the content stream is rewritten through PDFium with the original fonts, not a cover-up annotation. Ask the AI about a long report and get answers with page citations.
- **Convert on-device** — **PDF Converter → PDF to Word** produces an editable `.docx` that opens in Docs next to the source, headings, stat rows and paragraphs intact. Excel and PowerPoint targets work the same way; scanned pages go through the system OCR.

### 5 · HTML — an AI page and UI builder, design brief first

Say what the page is for and who it is for. The AI proposes a **design brief**
first — hook, palette, typography and style directions — then builds a single
self-contained `.html` file against those tokens.

- **Generated from one prompt** — a bold hero, feature cards, pricing and a waitlist form for Lumen, built in the Midnight Studio direction. Click any element to restyle it, double-click to edit text, or switch to the CodeMirror source view.
- **Same design, new direction** — one **Restyle** request swaps the brief's tokens and the page follows: warm paper, editorial serif, sun-orange accent, nothing rewritten. Present fullscreen, or export as PDF or a native editable Word document.
- **UI mockups** — the "personal dashboard" starter turns a persona into a working layout: left rail, greeting, billable-hours sparkline, invoice and utilization cards, all real HTML you can hand to a developer.
- **Data stories** — the "data report" starter builds an editorial broadsheet: serif masthead, one headline number, a rule-separated stat row, inline SVG charts and a methodology note.

### 6 · Markdown — a block editor over plain `.md`, with Ask AI

- **Ask AI about a selection** — select any passage and an **Ask AI** chip appears: type an instruction or pick a suggestion, send it now, or queue several anchored edits and run them in one pass. The same entry exists in every app.
- **Rendered, saved as plain Markdown** — headings, lists, tables, images, code blocks and Mermaid diagrams in a Tiptap block editor, written back as plain `.md`, with a fully local **Markdown → Word** export.

**Linked notes, the way Obsidian does it.** `[[wiki links]]` click through to
the note they name, typing `[[` offers note-name completion, and `![[…]]`
embeds a note or a picture inline. A **Backlinks** panel lists every note that
points at the open one, and the **Graph** view maps the links of the whole
vault.

### 7 · Search — find the file that answers the question, with TypeSafe Jev

Every file in your work folder is indexed on-device: names, folders and the
extracted text of Word, Excel, PowerPoint, PDF, Markdown and HTML files, in a
SQLite full-text index with CJK-aware tokenizing. Switch on **Search
reranking** and the top 20 local hits are judged by the endpoint you pick, by
default [TypeSafe Jev](https://typesafe.ai/blog/introducing-system-one-models-and-jev),
the System One model that returns one calibrated relevance score per document
in a single call instead of generating text. The list is reordered by
that score; if the call fails or times out, the local order stays.

- **Same words, different answers** — "laptop refresh policy" matches a browser-cache refresh policy, a brand-refresh plan and a dashboard-refresh schedule word for word, so full-text ranking puts them first. Jev reads the excerpts and moves the equipment standards document, the one that states the three-year replacement cycle, to the top. The **Reranked** badge next to the result count shows when the order came from the model.
- **Off by default, one switch to turn on** — Settings → AI Media & Search → Local file search. Pick an endpoint (Jev through OpenRouter or TypeSafe, another hosted model, a local engine or a custom URL), paste a key, hit Test connection. Only when the switch is on does anything leave the device: the search text, the file and folder names and short excerpts of the top 20 hits go to that endpoint. The index itself never does.

### 8 · Ask AI — your starred files, answered with sources

Star the files you work with and the home screen's **Ask AI** treats them as
a knowledge base. Ask a question in plain language; the agent searches the
starred files, reads the ones it needs and answers with a citation after
every claim. Click a citation and the file opens in the right app. Attach
files to the question by dragging, pasting or from the **+** menu — images go
to the model as visual input — and every question is kept as its own
conversation: switch between them, start a new one, delete one, the list
survives a restart.

Ask AI searches the same on-device full-text index as
[Search](#7--search--find-the-file-that-answers-the-question-with-typesafe-jev)
and reads files in pages, so the model only sees the hits and the passages it
asked for, through the provider you chose. It can also call the built-in
`onyouoffice` CLI to build files outright; each one appears as an artifact card
under the answer, and a click opens it.

### 9 · CLI — your coding agent drives Onyou Office, on your machine

Onyou Office ships an `onyouoffice` command line and an agent skill. Install the
skill and Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode or
Windsurf can create, convert, read and edit real Office files through the
same engines as the apps, without opening a window.

- **One prompt to your agent** — "Build an eight-slide deck about the Solar System." The agent reads the skill, writes a style sheet, an outline and one page spec per slide, generates the two photos with `onyouoffice image`, and lets `onyouoffice slides check` reject anything that overflows or overlaps before `onyouoffice create` assembles the `.pptx` and `slides render` hands back a PNG per slide to look at.
- **Install once, from Settings → Integrations** — Onyou Office lists the coding agents it finds on this computer and writes the skill into each one you pick. Or download the skill as a zip, or run `npx skills add onyouoffice/onyouoffice`. Commands and the full workflow are in [Command line and agent skill](#command-line-and-agent-skill).

### 10 · MCP — the same tools over the Model Context Protocol

Every `onyouoffice` command is also an MCP tool. Claude Code, Claude Desktop,
Cursor and any other MCP client can start `onyouoffice mcp` themselves, with no
skill to install and no window open, and get 29 tools plus the op references
as resources. A second, HTTP server inside the app lets an agent build a Word
document in a visible editor tab while you watch.

- **One prompt, 38 tool calls, no shell** — "Build an eight-slide investor briefing about renewable energy in 2026, with a real photo on the cover and wherever a photo helps." The agent pulls the figures and the photos with `search`, asks `media` whether each candidate picture is a real photograph, calls `deck_start` with a style sheet and an outline, then `deck_page` once per slide; every page is checked against the outline and the palette before it is kept, `deck_build` assembles the `.pptx`, `slides_audit` looks for overflow, `slides_render` hands back a PNG per slide as image content the model can look at, and `deck_replace` fixes the three pages it did not like.
- **Connect once, from Settings → Integrations** — copy the `claude mcp add` line for Claude Code, or the JSON block into Cursor, Claude Desktop or any other MCP client. Option B switches on the local HTTP server for the visible Word editor. Both are described in [MCP server](#mcp-server).

### 11 · Legacy files — `.doc`, `.xls` and `.ppt` from the 2000s open too

A Word 97–2003 `.doc`, an Excel `.xls` or a PowerPoint `.ppt` opens as a
converted `.docx`, `.xlsx` or `.pptx` copy, made on your machine; the original
file is never changed. Pictures, tables, formulas, number formats, fills and
layout carry over. What each format keeps and drops is in [Legacy and ODF
files open as converted copies](#legacy-and-odf-files-open-as-converted-copies).

## Why Onyou Office

- **Open source**, AGPL-3.0, built in the open on GitHub.
- **Yours to run.** Native apps for macOS, Windows and Linux; files stay on your
  disk and every edit, save and conversion happens on your machine.
- **Real Office files.** Native `.docx`, `.xlsx` and `.pptx`, byte-preserving:
  the parts of a file you did not touch are copied exactly as they were.
- **An AI that edits the document itself.** Tracked changes in Docs, live
  formulas and charts in Sheets, slides drawn onto the canvas, every AI turn a
  snapshot you can roll back.
- **Your model, your key.** Connect Codex with ChatGPT, or bring a key for Claude,
  OpenAI, Gemini, DeepSeek and more, local servers and any OpenAI-compatible
  endpoint included.
- **PDF done properly.** Edit text inside the page, and convert PDF to Word,
  Excel or PowerPoint on-device, with system OCR for scans.
- **Markdown and HTML too**, with the same AI panel and local export to Word.
- **Search that finds the answer, not the keyword.** Full-text search over
  every document in your folders, indexed on-device, with optional reranking
  by TypeSafe Jev, the System One judgment model.
- **Ask AI across your files.** Star the files that matter and ask questions
  in plain language; every answer cites the file it came from, one click away.
- **Skills.** Ready-made skills, or your own `SKILL.md`, attached from
  the **+** menu of any AI panel.
- **Scriptable.** An `onyouoffice` command line, an agent skill and an MCP server
  put every engine at the service of Claude Code, Claude Desktop, Codex, Cursor
  and other agents, still on-device.
- **Free**, for individuals and teams alike.

## AI backends

**Bring your own key.** Settings → AI lists Claude, OpenAI, Gemini,
DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter, Requesty, Opper,
Cheaper Inference, Atlas Cloud, SiliconFlow, PPIO, Command Code and OpenCode Zen/Go, plus a
custom slot for any OpenAI-compatible endpoint (base URL + key), including local model servers. Search and media have their own
per-capability providers under **AI Media & Search**: Serper, Serply, SearchApi, Tavily, Parallel,
Keenable, Exa or Firecrawl for web search, and OpenAI, Gemini, Doubao/Seedream, GLM, Grok,
Qwen, MiniMax, Stability, FLUX or any OpenAI-compatible images endpoint for image
generation and image/video analysis, plus DeepSeek V4.1 Flash for image analysis.

**TypeSafe Jev** is the default endpoint for reranking the home screen's file search. Under **AI Media & Search →
Local file search**, switch on Search reranking and pick an endpoint:
[OpenRouter](https://openrouter.ai/typesafe) (model `typesafe/jev-1.13`),
TypeSafe's own API, another hosted model, a local engine or a custom URL. The
key is stored only on this device. It is off by default; when on, the search
text, the file and folder names and short excerpts of the top 20 local hits go
to that endpoint for judgment.

**Parallel** works without an account: its free Search MCP (rate-limited) is the
default web search whenever no search key is configured, and
it runs ahead of the DuckDuckGo scrape. Select Parallel under Web search and
enter a [Parallel](https://platform.parallel.ai/) key to use the Search API
instead. Keenable is keyless too; a key only raises the rate limits.

The whole suite ships light, dark and system themes. Themes only change what
is on screen: exports, prints and saved files always keep the document's own
colors.

## Skills

A skill is a `SKILL.md` that tells the AI how to do one job well: a weekly
report, an NDA, a lesson plan. Onyou Office ships a set of them and takes your own,
in the same format coding agents use.

- **Settings → Skills.** **Install** a recommended skill, or **Import** a
  folder, a zip or a single `SKILL.md`. Nothing runs on import. The **All** tab
  lists the whole recommended catalog in one place, with descriptions that
  follow the app language.
- **In a chat.** Open the **+** menu next to the composer of any AI panel,
  pick **Skills**, tick one, send. The skill goes along with that message only.

---

## Command line and agent skill

Everything the apps can do to a file, the `onyouoffice` command line can do from
a terminal: inspect, convert, create, read and edit Word, Excel, PowerPoint,
PDF, Markdown and HTML on the same engines, headless. It installs with
Onyou Office, needs no runtime of its own, and never sends a document anywhere.
Paired with the bundled **agent skill**, it turns a coding agent into a
document worker that produces real Office files instead of Markdown
approximations.

**Works with:** Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot,
OpenCode and Windsurf out of the box, any other agent that reads skills, and,
through the [MCP server](#mcp-server), Claude Desktop and every MCP client.

### Install the skill

| How                                      | What happens                                                                                                                                                                 |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Settings → Integrations** in the app   | Lists the agents found on this computer; one click writes the skill into each one you choose. An **Update** button appears when an Onyou Office release ships a newer skill. |
| **Download as zip** on the same page     | The layout claude.ai, the Claude desktop apps and other assistants accept as an uploaded skill.                                                                              |
| `npx skills add onyouoffice/onyouoffice` | Installs from this repository into any skills-compatible agent.                                                                                                              |

Then start a new chat and ask for a document. The skill teaches the agent when
to reach for `onyouoffice`, how to read a file before editing it, and how to
check its own work.

### Quickstart from the terminal

```bash
onyouoffice --version
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice convert report.md --to pdf               # md/html/docx/xlsx/pptx → pdf, pdf → docx/xlsx/pptx/md/html, odt/ods/odp → docx/xlsx/pptx, doc/dot → docx, ppt → pptx, …
onyouoffice create --type docx --from notes.md --out notes.docx
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # the differences as tracked Word revisions
onyouoffice render report.docx --out shots/          # one PNG per page, to look at what you made
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Every command prints a one-line summary, or a single JSON object with
`--json`. Edits are atomic: a rejected op leaves the file untouched and comes
back with a guided error. `onyouoffice help` lists the current command surface;
the full reference is [packages/cli/README.md](../../packages/cli/README.md).

### What the agent actually runs

The Solar System deck described in [CLI](#9--cli--your-coding-agent-drives-onyou-office-on-your-machine) took one prompt in Claude Code.
Behind it, the agent followed the skill's staged workflow and the CLI checked
every stage before the next one started:

```bash
onyouoffice capabilities --json                        # which cloud tools Onyou Office has configured
onyouoffice guide slides design                        # the deck workflow and layout library
onyouoffice image "the eight planets in a row …" --aspect 16:9 --out deck/assets/cover.jpg
onyouoffice slides check deck/outline.json --json      # 8 pages, no findings
onyouoffice slides check deck/pages/01.json --json     # builds one slide, audits overflow and overlap
…                                                    # one page file per slide, fixed until each check is clean
onyouoffice create --type pptx --spec deck/pages --outline deck/outline.json --out deck/solar-system.pptx --json
onyouoffice slides render deck/solar-system.pptx --out deck/shots --json
onyouoffice slides audit deck/solar-system.pptx --json    # 8 slides, no layout issues
onyouoffice slides replace deck/solar-system.pptx --slide 4 --spec deck/pages/05.json --json
onyouoffice open deck/solar-system.pptx
```

No model call happens inside `onyouoffice`: the agent does the thinking, the CLI
does the building and the checking, and the result opens in Onyou Office or
PowerPoint as an ordinary `.pptx`.

### MCP server

The same commands are available as [Model Context Protocol](https://modelcontextprotocol.io)
tools, for assistants that cannot run a terminal or that you would rather not
give one. There are two ways in, both shown with copy-ready snippets in
**Settings → Integrations → MCP**:

| Way                                     | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A · `onyouoffice mcp`** (recommended) | A stdio server the assistant starts itself; Onyou Office does not need to be open. One tool per command (`info`, `convert`, `create_docx`, `create_xlsx`, `create_pptx`, `create_pdf`, `docs_read` / `docs_apply` / `docs_check`, `sheet_*`, `slides_*`, `render`, `guide`, `search`, `image`, `media`, `open`) plus the staged deck flow `deck_start` → `deck_page` → `deck_build` → `deck_replace`. Ops, specs and Markdown are passed inline, so a client without a file system still works.                      |
| **B · Local HTTP server**               | Runs inside the Onyou Office app on `http://127.0.0.1:3093/mcp` (Streamable HTTP, with legacy SSE). Its tools drive a visible Word editor tab: `create_session`, `insert_content`, `replace_blocks`, `apply_ops`, `read_document`, `save_session`, and you watch the document take shape. Off by default; switch it on in the same settings pane.                                                                                                                                                                    |
| **C · `onyouoffice mcp --http`**        | The stdio tool set as a Streamable HTTP server for clients on other machines: a container, a sandbox, a shared box on your network. Files travel with the calls: `PUT /files/<name>` uploads one and returns a URL, every `file` parameter takes an http(s) URL, and a tool that writes a file hands it back as a download URL plus, when small, the bytes as an MCP resource. `--host 0.0.0.0` opens it to the network; a bind outside loopback is refused unless `--token` is set — the tools read and write files |

```bash
# Claude Code
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp
```

```jsonc
// Cursor, Claude Desktop or any other MCP client
{ "mcpServers": { "onyouoffice": { "command": "onyouoffice", "args": ["mcp"] } } }
```

```bash
# On the machine that has Onyou Office (private network; add --token for a shared box)
onyouoffice mcp --http 3093 --host 0.0.0.0 --token "$GENOFFICE_MCP_TOKEN"

# From the client: upload, then use the URL wherever a tool takes a file
curl -T report.docx -H "Authorization: Bearer $GENOFFICE_MCP_TOKEN" http://server:3093/files/
#   → { "url": "http://server:3093/files/<id>/report.docx", ... }
#   docs_read({ "file": "http://server:3093/files/<id>/report.docx" })
#   docs_apply(...) → output_url, downloadable with curl -o
```

Over HTTP every session gets a private scratch folder, relative paths and deck
folders resolve inside it, `open` is not offered, and with
`GENOFFICE_ALLOWED_ROOTS` unset the tools cannot leave the server's own file
store. `render`, `convert` to PDF and `create_pdf` still start a hidden
Onyou Office process, so a headless host needs the app installed and a virtual
display (`xvfb-run`).

`onyouoffice` here is the CLI shipped inside the app (on macOS
`/Applications/OnyouOffice.app/Contents/Resources/cli/onyouoffice`; the settings
pane prints the exact path for your install). The server carries its own
workflow instructions and exposes the op references as `onyouoffice://guide/*`
resources, so no skill is needed; the skill and the MCP server can coexist and
the assistant picks one. Cloud features (`search`, `image`, `media`) still go
through the provider configured in Onyou Office; everything else runs locally, and
`GENOFFICE_ALLOWED_ROOTS` confines every tool to the folders you list.

The renewable-energy deck described in [MCP](#10--mcp--the-same-tools-over-the-model-context-protocol) is what one prompt in Claude Code
with only the `onyouoffice` MCP server attached looks like from the protocol
side:

```text
capabilities · guide(slides, spec) · guide(slides, design)
search(query) ×4                         → IEA, BNEF and IRENA figures for the slides
search(query, images) ×7 · media(url, ask) ×7
                                         → candidate photos, each one checked to be a real photograph
deck_start(dir, style, outline)          → outline checked: 8 pages to write
deck_page(dir, 0, page) … deck_page(dir, 7, page)
                                         → each page checked against the outline and the palette; one page sent again
deck_build(dir, out)                     → renewables-2026.pptx, no image failures
slides_audit(file) · slides_render(file, out)
                                         → no layout findings; 8 PNGs come back as image content
deck_replace(dir, n, page) ×3 · slides_render(file, out)
                                         → three pages fixed after looking at the renders
```

Thirty-eight calls, about thirteen minutes, and the assistant never touched a
shell: the figures, the photos, the guides, the checks and the renders all
travelled as MCP tool results. Only `search` and `media` left the machine, to
the provider configured in Onyou Office.

## Download

| Platform                             | Requirements                                          | Download                                                                                    |
| ------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **macOS** — Apple Silicon (arm64)    | macOS 11+                                             | [Latest `.dmg` (arm64)](https://github.com/onyouoffice/onyouoffice/releases/latest)         |
| **macOS** — Intel (x64)              | macOS 11+                                             | [Latest `.dmg` (x64)](https://github.com/onyouoffice/onyouoffice/releases/latest)           |
| **Windows** (x64, most PCs)          | Windows 10+, Intel/AMD                                | [Latest `-x64.exe` installer](https://github.com/onyouoffice/onyouoffice/releases/latest)   |
| **Windows** on Arm (ARM64)           | Windows 11 on Arm (Snapdragon X and similar)          | [Latest `-arm64.exe` installer](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 or newer)           | [Latest `.deb`](https://github.com/onyouoffice/onyouoffice/releases/latest)                 |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | [Latest `.rpm`](https://github.com/onyouoffice/onyouoffice/releases/latest)                 |
| **Linux** — other distributions      | x86_64, glibc 2.34+, FUSE 2                           | [Latest `.AppImage`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |

All builds come from `main`. The first releases are not yet code-signed. On
macOS, right-click the app in Applications and choose **Open**, or choose
**Open Anyway** in **System Settings → Privacy & Security**. On Windows, choose
**More info → Run anyway** when SmartScreen appears. Each release includes a
`SHA256SUMS` file to check your download.
Older versions are on the [Releases](https://github.com/onyouoffice/onyouoffice/releases) page.

<details>
<summary><b>Installing on Linux</b></summary>

The deb installs with apt — it pulls in the dependencies and adds Onyou Office
to the applications menu:

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb
```

On Fedora / RHEL-family / openSUSE, install the rpm instead:

```bash
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

The deb and rpm also add blank templates for KDE Plasma's Dolphin: right-click
in a folder → **Create New** lists _Onyou Office Document_, _Onyou Office Spreadsheet_
and _Onyou Office Presentation_. They live in `/usr/share/templates` and are
removed with the package.

The AppImage runs in place: install the FUSE 2 runtime
(`sudo apt install libfuse2`; on Ubuntu 24.04 the package is `libfuse2t64`),
make the file executable, then run it:

```bash
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

On a Chromebook, the same packages run inside the Linux environment
(Crostini) — [docs/platforms/chromeos.md](../../docs/platforms/chromeos.md) has the
details.

</details>

## How it works

Seven Electron apps — Docs, Sheets, Slides, PDF, Markdown, HTML and the
tabbed shell — share one engine layer of pure TypeScript packages plus a Rust
sidecar for `.xlsx`. The original file is always the source of truth: edits
are applied as narrow patches, and everything the editor did not touch
survives the round trip untouched.

```
open docx ─► archive original by hash (never touched)
          ─► parse word/document.xml into a block tree, each block anchored to its original XML
          ─► Tiptap editor (manual + AI editing, dirty tracking)
save      ─► dirty blocks → OOXML fragments (referencing existing styles only)
          ─► splice into the original document.xml; untouched blocks keep their bytes
          ─► repack the zip; every other entry is copied byte-for-byte
```

The package-by-package tour (docx/pptx engines, `pdf2docx`, `html2docx`, the
agent core and providers) lives in [CONTRIBUTING.md](../../CONTRIBUTING.md#engine-packages).

### Legacy and ODF files open as converted copies

Formats Onyou Office cannot write back — legacy Word `.doc`/`.dot`, Hancom
`.hwp`/`.hwpx`, Excel 97 `.xls`, `.tsv`, legacy PowerPoint `.ppt`, and the
OpenDocument family (`.odt`, `.ott`, `.ods`, `.ots`, `.odp`, `.otp`) — are
imports, not native files.
Opening one converts it on your machine into a `.docx`, `.xlsx` or `.pptx`
copy and opens that copy; the original is never read again and never written.

- Docs and Slides ask where to put the copy first (the sibling `.docx`/`.pptx`
  next to the original by default), so every later Save lands there. A `.ppt`
  converts with its masters, shape geometry, fills, pictures and text
  formatting, so the deck looks the way PowerPoint showed it; notes,
  animations, transitions and hyperlinks are not carried over yet.
- Sheets opens the converted workbook straight away and routes the first Save
  through Save As to a fresh `.xlsx`. `.csv` is the exception: it keeps its
  identity and Save writes values back to the `.csv`, as Excel does.
- The conversion is one-way and can drop features the source format carries
  but OOXML does not. `.doc`, `.ppt`, `.hwp` and the ODF formats show a confirmation
  dialog saying so; tick "Convert without asking next time" to skip it, and
  "Ask before converting legacy files" in Settings → General turns it back on.

## Development

```bash
npm install
npm run fixtures     # generate test .docx fixtures
npm test             # engine + app unit tests (docs/sheets/slides need no display)
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all six editors + shell against Vite dev servers
npm run dev:docs     # a single app (same pattern works per workspace)
npm run dist:mac     # package macOS dmg (regenerates third-party notices)
npm run dist:win     # package Windows nsis installer
npm run dist:linux   # package Linux AppImage + deb + rpm
```

The sheets app additionally needs a Rust toolchain for its xlsx sidecar
(`cargo` on PATH); `npm run build -w @genoffice/sheets` compiles it
automatically. See [CONTRIBUTING.md](../../CONTRIBUTING.md) for the checks every
change must pass and how pull requests land.

## Community

Onyou Office is in active development and your feedback shapes it.

- **Report a bug or request a feature** in
  [GitHub Issues](https://github.com/onyouoffice/onyouoffice/issues).
- Visit the [Onyou Office website](https://onyouoffice.com).
- **Star the repo** if Onyou Office is useful to you — it is the best way to
  support the project.

## FAQ

<details>
<summary><b>Is Onyou Office free?</b></summary>

Yes. Onyou Office is free and open-source under the AGPL-3.0 license — no
trial, no paid tier for the apps themselves.

</details>

<details>
<summary><b>Can Onyou Office open Microsoft Word, Excel and PowerPoint files?</b></summary>

Yes. Onyou Office opens and saves native `.docx`, `.xlsx` and `.pptx` files.
Saving is byte-preserving: parts of the file you didn't touch are written
back byte-for-byte, so documents keep working in Microsoft Office.
Legacy `.doc`/`.dot`, `.xls` and `.ppt` files open too, as converted
`.docx`/`.xlsx`/`.pptx` copies — see [Legacy and ODF files open as converted
copies](#legacy-and-odf-files-open-as-converted-copies).

</details>

<details>
<summary><b>Does Onyou Office work offline?</b></summary>

Document editing is fully local — files never leave your machine to be
opened, edited, saved or converted. The AI features (agents, search, image
tools) need a network connection, with the provider you configure.

</details>

<details>
<summary><b>Can Onyou Office edit PDF files?</b></summary>

Yes — real PDF text and image editing that rewrites the page content stream
with the original fonts preserved, not cover-up annotations.

</details>

<details>
<summary><b>Can Onyou Office convert PDF to Word, Excel or PowerPoint?</b></summary>

Yes — entirely on-device: PDFium character-level extraction plus
geometry-based layout analysis, no cloud service, no upload. Scanned pages
are covered too: on macOS and Windows the system OCR reads them, so they
convert to editable text rather than a page image.

</details>

<details>
<summary><b>Can I use my own AI model or API key?</b></summary>

Yes. Onyou Office supports bring your own key for Claude, OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax,
Grok, Mistral, OpenRouter, Requesty, Opper, Cheaper Inference, Atlas Cloud and OpenCode Zen/Go, plus any OpenAI-compatible
endpoint — including local model servers. Search, image generation and
image/video analysis take their own keys under Settings → AI Media & Search.

</details>

<details>
<summary><b>Can I turn the AI panel off?</b></summary>

Yes. Settings → AI carries a **Show the AI sidebar** switch. Off, and every
editor hides the sidebar; new documents stop opening it on their own. An
explicit AI action — a ribbon button, a menu item — still opens the panel for
that document, and closing it returns to hidden.

</details>

<details>
<summary><b>Can Onyou Office convert HTML to Word?</b></summary>

Yes — Export as Word in the HTML app produces a native, editable `.docx`
entirely on-device. The page is rendered in the built-in Chromium and reduced
to real Word structures: headings, paragraphs, lists, tables, cards, KPI rows,
form fields and page backgrounds; only visuals with no Word counterpart
(charts, icons, decorated boxes) are embedded as pictures.

</details>

<details>
<summary><b>Can I drive Onyou Office from Claude Code, Codex, Cursor or a script?</b></summary>

Yes. Onyou Office installs an `onyouoffice` command line that runs the same engines
headless: inspect, convert, create, read and edit documents from a terminal or
a script, with `--json` output for programs. The bundled agent skill teaches
Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode and Windsurf
to use it; install it from **Settings → Integrations**. See
[Command line and agent skill](#command-line-and-agent-skill).

</details>

<details>
<summary><b>Does Onyou Office collect any data?</b></summary>

Onyou Office sends no usage analytics. Crash reports are off until you turn
them on (on the last onboarding step or under Settings → General). They carry
the error, its code location and the app and system version, never document
contents, chat text or prompts. See [Onyou Office Privacy](../../PRIVACY.md) for the
complete data disclosures.

</details>

## Security

See [SECURITY.md](../../SECURITY.md) for the process security posture (renderer
sandboxing, IPC validation, external-link gating) and the threat models for
AI-generated content.

## Acknowledgements

Onyou Office would not be possible without these open-source projects:

- [Electron](https://www.electronjs.org/) — the desktop runtime for every app.
- [Univer](https://github.com/dream-num/univer) (Apache-2.0) — the spreadsheet
  UI core that Sheets extends.
- [PDFium](https://pdfium.googlesource.com/pdfium/) (BSD-3-Clause, bundled via
  [@embedpdf/pdfium](https://github.com/embedpdf/embed-pdf-viewer)) — the
  content-stream engine behind true PDF text and image editing.
- [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0) and
  [pdf-lib](https://github.com/Hopding/pdf-lib) (MIT) — PDF rendering and
  document assembly.
- [Tiptap](https://tiptap.dev/) / [ProseMirror](https://prosemirror.net/) —
  the block editors in Docs and Markdown.
- [CodeMirror](https://codemirror.net/) (MIT) — the source editor in HTML.
- [Konva](https://konvajs.org/) — canvas rendering for Slides and Sheets
  charts.
- [HarfBuzz](https://github.com/harfbuzz/harfbuzz) (wasm) — text-shaping
  metrics for complex scripts.
- [calamine](https://github.com/tafia/calamine) and
  [IronCalc](https://github.com/ironcalc/IronCalc) — the read and calc layers
  of the Rust xlsx sidecar.
- [libeot](https://github.com/umanwizard/libeot) (MPL-2.0) — the MicroType
  Express decoder for embedded PowerPoint fonts, ported to TypeScript.
- [rhwp](https://github.com/edwardkim/rhwp) (MIT) — reads binary `.hwp`
  documents into HWPX for the Hancom import; its WebAssembly build carries the
  Rust crates and the Volexity hwp-extract port listed in the third-party
  notices. "한글", "한컴", "HWP" and "HWPX" are registered trademarks of Hancom
  Inc.; Onyou Office is not affiliated with Hancom.
- [React](https://react.dev/) (MIT) — the UI layer of every app.
- [Mermaid](https://mermaid.js.org/) (MIT) and [KaTeX](https://katex.org/)
  (MIT) — diagrams and math in Markdown and Docs.
- [opentype.js](https://opentype.js.org/) (MIT) — font parsing for metrics
  and glyph lookup.
- [JSZip](https://stuk.github.io/jszip/) (MIT) and
  [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser)
  (MIT) — the OOXML container and XML layers.
- [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons)
  (MIT) — the icon set across the ribbons.
- [electron-updater](https://www.electron.build/) (MIT) — in-app updates.
- Liberation, Carlito, Caladea, and Noto CJK fonts (OFL/Apache-2.0) — bundled
  document fonts.

`npm run notices` regenerates the bundled third-party license summary
(`tools/gen-third-party-notices.mjs`); all runtime dependencies are
MIT/Apache-2.0/BSD-3-Clause/OFL.

## License

Onyou Office is open source under the
[GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`).
You can use it for free, including at work, and change and share it under the
AGPL-3.0.

Onyou Office includes open-source components under their own licenses,
including the [Apache License 2.0](../../LICENSE-APACHE). They are listed in
[NOTICE](../../NOTICE) and [LICENSING.md](../../LICENSING.md).

Closed-source or proprietary distribution, embedding in a closed product, and
hosted services that do not publish their modified source need a written
commercial license. [LICENSING.md](../../LICENSING.md) explains what is free and what
needs one; write to [support@onyouoffice.com](mailto:support@onyouoffice.com).

The Onyou Office name and logo are not covered by the software licenses; see
[TRADEMARK.md](../../TRADEMARK.md). Forks must use their own name and logo.

Pull requests are not accepted for now; issues are welcome. See
[CONTRIBUTING.md](../../CONTRIBUTING.md).
