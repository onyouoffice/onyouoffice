# Installer Onyou Office

Chaque build est publié sur la [page Releases](https://github.com/onyouoffice/onyouoffice/releases/latest). Tous proviennent de `main` ; les premières versions ne sont pas encore signées pour macOS ni Windows : vous confirmez donc le premier lancement une fois (voir ci-dessous).

## Choisir le fichier pour votre machine

| Plateforme                           | Prérequis                                             | Fichier                   |
| ------------------------------------ | ----------------------------------------------------- | ------------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)            |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)              |
| **Windows** — la plupart des PC      | Windows 10+, Intel/AMD                                | installateur `-x64.exe`   |
| **Windows** sur Arm                  | Windows 11 sur Arm (Snapdragon X et similaires)       | installateur `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 ou plus récent)     | `.deb`                    |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                    |
| **Linux** — tout le reste            | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`               |

Les versions antérieures restent sur la page Releases.

## Sous macOS

Ouvrez le `.dmg` et faites glisser **Onyou Office** dans Applications. L’app n’est pas encore notariée, donc macOS bloque le premier lancement : faites un clic droit sur l’app dans Applications ▸ Ouvrir, ou ouvrez Réglages Système ▸ Confidentialité et sécurité et choisissez « Ouvrir quand même ». Une seule fois suffit.

## Sous Windows

Lancez l’installeur `.exe`. Il place Onyou Office dans le menu Démarrer et enregistre `.docx`, `.xlsx`, `.pptx`, `.pdf` et formats voisins, si bien qu’un double-clic sur un fichier l’ouvre. L’installeur n’est pas encore signé, donc Microsoft Defender SmartScreen peut afficher « Windows a protégé votre ordinateur » : choisissez **Informations complémentaires** ▸ **Exécuter quand même**.

## Sous Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — s’exécute sur place, sans étape d’installation :

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

Il lui faut l’environnement d’exécution FUSE 2. Si vous préférez ne pas l’installer, lancez-le avec `--appimage-extract-and-run` : le bac à sable fonctionne alors depuis le répertoire extrait.

## Le build que vous exécutez

**Paramètres ▸ À propos** est l'endroit où l'application indique le build que vous avez, le canal qu'elle suit et où se trouve le projet. Lorsqu'un build plus récent est publié sur ce canal, le même volet propose la mise à jour ; une installation Docker ne le fait pas, car elle est remplacée par l'outil qui l'a mise là.

![Paramètres ▸ À propos, avec la version installée, le canal de mise à jour suivi par l'application et le lien GitHub du projet](img/install.png)

## Une autre voie

Elle encapsule les artefacts publiés au lieu de reconstruire l’application : elle suit donc les binaires officiels.

- **Docker** — une image de conversion par lots sans interface (`packaging/docker`). Elle convertit un arbre entier de documents Office, Markdown et HTML en PDF via la chaîne d’export de l’application : le résultat est donc celui de Fichier ▸ Exporter. C’est un utilitaire CLI, pas un serveur.

## La ligne de commande est incluse

Chaque installation livre une commande `onyouoffice` qui parle aux mêmes moteurs que la fenêtre : les deux ne peuvent donc pas se contredire sur un fichier. Sous macOS et Windows, elle se trouve dans le bundle de l’application ; `onyouoffice install-cli` la met sur votre `PATH`. Pour ce qu’elle sait faire, voir **Ligne de commande et agents**.
