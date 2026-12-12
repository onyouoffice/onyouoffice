<div align="center">

<p align="center"><a href="../../README.md">English</a> · <b>한국어</b> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>이 문서는 번역본입니다. 영문 README와 내용이 다르면 영문판이 우선합니다.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office 아이콘" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

떠올리기만 하세요. 에이전트가 만듭니다.

![버전 0.9.5 베타](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![라이선스 AGPL-3.0 또는 상업용](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![플랫폼 macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[다운로드](#다운로드) · [CLI](#명령줄과-mcp) · [MCP](#명령줄과-mcp) · [웹사이트](https://onyouoffice.com) · [개인정보](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Q3 Vendor Review.docx와 FY27 Operations Budget.xlsx 두 파일에서 Summit Freight 갱신 목표를 요율 5% 인하로 바꿔 달라는 채팅 요청과, 연간 예상 절감액이 $90,750이라고 알려 주는 답변. 옆에는 Docs에서 수정된 공급업체 검토 문서가 열려 있음" width="900">
</p>

Onyou Office는 macOS, Windows, Linux용 무료 오픈소스 데스크톱 오피스
제품군입니다. 실제 `.docx`, `.xlsx`, `.pptx` 파일을 열고 저장하며, PDF,
Markdown, HTML을 편집하고, 열려 있는 여러 문서에 걸쳐 작동하는 채팅 하나를
제공합니다.

## 왜 Onyou Office인가

**모든 문서를 아우르는 채팅 하나.** 채팅은 홈에 있고, 작업 중인 화면 옆에도
열립니다(탭 줄의 **Show the chat**). 열려 있는 문서를 읽고, 그 자리에서
편집하고, 새 문서를 만듭니다. **Track changes**를 켜 두면 Docs의 편집은
Word 방식의 수정 내용으로 들어오고, Sheets에는 붙여 넣은 숫자가 아니라 살아
있는 수식이 들어가며, 슬라이드는 끝까지 편집할 수 있는 상태로 남습니다.

**이미 쓰는 에이전트를 그대로.** Claude Code, Codex, Cursor 등의 에이전트는
`onyouoffice` 명령줄과 MCP 서버를 통해 연결되어 내 컴퓨터에서 실제 Office
파일을 만들고 편집할 수 있습니다. 앱 안에서는 직접 넣은 Anthropic API 키나
Onyou AI(곧 제공)로 Claude 모델을 쓰거나, 컴퓨터에 설치된 Codex를 ChatGPT
요금제로 쓰거나, Antigravity로 Google AI 요금제를 이용할 수 있습니다. OpenAI, Gemini를 비롯한 여러 서비스의 키를 직접 넣어 채팅할
수 있으며 로컬 모델 서버도 지원합니다.

**실제 Office 파일, 로컬 우선.** 파일 열기, 편집, 저장, 변환이 모두 내
컴퓨터에서 이루어지며 계정이 필요 없습니다. 저장은 바이트 단위로 원본을
보존합니다. 바꾼 부분만 다시 쓰므로 문서는 Word, Excel, PowerPoint에서 그대로
작동합니다.

## 자세히 보기

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs에 열린 3분기 공급업체 검토 문서. 머리글과 공급업체 평가표가 있고 변경 내용 추적은 꺼져 있음">
      <p><b>Docs.</b> Word 레이아웃, 메모, 변경 내용 추적을 그대로 주고받습니다. 채팅에 편집을 요청하고 수정 내용으로 검토하세요.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets에 열린, 수식과 차트가 있는 예산 통합 문서">
      <p><b>Sheets.</b> 실제 <code>.xlsx</code> 안의 살아 있는 수식, 피벗 테이블, 차트. 네이티브 Rust 엔진으로 동작합니다.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides에서 편집 중인 기획 프레젠테이션">
      <p><b>Slides.</b> 캔버스에 그려지는 실제 <code>.pptx</code> 프레젠테이션. 마스터, 레이아웃, 스마트 가이드를 지원합니다.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="프롬프트 입력란, 빠른 시작 제안, 사이드바의 Q4-Planning 폴더가 보이는 홈 화면">
      <p><b>홈.</b> 필요한 것을 설명하거나 작업 폴더를 여세요. 파일 검색은 문서에 담긴 내용으로 문서를 찾습니다.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="다크 모드의 Markdown 편집기에 열린 회의록">
      <p><b>라이트, 다크, 시스템.</b> 테마는 앱만 바꾸고 문서는 바꾸지 않습니다. 내보내기와 인쇄에는 파일 본래의 색이 유지됩니다.</p>
    </td>
  </tr>
</table>

함께 제공: **PDF**(페이지 안에서 텍스트 편집, PDF를 Word, Excel,
PowerPoint로 기기 안에서 변환), **Markdown**(일반 `.md` 파일 위에서 동작하는
블록 편집기, 위키 링크와 그래프 보기 지원), **HTML**(설명으로 만든 페이지를
PDF나 Word로 내보내기).

<details>
<summary><b>지원 형식</b></summary>

| 형식                                           | 지원                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | 네이티브로 열기, 편집, 저장(바이트 단위 원본 보존)                 |
| PDF                                            | 페이지 안에서 텍스트와 이미지 편집, Word, Excel, PowerPoint로 변환 |
| Markdown (`.md`), HTML                         | 편집, Word와 PDF로 내보내기                                        |
| `.csv`                                         | Sheets에서 열기, 저장하면 값을 `.csv`에 다시 기록                  |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | 변환된 `.docx`/`.xlsx`/`.pptx` 사본으로 열기                       |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | 변환된 `.docx`/`.xlsx`/`.pptx` 사본으로 열기                       |
| `.hwp`, `.hwpx`                                | 변환된 `.docx` 사본으로 열기                                       |

변환된 사본은 내 컴퓨터에서 만들어지며, 원본 파일은 바뀌지 않습니다. 변환은
한 방향이며, 원본 형식에는 있지만 OOXML에는 없는 기능은 빠질 수 있습니다.
대부분의 형식은 먼저 확인 창을 보여 줍니다.

</details>

## 다운로드

| 플랫폼                         | 요구 사항                                             | 다운로드                                                                                |
| ------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12 이상                                         | [최신 `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)               |
| **Windows** (x64)              | Windows 10 이상                                       | [최신 `.exe` 설치 프로그램](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [최신 패키지](https://github.com/onyouoffice/onyouoffice/releases/latest)               |

초기 릴리스는 아직 코드 서명이 되어 있지 않습니다. macOS에서는 앱을 한 번
연 다음 **시스템 설정 → 개인정보 보호 및 보안**(System Settings → Privacy &
Security)에서 **그래도 열기**(Open Anyway)를 선택하세요(macOS 14 이하에서는
앱을 오른쪽 클릭한 뒤 **열기**(Open)를 선택해도 됩니다). Windows에서는
SmartScreen이 나타나면 **추가 정보 → 실행**(More info → Run anyway)을
선택하세요. 각 릴리스에는 다운로드한 파일을 확인할 수 있는 `SHA256SUMS`
파일이 들어 있습니다.

<details>
<summary><b>Linux에 설치하기</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Chromebook에서는 같은 패키지가 Linux 환경 안에서 실행됩니다.
[docs/platforms/chromeos.md](../platforms/chromeos.md)를 참고하세요.

</details>

## 명령줄과 MCP

Onyou Office는 `onyouoffice` 명령줄을 함께 설치합니다. 창을 열지 않고도 앱과
같은 엔진을 실행합니다. 코딩 에이전트는 함께 제공되는 스킬을 통해, 또는 MCP
서버로 이를 사용합니다.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations**는 컴퓨터에서 찾은 에이전트를 보여 주고, 클릭 한
번으로 스킬을 설치하며, 클라이언트별 MCP 설정 방법을 보여 줍니다.

<details>
<summary><b>추가 명령</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

모든 명령은 한 줄 요약을 출력하며, `--json`을 쓰면 JSON 객체 하나를
출력합니다. 편집은 원자적입니다. 작업 하나라도 거부되면 파일은 전혀 바뀌지
않습니다. `onyouoffice` 안에서는 모델 호출이 일어나지 않으며, `search`,
`image`, `media`만 앱에 설정된 제공자를 사용합니다. 전체 레퍼런스는
[packages/cli/README.md](../../packages/cli/README.md)에 있습니다.

**MCP.** `onyouoffice mcp`는 어떤 MCP 클라이언트(Claude Code, Claude Desktop,
Cursor 등)에서든 실행할 수 있는 stdio 서버이며, 명령마다 도구 하나를
제공합니다. 앱 안의 로컬 HTTP 서버(`http://127.0.0.1:3093/mcp`, 기본값은
꺼짐)를 쓰면 에이전트가 화면에 보이는 편집기 탭에서 Word 문서를 만들 수
있습니다. `onyouoffice mcp --http`는 다른 컴퓨터에 도구를 제공합니다. 루프백
밖에 바인딩하려면 `--token`이 필요하며, `GENOFFICE_ALLOWED_ROOTS`로 도구가 쓸
수 있는 폴더를 제한합니다.

</details>

## 개인정보 보호

Onyou Office 계정은 없으며 사용 통계도 수집하지 않습니다. 데이터는 사용자가
쓰는 기능을 통해서만 컴퓨터 밖으로 나갑니다.

- **채팅**은 사용자가 고른 AI 제공자에게 전송됩니다. **웹 검색**은 설정에
  지정된 검색 서비스로 전송되며, 검색 키가 없으면 Parallel의 무료 서비스를
  쓰고, 그다음 DuckDuckGo를 씁니다.
- **검색 재순위화**는 기본값이 꺼짐입니다. 켜면 검색어, 파일과 폴더 이름,
  최대 20개의 짧은 발췌문이 사용자가 고른 재순위화 서비스(기본값 TypeSafe
  Jev)로 전송됩니다.
- **Hide the selection from AI**는 개인정보 보호를 보장하지 않습니다. 채팅,
  디스크에서 읽은 파일, CLI와 MCP 도구는 숨긴 텍스트를 여전히 볼 수 있습니다.
- **업데이트 확인**은 GitHub로 전송됩니다. **오류 보고**는 사용자가 켜기
  전까지 꺼져 있습니다. **Feedback** 링크는 앱 버전, OS 버전, 아키텍처가
  채워진 GitHub 이슈나 이메일 초안을 엽니다.

전체 목록은 [PRIVACY.md](../../PRIVACY.md)에 있습니다.

<details>
<summary><b>자주 묻는 질문</b></summary>

**Onyou Office는 무료인가요?** 네. AGPL-3.0에 따른 오픈소스이며, 개인과 팀
모두 무료로 쓸 수 있습니다.

**오프라인에서도 작동하나요?** 문서 열기, 편집, 저장, 변환은 완전히 로컬에서
이루어집니다. 채팅, 웹 검색, 이미지 도구는 사용자가 설정한 제공자에 연결할
네트워크가 필요합니다.

**AI 없이 쓸 수 있나요?** 네. 모든 편집기는 AI 제공자 없이 작동하며, 채팅
메시지는 사용자가 설정한 제공자에게만 전송됩니다.

**어떤 AI 제공자를 쓸 수 있나요?** 앱 안에서는 직접 넣은 Anthropic API 키나
Onyou AI(곧 제공)로 쓰는 Claude 모델, ChatGPT 요금제의 Codex, Google AI 요금제의 Antigravity, Ollama나 LM
Studio를 통한 로컬 모델, 또는 OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen,
Doubao, MiniMax, Grok, Mistral, OpenRouter 등의 키를 직접 쓸 수 있으며, OpenAI
호환 엔드포인트도 모두 쓸 수 있습니다. Claude Code는 반대 방향으로, MCP를 통해
연결합니다(`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**저장한 파일이 Microsoft Office에서도 작동하나요?** 네. 저장할 때는 바꾼
부분만 다시 쓰고, 파일의 나머지 부분은 바이트 단위로 그대로 복사합니다.

**PDF를 Word로 변환할 수 있나요?** 네. 내 컴퓨터에서 변환하며, macOS와
Windows에서는 스캔한 페이지에 시스템 OCR을 사용합니다.

</details>

<details>
<summary><b>개발</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets는 `.xlsx` 사이드카를 위해 Rust 툴체인(PATH에 `cargo`)이 필요합니다.
일곱 개의 Electron 앱이 TypeScript 패키지로 된 엔진 계층 하나를 공유하며,
편집은 원본 파일에 범위가 좁은 패치로 적용됩니다. 패키지 구성과 모든 변경이
통과해야 하는 검사는 [CONTRIBUTING.md](../../CONTRIBUTING.md)를, 보안 모델은
[SECURITY.md](../../SECURITY.md)를 참고하세요.

</details>

## 커뮤니티

Onyou Office는 베타 단계이며, 여러분의 피드백으로 만들어집니다. 앱의
**Feedback** 버튼을 쓰거나,
[GitHub 이슈](https://github.com/onyouoffice/onyouoffice/issues)를 열거나,
[support@onyouoffice.com](mailto:support@onyouoffice.com)으로 메일을 보내
주세요. 풀 리퀘스트는 당분간 받지 않으며, 이슈는 환영합니다.

## 라이선스

Onyou Office는
[GNU Affero General Public License v3.0 only](../../LICENSE)(`AGPL-3.0-only`)에
따른 오픈소스입니다. 업무용을 포함해 무료로 쓸 수 있고, AGPL-3.0에 따라
수정하고 공유할 수 있습니다. 소스를 공개하지 않는 배포, 비공개 제품에 포함,
수정한 소스를 공개하지 않는 호스팅 서비스에는 서면 상업 라이선스가
필요합니다. 무엇이 무료이고 무엇에 라이선스가 필요한지는
[LICENSING.md](../../LICENSING.md)에 설명되어 있습니다.

Onyou Office 이름과 로고는 소프트웨어 라이선스의 적용을 받지 않습니다.
[TRADEMARK.md](../../TRADEMARK.md)를 참고하세요. 포크는 자체 이름과 로고를
써야 합니다.

## 감사의 말

GenOffice(Apache-2.0)를 기반으로 만들었으며, 그 코드는
[Apache License 2.0](../../LICENSE-APACHE) 조건을 그대로 따릅니다.
[NOTICE](../../NOTICE)를 참고하시고, 수정한 파일은
[CHANGES.md](../../CHANGES.md)에서 확인하세요.

<details>
<summary><b>기반이 된 오픈소스 프로젝트</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, @embedpdf/pdfium 경유),
pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap과 ProseMirror, CodeMirror (MIT),
Konva, HarfBuzz, calamine과 IronCalc, libeot (MPL-2.0), rhwp (MIT), React
(MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT),
fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT),
그리고 Liberation, Carlito, Caladea, Noto CJK 글꼴(OFL/Apache-2.0). 번들된
서드파티 고지문에 모든 구성 요소와 라이선스가 나와 있습니다
(`npm run notices`). "한글", "한컴", "HWP", "HWPX"는 Hancom Inc.의 등록
상표이며, Onyou Office는 Hancom과 관련이 없습니다.

</details>
