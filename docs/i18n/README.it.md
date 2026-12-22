<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>Italiano</b></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.es.md">Español</a> · <a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Icona di Onyou Office" width="72" height="72">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[Download](#download) · [Guarda la demo](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [Sito web](https://onyouoffice.com) · [Privacy](../../PRIVACY.md)

</div>

Onyou Office è una suite per ufficio desktop gratuita e open source per macOS, Windows e Linux. Apre e salva veri file `.docx`, `.xlsx` e `.pptx`, modifica PDF, Markdown e HTML e ti offre un'unica chat che lavora su tutti i documenti che hai aperto.

Il budget per rinnovare lo studio di casa scende da 2.500 a 2.000 dollari. Tieni la scrivania regolabile e la sedia e aggiorna guida, foglio di calcolo e presentazione con una sola richiesta.

<p align="center">
  <a href="../DEMO.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/hero-chat.webp">
      <img src="../assets/readme/home-office-makeover.webp" alt="Home Office Makeover · DOCX + XLSX + PPTX · $2,500 → $2,000" width="960">
    </picture>
  </a>
</p>

<p align="center">
  <a href="../assets/readme/home-office-makeover.mp4?raw=1">Demo in inglese · 19.4 s</a> ·
  <a href="../assets/readme/home-office-makeover-samples.zip?raw=1">Scarica gli 8 file (ZIP)</a> ·
  <a href="../DEMO.md">Guida</a>
</p>

<sub>Questa è una traduzione. In caso di differenze rispetto al README in inglese, prevale la versione inglese.</sub>

## Perché Onyou Office

**Confronta le modifiche prima di salvare.** Apri un file non salvato per confrontare estratti di testo o valori delle celle prima e dopo le modifiche dell’IA. Controlla la formattazione nell’editor. Salva o annulla le modifiche dell’IA per ciascun file.

**0.9.6** · Premi `+` accanto al documento per iniziare una chat. Torna a quella precedente dalla scheda vicina oppure apri l’elenco con `⌄`. Scegli **Solo chat** per ampliare la conversazione e premi la scheda del file per tornare all’editor.

**Veri file Office, prima di tutto in locale.** Puoi modificare i file in locale senza un account. Se usi un modello cloud, i contenuti necessari vengono inviati al fornitore scelto.

## Uno sguardo più da vicino

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Cinque pagine per le cinque zone dello studio">
      <p><b>Docs</b> · Cinque pagine per le cinque zone dello studio</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="36 voci di spesa e due grafici">
      <p><b>Sheets</b> · 36 voci di spesa e due grafici</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Quattro settimane in otto diapositive">
      <p><b>Slides</b> · Quattro settimane in otto diapositive</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/compare-changes.webp" alt="Confronto dei budget prima del salvataggio">
      <p>Confronto dei budget prima del salvataggio</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/template-fill.webp" alt="Lista di controllo prima e dopo la compilazione">
      <p>Lista di controllo prima e dopo la compilazione</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Copertina in modalità scura">
      <p>Copertina in modalità scura</p>
    </td>
  </tr>
</table>

Sono inclusi anche: **PDF** (modifica del testo nella pagina, conversione da PDF a Word, Excel o PowerPoint sul dispositivo), **Markdown** (un editor a blocchi su semplici file `.md`, con link wiki e vista a grafo) e **HTML** (pagine create a partire da una descrizione, esportabili in PDF o Word).

### Formati supportati

| Formato                                        | Supporto                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Apertura, modifica e salvataggio nativi, preservando i byte                       |
| PDF                                            | Modifica di testo e immagini nella pagina; conversione in Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Modifica; esportazione in Word e PDF                                              |
| `.csv`                                         | Apertura in Sheets; Salva riscrive i valori nel `.csv`                            |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Apertura come copia convertita in `.docx`/`.xlsx`/`.pptx`                         |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Apertura come copia convertita in `.docx`/`.xlsx`/`.pptx`                         |
| `.hwp`, `.hwpx`                                | Apertura come copia convertita in `.docx`                                         |

**HWP / HWPX → DOCX** · **Sheets → ODS** — Salva una copia in formato ODS. Controlla il risultato nell’app di destinazione. La conversione può modificare la formattazione.

## Download

| Piattaforma                    | Requisiti                                             | Download                                                                                               |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Ultimo `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)                            |
| **Windows** (x64)              | Windows 10+                                           | [Ultimo programma di installazione `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Ultimi pacchetti](https://github.com/onyouoffice/onyouoffice/releases/latest)                         |

Verifica il download con [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · Developer ID · Apple notarization ✓　 Windows · Authenticode ✗

<details>
<summary><b>Installazione su Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Su un Chromebook, gli stessi pacchetti funzionano all'interno dell'ambiente Linux; vedi [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Riga di comando e MCP

Onyou Office installa una riga di comando `onyouoffice` che esegue gli stessi motori delle app, senza aprire alcuna finestra. Gli agenti di programmazione la usano tramite una skill inclusa o come server MCP.

```bash
onyouoffice convert notes.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** elenca gli agenti trovati sul tuo computer, installa la skill con un clic e mostra la configurazione MCP per ogni client.

<details>
<summary><b>Altri comandi</b></summary>

```bash
onyouoffice info notes.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out agenda.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read notes.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render notes.docx --out shots/          # one PNG per page
onyouoffice open agenda.xlsx                          # hand the result to the editor
```

Ogni comando stampa un riepilogo di una riga, oppure un singolo oggetto JSON con `--json`. Le modifiche sono atomiche: un'operazione rifiutata lascia il file intatto. All'interno di `onyouoffice` non viene chiamato alcun modello; solo `search`, `image` e `media` usano il provider configurato nell'app. Il riferimento completo si trova in [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` è un server stdio che qualsiasi client MCP può avviare (Claude Code, Claude Desktop, Cursor e altri), con uno strumento per comando. Un server HTTP locale all'interno dell'app (`http://127.0.0.1:3093/mcp`, disattivato per impostazione predefinita) permette a un agente di creare un documento Word in una scheda dell'editor visibile. `onyouoffice mcp --http` rende disponibili gli strumenti ad altri computer; per l'ascolto al di fuori di loopback serve `--token`, e `GENOFFICE_ALLOWED_ROOTS` limita le cartelle che gli strumenti possono usare.

</details>

## Privacy

L'account Onyou Office è facoltativo e serve solo per Onyou AI. Non c'è alcuna analisi dell'utilizzo. I dati lasciano il tuo computer solo tramite le funzioni che usi:

- La **chat** va al provider di IA che scegli. La **ricerca web** va al servizio di ricerca impostato nelle Impostazioni; senza una chiave di ricerca usa il servizio gratuito di Parallel e poi DuckDuckGo.
- Il **riordinamento dei risultati di ricerca** è disattivato per impostazione predefinita. Se attivo, la query, i nomi di file e cartelle e fino a 20 brevi estratti vanno al servizio di riordinamento che scegli (TypeSafe Jev per impostazione predefinita).
- **Hide the selection from AI** non è una garanzia di privacy: la chat, i file letti dal disco, la CLI e gli strumenti MCP possono comunque vedere il testo nascosto.
- I **controlli degli aggiornamenti** vanno a GitHub. I **rapporti sugli arresti anomali** sono disattivati finché non li attivi. I link **Feedback** aprono una issue su GitHub o una bozza di e-mail con la versione dell'app, la versione del sistema operativo e l'architettura già compilate.

[PRIVACY.md](../../PRIVACY.md) contiene l'elenco completo.

<details>
<summary><b>Domande frequenti</b></summary>

**Onyou Office è gratuito?** Sì. È open source con licenza AGPL-3.0, gratuito per privati e team.

**Funziona offline?** Apertura, modifica, salvataggio e conversione dei documenti avvengono interamente in locale. La chat, la ricerca web e gli strumenti per le immagini richiedono una connessione di rete verso il provider che configuri.

**Posso usarlo senza IA?** Sì. Ogni editor funziona senza un provider di IA, e i messaggi della chat vanno solo al provider che configuri.

**Quali provider di IA funzionano?** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**I miei file funzioneranno ancora in Microsoft Office?** Controlla il risultato nell’app di destinazione. La conversione può modificare la formattazione.

**Posso convertire un PDF in Word?** Sì, sul tuo computer, con l'OCR di sistema per le pagine scansionate su macOS e Windows.

</details>

<details>
<summary><b>Sviluppo</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets richiede una toolchain Rust (`cargo` nel PATH) per il suo processo ausiliario `.xlsx`. Sette app Electron condividono un unico livello di motori composto da pacchetti TypeScript; le modifiche vengono applicate come patch mirate al file originale. Consulta [CONTRIBUTING.md](../../CONTRIBUTING.md) per una panoramica dei pacchetti e i controlli che ogni modifica deve superare, e [SECURITY.md](../../SECURITY.md) per il modello di sicurezza.

</details>

## Community

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office è in beta e il tuo feedback gli dà forma. Usa il pulsante **Feedback** nell'app, apri una [issue su GitHub](https://github.com/onyouoffice/onyouoffice/issues) o scrivi a [support@onyouoffice.com](mailto:support@onyouoffice.com). Per ora le pull request non vengono accettate; le issue sono benvenute.

## Licenza

Onyou Office è open source con la [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Puoi usarlo gratuitamente, anche al lavoro, e modificarlo e condividerlo secondo la AGPL-3.0. La distribuzione a codice chiuso, l'integrazione in un prodotto chiuso e i servizi ospitati che non pubblicano il proprio codice sorgente modificato richiedono una licenza commerciale scritta; [LICENSING.md](../../LICENSING.md) spiega cosa è gratuito e cosa ne richiede una.

Il nome e il logo di Onyou Office non sono coperti dalle licenze del software; vedi [TRADEMARK.md](../../TRADEMARK.md). I fork devono usare un nome e un logo propri.

## Ringraziamenti

Basato su GenOffice (Apache-2.0), il cui codice resta soggetto ai termini della [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE); vedi [NOTICE](../../NOTICE), e [CHANGES.md](../../CHANGES.md) per i file che abbiamo modificato.

<details>
<summary><b>Progetti open source su cui ci basiamo</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, tramite @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap e ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine e IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), e i font Liberation, Carlito, Caladea e Noto CJK (OFL/Apache-2.0). Gli avvisi di terze parti inclusi elencano ogni componente con la relativa licenza (`npm run notices`).

</details>

---

<sub>«한글», «한컴», «HWP» e «HWPX» sono marchi registrati di Hancom Inc.; Onyou Office non è affiliato a Hancom.</sub>
