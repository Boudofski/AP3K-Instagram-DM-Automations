import { spawnSync } from "node:child_process";
import { migrationUrl } from "./migration-url.mjs";
import { ensureQStashSchedule } from "./qstash-schedule.mjs";

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { env, shell: false, stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function runOrExit(command, args, env = process.env) {
  const status = run(command, args, env);
  if (status !== 0) process.exit(status);
}

function runMigrationWithRetry(command, args, env) {
  const attempts = 3;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const status = run(command, args, env);
    if (status === 0) return;
    if (attempt === attempts) process.exit(status);

    const delayMs = attempt * 5000;
    console.warn(`Database migration attempt ${attempt} failed; retrying in ${delayMs / 1000}s.`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delayMs);
  }
}

// Preview migrations are opt-in and may only use our dedicated empty database.
const previewId = process.env.VERCEL_ENV === "preview" && process.env.AP3K_PREVIEW_DB_ID;
if (previewId) {
  try {
    const runtime = new URL(process.env.DATABASE_URL);
    const direct = new URL(process.env.DATABASE_URL_UNPOOLED);
    const runtimeHost = runtime.hostname.replace(/-pooler(?=\.)/, "");
    if (!/^ep-[a-z0-9-]+$/.test(previewId) ||
        !direct.hostname.endsWith(".neon.tech") ||
        direct.hostname.split(".")[0] !== previewId ||
        runtimeHost !== direct.hostname ||
        [runtime, direct].some(url => !["postgres:", "postgresql:"].includes(url.protocol) || url.pathname !== "/ap3k_preview")) {
      throw new Error("unexpected preview database");
    }
  } catch {
    console.error("Preview build stopped: database does not match the dedicated AP3K preview endpoint.");
    process.exit(1);
  }
  runOrExit(process.platform === "win32" ? "npx.cmd" : "npx", ["prisma", "migrate", "deploy"], {
    ...process.env,
    DATABASE_URL: migrationUrl(process.env),
  });
}

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DATABASE_URL) {
    console.error("Production build stopped: DATABASE_URL is not configured.");
    process.exit(1);
  }
  const migrationEnv = {
    ...process.env,
    DATABASE_URL: migrationUrl(process.env),
    // Neon can retain session advisory locks when a backend connection returns
    // to its proxy after Prisma exits. Production deploys are serialized by the
    // main branch, so migrations remain ordered without Prisma's session lock.
    PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "1",
  };
  runMigrationWithRetry(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["prisma", "migrate", "deploy"],
    migrationEnv
  );
}

runOrExit(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build"]);

try {
  console.log(`QStash scheduler: ${await ensureQStashSchedule()}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
