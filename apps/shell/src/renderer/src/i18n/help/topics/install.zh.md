# 安装 Onyou Office

每个构建都发布在 [Releases 页面](https://github.com/onyouoffice/onyouoffice/releases/latest)。它们全部出自 `main`；首批版本尚未为 macOS 和 Windows 做代码签名，首次启动时需要确认一次（见下文）。

## 选择适合你机器的文件

| 平台                                 | 需求                                                   | 文件                |
| ------------------------------------ | ------------------------------------------------------ | ------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                              | `.dmg` (arm64)      |
| **macOS** — Intel                    | macOS 11+                                              | `.dmg` (x64)        |
| **Windows** — 大多数 PC              | Windows 10+、Intel/AMD                                 | `-x64.exe` 安装包   |
| **Windows** on Arm                   | Arm 版 Windows 11（Snapdragon X 等）                   | `-arm64.exe` 安装包 |
| **Linux** — Debian / Ubuntu          | x86_64、glibc 2.34+（Ubuntu 22.04 或更新）             | `.deb`              |
| **Linux** — Fedora / RHEL / openSUSE | x86_64、glibc 2.34+（Fedora 35+、RHEL 9+、Leap 15.6+） | `.rpm`              |
| **Linux** — 其他                     | x86_64、glibc 2.34+、FUSE 2                            | `.AppImage`         |

旧版本仍保留在 Releases 页面上。

## 在 macOS 上

打开 `.dmg`，把 **Onyou Office** 拖进「应用程序」文件夹。应用尚未经过公证，macOS 会拦截首次启动：在「应用程序」里右键点这个应用 ▸ 打开，或打开 系统设置 ▸ 隐私与安全性，点「仍要打开」。只需做一次。

## 在 Windows 上

运行 `.exe` 安装程序。它会把 Onyou Office 放进开始菜单，并注册 `.docx`、`.xlsx`、`.pptx`、`.pdf` 等格式，双击文件就会用 Onyou Office 打开。安装程序尚未进行代码签名，Microsoft Defender SmartScreen 可能会显示“Windows 已保护你的电脑”：点 **更多信息** ▸ **仍要运行**。

## 在 Linux 上

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — 免安装，放在哪儿就在哪儿运行：

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

它需要 FUSE 2 运行时。如果不想安装它，可以用 `--appimage-extract-and-run` 来运行，沙箱会从解压出来的目录工作。

## 你正在运行的构建

**设置 ▸ 关于** 是应用报告你所用的构建、它跟随的更新渠道以及项目所在地的地方。当该渠道上发布了更新的构建时，同一个面板会提示更新；Docker 安装则不会，因为它会被当初装上它的工具替换掉。

![设置 ▸ 关于，其中显示已安装的版本、应用跟随的更新渠道，以及项目的 GitHub 链接](img/install.png)

## 另一条路

这种方式只是包装已发布的构建产物，而不是重新编译应用，所以跟的是官方二进制。

- **Docker** — 一个无头批量转换镜像（`packaging/docker`）。它通过应用自己的导出流程，把整棵目录树里的 Office、Markdown 和 HTML 文档转成 PDF，产出的结果与 文件 ▸ 导出 相同。它是一个命令行工具，不是服务器。

## 命令行随包附带

每个安装版本都带一个 `onyouoffice` 命令，它和窗口调用的是同一套引擎，因此两者对同一个文件不会给出不同的结果。在 macOS 和 Windows 上它位于应用包内；`onyouoffice install-cli` 会把它放进你的 `PATH`。它能做什么，见**命令行与代理**。
