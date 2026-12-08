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

- [Sign macOS app](https://www.electronforge.io/guides/code-signing/code-signing-macos)

## Development

`ffmpeg` and `ffprobe` are not committed to the repository. On the first `npm start` or build, Electron Forge downloads the pinned [`ffmpeg-static` b6.1.1](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) binaries for the target architecture, verifies their SHA-256 checksums, and caches them in `resources/darwin-<arch>/`. Delete that folder to force a fresh download. Build commands package only the requested architecture's binaries.

### Notarization credentials

Release builds are code-signed and notarized. Store the credentials once in the macOS keychain (nothing is committed to the repo):

```bash
xcrun notarytool store-credentials "squizly-notarize" \
  --apple-id "you@example.com" \
  --team-id "YOURTEAMID" \
  --password "xxxx-xxxx-xxxx-xxxx" # app-specific password, not your Apple ID password
```

Forge uses the `squizly-notarize` profile by default; override it with `APPLE_KEYCHAIN_PROFILE=another-profile`. Check the stored profile with `xcrun notarytool history --keychain-profile squizly-notarize`.

## Troubleshooting

- _When I run `npm run start`, the renderer breaks because it doesn't fine `__dirname`:_ Make sure `@vercel/webpack-asset-relocator-loader` has fixed version `1.7.3` in your `package.json`. [Here's](https://www.electronforge.io/config/plugins/webpack#native-node-modules) the explanation.
