# Installare Onyou Office

Ogni build viene pubblicato sulla [pagina Releases](https://github.com/onyouoffice/onyouoffice/releases/latest). Provengono tutti da `main`; le prime versioni non sono ancora firmate per macOS e Windows, quindi al primo avvio devi confermare una volta (vedi sotto).

## Scegli il file giusto per il tuo computer

| Piattaforma                           | Requisiti                                             | File                                    |
| ------------------------------------- | ----------------------------------------------------- | --------------------------------------- |
| **macOS** — Apple Silicon             | macOS 11+                                             | `.dmg` (arm64)                          |
| **macOS** — Intel                     | macOS 11+                                             | `.dmg` (x64)                            |
| **Windows** — la maggior parte dei PC | Windows 10+, Intel/AMD                                | programma di installazione `-x64.exe`   |
| **Windows** su Arm                    | Windows 11 on Arm (Snapdragon X e simili)             | programma di installazione `-arm64.exe` |
| **Linux** — Debian / Ubuntu           | x86_64, glibc 2.34+ (Ubuntu 22.04 o successivo)       | `.deb`                                  |
| **Linux** — Fedora / RHEL / openSUSE  | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                                  |
| **Linux** — qualsiasi altra cosa      | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`                             |

Le versioni più vecchie restano sulla pagina Releases.

## Su macOS

Apri il file `.dmg` e trascina **Onyou Office** in Applicazioni. L’app non è ancora notarizzata, quindi macOS blocca il primo avvio: fai clic destro sull’app in Applicazioni ▸ Apri, oppure apri Impostazioni di Sistema ▸ Privacy e sicurezza e scegli «Apri comunque». Basta farlo una volta.

## Su Windows

Esegui il programma di installazione `.exe`. Inserisce Onyou Office nel menu Start e registra `.docx`, `.xlsx`, `.pptx`, `.pdf` e simili, così un doppio clic su un file lo apre. Il programma di installazione non è ancora firmato, quindi Microsoft Defender SmartScreen può mostrare «Windows ha protetto il PC»: scegli **Ulteriori informazioni** ▸ **Esegui comunque**.

## Su Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — funziona da dove si trova, senza alcuna fase di installazione:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Richiede il runtime FUSE 2. Se preferisci non installarlo, avvialo con `--appimage-extract-and-run`: la sandbox funziona dalla directory estratta.

## La build che stai eseguendo

**Impostazioni ▸ Informazioni** è dove l'app riporta la build che hai, il canale che segue e dove vive il progetto. Quando una build più recente viene pubblicata su quel canale, lo stesso pannello offre l'aggiornamento; un'installazione Docker non lo fa, perché è quella che l'ha messa lì a sostituirla.

![Impostazioni ▸ Informazioni, con la versione installata, il canale di aggiornamento seguito dall'app e il link GitHub del progetto](img/install.png)

## Un'altra via

Avvolge gli artefatti pubblicati invece di ricompilare l'app, così resta allineata ai binari ufficiali.

- **Docker** — un'immagine headless per la conversione in blocco (`packaging/docker`). Converte un intero albero di documenti Office, Markdown e HTML in PDF attraverso la pipeline di esportazione dell'app, quindi l'output è quello che produrrebbe File ▸ Esporta. È un'utilità CLI, non un server.

## La riga di comando è inclusa

Ogni installazione include il comando `onyouoffice`, che comunica con gli stessi motori della finestra, così i due non si contraddicono mai su un file. Su macOS e Windows si trova dentro il bundle dell'app; `onyouoffice install-cli` lo mette sul tuo `PATH`. Vedi **Riga di comando e agenti** per scoprire cosa può fare.
