# Releasing Onyou Office

Direct-download installers are published as GitHub Release assets of
[onyouoffice/onyouoffice](https://github.com/onyouoffice/onyouoffice/releases),
each release with a `SHA256SUMS` file. Do not commit installers or keep them
in the repository.

The [release workflow](../.github/workflows/release.yml) builds every
platform on GitHub Actions and creates a **draft** release. A maintainer
reviews the draft and publishes it. The in-app updater reads only published
releases, so nothing reaches users before that step.

## Microsoft Store (Windows x64)

The Store package has a separate build path. Run it on Windows x64 with the
Windows SDK, the normal Windows build dependencies and a clean checkout.
The GitHub release workflow continues to build NSIS installers.

- Run `npm run dist:store -- --preview` for a local packaging check. The
  preview has a separate identity and cannot be submitted as the product.
- For submission, supply `STORE_IDENTITY_NAME`, `STORE_PUBLISHER` and
  `STORE_PUBLISHER_DISPLAY_NAME` from Partner Center's product identity page
  in the build environment. Run `npm run dist:store` without the preview flag.
- Set `STORE_OUTPUT_DIR` to an empty temporary directory. The default is
  `apps/shell/release/store`. The build checks the package with MakeAppx,
  unpacks it and compares the manifest, executable and application archive.
  It never submits the package or signs it for sideloading.

The package version adds one to the app's major version and reserves the
fourth component for Microsoft. App version 0.9.5 maps to 1.9.5.0.
Keep this mapping across releases. The Store manages updates for packaged
installations. Check file activation, saving, native helpers and the Store
update link on a Windows desktop before submission. Review the full-trust
capability declaration in Partner Center. Keep MSIX files out of GitHub
release feeds.

## Signing and updates

The default workflow builds an ad hoc signed macOS app without notarization,
an unsigned Windows NSIS installer and unsigned Linux packages. For a local
macOS release, `ONYOU_MAC_SIGN=1` with the required credentials selects
Developer ID signing, the hardened runtime and notarization. Check the actual
artifacts before describing their signing status in the release notes.

With automatic checks and silent installation enabled, the app handles
background updates according to the installed package.

| Installation                   | Update behavior                                                     |
| ------------------------------ | ------------------------------------------------------------------- |
| macOS with compatible signing  | Stage the update, wait for native verification and install on quit. |
| macOS with an ad hoc signature | Offer a manual download on Home and in Settings → About.            |
| Windows NSIS or Linux AppImage | Download in the background and install on quit.                     |
| Windows Store                  | Let the Store manage updates.                                       |
| Linux deb                      | Ask before installation, which can require elevated privileges.     |
| Linux rpm                      | Use the system package manager.                                     |

An explicit update check still shows a result. Test both automatic checks
and manual checks before publishing. Verify that an open document stays
in focus and a download cannot restart the app without the user's request.

## What a release contains

For version `X.Y.Z`:

| File                                                       | Purpose                                      |
| ---------------------------------------------------------- | -------------------------------------------- |
| `OnyouOffice-X.Y.Z-arm64.dmg`, `OnyouOffice-X.Y.Z-x64.dmg` | macOS installers (Apple silicon, Intel)      |
| `OnyouOffice-X.Y.Z-arm64-mac.zip`, `…-x64-mac.zip`         | macOS update packages                        |
| `OnyouOffice-Setup-X.Y.Z-x64.exe`                          | Windows installer                            |
| `OnyouOffice-X.Y.Z.AppImage`                               | Linux, any distribution                      |
| `onyouoffice_X.Y.Z_amd64.deb`                              | Debian and Ubuntu                            |
| `onyouoffice-X.Y.Z.x86_64.rpm`                             | Fedora, RHEL and openSUSE                    |
| `*.blockmap`                                               | Differential update data                     |
| `latest.yml`, `latest-mac.yml`, `latest-linux.yml`         | Update feeds read by the in-app updater      |
| `SHA256SUMS`                                               | SHA-256 checksums of every file listed above |

The Intel macOS files are on by default. The `mac_x64` input of a manual run
can turn them off.

## 1. Check the version

`apps/shell/package.json` is the version of the app, its installers and the
release tag. The workflow fails when a pushed tag does not equal `v` plus that
version.

```sh
node -p 'require("./apps/shell/package.json").version'   # expect X.Y.Z
grep -n '"version"' package.json apps/*/package.json packages/cli/package.json
```

The other workspace packages keep their own versions. The command line
reports the app version (`onyouoffice --version`), because the packaging step
rebuilds its bundle with the app version. The installers also ship
`packages/cli/package.json`, whose own version is what Settings shows for the
command line; decide before each release whether it should change.

## 2. Review screenshots, guides and release notes

Start with the release build and sample files. Compare the Home, chat and editor
screens with the README gallery. Follow the [English demo guide](DEMO.md)
from a clean directory. Check the duration of the MP4 and animated WebP
against the guide and confirm that both show the live session timings.
Open the sample archive and review the original and revised guide, workbook
and slides. Compare the blank checklist with the filled copy.
In the revised workbook, change Items D2 from 1 to 2 and check that Summary B3
rises from $1,950 to $2,570. Restore the quantity and confirm the original total.
Check the file metadata and verify the saved results in the editors. Review visible names, paths
and contact details before adding footage. Check the website screenshots and
share cards against the same build.

Update the English README and its translations together. Write the English
summary and Korean translation in [RELEASE-NOTES.md](RELEASE-NOTES.md), with
links to the English demo guide at the release tag and installation guidance.
The first draft uses those notes. A rerun preserves edits to an existing draft.

After reviewing the assets, run `npm run release:check -- --record` and inspect
the version, languages and media hashes in `docs/assets/readme/release.json`.
The tag workflow runs `npm run release:check` without recording. It checks the
notes, local links, screenshot order, language navigation and file hashes.
It cannot judge translation accuracy or whether the images show current UI.

`CHANGES.md` is not a changelog. It lists the files modified from the upstream
project, as the Apache License requires. Update it when a release modifies
another upstream file.

`LICENSE` is the AGPL-3.0 text and `third-party/licenses/LICENSE-APACHE` is the upstream Apache-2.0
text (see `LICENSING.md`). When a GenOffice update changes the upstream
`LICENSE`, apply that change to `third-party/licenses/LICENSE-APACHE` and keep `LICENSE` as the
AGPL-3.0 text. Check that the upstream `LICENSE` and `third-party/licenses/LICENSE-APACHE` match
after every update.

## 3. Run the checks locally

The release workflow builds and packages but does not run the test suite.
Run the checks on a workstation before tagging:

```sh
npm ci
npm run release:check
npm run lint
npm run typecheck
npm test
```

Optionally, build the current platform locally first (section 8).

## 4. Dry run (optional)

Start the workflow by hand on the release branch with `dry_run` on (the
default). It builds every platform and attaches the files and `SHA256SUMS`
to the run as artifacts without touching any release:

```sh
gh workflow run release.yml --repo onyouoffice/onyouoffice --ref <branch> -f dry_run=true
```

A manual run with `dry_run` off must be started on the release tag itself
(`--ref vX.Y.Z`); the workflow refuses to create a release from a branch.
GitHub offers manual runs only for workflows present on the default branch.

## 5. Tag and push

Create an annotated tag on the exact commit to release, and push only that
tag ref:

```sh
git tag -a vX.Y.Z -m "Onyou Office X.Y.Z" <commit>
git push <remote> refs/tags/vX.Y.Z:refs/tags/vX.Y.Z
```

Push with the maintainers' GitHub App token and always name the ref
explicitly. Never use `--tags`, `--all` or `--mirror`. The tag push starts the
workflow, which ends with a draft release named `Onyou Office X.Y.Z`.

If a job fails, fix the cause and re-run the workflow. A re-run replaces the
files of a draft. A published release is never replaced. Publish a new patch
version instead.

## 6. Review the draft and publish

1. Check the asset list against the table above.
2. Download the assets to a temporary directory outside the repository and
   check them:

   ```sh
   tmp="$(mktemp -d)"
   gh release download vX.Y.Z --repo onyouoffice/onyouoffice --dir "$tmp"
   node tools/release/verify.mjs "$tmp" --version X.Y.Z --all-feeds
   ```

   The script checks every `SHA256SUMS` line, that every release file is
   listed, and that each update feed names files that exist with the recorded
   size and SHA-512.

3. Install and open the app on each platform you can reach (section 7).
4. Edit the notes, then publish:

   ```sh
   gh release edit vX.Y.Z --repo onyouoffice/onyouoffice --draft=false --latest
   ```

5. Delete the temporary directory: `rm -rf "$tmp"`.

## 7. Notes for users

### Verify a download

Download `SHA256SUMS` from the same release, put it next to the installer
and run:

```sh
# macOS
shasum -a 256 -c SHA256SUMS --ignore-missing
# Linux
sha256sum -c SHA256SUMS --ignore-missing
```

```powershell
# Windows (PowerShell): compare the output with the line in SHA256SUMS
Get-FileHash .\OnyouOffice-Setup-X.Y.Z-x64.exe -Algorithm SHA256
```

### Install on macOS

These steps apply to the ad hoc build if macOS blocks the first launch.

1. Open the dmg and drag Onyou Office to Applications.
2. Open the app. When macOS says it cannot verify the app, choose **Done**.
3. Open **System Settings → Privacy & Security**, scroll to **Security**, and
   choose **Open Anyway** next to the message about Onyou Office. Confirm with
   your password.

Alternatively, if you have checked the download against `SHA256SUMS`, remove
the quarantine flag in Terminal:

```sh
xattr -dr com.apple.quarantine /Applications/OnyouOffice.app
```

For an ad hoc build, open the update offer on Home or in **Settings → About**
and download the new dmg. Install it when you finish working.

### Install on Windows

The installer is not code signed, so Microsoft Defender SmartScreen may show
**Windows protected your PC**. Choose **More info**, check that the file name
is the one you downloaded, then choose **Run anyway**. With the default settings, subsequent updates download in
the background and install when you quit the app.

### Install on Linux

- AppImage: `chmod +x OnyouOffice-X.Y.Z.AppImage` and run it.
- deb: `sudo apt install ./onyouoffice_X.Y.Z_amd64.deb`
- rpm: `sudo dnf install ./onyouoffice-X.Y.Z.x86_64.rpm`

## 8. Local builds

`tools/release/build-local.mjs` builds the current operating system the same
way as the workflow, into a directory outside the repository:

```sh
node tools/release/build-local.mjs              # installers, feed, SHA256SUMS
node tools/release/build-local.mjs --mac-x64    # macOS: also the Intel build
node tools/release/build-local.mjs --dir        # unpacked app only, for a quick check
node tools/release/build-local.mjs --out /path/outside/the/repo
```

It drops signing variables from the environment, so a certificate in the
local keychain cannot sign the build. It prints the output directory and runs
`tools/release/verify.mjs` on it. A local build has only its own platform's
update feed. Use it to check a platform or to replace a failed CI job's files
in a draft:

```sh
gh release upload vX.Y.Z <files> --clobber --repo onyouoffice/onyouoffice
```

After uploading local files to a draft, regenerate `SHA256SUMS` from the
complete set of assets: download all assets to a temporary directory, run
`sha256sum` (or `shasum -a 256`) over every file except `SHA256SUMS`, sorted
by name, then upload the result with `--clobber` and run the verification in
section 6. Delete the local output directory afterwards.

Crash reports need the Sentry DSN at build time. Set `ONYOU_SENTRY_DSN` in
the environment for a local build, and as a repository secret of the same
name for the workflow. Without it the build has no crash-report switch and
sends nothing; `build-local.mjs` prints a warning.

Build requirements: Node.js 22, the Rust stable toolchain (plus the
`x86_64-apple-darwin` and `aarch64-apple-darwin` targets for `--mac-x64`),
Xcode command line tools on macOS, and `rpm` on Linux for the rpm package.
