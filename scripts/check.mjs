// Repo sanity checks that run locally and in CI: version sync, manifest
// references, i18n parity, and packed-zip contents. No extra dependencies.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};
const readJson = (rel) => JSON.parse(readFileSync(path.join(root, rel), "utf8"));

const pkg = readJson("package.json");
const manifest = readJson("manifest.json");

// Version sync
check(pkg.version === manifest.version, `version mismatch: package.json ${pkg.version} vs manifest.json ${manifest.version}`);
check(/^\d+\.\d+\.\d+$/.test(manifest.version), `manifest version is not x.y.z: ${manifest.version}`);

// Manifest sanity
check(manifest.manifest_version === 3, "manifest_version must be 3");
for (const field of ["name", "version", "description", "icons", "action", "background", "permissions"]) {
  check(Boolean(manifest[field]), `manifest missing ${field}`);
}
const referenced = new Set();
const collect = (value) => {
  if (typeof value === "string") {
    if (/\.(js|html|css|png|svg|json)$/.test(value) && !value.startsWith("http")) referenced.add(value);
  } else if (Array.isArray(value)) value.forEach(collect);
  else if (value && typeof value === "object") Object.values(value).forEach(collect);
};
collect(manifest);
for (const rel of referenced) {
  if (rel.includes("*")) continue;
  // Built bundles (src/*/index.js) are generated; their .ts source must exist.
  const source = rel.replace(/\.js$/, ".ts");
  check(
    existsSync(path.join(root, rel)) || existsSync(path.join(root, source)),
    `manifest references missing file: ${rel}`
  );
}

// i18n parity: every content key exists in the main catalog with same EN/zh text
// (modulo $VAR$ vs VAR placeholder style), and _locales keys match across locales.
const extractCatalog = (file, name) => {
  const text = readFileSync(path.join(root, file), "utf8");
  const start = text.indexOf(`const ${name}`);
  const slice = text.slice(start, text.indexOf("\n};", start));
  const entries = {};
  for (const match of slice.matchAll(/^\s{2}(\w+):\s*"((?:[^"\\]|\\.)*)",?$/gm)) {
    entries[match[1]] = JSON.parse(`"${match[2]}"`);
  }
  return entries;
};
for (const [mainName, contentName] of [["ZH", "ZH"], ["EN", "EN"]]) {
  const main = extractCatalog("src/lib/i18n.ts", mainName);
  const content = extractCatalog("src/lib/i18n-content.ts", contentName);
  check(Object.keys(main).length > 50, `i18n ${mainName} catalog looks empty`);
  for (const [key, value] of Object.entries(content)) {
    const normalized = (text) => text.replace(/\$(COUNT|MAX)\$/g, "$1");
    check(
      normalized(main[key] || "") === normalized(value),
      `i18n drift (${mainName}.${key}): i18n.ts=${JSON.stringify(main[key])} i18n-content.ts=${JSON.stringify(value)}`
    );
  }
}
const localeKeys = ["en", "zh_TW"].map((locale) =>
  Object.keys(readJson(`_locales/${locale}/messages.json`)).sort().join(",")
);
check(localeKeys[0] === localeKeys[1], "_locales key mismatch between en and zh_TW");
for (const key of localeKeys[0].split(",")) {
  check(
    JSON.stringify(manifest).includes(`__MSG_${key}__`) || key === "extName" || key === "extDescription",
    `_locales key ${key} is not referenced by manifest`
  );
}

// No stray console.log / TODO in shipped source
for (const dir of ["src/background", "src/content", "src/popup", "src/options", "src/offscreen", "src/lib"]) {
  for (const file of readdirSync(path.join(root, dir))) {
    if (!file.endsWith(".ts")) continue;
    const text = readFileSync(path.join(root, dir, file), "utf8");
    check(!/console\.log\(/.test(text), `${dir}/${file} contains console.log`);
    check(!/\bTODO\b|\bFIXME\b/.test(text), `${dir}/${file} contains TODO/FIXME`);
  }
}

// Every getElementById in popup/options exists in its HTML
for (const page of ["popup", "options"]) {
  const ts = readFileSync(path.join(root, `src/${page}/index.ts`), "utf8");
  const html = readFileSync(path.join(root, `src/${page}/index.html`), "utf8");
  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  htmlIds.add("accentColor"); // created dynamically in options
  for (const match of ts.matchAll(/getElementById\("([^"]+)"\)/g)) {
    check(htmlIds.has(match[1]), `src/${page}/index.ts references missing #${match[1]}`);
  }
}

// Packed zip contents (only when a zip exists, e.g. after npm run pack)
const zipRel = `dist/select-translate-${manifest.version}.zip`;
if (existsSync(path.join(root, zipRel))) {
  const listing = spawnSync(
    "python3",
    ["-c", "import sys,zipfile; print('\\n'.join(zipfile.ZipFile(sys.argv[1]).namelist()))", zipRel],
    { cwd: root, encoding: "utf8" }
  );
  check(listing.status === 0, "could not list packed zip");
  const names = listing.stdout.split("\n").filter(Boolean);
  const required = [
    "manifest.json",
    "src/background/index.js",
    "src/content/index.js",
    "src/popup/index.html",
    "src/popup/index.js",
    "src/options/index.html",
    "src/options/index.js",
    "src/offscreen/index.html",
    "src/offscreen/index.js",
    "src/styles/ui.css",
    "icons/icon128.png",
    "_locales/en/messages.json",
    "_locales/zh_TW/messages.json",
    "LICENSE"
  ];
  for (const name of required) check(names.includes(name), `zip missing ${name}`);
  for (const name of names) {
    check(!name.endsWith(".ts"), `zip must not contain TypeScript source: ${name}`);
    check(!name.includes("node_modules"), `zip must not contain node_modules: ${name}`);
    check(!/(^|\/)\.env|secret|credential/i.test(name), `zip must not contain secrets: ${name}`);
  }
} else {
  console.log(`check: ${zipRel} not present, skipping zip contents (run npm run pack first)`);
}

if (failures.length) {
  console.error("check failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("check: all sanity checks passed");
