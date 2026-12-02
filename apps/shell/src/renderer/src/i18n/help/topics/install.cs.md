# Instalace Onyou Office

Každá sestavení je zveřejněno na [stránce Releases](https://github.com/onyouoffice/onyouoffice/releases/latest). Všechna pocházejí z `main`; první vydání zatím nejsou pro macOS ani Windows digitálně podepsaná, proto první spuštění jednou potvrdíte (viz níže).

## Vyberte soubor pro svůj počítač

| Platforma                            | Požadavky                                             | Soubor                  |
| ------------------------------------ | ----------------------------------------------------- | ----------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)          |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)            |
| **Windows** — většina počítačů       | Windows 10+, Intel/AMD                                | instalátor `-x64.exe`   |
| **Windows** s architekturou Arm      | Windows 11 on Arm (Snapdragon X a podobné)            | instalátor `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 nebo novější)       | `.deb`                  |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                  |
| **Linux** — cokoliv jiného           | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`             |

Starší verze zůstávají na stránce Releases.

## V systému macOS

Otevřete soubor `.dmg` a přetáhněte **Onyou Office** do složky Aplikace. Aplikace zatím není notarizovaná, takže macOS první spuštění zablokuje: klikněte na aplikaci ve složce Aplikace pravým tlačítkem ▸ Otevřít, nebo otevřete Nastavení systému ▸ Soukromí a zabezpečení a zvolte „Přesto otevřít“. Stačí to udělat jednou.

## V systému Windows

Spusťte instalátor `.exe`. Umístí Onyou Office do nabídky Start a zaregistruje `.docx`, `.xlsx`, `.pptx`, `.pdf` a podobné, takže dvojklik na soubor jej otevře. Instalátor zatím není digitálně podepsaný, takže Microsoft Defender SmartScreen může zobrazit „Systém Windows ochránil váš počítač“: zvolte **Další informace** ▸ **Přesto spustit**.

## V systému Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — běží tam, kde je, bez žádného instalačního kroku:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Potřebuje běhové prostředí FUSE 2. Pokud jej nechcete instalovat, spusťte jej s `--appimage-extract-and-run` a izolovaný proces poběží z rozbalené složky.

## Sestavení, které právě běží

**Nastavení ▸ O aplikaci** je místo, kde aplikace oznamuje sestavení, které máte, kanál, kterého sleduje, a kde projekt sídlí. Jakmile se na tom kanálu objeví novější sestavení, stejný panel nabídne i aktualizaci; instalace přes Docker nikoli, protože ji nahrazuje nástroj, který ji tam nainstaloval.

![Nastavení ▸ O aplikaci — zobrazuje nainstalovanou verzi, kanál aktualizací, kterého aplikace sleduje, a odkaz na GitHub projektu](img/install.png)

## Ještě jedna cesta

Obalí zveřejněné artefakty místo toho, aby aplikaci znovu sestavovala, takže sleduje oficiální binární soubory.

- **Docker** — obraz pro dávkovou převod bez rozhraní (`packaging/docker`). Převede celý strom dokumentů Office, Markdown a HTML do PDF přes vlastní exportní kanál aplikace, takže výstup je stejný, jaký by dalo Soubor ▸ Exportovat. Je to nástroj CLI, ne server.

## Příkazová řádka je součástí

Každá instalace obsahuje příkaz `onyouoffice`, který mluví se stejnými enginy jako okno, takže se nikdy neshodnou v tom, jaký soubor je. V systémech macOS a Windows je uvnitř balíčku aplikace; `onyouoffice install-cli` jej umístí do vaší `PATH`. Co umí, se dozvíte v kapitole **Příkazová řádka a agenti**.
