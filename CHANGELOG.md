# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.0] - 2026-12-12

Requires macOS 12 or newer.

### Changed

- Ported the app from Electron to Tauri 2: much smaller download and lower memory usage.
- Both the app bundle and the DMG are now code-signed and notarized.

### Fixed

- Keep the app running in the Dock when the window is closed; click the Dock icon to reopen it.

## [1.0.6] - 2026-12-08

### Changed

- Bundle pinned `ffmpeg-static` b6.1.1 binaries with SHA-256 verification at build time.
- Replace the custom Makefile with an Electron Forge `generateAssets` hook and `extraResource`.
- Use a macOS keychain profile for notarization credentials.

## [1.0.5] - 2026-07-29

### Changed

- Updated libraries.

### Fixed

- Avoid IPC handlers referencing destroyed windows.

## [1.0.4] - 2026-01-07

### Changed

- Updated libraries.

### Fixed

- Bug fixes during drag & drop and in how the videos are queued.

## [1.0.3] - 2025-11-22

### Added

- Notifications.
- Support for fancy video formats like MPEG transport stream data (`.ts` files).

## [1.0.2] - 2024-10-07

### Added

- Badge and progress indicator in the app icon.

### Changed

- Upgraded libraries.

### Security

- Increased security.

### Fixed

- Various bug fixes.

## [1.0.1] - 2023-04-16

### Added

- Drop multiple videos at once.
- Cancel compression.

### Changed

- Updated libraries.

## [1.0.0] - 2022-12-28

Initial release.

### Added

- First release of Squizly, the simplest video compressor on macOS: drag & drop video compression powered by ffmpeg, with ffprobe support and custom output file names.
- App icon and Apple Silicon (arm64) build.

[Unreleased]: https://github.com/matitalatina/squizly/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/matitalatina/squizly/compare/v1.0.6...v2.0.0
[1.0.6]: https://github.com/matitalatina/squizly/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/matitalatina/squizly/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/matitalatina/squizly/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/matitalatina/squizly/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/matitalatina/squizly/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/matitalatina/squizly/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/matitalatina/squizly/releases/tag/v1.0.0
