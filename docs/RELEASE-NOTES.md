# Onyou Office 0.9.8

## Sign in to Onyou AI, or connect your own tools

You can now sign in to Onyou and use its hosted AI without an API key, and connect external MCP servers to the Home chat. Several cases where a save, undo or forced close could lose work are fixed. This version is based on GenOffice 0.14.1121, the same as 0.9.7.

The [home office demo](https://github.com/onyouoffice/onyouoffice/blob/v0.9.8/docs/DEMO.md) and its sample files are unchanged from 0.9.6.

- **Onyou AI.** Sign in with Google to use Onyou's hosted AI. New accounts receive 20 free credits, valid for 90 days. Signing in is optional: your own API key, subscription or local model works as before, and editing files needs no account. Before your first message, the app shows which services receive your requests.
- **Plugins.** Connect Context7, Notion, Sentry or Cloudflare Docs, or add any public HTTPS MCP server by its address, under **Home → Plugins**. Every tool call shows the server, the tool and what is sent, and asks you first.
- **Undo in documents.** The undo history now stays after a save in more documents. Pictures and links brought back with undo or redo after a save are written to the file again. Undoing the deletion of a footnote or endnote brings back its text, not only its mark.
- **Undo in spreadsheets.** Undoing a fill made from chat also takes it out of a file that was already saved, and brings back an older fill beneath it. A fill past the existing data appears at once.
- **Close Anyway.** Closing a document that stopped responding keeps its latest recovery copy, which is offered the next time you open the file.
- **PDF.** The error for a form field that can no longer be found appears in your app language.

## Changes to know about

- With Onyou selected, your messages and the document content needed to answer them go through the Onyou relay to the AI provider. With your own model they do not. See the [privacy policy](https://github.com/onyouoffice/onyouoffice/blob/v0.9.8/PRIVACY.md).
- Buying credits is not open yet. When the free credits are used up, connect your own model to continue.
- Servers saved under Plugins in 0.9.7 are listed as not connected until you connect them.

## Known issues

- Deleting an object the app cannot rebuild, such as an equation or a chart, and then saving clears the undo history. So does deleting a picture from a document with more than about 1 MB of pictures.
- Converting a footnote that contains a link to an endnote, or the reverse, and saving can break that link. Word may offer to repair the file.
- Changes made after the latest recovery copy are lost if you choose **Close Anyway**.

## Updates

On supported installations, the app downloads updates in the background and installs them when you quit. You can keep working without restarting. If your current macOS app is an ad hoc signed build, look for the download link on Home or under **Settings → About** and install this version manually. Linux deb packages require confirmation. Use the package manager for rpm updates.

## Installation

The Apple Silicon macOS app and disk image are signed with Developer ID and notarized by Apple. This release has no Intel Mac build. The Windows installer is unsigned. Check the download against `SHA256SUMS` before installing. See the [installation guide](https://onyouoffice.com/en/help/install/) for first launch and the [download page](https://onyouoffice.com/en/download/) for platform requirements.

## 한국어

이제 API 키 없이 온유에 로그인해 온유 AI를 쓸 수 있고, 홈 채팅에 외부 MCP 서버를 연결할 수 있습니다. 저장, 실행 취소, 강제로 닫기를 할 때 작업 내용이 사라질 수 있던 문제도 여러 건 고쳤습니다. 이번 버전은 0.9.7과 같은 GenOffice 0.14.1121을 기반으로 합니다.

[홈 오피스 시연](https://github.com/onyouoffice/onyouoffice/blob/v0.9.8/docs/DEMO.md)과 예제 파일은 0.9.6과 같습니다.

- **온유 AI.** Google 계정으로 로그인해 사용합니다. 새 계정에는 90일 동안 쓸 수 있는 무료 크레딧 20개를 드립니다. 로그인은 선택입니다. 내 API 키, 구독, 로컬 모델은 전과 같이 쓸 수 있고, 파일 편집에는 계정이 필요 없습니다. 첫 메시지를 보내기 전에 요청이 어느 서비스로 가는지 보여 줍니다.
- **플러그인.** **홈 → 플러그인**에서 Context7, Notion, Sentry, Cloudflare Docs를 연결하거나 공개 HTTPS MCP 서버를 주소로 추가할 수 있습니다. 도구를 실행할 때마다 서버, 도구, 보내는 내용을 보여 주고 먼저 물어봅니다.
- **문서 실행 취소.** 더 많은 문서에서 저장한 뒤에도 실행 취소 기록이 남습니다. 저장한 뒤 실행 취소나 다시 실행으로 되살린 그림과 링크도 파일에 다시 저장됩니다. 지운 각주나 미주를 실행 취소하면 번호뿐 아니라 내용도 돌아옵니다.
- **스프레드시트 실행 취소.** 채팅으로 채운 값을 실행 취소하면 이미 저장한 파일에서도 빠지고, 그 아래에 있던 이전 채우기 값이 돌아옵니다. 기존 데이터 범위를 넘어 채운 값도 바로 보입니다.
- **닫기.** 응답하지 않는 문서를 닫아도 마지막 복구본이 남고, 다음에 그 파일을 열 때 복구할지 물어봅니다.
- **PDF.** 양식 필드를 찾을 수 없다는 오류가 앱 언어로 표시됩니다.

**알아 둘 변경 사항**

- 온유 AI를 선택하면 메시지와 답변에 필요한 문서 내용이 온유 서버를 거쳐 AI 제공업체로 전송됩니다. 내 모델을 쓰면 온유 서버를 거치지 않습니다. [개인정보 처리방침](https://github.com/onyouoffice/onyouoffice/blob/v0.9.8/PRIVACY.md)을 확인하세요.
- 크레딧 구매는 아직 열리지 않았습니다. 무료 크레딧을 다 쓰면 내 모델을 연결해 계속 사용할 수 있습니다.
- 0.9.7의 플러그인에 저장한 서버는 다시 연결하기 전까지 연결되지 않은 상태로 표시됩니다.

**알려진 문제**

- 수식이나 차트처럼 앱이 다시 만들 수 없는 개체를 삭제하고 저장하면 실행 취소 기록이 지워집니다. 그림이 합계 약 1MB를 넘는 문서에서 그림을 삭제하고 저장할 때도 같습니다.
- 링크가 든 각주를 미주로, 또는 미주를 각주로 바꿔 저장하면 그 링크가 끊길 수 있습니다. Word에서 파일을 복구할지 물을 수 있습니다.
- 응답하지 않는 문서를 닫으면 마지막 복구본 이후의 변경 내용은 복구할 수 없습니다.

자동 설치를 지원하는 버전은 작업 중에 업데이트를 내려받고 앱을 종료할 때 설치합니다. 다시 시작하지 않고 계속 작업할 수 있습니다. 지금 쓰는 macOS용 앱이 임시 서명 버전이면 홈이나 **설정 → 정보**의 다운로드 링크에서 이 버전을 받아 직접 설치해 주세요. Linux deb 패키지는 설치할 때 확인이 필요합니다. rpm 패키지는 시스템의 패키지 관리자로 업데이트하세요.

Apple Silicon용 macOS 앱과 디스크 이미지는 Developer ID로 서명하고 Apple 공증을 받았습니다. 이번 버전에는 Intel Mac용 빌드가 없습니다. Windows 설치 파일에는 코드 서명이 없습니다. 설치 전 `SHA256SUMS`로 파일을 검증하세요. [설치 안내](https://onyouoffice.com/ko/help/install/) · [다운로드](https://onyouoffice.com/ko/download/)
