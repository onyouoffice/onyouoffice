<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>Français</b></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.es.md">Español</a> · <a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<sub>Ceci est une traduction. En cas de divergence avec le README anglais, la version anglaise prévaut.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Icône d'Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[Téléchargement](#téléchargement) · [Voir la démo](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [Site web](https://onyouoffice.com) · [Confidentialité](../../PRIVACY.md)

</div>

Renommez un événement dans la note de présentation, le budget et le diaporama en une seule conversation. Vérifiez et enregistrez chaque fichier séparément.

<p align="center">
  <a href="../DEMO.md"><img src="../assets/readme/hero-chat.webp" alt="Renommez un événement dans la note de présentation, le budget et le diaporama en une seule conversation. Vérifiez et enregistrez chaque fichier séparément." width="960"></a>
</p>

<p align="center"><a href="../DEMO.md">Voir la démo · 16 s</a> · <sub>Réponses du modèle préparées pour la démo</sub></p>

Onyou Office est une suite bureautique de bureau gratuite et open source pour macOS, Windows et Linux. Elle ouvre et enregistre de vrais fichiers `.docx`, `.xlsx` et `.pptx`, modifie les PDF, le Markdown et le HTML, et vous offre un seul chat qui travaille sur tous les documents que vous avez ouverts.

## Pourquoi Onyou Office

**Un seul chat pour tous vos documents.** Le chat se trouve sur l'Accueil et s'ouvre à côté de ce sur quoi vous travaillez (**Show the chat** dans la barre d'onglets). Il lit les documents que vous avez ouverts, les modifie sur place et en crée de nouveaux. Avec **Track changes** activé, les modifications dans Docs arrivent sous forme de révisions à la manière de Word ; Sheets reçoit des formules dynamiques, pas des nombres collés ; les diapositives restent entièrement modifiables.

**Utilisez les agents que vous avez déjà.** ChatGPT (Codex) · Google AI (Antigravity) · API · Ollama · LM Studio

**De vrais fichiers Office, en local d'abord.** Vous pouvez modifier vos fichiers en local sans compte. Si vous utilisez un modèle dans le cloud, le contenu nécessaire est envoyé au fournisseur choisi.

## Vue d'ensemble

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs · Harbor Lights">
      <p><b>Docs.</b> Mise en page Word, commentaires et suivi des modifications, conservés à l'aller-retour. Demandez une modification au chat et relisez-la sous forme de révisions.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets · Harbor Lights · $18,000">
      <p><b>Sheets.</b> Formules dynamiques, tableaux croisés dynamiques et graphiques dans un vrai <code>.xlsx</code>, grâce à un moteur natif en Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides · Harbor Lights">
      <p><b>Slides.</b> Des présentations dessinées sur le canevas en vrais <code>.pptx</code>, avec masques, dispositions et repères intelligents.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Home · Event brief.docx, Budget.xlsx, Stage plan.pptx">
      <p><b>Accueil.</b> Décrivez ce dont vous avez besoin ou ouvrez un dossier de travail. La recherche de fichiers trouve les documents d'après leur contenu.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Markdown · Harbor Lights">
      <p><b>Clair, sombre ou système.</b> Les thèmes changent l'application, jamais votre document : les exports et les impressions conservent les couleurs propres au fichier.</p>
    </td>
  </tr>
</table>

Également inclus : **PDF** (modifier le texte dans la page, convertir un PDF en Word, Excel ou PowerPoint sur l'appareil), **Markdown** (un éditeur par blocs sur des fichiers `.md` bruts, avec liens wiki et vue en graphe) et **HTML** (des pages créées à partir d'une description, exportées en PDF ou Word).

### Formats pris en charge

| Format                                         | Prise en charge                                                                     |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Ouvrir, modifier et enregistrer en natif, en préservant les octets                  |
| PDF                                            | Modifier le texte et les images dans la page ; convertir en Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Modifier ; exporter en Word et PDF                                                  |
| `.csv`                                         | Ouvrir dans Sheets ; Enregistrer réécrit les valeurs dans le `.csv`                 |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Ouvrir sous forme de copie convertie en `.docx`/`.xlsx`/`.pptx`                     |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Ouvrir sous forme de copie convertie en `.docx`/`.xlsx`/`.pptx`                     |
| `.hwp`, `.hwpx`                                | Ouvrir sous forme de copie convertie en `.docx`                                     |

**HWP / HWPX → DOCX** · **Sheets → ODS** — Enregistrer une copie au format ODS. Vérifiez le résultat dans l’application cible. La mise en forme peut changer lors de la conversion.

## Téléchargement

| Plateforme                        | Configuration requise                                 | Téléchargement                                                                                        |
| --------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon / Intel) | macOS 12+                                             | [Dernier `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)                          |
| **Windows** (x64)                 | Windows 10+                                           | [Dernier programme d'installation `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage)    | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Derniers paquets](https://github.com/onyouoffice/onyouoffice/releases/latest)                        |

macOS · Apple Silicon (`arm64`) / Intel (`x64`) · Vérifiez le téléchargement avec [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

macOS · ad hoc · Apple notarization ✗　 Windows · Authenticode ✗

<details>
<summary><b>Installation sous Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Sur un Chromebook, les mêmes paquets fonctionnent dans l'environnement Linux ; consultez [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Ligne de commande et MCP

Onyou Office installe une ligne de commande `onyouoffice` qui exécute les mêmes moteurs que les applications, sans ouvrir de fenêtre. Les agents de programmation l'utilisent via une skill fournie ou comme serveur MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** liste les agents trouvés sur votre ordinateur, installe la skill en un clic et affiche la configuration MCP pour chaque client.

<details>
<summary><b>Autres commandes</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Chaque commande affiche un résumé d'une ligne, ou un seul objet JSON avec `--json`. Les modifications sont atomiques : une opération rejetée laisse le fichier intact. Aucun modèle n'est appelé à l'intérieur d'`onyouoffice` ; seuls `search`, `image` et `media` utilisent le fournisseur configuré dans l'application. La référence complète se trouve dans [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` est un serveur stdio que n'importe quel client MCP peut lancer (Claude Code, Claude Desktop, Cursor et d'autres), avec un outil par commande. Un serveur HTTP local intégré à l'application (`http://127.0.0.1:3093/mcp`, désactivé par défaut) permet à un agent de créer un document Word dans un onglet d'éditeur visible. `onyouoffice mcp --http` met les outils à disposition d'autres machines ; écouter en dehors de loopback exige `--token`, et `GENOFFICE_ALLOWED_ROOTS` limite les dossiers que les outils peuvent utiliser.

</details>

## Confidentialité

Il n'y a ni compte Onyou Office ni statistiques d'utilisation. Les données ne quittent votre ordinateur qu'à travers les fonctionnalités que vous utilisez :

- Le **chat** est envoyé au fournisseur d'IA de votre choix. La **recherche web** est envoyée au service de recherche défini dans les Réglages ; sans clé de recherche, elle utilise le service gratuit de Parallel, puis DuckDuckGo.
- Le **reclassement des résultats de recherche** est désactivé par défaut. Une fois activé, la requête, les noms de fichiers et de dossiers et jusqu'à 20 courts extraits sont envoyés au service de reclassement que vous choisissez (TypeSafe Jev par défaut).
- **Hide the selection from AI** n'est pas une garantie de confidentialité : le chat, les fichiers lus depuis le disque, la CLI et les outils MCP peuvent toujours voir le texte masqué.
- Les **vérifications de mises à jour** sont envoyées à GitHub. Les **rapports de plantage** sont désactivés tant que vous ne les activez pas. Les liens **Feedback** ouvrent un ticket GitHub ou un brouillon d'e-mail avec la version de l'application, la version du système d'exploitation et l'architecture déjà renseignées.

[PRIVACY.md](../../PRIVACY.md) contient la liste complète.

<details>
<summary><b>FAQ</b></summary>

**Onyou Office est-il gratuit ?** Oui. Il est open source sous licence AGPL-3.0, gratuit pour les particuliers comme pour les équipes.

**Fonctionne-t-il hors ligne ?** L'ouverture, la modification, l'enregistrement et la conversion des documents se font entièrement en local. Le chat, la recherche web et les outils d'image ont besoin d'une connexion réseau vers le fournisseur que vous configurez.

**Puis-je l'utiliser sans IA ?** Oui. Tous les éditeurs fonctionnent sans fournisseur d'IA, et les messages du chat ne sont envoyés qu'au fournisseur que vous configurez.

**Quels fournisseurs d'IA fonctionnent ?** Claude · Codex · Antigravity · OpenAI · Gemini · OpenRouter · Ollama · LM Studio

**CLI / MCP** · Claude Code · Cursor · Codex

**CLI / MCP** · Claude Code · Cursor · Codex

**Mes fichiers fonctionneront-ils toujours dans Microsoft Office ?** Vérifiez le résultat dans l’application cible. La mise en forme peut changer lors de la conversion.

**Puis-je convertir un PDF en Word ?** Oui, sur votre machine, avec l'OCR du système pour les pages numérisées sur macOS et Windows.

</details>

<details>
<summary><b>Développement</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets a besoin d'une chaîne d'outils Rust (`cargo` dans le PATH) pour son processus auxiliaire `.xlsx`. Sept applications Electron partagent une même couche de moteurs composée de paquets TypeScript ; les modifications sont appliquées sous forme de correctifs ciblés sur le fichier d'origine. Consultez [CONTRIBUTING.md](../../CONTRIBUTING.md) pour un tour d'horizon des paquets et les vérifications que chaque modification doit passer, et [SECURITY.md](../../SECURITY.md) pour le modèle de sécurité.

</details>

## Communauté

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

Onyou Office est en bêta et vos retours le façonnent. Utilisez le bouton **Feedback** dans l'application, ouvrez un [ticket GitHub](https://github.com/onyouoffice/onyouoffice/issues) ou écrivez à [support@onyouoffice.com](mailto:support@onyouoffice.com). Les pull requests ne sont pas acceptées pour le moment ; les tickets sont les bienvenus.

## Licence

Onyou Office est open source sous la [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Vous pouvez l'utiliser gratuitement, y compris au travail, et le modifier et le partager selon les termes de l'AGPL-3.0. La distribution en code fermé, l'intégration dans un produit fermé et les services hébergés qui ne publient pas leur code source modifié nécessitent une licence commerciale écrite ; [LICENSING.md](../../LICENSING.md) explique ce qui est gratuit et ce qui en nécessite une.

Le nom et le logo Onyou Office ne sont pas couverts par les licences du logiciel ; consultez [TRADEMARK.md](../../TRADEMARK.md). Les forks doivent utiliser leur propre nom et leur propre logo.

## Remerciements

Construit sur GenOffice (Apache-2.0), dont le code reste soumis aux termes de l'[Apache License 2.0](../../third-party/licenses/LICENSE-APACHE) ; consultez [NOTICE](../../NOTICE), et [CHANGES.md](../../CHANGES.md) pour les fichiers que nous avons modifiés.

<details>
<summary><b>Projets open source sur lesquels nous nous appuyons</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, via @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap et ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine et IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), ainsi que les polices Liberation, Carlito, Caladea et Noto CJK (OFL/Apache-2.0). Les mentions tierces fournies listent chaque composant avec sa licence (`npm run notices`).

</details>

---

<sub>« 한글 », « 한컴 », « HWP » et « HWPX » sont des marques déposées de Hancom Inc. ; Onyou Office n'est pas affilié à Hancom.</sub>
