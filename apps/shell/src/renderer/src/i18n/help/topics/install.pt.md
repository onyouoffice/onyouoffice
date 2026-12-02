# Instalar o Onyou Office

Todas as versões são publicadas na [página de lançamentos](https://github.com/onyouoffice/onyouoffice/releases/latest). Todas vêm de `main`; as primeiras versões ainda não têm assinatura de código para macOS nem Windows, por isso você confirma a primeira abertura uma vez (veja abaixo).

## Escolher o arquivo para a sua máquina

| Plataforma                           | Requisitos                                            | Arquivo                 |
| ------------------------------------ | ----------------------------------------------------- | ----------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)          |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)            |
| **Windows** — a maioria dos PC       | Windows 10+, Intel/AMD                                | instalador `-x64.exe`   |
| **Windows** em Arm                   | Windows 11 em Arm (Snapdragon X e semelhantes)        | instalador `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 ou mais recente)    | `.deb`                  |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                  |
| **Linux** — qualquer outra           | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`             |

As versões mais antigas permanecem na página de lançamentos.

## No macOS

Abra o `.dmg` e arraste o **Onyou Office** para Aplicativos. O app ainda não é notarizado, por isso o macOS bloqueia a primeira abertura: clique com o botão direito no app em Aplicativos ▸ Abrir, ou abra Ajustes do Sistema ▸ Privacidade e Segurança e escolha "Abrir Mesmo Assim". Só é preciso fazer isso uma vez.

## No Windows

Execute o instalador `.exe`. Ele coloca o Onyou Office no menu Iniciar e registra `.docx`, `.xlsx`, `.pptx`, `.pdf` e afins, para que um clique duplo em um arquivo o abra. O instalador ainda não tem assinatura de código, por isso o Microsoft Defender SmartScreen pode mostrar "O Windows protegeu o computador": escolha **Mais informações** ▸ **Executar assim mesmo**.

## No Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — corre de onde está, sem passo de instalação:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Precisa do runtime FUSE 2. Se preferir não o instalar, execute-o com `--appimage-extract-and-run` e a sandbox funciona a partir do diretório extraído.

## A versão que você está executando

**Configurações ▸ Sobre** é onde o aplicativo comunica a versão que tem, o canal que segue e onde vive o projeto. Quando é publicada uma versão mais recente nesse canal, o mesmo painel oferece a atualização; uma instalação por Docker não o faz, porque é substituída pela ferramenta que a lá colocou.

![Configurações ▸ Sobre, a mostrar a versão instalada, o canal de atualização que o aplicativo segue e a ligação GitHub do projeto](img/install.png)

## Mais uma via

Embrulha os artefatos publicados em vez de recompilar o aplicativo, por isso segue os binários oficiais.

- **Docker** — uma imagem de conversão em lote sem interface (`packaging/docker`). Converte uma árvore inteira de documentos Office, Markdown e HTML para PDF através da própria cadeia de exportação do aplicativo, por isso o resultado é exatamente o que Arquivo ▸ Exportar produziria. É um utilitário CLI, não um servidor.

## A linha de comandos vem de brinde

Todas as instalações incluem um comando `onyouoffice` que fala com os mesmos motores que a janela usa, por isso os dois nunca discordam sobre um arquivo. Em macOS e Windows está dentro do pacote do aplicativo; e `onyouoffice install-cli` coloca-o no seu `PATH`. Consulte **Linha de comandos e agentes** para saber o que ele sabe fazer.
