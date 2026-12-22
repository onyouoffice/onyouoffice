<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <b>日本語</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.es.md">Español</a></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office のアイコン" width="72" height="72">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[ダウンロード](#ダウンロード) · [デモを見る](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [Web サイト](https://onyouoffice.com) · [プライバシー](../../PRIVACY.md)

</div>

Onyou Office は、macOS、Windows、Linux 向けの無料のオープンソース デスクトップ オフィス スイートです。本物の `.docx`、`.xlsx`、`.pptx` ファイルを開いて保存でき、PDF、Markdown、HTML を編集でき、開いているドキュメントをまたいで使えるチャットをひとつ備えています。

自宅の仕事部屋の予算が2,500ドルから2,000ドルに。昇降デスクと椅子は残したまま、レイアウトガイド、予算表、プレゼン資料を一度の依頼でまとめて更新します。

<p align="center">
  <a href="../DEMO.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/hero-chat.webp">
      <img src="../assets/readme/home-office-makeover.webp" alt="Home Office Makeover · DOCX + XLSX + PPTX · $2,500 → $2,000" width="960">
    </picture>
  </a>
</p>

<p align="center">
  <a href="../assets/readme/home-office-makeover.mp4?raw=1">英語のデモを見る · 19.4 s</a> ·
  <a href="../assets/readme/home-office-makeover-samples.zip?raw=1">全8ファイルをダウンロード (ZIP)</a> ·
  <a href="../DEMO.md">手順を見る</a>
</p>

<sub>これは翻訳版です。英語版 README と内容が異なる場合は、英語版が優先されます。</sub>

## Onyou Office を選ぶ理由

**保存前に変更内容を比較。** 未保存のファイルを開くと、AI が変更したテキストやセルの値の一部を比較できます。書式はエディターで確認し、ファイルごとに保存するか、AI の編集を取り消します。

**0.9.6** · 文書の横にあるチャットで `+` を押すと、新しい会話を始められます。直前の会話は隣のタブから、ほかの会話は `⌄` の一覧から開けます。**チャットのみ表示** で会話を広げ、ファイルのタブで編集画面に戻れます。

**本物の Office ファイルを、ローカル優先で。** アカウントなしで端末上のファイルを編集できます。クラウドモデルを使う場合は、作業に必要な内容が選択したプロバイダーに送信されます。

## 詳しく見る

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="部屋の5つのエリアを5ページで解説">
      <p><b>Docs</b> · 部屋の5つのエリアを5ページで解説</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="36項目の明細と2つのグラフ">
      <p><b>Sheets</b> · 36項目の明細と2つのグラフ</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="4週間の計画を8枚のスライドで紹介">
      <p><b>Slides</b> · 4週間の計画を8枚のスライドで紹介</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/compare-changes.webp" alt="保存前に予算の変更点を比較">
      <p>保存前に予算の変更点を比較</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/template-fill.webp" alt="記入前と記入後のチェックリストを並べて表示">
      <p>記入前と記入後のチェックリストを並べて表示</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="ダークモードで表紙を確認">
      <p>ダークモードで表紙を確認</p>
    </td>
  </tr>
</table>

ほかにも、**PDF**(ページ上でテキストを編集、PDF を Word、Excel、PowerPoint にデバイス上で変換)、**Markdown**(通常の `.md` ファイルを扱うブロックエディター。Wiki リンクとグラフビューに対応)、**HTML**(説明から作成したページを PDF や Word にエクスポート)を備えています。

### 対応形式

| 形式                                           | 対応内容                                                       |
| ---------------------------------------------- | -------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | ネイティブで開く・編集・保存(バイト単位で元のファイルを保持)   |
| PDF                                            | ページ上でテキストと画像を編集、Word、Excel、PowerPoint に変換 |
| Markdown (`.md`), HTML                         | 編集、Word と PDF にエクスポート                               |
| `.csv`                                         | Sheets で開く。保存すると値を `.csv` に書き戻す                |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | 変換した `.docx`/`.xlsx`/`.pptx` のコピーとして開く            |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | 変換した `.docx`/`.xlsx`/`.pptx` のコピーとして開く            |
| `.hwp`, `.hwpx`                                | 変換した `.docx` のコピーとして開く                            |

**HWP / HWPX → DOCX** · **Sheets → ODS** — ODS 形式でコピーを保存. 変換時に複雑な書式が変わることがあります。使用するアプリで確認してください。

## ダウンロード

| プラットフォーム               | 動作環境                                              | ダウンロード                                                                               |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **macOS** (Apple Silicon)      | macOS 12 以降                                         | [最新の `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)                |
| **Windows** (x64)              | Windows 10 以降                                       | [最新の `.exe` インストーラー](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [最新のパッケージ](https://github.com/onyouoffice/onyouoffice/releases/latest)             |

ダウンロードの照合先 [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · Developer ID · Apple notarization ✓　 Windows · Authenticode ✗

<details>
<summary><b>Linux へのインストール</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Chromebook では、同じパッケージが Linux 環境の中で動作します。[docs/platforms/chromeos.md](../platforms/chromeos.md) を参照してください。

</details>

## コマンドラインと MCP

Onyou Office は `onyouoffice` コマンドラインをインストールします。ウィンドウを開かずに、アプリと同じエンジンを実行できます。コーディングエージェントは、同梱のスキルを通じて、または MCP サーバーとしてこれを利用します。

```bash
onyouoffice convert notes.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** には、パソコン上で見つかったエージェントが一覧表示され、ワンクリックでスキルをインストールでき、クライアントごとの MCP の設定方法も表示されます。

<details>
<summary><b>その他のコマンド</b></summary>

```bash
onyouoffice info notes.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out agenda.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read notes.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render notes.docx --out shots/          # one PNG per page
onyouoffice open agenda.xlsx                          # hand the result to the editor
```

どのコマンドも 1 行の要約を出力し、`--json` を付けると JSON オブジェクトを 1 つ出力します。編集はアトミックで、拒否された操作があればファイルは一切変更されません。`onyouoffice` の内部ではモデルの呼び出しは行われず、`search`、`image`、`media` だけがアプリで設定したプロバイダーを使います。詳しいリファレンスは [packages/cli/README.md](../../packages/cli/README.md) にあります。

**MCP.** `onyouoffice mcp` は、あらゆる MCP クライアント(Claude Code、Claude Desktop、Cursor など)から起動できる stdio サーバーで、コマンドごとに 1 つのツールを提供します。アプリ内のローカル HTTP サーバー(`http://127.0.0.1:3093/mcp`、既定ではオフ)を使うと、エージェントが画面上のエディタータブで Word 文書を作成できます。`onyouoffice mcp --http` は他のマシンにツールを提供します。ループバック以外にバインドするには `--token` が必要で、`GENOFFICE_ALLOWED_ROOTS` でツールが使えるフォルダーを制限できます。

</details>

## プライバシー

Onyou Office のアカウントは任意で、必要なのは Onyou AI を使うときだけです。利用状況の分析は行いません。データがパソコンの外に出るのは、あなたが使う機能を通じてだけです。

- **チャット** は、あなたが選んだ AI プロバイダーに送信されます。**Web 検索** は設定で指定した検索サービスに送信され、検索キーがない場合は Parallel の無料サービス、次に DuckDuckGo を使います。
- **検索結果の再ランキング** は既定ではオフです。オンにすると、検索語、ファイル名とフォルダー名、最大 20 件の短い抜粋が、あなたが選んだ再ランキングサービス(既定は TypeSafe Jev)に送信されます。
- **Hide the selection from AI** はプライバシーを保証するものではありません。チャット、ディスクから読み込まれたファイル、CLI と MCP のツールからは、隠したテキストが引き続き見えます。
- **アップデートの確認** は GitHub に送信されます。**クラッシュレポート** は、あなたがオンにするまでオフです。**Feedback** リンクは、アプリのバージョン、OS のバージョン、アーキテクチャが入力された GitHub Issue またはメールの下書きを開きます。

すべての項目は [PRIVACY.md](../../PRIVACY.md) に記載しています。

<details>
<summary><b>よくある質問</b></summary>

**Onyou Office は無料ですか?** はい。AGPL-3.0 のオープンソースで、個人でもチームでも無料で使えます。

**オフラインでも使えますか?** ドキュメントを開く、編集する、保存する、変換するといった操作はすべてローカルで完結します。チャット、Web 検索、画像ツールには、設定したプロバイダーへのネットワーク接続が必要です。

**AI なしでも使えますか?** はい。どのエディターも AI プロバイダーなしで動作し、チャットのメッセージは設定したプロバイダーにだけ送信されます。

**どの AI プロバイダーが使えますか?** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**保存したファイルは Microsoft Office でも使えますか?** 変換時に複雑な書式が変わることがあります。使用するアプリで確認してください。

**PDF を Word に変換できますか?** はい。あなたのマシン上で変換し、macOS と Windows ではスキャンしたページにシステムの OCR を使います。

</details>

<details>
<summary><b>開発</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets の `.xlsx` サイドカーには Rust ツールチェーン(PATH 上の `cargo`)が必要です。7 つの Electron アプリが、TypeScript パッケージで構成された 1 つのエンジン層を共有しており、編集は元のファイルへの小さなパッチとして適用されます。パッケージの構成とすべての変更が通過すべきチェックについては [CONTRIBUTING.md](../../CONTRIBUTING.md) を、セキュリティモデルについては [SECURITY.md](../../SECURITY.md) を参照してください。

</details>

## コミュニティ

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office はベータ版で、皆さんのフィードバックが製品を形づくります。アプリの **Feedback** ボタンを使うか、[GitHub Issue](https://github.com/onyouoffice/onyouoffice/issues) を作成するか、[support@onyouoffice.com](mailto:support@onyouoffice.com) までご連絡ください。プルリクエストは現在受け付けていませんが、Issue は歓迎します。

## ライセンス

Onyou Office は [GNU Affero General Public License v3.0 only](../../LICENSE)(`AGPL-3.0-only`)のもとで公開されているオープンソースです。仕事での利用を含めて無料で使え、AGPL-3.0 に従って改変・共有できます。ソースを公開しない配布、非公開の製品への組み込み、改変したソースを公開しないホスティングサービスには、書面による商用ライセンスが必要です。何が無料で何にライセンスが必要かは [LICENSING.md](../../LICENSING.md) で説明しています。

Onyou Office の名称とロゴは、ソフトウェアのライセンスの対象外です。[TRADEMARK.md](../../TRADEMARK.md) を参照してください。フォークでは独自の名称とロゴを使う必要があります。

## 謝辞

GenOffice(Apache-2.0)をベースに構築しており、そのコードには引き続き [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE) の条件が適用されます。[NOTICE](../../NOTICE) を参照してください。変更したファイルは [CHANGES.md](../../CHANGES.md) に記載しています。

<details>
<summary><b>利用しているオープンソースプロジェクト</b></summary>

Electron、Univer (Apache-2.0)、PDFium (BSD-3-Clause、@embedpdf/pdfium 経由)、pdf.js (Apache-2.0)、pdf-lib (MIT)、Tiptap と ProseMirror、CodeMirror (MIT)、Konva、HarfBuzz、calamine と IronCalc、libeot (MPL-2.0)、rhwp (MIT)、React (MIT)、Mermaid (MIT)、KaTeX (MIT)、opentype.js (MIT)、JSZip (MIT)、fast-xml-parser (MIT)、Fluent UI System Icons (MIT)、electron-updater (MIT)、そして Liberation、Carlito、Caladea、Noto CJK フォント (OFL/Apache-2.0)。同梱のサードパーティ通知には、すべてのコンポーネントとそのライセンスが記載されています(`npm run notices`)。

</details>

---

<sub>「한글」「한컴」「HWP」「HWPX」は Hancom Inc. の登録商標です。Onyou Office は Hancom とは関係ありません。</sub>
