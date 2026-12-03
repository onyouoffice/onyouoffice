# Desktop packaging

## Build a signed macOS release

Build from the same commit used for the GitHub release draft. The version
argument must match `apps/shell/package.json`. The build also checks the
effective Electron Builder app version and metadata before packaging.

Use a macOS host with Xcode, the Node version from `.nvmrc`, and both Rust
targets (`aarch64-apple-darwin` and `x86_64-apple-darwin`). The command below
builds both macOS architectures to match the default GitHub draft. Omit
`GENOFFICE_MAC_X64=1` for a release that ships only Apple silicon.

Locally, install the release team's Developer ID Application certificate and
private key in the keychain. Set `APPLE_TEAM_ID` to the expected team and
`APPLE_KEYCHAIN_PROFILE` to the profile created with
`xcrun notarytool store-credentials`. Set `APPLE_KEYCHAIN` when the profile is
stored in a custom keychain.

A private CI runner can instead import a PKCS#12 with `CSC_LINK` and
`CSC_KEY_PASSWORD`. Set `APPLE_TEAM_ID` and use a profile, an Apple ID
(`APPLE_ID` and `APPLE_APP_SPECIFIC_PASSWORD`), or an App Store Connect
team API key (`APPLE_API_KEY` pointing to a temporary `.p8` file,
`APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`). Remove the temporary key file
after the run.

```sh
npm ci
RELEASE_VERSION="$(node -p 'require("./apps/shell/package.json").version')"
SIGNED_MAC_DIR="$(mktemp -d)"
BUILD_DIR="$SIGNED_MAC_DIR" GENOFFICE_MAC_X64=1 npm run dist:mac:release -- "$RELEASE_VERSION"
```

The command enables Developer ID signing, hardened runtime and notarization,
then verifies the app's signature and stapled ticket before packaging. It
verifies, notarizes and staples each signed DMG. The ZIP contains the stapled
app and supplies the updater feed. Verify each DMG in Gatekeeper before
preparing the draft assets.

```sh
xcrun stapler validate "$DMG_PATH"
spctl --assess --type open --context context:primary-signature --verbose=2 "$DMG_PATH"
```

[Apple notarization guide](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)

### Add the signed macOS assets to the GitHub release draft

1. Download the same-version draft assets to a temporary directory outside
   the repository and set `RELEASE_STAGE` to that directory. Preserve the
   Windows and Linux assets and their update feeds.
2. Replace the entire macOS asset set in staging with the verified signed
   DMGs, updater ZIPs, any generated ZIP blockmaps, and the new
   `latest-mac.yml`. Remove the previous macOS blockmaps that have no signed
   counterpart, including any DMG blockmaps. Match the macOS architectures
   in staging to those intended for the draft.
3. From the repository root, regenerate the single `SHA256SUMS` for the
   complete staging directory after stapling and replacement. Verify all
   three update feeds against their final files.

   ```sh
   node --input-type=module -e 'import { writeSha256Sums } from "./tools/release/checksums.mjs"; await writeSha256Sums(process.argv[1])' "$RELEASE_STAGE"
   node tools/release/verify.mjs "$RELEASE_STAGE" --version "$RELEASE_VERSION" --all-feeds
   ```

4. After release approval, replace the macOS assets on the **draft**, remove
   obsolete macOS blockmaps there, and upload the regenerated `SHA256SUMS`.
   Download the updated draft into a fresh staging directory and repeat the
   verification before publishing. See [Releasing Onyou Office](../docs/RELEASING.md#6-review-the-draft-and-publish).

## Linux packaging

The release pipeline publishes AppImage, deb and rpm artifacts (see
`apps/shell/electron-builder.cjs`). This directory adds a community-maintained
Docker route. It wraps the published release artifacts — it does not rebuild
the Electron/Rust source tree — so it tracks the official binaries bit for bit.

These files are provided as-is and are not exercised by CI; verify them on a
real system before relying on them.

## Docker

`docker/` builds a headless image for batch PDF conversion; see
`docker/README.md`.
