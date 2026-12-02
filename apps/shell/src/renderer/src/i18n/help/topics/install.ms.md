# Pemasangan Onyou Office

Setiap keluaran diterbitkan pada [halaman Keluaran](https://github.com/onyouoffice/onyouoffice/releases/latest). Semuanya datang daripada `main`; keluaran pertama belum ditandatangani kod untuk macOS atau Windows, jadi anda perlu mengesahkan pelancaran pertama sekali (lihat di bawah).

## Memilih fail untuk mesin anda

| Platform                             | Keperluan                                             | Fail                  |
| ------------------------------------ | ----------------------------------------------------- | --------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)        |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)          |
| **Windows** — kebanyakan PC          | Windows 10+, Intel/AMD                                | pemasang `-x64.exe`   |
| **Windows** pada Arm                 | Windows 11 pada Arm (Snapdragon X dan yang serupa)    | pemasang `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 atau lebih baharu)  | `.deb`                |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                |
| **Linux** — apa-apa yang lain        | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`           |

Versi lama kekal pada halaman Keluaran.

## Pada macOS

Buka `.dmg` itu dan seret **Onyou Office** ke dalam Applications. Aplikasi ini belum dinotarikan, jadi macOS menyekat pelancaran pertama: klik kanan aplikasi dalam Applications ▸ Buka, atau buka Seting Sistem ▸ Privasi & Keselamatan dan pilih Buka Juga. Ini hanya perlu dilakukan sekali.

## Pada Windows

Jalankan pemasang `.exe`. Ia meletakkan Onyou Office dalam menu Start dan mendaftarkan `.docx`, `.xlsx`, `.pptx`, `.pdf` dan yang lain supaya mengklik dua kali pada fail membukanya. Pemasang belum ditandatangani kod, jadi Microsoft Defender SmartScreen mungkin memaparkan "Windows protected your PC": pilih **Maklumat lanjut** ▸ **Jalankan juga**.

## Pada Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — ia berjalan di tempat ia berada, tanpa langkah pemasangan:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Ia memerlukan masa larian FUSE 2. Jika anda lebih suka tidak memasangnya, jalankannya dengan `--appimage-extract-and-run` dan sandbox itu berfungsi daripada direktori yang diekstrak.

## Keluaran yang anda jalankan

**Tetapan ▸ Perihal** ialah tempat aplikasi melaporkan keluaran yang anda ada, saluran yang diikutinya dan di mana projek itu terletak. Apabila keluaran yang lebih baharu diterbitkan pada saluran itu, panel yang sama menawarkan kemas kini; pemasangan Docker tidak, kerana ia digantikan oleh alat yang meletakkannya di situ.

![Tetapan ▸ Perihal, menunjukkan versi yang dipasang, saluran kemas kini yang diikuti aplikasi dan pautan GitHub projek](img/install.png)

## Satu laluan lagi

Laluan ini membalut artifak yang diterbitkan, bukan membina semula aplikasi, jadi ia mengikut binari rasmi.

- **Docker** — imej penukaran pukal tanpa antara muka (`packaging/docker`). Ia menukar keseluruhan pokok dokumen Office, Markdown dan HTML kepada PDF melalui saluran eksport aplikasi itu sendiri, jadi hasilnya sama seperti yang akan dihasilkan oleh Fail ▸ Eksport. Ia utiliti CLI, bukan pelayan.

## Baris arahan yang disertakan

Setiap pemasangan meliputi satu perintah `onyouoffice` yang bercakap dengan enjin yang sama seperti yang digunakan oleh tetingkap itu, jadi kedua-duanya tidak pernah berselisih tentang sesuatu fail. Pada macOS dan Windows ia berada dalam bungkus aplikasi; `onyouoffice install-cli` meletakkannya pada `PATH` anda. Lihat **Baris arahan dan ejen** untuk apa yang boleh ia lakukan.
