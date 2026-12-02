# Cài đặt Onyou Office

Mọi bản dựng đều được công bố trên [trang phát hành](https://github.com/onyouoffice/onyouoffice/releases/latest). Tất cả đều đến từ `main`; các bản phát hành đầu tiên chưa được ký mã cho macOS và Windows, nên bạn cần xác nhận lần mở đầu tiên một lần (xem bên dưới).

## Chọn tệp cho máy của bạn

| Nền tảng                             | Yêu cầu                                               | Tệp                        |
| ------------------------------------ | ----------------------------------------------------- | -------------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)             |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)               |
| **Windows** — hầu hết PC             | Windows 10+, Intel/AMD                                | trình cài đặt `-x64.exe`   |
| **Windows** trên Arm                 | Windows 11 trên Arm (Snapdragon X và tương tự)        | trình cài đặt `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 hoặc mới hơn)       | `.deb`                     |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                     |
| **Linux** — thứ khác                 | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`                |

Các bản cũ hơn vẫn nằm trên trang phát hành.

## Trên macOS

Mở tệp `.dmg` rồi kéo **Onyou Office** vào Applications. Ứng dụng chưa được công chứng (notarize), nên macOS chặn lần mở đầu tiên: nhấp chuột phải vào ứng dụng trong Applications ▸ Mở, hoặc mở Cài đặt hệ thống ▸ Quyền riêng tư & Bảo mật rồi chọn Vẫn mở. Bạn chỉ cần làm việc này một lần.

## Trên Windows

Chạy trình cài đặt `.exe`. Nó đưa Onyou Office vào menu Start và đăng ký `.docx`, `.xlsx`, `.pptx`, `.pdf` cùng các định dạng tương tự, để nhấp đúp vào một tệp là mở được tệp đó. Trình cài đặt chưa được ký mã, nên Microsoft Defender SmartScreen có thể hiện "Windows đã bảo vệ PC của bạn": chọn **Thông tin thêm** ▸ **Vẫn chạy**.

## Trên Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — chạy ngay tại chỗ, không cần bước cài đặt:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Nó cần môi trường chạy FUSE 2. Nếu bạn không muốn cài đặt, hãy chạy với `--appimage-extract-and-run`, và hộp cát sẽ hoạt động từ thư mục đã giải nén.

## Bản dựng bạn đang chạy

**Cài đặt ▸ Giới thiệu** là nơi ứng dụng báo bạn đang có bản dựng nào, đang theo kênh nào và dự án nằm ở đâu. Khi bản dựng mới hơn được phát hành trên kênh đó, chính bảng đó sẽ đề nghị cập nhật; bản cài đặt qua Docker thì không, vì bị công cụ đã cài nó thay thế.

![Cài đặt ▸ Giới thiệu, hiển thị phiên bản đã cài, kênh cập nhật mà ứng dụng theo dõi và liên kết GitHub của dự án](img/install.png)

## Một cách nữa

Cách này bọc các tệp đã phát hành thay vì dựng lại ứng dụng, nên nó bám theo tệp nhị phân chính thức.

- **Docker** — một ảnh chuyển đổi hàng loạt không giao diện (`packaging/docker`). Nó chuyển cả một cây tài liệu Office, Markdown và HTML sang PDF qua đúng dãy xuất của ứng dụng, nên kết quả đúng bằng thứ mà File ▸ Xuất sẽ tạo ra. Đây là tiện ích CLI, không phải máy chủ.

## Dòng lệnh đi kèm luôn

Mọi bản cài đặt đều kèm lệnh `onyouoffice` nói chuyện với đúng những engine mà cửa sổ dùng, nên cả hai không bao giờ bất đồng về một tệp. Trên macOS và Windows nó nằm trong gói ứng dụng; và `onyouoffice install-cli` đưa nó vào `PATH` của bạn. Xem **Dòng lệnh và tác nhân** để biết nó làm được gì.
