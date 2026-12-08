import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";

const gunzipAsync = promisify(gunzip);

// Pinned ffmpeg/ffprobe release. Update VERSION and all hashes together.
const VERSION = "b6.1.1";
const RELEASE_URL = `https://github.com/eugeneware/ffmpeg-static/releases/download/${VERSION}`;

type MacArch = "arm64" | "x64";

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
} as const;

const BINARIES = ["ffmpeg", "ffprobe"] as const;
const TEXT_FILES = ["LICENSE", "README"] as const;

const hash = (data: Buffer): string =>
  createHash("sha256").update(data).digest("hex");

const isMacArch = (arch: string): arch is MacArch =>
  arch === "arm64" || arch === "x64";

async function downloadAsset(asset: string): Promise<Buffer> {
  const response = await fetch(`${RELEASE_URL}/${asset}`);
  if (!response.ok) {
    throw new Error(
      `Failed to download ${asset}: ${response.status} ${response.statusText}`,
    );
  }
  return Buffer.from(await response.arrayBuffer());
}

async function ensureAsset(
  cacheDir: string,
  fileName: string,
  asset: string,
  expectedHash: string,
  compressed: boolean,
  mode: number,
): Promise<string> {
  const destination = path.join(cacheDir, fileName);

  try {
    const cached = await fs.readFile(destination);
    if (hash(cached) === expectedHash) {
      await fs.chmod(destination, mode);
      return destination;
    }
    console.log(`[ffmpeg] Cached ${fileName} is outdated, re-downloading`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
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
 * and stages them (with their license files) into resources/bin.
 *
 * resources/darwin-<arch> is a persistent, gitignored cache and can hold both
 * architectures. resources/bin is derived and only holds the arch currently
 * being built, so a single extraResource entry works for every build.
 */
export async function prepareFfmpegBinaries(
  platform: string,
  arch: string,
): Promise<void> {
  const stagingDir = path.join(process.cwd(), "resources", "bin");
  await fs.mkdir(stagingDir, { recursive: true });

  if (platform !== "darwin") return;
  if (!isMacArch(arch)) {
    throw new Error(`No pinned ffmpeg binaries for darwin-${arch}`);
  }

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
    await fs.copyFile(cached, path.join(stagingDir, name));
    await fs.chmod(path.join(stagingDir, name), 0o755);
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
}
