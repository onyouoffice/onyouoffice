# Onyou Office installeren

Elke build staat op de [Releases-pagina](https://github.com/onyouoffice/onyouoffice/releases/latest). Ze komen allemaal uit `main`; de eerste versies zijn nog niet ondertekend voor macOS en Windows, dus je bevestigt de eerste start één keer (zie hieronder).

## Kies het bestand voor je computer

| Platform                             | Vereisten                                             | Bestand                   |
| ------------------------------------ | ----------------------------------------------------- | ------------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)            |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)              |
| **Windows** — de meeste pc's         | Windows 10+, Intel/AMD                                | installateur `-x64.exe`   |
| **Windows** op Arm                   | Windows 11 on Arm (Snapdragon X en vergelijkbaar)     | installateur `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 of nieuwer)         | `.deb`                    |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                    |
| **Linux** — al het andere            | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`               |

Oudere versies blijven op de Releases-pagina staan.

## Op macOS

Open het `.dmg` en sleep **Onyou Office** naar Programma's. De app is nog niet genotariseerd, dus macOS blokkeert de eerste start: klik met de rechtermuisknop op de app in Programma's ▸ Open, of open Systeeminstellingen ▸ Privacy en beveiliging en kies 'Open toch'. Dit hoeft maar één keer.

## Op Windows

Voer de installateur `.exe` uit. Die zet Onyou Office in het Startmenu en registreert `.docx`, `.xlsx`, `.pptx`, `.pdf` en soortgelijke, zodat een dubbelklik op een bestand het opent. Het installatieprogramma is nog niet ondertekend, dus Microsoft Defender SmartScreen kan 'Uw pc is beveiligd door Windows' tonen: kies **Meer informatie** ▸ **Toch uitvoeren**.

## Op Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — draait waar het staat, zonder installatiestap:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Het heeft de FUSE 2-runtime nodig. Wil je die niet installeren, start het dan met `--appimage-extract-and-run`; de sandbox werkt vanuit de uitgepakte map.

## De build die je draait

**Instellingen ▸ Over** is waar de app meldt welke build je hebt, welk kanaal hij volgt en waar het project woont. Zodra er een nieuwere build op dat kanaal verschijnt, biedt hetzelfde paneel die update aan; een Docker-installatie doet dat niet, omdat die wordt vervangen door het gereedschap dat haar daar heeft geplaatst.

![Instellingen ▸ Over, met de geïnstalleerde versie, het updatekanaal dat de app volgt en de GitHub-link van het project](img/install.png)

## Nog één route

Deze route verpakt de gepubliceerde artefacten in plaats van de app opnieuw te bouwen en volgt dus de officiële binaire bestanden.

- **Docker** — een headless image voor batchconversie (`packaging/docker`). Het zet een hele boom aan Office-, Markdown- en HTML-documenten om naar PDF via de eigen exportpijplijn van de app, dus de uitvoer is wat Bestand ▸ Exporteren zou geven. Het is een CLI-hulpmiddel, geen server.

## De opdrachtregel zit erbij

Elke installatie bevat een `onyouoffice`-commando dat met dezelfde engines praat als het venster, zodat de twee nooit over een bestand het oneens zijn. Op macOS en Windows zit het in de app-bundel; `onyouoffice install-cli` zet het in je `PATH`. Wat het kan doen, lees je in **Opdrachtregel en agents**.
