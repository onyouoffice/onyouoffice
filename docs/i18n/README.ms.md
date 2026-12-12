<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <b>Bahasa Melayu</b> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Ini ialah terjemahan. Jika terdapat perbezaan dengan README bahasa Inggeris, versi bahasa Inggeris yang terpakai.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Ikon Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Bayangkan sahaja. Ejen anda akan menghasilkannya.

![Versi 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Lesen AGPL-3.0 atau komersial](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platform macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Muat turun](#muat-turun) · [CLI](#baris-arahan-dan-mcp) · [MCP](#baris-arahan-dan-mcp) · [Laman web](https://onyouoffice.com) · [Privasi](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Sembang yang meminta sasaran pembaharuan kontrak Summit Freight dikemas kini kepada pengurangan kadar 5% dalam Q3 Vendor Review.docx dan FY27 Operations Budget.xlsx, dengan jawapan yang melaporkan unjuran penjimatan tahunan $90,750, di sebelah semakan vendor yang telah dikemas kini dalam Docs" width="900">
</p>

Onyou Office ialah suite pejabat desktop percuma dan sumber terbuka untuk macOS, Windows dan Linux. Ia membuka dan menyimpan fail `.docx`, `.xlsx` dan `.pptx` sebenar, menyunting PDF, Markdown dan HTML, serta memberikan anda satu sembang yang berfungsi merentas semua dokumen yang anda buka.

## Mengapa Onyou Office

**Satu sembang untuk semua dokumen.** Sembang terletak di Laman Utama dan dibuka di sebelah apa sahaja yang sedang anda kerjakan (**Show the chat** pada jalur tab). Ia membaca dokumen yang anda buka, menyuntingnya terus di tempatnya dan membina dokumen baharu. Apabila **Track changes** dihidupkan, suntingan dalam Docs masuk sebagai semakan gaya Word; Sheets mendapat formula langsung, bukan nombor yang ditampal; slaid kekal boleh disunting sepenuhnya.

**Gunakan ejen yang sudah anda pakai.** Claude Code, Codex, Cursor dan ejen lain bersambung melalui baris arahan `onyouoffice` dan pelayan MCP untuk mencipta serta menyunting fail Office sebenar pada mesin anda. Di dalam aplikasi, sembang berjalan pada model Claude dengan kunci Anthropic API anda sendiri atau melalui Onyou AI (akan datang), pada Codex yang sedia ada pada komputer anda dengan pelan ChatGPT anda, atau dengan kunci anda sendiri untuk OpenAI, Gemini dan banyak lagi, termasuk pelayan model tempatan.

**Fail Office sebenar, tempatan dahulu.** Fail dibuka, disunting, disimpan dan ditukar pada mesin anda, tanpa akaun. Penyimpanan mengekalkan bait asal: hanya bahagian yang anda ubah ditulis semula, jadi dokumen terus berfungsi dalam Word, Excel dan PowerPoint.

## Lihat dengan lebih dekat

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Semakan vendor Q3 yang dibuka dalam Docs, dengan pengepala, jadual skor vendor dan Track Changes dimatikan">
      <p><b>Docs.</b> Tataletak Word, ulasan dan perubahan yang dijejak kekal utuh apabila dibuka dan disimpan semula. Minta sembang membuat suntingan dan semaknya sebagai semakan.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Buku kerja bajet dengan formula dan carta dalam Sheets">
      <p><b>Sheets.</b> Formula langsung, jadual pangsi dan carta dalam <code>.xlsx</code> sebenar, dikuasakan oleh enjin Rust natif.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Persembahan perancangan yang sedang disunting dalam Slides">
      <p><b>Slides.</b> Persembahan dilukis pada kanvas sebagai <code>.pptx</code> sebenar, dengan induk, tataletak dan panduan pintar.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Laman Utama dengan kotak gesaan, cadangan mula pantas dan folder Q4-Planning di bar sisi">
      <p><b>Laman Utama.</b> Terangkan apa yang anda perlukan, atau buka folder kerja. Carian fail menemui dokumen berdasarkan kandungannya.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Nota mesyuarat dalam editor Markdown dalam mod gelap">
      <p><b>Cerah, gelap atau ikut sistem.</b> Tema mengubah aplikasi, tidak sekali-kali dokumen anda: eksport dan cetakan mengekalkan warna fail itu sendiri.</p>
    </td>
  </tr>
</table>

Turut disertakan: **PDF** (sunting teks terus dalam halaman, tukar PDF kepada Word, Excel atau PowerPoint pada peranti), **Markdown** (editor blok di atas fail `.md` biasa dengan pautan wiki dan paparan graf) dan **HTML** (halaman yang dibina daripada penerangan, boleh dieksport ke PDF atau Word).

<details>
<summary><b>Format yang disokong</b></summary>

| Format                                         | Sokongan                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Buka, sunting dan simpan secara natif, dengan bait asal dikekalkan        |
| PDF                                            | Sunting teks dan imej dalam halaman; tukar kepada Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Sunting; eksport ke Word dan PDF                                          |
| `.csv`                                         | Buka dalam Sheets; Simpan menulis nilai kembali ke `.csv`                 |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Dibuka sebagai salinan `.docx`/`.xlsx`/`.pptx` yang ditukar               |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Dibuka sebagai salinan `.docx`/`.xlsx`/`.pptx` yang ditukar               |
| `.hwp`, `.hwpx`                                | Dibuka sebagai salinan `.docx` yang ditukar                               |

Salinan yang ditukar dibuat pada mesin anda; fail asal tidak pernah diubah. Penukaran ini sehala dan boleh menggugurkan ciri yang ada pada format sumber tetapi tiada pada OOXML; kebanyakan format memaparkan pengesahan terlebih dahulu.

</details>

## Muat turun

| Platform                       | Keperluan                                             | Muat turun                                                                            |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [`.dmg` terkini](https://github.com/onyouoffice/onyouoffice/releases/latest)          |
| **Windows** (x64)              | Windows 10+                                           | [Pemasang `.exe` terkini](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Pakej terkini](https://github.com/onyouoffice/onyouoffice/releases/latest)           |

Keluaran pertama belum ditandatangani kod. Pada macOS, buka aplikasi sekali, kemudian pergi ke **System Settings → Privacy & Security** dan pilih **Open Anyway** (pada macOS 14 dan versi lebih awal, klik kanan aplikasi dan pilih **Open** juga boleh). Pada Windows, pilih **More info → Run anyway** apabila SmartScreen muncul. Setiap keluaran menyertakan fail `SHA256SUMS` untuk menyemak muat turun anda.

<details>
<summary><b>Memasang pada Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Pada Chromebook, pakej yang sama berjalan di dalam persekitaran Linux; lihat [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Baris arahan dan MCP

Onyou Office memasang baris arahan `onyouoffice` yang menjalankan enjin yang sama seperti aplikasinya, tanpa membuka sebarang tetingkap. Ejen pengekodan menggunakannya melalui skill yang disertakan atau sebagai pelayan MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** menyenaraikan ejen yang ditemui pada komputer anda, memasang skill dengan satu klik dan menunjukkan persediaan MCP untuk setiap klien.

<details>
<summary><b>Lebih banyak arahan</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Setiap arahan mencetak ringkasan satu baris, atau satu objek JSON dengan `--json`. Suntingan bersifat atomik: operasi yang ditolak membiarkan fail tidak berubah. Tiada panggilan model berlaku di dalam `onyouoffice`; hanya `search`, `image` dan `media` menggunakan penyedia yang dikonfigurasikan dalam aplikasi. Rujukan penuh terdapat dalam [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` ialah pelayan stdio yang boleh dimulakan oleh mana-mana klien MCP (Claude Code, Claude Desktop, Cursor dan lain-lain), dengan satu alat bagi setiap arahan. Pelayan HTTP tempatan di dalam aplikasi (`http://127.0.0.1:3093/mcp`, dimatikan secara lalai) membolehkan ejen membina dokumen Word dalam tab editor yang kelihatan. `onyouoffice mcp --http` menyediakan alat-alat itu kepada mesin lain; pengikatan di luar loopback memerlukan `--token`, dan `GENOFFICE_ALLOWED_ROOTS` mengehadkan folder yang boleh digunakan oleh alat-alat itu.

</details>

## Privasi

Tiada akaun Onyou Office dan tiada analitik penggunaan. Data hanya keluar dari komputer anda melalui ciri yang anda gunakan:

- **Sembang** dihantar kepada penyedia AI yang anda pilih. **Carian web** dihantar kepada perkhidmatan carian dalam Tetapan; tanpa kunci carian, ia menggunakan perkhidmatan percuma Parallel dan kemudian DuckDuckGo.
- **Penyusunan semula hasil carian** dimatikan secara lalai. Apabila dihidupkan, pertanyaan, nama fail dan folder serta sehingga 20 petikan pendek dihantar kepada perkhidmatan penyusunan semula yang anda pilih (TypeSafe Jev secara lalai).
- **Hide the selection from AI** bukan jaminan privasi: sembang, fail yang dibaca dari cakera, CLI dan alat MCP masih boleh melihat teks yang disembunyikan.
- **Semakan kemas kini** dihantar ke GitHub. **Laporan ranap** dimatikan sehingga anda menghidupkannya. Pautan **Feedback** membuka isu GitHub atau draf e-mel dengan versi aplikasi, versi OS dan seni bina sudah diisi.

[PRIVACY.md](../../PRIVACY.md) mengandungi senarai penuh.

<details>
<summary><b>Soalan lazim</b></summary>

**Adakah Onyou Office percuma?** Ya. Ia sumber terbuka di bawah AGPL-3.0, percuma untuk individu dan pasukan.

**Bolehkah ia digunakan di luar talian?** Membuka, menyunting, menyimpan dan menukar dokumen dilakukan sepenuhnya secara tempatan. Sembang, carian web dan alat imej memerlukan sambungan rangkaian kepada penyedia yang anda konfigurasikan.

**Bolehkah saya menggunakannya tanpa AI?** Ya. Setiap editor berfungsi tanpa penyedia AI, dan mesej sembang hanya dihantar kepada penyedia yang anda tetapkan.

**Penyedia AI mana yang berfungsi?** Di dalam aplikasi: model Claude dengan kunci Anthropic API anda sendiri atau melalui Onyou AI (akan datang), Codex dengan pelan ChatGPT, model tempatan melalui Ollama atau LM Studio, atau kunci anda sendiri untuk OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter dan lain-lain, serta mana-mana endpoint yang serasi dengan OpenAI. Claude Code bersambung dari arah sebaliknya, melalui MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Adakah fail saya masih berfungsi dalam Microsoft Office?** Ya. Penyimpanan hanya menulis semula bahagian yang anda ubah; setiap bahagian lain fail disalin bait demi bait.

**Bolehkah saya menukar PDF kepada Word?** Ya, pada mesin anda, dengan OCR sistem untuk halaman yang diimbas pada macOS dan Windows.

</details>

<details>
<summary><b>Pembangunan</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets memerlukan rantaian alat Rust (`cargo` dalam PATH) untuk proses sampingan `.xlsx`-nya. Tujuh aplikasi Electron berkongsi satu lapisan enjin yang terdiri daripada pakej TypeScript; suntingan digunakan sebagai tampalan kecil pada fail asal. Lihat [CONTRIBUTING.md](../../CONTRIBUTING.md) untuk lawatan pakej dan semakan yang mesti dilepasi oleh setiap perubahan, dan [SECURITY.md](../../SECURITY.md) untuk model keselamatan.

</details>

## Komuniti

Onyou Office masih dalam peringkat beta dan maklum balas anda membentuknya. Gunakan butang **Feedback** dalam aplikasi, buka [isu GitHub](https://github.com/onyouoffice/onyouoffice/issues) atau tulis kepada [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull request tidak diterima buat masa ini; isu amat dialu-alukan.

## Lesen

Onyou Office ialah sumber terbuka di bawah [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Anda boleh menggunakannya secara percuma, termasuk di tempat kerja, serta mengubah dan berkongsinya di bawah AGPL-3.0. Pengedaran sumber tertutup, pembenaman dalam produk tertutup dan perkhidmatan yang dihoskan yang tidak menerbitkan kod sumber yang telah diubah memerlukan lesen komersial bertulis; [LICENSING.md](../../LICENSING.md) menerangkan apa yang percuma dan apa yang memerlukan lesen.

Nama dan logo Onyou Office tidak dilindungi oleh lesen perisian; lihat [TRADEMARK.md](../../TRADEMARK.md). Fork mesti menggunakan nama dan logo sendiri.

## Penghargaan

Dibina di atas GenOffice (Apache-2.0), yang kodnya kekal di bawah terma [Apache License 2.0](../../LICENSE-APACHE); lihat [NOTICE](../../NOTICE), dan [CHANGES.md](../../CHANGES.md) untuk fail yang telah kami ubah.

<details>
<summary><b>Projek sumber terbuka yang menjadi asas kami</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, melalui @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap dan ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine dan IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), serta fon Liberation, Carlito, Caladea dan Noto CJK (OFL/Apache-2.0). Notis pihak ketiga yang disertakan menyenaraikan setiap komponen beserta lesennya (`npm run notices`). "한글", "한컴", "HWP" dan "HWPX" ialah tanda dagangan berdaftar Hancom Inc.; Onyou Office tidak bergabung dengan Hancom.

</details>
