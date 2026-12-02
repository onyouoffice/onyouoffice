# Onyou Office のインストール

すべてのビルドは [Releases ページ](https://github.com/onyouoffice/onyouoffice/releases/latest) で公開されています。すべて `main` 由来です。最初のリリースはまだ macOS と Windows 向けのコード署名がないため、初回起動時に一度だけ確認が必要です（下記参照）。

## 自分のマシンに合わせてファイルを選ぶ

| プラットフォーム                     | 必要なもの                                             | ファイル                    |
| ------------------------------------ | ------------------------------------------------------ | --------------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                              | `.dmg` (arm64)              |
| **macOS** — Intel                    | macOS 11+                                              | `.dmg` (x64)                |
| **Windows** — ほとんどの PC          | Windows 10+、Intel/AMD                                 | `-x64.exe` インストーラー   |
| **Windows** on Arm                   | Arm 版の Windows 11（Snapdragon X など）               | `-arm64.exe` インストーラー |
| **Linux** — Debian / Ubuntu          | x86_64、glibc 2.34+（Ubuntu 22.04 以降）               | `.deb`                      |
| **Linux** — Fedora / RHEL / openSUSE | x86_64、glibc 2.34+（Fedora 35+、RHEL 9+、Leap 15.6+） | `.rpm`                      |
| **Linux** — それ以外                 | x86_64、glibc 2.34+、FUSE 2                            | `.AppImage`                 |

古いバージョンは Releases ページにそのまま残っています。

## macOS で

`.dmg` を開いて **Onyou Office** を Applications にドラッグします。アプリはまだ公証されていないため、macOS は初回起動をブロックします。Applications でアプリを右クリック ▸ 開く を選ぶか、システム設定 ▸ プライバシーとセキュリティ で「このまま開く」を選んでください。これは一度だけです。

## Windows で

`.exe` インストーラーを実行します。Onyou Office がスタートメニューに追加され、`.docx`、`.xlsx`、`.pptx`、`.pdf` などが登録されるので、ファイルをダブルクリックすれば開きます。インストーラーはまだコード署名されていないため、Microsoft Defender SmartScreen が「Windows によって PC が保護されました」と表示することがあります。**詳細情報** ▸ **実行** を選んでください。

## Linux で

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — インストールはなしで、そのまま動きます：

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

FUSE 2 ランタイムが必要です。インストールしたくない場合は `--appimage-extract-and-run` を付けて実行してください。展開されたディレクトリーからサンドボックスが動作します。

## いま動かしているビルド

**設定 ▸ 情報** は、アプリが使っているビルド、追随しているチャンネル、プロジェクトが置かれている場所をアプリが示す場所です。そのチャンネルに新しいビルドが公開されると、同じペインが更新を提案します。Docker でインストールした場合には提案しません。それを設置したツールが置き換えるものだからです。

![設定 ▸ 情報：インストール済みのバージョン、アプリが従う更新チャンネル、プロジェクトの GitHub リンク](img/install.png)

## もう 1 つの入手方法

アプリを再ビルドするのではなく、公開されている成果物を包むだけなので、公式のバイナリをそのまま追従します。

- **Docker** — ヘッドレスのバッチ変換用イメージ（`packaging/docker`）です。Office、Markdown、HTML の文書ツリー全体を、アプリ自身の書き出しパイプラインで PDF に変換するので、出力は ファイル ▸ 書き出し と同じものになります。サーバーではなく CLI ユーティリティです。

## コマンドラインも同梱されています

どのインストールにも `onyouoffice` コマンドが含まれ、ウィンドウと同じエンジンを動かします。同じファイルをどちらがどう扱うかが変わることがないので、意见が分かれることはありません。macOS と Windows ではアプリバンドルの中にあり、`onyouoffice install-cli` で `PATH` に追加できます。何ができるかは **コマンドラインとエージェント** を参照してください。
