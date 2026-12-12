<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <b>Deutsch</b></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Dies ist eine Übersetzung. Weicht sie vom englischen README ab, gilt die englische Fassung.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office-Symbol" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Stell es dir vor. Deine Agenten setzen es um.

![Version 0.9.5 Beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Lizenz AGPL-3.0 oder kommerziell](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Plattformen macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Download](#download) · [CLI](#kommandozeile-und-mcp) · [MCP](#kommandozeile-und-mcp) · [Website](https://onyouoffice.com) · [Datenschutz](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Ein Chat mit der Bitte, das Verlängerungsziel für Summit Freight sowohl in Q3 Vendor Review.docx als auch in FY27 Operations Budget.xlsx auf eine Tarifsenkung von 5 % zu ändern; die Antwort nennt voraussichtliche jährliche Einsparungen von $90,750, daneben die überarbeitete Lieferantenbewertung in Docs" width="900">
</p>

Onyou Office ist eine kostenlose Open-Source-Office-Suite für den Desktop unter macOS, Windows und Linux. Sie öffnet und speichert echte `.docx`-, `.xlsx`- und `.pptx`-Dateien, bearbeitet PDF, Markdown und HTML und bietet einen einzigen Chat, der über alle geöffneten Dokumente hinweg arbeitet.

## Warum Onyou Office

**Ein Chat für alle Dokumente.** Der Chat befindet sich auf der Startseite und öffnet sich neben allem, woran du gerade arbeitest (**Show the chat** in der Tableiste). Er liest deine geöffneten Dokumente, bearbeitet sie direkt und erstellt neue. Ist **Track changes** aktiviert, kommen Änderungen in Docs als Überarbeitungen wie in Word an; Sheets erhält lebendige Formeln statt eingefügter Zahlen; Folien bleiben vollständig bearbeitbar.

**Nutze die Agenten, die du schon hast.** Claude Code, Codex, Cursor und andere Agenten verbinden sich über die Kommandozeile `onyouoffice` und den MCP-Server und erstellen und bearbeiten echte Office-Dateien auf deinem Rechner. In der App läuft der Chat auf Claude-Modellen mit deinem eigenen Anthropic-API-Schlüssel oder über Onyou AI (demnächst), auf dem Codex, das bereits auf deinem Computer installiert ist, mit deinem ChatGPT-Abo oder mit deinem eigenen Schlüssel für OpenAI, Gemini und viele weitere, lokale Modellserver eingeschlossen.

**Echte Office-Dateien, lokal zuerst.** Dateien werden auf deinem Rechner geöffnet, bearbeitet, gespeichert und konvertiert, ganz ohne Konto. Beim Speichern bleiben die Bytes erhalten: Nur was du geändert hast, wird neu geschrieben, sodass Dokumente in Word, Excel und PowerPoint weiter funktionieren.

## Ein genauerer Blick

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Eine Lieferantenbewertung für Q3 in Docs mit Kopfzeile, einer Bewertungstabelle der Lieferanten und ausgeschalteter Änderungsverfolgung">
      <p><b>Docs.</b> Word-Layout, Kommentare und nachverfolgte Änderungen bleiben beim Öffnen und Speichern erhalten. Bitte den Chat um eine Änderung und prüfe sie als Überarbeitungen.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Eine Budget-Arbeitsmappe mit Formeln und einem Diagramm in Sheets">
      <p><b>Sheets.</b> Lebendige Formeln, Pivot-Tabellen und Diagramme in einer echten <code>.xlsx</code>, angetrieben von einer nativen Rust-Engine.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Eine Planungspräsentation bei der Bearbeitung in Slides">
      <p><b>Slides.</b> Präsentationen, als echte <code>.pptx</code> auf die Leinwand gezeichnet, mit Mastern, Layouts und intelligenten Hilfslinien.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Die Startseite mit dem Eingabefeld, Schnellstart-Vorschlägen und dem Ordner Q4-Planning in der Seitenleiste">
      <p><b>Startseite.</b> Beschreibe, was du brauchst, oder öffne einen Arbeitsordner. Die Dateisuche findet Dokumente anhand ihres Inhalts.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Besprechungsnotizen im Markdown-Editor im dunklen Modus">
      <p><b>Hell, dunkel oder wie das System.</b> Designs ändern die App, nie dein Dokument: Exporte und Ausdrucke behalten die eigenen Farben der Datei.</p>
    </td>
  </tr>
</table>

Außerdem enthalten: **PDF** (Text direkt auf der Seite bearbeiten, PDF auf dem Gerät in Word, Excel oder PowerPoint konvertieren), **Markdown** (ein Block-Editor für einfache `.md`-Dateien mit Wiki-Links und Graphansicht) und **HTML** (Seiten aus einer Beschreibung erstellen und als PDF oder Word exportieren).

<details>
<summary><b>Unterstützte Formate</b></summary>

| Format                                         | Unterstützung                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | Nativ öffnen, bearbeiten und speichern, byte-erhaltend                         |
| PDF                                            | Text und Bilder auf der Seite bearbeiten; in Word, Excel, PowerPoint umwandeln |
| Markdown (`.md`), HTML                         | Bearbeiten; nach Word und PDF exportieren                                      |
| `.csv`                                         | In Sheets öffnen; Speichern schreibt die Werte zurück in die `.csv`            |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Als konvertierte `.docx`/`.xlsx`/`.pptx`-Kopie öffnen                          |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Als konvertierte `.docx`/`.xlsx`/`.pptx`-Kopie öffnen                          |
| `.hwp`, `.hwpx`                                | Als konvertierte `.docx`-Kopie öffnen                                          |

Konvertierte Kopien werden auf deinem Rechner erstellt; die Originaldatei wird nie verändert. Die Konvertierung erfolgt nur in eine Richtung und kann Funktionen verlieren, die das Quellformat hat, OOXML aber nicht; bei den meisten Formaten erscheint vorher eine Bestätigung.

</details>

## Download

| Plattform                      | Voraussetzungen                                       | Download                                                                                |
| ------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Neueste `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [Neuester `.exe`-Installer](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Neueste Pakete](https://github.com/onyouoffice/onyouoffice/releases/latest)            |

Die ersten Versionen sind noch nicht codesigniert. Öffne die App unter macOS einmal, gehe dann zu **Systemeinstellungen → Datenschutz & Sicherheit** (System Settings → Privacy & Security) und wähle **Dennoch öffnen** (Open Anyway) (unter macOS 14 und früher funktioniert auch ein Rechtsklick auf die App und **Öffnen** (Open)). Unter Windows wähle **More info → Run anyway**, wenn SmartScreen erscheint. Jede Version enthält eine Datei `SHA256SUMS`, mit der du deinen Download prüfen kannst.

<details>
<summary><b>Installation unter Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Auf einem Chromebook laufen dieselben Pakete in der Linux-Umgebung; siehe [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Kommandozeile und MCP

Onyou Office installiert die Kommandozeile `onyouoffice`, die dieselben Engines wie die Apps ausführt, ohne ein Fenster zu öffnen. Coding-Agenten nutzen sie über einen mitgelieferten Skill oder als MCP-Server.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** listet die auf deinem Computer gefundenen Agenten auf, installiert den Skill mit einem Klick und zeigt die MCP-Einrichtung für jeden Client.

<details>
<summary><b>Weitere Befehle</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Jeder Befehl gibt eine einzeilige Zusammenfassung aus, mit `--json` ein einzelnes JSON-Objekt. Änderungen sind atomar: Eine abgelehnte Operation lässt die Datei unverändert. Innerhalb von `onyouoffice` findet kein Modellaufruf statt; nur `search`, `image` und `media` nutzen den in der App eingerichteten Anbieter. Die vollständige Referenz steht in [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` ist ein stdio-Server, den jeder MCP-Client starten kann (Claude Code, Claude Desktop, Cursor und andere), mit einem Tool pro Befehl. Ein lokaler HTTP-Server in der App (`http://127.0.0.1:3093/mcp`, standardmäßig aus) lässt einen Agenten ein Word-Dokument in einem sichtbaren Editor-Tab aufbauen. `onyouoffice mcp --http` stellt die Tools anderen Rechnern bereit; eine Bindung außerhalb von Loopback erfordert `--token`, und `GENOFFICE_ALLOWED_ROOTS` beschränkt die Ordner, die die Tools verwenden dürfen.

</details>

## Datenschutz

Es gibt kein Onyou Office-Konto und keine Nutzungsanalyse. Daten verlassen deinen Computer nur über Funktionen, die du nutzt:

- Der **Chat** geht an den KI-Anbieter deiner Wahl. Die **Websuche** geht an den in den Einstellungen festgelegten Suchdienst; ohne Suchschlüssel nutzt sie den kostenlosen Dienst von Parallel und danach DuckDuckGo.
- Das **Reranking der Suche** ist standardmäßig aus. Ist es aktiviert, gehen die Suchanfrage, Datei- und Ordnernamen sowie bis zu 20 kurze Auszüge an den von dir gewählten Reranking-Dienst (standardmäßig TypeSafe Jev).
- **Hide the selection from AI** ist keine Datenschutzgarantie: Der Chat, von der Festplatte gelesene Dateien, die CLI und die MCP-Tools können den ausgeblendeten Text weiterhin sehen.
- **Update-Prüfungen** gehen an GitHub. **Absturzberichte** sind aus, bis du sie einschaltest. Die **Feedback**-Links öffnen ein GitHub-Issue oder einen E-Mail-Entwurf, in dem App-Version, Betriebssystemversion und Architektur bereits eingetragen sind.

[PRIVACY.md](../../PRIVACY.md) enthält die vollständige Liste.

<details>
<summary><b>Häufige Fragen</b></summary>

**Ist Onyou Office kostenlos?** Ja. Es ist Open Source unter der AGPL-3.0, kostenlos für Einzelpersonen und Teams.

**Funktioniert es offline?** Öffnen, Bearbeiten, Speichern und Konvertieren von Dokumenten läuft vollständig lokal. Chat, Websuche und Bildwerkzeuge brauchen eine Netzwerkverbindung zu dem Anbieter, den du einrichtest.

**Kann ich es ohne KI nutzen?** Ja. Jeder Editor funktioniert ohne KI-Anbieter, und Chatnachrichten gehen nur an den Anbieter, den du einrichtest.

**Welche KI-Anbieter funktionieren?** In der App: Claude-Modelle mit deinem eigenen Anthropic-API-Schlüssel oder über Onyou AI (demnächst), Codex mit einem ChatGPT-Abo, lokale Modelle über Ollama oder LM Studio oder dein eigener Schlüssel für OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter und andere, dazu jeder OpenAI-kompatible Endpunkt. Claude Code verbindet sich in der Gegenrichtung über MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Funktionieren meine Dateien weiterhin in Microsoft Office?** Ja. Beim Speichern wird nur neu geschrieben, was du geändert hast; jeder andere Teil der Datei wird Byte für Byte übernommen.

**Kann ich PDF in Word umwandeln?** Ja, auf deinem Rechner, mit der OCR des Systems für gescannte Seiten unter macOS und Windows.

</details>

<details>
<summary><b>Entwicklung</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets braucht für seinen `.xlsx`-Sidecar eine Rust-Toolchain (`cargo` im PATH). Sieben Electron-Apps teilen sich eine Engine-Schicht aus TypeScript-Paketen; Änderungen werden als eng begrenzte Patches auf die Originaldatei angewendet. In [CONTRIBUTING.md](../../CONTRIBUTING.md) findest du einen Überblick über die Pakete und die Prüfungen, die jede Änderung bestehen muss, und in [SECURITY.md](../../SECURITY.md) das Sicherheitsmodell.

</details>

## Community

Onyou Office ist in der Beta, und dein Feedback prägt es. Nutze den **Feedback**-Button in der App, eröffne ein [GitHub-Issue](https://github.com/onyouoffice/onyouoffice/issues) oder schreibe an [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull Requests werden vorerst nicht angenommen; Issues sind willkommen.

## Lizenz

Onyou Office ist Open Source unter der [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Du kannst es kostenlos nutzen, auch beruflich, und es unter der AGPL-3.0 verändern und weitergeben. Closed-Source-Vertrieb, die Einbettung in ein geschlossenes Produkt und gehostete Dienste, die ihren geänderten Quellcode nicht veröffentlichen, benötigen eine schriftliche kommerzielle Lizenz; [LICENSING.md](../../LICENSING.md) erklärt, was kostenlos ist und was eine Lizenz braucht.

Name und Logo von Onyou Office fallen nicht unter die Softwarelizenzen; siehe [TRADEMARK.md](../../TRADEMARK.md). Forks müssen einen eigenen Namen und ein eigenes Logo verwenden.

## Danksagungen

Basiert auf GenOffice (Apache-2.0), dessen Code weiterhin den Bedingungen der [Apache License 2.0](../../LICENSE-APACHE) unterliegt; siehe [NOTICE](../../NOTICE) sowie [CHANGES.md](../../CHANGES.md) für die von uns geänderten Dateien.

<details>
<summary><b>Open-Source-Projekte, auf denen wir aufbauen</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, über @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap und ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine und IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT) sowie die Schriften Liberation, Carlito, Caladea und Noto CJK (OFL/Apache-2.0). Die mitgelieferten Drittanbieterhinweise führen jede Komponente mit ihrer Lizenz auf (`npm run notices`). „한글“, „한컴“, „HWP“ und „HWPX“ sind eingetragene Marken von Hancom Inc.; Onyou Office steht in keiner Verbindung zu Hancom.

</details>
