# Onyou Office

Onyou Office는 macOS, Windows, Linux용 오픈소스 데스크톱 오피스 제품군입니다.

<p align="center"><a href="../../README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <b>한국어</b> · <a href="README.ja.md">日本語</a> · <a href="README.ar.md">العربية</a> · <a href="README.ru.md">Русский</a> · <a href="README.it.md">Italiano</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.cs.md">Čeština</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.he.md">עברית</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.hu.md">Magyar</a></p>

<p align="center">
  <a href="#다운로드"><b>다운로드</b></a> ·
  <a href="#스킬"><b>스킬</b></a> ·
  <a href="#명령줄과-에이전트-스킬"><b>CLI</b></a> ·
  <a href="#mcp-서버"><b>MCP</b></a> ·
  <a href="https://onyouoffice.com"><b>웹사이트</b></a> ·
  <a href="../../PRIVACY.md"><b>개인정보</b></a>
</p>

Onyou Office는 macOS, Windows, Linux에서 쓸 수 있는 Microsoft Office의 무료 오픈소스 대안입니다. 네이티브 `.docx`, `.xlsx`, `.pptx` 파일을 열고 저장하며, PDF, Markdown, HTML도 편집합니다. 모든 문서 옆에 AI 에이전트가 있습니다. 한쪽에 덧붙인 채팅창이 아니라, 파일을 읽고 직접 수정한 뒤 무엇을 건드렸는지 그대로 보여주는 편집기입니다. ODF 파일(`.odt`, `.ods`, `.odp`와 `.ott`/`.ots`/`.otp` 템플릿)은 편집 가능한 OOXML 사본으로 열리고, 예전 Word `.doc`/`.dot`, Excel 97 `.xls`, PowerPoint 97–2003 `.ppt`, 한컴 문서(`.hwp`, `.hwpx`)도 마찬가지입니다. 이런 가져오기는 열기 전용이며, 저장하면 원래 형식이 아니라 OOXML로 기록됩니다.

- **실제 형식, 바이트 단위 보존.** 편집한 부분만 다시 씁니다. 나머지는 바이트 그대로 유지되므로 문서는 Word, Excel, PowerPoint에서도 계속 문제없이 열립니다.
- **검토할 수 있는 AI.** 수정은 변경 내용 추적과 diff로 반영되며 한 번의 클릭으로 되돌릴 수 있습니다. 스프레드시트에는 붙여넣은 숫자가 아니라 살아 있는 수식이 들어갑니다. 슬라이드와 페이지는 캔버스에 생성되고 언제든 편집할 수 있습니다. Docs의 선택 영역이나 Sheets의 셀 범위를 모델에서 숨기면 AI에는 이름 붙은 자리표시자만 보이고, 원래 내용은 파일에 남아 있다가 그대로 돌아옵니다. 숨김은 Docs 편집기 자체 AI가 문서를 읽을 때 가려 줍니다. 채팅, 디스크에서 읽는 파일, CLI, MCP 도구, 헤드리스 내보내기에는 숨긴 내용이 그대로 보일 수 있으니, AI에게 비밀을 숨기는 용도로 믿지 마세요.
- **로컬 우선 설계.** 파일 열기, 편집, 저장, 변환은 모두 내 컴퓨터에서 이루어집니다. PDF → Word / Excel / PowerPoint, Markdown → Word, HTML → Word 변환도 모두 기기 안에서 실행됩니다. AI 호출은 내가 고른 제공자에게만 전달됩니다. 업데이트 확인처럼 기기를 떠나는 나머지 항목은 [PRIVACY.md](../../PRIVACY.md)에 정리되어 있습니다.
- **내용으로 파일 찾기.** 홈 화면은 `.docx`, `.xlsx`, `.pptx`, PDF, Markdown, HTML 파일의 이름, 폴더, 본문 전체를 로컬 SQLite 색인에서 검색합니다. CJK도 지원합니다. 원하면 상위 결과를 System One 판단 모델인 **[TypeSafe Jev](https://typesafe.ai/)**로 다시 정렬해, 질문에 답하는 파일이 맨 앞에 오게 할 수 있습니다.
- **출처와 함께 파일에 묻기.** 문서 몇 개에 별표를 표시해 두면 홈 화면의 **Ask AI**가 그 문서들을 가로질러 질문에 답하고, 모든 주장에 근거 파일을 인용해 직접 열어 확인할 수 있게 합니다.
- **원하는 제공자 선택.** ChatGPT와 함께 Codex를 쓰거나, Claude, OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter, Requesty, Opper, Cheaper Inference, Atlas Cloud, 또는 로컬 서버를 포함한 모든 OpenAI 호환 엔드포인트의 키를 직접 연결할 수 있습니다.
- **스크립트와 에이전트 연동.** 앱에는 `onyouoffice` 명령줄과 Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, Windsurf용 스킬이 함께 들어 있어, 코딩 에이전트가 창을 열지 않고도 내 컴퓨터에서 실제 Office 파일을 만들고, 변환하고, 읽고, 편집할 수 있습니다.

**받기:** [macOS](https://github.com/onyouoffice/onyouoffice/releases/latest)(Apple Silicon, Intel) ·
[Windows](https://github.com/onyouoffice/onyouoffice/releases/latest)(x64, Arm) ·
[Linux](https://github.com/onyouoffice/onyouoffice/releases/latest)(deb, rpm, AppImage) —
자세한 내용과 요구 사양은 [다운로드](#다운로드)를 참고하세요.

## 기능

앱 여섯 개, AI 패널 하나, TypeSafe Jev로 다시 정렬하는 파일 검색, 별표 표시한 파일에서 출처와 함께 답하는 Ask AI, 그리고 코딩 에이전트를 위한 명령줄까지 갖췄습니다.

### 1 · Docs — 검토할 수 있는 AI로 `.docx` 열고 편집하기

- **Word가 배치한 모습 그대로 엽니다** — 2단 구역, 전체 폭 이미지, 음영 표, 머리글과 바닥글, Word의 줄 간격 기준 쪽 나누기까지 그대로입니다. 스타일, 메모, 변경 내용 추적, 수식, 잉크, 콘텐츠 컨트롤은 손대지 않고 그대로 왕복합니다. **편지 병합(Mailings)** 탭은 문서를 병합 템플릿으로 바꿔 줍니다. `.xlsx`나 `.csv` 수신자 목록을 고르고, 실제 `MERGEFIELD`를 삽입하고, 레코드별로 미리 본 뒤, 하나의 문서 또는 레코드마다 하나의 `.docx`로 병합합니다.
- **수정을 요청하세요** — AI가 필요한 블록을 읽고 개요를 다시 쓰고 글머리 기호 섹션을 새로 넣습니다. AI의 모든 작업은 되돌릴 수 있는 스냅샷이 되고, **변경 내용 추적**을 켜면 Word 방식의 수정 내역으로 도착합니다. 대신 마인드맵을 요청하면 문서 전체를 인터랙티브 다이어그램으로 보여줍니다. 접을 수 있는 가지, 확대/이동, 노드를 클릭하면 이어지는 질문, 그리고 출처 블록으로 바로 이동하는 인용이 들어 있습니다.

### 2 · Sheets — 붙여넣은 숫자가 아닌 살아 있는 수식과 차트의 `.xlsx`

- **만들기** — 한 문장만으로 에이전트가 지역별, 카테고리별 실제 `SUMIF`가 들어간 Summary 시트를 추가하고 막대 차트를 넣습니다. 변경 43건은 한 번에 되돌릴 수 있는 하나의 묶음으로 적용됩니다.
- **묻기** — 통합 문서에 대한 질문에는 추론 과정과 사용한 정확한 셀이 클릭 가능한 인용으로 함께 돌아옵니다. 내부에는 자체 개발한 Rust `.xlsx` 엔진, 피벗 테이블, 슬라이서, 조건부 서식, 수식 추적이 있고, 셀에 넣은 그림은 Excel의 네이티브 리치 값으로 저장되어 Excel에서 다시 열어도 셀 안에 그대로 있습니다. 셀 메모에도 그림을 넣을 수 있으며 메모 팝업 아래에 표시됩니다.

### 3 · Slides — 프롬프트에서 `.pptx` 슬라이드까지

- **한 줄이면 됩니다** — "Aurora Home의 10장짜리 투자 유치 피치덱을 만들어줘…". Onyou Office가 스토리라인을 짜고, 수치를 조사하고, 모든 슬라이드를 실제 `.pptx`로 캔버스에 작성합니다.
- **완성된 슬라이드가 나옵니다** — 일관된 타이포그래피와 이미지, 마지막 행동 유도까지 갖춘 디자인된 슬라이드 11장입니다. 마스터, 레이아웃, 스마트 가이드, 비파괴 자르기로 계속 편집하거나, 패널에 스타일 변경, 다시 쓰기, 순서 변경을 요청할 수 있습니다. `.glb`를 넣으면 진짜 3D 모델이 되어, 편집기에서 드래그해 돌려볼 수 있고, PowerPoint가 3D를 저장하는 방식 그대로 저장되어 PowerPoint에서도 여전히 3D입니다.

**슬라이드 쇼 → 녹음**은 슬라이드별로 내레이션을 녹음하며 일시 정지와 재개를 지원합니다. 내레이션과 측정된 자동 넘김 시간은 `.pptx`에 저장되고, PowerPoint에서도 같은 방식으로 재생됩니다.

### 4 · PDF — PDF 텍스트를 그 자리에서 편집하고, PDF를 기기 안에서 Word로 변환

- **페이지 안에서 직접 편집** — 텍스트 편집 모드는 모든 텍스트 블록에 윤곽을 그려 그 자리에서 다시 입력할 수 있게 합니다. 가림 주석이 아니라 PDFium을 통해 원래 글꼴로 콘텐츠 스트림을 다시 씁니다. 긴 보고서에 대해 AI에게 물으면 페이지 인용과 함께 답이 옵니다.
- **기기 안에서 변환** — **PDF 변환기 → PDF를 Word로**는 편집 가능한 `.docx`를 만들어 원본 옆에서 Docs로 엽니다. 제목, 통계 행, 문단이 그대로 살아 있습니다. Excel과 PowerPoint로의 변환도 같은 방식이며, 스캔한 페이지는 시스템 OCR을 거칩니다.

### 5 · HTML — 디자인 브리프부터 시작하는 AI 페이지·UI 빌더

페이지의 목적과 대상을 알려주세요. AI가 먼저 후크, 팔레트, 타이포그래피, 스타일 방향을 담은 **디자인 브리프**를 제안하고, 그 토큰을 기준으로 단일 완결형 `.html` 파일을 만듭니다.

- **프롬프트 하나로 생성** — Lumen을 위한 과감한 히어로, 기능 카드, 요금제, 대기자 명단 양식을 Midnight Studio 방향으로 만들었습니다. 요소를 클릭하면 스타일을 바꾸고, 더블클릭하면 텍스트를 편집하고, CodeMirror 소스 보기로 전환할 수도 있습니다.
- **같은 디자인, 다른 방향** — **Restyle** 요청 한 번으로 브리프의 토큰이 바뀌고 페이지가 따라옵니다. 따뜻한 종이 질감, 에디토리얼 세리프, 태양빛 주황 포인트까지, 다시 쓴 것은 하나도 없습니다. 전체 화면으로 발표하거나 PDF 또는 편집 가능한 네이티브 Word 문서로 내보낼 수 있습니다.
- **UI 목업** — "개인 대시보드" 스타터는 페르소나를 동작하는 레이아웃으로 바꿉니다. 좌측 레일, 인사말, 청구 시간 스파크라인, 청구서와 가동률 카드까지, 모두 개발자에게 바로 넘길 수 있는 실제 HTML입니다.
- **데이터 스토리** — "데이터 리포트" 스타터는 에디토리얼 신문 스타일을 만듭니다. 세리프 제호, 핵심 숫자 하나, 구분선으로 나뉜 통계 행, 인라인 SVG 차트, 방법론 노트로 구성됩니다.

### 6 · Markdown — 일반 `.md` 위의 블록 에디터와 Ask AI

- **선택한 부분에 대해 Ask AI** — 문장을 선택하면 **Ask AI** 칩이 나타납니다. 지시를 입력하거나 추천을 고르고, 바로 보내거나, 위치가 고정된 수정을 여러 개 대기열에 넣어 한 번에 실행하세요. 같은 진입점이 모든 앱에 있습니다.
- **렌더링해서 일반 Markdown으로 저장** — 제목, 목록, 표, 이미지, 코드 블록, Mermaid 다이어그램을 Tiptap 블록 에디터에서 렌더링하고, 일반 `.md`로 다시 저장합니다. **Markdown → Word** 내보내기도 완전히 로컬에서 실행됩니다.

**Obsidian 방식의 연결된 노트.** `[[위키 링크]]`를 클릭하면 해당 노트로 이동하고, `[[`를 입력하면 노트 이름이 자동 완성되며, `![[…]]`는 노트나 그림을 본문에 삽입합니다. **백링크** 패널은 열려 있는 노트를 가리키는 모든 노트를 보여주고, **그래프** 보기는 보관함 전체의 링크를 지도로 그려줍니다.

<a id="7--search--find-the-file-that-answers-the-question-with-typesafe-jev"></a>

### 7 · 검색 — TypeSafe Jev로 질문에 답하는 파일 찾기

작업 폴더의 모든 파일은 기기 안에서 색인됩니다. 파일 이름, 폴더, Word, Excel, PowerPoint, PDF, Markdown, HTML 파일에서 추출한 텍스트를 CJK를 인식하는 토크나이저와 함께 SQLite 전체 텍스트 색인에 담습니다. **검색 결과 재정렬**을 켜면 로컬 상위 20개 결과를 직접 고른 엔드포인트가 판단합니다. 기본값은 [TypeSafe Jev](https://typesafe.ai/blog/introducing-system-one-models-and-jev)입니다. System One 모델인 Jev는 텍스트를 생성하는 대신 호출 한 번에 문서마다 보정된 관련도 점수 하나를 돌려줍니다. 목록은 그 점수 순으로 다시 정렬되며, 호출이 실패하거나 시간이 초과되면 로컬 순서가 유지됩니다.

- **같은 단어, 다른 답** — "laptop refresh policy"는 브라우저 캐시 갱신 정책, 브랜드 리프레시 계획, 대시보드 새로고침 일정과 단어 그대로 일치하므로 전체 텍스트 순위에서는 이들이 앞에 옵니다. Jev는 발췌문을 읽고, 3년 교체 주기를 명시한 장비 표준 문서를 맨 위로 올립니다. 결과 수 옆의 **재정렬됨** 배지는 모델이 순서를 정했음을 알려줍니다.
- **기본값은 꺼짐, 스위치 하나로 켜기** — 설정 → AI Media & Search → Local file search에서 엔드포인트(OpenRouter나 TypeSafe를 통한 Jev, 다른 호스팅 모델, 로컬 엔진, 사용자 지정 URL)를 고르고, 키를 붙여넣고, 연결 테스트를 누르세요. 스위치를 켠 경우에만 기기 밖으로 나갑니다. 검색어, 파일·폴더 이름, 상위 20개 결과의 짧은 발췌문이 그 엔드포인트로 전송되며, 색인 자체는 절대 나가지 않습니다.

### 8 · Ask AI — 별표 파일에서 출처와 함께 답하기

자주 쓰는 파일에 별표를 표시하면 홈 화면의 **Ask AI**가 그 파일들을 지식 베이스로 사용합니다. 평소 말투로 질문하세요. 에이전트가 별표 파일을 검색하고, 필요한 파일을 읽은 뒤, 모든 주장 뒤에 인용을 붙여 답합니다. 인용을 클릭하면 해당 파일이 알맞은 앱에서 열립니다. 질문에는 드래그, 붙여넣기, **+** 메뉴로 파일을 첨부할 수 있고(이미지는 시각 입력으로 모델에 전달됩니다), 질문마다 별도의 대화로 보관되므로 전환하고, 새로 시작하고, 삭제할 수 있으며 목록은 재시작 후에도 남습니다.

Ask AI는 [검색](#7--검색--typesafe-jev로-질문에-답하는-파일-찾기)과 같은 기기 내 전체 텍스트 색인을 사용하고 파일을 페이지 단위로 읽으므로, 모델은 내가 고른 제공자를 통해 검색 결과와 요청한 구절만 봅니다. 내장 `onyouoffice` CLI를 호출해 파일을 직접 만들 수도 있으며, 만들어진 파일은 답변 아래에 아티팩트 카드로 나타나고 클릭하면 열립니다.

### 9 · CLI — 코딩 에이전트가 내 컴퓨터에서 Onyou Office를 구동

Onyou Office는 `onyouoffice` 명령줄과 에이전트 스킬을 함께 제공합니다. 스킬을 설치하면 Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, Windsurf가 앱과 같은 엔진으로 창을 열지 않고도 실제 Office 파일을 만들고, 변환하고, 읽고, 편집할 수 있습니다.

- **에이전트에게 프롬프트 하나** — "태양계를 주제로 8장짜리 슬라이드를 만들어줘." 에이전트는 스킬을 읽고, 스타일 시트와 개요, 슬라이드별 페이지 명세를 쓰고, `onyouoffice image`로 사진 두 장을 생성합니다. `onyouoffice slides check`가 넘치거나 겹치는 것을 걸러낸 뒤 `onyouoffice create`가 `.pptx`를 조립하고, `slides render`가 슬라이드마다 확인용 PNG를 돌려줍니다.
- **설정 → 통합에서 한 번만 설치** — Onyou Office가 이 컴퓨터에서 찾은 코딩 에이전트를 나열하고, 고른 에이전트마다 스킬을 설치합니다. 스킬을 zip으로 내려받거나 `npx skills add onyouoffice/onyouoffice`를 실행해도 됩니다. 명령어와 전체 워크플로는 [명령줄과 에이전트 스킬](#명령줄과-에이전트-스킬)에 있습니다.

### 10 · MCP — Model Context Protocol로 같은 도구 사용

모든 `onyouoffice` 명령은 MCP 도구이기도 합니다. Claude Code, Claude Desktop, Cursor 등 모든 MCP 클라이언트가 스킬 설치 없이, 창을 열지 않고도 `onyouoffice mcp`를 직접 실행해 도구 29개와 리소스로 제공되는 op 레퍼런스를 사용할 수 있습니다. 앱 안의 두 번째 서버인 HTTP 서버를 쓰면 에이전트가 눈에 보이는 편집기 탭에서 Word 문서를 만드는 모습을 지켜볼 수 있습니다.

- **프롬프트 하나, 도구 호출 38번, 셸 없이** — "2026년 재생에너지에 대한 8장짜리 투자자 브리핑을 만들어줘. 표지에는 실제 사진을 넣고, 사진이 도움이 되는 곳마다 넣어줘." 에이전트는 `search`로 수치와 사진을 가져오고, `media`에 후보 사진이 실제 사진인지 묻고, 스타일 시트와 개요로 `deck_start`를 호출한 뒤 슬라이드마다 `deck_page`를 한 번씩 호출합니다. 모든 페이지는 채택되기 전에 개요와 팔레트에 대해 검사되고, `deck_build`가 `.pptx`를 조립하며, `slides_audit`가 넘침을 찾고, `slides_render`가 모델이 볼 수 있는 이미지 콘텐츠로 슬라이드마다 PNG를 돌려주고, `deck_replace`가 마음에 들지 않던 세 페이지를 고칩니다.
- **설정 → 통합에서 한 번만 연결** — Claude Code용 `claude mcp add` 줄을 복사하거나, Cursor, Claude Desktop 등 다른 MCP 클라이언트에 JSON 블록을 붙여넣으세요. 옵션 B는 눈에 보이는 Word 편집기용 로컬 HTTP 서버를 켭니다. 둘 다 [MCP 서버](#mcp-서버)에 설명되어 있습니다.

<a id="legacy-files--doc-xls-and-ppt-from-the-2000s-open-too"></a>

### 11 · 레거시 파일 — 2000년대의 `.doc`, `.xls`, `.ppt`도 열립니다

Word 97–2003 `.doc`, Excel `.xls`, PowerPoint `.ppt`는 내 컴퓨터에서 만든 `.docx`, `.xlsx`, `.pptx` 변환 사본으로 열리며 원본 파일은 절대 바뀌지 않습니다. 그림, 표, 수식, 숫자 서식, 채우기, 레이아웃이 그대로 넘어옵니다. 각 형식에서 무엇이 유지되고 무엇이 빠지는지는 [레거시 파일과 ODF 파일은 변환된 사본으로 열립니다](#레거시-파일과-odf-파일은-변환된-사본으로-열립니다)에 있습니다.

## Onyou Office를 쓰는 이유

- **오픈소스**입니다. AGPL-3.0이며 GitHub에서 공개적으로 개발합니다.
- **내 컴퓨터에서 실행합니다.** macOS, Windows, Linux용 네이티브 앱이며, 파일은 내 디스크에 남고 모든 편집, 저장, 변환이 내 컴퓨터에서 이루어집니다.
- **진짜 Office 파일.** 네이티브 `.docx`, `.xlsx`, `.pptx`를 바이트 단위로 보존합니다. 건드리지 않은 부분은 있던 그대로 복사됩니다.
- **문서를 직접 고치는 AI.** Docs의 변경 내용 추적, Sheets의 살아 있는 수식과 차트, 캔버스에 그려지는 슬라이드가 있고, AI의 모든 작업은 되돌릴 수 있는 스냅샷이 됩니다.
- **내 모델, 내 키.** ChatGPT로 Codex를 연결하거나, Claude, OpenAI, Gemini, DeepSeek 등의 키를 직접 연결하세요. 로컬 서버와 모든 OpenAI 호환 엔드포인트도 포함됩니다.
- **제대로 된 PDF.** 페이지 안에서 텍스트를 편집하고, PDF를 Word, Excel, PowerPoint로 기기 안에서 변환하며, 스캔본은 시스템 OCR을 씁니다.
- **Markdown과 HTML도** 같은 AI 패널과 로컬 Word 내보내기로 다룹니다.
- **키워드가 아니라 답을 찾는 검색.** 폴더 안 모든 문서를 기기 안에서 색인해 전체 텍스트로 검색하며, System One 판단 모델인 TypeSafe Jev로 선택적으로 다시 정렬할 수 있습니다.
- **파일 전체를 가로지르는 Ask AI.** 중요한 파일에 별표를 표시하고 평소 말투로 질문하세요. 모든 답변은 출처 파일을 인용하며 한 번의 클릭으로 열립니다.
- **스킬.** 기본 제공 스킬이나 직접 만든 `SKILL.md`를 모든 AI 패널의 **+** 메뉴에서 첨부합니다.
- **스크립트 지원.** `onyouoffice` 명령줄, 에이전트 스킬, MCP 서버가 모든 엔진을 Claude Code, Claude Desktop, Codex, Cursor 등의 에이전트에게 열어 주며, 모두 기기 안에서 동작합니다.
- 개인과 팀 모두 **무료**입니다.

## AI 백엔드

**내 키를 직접 연결하세요.** 설정 → AI에는 Claude, OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter, Requesty, Opper, Cheaper Inference, Atlas Cloud, SiliconFlow, PPIO, Command Code, OpenCode Zen/Go가 있고, 로컬 모델 서버를 포함한 모든 OpenAI 호환 엔드포인트용 사용자 지정 슬롯(기본 URL + 키)도 있습니다. 검색과 미디어는 **AI Media & Search**에서 기능별로 제공자를 따로 고릅니다. 웹 검색은 Serper, Serply, SearchApi, Tavily, Parallel, Keenable, Exa, Firecrawl 중에서, 이미지 생성과 이미지/영상 분석은 OpenAI, Gemini, Doubao/Seedream, GLM, Grok, Qwen, MiniMax, Stability, FLUX 또는 OpenAI 호환 이미지 엔드포인트 중에서 고르며, 이미지 분석에는 DeepSeek V4.1 Flash도 쓸 수 있습니다.

**TypeSafe Jev**는 홈 화면 파일 검색 재정렬의 기본 엔드포인트입니다. **AI Media & Search → Local file search**에서 검색 결과 재정렬을 켜고 엔드포인트를 고르세요. [OpenRouter](https://openrouter.ai/typesafe)(모델 `typesafe/jev-1.13`), TypeSafe 자체 API, 다른 호스팅 모델, 로컬 엔진, 사용자 지정 URL 중에서 고릅니다. 키는 이 기기에만 저장됩니다. 기본값은 꺼짐이며, 켜면 검색어, 파일·폴더 이름, 로컬 상위 20개 결과의 짧은 발췌문이 판단을 위해 그 엔드포인트로 전송됩니다.

**Parallel**은 계정 없이 동작합니다. 무료 Search MCP(속도 제한 있음)가 검색 키가 설정되지 않았을 때의 기본 웹 검색이며 DuckDuckGo 스크레이핑보다 먼저 실행됩니다. 웹 검색에서 Parallel을 선택하고 [Parallel](https://platform.parallel.ai/) 키를 입력하면 Search API를 대신 사용합니다. Keenable도 키 없이 쓸 수 있고, 키는 속도 제한만 높여 줍니다.

제품군 전체가 라이트, 다크, 시스템 테마를 제공합니다. 테마는 화면에 보이는 모습만 바꾸며, 내보내기, 인쇄, 저장된 파일에는 항상 문서 고유의 색이 유지됩니다.

<a id="skills"></a>

## 스킬

스킬은 주간 보고서, NDA, 수업 계획처럼 하나의 작업을 잘 해내는 방법을 AI에게 알려주는 `SKILL.md`입니다. Onyou Office는 기본 스킬 모음을 제공하고, 코딩 에이전트가 쓰는 것과 같은 형식의 내 스킬도 가져올 수 있습니다.

- **설정 → 스킬.** 추천 스킬을 **설치**하거나 폴더, zip, 단일 `SKILL.md`를 **가져오기** 하세요. 가져오는 것만으로는 아무것도 실행되지 않습니다. **전체** 탭에서는 추천 카탈로그 전체를 한곳에서 볼 수 있으며, 설명은 앱 언어를 따릅니다.
- **채팅에서.** 모든 AI 패널의 입력창 옆 **+** 메뉴를 열어 **스킬**을 고르고, 하나를 체크한 뒤 보내세요. 스킬은 그 메시지에만 함께 전달됩니다.

---

<a id="command-line-and-agent-skill"></a>

## 명령줄과 에이전트 스킬

앱이 파일에 할 수 있는 모든 일을 `onyouoffice` 명령줄도 터미널에서 할 수 있습니다. 같은 엔진으로 Word, Excel, PowerPoint, PDF, Markdown, HTML을 헤드리스로 확인, 변환, 생성, 읽기, 편집합니다. Onyou Office와 함께 설치되고, 별도 런타임이 필요 없으며, 문서를 어디로도 보내지 않습니다. 함께 제공되는 **에이전트 스킬**과 짝을 이루면 코딩 에이전트가 Markdown 흉내가 아닌 실제 Office 파일을 만드는 문서 작업자가 됩니다.

**지원 대상:** Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, Windsurf는 별도 설정 없이 쓸 수 있고, 스킬을 읽는 다른 에이전트도 가능하며, [MCP 서버](#mcp-서버)를 통해 Claude Desktop과 모든 MCP 클라이언트에서도 쓸 수 있습니다.

### 스킬 설치

| 방법                                     | 동작                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 앱의 **설정 → 통합**                     | 이 컴퓨터에서 찾은 에이전트를 나열하며, 클릭 한 번으로 고른 에이전트마다 스킬을 설치합니다. Onyou Office 릴리스에 더 새로운 스킬이 포함되면 **업데이트** 버튼이 나타납니다. |
| 같은 페이지의 **zip으로 다운로드**       | claude.ai, Claude 데스크톱 앱, 그 밖의 어시스턴트가 업로드된 스킬로 받아들이는 구조입니다.                                                                                  |
| `npx skills add onyouoffice/onyouoffice` | 이 저장소에서 스킬 호환 에이전트에 설치합니다.                                                                                                                              |

그다음 새 채팅을 시작해 문서를 요청하세요. 스킬은 에이전트에게 언제 `onyouoffice`를 써야 하는지, 편집하기 전에 파일을 어떻게 읽는지, 자기 작업을 어떻게 검증하는지를 알려줍니다.

### 터미널에서 빠르게 시작하기

```bash
onyouoffice --version
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice convert report.md --to pdf               # md/html/docx/xlsx/pptx → pdf, pdf → docx/xlsx/pptx/md/html, odt/ods/odp → docx/xlsx/pptx, doc/dot → docx, ppt → pptx, …
onyouoffice create --type docx --from notes.md --out notes.docx
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # the differences as tracked Word revisions
onyouoffice render report.docx --out shots/          # one PNG per page, to look at what you made
onyouoffice open sales.xlsx                          # hand the result to the editor
```

모든 명령은 한 줄 요약을 출력하며, `--json`을 쓰면 JSON 객체 하나를 출력합니다. 편집은 원자적입니다. 거부된 op는 파일을 그대로 두고 안내가 담긴 오류를 돌려줍니다. `onyouoffice help`는 현재 명령 목록을 보여주며, 전체 레퍼런스는 [packages/cli/README.md](../../packages/cli/README.md)에 있습니다.

### 에이전트가 실제로 실행하는 것

[CLI](#9--cli--코딩-에이전트가-내-컴퓨터에서-onyou-office를-구동)에서 설명한 태양계 슬라이드는 Claude Code에서 프롬프트 하나로 만들었습니다. 그 뒤에서 에이전트는 스킬의 단계별 워크플로를 따랐고, CLI는 다음 단계가 시작되기 전에 매 단계를 검사했습니다.

```bash
onyouoffice capabilities --json                        # which cloud tools Onyou Office has configured
onyouoffice guide slides design                        # the deck workflow and layout library
onyouoffice image "the eight planets in a row …" --aspect 16:9 --out deck/assets/cover.jpg
onyouoffice slides check deck/outline.json --json      # 8 pages, no findings
onyouoffice slides check deck/pages/01.json --json     # builds one slide, audits overflow and overlap
…                                                    # one page file per slide, fixed until each check is clean
onyouoffice create --type pptx --spec deck/pages --outline deck/outline.json --out deck/solar-system.pptx --json
onyouoffice slides render deck/solar-system.pptx --out deck/shots --json
onyouoffice slides audit deck/solar-system.pptx --json    # 8 slides, no layout issues
onyouoffice slides replace deck/solar-system.pptx --slide 4 --spec deck/pages/05.json --json
onyouoffice open deck/solar-system.pptx
```

`onyouoffice` 안에서는 모델 호출이 일어나지 않습니다. 생각은 에이전트가 하고, 만들고 검사하는 일은 CLI가 하며, 결과는 평범한 `.pptx`로 Onyou Office나 PowerPoint에서 열립니다.

<a id="mcp-server"></a>

### MCP 서버

같은 명령을 [Model Context Protocol](https://modelcontextprotocol.io) 도구로도 쓸 수 있습니다. 터미널을 실행할 수 없거나, 터미널을 쥐여주고 싶지 않은 어시스턴트를 위한 방법입니다. 진입 방법은 두 가지이며, 둘 다 **설정 → 통합 → MCP**에서 바로 복사할 수 있는 스니펫으로 제공됩니다.

| 방법                             | 내용                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A · `onyouoffice mcp`** (권장) | 어시스턴트가 직접 실행하는 stdio 서버로, Onyou Office가 열려 있을 필요가 없습니다. 명령마다 도구가 하나씩 있고(`info`, `convert`, `create_docx`, `create_xlsx`, `create_pptx`, `create_pdf`, `docs_read` / `docs_apply` / `docs_check`, `sheet_*`, `slides_*`, `render`, `guide`, `search`, `image`, `media`, `open`), 단계별 슬라이드 흐름 `deck_start` → `deck_page` → `deck_build` → `deck_replace`도 있습니다. op, 명세, Markdown은 인라인으로 전달하므로 파일 시스템이 없는 클라이언트도 동작합니다. |
| **B · 로컬 HTTP 서버**           | Onyou Office 앱 안에서 `http://127.0.0.1:3093/mcp`로 실행됩니다(Streamable HTTP, 레거시 SSE 지원). 도구들이 눈에 보이는 Word 편집기 탭을 구동합니다. `create_session`, `insert_content`, `replace_blocks`, `apply_ops`, `read_document`, `save_session`을 통해 문서가 만들어지는 모습을 지켜볼 수 있습니다. 기본값은 꺼짐이며 같은 설정 창에서 켭니다.                                                                                                                                                    |
| **C · `onyouoffice mcp --http`** | 다른 컴퓨터의 클라이언트(컨테이너, 샌드박스, 네트워크의 공유 서버)를 위해 stdio 도구 세트를 Streamable HTTP 서버로 제공합니다. 파일은 호출과 함께 오갑니다. `PUT /files/<name>`으로 업로드하면 URL을 돌려주고, 모든 `file` 매개변수는 http(s) URL을 받으며, 파일을 쓰는 도구는 다운로드 URL과 함께 작은 파일이면 바이트를 MCP 리소스로 돌려줍니다. `--host 0.0.0.0`은 네트워크에 공개하며, 루프백 밖의 바인딩은 `--token`을 설정하지 않으면 거부됩니다. 도구가 파일을 읽고 쓰기 때문입니다                |

```bash
# Claude Code
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp
```

```jsonc
// Cursor, Claude Desktop or any other MCP client
{ "mcpServers": { "onyouoffice": { "command": "onyouoffice", "args": ["mcp"] } } }
```

```bash
# On the machine that has Onyou Office (private network; add --token for a shared box)
onyouoffice mcp --http 3093 --host 0.0.0.0 --token "$GENOFFICE_MCP_TOKEN"

# From the client: upload, then use the URL wherever a tool takes a file
curl -T report.docx -H "Authorization: Bearer $GENOFFICE_MCP_TOKEN" http://server:3093/files/
#   → { "url": "http://server:3093/files/<id>/report.docx", ... }
#   docs_read({ "file": "http://server:3093/files/<id>/report.docx" })
#   docs_apply(...) → output_url, downloadable with curl -o
```

HTTP로 연결하면 세션마다 비공개 임시 폴더가 생기고, 상대 경로와 슬라이드 폴더는 그 안에서 해석되며, `open`은 제공되지 않습니다. `GENOFFICE_ALLOWED_ROOTS`를 설정하지 않으면 도구는 서버 자체의 파일 저장소를 벗어날 수 없습니다. `render`, PDF로의 `convert`, `create_pdf`는 여전히 숨겨진 Onyou Office 프로세스를 시작하므로, 헤드리스 호스트에는 앱 설치와 가상 디스플레이(`xvfb-run`)가 필요합니다.

여기서 `onyouoffice`는 앱 안에 포함된 CLI입니다(macOS에서는 `/Applications/OnyouOffice.app/Contents/Resources/cli/onyouoffice`이며, 설정 창에 설치된 정확한 경로가 표시됩니다). 서버는 자체 워크플로 안내를 갖고 있고 op 레퍼런스를 `onyouoffice://guide/*` 리소스로 제공하므로 스킬이 필요 없습니다. 스킬과 MCP 서버를 함께 둘 수도 있으며, 어시스턴트가 하나를 고릅니다. 클라우드 기능(`search`, `image`, `media`)은 여전히 Onyou Office에 설정한 제공자를 거치고, 나머지는 모두 로컬에서 실행되며, `GENOFFICE_ALLOWED_ROOTS`가 모든 도구를 지정한 폴더 안으로 제한합니다.

[MCP](#10--mcp--model-context-protocol로-같은-도구-사용)에서 설명한 재생에너지 슬라이드는 `onyouoffice` MCP 서버만 연결한 Claude Code에서 프롬프트 하나가 프로토콜 쪽에서 어떻게 보이는지를 보여줍니다.

```text
capabilities · guide(slides, spec) · guide(slides, design)
search(query) ×4                         → IEA, BNEF and IRENA figures for the slides
search(query, images) ×7 · media(url, ask) ×7
                                         → candidate photos, each one checked to be a real photograph
deck_start(dir, style, outline)          → outline checked: 8 pages to write
deck_page(dir, 0, page) … deck_page(dir, 7, page)
                                         → each page checked against the outline and the palette; one page sent again
deck_build(dir, out)                     → renewables-2026.pptx, no image failures
slides_audit(file) · slides_render(file, out)
                                         → no layout findings; 8 PNGs come back as image content
deck_replace(dir, n, page) ×3 · slides_render(file, out)
                                         → three pages fixed after looking at the renders
```

호출 38번에 약 13분이 걸렸고, 어시스턴트는 셸을 한 번도 만지지 않았습니다. 수치, 사진, 가이드, 검사, 렌더링이 모두 MCP 도구 결과로 오갔습니다. `search`와 `media`만 Onyou Office에 설정한 제공자에게 기기를 떠났습니다.

<a id="download"></a>

## 다운로드

| 플랫폼                               | 요구 사양                                             | 다운로드                                                                                  |
| ------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **macOS** — Apple Silicon (arm64)    | macOS 11+                                             | [최신 `.dmg` (arm64)](https://github.com/onyouoffice/onyouoffice/releases/latest)         |
| **macOS** — Intel (x64)              | macOS 11+                                             | [최신 `.dmg` (x64)](https://github.com/onyouoffice/onyouoffice/releases/latest)           |
| **Windows** (x64, 대부분의 PC)       | Windows 10+, Intel/AMD                                | [최신 `-x64.exe` 설치 파일](https://github.com/onyouoffice/onyouoffice/releases/latest)   |
| **Windows** on Arm (ARM64)           | Windows 11 on Arm (Snapdragon X 등)                   | [최신 `-arm64.exe` 설치 파일](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 이상)               | [최신 `.deb`](https://github.com/onyouoffice/onyouoffice/releases/latest)                 |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | [최신 `.rpm`](https://github.com/onyouoffice/onyouoffice/releases/latest)                 |
| **Linux** — 기타 배포판              | x86_64, glibc 2.34+, FUSE 2                           | [최신 `.AppImage`](https://github.com/onyouoffice/onyouoffice/releases/latest)            |

모든 빌드는 `main`에서 만들어집니다. 첫 릴리스는 아직 코드 서명이 되어 있지 않습니다. macOS에서는 Applications에서 앱을 오른쪽 클릭한 뒤 **열기**를 선택하거나, **시스템 설정 → 개인정보 보호 및 보안**에서 **그래도 열기**를 선택하세요. Windows에서는 SmartScreen이 뜨면 **추가 정보 → 실행**을 선택하세요. 각 릴리스에는 다운로드를 확인할 수 있는 `SHA256SUMS` 파일이 들어 있습니다. 이전 버전은 [Releases](https://github.com/onyouoffice/onyouoffice/releases) 페이지에 있습니다.

<details>
<summary><b>Linux에 설치하기</b></summary>

deb는 apt로 설치합니다. 의존성을 함께 설치하고 애플리케이션 메뉴에 Onyou Office를 추가합니다.

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb
```

Fedora / RHEL 계열 / openSUSE에서는 rpm을 설치하세요.

```bash
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

deb와 rpm은 KDE Plasma의 Dolphin용 빈 템플릿도 추가합니다. 폴더에서 오른쪽 클릭 → **새로 만들기**에 _Onyou Office Document_, _Onyou Office Spreadsheet_, _Onyou Office Presentation_이 나타납니다. 템플릿은 `/usr/share/templates`에 있으며 패키지를 제거하면 함께 삭제됩니다.

AppImage는 설치 없이 그 자리에서 실행됩니다. FUSE 2 런타임을 설치하고(`sudo apt install libfuse2`, Ubuntu 24.04에서는 패키지 이름이 `libfuse2t64`), 파일에 실행 권한을 준 뒤 실행하세요.

```bash
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Chromebook에서는 같은 패키지가 Linux 환경(Crostini) 안에서 실행됩니다. 자세한 내용은 [docs/platforms/chromeos.md](../../docs/platforms/chromeos.md)를 참고하세요.

</details>

## 동작 방식

Electron 앱 일곱 개(Docs, Sheets, Slides, PDF, Markdown, HTML, 탭 셸)가 순수 TypeScript 패키지로 이루어진 하나의 엔진 계층과 `.xlsx`용 Rust 사이드카를 공유합니다. 원본 파일이 항상 기준입니다. 편집은 좁은 범위의 패치로 적용되고, 편집기가 건드리지 않은 모든 것은 왕복 후에도 그대로 남습니다.

```
open docx ─► archive original by hash (never touched)
          ─► parse word/document.xml into a block tree, each block anchored to its original XML
          ─► Tiptap editor (manual + AI editing, dirty tracking)
save      ─► dirty blocks → OOXML fragments (referencing existing styles only)
          ─► splice into the original document.xml; untouched blocks keep their bytes
          ─► repack the zip; every other entry is copied byte-for-byte
```

패키지별 안내(docx/pptx 엔진, `pdf2docx`, `html2docx`, 에이전트 코어와 제공자)는 [CONTRIBUTING.md](../../CONTRIBUTING.md#engine-packages)에 있습니다.

<a id="legacy-and-odf-files-open-as-converted-copies"></a>

### 레거시 파일과 ODF 파일은 변환된 사본으로 열립니다

Onyou Office가 다시 쓸 수 없는 형식, 즉 예전 Word `.doc`/`.dot`, 한컴 `.hwp`/`.hwpx`, Excel 97 `.xls`, `.tsv`, 예전 PowerPoint `.ppt`, OpenDocument 계열(`.odt`, `.ott`, `.ods`, `.ots`, `.odp`, `.otp`)은 네이티브 파일이 아니라 가져오기 대상입니다. 열면 내 컴퓨터에서 `.docx`, `.xlsx`, `.pptx` 사본으로 변환해 그 사본을 열며, 원본은 다시 읽지도 쓰지도 않습니다.

- Docs와 Slides는 먼저 사본을 어디에 둘지 묻고(기본값은 원본 옆의 `.docx`/`.pptx`), 이후 모든 저장은 그곳에 기록됩니다. `.ppt`는 마스터, 도형 형상, 채우기, 그림, 텍스트 서식과 함께 변환되어 PowerPoint에서 보이던 모습 그대로 나옵니다. 노트, 애니메이션, 전환 효과, 하이퍼링크는 아직 옮겨지지 않습니다.
- Sheets는 변환된 통합 문서를 바로 열고, 첫 저장은 새 `.xlsx`로 다른 이름으로 저장하도록 안내합니다. `.csv`는 예외로, 원래 형식을 유지하며 Excel처럼 저장 시 값이 `.csv`에 다시 기록됩니다.
- 변환은 단방향이며, 원본 형식에는 있지만 OOXML에는 없는 기능은 사라질 수 있습니다. `.doc`, `.ppt`, `.hwp`, ODF 형식은 이를 알리는 확인 대화상자를 보여줍니다. "다음부터 묻지 않고 변환"을 체크하면 건너뛰며, 설정 → 일반의 "레거시 파일 변환 전에 묻기"로 다시 켤 수 있습니다.

## 개발

```bash
npm install
npm run fixtures     # generate test .docx fixtures
npm test             # engine + app unit tests (docs/sheets/slides need no display)
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all six editors + shell against Vite dev servers
npm run dev:docs     # a single app (same pattern works per workspace)
npm run dist:mac     # package macOS dmg (regenerates third-party notices)
npm run dist:win     # package Windows nsis installer
npm run dist:linux   # package Linux AppImage + deb + rpm
```

Sheets 앱은 xlsx 사이드카를 위해 Rust 툴체인도 필요합니다(`cargo`가 PATH에 있어야 함). `npm run build -w @genoffice/sheets`가 자동으로 컴파일합니다. 모든 변경이 통과해야 하는 검사와 변경이 반영되는 방식은 [CONTRIBUTING.md](../../CONTRIBUTING.md)를 참고하세요.

## 커뮤니티

Onyou Office는 활발히 개발 중이며, 여러분의 피드백이 방향을 만듭니다.

- **버그 신고나 기능 요청**은 [GitHub Issues](https://github.com/onyouoffice/onyouoffice/issues)에 남겨 주세요.
- [Onyou Office 웹사이트](https://onyouoffice.com)를 방문해 보세요.
- Onyou Office가 도움이 된다면 **저장소에 별표**를 눌러 주세요. 프로젝트를 응원하는 가장 좋은 방법입니다.

## FAQ

<details>
<summary><b>Onyou Office는 무료인가요?</b></summary>

네. Onyou Office는 AGPL-3.0 라이선스의 무료 오픈소스입니다. 앱 자체에 체험 기간도 유료 요금제도 없습니다.

</details>

<details>
<summary><b>Onyou Office에서 Microsoft Word, Excel, PowerPoint 파일을 열 수 있나요?</b></summary>

네. Onyou Office는 네이티브 `.docx`, `.xlsx`, `.pptx` 파일을 열고 저장합니다. 저장은 바이트 단위로 보존되며, 건드리지 않은 부분은 바이트 그대로 다시 기록되므로 문서는 Microsoft Office에서도 계속 동작합니다. 예전 `.doc`/`.dot`, `.xls`, `.ppt` 파일도 `.docx`/`.xlsx`/`.pptx` 변환 사본으로 열립니다. [레거시 파일과 ODF 파일은 변환된 사본으로 열립니다](#레거시-파일과-odf-파일은-변환된-사본으로-열립니다)를 참고하세요.

</details>

<details>
<summary><b>Onyou Office는 오프라인에서 동작하나요?</b></summary>

문서 편집은 전부 로컬에서 이루어집니다. 파일을 열고, 편집하고, 저장하고, 변환하는 동안 파일이 기기를 떠나지 않습니다. AI 기능(에이전트, 검색, 이미지 도구)은 내가 설정한 제공자와 통신하기 위해 네트워크 연결이 필요합니다.

</details>

<details>
<summary><b>Onyou Office로 PDF 파일을 편집할 수 있나요?</b></summary>

네. 가림 주석이 아니라 원래 글꼴을 유지한 채 페이지 콘텐츠 스트림을 다시 쓰는, 진짜 PDF 텍스트와 이미지 편집입니다.

</details>

<details>
<summary><b>Onyou Office로 PDF를 Word, Excel, PowerPoint로 변환할 수 있나요?</b></summary>

네. 전부 기기 안에서 처리합니다. PDFium의 글자 단위 추출과 기하 기반 레이아웃 분석을 쓰며, 클라우드 서비스도 업로드도 없습니다. 스캔한 페이지도 지원합니다. macOS와 Windows에서는 시스템 OCR이 읽어 주므로 페이지 이미지가 아니라 편집 가능한 텍스트로 변환됩니다.

</details>

<details>
<summary><b>내 AI 모델이나 API 키를 쓸 수 있나요?</b></summary>

네. Onyou Office는 Claude, OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter, Requesty, Opper, Cheaper Inference, Atlas Cloud, OpenCode Zen/Go의 키를 직접 연결할 수 있고, 로컬 모델 서버를 포함한 모든 OpenAI 호환 엔드포인트도 지원합니다. 검색, 이미지 생성, 이미지/영상 분석은 설정 → AI Media & Search에서 각자의 키를 받습니다.

</details>

<details>
<summary><b>AI 패널을 끌 수 있나요?</b></summary>

네. 설정 → AI에 **AI 사이드바 표시** 스위치가 있습니다. 끄면 모든 편집기가 사이드바를 숨기고, 새 문서도 저절로 사이드바를 열지 않습니다. 리본 버튼이나 메뉴 항목 같은 명시적인 AI 동작은 해당 문서에서 패널을 열고, 닫으면 다시 숨김 상태로 돌아갑니다.

</details>

<details>
<summary><b>Onyou Office로 HTML을 Word로 변환할 수 있나요?</b></summary>

네. HTML 앱의 Word로 내보내기는 편집 가능한 네이티브 `.docx`를 전부 기기 안에서 만듭니다. 페이지를 내장 Chromium에서 렌더링한 뒤 제목, 문단, 목록, 표, 카드, KPI 행, 양식 필드, 페이지 배경 같은 실제 Word 구조로 변환하며, Word에 대응 요소가 없는 시각 요소(차트, 아이콘, 장식된 상자)만 그림으로 삽입합니다.

</details>

<details>
<summary><b>Claude Code, Codex, Cursor, 스크립트에서 Onyou Office를 구동할 수 있나요?</b></summary>

네. Onyou Office는 같은 엔진을 헤드리스로 실행하는 `onyouoffice` 명령줄을 설치합니다. 터미널이나 스크립트에서 문서를 확인, 변환, 생성, 읽기, 편집할 수 있고, 프로그램을 위한 `--json` 출력을 제공합니다. 함께 제공되는 에이전트 스킬은 Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode, Windsurf가 이를 사용하는 방법을 알려주며, **설정 → 통합**에서 설치합니다. [명령줄과 에이전트 스킬](#명령줄과-에이전트-스킬)을 참고하세요.

</details>

<details>
<summary><b>Onyou Office는 데이터를 수집하나요?</b></summary>

Onyou Office는 사용 분석 데이터를 전송하지 않습니다. 충돌 보고는 직접 켜기 전까지(마지막 온보딩 단계 또는 설정 → 일반) 꺼져 있습니다. 보고에는 오류, 코드 위치, 앱과 시스템 버전만 담기며 문서 내용, 채팅 텍스트, 프롬프트는 절대 포함되지 않습니다. 전체 데이터 공개 내용은 [Onyou Office 개인정보 처리](../../PRIVACY.md)를 참고하세요.

</details>

## 보안

프로세스 보안 방침(렌더러 샌드박싱, IPC 검증, 외부 링크 차단)과 AI 생성 콘텐츠에 대한 위협 모델은 [SECURITY.md](../../SECURITY.md)를 참고하세요.

## 감사의 말

다음 오픈소스 프로젝트가 없었다면 Onyou Office도 없었습니다.

- [Electron](https://www.electronjs.org/) — 모든 앱의 데스크톱 런타임.
- [Univer](https://github.com/dream-num/univer) (Apache-2.0) — Sheets가 확장하는 스프레드시트 UI 코어.
- [PDFium](https://pdfium.googlesource.com/pdfium/) (BSD-3-Clause, [@embedpdf/pdfium](https://github.com/embedpdf/embed-pdf-viewer)를 통해 번들) — 진짜 PDF 텍스트와 이미지 편집을 가능하게 하는 콘텐츠 스트림 엔진.
- [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0)와 [pdf-lib](https://github.com/Hopding/pdf-lib) (MIT) — PDF 렌더링과 문서 조립.
- [Tiptap](https://tiptap.dev/) / [ProseMirror](https://prosemirror.net/) — Docs와 Markdown의 블록 에디터.
- [CodeMirror](https://codemirror.net/) (MIT) — HTML의 소스 편집기.
- [Konva](https://konvajs.org/) — Slides와 Sheets 차트의 캔버스 렌더링.
- [HarfBuzz](https://github.com/harfbuzz/harfbuzz) (wasm) — 복합 문자를 위한 텍스트 셰이핑 메트릭.
- [calamine](https://github.com/tafia/calamine)과 [IronCalc](https://github.com/ironcalc/IronCalc) — Rust xlsx 사이드카의 읽기 및 계산 계층.
- [libeot](https://github.com/umanwizard/libeot) (MPL-2.0) — 내장 PowerPoint 글꼴용 MicroType Express 디코더를 TypeScript로 포팅한 것.
- [rhwp](https://github.com/edwardkim/rhwp) (MIT) — 한컴 가져오기를 위해 바이너리 `.hwp` 문서를 HWPX로 읽습니다. WebAssembly 빌드에는 서드파티 고지에 나열된 Rust 크레이트와 Volexity hwp-extract 포트가 포함됩니다. "한글", "한컴", "HWP", "HWPX"는 주식회사 한글과컴퓨터의 등록상표이며, Onyou Office는 한컴과 제휴 관계가 없습니다.
- [React](https://react.dev/) (MIT) — 모든 앱의 UI 계층.
- [Mermaid](https://mermaid.js.org/) (MIT)와 [KaTeX](https://katex.org/) (MIT) — Markdown과 Docs의 다이어그램과 수식.
- [opentype.js](https://opentype.js.org/) (MIT) — 메트릭과 글리프 조회를 위한 글꼴 파싱.
- [JSZip](https://stuk.github.io/jszip/) (MIT)와 [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser) (MIT) — OOXML 컨테이너와 XML 계층.
- [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) (MIT) — 리본 전반의 아이콘 세트.
- [electron-updater](https://www.electron.build/) (MIT) — 앱 내 업데이트.
- Liberation, Carlito, Caladea, Noto CJK 글꼴 (OFL/Apache-2.0) — 번들된 문서 글꼴.

`npm run notices`는 번들된 서드파티 라이선스 요약(`tools/gen-third-party-notices.mjs`)을 다시 생성합니다. 모든 런타임 의존성은 MIT/Apache-2.0/BSD-3-Clause/OFL입니다.

## 라이선스

Onyou Office는 [GNU Affero General Public License v3.0 only](../../LICENSE)(`AGPL-3.0-only`)에 따른 오픈소스입니다. 업무용을 포함해 무료로 사용할 수 있으며, AGPL-3.0 조건에 따라 수정하고 배포할 수 있습니다.

Onyou Office에는 [Apache License 2.0](../../LICENSE-APACHE) 등 각자의 라이선스를 따르는 오픈소스 구성 요소가 포함되어 있습니다. 목록은 [NOTICE](../../NOTICE)와 [LICENSING.md](../../LICENSING.md)에 있습니다.

비공개 소스 또는 독점 배포, 비공개 제품에 포함하는 것, 수정한 소스를 공개하지 않는 호스팅 서비스에는 서면 상업 라이선스가 필요합니다. 무엇이 무료이고 무엇에 라이선스가 필요한지는 [LICENSING.md](../../LICENSING.md)에 설명되어 있으며, 문의는 [support@onyouoffice.com](mailto:support@onyouoffice.com)으로 보내 주세요.

Onyou Office 이름과 로고는 소프트웨어 라이선스의 적용 대상이 아닙니다. [TRADEMARK.md](../../TRADEMARK.md)를 참고하세요. 포크는 자체 이름과 로고를 사용해야 합니다.

현재는 풀 리퀘스트(PR)를 받지 않으며, 이슈는 환영합니다. [CONTRIBUTING.md](../../CONTRIBUTING.md)를 참고하세요.

라이선스 원문과 정책 문서는 영어판이 기준입니다.
