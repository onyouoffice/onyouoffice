<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <b>繁體中文</b></sub></p>

<sub>本文為翻譯版本。如與英文 README 有出入，以英文版為準。</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office 圖示" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

你負責想像，代理程式幫你完成。

![版本 0.9.5 測試版](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![授權 AGPL-3.0 或商業授權](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![平台 macOS、Windows、Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[下載](#下載) · [CLI](#命令列與-mcp) · [MCP](#命令列與-mcp) · [網站](https://onyouoffice.com) · [隱私權](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="一段對話：要求在 Q3 Vendor Review.docx 和 FY27 Operations Budget.xlsx 中，將 Summit Freight 的續約目標都更新為降價 5%，回覆中報告預估每年可節省 $90,750；旁邊是 Docs 中修訂後的供應商評估文件" width="900">
</p>

Onyou Office 是一套免費、開放原始碼的桌面辦公室軟體，支援 macOS、Windows 和 Linux。它能開啟和儲存真正的 `.docx`、`.xlsx` 和 `.pptx` 檔案，編輯 PDF、Markdown 和 HTML，並提供一個能跨所有已開啟文件運作的聊天。

## 為什麼選擇 Onyou Office

**一個聊天，串起所有文件。** 聊天位於首頁，也能在你手邊的工作旁邊開啟（分頁列中的 **Show the chat**）。它會讀取你已開啟的文件，直接就地編輯，也能建立新文件。開啟 **Track changes** 後，Docs 中的編輯會以 Word 式的修訂呈現；Sheets 拿到的是會即時計算的公式，而不是貼上的數字；投影片也始終可以完整編輯。

**沿用你已經在用的代理程式。** Claude Code、Codex、Cursor 等代理程式透過 `onyouoffice` 命令列和 MCP 伺服器連線，就能在你的電腦上建立和編輯真正的 Office 檔案。在應用程式內，聊天可以使用你自己的 Anthropic API 金鑰或透過 Onyou AI（即將推出）執行 Claude 模型，也可以用你電腦上既有的 Codex 搭配 ChatGPT 方案，或使用自己的金鑰串接 OpenAI、Gemini 等眾多服務，本機模型伺服器同樣支援。

**真正的 Office 檔案，本機優先。** 檔案的開啟、編輯、儲存和轉換都在你的電腦上完成，不需要帳號。儲存時會逐位元組保留原檔：只重寫你修改過的部分，因此文件在 Word、Excel 和 PowerPoint 中依然正常運作。

## 深入了解

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="在 Docs 中開啟的第三季供應商評估，包含頁首和供應商評分表，追蹤修訂為關閉狀態">
      <p><b>Docs.</b> Word 版面配置、註解和追蹤修訂在開啟與儲存之間完整保留。請聊天幫你修改，再以修訂的形式審閱。</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="在 Sheets 中開啟、含有公式和圖表的預算活頁簿">
      <p><b>Sheets.</b> 在真正的 <code>.xlsx</code> 中使用即時公式、樞紐分析表和圖表，由原生 Rust 引擎驅動。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="正在 Slides 中編輯的規劃簡報">
      <p><b>Slides.</b> 在畫布上繪製的真正 <code>.pptx</code> 簡報，支援母片、版面配置和智慧參考線。</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="首頁，顯示提示輸入框、快速入門建議，以及側邊欄中的 Q4-Planning 資料夾">
      <p><b>首頁.</b> 描述你需要什麼，或開啟一個工作資料夾。檔案搜尋會依內容找到文件。</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="深色模式下 Markdown 編輯器中的會議記錄">
      <p><b>淺色、深色或依照系統.</b> 主題只會改變應用程式，絕不會改變你的文件：匯出和列印都會保留檔案本身的顏色。</p>
    </td>
  </tr>
</table>

另外還包括：**PDF**（直接在頁面上編輯文字，在裝置上將 PDF 轉換為 Word、Excel 或 PowerPoint）、**Markdown**（建立在純 `.md` 檔案上的區塊編輯器，支援 Wiki 連結和關聯圖檢視）以及 **HTML**（依描述產生頁面，可匯出為 PDF 或 Word）。

<details>
<summary><b>支援的格式</b></summary>

| 格式                                           | 支援程度                                               |
| ---------------------------------------------- | ------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | 原生開啟、編輯和儲存，逐位元組保留原檔                 |
| PDF                                            | 在頁面中編輯文字和圖片；轉換為 Word、Excel、PowerPoint |
| Markdown (`.md`), HTML                         | 編輯；匯出為 Word 和 PDF                               |
| `.csv`                                         | 在 Sheets 中開啟；儲存時會將值寫回 `.csv`              |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | 以轉換後的 `.docx`/`.xlsx`/`.pptx` 副本開啟            |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | 以轉換後的 `.docx`/`.xlsx`/`.pptx` 副本開啟            |
| `.hwp`, `.hwpx`                                | 以轉換後的 `.docx` 副本開啟                            |

轉換後的副本會在你的電腦上產生，原始檔案絕不會被修改。轉換是單向的，來源格式有而 OOXML 沒有的功能可能會遺失；大多數格式會先顯示確認提示。

</details>

## 下載

| 平台                           | 系統需求                                              | 下載                                                                               |
| ------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12 以上                                         | [最新 `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)          |
| **Windows** (x64)              | Windows 10 以上                                       | [最新 `.exe` 安裝程式](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [最新套件](https://github.com/onyouoffice/onyouoffice/releases/latest)             |

最初的幾個版本尚未進行程式碼簽署。在 macOS 上，請先開啟一次 App，再前往 **系統設定 → 隱私權與安全性**（System Settings → Privacy & Security），選擇 **強制打開**（Open Anyway）（在 macOS 14 及更早版本上，也可以按右鍵點一下 App 並選擇 **打開**（Open））。在 Windows 上，出現 SmartScreen 時選擇 **其他資訊 → 仍要執行**（More info → Run anyway）。每個版本都附有 `SHA256SUMS` 檔案，可用來驗證你下載的檔案。

<details>
<summary><b>在 Linux 上安裝</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

在 Chromebook 上，同樣的套件可以在 Linux 環境中執行；請參閱 [docs/platforms/chromeos.md](../platforms/chromeos.md)。

</details>

## 命令列與 MCP

Onyou Office 會安裝 `onyouoffice` 命令列，它執行與應用程式相同的引擎，而且不必開啟任何視窗。程式開發代理程式可透過內建的技能（skill）使用它，或將它當作 MCP 伺服器使用。

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** 會列出在你電腦上找到的代理程式，一鍵安裝技能，並顯示每個用戶端的 MCP 設定方式。

<details>
<summary><b>更多指令</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

每個指令都會輸出一行摘要；加上 `--json` 時則輸出一個 JSON 物件。編輯具備原子性：只要有一個操作被拒絕，檔案就維持原狀。`onyouoffice` 內部不會呼叫任何模型；只有 `search`、`image` 和 `media` 會使用應用程式中設定的服務供應商。完整參考資料請見 [packages/cli/README.md](../../packages/cli/README.md)。

**MCP.** `onyouoffice mcp` 是一個 stdio 伺服器，任何 MCP 用戶端（Claude Code、Claude Desktop、Cursor 等）都能啟動它，每個指令對應一個工具。應用程式內建的本機 HTTP 伺服器（`http://127.0.0.1:3093/mcp`，預設關閉）可讓代理程式在可見的編輯器分頁中建立 Word 文件。`onyouoffice mcp --http` 可將這些工具提供給其他電腦使用；繫結到 loopback 以外的位址時必須使用 `--token`，而 `GENOFFICE_ALLOWED_ROOTS` 可限制工具能使用的資料夾。

</details>

## 隱私權

Onyou Office 沒有帳號，也不做使用情況分析。只有透過你使用的功能，資料才會離開你的電腦：

- **聊天** 內容會傳送給你選擇的 AI 服務供應商。**網頁搜尋** 會傳送到設定中指定的搜尋服務；沒有搜尋金鑰時，會先使用 Parallel 的免費服務，再使用 DuckDuckGo。
- **搜尋結果重新排序** 預設關閉。開啟後，查詢內容、檔案和資料夾名稱，以及最多 20 段簡短摘錄，會傳送到你選擇的重新排序服務（預設為 TypeSafe Jev）。
- **Hide the selection from AI** 並不是隱私權保證：聊天、從磁碟讀取的檔案、CLI 和 MCP 工具仍然看得到被隱藏的文字。
- **更新檢查** 會連線到 GitHub。**當機報告** 在你開啟之前都是關閉的。**Feedback** 連結會開啟一則 GitHub Issue 或一封電子郵件草稿，並預先填入應用程式版本、作業系統版本和架構。

完整清單請見 [PRIVACY.md](../../PRIVACY.md)。

<details>
<summary><b>常見問題</b></summary>

**Onyou Office 免費嗎？** 是的。它依 AGPL-3.0 開放原始碼，個人和團隊都可以免費使用。

**可以離線使用嗎？** 開啟、編輯、儲存和轉換文件完全在本機進行。聊天、網頁搜尋和圖片工具需要能連線到你所設定的服務供應商。

**不用 AI 也能使用嗎？** 可以。所有編輯器都不需要 AI 服務供應商就能運作，聊天訊息也只會傳送給你設定的服務供應商。

**支援哪些 AI 服務供應商？** 在應用程式內：使用你自己的 Anthropic API 金鑰或透過 Onyou AI（即將推出）執行的 Claude 模型、搭配 ChatGPT 方案的 Codex、透過 Ollama 或 LM Studio 執行的本機模型，或使用你自己的金鑰串接 OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter 等，以及任何相容於 OpenAI 的端點。Claude Code 則反向透過 MCP 連線（`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`）。

**我的檔案在 Microsoft Office 中還能正常使用嗎？** 可以。儲存時只會重寫你修改過的部分，檔案的其餘部分都會逐位元組原樣複製。

**可以將 PDF 轉換成 Word 嗎？** 可以，而且在你的電腦上完成；在 macOS 和 Windows 上，掃描頁面會使用系統內建的 OCR。

</details>

<details>
<summary><b>開發</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets 的 `.xlsx` 輔助程序需要 Rust 工具鏈（PATH 中要有 `cargo`）。七個 Electron 應用程式共用同一個由 TypeScript 套件組成的引擎層；編輯會以範圍精確的小型修補套用到原始檔案。套件導覽以及每項變更都必須通過的檢查請見 [CONTRIBUTING.md](../../CONTRIBUTING.md)，安全模型請見 [SECURITY.md](../../SECURITY.md)。

</details>

## 社群

Onyou Office 目前處於測試階段，你的意見回饋將決定它的發展方向。歡迎使用應用程式中的 **Feedback** 按鈕、提交 [GitHub Issue](https://github.com/onyouoffice/onyouoffice/issues)，或寫信至 [support@onyouoffice.com](mailto:support@onyouoffice.com)。目前暫不接受 Pull Request，但非常歡迎提交 Issue。

## 授權

Onyou Office 依 [GNU Affero General Public License v3.0 only](../../LICENSE)（`AGPL-3.0-only`）開放原始碼。你可以免費使用它（包括在工作上使用），並依 AGPL-3.0 修改和分享。閉源散布、嵌入閉源產品，以及未公開修改後原始碼的託管服務，都需要書面商業授權；[LICENSING.md](../../LICENSING.md) 說明了哪些用途免費、哪些需要授權。

Onyou Office 的名稱和標誌不在軟體授權條款的涵蓋範圍內；請參閱 [TRADEMARK.md](../../TRADEMARK.md)。分支專案（fork）必須使用自己的名稱和標誌。

## 致謝

本專案以 GenOffice（Apache-2.0）為基礎，其程式碼仍適用 [Apache License 2.0](../../LICENSE-APACHE) 條款；請參閱 [NOTICE](../../NOTICE)，我們修改過的檔案則列於 [CHANGES.md](../../CHANGES.md)。

<details>
<summary><b>我們所使用的開放原始碼專案</b></summary>

Electron、Univer (Apache-2.0)、PDFium (BSD-3-Clause，透過 @embedpdf/pdfium)、pdf.js (Apache-2.0)、pdf-lib (MIT)、Tiptap 和 ProseMirror、CodeMirror (MIT)、Konva、HarfBuzz、calamine 和 IronCalc、libeot (MPL-2.0)、rhwp (MIT)、React (MIT)、Mermaid (MIT)、KaTeX (MIT)、opentype.js (MIT)、JSZip (MIT)、fast-xml-parser (MIT)、Fluent UI System Icons (MIT)、electron-updater (MIT)，以及 Liberation、Carlito、Caladea 和 Noto CJK 字型 (OFL/Apache-2.0)。隨附的第三方聲明列出了每個元件及其授權（`npm run notices`）。「한글」、「한컴」、「HWP」和「HWPX」是 Hancom Inc. 的註冊商標；Onyou Office 與 Hancom 沒有任何關聯。

</details>
