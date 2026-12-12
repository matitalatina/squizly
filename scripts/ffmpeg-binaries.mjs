import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";

const gunzipAsync = promisify(gunzip);

// Pinned ffmpeg/ffprobe release. Update VERSION and all hashes together.
const VERSION = "b6.1.1";
const RELEASE_URL = `https://github.com/eugeneware/ffmpeg-static/releases/download/${VERSION}`;

// SHA-256 of the extracted binaries and of the raw license/readme assets.
const SHA256 = {
  arm64: {
    ffmpeg: "a90e3db6a3fd35f6074b013f948b1aa45b31c6375489d39e572bea3f18336584",
    ffprobe:
      "bb2db6f5d8cef919da12fbf592119a987202a8c060a886f3cab091f9cab90b64",
    LICENSE:
      "cb48bf09a11f5fb576cddb0431c8f5ed0a60157a9ec942adffc13907cbe083f2",
    README:
      "05ba4b92c96605434b1aaae3eedf5a2c280c9607bf78ffca9a5b536d9af2dc6a",
  },
  x64: {
    ffmpeg: "ebdddc936f61e14049a2d4b549a412b8a40deeff6540e58a9f2a2da9e6b18894",
    ffprobe:
      "fa3add0ce901f7241abe0dfc0155d958fc834aca3f8ce61f87cc712ae669c1e0",
    LICENSE:
      "2e1d16c72fd74e12063776371da757322f8b77589386532f4fd8634bde7de1af",
    README:
      "e88a0325f8e5b75210355e37341824f074d3cd82def2125be54c914b62848a36",
  },
};

const ARCH_TARGET_TRIPLE = {
  arm64: "aarch64-apple-darwin",
  x64: "x86_64-apple-darwin",
};

const BINARIES = ["ffmpeg", "ffprobe"];
const TEXT_FILES = ["LICENSE", "README"];

const hash = (data) => createHash("sha256").update(data).digest("hex");

/**
 * Resolves the target architecture. When run from a Tauri build/dev command the
 * CLI provides TAURI_ENV_ARCH / TAURI_ENV_TARGET_TRIPLE; otherwise fall back to
 * the machine running the script.
 */
function resolveTarget() {
  const triple = process.env.TAURI_ENV_TARGET_TRIPLE;
  const arch = triple
    ? triple.startsWith("aarch64")
      ? "arm64"
      : "x64"
    : process.arch === "arm64"
      ? "arm64"
      : "x64";

  return { arch, triple: triple ?? ARCH_TARGET_TRIPLE[arch] };
}

async function downloadAsset(asset) {
  const response = await fetch(`${RELEASE_URL}/${asset}`);
  if (!response.ok) {
    throw new Error(
      `Failed to download ${asset}: ${response.status} ${response.statusText}`,
    );
  }
  return Buffer.from(await response.arrayBuffer());
}

async function ensureAsset(
  cacheDir,
  fileName,
  asset,
  expectedHash,
  compressed,
  mode,
) {
  const destination = path.join(cacheDir, fileName);

  try {
    const cached = await fs.readFile(destination);
    if (hash(cached) === expectedHash) {
      await fs.chmod(destination, mode);
      return destination;
    }
    console.log(`[ffmpeg] Cached ${fileName} is outdated, re-downloading`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  console.log(`[ffmpeg] Downloading ${asset} (${VERSION})`);
  let data = await downloadAsset(asset);
  if (compressed) data = await gunzipAsync(data);

  const actualHash = hash(data);
  if (actualHash !== expectedHash) {
    throw new Error(
      `Checksum mismatch for ${asset}: expected ${expectedHash}, got ${actualHash}`,
    );
  }

  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(destination, data, { mode });
  await fs.chmod(destination, mode);
  return destination;
}

/**
 * Ensures the pinned ffmpeg/ffprobe binaries exist for the target macOS arch
 * and stages them for Tauri's `externalBin` bundling.
 *
 * resources/darwin-<arch> is a persistent, gitignored cache and can hold both
 * architectures. src-tauri/binaries is derived and only holds the binaries for
 * the target currently being built, so per-arch releases stay small.
 */
async function prepareFfmpegBinaries() {
  const platform = process.env.TAURI_ENV_PLATFORM ?? process.platform;
  const { arch, triple } = resolveTarget();
  const stagingDir = path.join(process.cwd(), "src-tauri", "binaries");
  await fs.mkdir(stagingDir, { recursive: true });

  if (platform !== "darwin") return;

  const cacheDir = path.join(process.cwd(), "resources", `darwin-${arch}`);
  const hashes = SHA256[arch];

  for (const name of BINARIES) {
    const cached = await ensureAsset(
      cacheDir,
      name,
      `${name}-darwin-${arch}.gz`,
      hashes[name],
      true,
      0o755,
    );
    const destination = path.join(stagingDir, `${name}-${triple}`);
    await fs.copyFile(cached, destination);
    await fs.chmod(destination, 0o755);
  }

  for (const name of TEXT_FILES) {
    const cached = await ensureAsset(
      cacheDir,
      name,
      `darwin-${arch}.${name}`,
      hashes[name],
      false,
      0o644,
    );
    await fs.copyFile(cached, path.join(stagingDir, name));
  }

  // Drop binaries staged for a different architecture so the folder only ever
  // holds the target being built.
  for (const entry of await fs.readdir(stagingDir)) {
    if (
      BINARIES.some(
        (name) => entry.startsWith(`${name}-`) && entry !== `${name}-${triple}`,
      )
    ) {
      await fs.rm(path.join(stagingDir, entry));
    }
  }
}

await prepareFfmpegBinaries();
