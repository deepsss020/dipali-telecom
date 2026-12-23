/**
 * Simple local secret scanner: `bun run scan:secrets`
 * Looks through the project files (not node_modules/dist/data) for things that look like real secrets
 * and for sensitive files that should never be committed. It never prints the secret itself.
 * Exit code 1 = something suspicious found.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "dist-server",
  "data",
  ".git",
  ".vite",
  "coverage",
]);
const SKIP_FILES = new Set(["bun.lock"]);

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "Google API key", re: /AIza[0-9A-Za-z_-]{30,}/ },
  { name: "Resend API key", re: /\bre_(?!TESTONLY)[A-Za-z0-9]{20,}\b/ },
  { name: "GitHub token", re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  { name: "Private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "Generic API secret (sk-...)", re: /\bsk-[A-Za-z0-9]{32,}\b/ },
  {
    name: "Gmail app password assigned",
    re: /(SMTP_APP_PASSWORD|APP_PASSWORD)\s*[=:]\s*["']?[a-z]{4}\s?[a-z]{4}\s?[a-z]{4}\s?[a-z]{4}["']?/i,
  },
  {
    name: "Real-looking ADMIN_PASSCODE / SESSION_SECRET value",
    re: /(ADMIN_PASSCODE|ADMIN_SESSION_SECRET)\s*=\s*["']?(?!REPLACE_WITH|["']?\s*$)[^\s"']{8,}/,
  },
];
const BAD_FILE_NAMES = [
  /^\.env$/,
  /^\.env\.(?!example$)/,
  /\.pem$/,
  /\.p12$/,
  /\.pfx$/,
  /service-account.*\.json$/i,
  /dipali-telecom-db.*\.json$/,
];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

let tracked: Set<string> | null = null;
try {
  tracked = new Set(
    execSync("git ls-files", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .split("\n")
      .filter(Boolean)
      .map((f) => path.resolve(ROOT, f)),
  );
} catch {
  tracked = null; // not a git repository (yet)
}

let problems = 0;
for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  const base = path.basename(file);
  if (BAD_FILE_NAMES.some((re) => re.test(base))) {
    const inGit = tracked ? tracked.has(file) : false;
    if (tracked === null || inGit) {
      console.log(
        `SENSITIVE FILE ${tracked === null ? "present" : "TRACKED BY GIT"}: ${rel}`,
      );
      problems += 1;
    }
  }
  if (base === ".env" && tracked !== null && !tracked.has(file)) {
    try {
      execSync("git check-ignore -q -- .env", {
        cwd: ROOT,
        stdio: "ignore",
      });
      if (file === path.resolve(ROOT, ".env")) continue;
    } catch {
      // Not ignored: continue scanning.
    }
  }
  if (SKIP_FILES.has(base) || /\.(png|jpe?g|woff2?|ico|zip)$/i.test(base))
    continue;
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    continue;
  }
  text.split("\n").forEach((line, i) => {
    for (const p of PATTERNS) {
      if (p.re.test(line)) {
        console.log(`POSSIBLE SECRET (${p.name}): ${rel}:${i + 1}`);
        problems += 1;
      }
    }
  });
}

if (tracked !== null && fs.existsSync(path.join(ROOT, ".env"))) {
  const ignored = (() => {
    try {
      execSync("git check-ignore -q .env", { cwd: ROOT, stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  })();
  if (!ignored) {
    console.log(
      ".env exists but is NOT ignored by git — fix .gitignore before committing.",
    );
    problems += 1;
  }
}

if (problems === 0) {
  console.log("Secret scan: nothing suspicious found.");
} else {
  console.log(
    `\nSecret scan: ${problems} issue(s). Remove/rotate anything real before committing.`,
  );
  process.exit(1);
}
