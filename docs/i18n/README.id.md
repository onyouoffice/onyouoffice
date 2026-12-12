<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <b>Bahasa Indonesia</b> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Ini adalah terjemahan. Jika berbeda dari README bahasa Inggris, versi bahasa Inggris yang berlaku.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Ikon Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Bayangkan saja. Agen Anda yang akan membuatnya.

![Versi 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Lisensi AGPL-3.0 atau komersial](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platform macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Unduh](#unduh) · [CLI](#baris-perintah-dan-mcp) · [MCP](#baris-perintah-dan-mcp) · [Situs web](https://onyouoffice.com) · [Privasi](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Chat yang meminta target perpanjangan kontrak Summit Freight diubah menjadi penurunan tarif 5% di Q3 Vendor Review.docx dan FY27 Operations Budget.xlsx, dengan jawaban yang melaporkan proyeksi penghematan tahunan $90,750, di samping tinjauan vendor yang telah direvisi di Docs" width="900">
</p>

Onyou Office adalah paket aplikasi perkantoran desktop gratis dan sumber terbuka untuk macOS, Windows, dan Linux. Aplikasi ini membuka dan menyimpan file `.docx`, `.xlsx`, dan `.pptx` asli, mengedit PDF, Markdown, dan HTML, serta memberi Anda satu chat yang bekerja di semua dokumen yang sedang Anda buka.

## Mengapa Onyou Office

**Satu chat untuk semua dokumen.** Chat ada di Beranda dan terbuka di samping apa pun yang sedang Anda kerjakan (**Show the chat** di bilah tab). Chat membaca dokumen yang Anda buka, mengeditnya langsung di tempat, dan membuat dokumen baru. Saat **Track changes** aktif, editan di Docs masuk sebagai revisi ala Word; Sheets mendapat rumus yang hidup, bukan angka yang ditempel; slide tetap bisa diedit sepenuhnya.

**Gunakan agen yang sudah Anda pakai.** Claude Code, Codex, Cursor, dan agen lain terhubung melalui baris perintah `onyouoffice` dan server MCP untuk membuat serta mengedit file Office asli di komputer Anda. Di dalam aplikasi, obrolan berjalan pada model Claude dengan kunci Anthropic API Anda sendiri atau melalui Onyou AI (segera hadir), pada Codex yang sudah ada di komputer Anda dengan paket ChatGPT Anda, atau dengan kunci Anda sendiri untuk OpenAI, Gemini, dan banyak lagi, termasuk server model lokal.

**File Office asli, lokal lebih dulu.** File dibuka, diedit, disimpan, dan dikonversi di komputer Anda, tanpa akun. Penyimpanan mempertahankan byte asli: hanya bagian yang Anda ubah yang ditulis ulang, sehingga dokumen tetap berfungsi di Word, Excel, dan PowerPoint.

## Lihat lebih dekat

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Tinjauan vendor Q3 yang terbuka di Docs, dengan header, tabel penilaian vendor, dan Track Changes nonaktif">
      <p><b>Docs.</b> Tata letak Word, komentar, dan perubahan terlacak tetap utuh saat dibuka dan disimpan kembali. Minta chat melakukan editan, lalu tinjau sebagai revisi.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Buku kerja anggaran dengan rumus dan diagram di Sheets">
      <p><b>Sheets.</b> Rumus hidup, tabel pivot, dan diagram dalam <code>.xlsx</code> asli, didukung mesin Rust native.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Presentasi perencanaan yang sedang diedit di Slides">
      <p><b>Slides.</b> Presentasi digambar di kanvas sebagai <code>.pptx</code> asli, dengan master, tata letak, dan panduan pintar.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Beranda dengan kotak perintah, saran mulai cepat, dan folder Q4-Planning di bilah samping">
      <p><b>Beranda.</b> Jelaskan apa yang Anda butuhkan, atau buka folder kerja. Pencarian file menemukan dokumen berdasarkan isinya.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Catatan rapat di editor Markdown dalam mode gelap">
      <p><b>Terang, gelap, atau mengikuti sistem.</b> Tema mengubah aplikasi, tidak pernah dokumen Anda: hasil ekspor dan cetak tetap memakai warna file itu sendiri.</p>
    </td>
  </tr>
</table>

Juga tersedia: **PDF** (edit teks langsung di halaman, konversi PDF ke Word, Excel, atau PowerPoint di perangkat), **Markdown** (editor blok di atas file `.md` biasa dengan tautan wiki dan tampilan grafik), dan **HTML** (halaman yang dibuat dari deskripsi, dapat diekspor ke PDF atau Word).

<details>
<summary><b>Format yang didukung</b></summary>

| Format                                         | Dukungan                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Buka, edit, dan simpan secara native, dengan byte asli dipertahankan |
| PDF                                            | Edit teks dan gambar di halaman; konversi ke Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Edit; ekspor ke Word dan PDF                                         |
| `.csv`                                         | Buka di Sheets; Simpan menulis nilai kembali ke `.csv`               |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Dibuka sebagai salinan `.docx`/`.xlsx`/`.pptx` hasil konversi        |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Dibuka sebagai salinan `.docx`/`.xlsx`/`.pptx` hasil konversi        |
| `.hwp`, `.hwpx`                                | Dibuka sebagai salinan `.docx` hasil konversi                        |

Salinan hasil konversi dibuat di komputer Anda; file aslinya tidak pernah diubah. Konversi bersifat satu arah dan dapat menghilangkan fitur yang dimiliki format sumber tetapi tidak dimiliki OOXML; sebagian besar format menampilkan konfirmasi terlebih dahulu.

</details>

## Unduh

| Platform                       | Persyaratan                                           | Unduh                                                                                   |
| ------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [`.dmg` terbaru](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [Penginstal `.exe` terbaru](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Paket terbaru](https://github.com/onyouoffice/onyouoffice/releases/latest)             |

Rilis-rilis pertama belum ditandatangani kode. Di macOS, buka aplikasi sekali, lalu buka **Pengaturan Sistem → Privasi & Keamanan** (System Settings → Privacy & Security) dan pilih **Tetap Buka** (Open Anyway) (di macOS 14 dan versi sebelumnya, klik kanan aplikasi lalu pilih **Buka** (Open) juga bisa). Di Windows, pilih **More info → Run anyway** saat SmartScreen muncul. Setiap rilis menyertakan file `SHA256SUMS` untuk memeriksa unduhan Anda.

<details>
<summary><b>Menginstal di Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Di Chromebook, paket yang sama berjalan di dalam lingkungan Linux; lihat [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Baris perintah dan MCP

Onyou Office menginstal baris perintah `onyouoffice` yang menjalankan mesin yang sama dengan aplikasinya, tanpa membuka jendela. Agen pemrograman menggunakannya melalui skill bawaan atau sebagai server MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** menampilkan agen yang ditemukan di komputer Anda, menginstal skill dengan satu klik, dan menunjukkan pengaturan MCP untuk setiap klien.

<details>
<summary><b>Perintah lainnya</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Setiap perintah mencetak ringkasan satu baris, atau satu objek JSON dengan `--json`. Editan bersifat atomik: operasi yang ditolak membiarkan file tidak tersentuh. Tidak ada panggilan model di dalam `onyouoffice`; hanya `search`, `image`, dan `media` yang memakai penyedia yang dikonfigurasi di aplikasi. Referensi lengkapnya ada di [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` adalah server stdio yang dapat dijalankan klien MCP mana pun (Claude Code, Claude Desktop, Cursor, dan lainnya), dengan satu alat per perintah. Server HTTP lokal di dalam aplikasi (`http://127.0.0.1:3093/mcp`, nonaktif secara default) memungkinkan agen menyusun dokumen Word di tab editor yang terlihat. `onyouoffice mcp --http` menyediakan alat-alat tersebut untuk komputer lain; binding di luar loopback memerlukan `--token`, dan `GENOFFICE_ALLOWED_ROOTS` membatasi folder yang dapat digunakan alat-alat tersebut.

</details>

## Privasi

Tidak ada akun Onyou Office dan tidak ada analitik penggunaan. Data hanya keluar dari komputer Anda melalui fitur yang Anda gunakan:

- **Chat** dikirim ke penyedia AI yang Anda pilih. **Pencarian web** dikirim ke layanan pencarian di Pengaturan; tanpa kunci pencarian, digunakan layanan gratis Parallel, lalu DuckDuckGo.
- **Pemeringkatan ulang pencarian** nonaktif secara default. Jika diaktifkan, kueri, nama file dan folder, serta hingga 20 kutipan singkat dikirim ke layanan pemeringkatan ulang yang Anda pilih (TypeSafe Jev secara default).
- **Hide the selection from AI** bukan jaminan privasi: chat, file yang dibaca dari disk, CLI, dan alat MCP masih dapat melihat teks yang disembunyikan.
- **Pemeriksaan pembaruan** dikirim ke GitHub. **Laporan crash** nonaktif sampai Anda mengaktifkannya. Tautan **Feedback** membuka issue GitHub atau draf email yang sudah berisi versi aplikasi, versi OS, dan arsitektur.

[PRIVACY.md](../../PRIVACY.md) berisi daftar lengkapnya.

<details>
<summary><b>Tanya jawab</b></summary>

**Apakah Onyou Office gratis?** Ya. Onyou Office bersumber terbuka di bawah AGPL-3.0, gratis untuk perorangan dan tim.

**Apakah bisa dipakai secara offline?** Membuka, mengedit, menyimpan, dan mengonversi dokumen sepenuhnya dilakukan secara lokal. Chat, pencarian web, dan alat gambar memerlukan koneksi jaringan ke penyedia yang Anda konfigurasi.

**Bisakah saya memakainya tanpa AI?** Ya. Setiap editor berfungsi tanpa penyedia AI, dan pesan chat hanya dikirim ke penyedia yang Anda siapkan.

**Penyedia AI mana saja yang didukung?** Di dalam aplikasi: model Claude dengan kunci Anthropic API Anda sendiri atau melalui Onyou AI (segera hadir), Codex dengan paket ChatGPT, model lokal melalui Ollama atau LM Studio, atau kunci Anda sendiri untuk OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter, dan lainnya, serta endpoint apa pun yang kompatibel dengan OpenAI. Claude Code terhubung dari arah sebaliknya, melalui MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Apakah file saya tetap berfungsi di Microsoft Office?** Ya. Saat menyimpan, hanya bagian yang Anda ubah yang ditulis ulang; bagian lain dari file disalin byte demi byte.

**Bisakah saya mengonversi PDF ke Word?** Ya, di komputer Anda, dengan OCR sistem untuk halaman hasil pindaian di macOS dan Windows.

</details>

<details>
<summary><b>Pengembangan</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets memerlukan toolchain Rust (`cargo` di PATH) untuk proses pendamping `.xlsx`-nya. Tujuh aplikasi Electron berbagi satu lapisan mesin berupa paket TypeScript; editan diterapkan sebagai patch kecil pada file asli. Lihat [CONTRIBUTING.md](../../CONTRIBUTING.md) untuk tur paket dan pemeriksaan yang harus dilalui setiap perubahan, serta [SECURITY.md](../../SECURITY.md) untuk model keamanannya.

</details>

## Komunitas

Onyou Office masih dalam tahap beta dan masukan Anda ikut membentuknya. Gunakan tombol **Feedback** di aplikasi, buka [issue GitHub](https://github.com/onyouoffice/onyouoffice/issues), atau kirim email ke [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull request belum diterima untuk saat ini; issue sangat kami sambut.

## Lisensi

Onyou Office bersumber terbuka di bawah [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Anda dapat menggunakannya secara gratis, termasuk di tempat kerja, serta mengubah dan membagikannya berdasarkan AGPL-3.0. Distribusi sumber tertutup, penyematan dalam produk tertutup, dan layanan yang di-hosting yang tidak memublikasikan kode sumber yang telah diubah memerlukan lisensi komersial tertulis; [LICENSING.md](../../LICENSING.md) menjelaskan apa yang gratis dan apa yang memerlukan lisensi.

Nama dan logo Onyou Office tidak tercakup dalam lisensi perangkat lunak; lihat [TRADEMARK.md](../../TRADEMARK.md). Fork harus menggunakan nama dan logonya sendiri.

## Ucapan terima kasih

Dibangun di atas GenOffice (Apache-2.0), yang kodenya tetap tunduk pada ketentuan [Apache License 2.0](../../LICENSE-APACHE); lihat [NOTICE](../../NOTICE), dan [CHANGES.md](../../CHANGES.md) untuk file yang kami ubah.

<details>
<summary><b>Proyek sumber terbuka yang kami gunakan</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, melalui @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap dan ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine dan IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), serta font Liberation, Carlito, Caladea, dan Noto CJK (OFL/Apache-2.0). Pemberitahuan pihak ketiga yang disertakan mencantumkan setiap komponen beserta lisensinya (`npm run notices`). "한글", "한컴", "HWP", dan "HWPX" adalah merek dagang terdaftar milik Hancom Inc.; Onyou Office tidak berafiliasi dengan Hancom.

</details>
