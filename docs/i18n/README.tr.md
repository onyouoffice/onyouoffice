<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <b>Türkçe</b> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Bu bir çeviridir. İngilizce README ile farklılık olması durumunda İngilizce sürüm geçerlidir.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office simgesi" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Siz hayal edin. Ajanlarınız yapsın.

![Sürüm 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Lisans AGPL-3.0 veya ticari](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platformlar macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[İndir](#uygulamayı-indirin) · [CLI](#komut-satırı-ve-mcp) · [MCP](#komut-satırı-ve-mcp) · [Web sitesi](https://onyouoffice.com) · [Gizlilik](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Summit Freight yenileme hedefini hem Q3 Vendor Review.docx hem de FY27 Operations Budget.xlsx dosyasında %5 fiyat indirimi olarak güncellemeyi isteyen bir sohbet; yanıt yıllık $90,750 tahmini tasarruf bildiriyor, yanında Docs'ta güncellenmiş tedarikçi değerlendirmesi" width="900">
</p>

Onyou Office; macOS, Windows ve Linux için ücretsiz, açık kaynaklı bir masaüstü ofis paketidir. Gerçek `.docx`, `.xlsx` ve `.pptx` dosyalarını açıp kaydeder; PDF, Markdown ve HTML dosyalarını düzenler ve açık olan tüm belgelerinizle çalışan tek bir sohbet sunar.

## Neden Onyou Office

**Tüm belgeler için tek sohbet.** Sohbet Ana Sayfa'da bulunur ve üzerinde çalıştığınız her şeyin yanında açılır (sekme şeridinde **Show the chat**). Açık belgelerinizi okur, onları yerinde düzenler ve yenilerini oluşturur. **Track changes** açıkken Docs'taki düzenlemeler Word tarzı düzeltmeler olarak gelir; Sheets'e yapıştırılmış sayılar değil canlı formüller girilir; slaytlar tamamen düzenlenebilir kalır.

**Zaten kullandığınız ajanları getirin.** Claude Code, Codex, Cursor ve diğer ajanlar, `onyouoffice` komut satırı ve MCP sunucusu üzerinden bağlanarak bilgisayarınızda gerçek Office dosyaları oluşturur ve düzenler. Uygulamanın içinde sohbet; kendi Anthropic API anahtarınızla ya da Onyou AI (yakında) üzerinden Claude modellerinde, bilgisayarınızda zaten bulunan Codex'te ChatGPT aboneliğinizle ya da yerel model sunucuları dahil OpenAI, Gemini ve daha birçoğu için kendi anahtarınızla çalışır.

**Gerçek Office dosyaları, önce yerel.** Dosyalar hesap gerekmeden bilgisayarınızda açılır, düzenlenir, kaydedilir ve dönüştürülür. Kaydetme orijinal baytları korur: yalnızca değiştirdiğiniz kısım yeniden yazılır, böylece belgeler Word, Excel ve PowerPoint'te çalışmaya devam eder.

## Daha yakından

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs'ta açık bir 3. çeyrek tedarikçi değerlendirmesi; başlık, tedarikçi puan tablosu ve kapalı Değişiklikleri İzle">
      <p><b>Docs.</b> Word düzeni, yorumlar ve izlenen değişiklikler kayıpsız açılıp kaydedilir. Sohbetten bir düzenleme isteyin ve düzeltmeler olarak gözden geçirin.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets'te formüller ve grafik içeren bir bütçe çalışma kitabı">
      <p><b>Sheets.</b> Yerel bir Rust motoruyla desteklenen, gerçek bir <code>.xlsx</code> içinde canlı formüller, pivot tablolar ve grafikler.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides'ta düzenlenen bir planlama sunusu">
      <p><b>Slides.</b> Tuvale çizilen sunular gerçek <code>.pptx</code> dosyalarıdır; asıllar, düzenler ve akıllı kılavuzlar içerir.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="İstem kutusu, hızlı başlangıç önerileri ve kenar çubuğunda Q4-Planning klasörüyle Ana Sayfa">
      <p><b>Ana Sayfa.</b> Neye ihtiyacınız olduğunu anlatın veya bir çalışma klasörü açın. Dosya araması belgeleri içeriklerine göre bulur.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Koyu modda Markdown düzenleyicide toplantı notları">
      <p><b>Açık, koyu veya sistem.</b> Temalar uygulamayı değiştirir, belgenizi asla: dışa aktarma ve yazdırma dosyanın kendi renklerini korur.</p>
    </td>
  </tr>
</table>

Ayrıca şunlar da var: **PDF** (sayfadaki metni düzenleme, PDF'yi cihazda Word, Excel veya PowerPoint'e dönüştürme), **Markdown** (düz `.md` dosyaları üzerinde wiki bağlantıları ve grafik görünümü olan bir blok düzenleyici) ve **HTML** (bir açıklamadan oluşturulan, PDF'ye veya Word'e aktarılabilen sayfalar).

<details>
<summary><b>Desteklenen biçimler</b></summary>

| Biçim                                          | Destek                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Yerel olarak açma, düzenleme ve kaydetme; orijinal baytlar korunur            |
| PDF                                            | Sayfadaki metni ve görselleri düzenleme; Word, Excel, PowerPoint'e dönüştürme |
| Markdown (`.md`), HTML                         | Düzenleme; Word ve PDF'ye aktarma                                             |
| `.csv`                                         | Sheets'te açma; Kaydet, değerleri `.csv` dosyasına geri yazar                 |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Dönüştürülmüş `.docx`/`.xlsx`/`.pptx` kopyası olarak açma                     |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Dönüştürülmüş `.docx`/`.xlsx`/`.pptx` kopyası olarak açma                     |
| `.hwp`, `.hwpx`                                | Dönüştürülmüş `.docx` kopyası olarak açma                                     |

Dönüştürülmüş kopyalar bilgisayarınızda oluşturulur; orijinal dosya asla değiştirilmez. Dönüştürme tek yönlüdür ve kaynak biçimde bulunup OOXML'de bulunmayan özellikleri kaybedebilir; çoğu biçim önce onay ister.

</details>

## Uygulamayı indirin

| Platform                       | Gereksinimler                                         | İndir                                                                                 |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [En son `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)           |
| **Windows** (x64)              | Windows 10+                                           | [En son `.exe` yükleyici](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [En son paketler](https://github.com/onyouoffice/onyouoffice/releases/latest)         |

İlk sürümler henüz kod imzalı değil. macOS'te uygulamayı bir kez açın, ardından **Sistem Ayarları → Gizlilik ve Güvenlik** (System Settings → Privacy & Security) bölümüne gidin ve **Open Anyway** seçeneğini seçin (macOS 14 ve öncesinde uygulamaya sağ tıklayıp **Aç** (Open) seçeneğini seçmek de işe yarar). Windows'ta SmartScreen göründüğünde **More info → Run anyway** seçeneğini seçin. Her sürüm, indirdiğiniz dosyayı doğrulamanız için bir `SHA256SUMS` dosyası içerir.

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
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** bilgisayarınızda bulunan ajanları listeler, skill'i tek tıkla kurar ve her istemci için MCP kurulumunu gösterir.

<details>
<summary><b>Diğer komutlar</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Her komut tek satırlık bir özet ya da `--json` ile tek bir JSON nesnesi yazdırır. Düzenlemeler atomiktir: reddedilen bir işlem dosyaya dokunmaz. `onyouoffice` içinde hiçbir model çağrısı yapılmaz; yalnızca `search`, `image` ve `media` uygulamada yapılandırılan sağlayıcıyı kullanır. Tam başvuru belgesi [packages/cli/README.md](../../packages/cli/README.md) dosyasındadır.

**MCP.** `onyouoffice mcp`, herhangi bir MCP istemcisinin (Claude Code, Claude Desktop, Cursor ve diğerleri) başlatabileceği, her komut için bir araç sunan bir stdio sunucusudur. Uygulamanın içindeki yerel HTTP sunucusu (`http://127.0.0.1:3093/mcp`, varsayılan olarak kapalı), bir ajanın görünür bir düzenleyici sekmesinde Word belgesi oluşturmasını sağlar. `onyouoffice mcp --http` araçları diğer makinelere sunar; loopback dışında dinlemek için `--token` gerekir ve `GENOFFICE_ALLOWED_ROOTS` araçların kullanabileceği klasörleri sınırlar.

</details>

## Gizlilik

Onyou Office hesabı ve kullanım analitiği yoktur. Veriler bilgisayarınızdan yalnızca kullandığınız özellikler aracılığıyla çıkar:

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

**Hangi yapay zekâ sağlayıcıları çalışır?** Uygulamada: kendi Anthropic API anahtarınızla ya da Onyou AI (yakında) üzerinden Claude modelleri, ChatGPT aboneliğiyle Codex, Ollama veya LM Studio üzerinden yerel modeller ya da OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter ve diğerleri için kendi anahtarınız; ayrıca OpenAI uyumlu herhangi bir uç nokta. Claude Code ters yönden, MCP üzerinden bağlanır (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Dosyalarım Microsoft Office'te çalışmaya devam edecek mi?** Evet. Kaydetme yalnızca değiştirdiğiniz kısmı yeniden yazar; dosyanın diğer tüm kısımları bayt bayt kopyalanır.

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

Onyou Office beta aşamasında ve geri bildiriminiz ona yön veriyor. Uygulamadaki **Feedback** düğmesini kullanın, bir [GitHub issue'su](https://github.com/onyouoffice/onyouoffice/issues) açın veya [support@onyouoffice.com](mailto:support@onyouoffice.com) adresine yazın. Pull request'ler şimdilik kabul edilmiyor; issue'lar memnuniyetle karşılanır.

## Lisans

Onyou Office, [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`) kapsamında açık kaynaklıdır. İş yeri dahil ücretsiz kullanabilir, AGPL-3.0 koşullarıyla değiştirip paylaşabilirsiniz. Kapalı kaynaklı dağıtım, kapalı bir ürüne gömme ve değiştirilmiş kaynak kodunu yayımlamayan barındırılan hizmetler için yazılı bir ticari lisans gerekir; [LICENSING.md](../../LICENSING.md) neyin ücretsiz olduğunu ve neyin lisans gerektirdiğini açıklar.

Onyou Office adı ve logosu yazılım lisanslarının kapsamında değildir; bkz. [TRADEMARK.md](../../TRADEMARK.md). Fork'lar kendi adlarını ve logolarını kullanmalıdır.

## Teşekkürler

GenOffice (Apache-2.0) üzerine kurulmuştur; onun kodu [Apache License 2.0](../../LICENSE-APACHE) koşullarını korur. Bkz. [NOTICE](../../NOTICE); değiştirdiğimiz dosyalar için [CHANGES.md](../../CHANGES.md).

<details>
<summary><b>Üzerine inşa ettiğimiz açık kaynak projeler</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, @embedpdf/pdfium aracılığıyla), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap ve ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine ve IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT) ile Liberation, Carlito, Caladea ve Noto CJK yazı tipleri (OFL/Apache-2.0). Birlikte gelen üçüncü taraf bildirimleri her bileşeni lisansıyla birlikte listeler (`npm run notices`). "한글", "한컴", "HWP" ve "HWPX", Hancom Inc.'in tescilli ticari markalarıdır; Onyou Office'in Hancom ile bir bağlantısı yoktur.

</details>
