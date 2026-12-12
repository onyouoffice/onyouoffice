<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <b>Tiếng Việt</b> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>Đây là bản dịch. Nếu có điểm khác với README tiếng Anh, phiên bản tiếng Anh được áp dụng.</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Biểu tượng Onyou Office" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

Bạn hình dung. Các agent của bạn sẽ làm ra.

![Phiên bản 0.9.5 beta](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![Giấy phép AGPL-3.0 hoặc thương mại](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![Nền tảng macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[Tải xuống](#tải-xuống) · [CLI](#dòng-lệnh-và-mcp) · [MCP](#dòng-lệnh-và-mcp) · [Trang web](https://onyouoffice.com) · [Quyền riêng tư](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="Một cuộc trò chuyện yêu cầu cập nhật mục tiêu gia hạn của Summit Freight thành mức giảm giá 5% trong cả Q3 Vendor Review.docx và FY27 Operations Budget.xlsx, với câu trả lời báo cáo khoản tiết kiệm dự kiến hằng năm là $90,750, bên cạnh bản đánh giá nhà cung cấp đã chỉnh sửa trong Docs" width="900">
</p>

Onyou Office là bộ ứng dụng văn phòng trên máy tính, miễn phí và mã nguồn mở, dành cho macOS, Windows và Linux. Ứng dụng mở và lưu các tệp `.docx`, `.xlsx` và `.pptx` thực thụ, chỉnh sửa PDF, Markdown và HTML, đồng thời cung cấp một khung chat duy nhất làm việc với mọi tài liệu bạn đang mở.

## Vì sao chọn Onyou Office

**Một khung chat cho mọi tài liệu.** Chat nằm ở Trang chủ và mở ra bên cạnh bất cứ thứ gì bạn đang làm (**Show the chat** trên thanh thẻ). Chat đọc các tài liệu bạn đang mở, chỉnh sửa ngay tại chỗ và tạo tài liệu mới. Khi bật **Track changes**, các chỉnh sửa trong Docs xuất hiện dưới dạng bản sửa đổi kiểu Word; Sheets nhận công thức động, không phải số được dán vào; trang chiếu vẫn chỉnh sửa được hoàn toàn.

**Dùng các agent bạn đang dùng.** Claude Code, Codex, Cursor và các agent khác kết nối qua dòng lệnh `onyouoffice` và máy chủ MCP để tạo và chỉnh sửa tệp Office thực thụ trên máy của bạn. Trong ứng dụng, cuộc trò chuyện chạy trên các mô hình Claude với khóa Anthropic API của riêng bạn hoặc qua Onyou AI (sắp ra mắt), trên Codex sẵn có trên máy tính với gói ChatGPT của bạn, hoặc với khóa riêng của bạn cho OpenAI, Gemini và nhiều dịch vụ khác, kể cả máy chủ mô hình cục bộ.

**Tệp Office thực thụ, ưu tiên cục bộ.** Tệp được mở, chỉnh sửa, lưu và chuyển đổi trên máy của bạn, không cần tài khoản. Khi lưu, các byte gốc được giữ nguyên: chỉ phần bạn thay đổi được ghi lại, nên tài liệu vẫn dùng tốt trong Word, Excel và PowerPoint.

## Xem kỹ hơn

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Bản đánh giá nhà cung cấp quý 3 mở trong Docs, có đầu trang, bảng chấm điểm nhà cung cấp và Track Changes đang tắt">
      <p><b>Docs.</b> Bố cục Word, nhận xét và theo dõi thay đổi được giữ nguyên khi mở và lưu lại. Nhờ chat chỉnh sửa rồi xem lại dưới dạng bản sửa đổi.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sổ làm việc ngân sách có công thức và biểu đồ trong Sheets">
      <p><b>Sheets.</b> Công thức động, bảng tổng hợp (pivot) và biểu đồ trong tệp <code>.xlsx</code> thực thụ, chạy trên engine Rust gốc.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Bản trình bày kế hoạch đang được chỉnh sửa trong Slides">
      <p><b>Slides.</b> Bản trình bày được vẽ trên canvas dưới dạng <code>.pptx</code> thực thụ, có trang chiếu cái, bố cục và đường gióng thông minh.</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="Trang chủ với ô nhập yêu cầu, các gợi ý bắt đầu nhanh và thư mục Q4-Planning ở thanh bên">
      <p><b>Trang chủ.</b> Mô tả điều bạn cần, hoặc mở một thư mục làm việc. Tìm kiếm tệp tìm tài liệu theo nội dung bên trong.</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="Ghi chú cuộc họp trong trình soạn thảo Markdown ở chế độ tối">
      <p><b>Sáng, tối hoặc theo hệ thống.</b> Giao diện chỉ thay đổi ứng dụng, không bao giờ thay đổi tài liệu của bạn: bản xuất và bản in giữ nguyên màu của chính tệp.</p>
    </td>
  </tr>
</table>

Ngoài ra còn có: **PDF** (sửa văn bản ngay trên trang, chuyển PDF sang Word, Excel hoặc PowerPoint ngay trên thiết bị), **Markdown** (trình soạn thảo dạng khối trên tệp `.md` thuần, có liên kết wiki và chế độ xem đồ thị) và **HTML** (trang được tạo từ mô tả, xuất ra PDF hoặc Word).

<details>
<summary><b>Định dạng được hỗ trợ</b></summary>

| Định dạng                                      | Mức hỗ trợ                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | Mở, chỉnh sửa và lưu trực tiếp, giữ nguyên các byte gốc                 |
| PDF                                            | Sửa văn bản và hình ảnh trên trang; chuyển sang Word, Excel, PowerPoint |
| Markdown (`.md`), HTML                         | Chỉnh sửa; xuất sang Word và PDF                                        |
| `.csv`                                         | Mở trong Sheets; Lưu sẽ ghi giá trị trở lại tệp `.csv`                  |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | Mở dưới dạng bản sao đã chuyển sang `.docx`/`.xlsx`/`.pptx`             |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | Mở dưới dạng bản sao đã chuyển sang `.docx`/`.xlsx`/`.pptx`             |
| `.hwp`, `.hwpx`                                | Mở dưới dạng bản sao đã chuyển sang `.docx`                             |

Bản sao chuyển đổi được tạo trên máy của bạn; tệp gốc không bao giờ bị thay đổi. Việc chuyển đổi là một chiều và có thể làm mất những tính năng mà định dạng nguồn có nhưng OOXML không có; hầu hết các định dạng sẽ hiện hộp xác nhận trước.

</details>

## Tải xuống

| Nền tảng                       | Yêu cầu                                               | Tải xuống                                                                                   |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [`.dmg` mới nhất](https://github.com/onyouoffice/onyouoffice/releases/latest)               |
| **Windows** (x64)              | Windows 10+                                           | [Trình cài đặt `.exe` mới nhất](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [Các gói mới nhất](https://github.com/onyouoffice/onyouoffice/releases/latest)              |

Các bản phát hành đầu tiên chưa được ký mã. Trên macOS, hãy mở ứng dụng một lần, sau đó vào **Cài đặt hệ thống → Quyền riêng tư & Bảo mật** (System Settings → Privacy & Security) và chọn **Vẫn mở** (Open Anyway) (trên macOS 14 trở về trước, bạn cũng có thể bấm chuột phải vào ứng dụng và chọn **Mở** (Open)). Trên Windows, chọn **More info → Run anyway** khi SmartScreen xuất hiện. Mỗi bản phát hành đều kèm tệp `SHA256SUMS` để kiểm tra tệp bạn đã tải về.

<details>
<summary><b>Cài đặt trên Linux</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Trên Chromebook, các gói này chạy bên trong môi trường Linux; xem [docs/platforms/chromeos.md](../platforms/chromeos.md).

</details>

## Dòng lệnh và MCP

Onyou Office cài đặt dòng lệnh `onyouoffice`, chạy cùng các engine với ứng dụng mà không cần mở cửa sổ nào. Các agent lập trình sử dụng nó thông qua một skill đi kèm hoặc dưới dạng máy chủ MCP.

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** liệt kê các agent tìm thấy trên máy tính của bạn, cài skill chỉ với một cú nhấp và hiển thị cách thiết lập MCP cho từng ứng dụng khách.

<details>
<summary><b>Các lệnh khác</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

Mỗi lệnh in ra một dòng tóm tắt, hoặc một đối tượng JSON khi dùng `--json`. Các chỉnh sửa có tính nguyên tử: một thao tác bị từ chối sẽ để nguyên tệp. Bên trong `onyouoffice` không có lệnh gọi mô hình nào; chỉ `search`, `image` và `media` dùng nhà cung cấp được cấu hình trong ứng dụng. Tài liệu tham khảo đầy đủ có tại [packages/cli/README.md](../../packages/cli/README.md).

**MCP.** `onyouoffice mcp` là máy chủ stdio mà mọi ứng dụng khách MCP đều có thể khởi chạy (Claude Code, Claude Desktop, Cursor và các ứng dụng khác), với mỗi lệnh là một công cụ. Máy chủ HTTP cục bộ bên trong ứng dụng (`http://127.0.0.1:3093/mcp`, mặc định tắt) cho phép agent tạo tài liệu Word trong một thẻ trình soạn thảo hiển thị trên màn hình. `onyouoffice mcp --http` cung cấp các công cụ cho máy khác; việc lắng nghe ngoài địa chỉ loopback bắt buộc phải có `--token`, và `GENOFFICE_ALLOWED_ROOTS` giới hạn các thư mục mà công cụ được dùng.

</details>

## Quyền riêng tư

Onyou Office không có tài khoản và không thu thập phân tích sử dụng. Dữ liệu chỉ rời khỏi máy tính của bạn thông qua các tính năng bạn sử dụng:

- **Chat** được gửi đến nhà cung cấp AI bạn chọn. **Tìm kiếm web** được gửi đến dịch vụ tìm kiếm trong phần Cài đặt; nếu không có khóa tìm kiếm, ứng dụng dùng dịch vụ miễn phí của Parallel, sau đó là DuckDuckGo.
- **Xếp hạng lại kết quả tìm kiếm** mặc định tắt. Khi bật, truy vấn, tên tệp và thư mục cùng tối đa 20 đoạn trích ngắn được gửi đến dịch vụ xếp hạng lại bạn chọn (mặc định là TypeSafe Jev).
- **Hide the selection from AI** không phải là bảo đảm về quyền riêng tư: chat, các tệp đọc từ ổ đĩa, CLI và các công cụ MCP vẫn có thể thấy văn bản bị ẩn.
- **Kiểm tra cập nhật** được gửi đến GitHub. **Báo cáo sự cố** tắt cho đến khi bạn bật. Các liên kết **Feedback** mở một issue trên GitHub hoặc một bản nháp email đã điền sẵn phiên bản ứng dụng, phiên bản hệ điều hành và kiến trúc.

[PRIVACY.md](../../PRIVACY.md) có danh sách đầy đủ.

<details>
<summary><b>Câu hỏi thường gặp</b></summary>

**Onyou Office có miễn phí không?** Có. Ứng dụng là mã nguồn mở theo giấy phép AGPL-3.0, miễn phí cho cá nhân và nhóm.

**Có dùng được khi không có mạng không?** Việc mở, chỉnh sửa, lưu và chuyển đổi tài liệu diễn ra hoàn toàn cục bộ. Chat, tìm kiếm web và các công cụ hình ảnh cần kết nối mạng tới nhà cung cấp bạn đã cấu hình.

**Tôi có thể dùng mà không cần AI không?** Có. Mọi trình soạn thảo đều hoạt động mà không cần nhà cung cấp AI, và tin nhắn chat chỉ được gửi đến nhà cung cấp bạn đã thiết lập.

**Những nhà cung cấp AI nào dùng được?** Trong ứng dụng: các mô hình Claude với khóa Anthropic API của riêng bạn hoặc qua Onyou AI (sắp ra mắt), Codex với gói ChatGPT, mô hình cục bộ qua Ollama hoặc LM Studio, hoặc khóa riêng của bạn cho OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter và các dịch vụ khác, cùng mọi endpoint tương thích OpenAI. Claude Code kết nối theo chiều ngược lại, qua MCP (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`).

**Tệp của tôi có còn dùng được trong Microsoft Office không?** Có. Khi lưu, ứng dụng chỉ ghi lại phần bạn đã thay đổi; mọi phần khác của tệp được sao chép nguyên từng byte.

**Tôi có thể chuyển PDF sang Word không?** Có, ngay trên máy của bạn, với OCR của hệ thống cho các trang được quét trên macOS và Windows.

</details>

<details>
<summary><b>Phát triển</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets cần bộ công cụ Rust (`cargo` trong PATH) cho tiến trình phụ trợ `.xlsx` của nó. Bảy ứng dụng Electron dùng chung một lớp engine gồm các gói TypeScript; các chỉnh sửa được áp dụng dưới dạng bản vá nhỏ lên tệp gốc. Xem [CONTRIBUTING.md](../../CONTRIBUTING.md) để tìm hiểu cấu trúc các gói và những bước kiểm tra mọi thay đổi phải vượt qua, và [SECURITY.md](../../SECURITY.md) để biết mô hình bảo mật.

</details>

## Cộng đồng

Onyou Office đang ở giai đoạn beta và ý kiến phản hồi của bạn sẽ định hình sản phẩm. Hãy dùng nút **Feedback** trong ứng dụng, mở một [issue trên GitHub](https://github.com/onyouoffice/onyouoffice/issues) hoặc viết thư tới [support@onyouoffice.com](mailto:support@onyouoffice.com). Hiện tại chúng tôi chưa nhận pull request; issue luôn được chào đón.

## Giấy phép

Onyou Office là mã nguồn mở theo [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`). Bạn có thể dùng miễn phí, kể cả trong công việc, cũng như sửa đổi và chia sẻ theo AGPL-3.0. Việc phân phối dưới dạng mã nguồn đóng, nhúng vào sản phẩm đóng và các dịch vụ lưu trữ (hosted) không công bố mã nguồn đã sửa đổi đều cần giấy phép thương mại bằng văn bản; [LICENSING.md](../../LICENSING.md) giải thích những gì miễn phí và những gì cần giấy phép.

Tên và logo Onyou Office không thuộc phạm vi các giấy phép phần mềm; xem [TRADEMARK.md](../../TRADEMARK.md). Các bản fork phải dùng tên và logo riêng.

## Lời cảm ơn

Được xây dựng trên GenOffice (Apache-2.0), phần mã của GenOffice vẫn tuân theo các điều khoản của [Apache License 2.0](../../LICENSE-APACHE); xem [NOTICE](../../NOTICE), và [CHANGES.md](../../CHANGES.md) để biết các tệp chúng tôi đã sửa đổi.

<details>
<summary><b>Các dự án mã nguồn mở mà chúng tôi sử dụng</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, thông qua @embedpdf/pdfium), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap và ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine và IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), cùng các phông chữ Liberation, Carlito, Caladea và Noto CJK (OFL/Apache-2.0). Thông báo bên thứ ba đi kèm liệt kê từng thành phần cùng giấy phép của nó (`npm run notices`). "한글", "한컴", "HWP" và "HWPX" là nhãn hiệu đã đăng ký của Hancom Inc.; Onyou Office không liên kết với Hancom.

</details>
