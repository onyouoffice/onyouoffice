# Onyou Office 설치

모든 빌드는 [Releases 페이지](https://github.com/onyouoffice/onyouoffice/releases/latest)에 올라 있습니다. 모두 `main`에서 나옵니다. 첫 릴리스는 아직 macOS와 Windows용 코드 서명이 되어 있지 않아, 처음 실행할 때 한 번 확인해야 합니다(아래 참고).

## 내 컴퓨터에 맞는 파일 고르기

| 플랫폼                               | 필요한 것                                            | 파일                       |
| ------------------------------------ | ---------------------------------------------------- | -------------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                            | `.dmg` (arm64)             |
| **macOS** — Intel                    | macOS 11+                                            | `.dmg` (x64)               |
| **Windows** — 대부분의 PC            | Windows 10+, Intel/AMD                               | `-x64.exe` 설치 프로그램   |
| **Windows** on Arm                   | Arm 버전 Windows 11(Snapdragon X 등)                 | `-arm64.exe` 설치 프로그램 |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+(Ubuntu 22.04 이상)               | `.deb`                     |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+(Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                     |
| **Linux** — 그 외                    | x86_64, glibc 2.34+, FUSE 2                          | `.AppImage`                |

이전 버전은 Releases 페이지에 그대로 남아 있습니다.

## macOS에서

`.dmg`을 열고 **Onyou Office**를 Applications로 끌어다 놓습니다. 앱이 아직 공증(notarization)을 받지 않아 macOS가 첫 실행을 막습니다. Applications에서 앱을 오른쪽 클릭 ▸ 열기를 선택하거나, 시스템 설정 ▸ 개인정보 보호 및 보안에서 '그래도 열기'를 선택하세요. 한 번만 하면 됩니다.

## Windows에서

`.exe` 설치 프로그램을 실행합니다. Onyou Office를 시작 메뉴에 넣고 `.docx`, `.xlsx`, `.pptx`, `.pdf` 등을 등록해서, 파일을 두 번 클릭하면 열립니다. 설치 프로그램이 아직 코드 서명되지 않아 Microsoft Defender SmartScreen이 'Windows의 PC 보호' 화면을 띄울 수 있습니다. **추가 정보** ▸ **실행**을 선택하세요.

## Linux에서

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — 설치 단계 없이, 그 자리에서 실행됩니다:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

FUSE 2 런타임이 필요합니다. 설치하기를 꺼리면 `--appimage-extract-and-run`으로 실행하세요. 풀린 디렉터리에서 샌드박스가 동작합니다.

## 지금 실행 중인 빌드

**설정 ▸ 정보**는 앱이 지금 가진 빌드, 따르는 업데이트 채널, 프로젝트가 있는 곳을 보고하는 곳입니다. 그 채널에 더 새 빌드가 올라오면 같은 패널이 그 업데이트를 제안합니다. Docker로 설치한 경우에는 제안하지 않습니다. 그 설치를 놓아 준 도구가 대신 교체하기 때문입니다.

![설정 ▸ 정보 — 설치된 버전, 앱이 따르는 업데이트 채널, 프로젝트의 GitHub 링크](img/install.png)

## 또 다른 경로

앱을 다시 빌드하는 것이 아니라 배포된 산출물을 감싸서 쓰므로, 공식 바이너리를 그대로 따라갑니다.

- **Docker** — 헤드리스 일괄 변환 이미지(`packaging/docker`)입니다. Office, Markdown, HTML 문서 트리 전체를 앱 자체 내보내기 파이프라인으로 PDF로 바꿔 주므로, 결과는 파일 ▸ 내보내기로 내보낸 것과 같습니다. 서버가 아니라 CLI 유틸리티입니다.

## 명령줄도 함께 옵니다

모든 설치본에는 `onyouoffice` 명령이 들어 있고, 창이 쓰는 바로 그 엔진을 구동합니다. 같은 파일에 대한 둘의 판단이 어긋날 일은 없습니다. macOS와 Windows에서는 앱 번들 안에 있으며, `onyouoffice install-cli`로 `PATH`에 넣습니다. 무엇을 할 수 있는지는 **명령줄과 에이전트**를 보세요.
