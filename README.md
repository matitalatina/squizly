# Squizly

The simplest video compressor on macOS.

![Squizly in action](resources/preview.gif)

## Download

You can find it in the [releases page](https://github.com/matitalatina/squizly/releases).

## Support my work

Everything I made is open source.
If you like what I'm doing and you want to support me, you can help me 😄!

- Sponsor me with [Github](https://github.com/sponsors/matitalatina)
- [Buy me a coffee](https://www.buymeacoffee.com/mattianatali)
- [Paypal](https://paypal.me/mattianatali)

## Credits

Thanks to [wavein.ch](https://www.wavein.ch/) for providing membership to the Apple Developer Program.

Icon provided by <a href="https://www.flaticon.com/free-icons/compress" title="compress icons">Compress icons created by Smashicons - Flaticon</a>

## Appendix

- [Sign macOS app](https://v2.tauri.app/distribute/sign/macos/)

## Development

Squizly is a [Tauri 2](https://v2.tauri.app/) app: a React + Mantine frontend in `src/` and a small Rust backend in `src-tauri/`.

Prerequisites: Node.js, Rust (via [rustup](https://rustup.rs/)) and the macOS Xcode command line tools.

```bash
npm install
npm start          # tauri dev
npm run build      # type-check + frontend build
npm run lint
```

Build the app or a DMG for a single architecture (universal builds are intentionally not produced, to keep the download small):

```bash
npm run make:arm64
npm run make:x64
```

Cross-building the other architecture requires its Rust target, e.g. `rustup target add x86_64-apple-darwin`.

`ffmpeg` and `ffprobe` are not committed to the repository. On the first `npm start` or build, `scripts/ffmpeg-binaries.mjs` downloads the pinned [`ffmpeg-static` b6.1.1](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) binaries for the target architecture, verifies their SHA-256 checksums, caches them in `resources/darwin-<arch>/`, and stages them in `src-tauri/binaries/` for Tauri's `externalBin` bundling. Delete the cache folder to force a fresh download. Builds only package the requested architecture's binaries.

### Notarization credentials

Release builds are code-signed and notarized. Nothing is committed to the repo; Tauri reads the credentials from the environment:

```bash
export APPLE_SIGNING_IDENTITY="Developer ID Application: Your Name (YOURTEAMID)"
export APPLE_ID="you@example.com"
export APPLE_PASSWORD="xxxx-xxxx-xxxx-xxxx" # app-specific password, not your Apple ID password
export APPLE_TEAM_ID="YOURTEAMID"
```

Instead of `APPLE_ID`/`APPLE_PASSWORD`/`APPLE_TEAM_ID` you can use an App Store Connect API key (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_PATH`). Check the [Tauri signing guide](https://v2.tauri.app/distribute/sign/macos/) for the details.
