<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <b>עברית</b> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>זהו תרגום. אם הוא שונה מקובץ ה-README באנגלית, הגרסה האנגלית היא הקובעת.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="הסמל של Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

דמיינו את זה. הסוכנים שלכם ייצרו את זה.

![גרסה 0.9.5 בטא](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![רישיון AGPL-3.0 או מסחרי](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![פלטפורמות macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[הורדה](#הורדה) · [CLI](#שורת-הפקודה-ו-mcp) · [MCP](#שורת-הפקודה-ו-mcp) · [אתר](https://onyouoffice.com) · [פרטיות](../../PRIVACY.md)

</div>

<div dir="rtl">

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="צ'אט שמבקש לעדכן את יעד חידוש החוזה של Summit Freight להפחתת תעריף של 5% גם ב-Q3 Vendor Review.docx וגם ב-FY27 Operations Budget.xlsx, עם תשובה שמדווחת על חיסכון שנתי צפוי של $90,750, לצד סקירת הספקים המעודכנת ב-Docs" width="900">
</p>

Onyou Office היא חבילה משרדית חינמית בקוד פתוח למחשבים שולחניים, עבור macOS, Windows ו-Linux. היא פותחת ושומרת קובצי `.docx`, `.xlsx` ו-`.pptx` אמיתיים, עורכת PDF, Markdown ו-HTML, ונותנת לכם צ'אט אחד שעובד על פני כל המסמכים הפתוחים.

## למה Onyou Office

**צ'אט אחד לכל המסמכים.** הצ'אט נמצא במסך הבית ונפתח לצד כל מה שאתם עובדים עליו (**Show the chat** בשורת הכרטיסיות). הוא קורא את המסמכים הפתוחים, עורך אותם במקום ויוצר מסמכים חדשים. כש-**Track changes** מופעל, עריכות ב-Docs מגיעות כשינויים מסומנים בסגנון Word; ב-Sheets מתקבלות נוסחאות חיות ולא מספרים מודבקים; והשקפים נשארים ניתנים לעריכה מלאה.

**הביאו את הסוכנים שאתם כבר משתמשים בהם.** Claude Code, Codex, Cursor וסוכנים אחרים מתחברים דרך שורת הפקודה `onyouoffice` ושרת ה-MCP כדי ליצור ולערוך קובצי Office אמיתיים במחשב שלכם. בתוך האפליקציה, הצ'אט פועל על מודלי Claude עם מפתח Anthropic API משלכם או דרך Onyou AI (בקרוב), על ה-Codex שכבר נמצא במחשב שלכם עם המינוי שלכם ל-ChatGPT, או עם מפתח משלכם עבור OpenAI, Gemini ועוד רבים, כולל שרתי מודלים מקומיים.

**קובצי Office אמיתיים, מקומי קודם כול.** קבצים נפתחים, נערכים, נשמרים ומומרים במחשב שלכם, בלי חשבון. השמירה משמרת את הבייטים המקוריים: רק מה ששיניתם נכתב מחדש, כך שהמסמכים ממשיכים לעבוד ב-Word, Excel ו-PowerPoint.

## מבט מקרוב

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="סקירת ספקים לרבעון השלישי פתוחה ב-Docs, עם כותרת עליונה, טבלת דירוג ספקים ומעקב שינויים כבוי">
      <p><b>Docs.</b> פריסת Word, הערות ושינויים במעקב, נשמרים במלואם בפתיחה ובשמירה. בקשו מהצ'אט עריכה ובדקו אותה כשינויים מסומנים.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="חוברת תקציב עם נוסחאות ותרשים ב-Sheets">
      <p><b>Sheets.</b> נוסחאות חיות, טבלאות ציר ותרשימים בקובץ <code>.xlsx</code> אמיתי, על גבי מנוע Rust מקורי.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="מצגת תכנון בעריכה ב-Slides">
      <p><b>Slides.</b> מצגות שמצוירות על הקנבס כקובצי <code>.pptx</code> אמיתיים, עם תבניות בסיס, פריסות וקווי עזר חכמים.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="מסך הבית עם תיבת ההנחיה, הצעות להתחלה מהירה והתיקייה Q4-Planning בסרגל הצד">
      <p><b>בית.</b> תארו מה אתם צריכים, או פתחו תיקיית עבודה. חיפוש הקבצים מוצא מסמכים לפי מה שכתוב בהם.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="סיכום פגישה בעורך Markdown במצב כהה">
      <p><b>בהיר, כהה או לפי המערכת.</b> ערכות נושא משנות את האפליקציה, אף פעם לא את המסמך: ייצוא והדפסה שומרים על הצבעים של הקובץ עצמו.</p>
    </td>
  </tr>
</table>

כלולים גם: **PDF** (עריכת טקסט בתוך הדף, והמרת PDF ל-Word, Excel או PowerPoint במכשיר), **Markdown** (עורך בלוקים מעל קובצי `.md` פשוטים, עם קישורי ויקי ותצוגת גרף) ו-**HTML** (דפים שנבנים מתיאור, עם ייצוא ל-PDF או ל-Word).

<details>
<summary><b>פורמטים נתמכים</b></summary>

| פורמט                                          | תמיכה                                                       |
| ---------------------------------------------- | ----------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | פתיחה, עריכה ושמירה באופן מקורי, תוך שימור הבייטים המקוריים |
| PDF                                            | עריכת טקסט ותמונות בתוך הדף; המרה ל-Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | עריכה; ייצוא ל-Word ול-PDF                                  |
| `.csv`                                         | פתיחה ב-Sheets; השמירה כותבת את הערכים בחזרה לקובץ `.csv`   |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | פתיחה כעותק מומר בפורמט `.docx`/`.xlsx`/`.pptx`             |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | פתיחה כעותק מומר בפורמט `.docx`/`.xlsx`/`.pptx`             |
| `.hwp`, `.hwpx`                                | פתיחה כעותק מומר בפורמט `.docx`                             |

עותקים מומרים נוצרים במחשב שלכם; הקובץ המקורי אף פעם לא משתנה. ההמרה היא חד-כיוונית ועלולה לאבד תכונות שקיימות בפורמט המקור אך לא ב-OOXML; רוב הפורמטים מבקשים אישור לפני כן.

</details>

## הורדה

| פלטפורמה                       | דרישות                                                | הורדה                                                                             |
| ------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [קובץ `.dmg` האחרון](https://github.com/onyouoffice/onyouoffice/releases/latest)  |
| **Windows** (x64)              | Windows 10+                                           | [מתקין `.exe` האחרון](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [החבילות האחרונות](https://github.com/onyouoffice/onyouoffice/releases/latest)    |

הגרסאות הראשונות עדיין אינן חתומות דיגיטלית. ב-macOS, פתחו את האפליקציה פעם אחת, ואז עברו אל **System Settings → Privacy & Security** ובחרו **Open Anyway** (ב-macOS 14 ומטה אפשר גם ללחוץ על האפליקציה בלחצן הימני ולבחור **Open**). ב-Windows, בחרו **More info → Run anyway** כשמופיע SmartScreen. כל גרסה כוללת קובץ `SHA256SUMS` לאימות ההורדה.

<details>
<summary><b>התקנה ב-Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

ב-Chromebook, אותן חבילות פועלות בתוך סביבת Linux; ראו [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## שורת הפקודה ו-MCP

Onyou Office מתקינה את שורת הפקודה `onyouoffice`, שמריצה את אותם מנועים כמו האפליקציות, בלי לפתוח חלון. סוכני תכנות משתמשים בה דרך skill מצורף או כשרת MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** מציג את הסוכנים שנמצאו במחשב שלכם, מתקין את ה-skill בלחיצה אחת ומציג את הגדרת ה-MCP לכל לקוח.

<details>
<summary><b>פקודות נוספות</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

כל פקודה מדפיסה סיכום בשורה אחת, או אובייקט JSON יחיד עם `--json`. העריכות אטומיות: פעולה שנדחתה משאירה את הקובץ ללא שינוי. אין קריאה למודל בתוך `onyouoffice`; רק `search`, `image` ו-`media` משתמשות בספק שהוגדר באפליקציה. התיעוד המלא נמצא ב-[packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` הוא שרת stdio שכל לקוח MCP יכול להפעיל (Claude Code, Claude Desktop, Cursor ואחרים), עם כלי אחד לכל פקודה. שרת HTTP מקומי בתוך האפליקציה (`http://127.0.0.1:3093/mcp`, כבוי כברירת מחדל) מאפשר לסוכן לבנות מסמך Word בכרטיסיית עורך גלויה. `onyouoffice mcp --http` מגיש את הכלים למחשבים אחרים; האזנה מחוץ ל-loopback מחייבת `--token`, ו-`GENOFFICE_ALLOWED_ROOTS` מגביל את התיקיות שהכלים יכולים להשתמש בהן.

</details>

## פרטיות

אין חשבון Onyou Office ואין ניתוח נתוני שימוש. נתונים יוצאים מהמחשב שלכם רק דרך תכונות שאתם משתמשים בהן:

- **הצ'אט** נשלח לספק ה-AI שבחרתם. **חיפוש באינטרנט** נשלח לשירות החיפוש שמוגדר בהגדרות; בלי מפתח חיפוש הוא משתמש בשירות החינמי של Parallel ואחר כך ב-DuckDuckGo.
- **דירוג מחדש של תוצאות חיפוש** כבוי כברירת מחדל. כשהוא מופעל, השאילתה, שמות הקבצים והתיקיות ועד 20 קטעים קצרים נשלחים לשירות הדירוג מחדש שבחרתם (TypeSafe Jev כברירת מחדל).
- **Hide the selection from AI** אינו ערובה לפרטיות: הצ'אט, קבצים שנקראים מהדיסק, ה-CLI וכלי ה-MCP עדיין יכולים לראות את הטקסט המוסתר.
- **בדיקות עדכונים** נשלחות ל-GitHub. **דוחות קריסה** כבויים עד שתפעילו אותם. הקישורים של **Feedback** פותחים issue ב-GitHub או טיוטת אימייל שבה גרסת האפליקציה, גרסת מערכת ההפעלה והארכיטקטורה כבר ממולאות.

[PRIVACY.md](../../PRIVACY.md) מכיל את הרשימה המלאה.

<details>
<summary><b>שאלות נפוצות</b></summary>

**האם Onyou Office חינמית?** כן. היא בקוד פתוח תחת AGPL-3.0, וחינמית ליחידים ולצוותים.

**האם היא עובדת בלי חיבור לאינטרנט?** פתיחה, עריכה, שמירה והמרה של מסמכים מתבצעות באופן מקומי לחלוטין. הצ'אט, החיפוש באינטרנט וכלי התמונות זקוקים לחיבור רשת לספק שהגדרתם.

**אפשר להשתמש בה בלי AI?** כן. כל העורכים עובדים בלי ספק AI, והודעות הצ'אט נשלחות רק לספק שהגדרתם.

**אילו ספקי AI נתמכים?** בתוך האפליקציה: מודלי Claude עם מפתח Anthropic API משלכם או דרך Onyou AI (בקרוב), Codex עם מינוי ChatGPT, מודלים מקומיים דרך Ollama או LM Studio, או מפתח משלכם עבור OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter ואחרים, וכן כל נקודת קצה שתואמת ל-OpenAI. Claude Code מתחבר בכיוון ההפוך, דרך MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**הקבצים שלי ימשיכו לעבוד ב-Microsoft Office?** כן. השמירה כותבת מחדש רק את מה ששיניתם; כל שאר חלקי הקובץ מועתקים בייט אחר בייט.

**אפשר להמיר PDF ל-Word?** כן, במחשב שלכם, עם ה-OCR של המערכת לדפים סרוקים ב-macOS וב-Windows.

</details>

<details>
<summary><b>פיתוח</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets דורש ערכת כלים של Rust (`cargo` ב-PATH) עבור תהליך העזר שלו ל-`.xlsx`. שבע אפליקציות Electron חולקות שכבת מנועים אחת של חבילות TypeScript; העריכות מוחלות כטלאים ממוקדים על הקובץ המקורי. ראו [CONTRIBUTING.md](../../CONTRIBUTING.md) לסיור בחבילות ולבדיקות שכל שינוי חייב לעבור, ואת [SECURITY.md](../../SECURITY.md) למודל האבטחה.

</details>

## קהילה

Onyou Office נמצאת בגרסת בטא, והמשוב שלכם מעצב אותה. השתמשו בכפתור **Feedback** באפליקציה, פתחו [issue ב-GitHub](https://github.com/onyouoffice/onyouoffice/issues) או כתבו אל [support@onyouoffice.com](mailto:support@onyouoffice.com). בקשות משיכה (pull requests) אינן מתקבלות כרגע; issues יתקבלו בברכה.

## רישיון

Onyou Office היא קוד פתוח תחת [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). אפשר להשתמש בה בחינם, גם בעבודה, ולשנות ולשתף אותה בהתאם ל-AGPL-3.0. הפצה בקוד סגור, הטמעה במוצר סגור ושירותים מתארחים שאינם מפרסמים את קוד המקור ששינו דורשים רישיון מסחרי בכתב; [LICENSING.md](../../LICENSING.md) מסביר מה חינמי ומה דורש רישיון כזה.

השם והלוגו של Onyou Office אינם מכוסים ברישיונות התוכנה; ראו [TRADEMARK.md](../../TRADEMARK.md). פורקים (forks) חייבים להשתמש בשם ובלוגו משלהם.

## תודות

מבוסס על GenOffice (Apache-2.0), שהקוד שלו נשאר תחת תנאי [Apache License 2.0](../../LICENSE-APACHE); ראו [NOTICE](../../NOTICE), ואת [CHANGES.md](../../CHANGES.md) לרשימת הקבצים ששינינו.

<details>
<summary><b>פרויקטי קוד פתוח שעליהם אנחנו בונים</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, דרך @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap ו-ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine ו-IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), והגופנים Liberation, Carlito, Caladea ו-Noto CJK (OFL/Apache-2.0). הודעות צד שלישי המצורפות מפרטות כל רכיב עם הרישיון שלו (`npm run notices`). "한글", "한컴", "HWP" ו-"HWPX" הם סימנים מסחריים רשומים של Hancom Inc.; Onyou Office אינה קשורה ל-Hancom.

</details>

</div>
