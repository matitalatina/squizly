#!/usr/bin/env bash
#
# Builds a signed and notarized macOS release. Credentials are read from
# .env.release, which is gitignored.
#
# Usage:
#   ./scripts/release.sh                          # current architecture
#   ./scripts/release.sh aarch64-apple-darwin     # Apple Silicon
#   ./scripts/release.sh x86_64-apple-darwin      # Intel
#   ./scripts/release.sh aarch64-apple-darwin --bundles app

set -euo pipefail

cd "$(dirname "$0")/.."

target="${1:-}"
if [ -n "$target" ]; then
  shift
fi

if [ -f .env.release ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env.release
  set +a
else
  echo "warning: .env.release not found - building without signing or notarization" >&2
  echo "         copy .env.release.example to .env.release and fill it in" >&2
fi

args=(build)
if [ -n "$target" ]; then
  args+=(--target "$target")
fi
args+=("$@")

# Used to tell which DMG (if any) this build produced.
marker="$(mktemp)"
trap 'rm -f "$marker"' EXIT

npm run tauri -- "${args[@]}"

# Tauri notarizes and staples the .app. Notarize the DMG too, otherwise
# Gatekeeper rejects the downloaded disk image.
bundle_dir="src-tauri/target"
if [ -n "$target" ]; then
  bundle_dir="$bundle_dir/$target"
fi
dmg="$(find "$bundle_dir/release/bundle/dmg" -name '*.dmg' -newer "$marker" 2>/dev/null | head -1)"

if [ -z "$dmg" ]; then
  exit 0
fi

if [ -n "${APPLE_ID:-}" ] && [ -n "${APPLE_PASSWORD:-}" ] && [ -n "${APPLE_TEAM_ID:-}" ]; then
  notary_args=(--apple-id "$APPLE_ID" --password "$APPLE_PASSWORD" --team-id "$APPLE_TEAM_ID")
elif [ -n "${APPLE_API_KEY:-}" ] && [ -n "${APPLE_API_ISSUER:-}" ] && [ -n "${APPLE_API_KEY_PATH:-}" ]; then
  notary_args=(--key "$APPLE_API_KEY_PATH" --key-id "$APPLE_API_KEY" --issuer "$APPLE_API_ISSUER")
else
  echo "warning: no notarization credentials, DMG left unnotarized" >&2
  exit 0
fi

echo "Notarizing $dmg"
xcrun notarytool submit "$dmg" "${notary_args[@]}" --wait
xcrun stapler staple "$dmg"
