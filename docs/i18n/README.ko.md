<div align="center">

<p align="center"><a href="../../README.md">English</a> · <b>한국어</b> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.es.md">Español</a></p>

<details>
<summary>🌐 23 languages</summary>

<p align="center"><a href="README.ar.md">العربية</a> · <a href="README.cs.md">Čeština</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.hu.md">Magyar</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.it.md">Italiano</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.th.md">ไทย</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.vi.md">Tiếng Việt</a></p>

</details>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office 아이콘" width="72" height="72">

# Onyou Office

**Your office. Agents on it.**

[![Beta](https://img.shields.io/github/v/release/onyouoffice/onyouoffice?label=beta&color=26745d)](https://github.com/onyouoffice/onyouoffice/releases/latest)
[![AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-334155)](../../LICENSING.md)
[![CI](https://img.shields.io/github/actions/workflow/status/onyouoffice/onyouoffice/ci.yml?branch=main&label=CI)](https://github.com/onyouoffice/onyouoffice/actions/workflows/ci.yml)
[![Release asset downloads](https://img.shields.io/github/downloads/onyouoffice/onyouoffice/total?label=asset%20downloads&color=2563a7)](https://github.com/onyouoffice/onyouoffice/releases)

[다운로드](#다운로드) · [시연 보기](../DEMO.md) · [Discussions](https://github.com/onyouoffice/onyouoffice/discussions) · [Discord](https://discord.gg/vmJN7ya43N) · [웹사이트](https://onyouoffice.com) · [개인정보](../../PRIVACY.md)

</div>

홈 오피스 예산이 2,500달러에서 2,000달러로 줄었습니다. 높이 조절 책상과 의자는 유지하고, 한 번의 요청으로 인테리어 가이드와 예산표, 발표 자료를 함께 수정해 보세요.

<p align="center">
  <a href="../DEMO.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/hero-chat.webp">
      <img src="../assets/readme/home-office-makeover.webp" alt="Home Office Makeover · DOCX + XLSX + PPTX · $2,500 → $2,000" width="960">
    </picture>
  </a>
</p>

<p align="center">
  <a href="../assets/readme/home-office-makeover.mp4?raw=1">영어 시연 보기 · 19.4 s</a> ·
  <a href="../assets/readme/home-office-makeover-samples.zip?raw=1">예시 파일 8개 받기 (ZIP)</a> ·
  <a href="../DEMO.md">따라 하기</a>
</p>

<sub>이 문서는 번역본입니다. 영문 README와 내용이 다르면 영문판이 우선합니다.</sub>

온유오피스는 macOS, Windows, Linux용 무료 오픈소스 오피스입니다. AI를 연결하지 않아도 워드 문서, 스프레드시트, 발표자료, PDF, Markdown, HTML을 편집할 수 있습니다.

## 온유오피스로 할 수 있는 일

**세 파일을 함께 수정하세요.** 홈에서 인테리어 가이드와 품목별 예산표, 발표 자료를 만들어 보세요. 예산이 바뀌면 세 파일을 연 채 같은 대화에서 수정을 요청하세요.

**기존 양식을 채우세요.** [빈 체크리스트](../DEMO.md#fill-a-checklist) 사본을 열고 제목과 행 순서, 표 색상을 유지하면서 작업과 완료 기준을 채워 달라고 요청하세요.

**저장하기 전에 달라진 부분을 확인하세요.** 채팅 아래의 **저장하지 않은 파일**에서 파일을 열고 **변경 전후 비교**를 누르면 바뀐 문구나 셀 값을 미리 볼 수 있습니다. 서식은 편집기에서 확인하세요. 저장과 수정 취소는 파일별로 적용됩니다. 두 파일을 나란히 보려면 탭을 화면 가장자리로 끌어 놓으세요.

**다른 대화를 열어도 이어서 작업하세요.** 문서 옆 채팅에서 `+`로 새 대화를 시작하세요. 이전 대화는 옆 탭에서, 다른 대화는 `⌄` 목록에서 다시 열 수 있습니다. **채팅만 보기**를 누르면 대화가 넓어지고, 위쪽 파일 탭을 누르면 편집기로 돌아옵니다.

**사용하던 도구를 연결하세요.** 지원되는 구독이나 개인 API 키, 로컬 모델을 선택하세요. CLI와 MCP로도 파일을 다룰 수 있습니다.

**내 기기에서 작업하세요.** 온유오피스 계정 없이 파일을 열고 편집하고 저장할 수 있습니다. 계정은 Onyou AI를 쓸 때만 필요합니다. 클라우드 모델을 이용하면 작업에 필요한 내용이 선택한 제공자에게 전송됩니다.

## 자세히 보기

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="다섯 구역의 배치를 담은 5쪽짜리 가이드">
      <p><b>Docs</b> · 다섯 구역의 배치를 담은 5쪽짜리 가이드</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="36개 품목의 비용을 보여 주는 차트 2개">
      <p><b>Sheets</b> · 36개 품목의 비용을 보여 주는 차트 2개</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="슬라이드 8장으로 보는 4주 계획">
      <p><b>Slides</b> · 슬라이드 8장으로 보는 4주 계획</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/compare-changes.webp" alt="저장 전 예산 변경 내역 비교">
      <p>저장 전 예산 변경 내역 비교</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/template-fill.webp" alt="나란히 보는 빈 체크리스트와 작성한 사본">
      <p>나란히 보는 빈 체크리스트와 작성한 사본</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="다크 모드로 본 표지 슬라이드">
      <p>다크 모드로 본 표지 슬라이드</p>
    </td>
  </tr>
</table>

함께 제공: **PDF**(페이지 안에서 텍스트 편집, PDF를 Word, Excel,
PowerPoint로 기기 안에서 변환), **Markdown**(일반 `.md` 파일 위에서 동작하는
블록 편집기, 위키 링크와 그래프 보기 지원), **HTML**(설명으로 만든 페이지를
PDF나 Word로 내보내기).

### 지원 형식

| 형식                                           | 지원                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `.docx`, `.xlsx`, `.pptx`                      | 열기, 편집, 저장                                                   |
| PDF                                            | 페이지 안에서 텍스트와 이미지 편집, Word, Excel, PowerPoint로 변환 |
| Markdown (`.md`), HTML                         | 편집, Word와 PDF로 내보내기                                        |
| `.csv`                                         | Sheets에서 열기, 저장하면 값을 `.csv`에 다시 기록                  |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | 변환된 `.docx`/`.xlsx`/`.pptx` 사본으로 열기                       |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | 변환된 `.docx`/`.xlsx`/`.pptx` 사본으로 열기                       |
| `.hwp`, `.hwpx`                                | 변환된 `.docx` 사본으로 열기                                       |

한컴 한글(HWP·HWPX) 파일을 열면 DOCX 사본으로 변환합니다. 편집한 내용을 HWP·HWPX로 다시 저장할 수는 없습니다. 스프레드시트는 **다른 이름으로 저장**에서 ODS 사본을 만들 수 있습니다. 변환 중 복잡한 서식이 달라질 수 있으니 사용할 앱에서 결과를 확인하세요.

## 다운로드

| 플랫폼                         | 요구 사항                                             | 다운로드                                                                                |
| ------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12 이상                                         | [최신 `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)               |
| **Windows** (x64)              | Windows 10 이상                                       | [최신 `.exe` 설치 프로그램](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [최신 패키지](https://github.com/onyouoffice/onyouoffice/releases/latest)               |

다운로드한 파일의 SHA-256 대조 [`SHA256SUMS`](https://github.com/onyouoffice/onyouoffice/releases/latest/download/SHA256SUMS)

Apple Silicon용 macOS 앱은 Developer ID로 서명하고 Apple 공증을 받았습니다. Intel Mac용 빌드는 없습니다. Windows 설치 파일은 미서명 상태라 실행 시 경고가 표시될 수 있으니 내려받은 파일의 SHA-256을 먼저 확인하세요. [설치 및 검증 방법](https://onyouoffice.com/ko/help/install/)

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
onyouoffice convert notes.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations**는 컴퓨터에서 찾은 에이전트를 보여 주고, 클릭 한
번으로 스킬을 설치하며, 클라이언트별 MCP 설정 방법을 보여 줍니다.

<details>
<summary><b>추가 명령</b></summary>

```bash
onyouoffice info notes.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out agenda.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read notes.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render notes.docx --out shots/          # one PNG per page
onyouoffice open agenda.xlsx                          # hand the result to the editor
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

Onyou Office 계정은 선택 사항이며 Onyou AI를 쓸 때만 필요합니다. 사용 통계는
수집하지 않습니다. 데이터는 사용자가 쓰는 기능을 통해서만 컴퓨터 밖으로
나갑니다.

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

**어떤 AI 제공자를 쓸 수 있나요?** 앱 안에서는 직접 입력한 Anthropic API 키로
사용하는 Claude 모델, ChatGPT 요금제의 Codex, Google AI 요금제의 Antigravity, Ollama나 LM
Studio를 통한 로컬 모델, 또는 OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen,
Doubao, MiniMax, Grok, Mistral, OpenRouter 등의 키를 직접 쓸 수 있으며, OpenAI
호환 엔드포인트도 모두 쓸 수 있습니다. Claude Code는 반대 방향으로, MCP를 통해
연결합니다(`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Microsoft Office와 파일을 주고받을 수 있나요?** DOCX, XLSX, PPTX를 열고 저장할 수 있습니다. 변환 중 복잡한 서식이 달라질 수 있으니 사용할 앱에서 결과를 확인하세요.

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

[Q&A](https://github.com/onyouoffice/onyouoffice/discussions/categories/q-a) · [Ideas](https://github.com/onyouoffice/onyouoffice/discussions/categories/ideas) · [Show and tell](https://github.com/onyouoffice/onyouoffice/discussions/categories/show-and-tell) · [Releases](https://github.com/onyouoffice/onyouoffice/releases)

질문과 활용 사례는 Discussions에서 나눠 주세요. 오류는 앱의 피드백 버튼이나 [오류 신고](https://github.com/onyouoffice/onyouoffice/issues/new/choose)를 이용해 주세요. 첨부할 예시에서 개인정보와 기밀을 지워 주세요. 비공개 문의는 [지원 메일](mailto:support@onyouoffice.com)로 받습니다. 현재는 풀 리퀘스트 없이 이슈로만 제안을 받고 있습니다.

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
[Apache License 2.0](../../third-party/licenses/LICENSE-APACHE) 조건을 그대로 따릅니다.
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
(`npm run notices`).

</details>

---

<sub>"한글", "한컴", "HWP", "HWPX"는 Hancom Inc.의 등록 상표이며, Onyou Office는 Hancom과 관련이 없습니다.</sub>
