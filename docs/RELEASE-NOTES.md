# Onyou Office 0.9.7

## Keep your place while files save

A document now keeps its undo history and selection after most saves. With AutoSave on, a workbook keeps the cell you are typing in while it saves. This release also opens ODT, ODS and XLS files closer to how their original apps show them and prints spreadsheets closer to Excel. It is based on GenOffice 0.14.1121.

The [home office demo](https://github.com/onyouoffice/onyouoffice/blob/v0.9.7/docs/DEMO.md) and its sample files are unchanged from 0.9.6.

- **Documents.** Imported ODT files keep their default formatting, running headers and footers and continued lists. Long double-spaced pages break closer to where Word breaks them. PDF export shows its page progress and can be cancelled.
- **Spreadsheets.** ODS files keep column widths, row heights, merged cells, page headers and footers and cell formats. XLS files written by some other tools no longer show garbled sheet names and cell text. XML Spreadsheet 2003 files saved as .xls open with the right column widths.
- **Formulas.** Workbooks that ask for a full recalculation are recalculated when opened, up to about 200,000 cells. `LOOKUP` with a two-dimensional lookup range takes its answer from the result range, as Excel does. When a chat request or `onyouoffice sheet apply --ops` inserts, deletes, fills or copies rows and columns, formulas that refer to sheets named in non-Latin scripts are adjusted.
- **Printing spreadsheets.** Very large workbooks that used to fail now export to a single PDF. Long text prints over the empty cells beside it. Converting a workbook to PDF from the command line keeps wrapped rows at their full height.
- **Zoom and layout.** Ctrl+wheel zooms while you edit a cell. In right-to-left sheets, dragging a column border resizes that column in the direction you drag.
- **PDF.** Text that outgrows its box is kept, and the box grows over the content below it.
- **Presentations.** The right-click menu keeps the row and column commands while you edit a table cell.
- **High memory or CPU use.** When several files share one process, the warning lists each file so you can choose which to close. Other tabs stay open.
- **Command line.** `onyouoffice sheet recalc` recalculates formulas and stores the results. `sheet apply --cells --dry-run` validates the edits without writing the file.
- Updated the bundled networking library to a version with a security fix, and updated build tools.

## Changes to know about

- On a Mac, spreadsheets now draw at the size Excel for Mac uses. They look smaller than in 0.9.6 at the same zoom percent. Choose 133% for the previous size.
- Saving a PDF now adds most changes to the end of the file instead of rewriting it. Text you replaced and pages or annotations you deleted can remain in the file's data. Redaction still rewrites the whole file.
- In spreadsheets, the Currency and Accounting buttons use the currency of your app language's region. Month and weekday names appear in the app language. Stored files are unchanged.
- `sheet apply --cells --dry-run` wrote the file in 0.9.6. Scripts that relied on that no longer get an output file.

## Known issues

- In some documents a save can still clear the undo history.
- With AutoSave on, undoing a range fill made from chat after AutoSave has written it can leave the fill in the saved file, and the app then shows no unsaved changes.
- If you choose **Close Anyway** for a document that stopped responding, its unsaved changes cannot be recovered afterwards.
- One PDF save error, "A PDF form field could not be identified. No changes were saved.", appears in English in every language.

## Updates

On supported installations, the app downloads updates in the background and installs them when you quit. You can keep working without restarting. If your current macOS app is an ad hoc signed build, look for the download link on Home or under **Settings → About** and install this version manually. Linux deb packages require confirmation. Use the package manager for rpm updates.

## Installation

The Apple Silicon macOS app and disk image are signed with Developer ID and notarized by Apple. This release has no Intel Mac build. The Windows installer is unsigned. Check the download against `SHA256SUMS` before installing. See the [installation guide](https://onyouoffice.com/en/help/install/) for first launch and the [download page](https://onyouoffice.com/en/download/) for platform requirements.

## 한국어

문서는 이제 대부분의 저장 뒤에도 실행 취소 기록과 선택 영역이 그대로 남습니다. 자동 저장을 켜 두면 저장하는 동안에도 입력하던 셀이 유지됩니다. ODT, ODS, XLS 파일을 원래 앱에서 보던 모습에 더 가깝게 열고, 스프레드시트를 Excel에 더 가깝게 인쇄합니다. 이번 버전은 GenOffice 0.14.1121을 기반으로 합니다.

[홈 오피스 시연](https://github.com/onyouoffice/onyouoffice/blob/v0.9.7/docs/DEMO.md)과 예제 파일은 0.9.6과 같습니다.

- **문서.** ODT 파일을 가져오면 기본 서식과 머리글·바닥글, 이어지는 목록 번호가 유지됩니다. 줄 간격이 2줄인 긴 문서는 페이지가 나뉘는 위치가 Word와 더 가까워졌습니다. PDF로 내보낼 때 진행 중인 페이지가 표시되고 중간에 취소할 수 있습니다.
- **스프레드시트.** ODS 파일의 열 너비와 행 높이, 병합된 셀, 페이지 머리글·바닥글, 셀 서식이 유지됩니다. 일부 다른 프로그램이 만든 XLS 파일에서 시트 이름과 셀 텍스트가 깨지지 않습니다. .xls로 저장된 XML 스프레드시트 2003 파일은 열 너비가 맞게 열립니다.
- **수식.** 전체 재계산을 요청한 통합 문서는 열 때 다시 계산합니다(약 20만 셀까지). 찾을 범위가 여러 행과 열인 `LOOKUP`은 Excel처럼 결과 범위에서 값을 가져옵니다. 채팅 요청이나 `onyouoffice sheet apply --ops`로 행과 열을 삽입·삭제하거나 채우고 복사할 때, 한글처럼 라틴 문자가 아닌 이름의 시트를 가리키는 수식도 함께 조정됩니다.
- **스프레드시트 인쇄.** 너무 커서 실패하던 통합 문서도 PDF 파일 하나로 내보냅니다. 긴 텍스트는 옆의 빈 셀 위로 이어서 인쇄됩니다. 명령줄에서 통합 문서를 PDF로 변환하면 줄 바꿈한 행이 전체 높이로 들어갑니다.
- **확대와 배치.** 셀을 편집하는 중에도 Ctrl+휠로 확대·축소할 수 있습니다. 오른쪽에서 왼쪽으로 쓰는 시트에서 열 경계를 끌면 끄는 방향대로 그 열의 너비가 조절됩니다.
- **PDF.** 글상자보다 길어진 텍스트도 유지되고, 상자가 아래 내용 위로 늘어납니다.
- **발표자료.** 표의 셀을 편집하는 중에도 오른쪽 클릭 메뉴에서 행·열 명령을 쓸 수 있습니다.
- **메모리나 CPU를 많이 쓸 때.** 여러 파일이 한 프로세스를 함께 쓰면 경고 창에 파일이 각각 표시되어 닫을 파일을 고를 수 있습니다. 다른 탭은 열린 채로 남습니다.
- **명령줄.** `onyouoffice sheet recalc`는 수식을 다시 계산해 결과를 저장합니다. `sheet apply --cells --dry-run`은 파일을 쓰지 않고 편집 내용만 검증합니다.
- 함께 제공되는 네트워크 라이브러리를 보안 수정이 포함된 버전으로 올리고 빌드 도구를 업데이트했습니다.

**알아 둘 변경 사항**

- Mac에서 스프레드시트가 Mac용 Excel과 같은 크기로 표시됩니다. 같은 확대 비율에서 0.9.6보다 작게 보입니다. 이전 크기로 보려면 133%를 선택하세요.
- PDF를 저장하면 대부분의 변경 내용을 파일을 다시 쓰지 않고 끝에 덧붙입니다. 바꾼 텍스트나 삭제한 페이지·주석이 파일 데이터에 남을 수 있습니다. 가리기(마스킹)는 지금도 파일 전체를 다시 씁니다.
- 스프레드시트의 통화·회계 버튼은 앱 언어에 맞는 지역의 통화를 사용합니다. 월과 요일 이름은 앱 언어로 표시됩니다. 저장된 파일은 바뀌지 않습니다.
- 0.9.6에서는 `sheet apply --cells --dry-run`이 파일을 썼습니다. 그 동작에 기대던 스크립트는 이제 출력 파일을 받지 못합니다.

**알려진 문제**

- 일부 문서에서는 저장한 뒤 실행 취소 기록이 지워질 수 있습니다.
- 자동 저장을 켠 상태에서 채팅으로 범위를 채운 뒤 자동 저장이 끝나고 나서 실행 취소하면, 채운 값이 저장된 파일에 남을 수 있고 앱에는 저장하지 않은 변경이 없다고 표시됩니다.
- 응답하지 않는 문서의 안내 창에서 **닫기**를 선택하면 저장하지 않은 변경 내용을 나중에 복구할 수 없습니다.
- PDF 저장 오류 가운데 하나("A PDF form field could not be identified. No changes were saved.")는 모든 언어에서 영어로 표시됩니다.

자동 설치를 지원하는 버전은 작업 중에 업데이트를 내려받고 앱을 종료할 때 설치합니다. 다시 시작하지 않고 계속 작업할 수 있습니다. 지금 쓰는 macOS용 앱이 임시 서명 버전이면 홈이나 **설정 → 정보**의 다운로드 링크에서 이 버전을 받아 직접 설치해 주세요. Linux deb 패키지는 설치할 때 확인이 필요합니다. rpm 패키지는 시스템의 패키지 관리자로 업데이트하세요.

Apple Silicon용 macOS 앱과 디스크 이미지는 Developer ID로 서명하고 Apple 공증을 받았습니다. 이번 버전에는 Intel Mac용 빌드가 없습니다. Windows 설치 파일에는 코드 서명이 없습니다. 설치 전 `SHA256SUMS`로 파일을 검증하세요. [설치 안내](https://onyouoffice.com/ko/help/install/) · [다운로드](https://onyouoffice.com/ko/download/)
