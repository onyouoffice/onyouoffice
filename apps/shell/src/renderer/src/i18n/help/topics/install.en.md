# Installing Onyou Office

Every build is published on the [Releases page](https://github.com/onyouoffice/onyouoffice/releases/latest). All of them come from `main`; the first releases are not yet code-signed for macOS or Windows, so you confirm the first launch once (see below).

## Pick the file for your machine

| Platform                             | Requirements                                          | File                   |
| ------------------------------------ | ----------------------------------------------------- | ---------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)         |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)           |
| **Windows** — most PCs               | Windows 10+, Intel/AMD                                | `-x64.exe` installer   |
| **Windows** on Arm                   | Windows 11 on Arm (Snapdragon X and similar)          | `-arm64.exe` installer |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 or newer)           | `.deb`                 |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                 |
| **Linux** — anything else            | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`            |

Older versions stay on the Releases page.

## On macOS

Open the `.dmg` and drag **Onyou Office** into Applications. The app is not yet notarized, so macOS blocks the first launch: right-click the app in Applications ▸ Open, or open System Settings ▸ Privacy & Security and choose Open Anyway. You only do this once.

## On Windows

Run the `.exe` installer. It puts Onyou Office in the Start menu and registers `.docx`, `.xlsx`, `.pptx`, `.pdf` and friends so double-clicking a file opens it. The installer is not yet code-signed, so Microsoft Defender SmartScreen may show “Windows protected your PC”: choose **More info** ▸ **Run anyway**.

## On Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — runs where it is, with no install step:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

It needs the FUSE 2 runtime. If you would rather not install it, run it with `--appimage-extract-and-run` and the sandbox works from the extracted directory.

## The build you are running

**Settings ▸ About** is where the app reports the build you have, the channel it follows and where the project lives. When a newer build is published on that channel, the same pane offers the update; a Docker install does not, because it is replaced by the tool that put it there.

![Settings ▸ About, showing the installed version, the update channel the app follows, and the project's GitHub link](img/install.png)

## One more route

It wraps the published artifacts rather than rebuilding the app, so it tracks the official binaries.

- **Docker** — a headless batch-conversion image (`packaging/docker`). It converts a whole tree of Office, Markdown and HTML documents to PDF through the app's own export pipeline, so the output is what File ▸ Export would produce. It is a CLI utility, not a server.

## The command line comes with it

Every install ships an `onyouoffice` command that talks to the same engines the window does, so the two never disagree about a file. On macOS and Windows it is inside the app bundle; `onyouoffice install-cli` puts it on your `PATH`. See **Command line and agents** for what it can do.
