<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <b>ไทย</b> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>นี่คือฉบับแปล หากเนื้อหาต่างจาก README ภาษาอังกฤษ ให้ยึดฉบับภาษาอังกฤษเป็นหลัก</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="ไอคอน Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

จินตนาการไว้ แล้วเอเจนต์ของคุณจะสร้างขึ้นมาให้

![เวอร์ชัน 0.9.5 เบตา](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![สัญญาอนุญาต AGPL-3.0 หรือเชิงพาณิชย์](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![แพลตฟอร์ม macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[ดาวน์โหลด](#ดาวน์โหลด) · [CLI](#บรรทัดคำสั่งและ-mcp) · [MCP](#บรรทัดคำสั่งและ-mcp) · [เว็บไซต์](https://onyouoffice.com) · [ความเป็นส่วนตัว](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="แชตที่ขอให้อัปเดตเป้าหมายการต่อสัญญากับ Summit Freight เป็นการลดอัตราค่าบริการ 5% ทั้งใน Q3 Vendor Review.docx และ FY27 Operations Budget.xlsx โดยคำตอบรายงานยอดประหยัดต่อปีที่คาดการณ์ไว้ $90,750 อยู่ข้างรายงานทบทวนผู้ขายฉบับแก้ไขใน Docs" width="900">
</p>

Onyou Office คือชุดโปรแกรมสำนักงานบนเดสก์ท็อปที่ใช้ได้ฟรีและเป็นโอเพนซอร์ส สำหรับ macOS, Windows และ Linux เปิดและบันทึกไฟล์ `.docx`, `.xlsx` และ `.pptx` ของจริง แก้ไข PDF, Markdown และ HTML และมีแชตเดียวที่ทำงานได้กับทุกเอกสารที่คุณเปิดอยู่

## ทำไมต้อง Onyou Office

**แชตเดียวสำหรับทุกเอกสาร** แชตอยู่ที่หน้าแรกและเปิดขึ้นข้างงานที่คุณกำลังทำอยู่ (**Show the chat** ในแถบแท็บ) แชตอ่านเอกสารที่คุณเปิดอยู่ แก้ไขในตัวเอกสารโดยตรง และสร้างเอกสารใหม่ได้ เมื่อเปิด **Track changes** การแก้ไขใน Docs จะเข้ามาเป็นรายการแก้ไขแบบ Word ส่วน Sheets จะได้สูตรที่คำนวณจริง ไม่ใช่ตัวเลขที่วางไว้ และสไลด์ยังแก้ไขได้ทุกส่วน

**ใช้เอเจนต์ที่คุณใช้อยู่แล้ว** Claude Code, Codex, Cursor และเอเจนต์อื่นๆ เชื่อมต่อผ่านบรรทัดคำสั่ง `onyouoffice` และเซิร์ฟเวอร์ MCP เพื่อสร้างและแก้ไขไฟล์ Office ของจริงบนเครื่องของคุณ ภายในแอป แชตทำงานบนโมเดล Claude ด้วยคีย์ Anthropic API ของคุณเองหรือผ่าน Onyou AI (เร็วๆ นี้) บน Codex ที่มีอยู่ในคอมพิวเตอร์ของคุณด้วยแพ็กเกจ ChatGPT ของคุณ หรือด้วยคีย์ของคุณเองสำหรับ OpenAI, Gemini และอีกมากมาย รวมถึงเซิร์ฟเวอร์โมเดลในเครื่อง

**ไฟล์ Office ของจริง ทำงานในเครื่องเป็นหลัก** ไฟล์จะถูกเปิด แก้ไข บันทึก และแปลงบนเครื่องของคุณ โดยไม่ต้องมีบัญชี การบันทึกรักษาไบต์เดิมไว้ โดยเขียนใหม่เฉพาะส่วนที่คุณเปลี่ยน เอกสารจึงยังใช้งานได้ใน Word, Excel และ PowerPoint

## ดูให้ละเอียดขึ้น

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="รายงานทบทวนผู้ขายไตรมาส 3 ที่เปิดใน Docs มีส่วนหัว ตารางคะแนนผู้ขาย และปิด Track Changes อยู่">
      <p><b>Docs</b> เลย์เอาต์ ความคิดเห็น และการติดตามการเปลี่ยนแปลงแบบ Word ที่คงอยู่ครบเมื่อเปิดและบันทึกกลับ ขอให้แชตแก้ไขแล้วตรวจทานเป็นรายการแก้ไข</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="สมุดงานงบประมาณที่มีสูตรและแผนภูมิใน Sheets">
      <p><b>Sheets</b> สูตรที่คำนวณจริง ตาราง Pivot และแผนภูมิในไฟล์ <code>.xlsx</code> ของจริง ขับเคลื่อนด้วยเอนจินเนทีฟที่เขียนด้วย Rust</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="งานนำเสนอสำหรับวางแผนที่กำลังแก้ไขใน Slides">
      <p><b>Slides</b> งานนำเสนอที่วาดลงบนแคนวาสเป็นไฟล์ <code>.pptx</code> ของจริง พร้อมต้นแบบสไลด์ เลย์เอาต์ และเส้นนำอัจฉริยะ</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="หน้าแรกที่มีช่องพิมพ์คำสั่ง คำแนะนำสำหรับเริ่มต้นอย่างรวดเร็ว และโฟลเดอร์ Q4-Planning ในแถบด้านข้าง">
      <p><b>หน้าแรก</b> บอกสิ่งที่คุณต้องการ หรือเปิดโฟลเดอร์งาน การค้นหาไฟล์จะหาเอกสารจากเนื้อหาที่อยู่ข้างใน</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="บันทึกการประชุมในตัวแก้ไข Markdown ในโหมดมืด">
      <p><b>สว่าง มืด หรือตามระบบ</b> ธีมเปลี่ยนเฉพาะแอป ไม่เคยเปลี่ยนเอกสารของคุณ การส่งออกและการพิมพ์ยังคงใช้สีของไฟล์เอง</p>
    </td>
  </tr>
</table>

มีมาให้ด้วย: **PDF** (แก้ไขข้อความบนหน้า และแปลง PDF เป็น Word, Excel หรือ PowerPoint บนอุปกรณ์), **Markdown** (ตัวแก้ไขแบบบล็อกบนไฟล์ `.md` ธรรมดา พร้อมลิงก์แบบวิกิและมุมมองกราฟ) และ **HTML** (หน้าเว็บที่สร้างจากคำอธิบาย ส่งออกเป็น PDF หรือ Word ได้)

<details>
<summary><b>รูปแบบไฟล์ที่รองรับ</b></summary>

| รูปแบบ                                         | การรองรับ                                                    |
| ---------------------------------------------- | ------------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | เปิด แก้ไข และบันทึกได้โดยตรง โดยรักษาไบต์เดิมไว้            |
| PDF                                            | แก้ไขข้อความและรูปภาพบนหน้า แปลงเป็น Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | แก้ไข ส่งออกเป็น Word และ PDF                                |
| `.csv`                                         | เปิดใน Sheets การบันทึกจะเขียนค่ากลับลงไฟล์ `.csv`           |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | เปิดเป็นสำเนาที่แปลงเป็น `.docx`/`.xlsx`/`.pptx`             |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | เปิดเป็นสำเนาที่แปลงเป็น `.docx`/`.xlsx`/`.pptx`             |
| `.hwp`, `.hwpx`                                | เปิดเป็นสำเนาที่แปลงเป็น `.docx`                             |

สำเนาที่แปลงแล้วถูกสร้างบนเครื่องของคุณ และไฟล์ต้นฉบับจะไม่ถูกเปลี่ยนแปลง การแปลงเป็นแบบทางเดียวและอาจตัดฟีเจอร์ที่รูปแบบต้นทางมีแต่ OOXML ไม่มี รูปแบบส่วนใหญ่จะขอให้ยืนยันก่อน

</details>

## ดาวน์โหลด

| แพลตฟอร์ม                      | ข้อกำหนด                                              | ดาวน์โหลด                                                                              |
| ------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [`.dmg` ล่าสุด](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [ตัวติดตั้ง `.exe` ล่าสุด](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [แพ็กเกจล่าสุด](https://github.com/onyouoffice/onyouoffice/releases/latest)            |

รุ่นแรกๆ ยังไม่ได้เซ็นโค้ด บน macOS ให้เปิดแอปหนึ่งครั้ง แล้วไปที่ **System Settings → Privacy & Security** และเลือก **Open Anyway** (บน macOS 14 และก่อนหน้า คลิกขวาที่แอปแล้วเลือก **Open** ก็ได้เช่นกัน) บน Windows ให้เลือก **More info → Run anyway** เมื่อ SmartScreen ปรากฏขึ้น แต่ละรุ่นมีไฟล์ `SHA256SUMS` ไว้ตรวจสอบไฟล์ที่ดาวน์โหลด

<details>
<summary><b>การติดตั้งบน Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

บน Chromebook แพ็กเกจเดียวกันนี้ทำงานภายในสภาพแวดล้อม Linux ดู [docs/platforms/chromeos.md](../platforms/chromeos.md)

</details>

## บรรทัดคำสั่งและ MCP

Onyou Office ติดตั้งบรรทัดคำสั่ง `onyouoffice` ที่ใช้เอนจินเดียวกับแอป โดยไม่ต้องเปิดหน้าต่างใดๆ เอเจนต์เขียนโค้ดใช้งานผ่านสกิลที่มาพร้อมกัน หรือใช้เป็นเซิร์ฟเวอร์ MCP

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** แสดงรายการเอเจนต์ที่พบในคอมพิวเตอร์ของคุณ ติดตั้งสกิลได้ในคลิกเดียว และแสดงวิธีตั้งค่า MCP สำหรับแต่ละไคลเอนต์

<details>
<summary><b>คำสั่งเพิ่มเติม</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

ทุกคำสั่งจะพิมพ์สรุปหนึ่งบรรทัด หรืออ็อบเจ็กต์ JSON หนึ่งรายการเมื่อใช้ `--json` การแก้ไขเป็นแบบอะตอมิก: หากการดำเนินการใดถูกปฏิเสธ ไฟล์จะไม่ถูกแตะต้อง ภายใน `onyouoffice` ไม่มีการเรียกโมเดลใดๆ มีเพียง `search`, `image` และ `media` ที่ใช้ผู้ให้บริการที่ตั้งค่าไว้ในแอป เอกสารอ้างอิงฉบับเต็มอยู่ที่ [packages/cli/README.md](../../packages/cli/README.md)

**MCP** `onyouoffice mcp` เป็นเซิร์ฟเวอร์ stdio ที่ไคลเอนต์ MCP ใดก็เริ่มได้ (Claude Code, Claude Desktop, Cursor และอื่นๆ) โดยมีหนึ่งเครื่องมือต่อหนึ่งคำสั่ง เซิร์ฟเวอร์ HTTP ในเครื่องที่อยู่ภายในแอป (`http://127.0.0.1:3093/mcp` ปิดอยู่โดยค่าเริ่มต้น) ช่วยให้เอเจนต์สร้างเอกสาร Word ในแท็บตัวแก้ไขที่มองเห็นได้ `onyouoffice mcp --http` ให้บริการเครื่องมือแก่เครื่องอื่น การผูกนอก loopback ต้องใช้ `--token` และ `GENOFFICE_ALLOWED_ROOTS` จำกัดโฟลเดอร์ที่เครื่องมือใช้ได้

</details>

## ความเป็นส่วนตัว

ไม่มีบัญชี Onyou Office และไม่มีการวิเคราะห์การใช้งาน ข้อมูลจะออกจากคอมพิวเตอร์ของคุณผ่านฟีเจอร์ที่คุณใช้เท่านั้น:

- **แชต** ส่งไปยังผู้ให้บริการ AI ที่คุณเลือก **การค้นหาเว็บ** ส่งไปยังบริการค้นหาที่ตั้งไว้ในการตั้งค่า หากไม่มีคีย์ค้นหา จะใช้บริการฟรีของ Parallel แล้วจึงใช้ DuckDuckGo
- **การจัดอันดับผลการค้นหาใหม่** ปิดอยู่โดยค่าเริ่มต้น เมื่อเปิด คำค้น ชื่อไฟล์และโฟลเดอร์ และข้อความสั้นๆ สูงสุด 20 ช่วงจะถูกส่งไปยังบริการจัดอันดับใหม่ที่คุณเลือก (ค่าเริ่มต้นคือ TypeSafe Jev)
- **Hide the selection from AI** ไม่ได้รับประกันความเป็นส่วนตัว แชต ไฟล์ที่อ่านจากดิสก์ CLI และเครื่องมือ MCP ยังมองเห็นข้อความที่ซ่อนไว้ได้
- **การตรวจหาอัปเดต** ส่งไปยัง GitHub **รายงานข้อขัดข้อง** ปิดอยู่จนกว่าคุณจะเปิด ลิงก์ **Feedback** จะเปิด issue ใน GitHub หรือร่างอีเมลที่กรอกเวอร์ชันแอป เวอร์ชันระบบปฏิบัติการ และสถาปัตยกรรมไว้ให้แล้ว

[PRIVACY.md](../../PRIVACY.md) มีรายการทั้งหมด

<details>
<summary><b>คำถามที่พบบ่อย</b></summary>

**Onyou Office ใช้ฟรีไหม?** ใช่ เป็นโอเพนซอร์สภายใต้ AGPL-3.0 ใช้ได้ฟรีทั้งบุคคลและทีม

**ใช้งานออฟไลน์ได้ไหม?** การเปิด แก้ไข บันทึก และแปลงเอกสารทำงานในเครื่องทั้งหมด แชต การค้นหาเว็บ และเครื่องมือรูปภาพต้องเชื่อมต่อเครือข่ายไปยังผู้ให้บริการที่คุณตั้งค่าไว้

**ใช้งานโดยไม่ใช้ AI ได้ไหม?** ได้ ตัวแก้ไขทุกตัวทำงานได้โดยไม่ต้องมีผู้ให้บริการ AI และข้อความแชตจะส่งไปยังผู้ให้บริการที่คุณตั้งค่าไว้เท่านั้น

**ใช้ผู้ให้บริการ AI รายใดได้บ้าง?** ภายในแอป: โมเดล Claude ด้วยคีย์ Anthropic API ของคุณเองหรือผ่าน Onyou AI (เร็วๆ นี้), Codex กับแพ็กเกจ ChatGPT, โมเดลในเครื่องผ่าน Ollama หรือ LM Studio หรือคีย์ของคุณเองสำหรับ OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter และอื่นๆ รวมถึงเอนด์พอยต์ใดก็ได้ที่เข้ากันได้กับ OpenAI ส่วน Claude Code เชื่อมต่อในทิศทางกลับกันผ่าน MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`)

**ไฟล์ของฉันจะยังใช้ใน Microsoft Office ได้ไหม?** ได้ การบันทึกจะเขียนใหม่เฉพาะส่วนที่คุณเปลี่ยน ส่วนอื่นทั้งหมดของไฟล์จะถูกคัดลอกแบบไบต์ต่อไบต์

**แปลง PDF เป็น Word ได้ไหม?** ได้ บนเครื่องของคุณ โดยใช้ OCR ของระบบสำหรับหน้าที่สแกนบน macOS และ Windows

</details>

<details>
<summary><b>การพัฒนา</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets ต้องใช้ชุดเครื่องมือ Rust (`cargo` ใน PATH) สำหรับโปรเซสเสริมด้าน `.xlsx` แอป Electron เจ็ดตัวใช้ชั้นเอนจินร่วมกันหนึ่งชั้นซึ่งประกอบด้วยแพ็กเกจ TypeScript การแก้ไขจะถูกนำไปใช้เป็นแพตช์เฉพาะจุดบนไฟล์ต้นฉบับ ดู [CONTRIBUTING.md](../../CONTRIBUTING.md) สำหรับภาพรวมของแพ็กเกจและการตรวจสอบที่ทุกการเปลี่ยนแปลงต้องผ่าน และ [SECURITY.md](../../SECURITY.md) สำหรับโมเดลความปลอดภัย

</details>

## ชุมชน

Onyou Office อยู่ในช่วงเบตา และความคิดเห็นของคุณช่วยกำหนดทิศทางของมัน ใช้ปุ่ม **Feedback** ในแอป เปิด [issue บน GitHub](https://github.com/onyouoffice/onyouoffice/issues) หรือเขียนถึง [support@onyouoffice.com](mailto:support@onyouoffice.com) ขณะนี้ยังไม่รับ pull request แต่ยินดีรับ issue

## สัญญาอนุญาต

Onyou Office เป็นโอเพนซอร์สภายใต้ [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`) คุณใช้งานได้ฟรี รวมถึงในที่ทำงาน และแก้ไขและแบ่งปันได้ภายใต้ AGPL-3.0 การแจกจ่ายแบบปิดซอร์ส การฝังในผลิตภัณฑ์แบบปิด และบริการแบบโฮสต์ที่ไม่เผยแพร่ซอร์สโค้ดที่แก้ไขแล้ว ต้องมีสัญญาอนุญาตเชิงพาณิชย์เป็นลายลักษณ์อักษร [LICENSING.md](../../LICENSING.md) อธิบายว่าอะไรใช้ได้ฟรีและอะไรต้องมีสัญญาอนุญาต

ชื่อและโลโก้ Onyou Office ไม่อยู่ภายใต้สัญญาอนุญาตของซอฟต์แวร์ ดู [TRADEMARK.md](../../TRADEMARK.md) ฟอร์กต้องใช้ชื่อและโลโก้ของตัวเอง

## กิตติกรรมประกาศ

สร้างขึ้นบน GenOffice (Apache-2.0) ซึ่งโค้ดยังคงอยู่ภายใต้เงื่อนไขของ [Apache License 2.0](../../LICENSE-APACHE) ดู [NOTICE](../../NOTICE) และ [CHANGES.md](../../CHANGES.md) สำหรับไฟล์ที่เราแก้ไข

<details>
<summary><b>โครงการโอเพนซอร์สที่เราใช้เป็นพื้นฐาน</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause ผ่าน @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap และ ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine และ IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT) และฟอนต์ Liberation, Carlito, Caladea และ Noto CJK (OFL/Apache-2.0) ประกาศของบุคคลที่สามที่รวมมาด้วยระบุทุกคอมโพเนนต์พร้อมสัญญาอนุญาต (`npm run notices`) "한글", "한컴", "HWP" และ "HWPX" เป็นเครื่องหมายการค้าจดทะเบียนของ Hancom Inc. และ Onyou Office ไม่มีส่วนเกี่ยวข้องกับ Hancom

</details>
