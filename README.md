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

The DMGs are written to `src-tauri/target/<target-triple>/release/bundle/dmg/`, e.g. `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/Squizly_<version>_aarch64.dmg` for Apple Silicon and `.../x86_64-apple-darwin/release/bundle/dmg/Squizly_<version>_x64.dmg` for Intel. A build without `--target` writes to `src-tauri/target/release/bundle/dmg/`.

`ffmpeg` and `ffprobe` are not committed to the repository. On the first `npm start` or build, `scripts/ffmpeg-binaries.mjs` downloads the pinned [`ffmpeg-static` b6.1.1](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) binaries for the target architecture, verifies their SHA-256 checksums, caches them in `resources/darwin-<arch>/`, and stages them in `src-tauri/binaries/` for Tauri's `externalBin` bundling. Delete the cache folder to force a fresh download. Builds only package the requested architecture's binaries.

### Signing and notarization

Release builds are code-signed and notarized. Credentials live in `.env.release` (gitignored) and are loaded by `scripts/release.sh`, which `npm run make:*` uses:

```bash
cp .env.release.example .env.release
# then fill in APPLE_SIGNING_IDENTITY, APPLE_ID, APPLE_PASSWORD and APPLE_TEAM_ID
```

`APPLE_PASSWORD` is an app-specific password (not your Apple ID password), created at [appleid.apple.com](https://appleid.apple.com/account/manage). Find the signing identity with `security find-identity -v -p codesigning`.

Without the notarization credentials the script still builds a signed app; Tauri skips notarization. Instead of the Apple ID route you can use an App Store Connect API key (`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_PATH`). See the [Tauri signing guide](https://v2.tauri.app/distribute/sign/macos/) for details.
