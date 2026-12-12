<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <b>Русский</b> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Это перевод. Если он расходится с README на английском, действует английская версия.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Значок Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Задумайте. Ваши агенты это сделают.

![Версия 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Лицензия AGPL-3.0 или коммерческая](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Платформы macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Скачать](#скачать) · [CLI](#командная-строка-и-mcp) · [MCP](#командная-строка-и-mcp) · [Сайт](https://onyouoffice.com) · [Конфиденциальность](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Чат с просьбой изменить целевой показатель продления договора с Summit Freight на снижение ставки на 5 % сразу в Q3 Vendor Review.docx и FY27 Operations Budget.xlsx; в ответе указана прогнозируемая годовая экономия $90,750, рядом — обновлённый обзор поставщиков в Docs" width="900">
</p>

Onyou Office — бесплатный офисный пакет с открытым исходным кодом для macOS, Windows и Linux. Он открывает и сохраняет настоящие файлы `.docx`, `.xlsx` и `.pptx`, редактирует PDF, Markdown и HTML и даёт вам один чат, который работает со всеми открытыми документами.

## Почему Onyou Office

**Один чат для всех документов.** Чат находится на главном экране и открывается рядом с тем, над чем вы работаете (**Show the chat** в строке вкладок). Он читает открытые документы, редактирует их на месте и создаёт новые. Если включено **Track changes**, правки в Docs приходят как исправления в стиле Word; в Sheets появляются живые формулы, а не вставленные числа; слайды остаются полностью редактируемыми.

**Работайте с агентами, которыми уже пользуетесь.** Claude Code, Codex, Cursor и другие агенты подключаются через командную строку `onyouoffice` и MCP-сервер, чтобы создавать и редактировать настоящие файлы Office на вашем компьютере. Внутри приложения чат работает на моделях Claude с вашим собственным ключом Anthropic API или через Onyou AI (скоро), на уже установленном на вашем компьютере Codex по вашему тарифу ChatGPT или на вашем собственном ключе для OpenAI, Gemini и многих других, включая локальные серверы моделей.

**Настоящие файлы Office, прежде всего локально.** Файлы открываются, редактируются, сохраняются и конвертируются на вашем компьютере, без учётной записи. Сохранение бережёт исходные байты: перезаписывается только то, что вы изменили, поэтому документы продолжают работать в Word, Excel и PowerPoint.

## Подробнее

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Обзор поставщиков за третий квартал, открытый в Docs, с заголовком, таблицей оценки поставщиков и выключенным режимом исправлений">
      <p><b>Docs.</b> Разметка Word, комментарии и исправления сохраняются без потерь при открытии и сохранении. Попросите чат внести правку и просмотрите её как исправления.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Бюджетная книга с формулами и диаграммой в Sheets">
      <p><b>Sheets.</b> Живые формулы, сводные таблицы и диаграммы в настоящем <code>.xlsx</code> на основе нативного движка на Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Редактирование презентации с планом в Slides">
      <p><b>Slides.</b> Презентации отрисовываются на холсте как настоящие <code>.pptx</code>, с образцами слайдов, макетами и умными направляющими.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Главный экран с полем запроса, подсказками для быстрого старта и папкой Q4-Planning на боковой панели">
      <p><b>Главный экран.</b> Опишите, что вам нужно, или откройте рабочую папку. Поиск файлов находит документы по их содержанию.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Заметки со встречи в редакторе Markdown в тёмной теме">
      <p><b>Светлая, тёмная или системная тема.</b> Темы меняют приложение, но не документ: при экспорте и печати сохраняются собственные цвета файла.</p>
    </td>
  </tr>
</table>

Также в комплекте: **PDF** (редактирование текста прямо на странице, конвертация PDF в Word, Excel или PowerPoint на устройстве), **Markdown** (блочный редактор поверх обычных файлов `.md` с вики-ссылками и графом связей) и **HTML** (страницы, созданные по описанию, с экспортом в PDF или Word).

<details>
<summary><b>Поддерживаемые форматы</b></summary>

| Формат                                         | Поддержка                                                                              |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Открытие, редактирование и сохранение в родном формате с сохранением исходных байтов   |
| PDF                                            | Редактирование текста и изображений на странице; конвертация в Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Редактирование; экспорт в Word и PDF                                                   |
| `.csv`                                         | Открытие в Sheets; при сохранении значения записываются обратно в `.csv`               |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Открытие в виде сконвертированной копии `.docx`/`.xlsx`/`.pptx`                        |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Открытие в виде сконвертированной копии `.docx`/`.xlsx`/`.pptx`                        |
| `.hwp`, `.hwpx`                                | Открытие в виде сконвертированной копии `.docx`                                        |

Сконвертированные копии создаются на вашем компьютере; исходный файл никогда не изменяется. Конвертация односторонняя и может потерять возможности, которые есть в исходном формате, но отсутствуют в OOXML; для большинства форматов сначала запрашивается подтверждение.

</details>

## Скачать

| Платформа                      | Требования                                            | Скачать                                                                                   |
| ------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Последний `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [Последний установщик `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Последние пакеты](https://github.com/onyouoffice/onyouoffice/releases/latest)            |

Первые выпуски пока не подписаны. В macOS откройте приложение один раз, затем перейдите в **Системные настройки → Конфиденциальность и безопасность** (System Settings → Privacy & Security) и выберите **Open Anyway** (в macOS 14 и более ранних версиях также можно щёлкнуть приложение правой кнопкой мыши и выбрать **Открыть** (Open)). В Windows, когда появится SmartScreen, выберите **More info → Run anyway**. В каждый выпуск входит файл `SHA256SUMS` для проверки загрузки.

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

**Какие провайдеры ИИ поддерживаются?** В приложении: модели Claude с вашим собственным ключом Anthropic API или через Onyou AI (скоро), Codex с тарифом ChatGPT, локальные модели через Ollama или LM Studio либо ваш собственный ключ для OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter и других, а также любой OpenAI-совместимый endpoint. Claude Code подключается в обратном направлении, через MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Будут ли мои файлы работать в Microsoft Office?** Да. При сохранении перезаписывается только то, что вы изменили; все остальные части файла копируются байт в байт.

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

Onyou Office находится в стадии бета-тестирования, и ваши отзывы определяют его развитие. Используйте кнопку **Feedback** в приложении, создайте [issue на GitHub](https://github.com/onyouoffice/onyouoffice/issues) или напишите на [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull request'ы пока не принимаются; issues приветствуются.

## Лицензия

Onyou Office — открытое ПО под лицензией [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Вы можете пользоваться им бесплатно, в том числе на работе, а также изменять и распространять его на условиях AGPL-3.0. Для распространения с закрытым исходным кодом, встраивания в закрытый продукт и размещённых сервисов, которые не публикуют свой изменённый исходный код, нужна письменная коммерческая лицензия; в [LICENSING.md](../../LICENSING.md) объясняется, что бесплатно, а для чего она нужна.

Название и логотип Onyou Office не подпадают под лицензии на программное обеспечение; см. [TRADEMARK.md](../../TRADEMARK.md). Форки должны использовать собственное название и логотип.

## Благодарности

Основано на GenOffice (Apache-2.0), код которого сохраняет условия [Apache License 2.0](../../LICENSE-APACHE); см. [NOTICE](../../NOTICE), а также [CHANGES.md](../../CHANGES.md) со списком изменённых нами файлов.

<details>
<summary><b>Проекты с открытым исходным кодом, на которых мы строим</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, через @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap и ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine и IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), а также шрифты Liberation, Carlito, Caladea и Noto CJK (OFL/Apache-2.0). Во встроенных уведомлениях о сторонних компонентах перечислен каждый компонент с его лицензией (`npm run notices`). «한글», «한컴», «HWP» и «HWPX» — зарегистрированные товарные знаки Hancom Inc.; Onyou Office не связан с Hancom.

</details>
