<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <b>Italiano</b> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Questa è una traduzione. In caso di differenze rispetto al README in inglese, prevale la versione inglese.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Icona di Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Immaginalo. I tuoi agenti lo realizzeranno.

![Versione 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Licenza AGPL-3.0 o commerciale](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Piattaforme macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Download](#download) · [CLI](#riga-di-comando-e-mcp) · [MCP](#riga-di-comando-e-mcp) · [Sito web](https://onyouoffice.com) · [Privacy](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Una chat che chiede di aggiornare l'obiettivo di rinnovo di Summit Freight a una riduzione della tariffa del 5% sia in Q3 Vendor Review.docx sia in FY27 Operations Budget.xlsx, con una risposta che indica $90,750 di risparmio annuo previsto, accanto alla revisione dei fornitori aggiornata in Docs" width="900">
</p>

Onyou Office è una suite per ufficio desktop gratuita e open source per macOS, Windows e Linux. Apre e salva veri file `.docx`, `.xlsx` e `.pptx`, modifica PDF, Markdown e HTML e ti offre un'unica chat che lavora su tutti i documenti che hai aperto.

## Perché Onyou Office

**Un'unica chat per tutti i documenti.** La chat si trova nella Home e si apre accanto a ciò su cui stai lavorando (**Show the chat** nella barra delle schede). Legge i documenti che hai aperto, li modifica direttamente e ne crea di nuovi. Con **Track changes** attivo, le modifiche in Docs arrivano come revisioni in stile Word; Sheets riceve formule attive, non numeri incollati; le diapositive restano completamente modificabili.

**Usa gli agenti che hai già.** Claude Code, Codex, Cursor e altri agenti si collegano tramite la riga di comando `onyouoffice` e il server MCP per creare e modificare veri file Office sul tuo computer. Nell'app, la chat funziona con i modelli Claude usando la tua chiave API Anthropic o tramite Onyou AI (in arrivo), con il Codex già presente sul tuo computer e il tuo piano ChatGPT, oppure con la tua chiave per OpenAI, Gemini e molti altri, compresi i server di modelli locali.

**Veri file Office, prima di tutto in locale.** I file si aprono, si modificano, si salvano e si convertono sul tuo computer, senza account. Il salvataggio preserva i byte: viene riscritto solo ciò che hai modificato, così i documenti continuano a funzionare in Word, Excel e PowerPoint.

## Uno sguardo più da vicino

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Una revisione dei fornitori del terzo trimestre aperta in Docs, con un'intestazione, una tabella di valutazione dei fornitori e il rilevamento delle modifiche disattivato">
      <p><b>Docs.</b> Layout di Word, commenti e revisioni, conservati in andata e ritorno. Chiedi una modifica alla chat e controllala come revisioni.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Una cartella di lavoro di budget con formule e un grafico in Sheets">
      <p><b>Sheets.</b> Formule attive, tabelle pivot e grafici in un vero <code>.xlsx</code>, con un motore nativo in Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Una presentazione di pianificazione in fase di modifica in Slides">
      <p><b>Slides.</b> Presentazioni disegnate sulla tela come veri <code>.pptx</code>, con schemi, layout e guide smart.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="La Home con la casella di richiesta, i suggerimenti per iniziare subito e la cartella Q4-Planning nella barra laterale">
      <p><b>Home.</b> Descrivi ciò che ti serve o apri una cartella di lavoro. La ricerca dei file trova i documenti in base al loro contenuto.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Appunti di una riunione nell'editor Markdown in modalità scura">
      <p><b>Chiaro, scuro o di sistema.</b> I temi cambiano l'app, mai il tuo documento: esportazioni e stampe mantengono i colori propri del file.</p>
    </td>
  </tr>
</table>

Sono inclusi anche: **PDF** (modifica del testo nella pagina, conversione da PDF a Word, Excel o PowerPoint sul dispositivo), **Markdown** (un editor a blocchi su semplici file `.md`, con link wiki e vista a grafo) e **HTML** (pagine create a partire da una descrizione, esportabili in PDF o Word).

<details>
<summary><b>Formati supportati</b></summary>

| Formato                                        | Supporto                                                                          |
| ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Apertura, modifica e salvataggio nativi, preservando i byte                       |
| PDF                                            | Modifica di testo e immagini nella pagina; conversione in Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Modifica; esportazione in Word e PDF                                              |
| `.csv`                                         | Apertura in Sheets; Salva riscrive i valori nel `.csv`                            |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Apertura come copia convertita in `.docx`/`.xlsx`/`.pptx`                         |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Apertura come copia convertita in `.docx`/`.xlsx`/`.pptx`                         |
| `.hwp`, `.hwpx`                                | Apertura come copia convertita in `.docx`                                         |

Le copie convertite vengono create sul tuo computer; il file originale non viene mai modificato. La conversione è a senso unico e può perdere funzioni che il formato di origine ha ma OOXML no; la maggior parte dei formati chiede prima una conferma.

</details>

## Download

| Piattaforma                    | Requisiti                                             | Download                                                                                               |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Ultimo `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)                            |
| **Windows** (x64)              | Windows 10+                                           | [Ultimo programma di installazione `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Ultimi pacchetti](https://github.com/onyouoffice/onyouoffice/releases/latest)                         |

Le prime versioni non sono ancora firmate. Su macOS, apri l'app una volta, poi vai in **Impostazioni di Sistema → Privacy e sicurezza** (System Settings → Privacy & Security) e scegli **Apri comunque** (Open Anyway) (su macOS 14 e precedenti funziona anche fare clic con il tasto destro sull'app e scegliere **Apri** (Open)). Su Windows, scegli **More info → Run anyway** quando compare SmartScreen. Ogni versione include un file `SHA256SUMS` per verificare il download.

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
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** elenca gli agenti trovati sul tuo computer, installa la skill con un clic e mostra la configurazione MCP per ogni client.

<details>
<summary><b>Altri comandi</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Ogni comando stampa un riepilogo di una riga, oppure un singolo oggetto JSON con `--json`. Le modifiche sono atomiche: un'operazione rifiutata lascia il file intatto. All'interno di `onyouoffice` non viene chiamato alcun modello; solo `search`, `image` e `media` usano il provider configurato nell'app. Il riferimento completo si trova in [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` è un server stdio che qualsiasi client MCP può avviare (Claude Code, Claude Desktop, Cursor e altri), con uno strumento per comando. Un server HTTP locale all'interno dell'app (`http://127.0.0.1:3093/mcp`, disattivato per impostazione predefinita) permette a un agente di creare un documento Word in una scheda dell'editor visibile. `onyouoffice mcp --http` rende disponibili gli strumenti ad altri computer; per l'ascolto al di fuori di loopback serve `--token`, e `GENOFFICE_ALLOWED_ROOTS` limita le cartelle che gli strumenti possono usare.

</details>

## Privacy

Non esiste un account Onyou Office né alcuna analisi dell'utilizzo. I dati lasciano il tuo computer solo tramite le funzioni che usi:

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

**Quali provider di IA funzionano?** Nell'app: modelli Claude con la tua chiave API Anthropic o tramite Onyou AI (in arrivo), Codex con un piano ChatGPT, modelli locali tramite Ollama o LM Studio, oppure la tua chiave per OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter e altri, oltre a qualsiasi endpoint compatibile con OpenAI. Claude Code si collega nella direzione opposta, tramite MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**I miei file funzioneranno ancora in Microsoft Office?** Sì. Il salvataggio riscrive solo ciò che hai modificato; ogni altra parte del file viene copiata byte per byte.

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

Onyou Office è in beta e il tuo feedback gli dà forma. Usa il pulsante **Feedback** nell'app, apri una [issue su GitHub](https://github.com/onyouoffice/onyouoffice/issues) o scrivi a [support@onyouoffice.com](mailto:support@onyouoffice.com). Per ora le pull request non vengono accettate; le issue sono benvenute.

## Licenza

Onyou Office è open source con la [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Puoi usarlo gratuitamente, anche al lavoro, e modificarlo e condividerlo secondo la AGPL-3.0. La distribuzione a codice chiuso, l'integrazione in un prodotto chiuso e i servizi ospitati che non pubblicano il proprio codice sorgente modificato richiedono una licenza commerciale scritta; [LICENSING.md](../../LICENSING.md) spiega cosa è gratuito e cosa ne richiede una.

Il nome e il logo di Onyou Office non sono coperti dalle licenze del software; vedi [TRADEMARK.md](../../TRADEMARK.md). I fork devono usare un nome e un logo propri.

## Ringraziamenti

Basato su GenOffice (Apache-2.0), il cui codice resta soggetto ai termini della [Apache License 2.0](../../LICENSE-APACHE); vedi [NOTICE](../../NOTICE), e [CHANGES.md](../../CHANGES.md) per i file che abbiamo modificato.

<details>
<summary><b>Progetti open source su cui ci basiamo</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, tramite @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap e ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine e IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), e i font Liberation, Carlito, Caladea e Noto CJK (OFL/Apache-2.0). Gli avvisi di terze parti inclusi elencano ogni componente con la relativa licenza (`npm run notices`). «한글», «한컴», «HWP» e «HWPX» sono marchi registrati di Hancom Inc.; Onyou Office non è affiliato a Hancom.

</details>
