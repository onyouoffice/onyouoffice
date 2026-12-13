<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>Português (Brasil)</b></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.es.md">Español</a> · <a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<sub>Esta é uma tradução. Se houver diferença em relação ao README em inglês, vale a versão em inglês.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Ícone do Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[Download](#download) · [Ver demonstração](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [Site](https://onyouoffice.com) · [Privacidade](../../PRIVACY.md)

</div>

Altere o nome de um evento no resumo, no orçamento e na apresentação em uma única conversa. Revise e salve cada arquivo separadamente.

<p align="center">
  <a href="../DEMO.md"><img src="../assets/readme/hero-chat.webp" alt="Altere o nome de um evento no resumo, no orçamento e na apresentação em uma única conversa. Revise e salve cada arquivo separadamente." width="960"></a>
</p>

<p align="center"><a href="../DEMO.md">Ver demonstração · 16 s</a> · <sub>Respostas do modelo preparadas para a demonstração</sub></p>

O Onyou Office é uma suíte de escritório para desktop, gratuita e de código aberto, para macOS, Windows e Linux. Ele abre e salva arquivos `.docx`, `.xlsx` e `.pptx` de verdade, edita PDF, Markdown e HTML e oferece um único chat que trabalha com todos os documentos que você tem abertos.

## Por que o Onyou Office

**Um chat para todos os documentos.** O chat fica no Início e abre ao lado do que você estiver fazendo (**Show the chat** na barra de abas). Ele lê os documentos que você tem abertos, edita esses documentos ali mesmo e cria novos. Com **Track changes** ativado, as edições no Docs chegam como revisões no estilo do Word; o Sheets recebe fórmulas dinâmicas, não números colados; os slides continuam totalmente editáveis.

**Use os agentes que você já tem.** ChatGPT (Codex) · Google AI (Antigravity) · API · Ollama · LM Studio

**Arquivos do Office de verdade, local em primeiro lugar.** Você pode editar arquivos localmente sem uma conta. Ao usar um modelo na nuvem, o conteúdo necessário é enviado ao provedor escolhido.

## Um olhar mais de perto

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs · Harbor Lights">
      <p><b>Docs.</b> Layout do Word, comentários e controle de alterações, preservados de ponta a ponta. Peça uma edição ao chat e revise-a como revisões.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets · Harbor Lights · $18,000">
      <p><b>Sheets.</b> Fórmulas dinâmicas, tabelas dinâmicas e gráficos em um <code>.xlsx</code> de verdade, com um mecanismo nativo em Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides · Harbor Lights">
      <p><b>Slides.</b> Apresentações desenhadas na tela como <code>.pptx</code> de verdade, com slides mestres, layouts e guias inteligentes.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Home · Event brief.docx, Budget.xlsx, Stage plan.pptx">
      <p><b>Início.</b> Descreva o que você precisa ou abra uma pasta de trabalho. A busca de arquivos encontra documentos pelo que eles dizem.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Markdown · Harbor Lights">
      <p><b>Claro, escuro ou do sistema.</b> Os temas mudam o app, nunca o seu documento: exportações e impressões mantêm as cores do próprio arquivo.</p>
    </td>
  </tr>
</table>

Também inclui: **PDF** (edite o texto na página e converta PDF em Word, Excel ou PowerPoint no próprio dispositivo), **Markdown** (um editor de blocos sobre arquivos `.md` simples, com links wiki e visualização em grafo) e **HTML** (páginas criadas a partir de uma descrição, exportadas para PDF ou Word).

### Formatos compatíveis

| Formato                                        | Suporte                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | Abrir, editar e salvar nativamente, preservando os bytes                 |
| PDF                                            | Editar texto e imagens na página; converter para Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Editar; exportar para Word e PDF                                         |
| `.csv`                                         | Abrir no Sheets; Salvar grava os valores de volta no `.csv`              |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Abrir como cópia convertida em `.docx`/`.xlsx`/`.pptx`                   |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Abrir como cópia convertida em `.docx`/`.xlsx`/`.pptx`                   |
| `.hwp`, `.hwpx`                                | Abrir como cópia convertida em `.docx`                                   |

**HWP / HWPX → DOCX** · **Sheets → ODS** — Salvar uma cópia em ODS. Confira o resultado no aplicativo de destino. A formatação pode mudar durante a conversão.

## Download

| Plataforma                        | Requisitos                                            | Download                                                                                     |
| --------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon / Intel) | macOS 12+                                             | [`.dmg` mais recente](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)                 | Windows 10+                                           | [Instalador `.exe` mais recente](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage)    | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Pacotes mais recentes](https://github.com/onyouoffice/onyouoffice/releases/latest)          |

macOS · Apple Silicon (`arm64`) / Intel (`x64`) · Verifique o download com [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · ad hoc · Apple notarization ✗　 Windows · Authenticode ✗

<details>
<summary><b>Instalação no Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Em um Chromebook, os mesmos pacotes rodam dentro do ambiente Linux; consulte [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Linha de comando e MCP

O Onyou Office instala uma linha de comando `onyouoffice` que executa os mesmos mecanismos dos apps, sem abrir nenhuma janela. Os agentes de programação a usam por meio de uma skill incluída ou como servidor MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** lista os agentes encontrados no seu computador, instala a skill com um clique e mostra a configuração MCP de cada cliente.

<details>
<summary><b>Mais comandos</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Cada comando imprime um resumo de uma linha, ou um único objeto JSON com `--json`. As edições são atômicas: uma operação rejeitada deixa o arquivo intacto. Nenhum modelo é chamado dentro do `onyouoffice`; apenas `search`, `image` e `media` usam o provedor configurado no app. A referência completa está em [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` é um servidor stdio que qualquer cliente MCP pode iniciar (Claude Code, Claude Desktop, Cursor e outros), com uma ferramenta por comando. Um servidor HTTP local dentro do app (`http://127.0.0.1:3093/mcp`, desativado por padrão) permite que um agente crie um documento do Word em uma aba visível do editor. `onyouoffice mcp --http` disponibiliza as ferramentas para outras máquinas; escutar fora do loopback exige `--token`, e `GENOFFICE_ALLOWED_ROOTS` limita as pastas que as ferramentas podem usar.

</details>

## Privacidade

Não existe conta do Onyou Office nem análise de uso. Os dados só saem do seu computador pelos recursos que você usa:

- O **chat** vai para o provedor de IA que você escolher. A **pesquisa na web** vai para o serviço de pesquisa definido nas Configurações; sem uma chave de pesquisa, ela usa o serviço gratuito da Parallel e depois o DuckDuckGo.
- A **reclassificação dos resultados da pesquisa** vem desativada por padrão. Quando ativada, a consulta, os nomes de arquivos e pastas e até 20 trechos curtos vão para o serviço de reclassificação que você escolher (TypeSafe Jev por padrão).
- **Hide the selection from AI** não é uma garantia de privacidade: o chat, os arquivos lidos do disco, a CLI e as ferramentas MCP ainda podem ver o texto oculto.
- As **verificações de atualização** vão para o GitHub. Os **relatórios de falhas** ficam desativados até você ativá-los. Os links de **Feedback** abrem uma issue no GitHub ou um rascunho de e-mail com a versão do app, a versão do sistema operacional e a arquitetura já preenchidas.

[PRIVACY.md](../../PRIVACY.md) traz a lista completa.

<details>
<summary><b>Perguntas frequentes</b></summary>

**O Onyou Office é gratuito?** Sim. Ele é de código aberto sob a AGPL-3.0, gratuito para pessoas e equipes.

**Funciona offline?** Abrir, editar, salvar e converter documentos é totalmente local. O chat, a pesquisa na web e as ferramentas de imagem precisam de conexão de rede com o provedor que você configurar.

**Posso usar sem IA?** Sim. Todos os editores funcionam sem um provedor de IA, e as mensagens do chat vão apenas para o provedor que você configurar.

**Quais provedores de IA funcionam?** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**Meus arquivos vão continuar funcionando no Microsoft Office?** Confira o resultado no aplicativo de destino. A formatação pode mudar durante a conversão.

**Posso converter PDF em Word?** Sim, na sua máquina, com o OCR do sistema para páginas digitalizadas no macOS e no Windows.

</details>

<details>
<summary><b>Desenvolvimento</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

O Sheets precisa de uma toolchain Rust (`cargo` no PATH) para o seu processo auxiliar de `.xlsx`. Sete apps Electron compartilham uma única camada de mecanismos formada por pacotes TypeScript; as edições são aplicadas como patches pontuais sobre o arquivo original. Consulte [CONTRIBUTING.md](../../CONTRIBUTING.md) para um tour pelos pacotes e as verificações que toda alteração precisa passar, e [SECURITY.md](../../SECURITY.md) para o modelo de segurança.

</details>

## Comunidade

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

O Onyou Office está em beta e o seu feedback ajuda a moldá-lo. Use o botão **Feedback** no app, abra uma [issue no GitHub](https://github.com/onyouoffice/onyouoffice/issues) ou escreva para [support@onyouoffice.com](mailto:support@onyouoffice.com). Pull requests não estão sendo aceitos por enquanto; issues são bem-vindas.

## Licença

O Onyou Office é de código aberto sob a [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Você pode usá-lo de graça, inclusive no trabalho, e modificá-lo e compartilhá-lo nos termos da AGPL-3.0. Distribuição em código fechado, incorporação em um produto fechado e serviços hospedados que não publicam seu código-fonte modificado precisam de uma licença comercial por escrito; o [LICENSING.md](../../LICENSING.md) explica o que é gratuito e o que precisa de uma.

O nome e o logotipo do Onyou Office não são cobertos pelas licenças do software; consulte [TRADEMARK.md](../../TRADEMARK.md). Forks devem usar nome e logotipo próprios.

## Agradecimentos

Construído sobre o GenOffice (Apache-2.0), cujo código mantém os termos da [Apache License 2.0](../../third-party/licenses/LICENSE-APACHE); consulte [NOTICE](../../NOTICE), e [CHANGES.md](../../CHANGES.md) para os arquivos que modificamos.

<details>
<summary><b>Projetos de código aberto em que nos baseamos</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, via @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap e ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine e IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), e as fontes Liberation, Carlito, Caladea e Noto CJK (OFL/Apache-2.0). Os avisos de terceiros incluídos listam cada componente com sua licença (`npm run notices`).

</details>

---

<sub>"한글", "한컴", "HWP" e "HWPX" são marcas registradas da Hancom Inc.; o Onyou Office não tem afiliação com a Hancom.</sub>
