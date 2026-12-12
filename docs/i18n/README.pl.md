<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <b>Polski</b> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>To jest tłumaczenie. W razie rozbieżności z angielskim README obowiązuje wersja angielska.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Ikona Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Wyobraź to sobie. Twoi agenci to zrobią.

![Wersja 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Licencja AGPL-3.0 lub komercyjna](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Platformy macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Pobieranie](#pobieranie) · [CLI](#wiersz-poleceń-i-mcp) · [MCP](#wiersz-poleceń-i-mcp) · [Strona internetowa](https://onyouoffice.com) · [Prywatność](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Czat z prośbą o zmianę celu odnowienia umowy z Summit Freight na obniżkę stawki o 5% zarówno w Q3 Vendor Review.docx, jak i w FY27 Operations Budget.xlsx, z odpowiedzią podającą $90,750 prognozowanych rocznych oszczędności, obok poprawionej oceny dostawców w Docs" width="900">
</p>

Onyou Office to darmowy pakiet biurowy o otwartym kodzie źródłowym na komputery z systemem macOS, Windows i Linux. Otwiera i zapisuje prawdziwe pliki `.docx`, `.xlsx` i `.pptx`, edytuje PDF, Markdown i HTML oraz daje jeden czat, który pracuje na wszystkich otwartych dokumentach.

## Dlaczego Onyou Office

**Jeden czat dla wszystkich dokumentów.** Czat znajduje się na ekranie głównym i otwiera się obok tego, nad czym akurat pracujesz (**Show the chat** na pasku kart). Czyta otwarte dokumenty, edytuje je na miejscu i tworzy nowe. Gdy włączona jest opcja **Track changes**, zmiany w Docs pojawiają się jako poprawki w stylu Worda; Sheets dostaje działające formuły, a nie wklejone liczby; slajdy pozostają w pełni edytowalne.

**Korzystaj z agentów, których już używasz.** Claude Code, Codex, Cursor i inni agenci łączą się przez wiersz poleceń `onyouoffice` i serwer MCP, aby tworzyć i edytować prawdziwe pliki Office na Twoim komputerze. W aplikacji czat działa na modelach Claude z własnym kluczem Anthropic API lub przez Onyou AI (wkrótce), na Codex, który masz już na komputerze, w ramach planu ChatGPT, albo na własnym kluczu do OpenAI, Gemini i wielu innych, w tym lokalnych serwerów modeli.

**Prawdziwe pliki Office, przede wszystkim lokalnie.** Pliki są otwierane, edytowane, zapisywane i konwertowane na Twoim komputerze, bez zakładania konta. Zapis zachowuje oryginalne bajty: przepisywane jest tylko to, co zmieniłeś, więc dokumenty nadal działają w Wordzie, Excelu i PowerPoincie.

## Z bliska

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Ocena dostawców za trzeci kwartał otwarta w Docs, z nagłówkiem, tabelą ocen dostawców i wyłączonym śledzeniem zmian">
      <p><b>Docs.</b> Układ Worda, komentarze i śledzenie zmian, zachowane bez strat przy zapisie. Poproś czat o zmianę i przejrzyj ją jako poprawki.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Skoroszyt budżetu z formułami i wykresem w Sheets">
      <p><b>Sheets.</b> Działające formuły, tabele przestawne i wykresy w prawdziwym pliku <code>.xlsx</code>, oparte na natywnym silniku w Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Prezentacja planistyczna edytowana w Slides">
      <p><b>Slides.</b> Prezentacje rysowane na kanwie jako prawdziwe pliki <code>.pptx</code>, z wzorcami, układami i inteligentnymi prowadnicami.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Ekran główny z polem polecenia, podpowiedziami na szybki start i folderem Q4-Planning na pasku bocznym">
      <p><b>Ekran główny.</b> Opisz, czego potrzebujesz, albo otwórz folder roboczy. Wyszukiwanie plików znajduje dokumenty po ich treści.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Notatki ze spotkania w edytorze Markdown w trybie ciemnym">
      <p><b>Jasny, ciemny lub systemowy.</b> Motywy zmieniają aplikację, nigdy Twój dokument: eksport i wydruk zachowują własne kolory pliku.</p>
    </td>
  </tr>
</table>

W zestawie również: **PDF** (edycja tekstu na stronie, konwersja PDF do Worda, Excela lub PowerPointa na urządzeniu), **Markdown** (edytor blokowy działający na zwykłych plikach `.md`, z linkami wiki i widokiem grafu) oraz **HTML** (strony tworzone na podstawie opisu, z eksportem do PDF lub Worda).

<details>
<summary><b>Obsługiwane formaty</b></summary>

| Format                                         | Obsługa                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Natywne otwieranie, edycja i zapis z zachowaniem oryginalnych bajtów        |
| PDF                                            | Edycja tekstu i obrazów na stronie; konwersja do Worda, Excela, PowerPointa |
| Markdown (`.md`), HTML                         | Edycja; eksport do Worda i PDF                                              |
| `.csv`                                         | Otwieranie w Sheets; Zapisz zapisuje wartości z powrotem do `.csv`          |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Otwieranie jako przekonwertowana kopia `.docx`/`.xlsx`/`.pptx`              |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Otwieranie jako przekonwertowana kopia `.docx`/`.xlsx`/`.pptx`              |
| `.hwp`, `.hwpx`                                | Otwieranie jako przekonwertowana kopia `.docx`                              |

Przekonwertowane kopie powstają na Twoim komputerze; oryginalny plik nigdy nie jest zmieniany. Konwersja działa w jedną stronę i może utracić funkcje, które ma format źródłowy, a których nie ma OOXML; w przypadku większości formatów najpierw pojawia się prośba o potwierdzenie.

</details>

## Pobieranie

| Platforma                      | Wymagania                                             | Pobieranie                                                                                |
| ------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Najnowszy `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [Najnowszy instalator `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Najnowsze pakiety](https://github.com/onyouoffice/onyouoffice/releases/latest)           |

Pierwsze wydania nie są jeszcze podpisane cyfrowo. W macOS otwórz aplikację raz, a następnie przejdź do **Ustawienia systemowe → Prywatność i ochrona** (System Settings → Privacy & Security) i wybierz **Otwórz mimo to** (Open Anyway) (w macOS 14 i starszych działa też kliknięcie aplikacji prawym przyciskiem i wybranie **Otwórz** (Open)). W systemie Windows wybierz **More info → Run anyway**, gdy pojawi się SmartScreen. Każde wydanie zawiera plik `SHA256SUMS` do sprawdzenia pobranych plików.

<details>
<summary><b>Instalacja w systemie Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Na Chromebooku te same pakiety działają w środowisku Linux; zobacz [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Wiersz poleceń i MCP

Onyou Office instaluje wiersz poleceń `onyouoffice`, który uruchamia te same silniki co aplikacje, bez otwierania żadnego okna. Agenci programistyczni korzystają z niego przez dołączony skill albo w postaci serwera MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** wyświetla agentów znalezionych na Twoim komputerze, instaluje skill jednym kliknięciem i pokazuje konfigurację MCP dla każdego klienta.

<details>
<summary><b>Więcej poleceń</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Każde polecenie wypisuje jednowierszowe podsumowanie albo jeden obiekt JSON z `--json`. Edycje są atomowe: odrzucona operacja pozostawia plik nietknięty. Wewnątrz `onyouoffice` nie jest wywoływany żaden model; tylko `search`, `image` i `media` korzystają z dostawcy skonfigurowanego w aplikacji. Pełna dokumentacja znajduje się w [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` to serwer stdio, który może uruchomić dowolny klient MCP (Claude Code, Claude Desktop, Cursor i inne), z jednym narzędziem na polecenie. Lokalny serwer HTTP wewnątrz aplikacji (`http://127.0.0.1:3093/mcp`, domyślnie wyłączony) pozwala agentowi tworzyć dokument Worda w widocznej karcie edytora. `onyouoffice mcp --http` udostępnia narzędzia innym komputerom; nasłuchiwanie poza loopback wymaga `--token`, a `GENOFFICE_ALLOWED_ROOTS` ogranicza foldery, z których mogą korzystać narzędzia.

</details>

## Prywatność

Nie ma konta Onyou Office ani analityki użytkowania. Dane opuszczają Twój komputer tylko przez funkcje, z których korzystasz:

- **Czat** trafia do wybranego przez Ciebie dostawcy AI. **Wyszukiwanie w sieci** trafia do usługi wyszukiwania ustawionej w Ustawieniach; bez klucza wyszukiwania korzysta z darmowej usługi Parallel, a następnie z DuckDuckGo.
- **Ponowne szeregowanie wyników wyszukiwania** jest domyślnie wyłączone. Po włączeniu zapytanie, nazwy plików i folderów oraz do 20 krótkich fragmentów trafiają do wybranej usługi szeregowania (domyślnie TypeSafe Jev).
- **Hide the selection from AI** nie gwarantuje prywatności: czat, pliki odczytywane z dysku, CLI i narzędzia MCP nadal mogą widzieć ukryty tekst.
- **Sprawdzanie aktualizacji** łączy się z GitHubem. **Raporty o awariach** są wyłączone, dopóki ich nie włączysz. Linki **Feedback** otwierają zgłoszenie na GitHubie lub szkic wiadomości e-mail z wypełnioną wersją aplikacji, wersją systemu operacyjnego i architekturą.

[PRIVACY.md](../../PRIVACY.md) zawiera pełną listę.

<details>
<summary><b>Często zadawane pytania</b></summary>

**Czy Onyou Office jest darmowy?** Tak. Jest otwartoźródłowy na licencji AGPL-3.0, darmowy dla osób prywatnych i zespołów.

**Czy działa offline?** Otwieranie, edycja, zapis i konwersja dokumentów odbywają się w pełni lokalnie. Czat, wyszukiwanie w sieci i narzędzia do obrazów potrzebują połączenia sieciowego ze skonfigurowanym dostawcą.

**Czy mogę używać go bez AI?** Tak. Każdy edytor działa bez dostawcy AI, a wiadomości z czatu trafiają tylko do skonfigurowanego przez Ciebie dostawcy.

**Którzy dostawcy AI działają?** W aplikacji: modele Claude z własnym kluczem Anthropic API lub przez Onyou AI (wkrótce), Codex z planem ChatGPT, lokalne modele przez Ollama lub LM Studio albo własny klucz do OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter i innych, a także dowolny endpoint zgodny z OpenAI. Claude Code łączy się w drugą stronę, przez MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Czy moje pliki nadal będą działać w Microsoft Office?** Tak. Zapis przepisuje tylko to, co zmieniłeś; każda inna część pliku jest kopiowana bajt w bajt.

**Czy mogę przekonwertować PDF do Worda?** Tak, na Twoim komputerze, z systemowym OCR dla zeskanowanych stron w macOS i Windows.

</details>

<details>
<summary><b>Rozwój</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets wymaga zestawu narzędzi Rust (`cargo` w PATH) dla swojego procesu pomocniczego `.xlsx`. Siedem aplikacji Electron współdzieli jedną warstwę silników złożoną z pakietów TypeScript; edycje są nakładane jako wąskie poprawki na oryginalny plik. Zobacz [CONTRIBUTING.md](../../CONTRIBUTING.md), aby poznać przegląd pakietów i kontrole, które musi przejść każda zmiana, oraz [SECURITY.md](../../SECURITY.md), aby poznać model bezpieczeństwa.

</details>

## Społeczność

Onyou Office jest w fazie beta, a Twoje opinie go kształtują. Użyj przycisku **Feedback** w aplikacji, otwórz [zgłoszenie na GitHubie](https://github.com/onyouoffice/onyouoffice/issues) lub napisz na [support@onyouoffice.com](mailto:support@onyouoffice.com). Na razie nie przyjmujemy pull requestów; zgłoszenia są mile widziane.

## Licencja

Onyou Office jest otwartoźródłowy na licencji [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Możesz używać go za darmo, również w pracy, a także zmieniać go i udostępniać na warunkach AGPL-3.0. Dystrybucja w formie zamkniętej, osadzanie w zamkniętym produkcie oraz usługi hostowane, które nie publikują zmodyfikowanego kodu źródłowego, wymagają pisemnej licencji komercyjnej; [LICENSING.md](../../LICENSING.md) wyjaśnia, co jest darmowe, a co jej wymaga.

Nazwa i logo Onyou Office nie są objęte licencjami oprogramowania; zobacz [TRADEMARK.md](../../TRADEMARK.md). Forki muszą używać własnej nazwy i własnego logo.

## Podziękowania

Zbudowany na GenOffice (Apache-2.0), którego kod zachowuje warunki [Apache License 2.0](../../LICENSE-APACHE); zobacz [NOTICE](../../NOTICE) oraz [CHANGES.md](../../CHANGES.md), gdzie wymieniono zmodyfikowane przez nas pliki.

<details>
<summary><b>Projekty open source, na których się opieramy</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, przez @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap i ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine i IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT) oraz fonty Liberation, Carlito, Caladea i Noto CJK (OFL/Apache-2.0). Dołączone informacje o komponentach zewnętrznych wymieniają każdy komponent wraz z jego licencją (`npm run notices`). „한글”, „한컴”, „HWP” i „HWPX” są zastrzeżonymi znakami towarowymi Hancom Inc.; Onyou Office nie jest powiązany z firmą Hancom.

</details>
