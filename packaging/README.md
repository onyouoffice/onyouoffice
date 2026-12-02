# Linux packaging: Docker

The release pipeline publishes AppImage, deb and rpm artifacts (see
`apps/shell/electron-builder.cjs`). This directory adds a community-maintained
Docker route. It wraps the published release artifacts — it does not rebuild
the Electron/Rust source tree — so it tracks the official binaries bit for bit.

These files are provided as-is and are not exercised by CI; verify them on a
real system before relying on them.

## Docker

`docker/` builds a headless image for batch PDF conversion; see
`docker/README.md`.
