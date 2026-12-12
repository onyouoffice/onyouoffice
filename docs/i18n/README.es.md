<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <b>Español</b> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Esta es una traducción. Si difiere del README en inglés, prevalece la versión en inglés.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Icono de Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Imagínalo. Tus agentes lo harán.

![Versión 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Licencia AGPL-3.0 o comercial](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Plataformas macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Descarga](#descarga) · [CLI](#línea-de-comandos-y-mcp) · [MCP](#línea-de-comandos-y-mcp) · [Sitio web](https://onyouoffice.com) · [Privacidad](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Un chat que pide actualizar el objetivo de renovación de Summit Freight a una reducción de tarifa del 5 % tanto en Q3 Vendor Review.docx como en FY27 Operations Budget.xlsx, con una respuesta que informa de un ahorro anual previsto de $90,750, junto a la revisión de proveedores actualizada en Docs" width="900">
</p>

Onyou Office es una suite ofimática de escritorio gratuita y de código abierto para macOS, Windows y Linux. Abre y guarda archivos `.docx`, `.xlsx` y `.pptx` reales, edita PDF, Markdown y HTML, y te ofrece un único chat que trabaja con todos los documentos que tienes abiertos.

## Por qué Onyou Office

**Un chat para todos tus documentos.** El chat está en Inicio y se abre junto a lo que estés haciendo (**Show the chat** en la barra de pestañas). Lee los documentos que tienes abiertos, los edita directamente y crea otros nuevos. Con **Track changes** activado, las ediciones en Docs llegan como revisiones al estilo de Word; Sheets recibe fórmulas vivas, no números pegados; las diapositivas siguen siendo totalmente editables.

**Usa los agentes que ya tienes.** Claude Code, Codex, Cursor y otros agentes se conectan mediante la línea de comandos `onyouoffice` y el servidor MCP para crear y editar archivos de Office reales en tu equipo. Dentro de la aplicación, el chat funciona con modelos de Claude usando tu propia clave de API de Anthropic o a través de Onyou AI (próximamente), con el Codex que ya tienes en tu ordenador y tu plan de ChatGPT, o con tu propia clave para OpenAI, Gemini y muchos más, incluidos servidores de modelos locales.

**Archivos de Office reales, primero en local.** Los archivos se abren, editan, guardan y convierten en tu equipo, sin cuenta. Al guardar se conservan los bytes originales: solo se reescribe lo que has cambiado, así que los documentos siguen funcionando en Word, Excel y PowerPoint.

## Un vistazo más de cerca

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Una revisión de proveedores del tercer trimestre abierta en Docs, con encabezado, una tabla de evaluación de proveedores y el control de cambios desactivado">
      <p><b>Docs.</b> Diseño de Word, comentarios y control de cambios, sin pérdidas de ida y vuelta. Pide una edición al chat y revísala como revisiones.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Un libro de presupuesto con fórmulas y un gráfico en Sheets">
      <p><b>Sheets.</b> Fórmulas vivas, tablas dinámicas y gráficos en un <code>.xlsx</code> real, con un motor nativo en Rust.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Una presentación de planificación en edición en Slides">
      <p><b>Slides.</b> Presentaciones dibujadas en el lienzo como <code>.pptx</code> reales, con patrones, diseños y guías inteligentes.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Inicio con el cuadro de instrucciones, sugerencias de inicio rápido y la carpeta Q4-Planning en la barra lateral">
      <p><b>Inicio.</b> Describe lo que necesitas o abre una carpeta de trabajo. La búsqueda de archivos encuentra documentos por lo que dicen.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Notas de una reunión en el editor de Markdown en modo oscuro">
      <p><b>Claro, oscuro o del sistema.</b> Los temas cambian la aplicación, nunca tu documento: las exportaciones y las impresiones conservan los colores propios del archivo.</p>
    </td>
  </tr>
</table>

También incluye: **PDF** (edita el texto en la propia página y convierte PDF a Word, Excel o PowerPoint en el dispositivo), **Markdown** (un editor de bloques sobre archivos `.md` sin formato, con enlaces wiki y vista de grafo) y **HTML** (páginas creadas a partir de una descripción, exportables a PDF o Word).

<details>
<summary><b>Formatos compatibles</b></summary>

| Formato                                        | Compatibilidad                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Abrir, editar y guardar de forma nativa, conservando los bytes originales |
| PDF                                            | Editar texto e imágenes en la página; convertir a Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Editar; exportar a Word y PDF                                             |
| `.csv`                                         | Abrir en Sheets; Guardar escribe los valores de vuelta en el `.csv`       |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Abrir como copia convertida a `.docx`/`.xlsx`/`.pptx`                     |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Abrir como copia convertida a `.docx`/`.xlsx`/`.pptx`                     |
| `.hwp`, `.hwpx`                                | Abrir como copia convertida a `.docx`                                     |

Las copias convertidas se crean en tu equipo; el archivo original nunca se modifica. La conversión es unidireccional y puede perder funciones que el formato de origen tiene pero OOXML no; la mayoría de los formatos piden confirmación antes.

</details>

## Descarga

| Plataforma                     | Requisitos                                            | Descarga                                                                               |
| ------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [Último `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |
| **Windows** (x64)              | Windows 10+                                           | [Último instalador `.exe`](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Últimos paquetes](https://github.com/onyouoffice/onyouoffice/releases/latest)         |

Las primeras versiones todavía no están firmadas. En macOS, abre la aplicación una vez y luego ve a **Ajustes del Sistema → Privacidad y seguridad** (System Settings → Privacy & Security) y elige **Abrir igualmente** (Open Anyway) (en macOS 14 y anteriores también puedes hacer clic derecho en la aplicación y elegir **Abrir** (Open)). En Windows, elige **More info → Run anyway** cuando aparezca SmartScreen. Cada versión incluye un archivo `SHA256SUMS` para comprobar tu descarga.

<details>
<summary><b>Instalación en Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

En un Chromebook, los mismos paquetes se ejecutan dentro del entorno Linux; consulta [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Línea de comandos y MCP

Onyou Office instala la línea de comandos `onyouoffice`, que ejecuta los mismos motores que las aplicaciones sin abrir ninguna ventana. Los agentes de programación la usan a través de una skill incluida o como servidor MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** muestra los agentes encontrados en tu ordenador, instala la skill con un clic y muestra la configuración de MCP para cada cliente.

<details>
<summary><b>Más comandos</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Cada comando imprime un resumen de una línea, o un único objeto JSON con `--json`. Las ediciones son atómicas: una operación rechazada deja el archivo intacto. Dentro de `onyouoffice` no se llama a ningún modelo; solo `search`, `image` y `media` usan el proveedor configurado en la aplicación. La referencia completa está en [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` es un servidor stdio que cualquier cliente MCP puede iniciar (Claude Code, Claude Desktop, Cursor y otros), con una herramienta por comando. Un servidor HTTP local dentro de la aplicación (`http://127.0.0.1:3093/mcp`, desactivado por defecto) permite a un agente crear un documento de Word en una pestaña visible del editor. `onyouoffice mcp --http` ofrece las herramientas a otros equipos; para escuchar fuera de loopback se requiere `--token`, y `GENOFFICE_ALLOWED_ROOTS` limita las carpetas que pueden usar las herramientas.

</details>

## Privacidad

No existe una cuenta de Onyou Office ni análisis de uso. Los datos solo salen de tu ordenador a través de las funciones que usas:

- El **chat** va al proveedor de IA que elijas. La **búsqueda web** va al servicio de búsqueda definido en Ajustes; sin clave de búsqueda, usa el servicio gratuito de Parallel y después DuckDuckGo.
- La **reordenación de resultados de búsqueda** está desactivada por defecto. Si la activas, la consulta, los nombres de archivos y carpetas y hasta 20 fragmentos breves se envían al servicio de reordenación que elijas (TypeSafe Jev por defecto).
- **Hide the selection from AI** no es una garantía de privacidad: el chat, los archivos leídos del disco, la CLI y las herramientas MCP pueden seguir viendo el texto oculto.
- Las **comprobaciones de actualizaciones** van a GitHub. Los **informes de errores** están desactivados hasta que los actives. Los enlaces de **Feedback** abren una incidencia de GitHub o un borrador de correo con la versión de la aplicación, la versión del sistema operativo y la arquitectura ya rellenadas.

[PRIVACY.md](../../PRIVACY.md) contiene la lista completa.

<details>
<summary><b>Preguntas frecuentes</b></summary>

**¿Onyou Office es gratuito?** Sí. Es código abierto bajo la AGPL-3.0, gratuito para particulares y equipos.

**¿Funciona sin conexión?** Abrir, editar, guardar y convertir documentos se hace completamente en local. El chat, la búsqueda web y las herramientas de imagen necesitan conexión de red con el proveedor que configures.

**¿Puedo usarlo sin IA?** Sí. Todos los editores funcionan sin un proveedor de IA, y los mensajes del chat solo van al proveedor que configures.

**¿Qué proveedores de IA funcionan?** En la aplicación: modelos de Claude con tu propia clave de API de Anthropic o a través de Onyou AI (próximamente), Codex con un plan de ChatGPT, modelos locales a través de Ollama o LM Studio, o tu propia clave para OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter y otros, además de cualquier endpoint compatible con OpenAI. Claude Code se conecta en sentido inverso, mediante MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**¿Mis archivos seguirán funcionando en Microsoft Office?** Sí. Al guardar solo se reescribe lo que has cambiado; el resto del archivo se copia byte a byte.

**¿Puedo convertir PDF a Word?** Sí, en tu equipo, con el OCR del sistema para páginas escaneadas en macOS y Windows.

</details>

<details>
<summary><b>Desarrollo</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets necesita una cadena de herramientas de Rust (`cargo` en el PATH) para su proceso auxiliar de `.xlsx`. Siete aplicaciones de Electron comparten una única capa de motores formada por paquetes de TypeScript; las ediciones se aplican como parches acotados sobre el archivo original. Consulta [CONTRIBUTING.md](../../CONTRIBUTING.md) para un recorrido por los paquetes y las comprobaciones que debe superar cada cambio, y [SECURITY.md](../../SECURITY.md) para el modelo de seguridad.

</details>

## Comunidad

Onyou Office está en beta y tus comentarios le dan forma. Usa el botón **Feedback** de la aplicación, abre una [incidencia en GitHub](https://github.com/onyouoffice/onyouoffice/issues) o escribe a [support@onyouoffice.com](mailto:support@onyouoffice.com). Por ahora no se aceptan pull requests; las incidencias son bienvenidas.

## Licencia

Onyou Office es código abierto bajo la [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Puedes usarlo gratis, también en el trabajo, y modificarlo y compartirlo según la AGPL-3.0. La distribución de código cerrado, la integración en un producto cerrado y los servicios alojados que no publiquen su código fuente modificado necesitan una licencia comercial por escrito; [LICENSING.md](../../LICENSING.md) explica qué es gratuito y qué necesita una.

El nombre y el logotipo de Onyou Office no están cubiertos por las licencias del software; consulta [TRADEMARK.md](../../TRADEMARK.md). Los forks deben usar su propio nombre y logotipo.

## Agradecimientos

Basado en GenOffice (Apache-2.0), cuyo código mantiene los términos de la [Apache License 2.0](../../LICENSE-APACHE); consulta [NOTICE](../../NOTICE), y [CHANGES.md](../../CHANGES.md) para ver los archivos que hemos modificado.

<details>
<summary><b>Proyectos de código abierto en los que nos basamos</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, a través de @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap y ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine e IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), y las fuentes Liberation, Carlito, Caladea y Noto CJK (OFL/Apache-2.0). Los avisos de terceros incluidos enumeran cada componente con su licencia (`npm run notices`). «한글», «한컴», «HWP» y «HWPX» son marcas registradas de Hancom Inc.; Onyou Office no está afiliado a Hancom.

</details>
