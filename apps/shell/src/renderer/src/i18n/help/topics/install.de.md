# Onyou Office installieren

Jeder Build wird auf der [Releases-Seite](https://github.com/onyouoffice/onyouoffice/releases/latest) veröffentlicht. Alle stammen aus `main`; die ersten Versionen sind für macOS und Windows noch nicht codesigniert, daher bestätigen Sie den ersten Start einmal (siehe unten).

## Die Datei für Ihren Rechner wählen

| Plattform                            | Voraussetzungen                                       | Datei                              |
| ------------------------------------ | ----------------------------------------------------- | ---------------------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)                     |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)                       |
| **Windows** — die meisten PCs        | Windows 10+, Intel/AMD                                | `-x64.exe` Installationsprogramm   |
| **Windows** auf Arm                  | Windows 11 auf Arm (Snapdragon X und Ähnliches)       | `-arm64.exe` Installationsprogramm |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 oder neuer)         | `.deb`                             |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                             |
| **Linux** — alles andere             | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`                        |

Ältere Versionen bleiben auf der Releases-Seite.

## Unter macOS

Öffnen Sie die `.dmg` und ziehen Sie **Onyou Office** in Applications. Die App ist noch nicht notarisiert, daher blockiert macOS den ersten Start: Klicken Sie die App in Applications mit der rechten Maustaste an ▸ Öffnen, oder öffnen Sie Systemeinstellungen ▸ Datenschutz & Sicherheit und wählen Sie „Dennoch öffnen“. Das ist nur einmal nötig.

## Unter Windows

Führen Sie das Installationsprogramm `.exe` aus. Es legt Onyou Office im Startmenü ab und registriert `.docx`, `.xlsx`, `.pptx`, `.pdf` und Verwandte, sodass ein Doppelklick auf eine Datei sie öffnet. Das Installationsprogramm ist noch nicht codesigniert, daher kann Microsoft Defender SmartScreen „Der Computer wurde durch Windows geschützt“ anzeigen: Wählen Sie **Weitere Informationen** ▸ **Trotzdem ausführen**.

## Unter Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — läuft ohne Installationsschritt direkt von dort:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Er benötigt die FUSE-2-Laufzeit. Wenn Sie sie lieber nicht installieren, starten Sie ihn mit `--appimage-extract-and-run`; die Sandbox arbeitet dann aus dem entpackten Verzeichnis.

## Der Build, den Sie ausführen

**Einstellungen ▸ Über** ist der Ort, an dem die App meldet, welchen Build Sie haben, welchem Kanal sie folgt und wo das Projekt zu Hause ist. Sobald ein neuerer Build auf diesem Kanal erscheint, bietet derselbe Bereich die Aktualisierung an; eine Docker-Installation tut das nicht, denn sie wird vom Werkzeug ersetzt, das sie dorthin gebracht hat.

![Einstellungen ▸ Über mit installierter Version, dem Update-Kanal, dem die App folgt, und dem GitHub-Link des Projekts](img/install.png)

## Ein weiterer Weg

Er verpackt die veröffentlichten Artefakte, statt die App neu zu bauen; er folgt damit den offiziellen Binärdateien.

- **Docker** — ein Headless-Image für die Stapelkonvertierung (`packaging/docker`). Es konvertiert einen ganzen Baum aus Office-, Markdown- und HTML-Dokumenten über die eigene Export-Pipeline der App nach PDF, sodass das Ergebnis dem von Datei ▸ Exportieren entspricht. Es ist ein CLI-Werkzeug, kein Server.

## Die Kommandozeile ist dabei

Jede Installation bringt den Befehl `onyouoffice` mit, der mit denselben Engines spricht wie das Fenster: Die beiden können sich bei einer Datei also nicht widersprechen. Unter macOS und Windows liegt er im App-Bundle; `onyouoffice install-cli` legt ihn in Ihren `PATH`. Was er kann, steht in **Kommandozeile und Agenten**.
