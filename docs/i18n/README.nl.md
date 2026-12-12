<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <b>Nederlands</b> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Dit is een vertaling. Als deze afwijkt van de Engelse README, geldt de Engelse versie.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Pictogram van Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Bedenk het. Je agents maken het.

![Versie 0.9.5 bèta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Licentie AGPL-3.0 of commercieel](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platforms macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Downloaden](#downloaden) · [CLI](#opdrachtregel-en-mcp) · [MCP](#opdrachtregel-en-mcp) · [Website](https://onyouoffice.com) · [Privacy](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Een chat met het verzoek om het verlengingsdoel voor Summit Freight bij te werken naar een tariefverlaging van 5% in zowel Q3 Vendor Review.docx als FY27 Operations Budget.xlsx, met een antwoord dat $90,750 aan verwachte jaarlijkse besparing meldt, naast de herziene leveranciersbeoordeling in Docs" width="900">
</p>

Onyou Office is een gratis, opensource kantoorsuite voor de desktop voor macOS, Windows en Linux. Het opent en bewaart echte `.docx`-, `.xlsx`- en `.pptx`-bestanden, bewerkt PDF, Markdown en HTML, en geeft je één chat die werkt met alle documenten die je open hebt.

## Waarom Onyou Office

**Eén chat voor al je documenten.** De chat staat op Start en opent naast waar je ook mee bezig bent (**Show the chat** in de tabbalk). Hij leest de documenten die je open hebt, bewerkt ze ter plekke en maakt nieuwe. Met **Track changes** aan komen bewerkingen in Docs binnen als revisies zoals in Word; Sheets krijgt werkende formules, geen geplakte getallen; dia's blijven volledig bewerkbaar.

**Gebruik de agents die je al hebt.** Claude Code, Codex, Cursor en andere agents verbinden via de opdrachtregel `onyouoffice` en de MCP-server om echte Office-bestanden te maken en te bewerken op je computer. In de app draait de chat op Claude-modellen met je eigen Anthropic API-sleutel of via Onyou AI (binnenkort), op de Codex die al op je computer staat met je ChatGPT-abonnement, of op je eigen sleutel voor OpenAI, Gemini en nog veel meer, lokale modelservers inbegrepen.

**Echte Office-bestanden, lokaal voorop.** Bestanden worden op je eigen computer geopend, bewerkt, bewaard en geconverteerd, zonder account. Bewaren is bytebehoudend: alleen wat je hebt gewijzigd wordt herschreven, zodat documenten blijven werken in Word, Excel en PowerPoint.

## Een nadere blik

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Een leveranciersbeoordeling over het derde kwartaal geopend in Docs, met een koptekst, een tabel met leveranciersscores en Wijzigingen bijhouden uit">
      <p><b>Docs.</b> Word-opmaak, opmerkingen en bijgehouden wijzigingen, zonder verlies heen en terug. Vraag de chat om een bewerking en beoordeel die als revisies.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Een budgetwerkmap met formules en een grafiek in Sheets">
      <p><b>Sheets.</b> Werkende formules, draaitabellen en grafieken in een echt <code>.xlsx</code>-bestand, aangedreven door een native engine in Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Een planningspresentatie die in Slides wordt bewerkt">
      <p><b>Slides.</b> Presentaties op het canvas getekend als echte <code>.pptx</code>, met modellen, indelingen en slimme hulplijnen.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Start met het invoervak, suggesties om snel te beginnen en de map Q4-Planning in de zijbalk">
      <p><b>Start.</b> Beschrijf wat je nodig hebt of open een werkmap. Bestanden zoeken vindt documenten op wat erin staat.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Vergadernotities in de Markdown-editor in donkere modus">
      <p><b>Licht, donker of systeem.</b> Thema's veranderen de app, nooit je document: exports en afdrukken houden de eigen kleuren van het bestand.</p>
    </td>
  </tr>
</table>

Ook inbegrepen: **PDF** (tekst in de pagina bewerken, PDF op het apparaat zelf converteren naar Word, Excel of PowerPoint), **Markdown** (een blokeditor op gewone `.md`-bestanden met wikilinks en een grafiekweergave) en **HTML** (pagina's gemaakt op basis van een beschrijving, te exporteren naar PDF of Word).

<details>
<summary><b>Ondersteunde formaten</b></summary>

| Formaat                                        | Ondersteuning                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Native openen, bewerken en bewaren, bytebehoudend                                     |
| PDF                                            | Tekst en afbeeldingen in de pagina bewerken; converteren naar Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Bewerken; exporteren naar Word en PDF                                                 |
| `.csv`                                         | Openen in Sheets; Bewaren schrijft de waarden terug naar de `.csv`                    |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Openen als geconverteerde `.docx`/`.xlsx`/`.pptx`-kopie                               |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Openen als geconverteerde `.docx`/`.xlsx`/`.pptx`-kopie                               |
| `.hwp`, `.hwpx`                                | Openen als geconverteerde `.docx`-kopie                                               |

Geconverteerde kopieën worden op je eigen computer gemaakt; het oorspronkelijke bestand wordt nooit gewijzigd. De conversie werkt maar één kant op en kan functies verliezen die het bronformaat wel heeft maar OOXML niet; bij de meeste formaten wordt eerst om bevestiging gevraagd.

</details>

## Downloaden

| Platform                       | Vereisten                                             | Downloaden                                                                                         |
| ------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Nieuwste `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)                      |
| **Windows** (x64)              | Windows 10+                                           | [Nieuwste `.exe`-installatieprogramma](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Nieuwste pakketten](https://github.com/onyouoffice/onyouoffice/releases/latest)                   |

De eerste versies zijn nog niet ondertekend. Open de app op macOS één keer, ga daarna naar **Systeeminstellingen → Privacy en beveiliging** (System Settings → Privacy & Security) en kies **Open toch** (Open Anyway) (op macOS 14 en eerder werkt ook rechtsklikken op de app en **Open** kiezen). Kies op Windows **More info → Run anyway** als SmartScreen verschijnt. Elke versie bevat een `SHA256SUMS`-bestand om je download te controleren.

<details>
<summary><b>Installeren op Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Op een Chromebook draaien dezelfde pakketten binnen de Linux-omgeving; zie [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Opdrachtregel en MCP

Onyou Office installeert een opdrachtregel `onyouoffice` die dezelfde engines gebruikt als de apps, zonder dat er een venster opengaat. Programmeeragents gebruiken hem via een meegeleverde skill of als MCP-server.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** toont de agents die op je computer zijn gevonden, installeert de skill met één klik en toont de MCP-instellingen voor elke client.

<details>
<summary><b>Meer opdrachten</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Elke opdracht toont een samenvatting van één regel, of één JSON-object met `--json`. Bewerkingen zijn atomair: een geweigerde bewerking laat het bestand ongemoeid. Binnen `onyouoffice` wordt geen model aangeroepen; alleen `search`, `image` en `media` gebruiken de provider die in de app is ingesteld. De volledige referentie staat in [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` is een stdio-server die elke MCP-client kan starten (Claude Code, Claude Desktop, Cursor en andere), met één tool per opdracht. Een lokale HTTP-server in de app (`http://127.0.0.1:3093/mcp`, standaard uit) laat een agent een Word-document maken in een zichtbaar editortabblad. `onyouoffice mcp --http` stelt de tools beschikbaar aan andere computers; luisteren buiten loopback vereist `--token`, en `GENOFFICE_ALLOWED_ROOTS` beperkt de mappen die de tools mogen gebruiken.

</details>

## Privacy

Er is geen Onyou Office-account en er zijn geen gebruiksstatistieken. Gegevens verlaten je computer alleen via functies die je gebruikt:

- De **chat** gaat naar de AI-provider die je kiest. **Zoeken op het web** gaat naar de zoekdienst in Instellingen; zonder zoeksleutel gebruikt het de gratis dienst van Parallel en daarna DuckDuckGo.
- **Herrangschikken van zoekresultaten** staat standaard uit. Als het aan staat, gaan de zoekopdracht, bestands- en mapnamen en maximaal 20 korte fragmenten naar de herrangschikkingsdienst die je kiest (standaard TypeSafe Jev).
- **Hide the selection from AI** is geen privacygarantie: de chat, van schijf gelezen bestanden, de CLI en de MCP-tools kunnen de verborgen tekst nog steeds zien.
- **Controles op updates** gaan naar GitHub. **Crashrapporten** staan uit totdat je ze aanzet. De **Feedback**-links openen een GitHub-issue of een concept-e-mail waarin de appversie, de versie van het besturingssysteem en de architectuur al zijn ingevuld.

[PRIVACY.md](../../PRIVACY.md) bevat de volledige lijst.

<details>
<summary><b>Veelgestelde vragen</b></summary>

**Is Onyou Office gratis?** Ja. Het is opensource onder de AGPL-3.0, gratis voor particulieren en teams.

**Werkt het offline?** Documenten openen, bewerken, bewaren en converteren gebeurt volledig lokaal. De chat, zoeken op het web en de beeldtools hebben een netwerkverbinding nodig met de provider die je instelt.

**Kan ik het zonder AI gebruiken?** Ja. Elke editor werkt zonder AI-provider, en chatberichten gaan alleen naar de provider die je instelt.

**Welke AI-providers werken?** In de app: Claude-modellen met je eigen Anthropic API-sleutel of via Onyou AI (binnenkort), Codex met een ChatGPT-abonnement, lokale modellen via Ollama of LM Studio, of je eigen sleutel voor OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter en andere, plus elk OpenAI-compatibel endpoint. Claude Code verbindt andersom, via MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Blijven mijn bestanden werken in Microsoft Office?** Ja. Bij het bewaren wordt alleen herschreven wat je hebt gewijzigd; elk ander deel van het bestand wordt byte voor byte gekopieerd.

**Kan ik PDF naar Word converteren?** Ja, op je eigen computer, met de OCR van het systeem voor gescande pagina's op macOS en Windows.

</details>

<details>
<summary><b>Ontwikkeling</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets heeft een Rust-toolchain nodig (`cargo` in het PATH) voor het `.xlsx`-hulpproces. Zeven Electron-apps delen één enginelaag van TypeScript-pakketten; bewerkingen worden toegepast als gerichte patches op het oorspronkelijke bestand. Zie [CONTRIBUTING.md](../../CONTRIBUTING.md) voor een rondleiding langs de pakketten en de controles die elke wijziging moet doorstaan, en [SECURITY.md](../../SECURITY.md) voor het beveiligingsmodel.

</details>

## Community

Onyou Office is in bèta en jouw feedback geeft het vorm. Gebruik de knop **Feedback** in de app, open een [GitHub-issue](https://github.com/onyouoffice/onyouoffice/issues) of schrijf naar [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull requests worden voorlopig niet geaccepteerd; issues zijn welkom.

## Licentie

Onyou Office is opensource onder de [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Je kunt het gratis gebruiken, ook op het werk, en het aanpassen en delen onder de AGPL-3.0. Distributie als gesloten bron, inbouwen in een gesloten product en gehoste diensten die hun aangepaste broncode niet publiceren, hebben een schriftelijke commerciële licentie nodig; [LICENSING.md](../../LICENSING.md) legt uit wat gratis is en waarvoor je er een nodig hebt.

De naam en het logo van Onyou Office vallen niet onder de softwarelicenties; zie [TRADEMARK.md](../../TRADEMARK.md). Forks moeten hun eigen naam en logo gebruiken.

## Dankbetuigingen

Gebouwd op GenOffice (Apache-2.0), waarvan de code onder de voorwaarden van de [Apache License 2.0](../../LICENSE-APACHE) blijft vallen; zie [NOTICE](../../NOTICE), en [CHANGES.md](../../CHANGES.md) voor de bestanden die we hebben aangepast.

<details>
<summary><b>Opensourceprojecten waarop we bouwen</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, via @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap en ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine en IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), en de lettertypen Liberation, Carlito, Caladea en Noto CJK (OFL/Apache-2.0). De meegeleverde kennisgevingen van derden vermelden elk onderdeel met zijn licentie (`npm run notices`). "한글", "한컴", "HWP" en "HWPX" zijn geregistreerde handelsmerken van Hancom Inc.; Onyou Office is niet gelieerd aan Hancom.

</details>
