<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <b>Čeština</b> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Toto je překlad. Pokud se liší od anglického README, platí anglická verze.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Ikona Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Vymyslete to. Vaši agenti to udělají.

![Verze 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Licence AGPL-3.0 nebo komerční](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platformy macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Stažení](#stažení) · [CLI](#příkazový-řádek-a-mcp) · [MCP](#příkazový-řádek-a-mcp) · [Web](https://onyouoffice.com) · [Soukromí](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Chat s žádostí o změnu cíle obnovení smlouvy se Summit Freight na snížení sazby o 5 % v Q3 Vendor Review.docx i FY27 Operations Budget.xlsx; odpověď uvádí předpokládanou roční úsporu $90,750, vedle je upravené hodnocení dodavatelů v Docs" width="900">
</p>

Onyou Office je bezplatný kancelářský balík s otevřeným zdrojovým kódem pro macOS, Windows a Linux. Otevírá a ukládá skutečné soubory `.docx`, `.xlsx` a `.pptx`, upravuje PDF, Markdown a HTML a nabízí jeden chat, který pracuje se všemi otevřenými dokumenty.

## Proč Onyou Office

**Jeden chat pro všechny dokumenty.** Chat je na domovské obrazovce a otevírá se vedle toho, na čem právě pracujete (**Show the chat** na liště karet). Čte otevřené dokumenty, upravuje je přímo na místě a vytváří nové. Se zapnutým **Track changes** přicházejí úpravy v Docs jako revize ve stylu Wordu; Sheets dostává živé vzorce, ne vložená čísla; snímky zůstávají plně upravitelné.

**Použijte agenty, které už máte.** Claude Code, Codex, Cursor a další agenti se připojují přes příkazový řádek `onyouoffice` a server MCP a vytvářejí a upravují skutečné soubory Office ve vašem počítači. V aplikaci chat běží na modelech Claude s vlastním klíčem Anthropic API nebo přes Onyou AI (již brzy), na Codexu, který už máte v počítači, s vaším předplatným ChatGPT, nebo s vlastním klíčem pro OpenAI, Gemini a mnoho dalších, včetně místních serverů modelů.

**Skutečné soubory Office, především lokálně.** Soubory se otevírají, upravují, ukládají a převádějí ve vašem počítači, bez účtu. Ukládání zachovává původní bajty: přepíše se jen to, co jste změnili, takže dokumenty dál fungují ve Wordu, Excelu a PowerPointu.

## Podrobněji

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Hodnocení dodavatelů za 3. čtvrtletí otevřené v Docs, se záhlavím, tabulkou hodnocení dodavatelů a vypnutým sledováním změn">
      <p><b>Docs.</b> Rozvržení Wordu, komentáře a sledované změny se zachovají při otevření i uložení. Požádejte chat o úpravu a projděte ji jako revize.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sešit s rozpočtem, vzorci a grafem v Sheets">
      <p><b>Sheets.</b> Živé vzorce, kontingenční tabulky a grafy ve skutečném <code>.xlsx</code>, poháněné nativním jádrem v Rustu.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Úprava plánovací prezentace ve Slides">
      <p><b>Slides.</b> Prezentace vykreslené na plátno jako skutečné <code>.pptx</code>, s předlohami, rozloženími a inteligentními vodítky.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Domovská obrazovka s polem pro zadání, návrhy pro rychlý start a složkou Q4-Planning na postranním panelu">
      <p><b>Domů.</b> Popište, co potřebujete, nebo otevřete pracovní složku. Vyhledávání souborů najde dokumenty podle toho, co obsahují.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Poznámky z porady v editoru Markdownu v tmavém režimu">
      <p><b>Světlý, tmavý nebo podle systému.</b> Motivy mění aplikaci, nikdy váš dokument: exporty a tisk zachovávají vlastní barvy souboru.</p>
    </td>
  </tr>
</table>

Součástí je také: **PDF** (úprava textu přímo na stránce, převod PDF do Wordu, Excelu nebo PowerPointu v zařízení), **Markdown** (blokový editor nad prostými soubory `.md` s wiki odkazy a zobrazením grafu) a **HTML** (stránky vytvořené podle popisu, s exportem do PDF nebo Wordu).

<details>
<summary><b>Podporované formáty</b></summary>

| Formát                                         | Podpora                                                                 |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Nativní otevření, úprava a uložení se zachováním původních bajtů        |
| PDF                                            | Úprava textu a obrázků na stránce; převod do Wordu, Excelu, PowerPointu |
| Markdown (`.md`), HTML                         | Úprava; export do Wordu a PDF                                           |
| `.csv`                                         | Otevření v Sheets; Uložit zapíše hodnoty zpět do `.csv`                 |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Otevření jako převedená kopie `.docx`/`.xlsx`/`.pptx`                   |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Otevření jako převedená kopie `.docx`/`.xlsx`/`.pptx`                   |
| `.hwp`, `.hwpx`                                | Otevření jako převedená kopie `.docx`                                   |

Převedené kopie vznikají ve vašem počítači; původní soubor se nikdy nemění. Převod je jednosměrný a může vynechat funkce, které zdrojový formát má, ale OOXML ne; u většiny formátů se nejprve zobrazí potvrzení.

</details>

## Stažení

| Platforma                      | Požadavky                                             | Stažení                                                                                    |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Nejnovější `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [Nejnovější instalátor `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Nejnovější balíčky](https://github.com/onyouoffice/onyouoffice/releases/latest)           |

První vydání zatím nejsou podepsaná. V macOS aplikaci jednou otevřete, pak přejděte do **Nastavení systému → Soukromí a zabezpečení** (System Settings → Privacy & Security) a zvolte **Open Anyway** (v macOS 14 a starších funguje také kliknout na aplikaci pravým tlačítkem a zvolit **Otevřít** (Open)). Když se ve Windows objeví SmartScreen, zvolte **More info → Run anyway**. Každé vydání obsahuje soubor `SHA256SUMS` pro kontrolu staženého souboru.

<details>
<summary><b>Instalace v Linuxu</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Na Chromebooku běží tytéž balíčky v prostředí Linuxu; viz [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Příkazový řádek a MCP

Onyou Office instaluje příkazový řádek `onyouoffice`, který spouští stejná jádra jako aplikace, bez otevřeného okna. Programovací agenti ho používají přes přibalený skill nebo jako server MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** zobrazí agenty nalezené ve vašem počítači, jedním kliknutím nainstaluje skill a ukáže nastavení MCP pro každého klienta.

<details>
<summary><b>Další příkazy</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Každý příkaz vypíše jednořádkové shrnutí, nebo s `--json` jeden objekt JSON. Úpravy jsou atomické: zamítnutá operace nechá soubor beze změny. Uvnitř `onyouoffice` se žádný model nevolá; poskytovatele nastaveného v aplikaci používají jen `search`, `image` a `media`. Úplná reference je v [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` je stdio server, který může spustit kterýkoli klient MCP (Claude Code, Claude Desktop, Cursor a další), s jedním nástrojem pro každý příkaz. Místní HTTP server uvnitř aplikace (`http://127.0.0.1:3093/mcp`, ve výchozím stavu vypnutý) umožňuje agentovi vytvořit dokument Wordu ve viditelné kartě editoru. `onyouoffice mcp --http` zpřístupní nástroje jiným počítačům; naslouchání mimo loopback vyžaduje `--token` a `GENOFFICE_ALLOWED_ROOTS` omezuje složky, které nástroje smějí používat.

</details>

## Soukromí

Onyou Office nemá žádný účet ani analytiku používání. Data opouštějí váš počítač jen prostřednictvím funkcí, které používáte:

- **Chat** jde k poskytovateli AI, kterého si zvolíte. **Vyhledávání na webu** jde do vyhledávací služby nastavené v Nastavení; bez klíče pro vyhledávání použije bezplatnou službu Parallel a pak DuckDuckGo.
- **Přeřazení výsledků vyhledávání** je ve výchozím stavu vypnuté. Když ho zapnete, dotaz, názvy souborů a složek a až 20 krátkých úryvků se odešlou do vámi zvolené služby pro přeřazení (ve výchozím stavu TypeSafe Jev).
- **Hide the selection from AI** není záruka soukromí: chat, soubory načtené z disku, CLI a nástroje MCP mohou skrytý text stále vidět.
- **Kontroly aktualizací** jdou na GitHub. **Hlášení o pádech** jsou vypnutá, dokud je nezapnete. Odkazy **Feedback** otevřou issue na GitHubu nebo koncept e-mailu s předvyplněnou verzí aplikace, verzí OS a architekturou.

Úplný seznam najdete v [PRIVACY.md](../../PRIVACY.md).

<details>
<summary><b>Časté otázky</b></summary>

**Je Onyou Office zdarma?** Ano. Je to otevřený software pod licencí AGPL-3.0, zdarma pro jednotlivce i týmy.

**Funguje offline?** Otevírání, úpravy, ukládání a převod dokumentů probíhají plně lokálně. Chat, vyhledávání na webu a nástroje pro obrázky potřebují síťové připojení k poskytovateli, kterého nastavíte.

**Mohu ho používat bez AI?** Ano. Všechny editory fungují bez poskytovatele AI a zprávy z chatu jdou jen k poskytovateli, kterého nastavíte.

**Kteří poskytovatelé AI fungují?** V aplikaci: modely Claude s vlastním klíčem Anthropic API nebo přes Onyou AI (již brzy), Codex s předplatným ChatGPT, místní modely přes Ollama nebo LM Studio, nebo váš vlastní klíč pro OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter a další, plus jakýkoli endpoint kompatibilní s OpenAI. Claude Code se připojuje opačným směrem, přes MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Budou moje soubory dál fungovat v Microsoft Office?** Ano. Uložení přepíše jen to, co jste změnili; všechny ostatní části souboru se zkopírují bajt po bajtu.

**Mohu převést PDF do Wordu?** Ano, ve vašem počítači, se systémovým OCR pro naskenované stránky v macOS a Windows.

</details>

<details>
<summary><b>Vývoj</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets potřebuje toolchain Rustu (`cargo` v PATH) pro svůj pomocný proces `.xlsx`. Sedm aplikací v Electronu sdílí jednu vrstvu jader z balíčků v TypeScriptu; úpravy se na původní soubor aplikují jako úzce cílené záplaty. Přehled balíčků a kontroly, kterými musí projít každá změna, popisuje [CONTRIBUTING.md](../../CONTRIBUTING.md), bezpečnostní model [SECURITY.md](../../SECURITY.md).

</details>

## Komunita

Onyou Office je ve fázi beta a vaše zpětná vazba ho utváří. Použijte tlačítko **Feedback** v aplikaci, založte [issue na GitHubu](https://github.com/onyouoffice/onyouoffice/issues) nebo napište na [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull requesty zatím nepřijímáme; issues jsou vítány.

## Licence

Onyou Office je otevřený software pod licencí [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Můžete ho používat zdarma, i v práci, a upravovat a sdílet ho podle AGPL-3.0. Distribuce s uzavřeným zdrojovým kódem, začlenění do uzavřeného produktu a hostované služby, které nezveřejňují svůj upravený zdrojový kód, vyžadují písemnou komerční licenci; [LICENSING.md](../../LICENSING.md) vysvětluje, co je zdarma a co ji vyžaduje.

Název a logo Onyou Office se na softwarové licence nevztahují; viz [TRADEMARK.md](../../TRADEMARK.md). Forky musí používat vlastní název a logo.

## Poděkování

Postaveno na GenOffice (Apache-2.0), jehož kód si zachovává podmínky [Apache License 2.0](../../LICENSE-APACHE); viz [NOTICE](../../NOTICE) a [CHANGES.md](../../CHANGES.md) se soubory, které jsme upravili.

<details>
<summary><b>Open-source projekty, na kterých stavíme</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, přes @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap a ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine a IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT) a písma Liberation, Carlito, Caladea a Noto CJK (OFL/Apache-2.0). Přiložená oznámení třetích stran uvádějí každou komponentu s její licencí (`npm run notices`). „한글“, „한컴“, „HWP“ a „HWPX“ jsou registrované ochranné známky společnosti Hancom Inc.; Onyou Office není s Hancom nijak spojen.

</details>
