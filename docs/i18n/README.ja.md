<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <b>日本語</b> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>これは翻訳版です。英語版 README と内容が異なる場合は、英語版が優先されます。</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office のアイコン" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

思い描くだけで、エージェントが形にします。

![バージョン 0.9.5 ベータ](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![ライセンス AGPL-3.0 または商用](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![対応プラットフォーム macOS、Windows、Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[ダウンロード](#ダウンロード) · [CLI](#コマンドラインと-mcp) · [MCP](#コマンドラインと-mcp) · [Web サイト](https://onyouoffice.com) · [プライバシー](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Q3 Vendor Review.docx と FY27 Operations Budget.xlsx の両方で、Summit Freight の更新目標を料金 5% 引き下げに変更するよう依頼するチャットと、年間の削減見込み額 $90,750 を伝える回答。横には Docs で修正されたベンダーレビューが開いている" width="900">
</p>

Onyou Office は、macOS、Windows、Linux 向けの無料のオープンソース デスクトップ オフィス スイートです。本物の `.docx`、`.xlsx`、`.pptx` ファイルを開いて保存でき、PDF、Markdown、HTML を編集でき、開いているドキュメントをまたいで使えるチャットをひとつ備えています。

## Onyou Office を選ぶ理由

**すべてのドキュメントにひとつのチャット。** チャットはホームにあり、作業中の画面の横にも開けます(タブバーの **Show the chat**)。開いているドキュメントを読み取り、その場で編集し、新しいドキュメントも作成します。**Track changes** をオンにすると、Docs の編集は Word と同じ形式の変更履歴として反映されます。Sheets には貼り付けた数値ではなく生きた数式が入り、スライドはすべて編集可能なまま残ります。

**いつものエージェントをそのまま。** Claude Code、Codex、Cursor などのエージェントは、`onyouoffice` コマンドラインと MCP サーバーを通じて接続し、あなたのマシン上で本物の Office ファイルを作成・編集できます。アプリ内のチャットは、ご自身の Anthropic API キーまたは Onyou AI(近日公開)で Claude モデルを使うか、パソコンにすでにある Codex を ChatGPT のプランで使うか、OpenAI、Gemini をはじめ多くのサービスの自分のキーで動かせます。ローカルのモデルサーバーにも対応しています。

**本物の Office ファイルを、ローカル優先で。** ファイルを開く、編集する、保存する、変換するといった処理はすべてあなたのマシン上で行われ、アカウントは不要です。保存はバイト単位で元のファイルを保ちます。変更した部分だけを書き換えるので、ドキュメントは Word、Excel、PowerPoint でもそのまま使えます。

## 詳しく見る

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs で開いた第 3 四半期のベンダーレビュー。ヘッダーとベンダー評価表があり、変更履歴の記録はオフ">
      <p><b>Docs.</b> Word のレイアウト、コメント、変更履歴を崩さずにやり取りできます。チャットに編集を頼み、変更履歴として確認できます。</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets で開いた、数式とグラフを含む予算ブック">
      <p><b>Sheets.</b> 本物の <code>.xlsx</code> の中で動く数式、ピボットテーブル、グラフ。ネイティブの Rust エンジンが支えます。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides で編集中の企画用プレゼンテーション">
      <p><b>Slides.</b> キャンバスに描画される本物の <code>.pptx</code> のプレゼンテーション。マスター、レイアウト、スマートガイドに対応しています。</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="プロンプト入力欄、クイックスタートの提案、サイドバーの Q4-Planning フォルダーが表示されたホーム画面">
      <p><b>ホーム.</b> 必要なものを説明するか、作業フォルダーを開きます。ファイル検索は、書かれている内容からドキュメントを探します。</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="ダークモードの Markdown エディターで開いた議事録">
      <p><b>ライト、ダーク、システム.</b> テーマが変えるのはアプリだけで、ドキュメントは変えません。エクスポートや印刷ではファイル本来の色が保たれます。</p>
    </td>
  </tr>
</table>

ほかにも、**PDF**(ページ上でテキストを編集、PDF を Word、Excel、PowerPoint にデバイス上で変換)、**Markdown**(通常の `.md` ファイルを扱うブロックエディター。Wiki リンクとグラフビューに対応)、**HTML**(説明から作成したページを PDF や Word にエクスポート)を備えています。

<details>
<summary><b>対応形式</b></summary>

| 形式                                           | 対応内容                                                       |
| ---------------------------------------------- | -------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | ネイティブで開く・編集・保存(バイト単位で元のファイルを保持)   |
| PDF                                            | ページ上でテキストと画像を編集、Word、Excel、PowerPoint に変換 |
| Markdown (`.md`), HTML                         | 編集、Word と PDF にエクスポート                               |
| `.csv`                                         | Sheets で開く。保存すると値を `.csv` に書き戻す                |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | 変換した `.docx`/`.xlsx`/`.pptx` のコピーとして開く            |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | 変換した `.docx`/`.xlsx`/`.pptx` のコピーとして開く            |
| `.hwp`, `.hwpx`                                | 変換した `.docx` のコピーとして開く                            |

変換したコピーはあなたのマシン上で作成され、元のファイルが変更されることはありません。変換は一方向で、元の形式にはあって OOXML にはない機能は失われることがあります。ほとんどの形式では、変換の前に確認が表示されます。

</details>

## ダウンロード

| プラットフォーム               | 動作環境                                              | ダウンロード                                                                               |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **macOS** (Apple Silicon)      | macOS 12 以降                                         | [最新の `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)                |
| **Windows** (x64)              | Windows 10 以降                                       | [最新の `.exe` インストーラー](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [最新のパッケージ](https://github.com/onyouoffice/onyouoffice/releases/latest)             |

初期のリリースには、まだコード署名がありません。macOS では、アプリを一度開いてから **システム設定 → プライバシーとセキュリティ**(System Settings → Privacy & Security)に進み、**このまま開く**(Open Anyway)を選んでください(macOS 14 以前では、アプリを右クリックして **開く**(Open)を選んでも開けます)。Windows では、SmartScreen が表示されたら **More info → Run anyway** を選んでください。各リリースには、ダウンロードしたファイルを確認するための `SHA256SUMS` ファイルが含まれています。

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
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** には、パソコン上で見つかったエージェントが一覧表示され、ワンクリックでスキルをインストールでき、クライアントごとの MCP の設定方法も表示されます。

<details>
<summary><b>その他のコマンド</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

どのコマンドも 1 行の要約を出力し、`--json` を付けると JSON オブジェクトを 1 つ出力します。編集はアトミックで、拒否された操作があればファイルは一切変更されません。`onyouoffice` の内部ではモデルの呼び出しは行われず、`search`、`image`、`media` だけがアプリで設定したプロバイダーを使います。詳しいリファレンスは [packages/cli/README.md](../../packages/cli/README.md) にあります。

**MCP.** `onyouoffice mcp` は、あらゆる MCP クライアント(Claude Code、Claude Desktop、Cursor など)から起動できる stdio サーバーで、コマンドごとに 1 つのツールを提供します。アプリ内のローカル HTTP サーバー(`http://127.0.0.1:3093/mcp`、既定ではオフ)を使うと、エージェントが画面上のエディタータブで Word 文書を作成できます。`onyouoffice mcp --http` は他のマシンにツールを提供します。ループバック以外にバインドするには `--token` が必要で、`GENOFFICE_ALLOWED_ROOTS` でツールが使えるフォルダーを制限できます。

</details>

## プライバシー

Onyou Office のアカウントはなく、利用状況の分析も行いません。データがパソコンの外に出るのは、あなたが使う機能を通じてだけです。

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

**どの AI プロバイダーが使えますか?** アプリ内では、ご自身の Anthropic API キーまたは Onyou AI(近日公開)で使う Claude モデル、ChatGPT のプランで使う Codex、Ollama や LM Studio 経由のローカルモデル、または OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter などの自分のキーが使えます。OpenAI 互換のエンドポイントにも対応しています。Claude Code は逆方向で、MCP 経由で接続します(`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`)。

**保存したファイルは Microsoft Office でも使えますか?** はい。保存時に書き換えるのは変更した部分だけで、ファイルのそれ以外の部分はバイト単位でそのままコピーされます。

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

Onyou Office はベータ版で、皆さんのフィードバックが製品を形づくります。アプリの **Feedback** ボタンを使うか、[GitHub Issue](https://github.com/onyouoffice/onyouoffice/issues) を作成するか、[support@onyouoffice.com](mailto:support@onyouoffice.com) までご連絡ください。プルリクエストは現在受け付けていませんが、Issue は歓迎します。

## ライセンス

Onyou Office は [GNU Affero General Public License v3.0 only](../../LICENSE)(`AGPL-3.0-only`)のもとで公開されているオープンソースです。仕事での利用を含めて無料で使え、AGPL-3.0 に従って改変・共有できます。ソースを公開しない配布、非公開の製品への組み込み、改変したソースを公開しないホスティングサービスには、書面による商用ライセンスが必要です。何が無料で何にライセンスが必要かは [LICENSING.md](../../LICENSING.md) で説明しています。

Onyou Office の名称とロゴは、ソフトウェアのライセンスの対象外です。[TRADEMARK.md](../../TRADEMARK.md) を参照してください。フォークでは独自の名称とロゴを使う必要があります。

## 謝辞

GenOffice(Apache-2.0)をベースに構築しており、そのコードには引き続き [Apache License 2.0](../../LICENSE-APACHE) の条件が適用されます。[NOTICE](../../NOTICE) を参照してください。変更したファイルは [CHANGES.md](../../CHANGES.md) に記載しています。

<details>
<summary><b>利用しているオープンソースプロジェクト</b></summary>

Electron、Univer (Apache-2.0)、PDFium (BSD-3-Clause、@embedpdf/pdfium 経由)、pdf.js (Apache-2.0)、pdf-lib (MIT)、Tiptap と ProseMirror、CodeMirror (MIT)、Konva、HarfBuzz、calamine と IronCalc、libeot (MPL-2.0)、rhwp (MIT)、React (MIT)、Mermaid (MIT)、KaTeX (MIT)、opentype.js (MIT)、JSZip (MIT)、fast-xml-parser (MIT)、Fluent UI System Icons (MIT)、electron-updater (MIT)、そして Liberation、Carlito、Caladea、Noto CJK フォント (OFL/Apache-2.0)。同梱のサードパーティ通知には、すべてのコンポーネントとそのライセンスが記載されています(`npm run notices`)。「한글」「한컴」「HWP」「HWPX」は Hancom Inc. の登録商標です。Onyou Office は Hancom とは関係ありません。

</details>
