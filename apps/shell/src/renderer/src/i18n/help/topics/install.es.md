# Instalar Onyou Office

Cada versión publicada está en la [página de versiones](https://github.com/onyouoffice/onyouoffice/releases/latest). Todas salen de `main`; las primeras versiones aún no están firmadas para macOS ni Windows, así que debe confirmar el primer inicio una vez (vea más abajo).

## Elija el archivo para su equipo

| Plataforma                           | Requisitos                                            | Archivo                 |
| ------------------------------------ | ----------------------------------------------------- | ----------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)          |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)            |
| **Windows** — la mayoría de los PC   | Windows 10+, Intel/AMD                                | instalador `-x64.exe`   |
| **Windows** en Arm                   | Windows 11 en Arm (Snapdragon X y similares)          | instalador `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 o posterior)        | `.deb`                  |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                  |
| **Linux** — cualquier otro           | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`             |

Las versiones anteriores siguen en la página de versiones.

## En macOS

Abra el `.dmg` y arrastre **Onyou Office** a Aplicaciones. La app aún no está notarizada, así que macOS bloquea el primer inicio: haga clic derecho en la app en Aplicaciones ▸ Abrir, o abra Ajustes del Sistema ▸ Privacidad y seguridad y elija «Abrir igualmente». Solo hace falta una vez.

## En Windows

Ejecute el instalador `.exe`. Coloca Onyou Office en el menú Inicio y registra `.docx`, `.xlsx`, `.pptx`, `.pdf` y formatos similares como aplicaciones predeterminadas, de modo que al hacer doble clic en un archivo este se abra en Onyou Office. El instalador aún no está firmado, así que Microsoft Defender SmartScreen puede mostrar «Windows protegió su PC»: elija **Más información** ▸ **Ejecutar de todas formas**.

## En Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — se ejecuta donde esté, sin ningún paso de instalación:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Necesita el entorno de ejecución de FUSE 2. Si prefiere no instalarlo, ejecútelo con `--appimage-extract-and-run` y el sandbox funcionará desde el directorio extraído.

## La compilación que está ejecutando

**Configuración ▸ Acerca de** es donde la aplicación informa de la compilación que tiene, del canal que sigue y de dónde vive el proyecto. Cuando se publica una compilación más reciente en ese canal, el mismo panel ofrece la actualización; una instalación de Docker no lo hace, porque la reemplaza la herramienta que la puso ahí.

![Configuración ▸ Acerca de, con la versión instalada, el canal de actualización que sigue la aplicación y el enlace de GitHub del proyecto](img/install.png)

## Una ruta más

Envuelve los artefactos publicados en lugar de recompilar la aplicación, así que va a juego con los binarios oficiales.

- **Docker** — una imagen de conversión por lotes sin interfaz (`packaging/docker`). Convierte un árbol entero de documentos de Office, Markdown y HTML a PDF mediante la propia canalización de exportación de la aplicación, así que la salida es la misma que produciría Archivo ▸ Exportar. Es una utilidad de línea de comandos, no un servidor.

## La línea de comandos viene incluida

Cada instalación trae un comando `onyouoffice` que habla con los mismos motores que la ventana, de modo que ambos nunca discrepan sobre un archivo. En macOS y Windows está dentro del paquete de la aplicación; `onyouoffice install-cli` lo pone en su `PATH`. Vea **Línea de comandos y agentes** para saber qué puede hacer.
