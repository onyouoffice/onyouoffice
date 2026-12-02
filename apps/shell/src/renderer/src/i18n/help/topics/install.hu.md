# Az Onyou Office telepítése

Minden build elérhető a [Releases oldalon](https://github.com/onyouoffice/onyouoffice/releases/latest). Mindegyik a `main` ágból készül; az első kiadások macOS-en és Windowson még nincsenek digitálisan aláírva, ezért az első indítást egyszer jóvá kell hagynod (lásd lent).

## Válaszd ki a gépednek megfelelő fájlt

| Platform                             | Követelmények                                         | Fájl                  |
| ------------------------------------ | ----------------------------------------------------- | --------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)        |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)          |
| **Windows** — a legtöbb PC           | Windows 10+, Intel/AMD                                | `-x64.exe` telepítő   |
| **Windows** on Arm                   | Windows 11 on Arm (Snapdragon X és hasonlók)          | `-arm64.exe` telepítő |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 vagy újabb)         | `.deb`                |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                |
| **Linux** — minden más               | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`           |

A régebbi verziók is megmaradnak a Releases oldalon.

## macOS-en

Nyisd meg a `.dmg` fájlt, és húzd az **Onyou Office**-ot az Alkalmazások mappába. Az alkalmazás még nincs hitelesítve (notarizálva), ezért a macOS letiltja az első indítást: kattints jobb gombbal az alkalmazásra az Alkalmazások mappában ▸ Megnyitás, vagy nyisd meg a Rendszerbeállítások ▸ Adatvédelem és biztonság panelt, és válaszd a „Megnyitás mindenképp” gombot. Ezt csak egyszer kell megtenni.

## Windowson

Futtasd az `.exe` telepítőt. Felveszi az Onyou Office-ot a Start menübe, és társítja a `.docx`, `.xlsx`, `.pptx`, `.pdf` és hasonló fájltípusokat, így egy fájlra duplán kattintva megnyílik az Onyou Office-ban. A telepítő még nincs digitálisan aláírva, ezért a Microsoft Defender SmartScreen megjelenítheti „A Windows megvédte a számítógépet” üzenetet: válaszd a **További információ** ▸ **Futtatás mindenképp** lehetőséget.

## Linuxon

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — ott fut, ahol van, telepítési lépés nélkül:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Ehhez a FUSE 2 futtatókörnyezet szükséges. Ha nem szeretnéd telepíteni, indítsd a `--appimage-extract-and-run` kapcsolóval, és a sandbox a kicsomagolt mappából működik.

## A használt build

A **Beállítások ▸ Névjegy** panelen látod, melyik buildet használod, melyik csatornát követi az alkalmazás, és hol található a projekt. Ha ezen a csatornán újabb build jelenik meg, ugyanez a panel felajánlja a frissítést; Docker-telepítésnél ez nincs így, mert azt az az eszköz cseréli le, amellyel telepítetted.

![Beállítások ▸ Névjegy, amelyen látható a telepített verzió, az alkalmazás által követett frissítési csatorna és a projekt GitHub-hivatkozása](img/install.png)

## Egy további telepítési mód

A közzétett kiadási fájlokat csomagolja be ahelyett, hogy újraépítené az alkalmazást, így a hivatalos binárisokat követi.

- **Docker** — grafikus felület nélküli image kötegelt konvertáláshoz (`packaging/docker`). Office-, Markdown- és HTML-dokumentumok teljes könyvtárfáját alakítja PDF-fé az alkalmazás saját exportálási folyamatán keresztül, így a kimenet ugyanaz, mint amit a Fájl ▸ Exportálás adna. Ez egy CLI-segédprogram, nem szerver.

## A parancssor is jár hozzá

Minden telepítés tartalmaz egy `onyouoffice` parancsot, amely ugyanazokat a motorokat használja, mint az ablak, így a kettő soha nem kezeli eltérően ugyanazt a fájlt. macOS-en és Windowson ez az alkalmazáscsomagon belül található; az `onyouoffice install-cli` hozzáadja a `PATH`-hoz. A **Parancssor és ügynökök** című súgótémából megtudhatod, mire képes.
