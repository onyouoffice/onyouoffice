# Onyou Office'i yükleme

Her derleme [Sürümler sayfasında](https://github.com/onyouoffice/onyouoffice/releases/latest) yayımlanır. Hepsi `main` dalından gelir; ilk sürümler macOS ve Windows için henüz kod imzalı değildir, bu yüzden ilk açılışı bir kez onaylamanız gerekir (aşağıya bakın).

## Makineniz için doğru dosyayı seçin

| Platform                             | Gereksinimler                                         | Dosya                    |
| ------------------------------------ | ----------------------------------------------------- | ------------------------ |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)           |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)             |
| **Windows** — çoğu PC                | Windows 10+, Intel/AMD                                | `-x64.exe` yükleyicisi   |
| Arm üzerinde **Windows**             | Arm üzerinde Windows 11 (Snapdragon X ve benzerleri)  | `-arm64.exe` yükleyicisi |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 veya daha yeni)     | `.deb`                   |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                   |
| **Linux** — diğerleri                | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`              |

Eski sürümler Sürümler sayfasında kalmaya devam eder.

## macOS'te

`.dmg` dosyasını açın ve **Onyou Office**'i Uygulamalar klasörüne sürükleyin. Uygulama henüz noter onaylı (notarized) değildir, bu yüzden macOS ilk açılışı engeller: Uygulamalar'da uygulamaya sağ tıklayıp ▸ Aç'ı seçin ya da Sistem Ayarları ▸ Gizlilik ve Güvenlik'i açıp "Yine de Aç"ı seçin. Bunu yalnızca bir kez yaparsınız.

## Windows'ta

`.exe` yükleyicisini çalıştırın. Onyou Office'i Başlat menüsüne ekler ve `.docx`, `.xlsx`, `.pptx`, `.pdf` ve benzeri uzantıları kaydeder; böylece bir dosyaya çift tıklamak onu açar. Yükleyici henüz kod imzalı değildir, bu yüzden Microsoft Defender SmartScreen "Windows bilgisayarınızı korudu" uyarısı gösterebilir: **Ek bilgi** ▸ **Yine de çalıştır**'ı seçin.

## Linux'ta

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — bulunduğu yerden, yükleme adımı olmadan çalışır:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

FUSE 2 çalışma zamanına ihtiyaç duyar. Onu yüklemek istemiyorsanız `--appimage-extract-and-run` ile çalıştırın; korumalı alan, çıkarılan dizinden çalışır.

## Çalıştırdığınız derleme

**Ayarlar ▸ Hakkında**, uygulamanın sahip olduğunuz derlemeyi, izlediği kanalı ve projenin nerede bulunduğunu bildirdiği yerdir. O kanalda daha yeni bir derleme yayımlandığında aynı bölme güncellemeyi sunar; Docker kurulumu sunmaz, çünkü onu yerleştiren araç tarafından değiştirilir.

![Ayarlar ▸ Hakkında: yüklü sürüm, uygulamanın izlediği güncelleme kanalı ve projenin GitHub bağlantısı](img/install.png)

## Bir yol daha

Uygulamayı yeniden derlemek yerine yayımlanmış yapıtları sarmalar; dolayısıyla resmi ikili dosyaları izler.

- **Docker** — başsız bir toplu dönüştürme görüntüsü (`packaging/docker`). Office, Markdown ve HTML belgelerinden oluşan koca bir ağacı uygulamanın kendi dışa aktarma hattından geçirerek PDF'ye dönüştürür; dolayısıyla çıktı, Dosya ▸ Dışa Aktar'ın üreteceğiyle aynıdır. Bir CLI aracıdır, sunucu değildir.

## Komut satırı da birlikte gelir

Her kurulum, pencerenin konuştuğu motorlarla aynı motorlarla konuşan bir `onyouoffice` komutuyla gelir; böylece ikisi bir dosya hakkında asla anlaşmazlığa düşmez. macOS ve Windows'ta uygulama paketinin içindedir; `onyouoffice install-cli` onu `PATH` değişkeninize ekler. Neler yapabildiği için **Komut satırı ve aracılar** bölümüne bakın.
