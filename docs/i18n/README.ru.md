<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>Русский</b></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.es.md">Español</a> · <a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<sub>Это перевод. Если он расходится с README на английском, действует английская версия.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Значок Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[Скачать](#скачать) · [Смотреть демо](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [Сайт](https://onyouoffice.com) · [Конфиденциальность](../../PRIVACY.md)

</div>

Измените название мероприятия в плане, бюджете и презентации в одном чате. Проверьте и сохраните каждый файл отдельно.

<p align="center">
  <a href="../DEMO.md"><img src="../assets/readme/hero-chat.webp" alt="Измените название мероприятия в плане, бюджете и презентации в одном чате. Проверьте и сохраните каждый файл отдельно." width="960"></a>
</p>

<p align="center"><a href="../DEMO.md">Смотреть демо · 16 s</a> · <sub>Ответы модели подготовлены заранее</sub></p>

Onyou Office — бесплатный офисный пакет с открытым исходным кодом для macOS, Windows и Linux. Он открывает и сохраняет настоящие файлы `.docx`, `.xlsx` и `.pptx`, редактирует PDF, Markdown и HTML и даёт вам один чат, который работает со всеми открытыми документами.

## Почему Onyou Office

**Один чат для всех документов.** Чат находится на главном экране и открывается рядом с тем, над чем вы работаете (**Show the chat** в строке вкладок). Он читает открытые документы, редактирует их на месте и создаёт новые. Если включено **Track changes**, правки в Docs приходят как исправления в стиле Word; в Sheets появляются живые формулы, а не вставленные числа; слайды остаются полностью редактируемыми.

**Работайте с агентами, которыми уже пользуетесь.** ChatGPT (Codex) · Google AI (Antigravity) · API · Ollama · LM Studio

**Настоящие файлы Office, прежде всего локально.** Файлы можно редактировать на устройстве без учётной записи. При использовании облачной модели необходимые данные отправляются выбранному провайдеру.

## Подробнее

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs · Harbor Lights">
      <p><b>Docs.</b> Разметка Word, комментарии и исправления сохраняются без потерь при открытии и сохранении. Попросите чат внести правку и просмотрите её как исправления.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets · Harbor Lights · $18,000">
      <p><b>Sheets.</b> Живые формулы, сводные таблицы и диаграммы в настоящем <code>.xlsx</code> на основе нативного движка на Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides · Harbor Lights">
      <p><b>Slides.</b> Презентации отрисовываются на холсте как настоящие <code>.pptx</code>, с образцами слайдов, макетами и умными направляющими.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Home · Event brief.docx, Budget.xlsx, Stage plan.pptx">
      <p><b>Главный экран.</b> Опишите, что вам нужно, или откройте рабочую папку. Поиск файлов находит документы по их содержанию.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Markdown · Harbor Lights">
      <p><b>Светлая, тёмная или системная тема.</b> Темы меняют приложение, но не документ: при экспорте и печати сохраняются собственные цвета файла.</p>
    </td>
  </tr>
</table>

Также в комплекте: **PDF** (редактирование текста прямо на странице, конвертация PDF в Word, Excel или PowerPoint на устройстве), **Markdown** (блочный редактор поверх обычных файлов `.md` с вики-ссылками и графом связей) и **HTML** (страницы, созданные по описанию, с экспортом в PDF или Word).

### Поддерживаемые форматы

| Формат                                         | Поддержка                                                                              |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Открытие, редактирование и сохранение в родном формате с сохранением исходных байтов   |
| PDF                                            | Редактирование текста и изображений на странице; конвертация в Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Редактирование; экспорт в Word и PDF                                                   |
| `.csv`                                         | Открытие в Sheets; при сохранении значения записываются обратно в `.csv`               |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Открытие в виде сконвертированной копии `.docx`/`.xlsx`/`.pptx`                        |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Открытие в виде сконвертированной копии `.docx`/`.xlsx`/`.pptx`                        |
| `.hwp`, `.hwpx`                                | Открытие в виде сконвертированной копии `.docx`                                        |

**HWP / HWPX → DOCX** · **Sheets → ODS** — Сохранить копию в формате ODS. Проверьте результат в целевом приложении. При преобразовании может измениться форматирование.

## Скачать

| Платформа                         | Требования                                            | Скачать                                                                                   |
| --------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon / Intel) | macOS 12+                                             | [Последний `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)                 | Windows 10+                                           | [Последний установщик `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage)    | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Последние пакеты](https://github.com/onyouoffice/onyouoffice/releases/latest)            |

macOS · Apple Silicon (`arm64`) / Intel (`x64`) · Сверьте загруженный файл с [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · ad hoc · Apple notarization ✗　 Windows · Authenticode ✗

<details>
<summary><b>Установка в Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

На Chromebook те же пакеты работают в среде Linux; см. [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Командная строка и MCP

Onyou Office устанавливает командную строку `onyouoffice`, которая запускает те же движки, что и приложения, без открытия окна. Агенты для программирования используют её через встроенный навык (skill) или как MCP-сервер.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** показывает агентов, найденных на вашем компьютере, устанавливает навык одним щелчком и показывает настройку MCP для каждого клиента.

<details>
<summary><b>Другие команды</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Каждая команда выводит однострочную сводку или, с `--json`, один JSON-объект. Правки атомарны: отклонённая операция оставляет файл нетронутым. Внутри `onyouoffice` модели не вызываются; только `search`, `image` и `media` используют провайдера, настроенного в приложении. Полный справочник — в [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` — это stdio-сервер, который может запустить любой MCP-клиент (Claude Code, Claude Desktop, Cursor и другие), с одним инструментом на каждую команду. Локальный HTTP-сервер внутри приложения (`http://127.0.0.1:3093/mcp`, по умолчанию выключен) позволяет агенту создавать документ Word в видимой вкладке редактора. `onyouoffice mcp --http` предоставляет инструменты другим компьютерам; для привязки за пределами loopback требуется `--token`, а `GENOFFICE_ALLOWED_ROOTS` ограничивает папки, которые могут использовать инструменты.

</details>

## Конфиденциальность

У Onyou Office нет учётных записей и аналитики использования. Данные покидают ваш компьютер только через функции, которыми вы пользуетесь:

- **Чат** отправляется выбранному вами провайдеру ИИ. **Веб-поиск** идёт в поисковый сервис, указанный в настройках; без ключа поиска используется бесплатный сервис Parallel, а затем DuckDuckGo.
- **Переранжирование результатов поиска** по умолчанию выключено. Если его включить, запрос, имена файлов и папок и до 20 коротких фрагментов отправляются в выбранный вами сервис переранжирования (по умолчанию TypeSafe Jev).
- **Hide the selection from AI** не гарантирует конфиденциальность: чат, файлы, прочитанные с диска, CLI и инструменты MCP по-прежнему могут видеть скрытый текст.
- **Проверка обновлений** обращается к GitHub. **Отчёты о сбоях** выключены, пока вы их не включите. Ссылки **Feedback** открывают issue на GitHub или черновик письма с уже заполненными версией приложения, версией ОС и архитектурой.

Полный список — в [PRIVACY.md](../../PRIVACY.md).

<details>
<summary><b>Частые вопросы</b></summary>

**Onyou Office бесплатен?** Да. Это открытое ПО под лицензией AGPL-3.0, бесплатное для частных лиц и команд.

**Работает ли он без интернета?** Открытие, редактирование, сохранение и конвертация документов полностью локальны. Чату, веб-поиску и инструментам для изображений нужно сетевое подключение к настроенному вами провайдеру.

**Можно ли пользоваться им без ИИ?** Да. Все редакторы работают без провайдера ИИ, а сообщения чата отправляются только тому провайдеру, которого вы настроили.

**Какие провайдеры ИИ поддерживаются?** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**Будут ли мои файлы работать в Microsoft Office?** Проверьте результат в целевом приложении. При преобразовании может измениться форматирование.

**Можно ли конвертировать PDF в Word?** Да, на вашем компьютере, с системным OCR для отсканированных страниц в macOS и Windows.

</details>

<details>
<summary><b>Разработка</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Для Sheets нужен набор инструментов Rust (`cargo` в PATH) для вспомогательного процесса `.xlsx`. Семь приложений на Electron используют общий слой движков из пакетов на TypeScript; правки применяются к исходному файлу в виде точечных патчей. Обзор пакетов и проверки, которые должно пройти каждое изменение, описаны в [CONTRIBUTING.md](../../CONTRIBUTING.md), модель безопасности — в [SECURITY.md](../../SECURITY.md).

</details>

## Сообщество

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office находится в стадии бета-тестирования, и ваши отзывы определяют его развитие. Используйте кнопку **Feedback** в приложении, создайте [issue на GitHub](https://github.com/onyouoffice/onyouoffice/issues) или напишите на [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull request'ы пока не принимаются; issues приветствуются.

## Лицензия

Onyou Office — открытое ПО под лицензией [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Вы можете пользоваться им бесплатно, в том числе на работе, а также изменять и распространять его на условиях AGPL-3.0. Для распространения с закрытым исходным кодом, встраивания в закрытый продукт и размещённых сервисов, которые не публикуют свой изменённый исходный код, нужна письменная коммерческая лицензия; в [LICENSING.md](../../LICENSING.md) объясняется, что бесплатно, а для чего она нужна.

Название и логотип Onyou Office не подпадают под лицензии на программное обеспечение; см. [TRADEMARK.md](../../TRADEMARK.md). Форки должны использовать собственное название и логотип.

## Благодарности

Основано на GenOffice (Apache-2.0), код которого сохраняет условия [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE); см. [NOTICE](../../NOTICE), а также [CHANGES.md](../../CHANGES.md) со списком изменённых нами файлов.

<details>
<summary><b>Проекты с открытым исходным кодом, на которых мы строим</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, через @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap и ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine и IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), а также шрифты Liberation, Carlito, Caladea и Noto CJK (OFL/Apache-2.0). Во встроенных уведомлениях о сторонних компонентах перечислен каждый компонент с его лицензией (`npm run notices`).

</details>

---

<sub>«한글», «한컴», «HWP» и «HWPX» — зарегистрированные товарные знаки Hancom Inc.; Onyou Office не связан с Hancom.</sub>
