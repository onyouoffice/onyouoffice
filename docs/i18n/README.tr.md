<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>Türkçe</b></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.es.md">Español</a> · <a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office simgesi" width="72" height="72">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[İndir](#uygulamayı-indirin) · [Demoyu izleyin](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [Web sitesi](https://onyouoffice.com) · [Gizlilik](../../PRIVACY.md)

</div>

Onyou Office; macOS, Windows ve Linux için ücretsiz, açık kaynaklı bir masaüstü ofis paketidir. Gerçek `.docx`, `.xlsx` ve `.pptx` dosyalarını açıp kaydeder; PDF, Markdown ve HTML dosyalarını düzenler ve açık olan tüm belgelerinizle çalışan tek bir sohbet sunar.

Ev ofisini yenileme bütçesi 2.500 dolardan 2.000 dolara düştü. Yüksekliği ayarlanabilir masayı ve sandalyeyi koruyup kılavuzu, bütçe tablosunu ve sunumu tek istekle güncelleyin.

<p align="center">
  <a href="../DEMO.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/hero-chat.webp">
      <img src="../assets/readme/home-office-makeover.webp" alt="Home Office Makeover · DOCX + XLSX + PPTX · $2,500 → $2,000" width="960">
    </picture>
  </a>
</p>

<p align="center">
  <a href="../assets/readme/home-office-makeover.mp4?raw=1">İngilizce demoyu izle · 19.4 s</a> ·
  <a href="../assets/readme/home-office-makeover-samples.zip?raw=1">8 dosyayı indir (ZIP)</a> ·
  <a href="../DEMO.md">Kılavuz</a>
</p>

<sub>Bu bir çeviridir. İngilizce README ile farklılık olması durumunda İngilizce sürüm geçerlidir.</sub>

## Neden Onyou Office

**Kaydetmeden önce değişiklikleri karşılaştırın.** Kaydedilmemiş bir dosyayı açarak yapay zekânın düzenlediği metin parçalarını veya hücre değerlerini önceki hâlleriyle karşılaştırın. Biçimlendirmeyi düzenleyicide kontrol edin. Her dosyada yapılan değişiklikleri ayrı ayrı kaydedin veya geri alın.

**0.9.6** · Belgenin yanındaki `+` ile yeni sohbet başlatın. Önceki sohbete yan sekmeden dönün veya `⌄` ile listeyi açın. Sohbeti genişletmek için **Yalnızca sohbet** seçeneğine, düzenleyiciye dönmek için dosya sekmesine tıklayın.

**Gerçek Office dosyaları, önce yerel.** Dosyaları hesap açmadan cihazınızda düzenleyebilirsiniz. Bulut modeli kullanırsanız gerekli içerik seçtiğiniz sağlayıcıya gönderilir.

## Daha yakından

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Beş sayfada odanın beş bölümü">
      <p><b>Docs</b> · Beş sayfada odanın beş bölümü</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="36 harcama kalemi ve iki grafik">
      <p><b>Sheets</b> · 36 harcama kalemi ve iki grafik</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Sekiz slaytta dört haftalık plan">
      <p><b>Slides</b> · Sekiz slaytta dört haftalık plan</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/compare-changes.webp" alt="Kaydetmeden önce bütçeleri karşılaştırma">
      <p>Kaydetmeden önce bütçeleri karşılaştırma</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/template-fill.webp" alt="Boş ve doldurulmuş kontrol listeleri yan yana">
      <p>Boş ve doldurulmuş kontrol listeleri yan yana</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Koyu modda başlık slaydı">
      <p>Koyu modda başlık slaydı</p>
    </td>
  </tr>
</table>

Ayrıca şunlar da var: **PDF** (sayfadaki metni düzenleme, PDF'yi cihazda Word, Excel veya PowerPoint'e dönüştürme), **Markdown** (düz `.md` dosyaları üzerinde wiki bağlantıları ve grafik görünümü olan bir blok düzenleyici) ve **HTML** (bir açıklamadan oluşturulan, PDF'ye veya Word'e aktarılabilen sayfalar).

### Desteklenen biçimler

| Biçim                                          | Destek                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Yerel olarak açma, düzenleme ve kaydetme; orijinal baytlar korunur            |
| PDF                                            | Sayfadaki metni ve görselleri düzenleme; Word, Excel, PowerPoint'e dönüştürme |
| Markdown (`.md`), HTML                         | Düzenleme; Word ve PDF'ye aktarma                                             |
| `.csv`                                         | Sheets'te açma; Kaydet, değerleri `.csv` dosyasına geri yazar                 |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Dönüştürülmüş `.docx`/`.xlsx`/`.pptx` kopyası olarak açma                     |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Dönüştürülmüş `.docx`/`.xlsx`/`.pptx` kopyası olarak açma                     |
| `.hwp`, `.hwpx`                                | Dönüştürülmüş `.docx` kopyası olarak açma                                     |

**HWP / HWPX → DOCX** · **Sheets → ODS** — ODS olarak bir kopya kaydet. Sonucu hedef uygulamada kontrol edin. Dönüştürme sırasında biçimlendirme değişebilir.

## Uygulamayı indirin

| Platform                       | Gereksinimler                                         | İndir                                                                                 |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [En son `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)           |
| **Windows** (x64)              | Windows 10+                                           | [En son `.exe` yükleyici](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [En son paketler](https://github.com/onyouoffice/onyouoffice/releases/latest)         |

İndirmeyi doğrulama dosyası [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · Developer ID · Apple notarization ✓　 Windows · Authenticode ✗

<details>
<summary><b>Linux'a kurulum</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Chromebook'ta aynı paketler Linux ortamında çalışır; bkz. [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Komut satırı ve MCP

Onyou Office, uygulamalarla aynı motorları pencere açmadan çalıştıran bir `onyouoffice` komut satırı kurar. Kodlama ajanları bunu birlikte gelen bir skill aracılığıyla veya bir MCP sunucusu olarak kullanır.

```bash
onyouoffice convert notes.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** bilgisayarınızda bulunan ajanları listeler, skill'i tek tıkla kurar ve her istemci için MCP kurulumunu gösterir.

<details>
<summary><b>Diğer komutlar</b></summary>

```bash
onyouoffice info notes.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out agenda.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read notes.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render notes.docx --out shots/          # one PNG per page
onyouoffice open agenda.xlsx                          # hand the result to the editor
```

Her komut tek satırlık bir özet ya da `--json` ile tek bir JSON nesnesi yazdırır. Düzenlemeler atomiktir: reddedilen bir işlem dosyaya dokunmaz. `onyouoffice` içinde hiçbir model çağrısı yapılmaz; yalnızca `search`, `image` ve `media` uygulamada yapılandırılan sağlayıcıyı kullanır. Tam başvuru belgesi [packages/cli/README.md](../../packages/cli/README.md) dosyasındadır.

**MCP.** `onyouoffice mcp`, herhangi bir MCP istemcisinin (Claude Code, Claude Desktop, Cursor ve diğerleri) başlatabileceği, her komut için bir araç sunan bir stdio sunucusudur. Uygulamanın içindeki yerel HTTP sunucusu (`http://127.0.0.1:3093/mcp`, varsayılan olarak kapalı), bir ajanın görünür bir düzenleyici sekmesinde Word belgesi oluşturmasını sağlar. `onyouoffice mcp --http` araçları diğer makinelere sunar; loopback dışında dinlemek için `--token` gerekir ve `GENOFFICE_ALLOWED_ROOTS` araçların kullanabileceği klasörleri sınırlar.

</details>

## Gizlilik

Onyou Office hesabı isteğe bağlıdır ve yalnızca Onyou AI için gerekir. Kullanım analitiği yoktur. Veriler bilgisayarınızdan yalnızca kullandığınız özellikler aracılığıyla çıkar:

- **Sohbet**, seçtiğiniz yapay zekâ sağlayıcısına gider. **Web araması**, Ayarlar'daki arama hizmetine gider; arama anahtarı yoksa Parallel'in ücretsiz hizmetini, ardından DuckDuckGo'yu kullanır.
- **Arama sonuçlarını yeniden sıralama** varsayılan olarak kapalıdır. Açıldığında sorgu, dosya ve klasör adları ve en fazla 20 kısa alıntı seçtiğiniz yeniden sıralama hizmetine gider (varsayılan olarak TypeSafe Jev).
- **Hide the selection from AI** bir gizlilik güvencesi değildir: sohbet, diskten okunan dosyalar, CLI ve MCP araçları gizlenen metni yine de görebilir.
- **Güncelleme denetimleri** GitHub'a gider. **Çökme raporları** siz açana kadar kapalıdır. **Feedback** bağlantıları; uygulama sürümü, işletim sistemi sürümü ve mimari önceden doldurulmuş bir GitHub issue'su veya e-posta taslağı açar.

Tam liste [PRIVACY.md](../../PRIVACY.md) dosyasındadır.

<details>
<summary><b>SSS</b></summary>

**Onyou Office ücretsiz mi?** Evet. AGPL-3.0 kapsamında açık kaynaklıdır; bireyler ve ekipler için ücretsizdir.

**Çevrimdışı çalışır mı?** Belgeleri açma, düzenleme, kaydetme ve dönüştürme tamamen yereldir. Sohbet, web araması ve görsel araçları, yapılandırdığınız sağlayıcıya ağ bağlantısı gerektirir.

**Yapay zekâ olmadan kullanabilir miyim?** Evet. Tüm düzenleyiciler bir yapay zekâ sağlayıcısı olmadan çalışır ve sohbet mesajları yalnızca kurduğunuz sağlayıcıya gider.

**Hangi yapay zekâ sağlayıcıları çalışır?** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**Dosyalarım Microsoft Office'te çalışmaya devam edecek mi?** Sonucu hedef uygulamada kontrol edin. Dönüştürme sırasında biçimlendirme değişebilir.

**PDF'yi Word'e dönüştürebilir miyim?** Evet, kendi bilgisayarınızda; macOS ve Windows'ta taranmış sayfalar için sistem OCR'si kullanılır.

</details>

<details>
<summary><b>Geliştirme</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets, `.xlsx` yardımcı süreci için bir Rust araç zincirine (PATH'te `cargo`) ihtiyaç duyar. Yedi Electron uygulaması, TypeScript paketlerinden oluşan tek bir motor katmanını paylaşır; düzenlemeler özgün dosyaya dar kapsamlı yamalar olarak uygulanır. Paketlerin tanıtımı ve her değişikliğin geçmesi gereken denetimler için [CONTRIBUTING.md](../../CONTRIBUTING.md), güvenlik modeli için [SECURITY.md](../../SECURITY.md) dosyasına bakın.

</details>

## Topluluk

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office beta aşamasında ve geri bildiriminiz ona yön veriyor. Uygulamadaki **Feedback** düğmesini kullanın, bir [GitHub issue'su](https://github.com/onyouoffice/onyouoffice/issues) açın veya [support@onyouoffice.com](mailto:support@onyouoffice.com) adresine yazın. Pull request'ler şimdilik kabul edilmiyor; issue'lar memnuniyetle karşılanır.

## Lisans

Onyou Office, [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`) kapsamında açık kaynaklıdır. İş yeri dahil ücretsiz kullanabilir, AGPL-3.0 koşullarıyla değiştirip paylaşabilirsiniz. Kapalı kaynaklı dağıtım, kapalı bir ürüne gömme ve değiştirilmiş kaynak kodunu yayımlamayan barındırılan hizmetler için yazılı bir ticari lisans gerekir; [LICENSING.md](../../LICENSING.md) neyin ücretsiz olduğunu ve neyin lisans gerektirdiğini açıklar.

Onyou Office adı ve logosu yazılım lisanslarının kapsamında değildir; bkz. [TRADEMARK.md](../../TRADEMARK.md). Fork'lar kendi adlarını ve logolarını kullanmalıdır.

## Teşekkürler

GenOffice (Apache-2.0) üzerine kurulmuştur; onun kodu [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE) koşullarını korur. Bkz. [NOTICE](../../NOTICE); değiştirdiğimiz dosyalar için [CHANGES.md](../../CHANGES.md).

<details>
<summary><b>Üzerine inşa ettiğimiz açık kaynak projeler</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, @embedpdf/pdfium aracılığıyla), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap ve ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine ve IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT) ile Liberation, Carlito, Caladea ve Noto CJK yazı tipleri (OFL/Apache-2.0). Birlikte gelen üçüncü taraf bildirimleri her bileşeni lisansıyla birlikte listeler (`npm run notices`).

</details>

---

<sub>"한글", "한컴", "HWP" ve "HWPX", Hancom Inc.'in tescilli ticari markalarıdır; Onyou Office'in Hancom ile bir bağlantısı yoktur.</sub>
