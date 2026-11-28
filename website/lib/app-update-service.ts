import { createHash } from "crypto";
import { createReadStream } from "fs";
import { promises as fs } from "fs";
import path from "path";
import {nativeRelease,releaseChangelog,legacyReleaseCompatible} from './native-release';

type UpdateEnv = Record<string, string>;

function parseEnvFile(raw: string): UpdateEnv {
  const out: UpdateEnv = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

function candidateUpdateDirs() {
  const configured = (process.env.CHATBOX_APP_UPDATE_DIR ?? "").trim();
  return [
    configured,
    path.join(process.cwd(), "app-update"),
    path.join(process.cwd(), "app update")
  ].filter(Boolean);
}

async function findManifest() {
  for (const dir of candidateUpdateDirs()) {
    for (const name of [".env", "update.env", "manifest.env"]) {
      const file = path.join(dir, name);
      try {
        const raw = await fs.readFile(file, "utf8");
        return { dir, file, env: parseEnvFile(raw) };
      } catch {
        // Try the next conventional manifest path.
      }
    }
  }
  return null;
}

async function sha256File(file: string) {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(file);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function assertInsideUpdateDir(updateDir: string, setupPath: string) {
  const relative = path.relative(updateDir, setupPath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Invalid update setup path.");
  }
}

function readBool(value: string | undefined, fallback: boolean) {
  const normalized = (value ?? "").trim().toLowerCase();
  if (!normalized) return fallback;
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return fallback;
}

export async function getAppUpdateManifest(origin: string) {
  const current=await nativeRelease();if(current){const item=current.files.windows;if(!legacyReleaseCompatible(item))return{enabled:false};return{enabled:true,version:item.version,buildNumber:item.buildNumber,platform:'windows',force:item.security,releaseNotes:releaseChangelog(item,false).join('\n'),sizeBytes:item.size,sha256:item.sha256,setupUrl:new URL('/api/apps/download/windows?sha256='+item.sha256,origin).href};}
  const found = await findManifest();
  if (!found) return { enabled: false };
  const version = (
    found.env.CHATBOX_APP_VERSION ??
    found.env.APP_VERSION ??
    found.env.VERSION ??
    ""
  ).trim();
  const setupName = (
    found.env.CHATBOX_APP_SETUP ??
    found.env.SETUP_FILE ??
    "setup.exe"
  ).trim();
  if (!version) return { enabled: false };
  const setupPath = path.resolve(found.dir, setupName);
  const updateDir = path.resolve(found.dir);
  assertInsideUpdateDir(updateDir, setupPath);
  if (!setupPath.toLowerCase().endsWith(".exe")) {
    throw new Error("Invalid update setup path.");
  }
  const stat = await fs.stat(setupPath);
  const configuredHash = (
    found.env.CHATBOX_APP_SHA256 ??
    found.env.SETUP_SHA256 ??
    ""
  ).trim().toLowerCase();
  const actualSha256 = await sha256File(setupPath);
  if (
    /^[a-f0-9]{64}$/i.test(configuredHash) &&
    configuredHash !== actualSha256
  ) {
    throw new Error(
      "App update package does not match manifest hash. Re-upload setup.exe and .env together."
    );
  }
  const sha256 = actualSha256;
  const base = origin.replace(/\/+$/, "");
  const setupUrl = new URL(`${base}/api/app-update/download`);
  setupUrl.searchParams.set("v", version);
  setupUrl.searchParams.set("sha", sha256.slice(0, 16));
  return {
    enabled: true,
    version,
    platform: "windows",
    force: readBool(found.env.CHATBOX_APP_FORCE, false),
    releaseNotes: found.env.CHATBOX_APP_NOTES ?? "",
    sizeBytes: stat.size,
    sha256,
    setupUrl: setupUrl.toString()
  };
}

export async function getAppUpdateSetupPath() {
  const found = await findManifest();
  if (!found) return null;
  const setupName = (
    found.env.CHATBOX_APP_SETUP ??
    found.env.SETUP_FILE ??
    "setup.exe"
  ).trim();
  const setupPath = path.resolve(found.dir, setupName);
  const updateDir = path.resolve(found.dir);
  assertInsideUpdateDir(updateDir, setupPath);
  if (!setupPath.toLowerCase().endsWith(".exe")) {
    throw new Error("Invalid update setup path.");
  }
  return setupPath;
}
