<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <b>简体中文</b> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.es.md">Español</a></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office 图标" width="72" height="72">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[下载](#下载) · [观看演示](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [官网](https://onyouoffice.com) · [隐私](../../PRIVACY.md)

</div>

Onyou Office 是一款免费、开源的桌面办公套件，支持 macOS、Windows 和 Linux。它可以打开和保存真正的 `.docx`、`.xlsx` 和 `.pptx` 文件，编辑 PDF、Markdown 和 HTML，并提供一个可在所有已打开文档之间使用的聊天。

家庭办公室的改造预算从 2,500 美元降到 2,000 美元。保留升降桌和人体工学椅，用一条指令同时更新设计指南、预算表和演示文稿。

<p align="center">
  <a href="../DEMO.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/hero-chat.webp">
      <img src="../assets/readme/home-office-makeover.webp" alt="Home Office Makeover · DOCX + XLSX + PPTX · $2,500 → $2,000" width="960">
    </picture>
  </a>
</p>

<p align="center">
  <a href="../assets/readme/home-office-makeover.mp4?raw=1">观看英文演示 · 19.4 s</a> ·
  <a href="../assets/readme/home-office-makeover-samples.zip?raw=1">下载全部 8 个文件 (ZIP)</a> ·
  <a href="../DEMO.md">操作指南</a>
</p>

<sub>本文为译文。如与英文 README 不一致，以英文版为准。</sub>

## 为什么选择 Onyou Office

**保存前先对比修改。** 打开尚未保存的文件，预览 AI 修改前后的部分文字或单元格数值。在编辑器中检查格式，然后逐个文件保存或撤销 AI 的修改。

**0.9.6** · 在文档旁的聊天栏中点 `+` 新建对话。点旁边的标签页返回上次对话，或点 `⌄` 查看全部对话。选择 **只看对话** 可展开聊天，点文件标签页即可返回编辑器。

**真正的 Office 文件，本地优先。** 无需账户即可在本机编辑文件。使用云端模型时，任务所需的内容会发送给你选择的服务商。

## 细看

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="用 5 页介绍房间的 5 个区域">
      <p><b>Docs</b> · 用 5 页介绍房间的 5 个区域</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="36 项开支和 2 张图表">
      <p><b>Sheets</b> · 36 项开支和 2 张图表</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="用 8 张幻灯片展示 4 周计划">
      <p><b>Slides</b> · 用 8 张幻灯片展示 4 周计划</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/compare-changes.webp" alt="保存前对比预算变化">
      <p>保存前对比预算变化</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/template-fill.webp" alt="并排查看空白清单和填写后的清单">
      <p>并排查看空白清单和填写后的清单</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="深色模式下的封面幻灯片">
      <p>深色模式下的封面幻灯片</p>
    </td>
  </tr>
</table>

此外还包括：**PDF**（在页面中直接编辑文本，在设备上将 PDF 转换为 Word、Excel 或 PowerPoint）、**Markdown**（基于普通 `.md` 文件的块编辑器，支持 Wiki 链接和关系图视图）以及 **HTML**（根据描述生成页面，可导出为 PDF 或 Word）。

### 支持的格式

| 格式                                           | 支持情况                                               |
| ---------------------------------------------- | ------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | 原生打开、编辑和保存，按字节保留原文件                 |
| PDF                                            | 在页面中编辑文本和图片；转换为 Word、Excel、PowerPoint |
| Markdown (`.md`), HTML                         | 编辑；导出为 Word 和 PDF                               |
| `.csv`                                         | 在 Sheets 中打开；保存时将值写回 `.csv`                |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | 以转换后的 `.docx`/`.xlsx`/`.pptx` 副本打开            |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | 以转换后的 `.docx`/`.xlsx`/`.pptx` 副本打开            |
| `.hwp`, `.hwpx`                                | 以转换后的 `.docx` 副本打开                            |

**HWP / HWPX → DOCX** · **Sheets → ODS** — 另存为 ODS 副本. 转换可能改变复杂格式，请在目标应用中检查结果。

## 下载

| 平台                           | 系统要求                                              | 下载                                                                               |
| ------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12 及以上                                       | [最新 `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)          |
| **Windows** (x64)              | Windows 10 及以上                                     | [最新 `.exe` 安装程序](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [最新软件包](https://github.com/onyouoffice/onyouoffice/releases/latest)           |

下载文件校验清单 [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · Developer ID · Apple notarization ✓　 Windows · Authenticode ✗

<details>
<summary><b>在 Linux 上安装</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

在 Chromebook 上，同样的软件包可在 Linux 环境中运行；参见 [docs/platforms/chromeos.md](../platforms/chromeos.md)。

</details>

## 命令行与 MCP

Onyou Office 会安装 `onyouoffice` 命令行，它运行与应用相同的引擎，无需打开任何窗口。编程智能体可以通过内置的技能使用它，也可以把它作为 MCP 服务器使用。

```bash
onyouoffice convert notes.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** 会列出在你电脑上找到的智能体，一键安装技能，并显示每个客户端的 MCP 配置方法。

<details>
<summary><b>更多命令</b></summary>

```bash
onyouoffice info notes.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out agenda.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read notes.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render notes.docx --out shots/          # one PNG per page
onyouoffice open agenda.xlsx                          # hand the result to the editor
```

每条命令都会输出一行摘要；加上 `--json` 时输出一个 JSON 对象。编辑是原子性的：只要有一个操作被拒绝，文件就保持原样。`onyouoffice` 内部不会调用任何模型；只有 `search`、`image` 和 `media` 会使用应用中配置的服务提供方。完整参考见 [packages/cli/README.md](../../packages/cli/README.md)。

**MCP.** `onyouoffice mcp` 是一个 stdio 服务器，任何 MCP 客户端（Claude Code、Claude Desktop、Cursor 等）都可以启动它，每条命令对应一个工具。应用内置的本地 HTTP 服务器（`http://127.0.0.1:3093/mcp`，默认关闭）可让智能体在可见的编辑器标签页中构建 Word 文档。`onyouoffice mcp --http` 可向其他机器提供这些工具；绑定到回环地址以外时必须使用 `--token`，并可通过 `GENOFFICE_ALLOWED_ROOTS` 限制工具可访问的文件夹。

</details>

## 隐私

Onyou Office 账户是可选的，仅在使用 Onyou AI 时需要。我们不做使用情况分析。只有通过你使用的功能，数据才会离开你的电脑：

- **聊天** 内容发送给你选择的 AI 服务提供方。**网页搜索** 发送到设置中指定的搜索服务；如果没有搜索密钥，则先使用 Parallel 的免费服务，再使用 DuckDuckGo。
- **搜索结果重排序** 默认关闭。开启后，查询内容、文件和文件夹名称，以及最多 20 段简短摘录，会发送到你选择的重排序服务（默认为 TypeSafe Jev）。
- **Hide the selection from AI** 并不是隐私保证：聊天、从磁盘读取的文件、CLI 和 MCP 工具仍然可以看到被隐藏的文本。
- **更新检查** 会连接 GitHub。**崩溃报告** 在你开启之前一直关闭。**Feedback** 链接会打开一个 GitHub Issue 或一封邮件草稿，其中已填好应用版本、操作系统版本和架构。

完整清单见 [PRIVACY.md](../../PRIVACY.md)。

<details>
<summary><b>常见问题</b></summary>

**Onyou Office 免费吗？** 是的。它以 AGPL-3.0 开源，个人和团队均可免费使用。

**可以离线使用吗？** 打开、编辑、保存和转换文档完全在本地进行。聊天、网页搜索和图像工具需要能连接到你所配置的服务提供方的网络。

**不用 AI 也能用吗？** 可以。所有编辑器都无需 AI 服务提供方即可使用，聊天消息只会发送给你设置的服务提供方。

**支持哪些 AI 服务提供方？** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**我的文件在 Microsoft Office 中还能正常使用吗？** 转换可能改变复杂格式，请在目标应用中检查结果。

**可以把 PDF 转换为 Word 吗？** 可以，在你的电脑上完成；在 macOS 和 Windows 上，扫描页面会使用系统 OCR。

</details>

<details>
<summary><b>开发</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets 的 `.xlsx` 辅助进程需要 Rust 工具链（PATH 中有 `cargo`）。七个 Electron 应用共享同一个由 TypeScript 包组成的引擎层；编辑以精确的小补丁形式应用到原文件。包结构介绍以及每项改动都必须通过的检查见 [CONTRIBUTING.md](../../CONTRIBUTING.md)，安全模型见 [SECURITY.md](../../SECURITY.md)。

</details>

## 社区

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office 正处于测试阶段，你的反馈将决定它的走向。可以使用应用中的 **Feedback** 按钮，提交 [GitHub Issue](https://github.com/onyouoffice/onyouoffice/issues)，或发送邮件至 [support@onyouoffice.com](mailto:support@onyouoffice.com)。目前暂不接受 Pull Request，欢迎提交 Issue。

## 许可证

Onyou Office 依据 [GNU Affero General Public License v3.0 only](../../LICENSE)（`AGPL-3.0-only`）开源。你可以免费使用它（包括在工作中使用），并可依据 AGPL-3.0 修改和分享。闭源分发、嵌入闭源产品，以及不公开修改后源代码的托管服务，需要书面商业许可；[LICENSING.md](../../LICENSING.md) 说明了哪些用途免费、哪些需要许可。

Onyou Office 的名称和标志不在软件许可证的范围内；参见 [TRADEMARK.md](../../TRADEMARK.md)。派生项目（fork）必须使用自己的名称和标志。

## 致谢

本项目基于 GenOffice（Apache-2.0）构建，其代码继续适用 [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE) 条款；参见 [NOTICE](../../NOTICE)，我们修改过的文件列于 [CHANGES.md](../../CHANGES.md)。

<details>
<summary><b>我们所依赖的开源项目</b></summary>

Electron、Univer (Apache-2.0)、PDFium (BSD-3-Clause，通过 @embedpdf/pdfium)、pdf.js (Apache-2.0)、pdf-lib (MIT)、Tiptap 和 ProseMirror、CodeMirror (MIT)、Konva、HarfBuzz、calamine 和 IronCalc、libeot (MPL-2.0)、rhwp (MIT)、React (MIT)、Mermaid (MIT)、KaTeX (MIT)、opentype.js (MIT)、JSZip (MIT)、fast-xml-parser (MIT)、Fluent UI System Icons (MIT)、electron-updater (MIT)，以及 Liberation、Carlito、Caladea 和 Noto CJK 字体 (OFL/Apache-2.0)。随附的第三方声明列出了每个组件及其许可证（`npm run notices`）。

</details>

---

<sub>“한글”“한컴”“HWP”和“HWPX”是 Hancom Inc. 的注册商标；Onyou Office 与 Hancom 没有关联。</sub>
