<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>العربية</b></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.es.md">Español</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<sub>هذه ترجمة. إذا اختلفت عن ملف README باللغة الإنجليزية، فالنسخة الإنجليزية هي المعتمدة.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="أيقونة Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[التنزيل](#التنزيل) · [شاهد العرض](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [الموقع الإلكتروني](https://onyouoffice.com) · [الخصوصية](../../PRIVACY.md)

</div>

<div dir="rtl">

غيّر اسم الفعالية في الخطة والميزانية والعرض التقديمي ضمن محادثة واحدة. راجع كل ملف واحفظه على حدة.

<p align="center">
  <a href="../DEMO.md"><img src="../assets/readme/hero-chat.webp" alt="غيّر اسم الفعالية في الخطة والميزانية والعرض التقديمي ضمن محادثة واحدة. راجع كل ملف واحفظه على حدة." width="960"></a>
</p>

<p align="center"><a href="../DEMO.md">شاهد العرض · 16 s</a> · <sub>ردود النموذج معدّة مسبقًا</sub></p>

Onyou Office حزمة مكتبية مجانية ومفتوحة المصدر لسطح المكتب تعمل على macOS وWindows وLinux. تفتح ملفات `.docx` و`.xlsx` و`.pptx` الحقيقية وتحفظها، وتحرّر ملفات PDF وMarkdown وHTML، وتمنحك محادثة واحدة تعمل عبر كل المستندات المفتوحة لديك.

## لماذا Onyou Office

**محادثة واحدة لكل المستندات.** توجد المحادثة في الصفحة الرئيسية وتُفتح بجانب أي شيء تعمل عليه (**Show the chat** في شريط علامات التبويب). تقرأ المستندات المفتوحة لديك، وتعدّلها في مكانها، وتنشئ مستندات جديدة. عند تفعيل **Track changes**، تصل تعديلات Docs على هيئة مراجعات بأسلوب Word؛ ويحصل Sheets على صيغ حيّة لا أرقام ملصقة؛ وتبقى الشرائح قابلة للتحرير بالكامل.

**استخدم الوكلاء الذين تعتمد عليهم بالفعل.** ChatGPT (Codex) · Google AI (Antigravity) · API · Ollama · LM Studio

**ملفات Office حقيقية، محليًا أولًا.** يمكنك تعديل الملفات محليًا دون حساب. عند استخدام نموذج سحابي، يُرسل المحتوى اللازم إلى مزوّد الخدمة الذي تختاره.

## نظرة أقرب

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs · Harbor Lights">
      <p><b>Docs.</b> تخطيط Word والتعليقات والتغييرات المتعقَّبة، محفوظة دون فقد عند الفتح والحفظ. اطلب تعديلًا من المحادثة وراجعه على هيئة مراجعات.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets · Harbor Lights · $18,000">
      <p><b>Sheets.</b> صيغ حيّة وجداول محورية ومخططات في ملف <code>.xlsx</code> حقيقي، يدعمها محرك أصلي مكتوب بلغة Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides · Harbor Lights">
      <p><b>Slides.</b> عروض تقديمية تُرسم على اللوحة كملفات <code>.pptx</code> حقيقية، مع الشرائح الرئيسية والتخطيطات والأدلة الذكية.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Home · Event brief.docx, Budget.xlsx, Stage plan.pptx">
      <p><b>الصفحة الرئيسية.</b> صِف ما تحتاجه، أو افتح مجلد عمل. يعثر البحث في الملفات على المستندات حسب ما تحتويه.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Markdown · Harbor Lights">
      <p><b>فاتح أو داكن أو حسب النظام.</b> تغيّر السمات مظهر التطبيق، لا مستندك أبدًا: تحتفظ عمليات التصدير والطباعة بألوان الملف نفسه.</p>
    </td>
  </tr>
</table>

ويتضمن أيضًا: **PDF** (تحرير النص داخل الصفحة، وتحويل PDF إلى Word أو Excel أو PowerPoint على الجهاز)، و**Markdown** (محرر كتل فوق ملفات `.md` النصية العادية مع روابط ويكي وعرض بياني)، و**HTML** (صفحات تُبنى من وصف، وتُصدَّر إلى PDF أو Word).

### التنسيقات المدعومة

| التنسيق                                        | الدعم                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | فتح وتحرير وحفظ بشكل أصلي، مع الحفاظ على البايتات الأصلية          |
| PDF                                            | تحرير النص والصور داخل الصفحة؛ التحويل إلى Word وExcel وPowerPoint |
| Markdown (`.md`), HTML                         | تحرير؛ تصدير إلى Word وPDF                                         |
| `.csv`                                         | فتح في Sheets؛ الحفظ يكتب القيم مرة أخرى في ملف `.csv`             |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | فتح كنسخة محوّلة بصيغة `.docx`/`.xlsx`/`.pptx`                     |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | فتح كنسخة محوّلة بصيغة `.docx`/`.xlsx`/`.pptx`                     |
| `.hwp`, `.hwpx`                                | فتح كنسخة محوّلة بصيغة `.docx`                                     |

**HWP / HWPX → DOCX** · **Sheets → ODS** — حفظ نسخة بتنسيق ODS. تحقق من النتيجة في التطبيق المستهدف. قد يتغير التنسيق عند التحويل.

## التنزيل

| المنصة                            | المتطلبات                                             | التنزيل                                                                         |
| --------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon / Intel) | macOS 12+                                             | [أحدث ملف `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)   |
| **Windows** (x64)                 | Windows 10+                                           | [أحدث مثبّت `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage)    | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [أحدث الحزم](https://github.com/onyouoffice/onyouoffice/releases/latest)        |

macOS · Apple Silicon (`arm64`) / Intel (`x64`) · تحقق من التنزيل باستخدام [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · ad hoc · Apple notarization ✗　 Windows · Authenticode ✗

<details>
<summary><b>التثبيت على Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

على Chromebook، تعمل الحزم نفسها داخل بيئة Linux؛ راجع [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## سطر الأوامر وMCP

يثبّت Onyou Office سطر الأوامر `onyouoffice` الذي يشغّل المحركات نفسها التي تستخدمها التطبيقات، دون فتح أي نافذة. يستخدمه وكلاء البرمجة عبر مهارة (skill) مرفقة أو كخادم MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

تعرض **Settings → Integrations** الوكلاء الموجودين على حاسوبك، وتثبّت المهارة بنقرة واحدة، وتعرض إعداد MCP لكل عميل.

<details>
<summary><b>مزيد من الأوامر</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

يطبع كل أمر ملخصًا من سطر واحد، أو كائن JSON واحدًا مع `--json`. التعديلات ذرّية: العملية المرفوضة تترك الملف دون تغيير. لا يحدث أي استدعاء لنموذج داخل `onyouoffice`؛ فقط `search` و`image` و`media` تستخدم المزوّد المضبوط في التطبيق. المرجع الكامل موجود في [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** الأمر `onyouoffice mcp` خادم stdio يمكن لأي عميل MCP تشغيله (Claude Code وClaude Desktop وCursor وغيرها)، مع أداة واحدة لكل أمر. يتيح خادم HTTP محلي داخل التطبيق (`http://127.0.0.1:3093/mcp`، معطّل افتراضيًا) لأي وكيل بناء مستند Word في علامة تبويب محرر ظاهرة. يقدّم `onyouoffice mcp --http` الأدوات لأجهزة أخرى؛ ويتطلب الربط خارج loopback الخيار `--token`، ويحدّ `GENOFFICE_ALLOWED_ROOTS` من المجلدات التي يمكن للأدوات استخدامها.

</details>

## الخصوصية

لا يوجد حساب Onyou Office ولا تحليلات استخدام. لا تغادر البيانات حاسوبك إلا عبر الميزات التي تستخدمها:

- تذهب **المحادثة** إلى مزوّد الذكاء الاصطناعي الذي تختاره. ويذهب **البحث على الويب** إلى خدمة البحث المحددة في الإعدادات؛ ودون مفتاح بحث يستخدم خدمة Parallel المجانية ثم DuckDuckGo.
- **إعادة ترتيب نتائج البحث** معطّلة افتراضيًا. عند تفعيلها، يُرسَل الاستعلام وأسماء الملفات والمجلدات وما يصل إلى 20 مقتطفًا قصيرًا إلى خدمة إعادة الترتيب التي تختارها (TypeSafe Jev افتراضيًا).
- **Hide the selection from AI** ليس ضمانًا للخصوصية: لا تزال المحادثة والملفات المقروءة من القرص وCLI وأدوات MCP قادرة على رؤية النص المخفي.
- تذهب **عمليات التحقق من التحديثات** إلى GitHub. **تقارير الأعطال** معطّلة حتى تفعّلها. تفتح روابط **Feedback** بلاغًا (issue) على GitHub أو مسودة بريد إلكتروني مع تعبئة إصدار التطبيق وإصدار نظام التشغيل والبنية مسبقًا.

يحتوي [PRIVACY.md](../../PRIVACY.md) على القائمة الكاملة.

<details>
<summary><b>الأسئلة الشائعة</b></summary>

**هل Onyou Office مجاني؟** نعم. إنه مفتوح المصدر بموجب AGPL-3.0، ومجاني للأفراد والفرق.

**هل يعمل دون اتصال بالإنترنت؟** فتح المستندات وتحريرها وحفظها وتحويلها يتم محليًا بالكامل. تحتاج المحادثة والبحث على الويب وأدوات الصور إلى اتصال شبكي بالمزوّد الذي تضبطه.

**هل يمكنني استخدامه دون ذكاء اصطناعي؟** نعم. يعمل كل محرر دون مزوّد ذكاء اصطناعي، ولا تذهب رسائل المحادثة إلا إلى المزوّد الذي تُعدّه.

**ما مزوّدو الذكاء الاصطناعي المدعومون؟** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**هل ستظل ملفاتي تعمل في Microsoft Office؟** تحقق من النتيجة في التطبيق المستهدف. قد يتغير التنسيق عند التحويل.

**هل يمكنني تحويل PDF إلى Word؟** نعم، على جهازك، مع التعرّف الضوئي على الحروف (OCR) المدمج في النظام للصفحات الممسوحة ضوئيًا على macOS وWindows.

</details>

<details>
<summary><b>التطوير</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

يحتاج Sheets إلى سلسلة أدوات Rust (`cargo` في PATH) لعمليته المساعدة الخاصة بملفات `.xlsx`. تتشارك سبعة تطبيقات Electron طبقة محركات واحدة من حزم TypeScript؛ وتُطبَّق التعديلات كرقع محدودة على الملف الأصلي. راجع [CONTRIBUTING.md](../../CONTRIBUTING.md) للتعرّف على الحزم والفحوص التي يجب أن يجتازها كل تغيير، و[SECURITY.md](../../SECURITY.md) لنموذج الأمان.

</details>

## المجتمع

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office في مرحلة تجريبية، وملاحظاتك هي ما يشكّله. استخدم زر **Feedback** في التطبيق، أو افتح [بلاغًا على GitHub](https://github.com/onyouoffice/onyouoffice/issues)، أو اكتب إلى [support@onyouoffice.com](mailto:support@onyouoffice.com). لا تُقبل طلبات الدمج (pull requests) حاليًا؛ والبلاغات مرحّب بها.

## الترخيص

Onyou Office مفتوح المصدر بموجب [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). يمكنك استخدامه مجانًا، بما في ذلك في العمل، وتعديله ومشاركته وفق AGPL-3.0. أما التوزيع مغلق المصدر، والتضمين في منتج مغلق، والخدمات المستضافة التي لا تنشر شيفرتها المصدرية المعدّلة، فتحتاج إلى ترخيص تجاري مكتوب؛ ويشرح [LICENSING.md](../../LICENSING.md) ما هو مجاني وما يحتاج إلى ترخيص.

لا تشمل تراخيص البرنامج اسم Onyou Office وشعاره؛ راجع [TRADEMARK.md](../../TRADEMARK.md). يجب أن تستخدم النسخ المشتقة (forks) اسمها وشعارها الخاصين بها.

## شكر وتقدير

مبني على GenOffice (Apache-2.0)، وتحتفظ شيفرته بشروط [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE)؛ راجع [NOTICE](../../NOTICE)، و[CHANGES.md](../../CHANGES.md) لمعرفة الملفات التي عدّلناها.

<details>
<summary><b>مشاريع مفتوحة المصدر نعتمد عليها</b></summary>

Electron، وUniver (Apache-2.0)، وPDFium (BSD-3-Clause، عبر @embedpdf/pdfium)، وpdf.js (Apache-2.0)، وpdf-lib (MIT)، وTiptap وProseMirror، وCodeMirror (MIT)، وKonva، وHarfBuzz، وcalamine وIronCalc، وlibeot (MPL-2.0)، وrhwp (MIT)، وReact (MIT)، وMermaid (MIT)، وKaTeX (MIT)، وopentype.js (MIT)، وJSZip (MIT)، وfast-xml-parser (MIT)، وFluent UI System Icons (MIT)، وelectron-updater (MIT)، والخطوط Liberation وCarlito وCaladea وNoto CJK (OFL/Apache-2.0). تسرد إشعارات الأطراف الثالثة المرفقة كل مكوّن مع ترخيصه (`npm run notices`).

</details>

<sub>«한글» و«한컴» و«HWP» و«HWPX» علامات تجارية مسجّلة لشركة Hancom Inc.؛ وOnyou Office غير تابع لـ Hancom.</sub>

</div>
