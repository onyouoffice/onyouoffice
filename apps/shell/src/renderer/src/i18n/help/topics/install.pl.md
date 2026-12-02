# Instalacja Onyou Office

Każda kompilacja jest publikowana na [stronie Releases](https://github.com/onyouoffice/onyouoffice/releases/latest). Wszystkie pochodzą z `main`; pierwsze wydania nie są jeszcze podpisane cyfrowo dla macOS ani Windows, więc pierwsze uruchomienie trzeba raz potwierdzić (zobacz niżej).

## Wybierz plik dla swojego komputera

| Platforma                            | Wymagania                                             | Plik                    |
| ------------------------------------ | ----------------------------------------------------- | ----------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)          |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)            |
| **Windows** — większość komputerów   | Windows 10+, Intel/AMD                                | instalator `-x64.exe`   |
| **Windows** na Arm                   | Windows 11 on Arm (Snapdragon X i podobne)            | instalator `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 lub nowsze)         | `.deb`                  |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                  |
| **Linux** — wszystko inne            | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`             |

Starsze wersje pozostają na stronie Releases.

## W systemie macOS

Otwórz plik `.dmg` i przeciągnij **Onyou Office** do katalogu Aplikacje. Aplikacja nie jest jeszcze notaryzowana, więc macOS blokuje pierwsze uruchomienie: kliknij aplikację prawym przyciskiem w Aplikacjach ▸ Otwórz albo otwórz Ustawienia systemowe ▸ Prywatność i ochrona i wybierz „Otwórz mimo to”. Wystarczy zrobić to raz.

## W systemie Windows

Uruchom instalator `.exe`. Umieszcza Onyou Office w menu Start i rejestruje `.docx`, `.xlsx`, `.pptx`, `.pdf` i podobne, więc dwuklik na plik go otwiera. Instalator nie jest jeszcze podpisany cyfrowo, więc Microsoft Defender SmartScreen może wyświetlić „System Windows ochronił ten komputer”: wybierz **Więcej informacji** ▸ **Uruchom mimo to**.

## W systemie Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — działa tam, gdzie leży, bez żadnego etapu instalacji:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Wymaga środowiska uruchomieniowego FUSE 2. Jeśli wolisz go nie instalować, uruchom go z `--appimage-extract-and-run`, a sandbox zadziała z katalogu wypakowanego.

## Kompilacja, którą uruchamiasz

**Ustawienia ▸ O aplikacji** to miejsce, w którym aplikacja zgłasza posiadaną kompilację, kanał, za którym podąża, i to, gdzie mieszka projekt. Gdy na tym kanale pojawi się nowsza kompilacja, to samo okno zaproponuje aktualizację; instalacja przez Docker tego nie robi, bo zastępuje ją narzędzie, które ją tam umieściło.

![Ustawienia ▸ O aplikacji — zainstalowana wersja, kanał aktualizacji, za którym podąża aplikacja, oraz link do projektu na GitHubie](img/install.png)

## Jeszcze jedna droga

Opakowuje opublikowane artefakty zamiast przebudowywać aplikację, więc pozostaje zgodna z oficjalnymi plikami binarnymi.

- **Docker** — obraz headless do konwersji wsadowej (`packaging/docker`). Konwertuje całe drzewo dokumentów Office, Markdown i HTML do PDF przez własny potok eksportu aplikacji, więc wynik jest taki sam jak po Plik ▸ Eksportuj. To narzędzie CLI, a nie serwer.

## Wiersz poleceń jest w zestawie

Każda instalacja zawiera polecenie `onyouoffice`, które komunikuje się z tymi samymi silnikami co okno, więc nigdy nie rozbieżą się w ocenie pliku. W systemach macOS i Windows znajduje się w pakiecie aplikacji; `onyouoffice install-cli` umieszcza je w `PATH`. Co potrafi, dowiesz się w rozdziale **Wiersz poleceń i agenci**.
