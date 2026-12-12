<div align="center">

<p align="center"><b>English</b> · <a href="docs/i18n/README.ko.md">한국어</a> · <a href="docs/i18n/README.ja.md">日本語</a> · <a href="docs/i18n/README.zh-CN.md">简体中文</a> · <a href="docs/i18n/README.es.md">Español</a> · <a href="docs/i18n/README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="docs/i18n/README.fr.md">Français</a> · <a href="docs/i18n/README.it.md">Italiano</a> · <a href="docs/i18n/README.pt-BR.md">Português (Brasil)</a> · <a href="docs/i18n/README.nl.md">Nederlands</a> · <a href="docs/i18n/README.pl.md">Polski</a> · <a href="docs/i18n/README.ru.md">Русский</a> · <a href="docs/i18n/README.cs.md">Čeština</a> · <a href="docs/i18n/README.hu.md">Magyar</a> · <a href="docs/i18n/README.tr.md">Türkçe</a> · <a href="docs/i18n/README.ar.md">العربية</a> · <a href="docs/i18n/README.he.md">עברית</a> · <a href="docs/i18n/README.hi.md">हिन्दी</a> · <a href="docs/i18n/README.th.md">ไทย</a> · <a href="docs/i18n/README.id.md">Bahasa Indonesia</a> · <a href="docs/i18n/README.ms.md">Bahasa Melayu</a> · <a href="docs/i18n/README.vi.md">Tiếng Việt</a> · <a href="docs/i18n/README.zh-TW.md">繁體中文</a></sub></p>

<img src="apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office icon" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Imagine it. Your agents will make it.

![Version 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![License AGPL-3.0 or commercial](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platforms macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Download](#download) · [CLI](#command-line-and-mcp) · [MCP](#command-line-and-mcp) · [Website](https://onyouoffice.com) · [Privacy](PRIVACY.md)

</div>

<p align="center">
  <img src="docs/assets/readme/hero-chat.webp" alt="A chat asking to update the Summit Freight renewal target to a 5% rate reduction in both Q3 Vendor Review.docx and FY27 Operations Budget.xlsx, with the answer reporting $90,750 in projected annual savings, beside the revised vendor review in Docs" width="900">
</p>

Onyou Office is a free, open-source desktop office suite for macOS, Windows and
Linux. It opens and saves real `.docx`, `.xlsx` and `.pptx` files, edits PDF,
Markdown and HTML, and gives you one chat that works across the documents you
have open.

## Why Onyou Office

**One chat across every document.** The chat lives on Home and opens beside
whatever you are working on (**Show the chat** in the tab strip). It reads the
documents you have open, edits them in place and builds new ones. With
**Track changes** on, Docs edits arrive as Word-style revisions; Sheets gets
live formulas, not pasted numbers; slides stay fully editable.

**Bring the agents you already use.** Claude Code, Codex, Cursor and other
agents connect through the `onyouoffice` command line and MCP server to create
and edit real Office files on your machine. Inside the app, chat runs on
Claude models with your own Anthropic API key or through Onyou AI (coming
soon), on ChatGPT through Codex, on Google AI through Antigravity, or on
your own key for OpenAI, Gemini and many more, local model servers included.

**Real Office files, local first.** Files open, edit, save and convert on your
machine, with no account. Saving is byte-preserving: only what you changed is
rewritten, so documents keep working in Word, Excel and PowerPoint.

## A closer look

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/readme/docs.webp" alt="A Q3 vendor review open in Docs, with a header, a vendor scorecard table and Track Changes off">
      <p><b>Docs.</b> Word layout, comments and tracked changes, round-tripped. Ask the chat for an edit and review it as revisions.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/readme/sheets.webp" alt="A budget workbook with formulas and a chart in Sheets">
      <p><b>Sheets.</b> Live formulas, pivot tables and charts in a real <code>.xlsx</code>, backed by a native Rust engine.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/readme/slides.webp" alt="A planning deck being edited in Slides">
      <p><b>Slides.</b> Decks drawn onto the canvas as real <code>.pptx</code>, with masters, layouts and smart guides.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/readme/home.webp" alt="Home with the prompt box, quick-start suggestions and the Q4-Planning folder in the sidebar">
      <p><b>Home.</b> Describe what you need, or open a work folder. File search finds documents by what they say.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="docs/assets/readme/dark-mode.webp" alt="Meeting notes in the Markdown editor in dark mode">
      <p><b>Light, dark or system.</b> Themes change the app, never your document: exports and prints keep the file's own colors.</p>
    </td>
  </tr>
</table>

Also included: **PDF** (edit text in the page, convert PDF to Word, Excel or
PowerPoint on-device), **Markdown** (a block editor over plain `.md` with wiki
links and a graph view) and **HTML** (pages built from a description, exported
to PDF or Word).

<details>
<summary><b>Supported formats</b></summary>

| Format                                         | Support                                                              |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Open, edit and save natively, byte-preserving                        |
| PDF                                            | Edit text and images in the page; convert to Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Edit; export to Word and PDF                                         |
| `.csv`                                         | Open in Sheets; Save writes values back to the `.csv`                |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Open as a converted `.docx`/`.xlsx`/`.pptx` copy                     |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Open as a converted `.docx`/`.xlsx`/`.pptx` copy                     |
| `.hwp`, `.hwpx`                                | Open as a converted `.docx` copy                                     |

Converted copies are made on your machine; the original file is never
changed. The conversion is one-way and can drop features the source format
has but OOXML does not; most formats show a confirmation first.

</details>

## Download

| Platform                       | Requirements                                          | Download                                                                              |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Latest `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)           |
| **Windows** (x64)              | Windows 10+                                           | [Latest `.exe` installer](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Latest packages](https://github.com/onyouoffice/onyouoffice/releases/latest)         |

The first releases are not code-signed yet. On macOS, open the app once, then
go to **System Settings → Privacy & Security** and choose **Open Anyway** (on
macOS 14 and earlier, right-clicking the app and choosing **Open** also works).
On Windows, choose **More info → Run anyway**
when SmartScreen appears. Each release includes a `SHA256SUMS` file to check
your download.

<details>
<summary><b>Installing on Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

On a Chromebook, the same packages run inside the Linux environment; see
[docs/platforms/chromeos.md](docs/platforms/chromeos.md).

</details>

## Command line and MCP

Onyou Office installs an `onyouoffice` command line that runs the same engines
as the apps, with no window open. Coding agents use it through a bundled skill
or as an MCP server.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** lists the agents found on your computer, installs
the skill with one click and shows the MCP setup for each client.

<details>
<summary><b>More commands</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Every command prints a one-line summary, or one JSON object with `--json`.
Edits are atomic: a rejected op leaves the file untouched. No model call
happens inside `onyouoffice`; only `search`, `image` and `media` use the
provider configured in the app. The full reference is in
[packages/cli/README.md](packages/cli/README.md).

**MCP.** `onyouoffice mcp` is a stdio server any MCP client can start (Claude
Code, Claude Desktop, Cursor and others), with one tool per command. A local
HTTP server inside the app (`http://127.0.0.1:3093/mcp`, off by default) lets
an agent build a Word document in a visible editor tab. `onyouoffice mcp
--http` serves the tools to other machines; binding outside loopback requires
`--token`, and `GENOFFICE_ALLOWED_ROOTS` limits the folders the tools can use.

</details>

## Privacy

There is no Onyou Office account and no usage analytics. Data leaves your
computer only through features you use:

- **Chat** goes to the AI provider you choose. **Web search** goes to the
  search service in Settings; with no search key it uses Parallel's free
  service and then DuckDuckGo.
- **Search reranking** is off by default. When on, the query, file and folder
  names and up to 20 short excerpts go to the reranking service you pick
  (TypeSafe Jev by default).
- **Hide the selection from AI** is not a privacy guarantee: the chat, files
  read from disk, the CLI and MCP tools can still see the hidden text.
- **Update checks** go to GitHub. **Crash reports** are off until you turn
  them on. The **Feedback** links open a GitHub issue or an email draft with
  the app version, OS version and architecture filled in.

[PRIVACY.md](PRIVACY.md) has the complete list.

<details>
<summary><b>FAQ</b></summary>

**Is Onyou Office free?** Yes. It is open source under the AGPL-3.0, free for
individuals and teams.

**Does it work offline?** Opening, editing, saving and converting documents
is fully local. The chat, web search and image tools need a network connection
to the provider you configure.

**Can I use it without AI?** Yes. Every editor works without an AI provider,
and chat messages go only to the provider you set up.

**Which AI providers work?** In the app: Claude models with your own
Anthropic API key or through Onyou AI (coming soon), Codex with a ChatGPT
plan, Google AI through Antigravity, local models through Ollama or LM Studio, or your own key for OpenAI,
Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter
and others, plus any OpenAI-compatible endpoint. Claude Code connects the
other way, through MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Will my files still work in Microsoft Office?** Yes. Saving rewrites only
what you changed; every other part of the file is copied byte-for-byte.

**Can I convert PDF to Word?** Yes, on your machine, with system OCR for
scanned pages on macOS and Windows.

</details>

<details>
<summary><b>Development</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets needs a Rust toolchain (`cargo` on PATH) for its `.xlsx` sidecar. Seven
Electron apps share one engine layer of TypeScript packages; edits are applied
as narrow patches to the original file. See [CONTRIBUTING.md](CONTRIBUTING.md)
for the package tour and the checks every change must pass, and
[SECURITY.md](SECURITY.md) for the security model.

</details>

## Community

Onyou Office is in beta and your feedback shapes it. Use the **Feedback**
button in the app, open a
[GitHub issue](https://github.com/onyouoffice/onyouoffice/issues) or write to
[support@onyouoffice.com](mailto:support@onyouoffice.com). Pull requests are
not accepted for now; issues are welcome.

## License

Onyou Office is open source under the
[GNU Affero General Public License v3.0 only](LICENSE) (`AGPL-3.0-only`). You
can use it for free, including at work, and change and share it under the
AGPL-3.0. Closed-source distribution, embedding in a closed product, and hosted
services that do not publish their modified source need a written commercial
license; [LICENSING.md](LICENSING.md) explains what is free and what needs one.

The Onyou Office name and logo are not covered by the software licenses; see
[TRADEMARK.md](TRADEMARK.md). Forks must use their own name and logo.

## Acknowledgements

Built on GenOffice (Apache-2.0), whose code keeps its
[Apache License 2.0](LICENSE-APACHE) terms; see [NOTICE](NOTICE), and
[CHANGES.md](CHANGES.md) for the files we modified.

<details>
<summary><b>Open-source projects we build on</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, via @embedpdf/pdfium),
pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap and ProseMirror, CodeMirror (MIT),
Konva, HarfBuzz, calamine and IronCalc, libeot (MPL-2.0), rhwp (MIT), React
(MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT),
fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT),
and the Liberation, Carlito, Caladea and Noto CJK fonts (OFL/Apache-2.0). The
bundled third-party notices list every component with its license
(`npm run notices`). "한글", "한컴", "HWP" and "HWPX" are registered trademarks
of Hancom Inc.; Onyou Office is not affiliated with Hancom.

</details>
