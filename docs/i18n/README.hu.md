<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <b>Magyar</b> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Ez egy fordítás. Ha eltér az angol README-től, az angol változat az irányadó.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Az Onyou Office ikonja" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Képzelje el. Az ügynökei megcsinálják.

![Verzió 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Licenc: AGPL-3.0 vagy kereskedelmi](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platformok: macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Letöltés](#letöltés) · [CLI](#parancssor-és-mcp) · [MCP](#parancssor-és-mcp) · [Weboldal](https://onyouoffice.com) · [Adatvédelem](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Csevegés, amely azt kéri, hogy a Summit Freight szerződésmegújítási célja 5%-os díjcsökkentés legyen a Q3 Vendor Review.docx és az FY27 Operations Budget.xlsx fájlban is; a válasz $90,750 várható éves megtakarítást jelez, mellette a módosított beszállítói áttekintés a Docsban" width="900">
</p>

Az Onyou Office ingyenes, nyílt forráskódú asztali irodai programcsomag macOS-re, Windowsra és Linuxra. Valódi `.docx`, `.xlsx` és `.pptx` fájlokat nyit meg és ment, szerkeszti a PDF-, Markdown- és HTML-fájlokat, és egyetlen csevegést ad, amely az összes megnyitott dokumentummal dolgozik.

## Miért az Onyou Office

**Egy csevegés minden dokumentumhoz.** A csevegés a kezdőképernyőn található, és amellett nyílik meg, amin éppen dolgozik (**Show the chat** a lapsávon). Elolvassa a megnyitott dokumentumokat, helyben szerkeszti őket, és újakat készít. Ha a **Track changes** be van kapcsolva, a Docs szerkesztései Word-stílusú módosításként érkeznek; a Sheets élő képleteket kap, nem beillesztett számokat; a diák teljesen szerkeszthetők maradnak.

**Hozza a már használt ügynökeit.** A Claude Code, a Codex, a Cursor és más ügynökök az `onyouoffice` parancssoron és az MCP-szerveren keresztül kapcsolódnak, hogy valódi Office-fájlokat hozzanak létre és szerkesszenek a gépén. Az alkalmazásban a csevegés Claude-modelleken fut a saját Anthropic API-kulccsal vagy az Onyou AI-on keresztül (hamarosan), a gépén már meglévő Codexen a ChatGPT-előfizetésével, vagy saját kulccsal az OpenAI-hoz, a Geminihez és sok máshoz, a helyi modellszervereket is beleértve.

**Valódi Office-fájlok, elsősorban helyben.** A fájlok megnyitása, szerkesztése, mentése és átalakítása az Ön gépén történik, fiók nélkül. A mentés bájtpontosan megőrzi a fájlt: csak az íródik újra, amit módosított, így a dokumentumok továbbra is működnek a Wordben, az Excelben és a PowerPointban.

## Közelebbről

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Harmadik negyedéves beszállítói áttekintés a Docsban, fejléccel, beszállítói értékelőtáblázattal és kikapcsolt változáskövetéssel">
      <p><b>Docs.</b> Word-elrendezés, megjegyzések és követett módosítások, veszteség nélkül oda-vissza. Kérjen szerkesztést a csevegéstől, és nézze át módosításként.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Költségvetési munkafüzet képletekkel és diagrammal a Sheetsben">
      <p><b>Sheets.</b> Élő képletek, kimutatások és diagramok egy valódi <code>.xlsx</code> fájlban, natív Rust-motorral.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Tervezési bemutató szerkesztése a Slidesban">
      <p><b>Slides.</b> A vászonra rajzolt bemutatók valódi <code>.pptx</code> fájlok, mintadiákkal, elrendezésekkel és intelligens segédvonalakkal.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Kezdőképernyő a beviteli mezővel, gyorsindítási javaslatokkal és a Q4-Planning mappával az oldalsávon">
      <p><b>Kezdőképernyő.</b> Írja le, mire van szüksége, vagy nyisson meg egy munkamappát. A fájlkeresés a tartalmuk alapján találja meg a dokumentumokat.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Értekezleti jegyzetek a Markdown-szerkesztőben sötét módban">
      <p><b>Világos, sötét vagy a rendszer szerint.</b> A témák az alkalmazást változtatják meg, a dokumentumot soha: az exportálás és a nyomtatás megtartja a fájl saját színeit.</p>
    </td>
  </tr>
</table>

Szintén benne van: **PDF** (szöveg szerkesztése közvetlenül az oldalon, PDF átalakítása Word-, Excel- vagy PowerPoint-fájllá az eszközön), **Markdown** (blokkszerkesztő egyszerű `.md` fájlokhoz, wikihivatkozásokkal és gráfnézettel) és **HTML** (leírás alapján készülő oldalak, PDF-be vagy Wordbe exportálva).

<details>
<summary><b>Támogatott formátumok</b></summary>

| Formátum                                       | Támogatás                                                                              |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Natív megnyitás, szerkesztés és mentés, bájtpontos megőrzéssel                         |
| PDF                                            | Szöveg és képek szerkesztése az oldalon; átalakítás Word, Excel, PowerPoint formátumba |
| Markdown (`.md`), HTML                         | Szerkesztés; exportálás Wordbe és PDF-be                                               |
| `.csv`                                         | Megnyitás a Sheetsben; a Mentés visszaírja az értékeket a `.csv` fájlba                |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Megnyitás átalakított `.docx`/`.xlsx`/`.pptx` másolatként                              |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Megnyitás átalakított `.docx`/`.xlsx`/`.pptx` másolatként                              |
| `.hwp`, `.hwpx`                                | Megnyitás átalakított `.docx` másolatként                                              |

Az átalakított másolatok az Ön gépén készülnek; az eredeti fájl soha nem változik. Az átalakítás egyirányú, és elhagyhat olyan funkciókat, amelyek a forrásformátumban megvannak, az OOXML-ben viszont nem; a legtöbb formátum előbb megerősítést kér.

</details>

## Letöltés

| Platform                       | Követelmények                                         | Letöltés                                                                               |
| ------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Legújabb `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)          |
| **Windows** (x64)              | Windows 10+                                           | [Legújabb `.exe` telepítő](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Legújabb csomagok](https://github.com/onyouoffice/onyouoffice/releases/latest)        |

Az első kiadások még nincsenek kódaláírással ellátva. macOS-en nyissa meg egyszer az alkalmazást, majd lépjen a **Rendszerbeállítások → Adatvédelem és biztonság** (System Settings → Privacy & Security) részhez, és válassza az **Open Anyway** lehetőséget (macOS 14-en és korábbi verziókon az is működik, ha jobb gombbal az alkalmazásra kattint, és a **Megnyitás** (Open) parancsot választja). Windowson, amikor megjelenik a SmartScreen, válassza a **More info → Run anyway** lehetőséget. Minden kiadás tartalmaz egy `SHA256SUMS` fájlt a letöltés ellenőrzéséhez.

<details>
<summary><b>Telepítés Linuxon</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Chromebookon ugyanezek a csomagok a Linux-környezetben futnak; lásd: [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Parancssor és MCP

Az Onyou Office telepít egy `onyouoffice` parancssort, amely ugyanazokat a motorokat futtatja, mint az alkalmazások, ablak megnyitása nélkül. A programozó ügynökök egy mellékelt skillen keresztül vagy MCP-szerverként használják.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

A **Settings → Integrations** felsorolja a gépén talált ügynököket, egy kattintással telepíti a skillt, és minden klienshez megmutatja az MCP-beállítást.

<details>
<summary><b>További parancsok</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Minden parancs egysoros összefoglalót ír ki, `--json` esetén pedig egyetlen JSON-objektumot. A szerkesztések atomiak: egy elutasított művelet érintetlenül hagyja a fájlt. Az `onyouoffice` belsejében nincs modellhívás; csak a `search`, az `image` és a `media` használja az alkalmazásban beállított szolgáltatót. A teljes referencia: [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** Az `onyouoffice mcp` egy stdio-szerver, amelyet bármely MCP-kliens elindíthat (Claude Code, Claude Desktop, Cursor és mások), parancsonként egy eszközzel. Az alkalmazáson belüli helyi HTTP-szerver (`http://127.0.0.1:3093/mcp`, alapértelmezés szerint kikapcsolva) lehetővé teszi, hogy egy ügynök Word-dokumentumot készítsen egy látható szerkesztőlapon. Az `onyouoffice mcp --http` más gépeknek is elérhetővé teszi az eszközöket; a loopbacken kívüli címhez kötéshez `--token` szükséges, a `GENOFFICE_ALLOWED_ROOTS` pedig korlátozza, mely mappákat használhatják az eszközök.

</details>

## Adatvédelem

Nincs Onyou Office-fiók és nincs használati analitika. Adat csak az Ön által használt funkciókon keresztül hagyja el a számítógépét:

- A **csevegés** az Ön által választott MI-szolgáltatóhoz kerül. A **webes keresés** a beállításokban megadott keresőszolgáltatáshoz kerül; keresési kulcs nélkül a Parallel ingyenes szolgáltatását, majd a DuckDuckGót használja.
- A **keresési találatok újrarangsorolása** alapértelmezés szerint ki van kapcsolva. Bekapcsolva a lekérdezés, a fájl- és mappanevek, valamint legfeljebb 20 rövid részlet az Ön által választott újrarangsoroló szolgáltatáshoz kerül (alapértelmezés szerint TypeSafe Jev).
- A **Hide the selection from AI** nem garantálja az adatvédelmet: a csevegés, a lemezről beolvasott fájlok, a CLI és az MCP-eszközök továbbra is láthatják a rejtett szöveget.
- A **frissítéskeresés** a GitHubhoz fordul. Az **összeomlási jelentések** ki vannak kapcsolva, amíg be nem kapcsolja őket. A **Feedback** hivatkozások GitHub-issue-t vagy e-mail-piszkozatot nyitnak meg, előre kitöltött alkalmazásverzióval, operációsrendszer-verzióval és architektúrával.

A teljes lista a [PRIVACY.md](../../PRIVACY.md) fájlban található.

<details>
<summary><b>GYIK</b></summary>

**Ingyenes az Onyou Office?** Igen. Nyílt forráskódú az AGPL-3.0 alatt, magánszemélyeknek és csapatoknak is ingyenes.

**Működik offline?** A dokumentumok megnyitása, szerkesztése, mentése és átalakítása teljesen helyben történik. A csevegéshez, a webes kereséshez és a képeszközökhöz hálózati kapcsolat kell a beállított szolgáltatóhoz.

**Használhatom MI nélkül?** Igen. Minden szerkesztő működik MI-szolgáltató nélkül, és a csevegőüzenetek csak az Ön által beállított szolgáltatóhoz kerülnek.

**Mely MI-szolgáltatók működnek?** Az alkalmazásban: Claude-modellek saját Anthropic API-kulccsal vagy az Onyou AI-on keresztül (hamarosan), a Codex ChatGPT-előfizetéssel, helyi modellek az Ollamán vagy az LM Studión keresztül, vagy saját kulcs az OpenAI, a Gemini, a DeepSeek, a Kimi, a GLM, a Qwen, a Doubao, a MiniMax, a Grok, a Mistral, az OpenRouter és mások számára, valamint bármely OpenAI-kompatibilis végpont. A Claude Code fordított irányból, MCP-n keresztül kapcsolódik (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Működni fognak a fájljaim a Microsoft Office-ban?** Igen. A mentés csak azt írja újra, amit módosított; a fájl minden más része bájtról bájtra átmásolódik.

**Átalakíthatok PDF-et Wordbe?** Igen, a saját gépén, macOS-en és Windowson a beszkennelt oldalakhoz a rendszer OCR-jével.

</details>

<details>
<summary><b>Fejlesztés</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

A Sheetsnek Rust-eszközláncra (`cargo` a PATH-ban) van szüksége az `.xlsx` segédfolyamatához. Hét Electron-alkalmazás osztozik egyetlen, TypeScript-csomagokból álló motorrétegen; a szerkesztések szűk javításként (patch) kerülnek az eredeti fájlra. A csomagok áttekintését és az ellenőrzéseket, amelyeken minden változtatásnak át kell mennie, a [CONTRIBUTING.md](../../CONTRIBUTING.md), a biztonsági modellt a [SECURITY.md](../../SECURITY.md) írja le.

</details>

## Közösség

Az Onyou Office béta állapotban van, és az Ön visszajelzése formálja. Használja az alkalmazás **Feedback** gombját, nyisson egy [GitHub-issue-t](https://github.com/onyouoffice/onyouoffice/issues), vagy írjon a [support@onyouoffice.com](mailto:support@onyouoffice.com) címre. Pull requesteket egyelőre nem fogadunk el; az issue-kat szívesen vesszük.

## Licenc

Az Onyou Office nyílt forráskódú a [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`) alatt. Ingyenesen használhatja, munkahelyen is, és az AGPL-3.0 feltételei szerint módosíthatja és megoszthatja. A zárt forráskódú terjesztéshez, a zárt termékbe való beágyazáshoz, valamint azokhoz a hosztolt szolgáltatásokhoz, amelyek nem teszik közzé a módosított forráskódjukat, írásos kereskedelmi licenc szükséges; a [LICENSING.md](../../LICENSING.md) elmagyarázza, mi ingyenes, és mihez kell licenc.

Az Onyou Office név és logó nem tartozik a szoftverlicencek hatálya alá; lásd: [TRADEMARK.md](../../TRADEMARK.md). A forkoknak saját nevet és logót kell használniuk.

## Köszönetnyilvánítás

A GenOffice (Apache-2.0) alapjain készült, amelynek kódjára továbbra is az [Apache License 2.0](../../LICENSE-APACHE) feltételei vonatkoznak; lásd: [NOTICE](../../NOTICE), a módosított fájlok listáját pedig a [CHANGES.md](../../CHANGES.md) tartalmazza.

<details>
<summary><b>Nyílt forráskódú projektek, amelyekre építünk</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, az @embedpdf/pdfium révén), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap és ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine és IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), valamint a Liberation, Carlito, Caladea és Noto CJK betűtípusok (OFL/Apache-2.0). A mellékelt, harmadik féltől származó összetevőkre vonatkozó közlemények minden összetevőt a licencével együtt felsorolnak (`npm run notices`). A „한글”, „한컴”, „HWP” és „HWPX” a Hancom Inc. bejegyzett védjegyei; az Onyou Office nem áll kapcsolatban a Hancommal.

</details>
