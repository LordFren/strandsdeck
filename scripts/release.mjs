// The release helper. How a release is made: CONTRIBUTING.md, "Releasing".
//   stamp         changelog: "## Unreleased" becomes this version (run by `pnpm version`)
//   notes [tag]   prints the release notes; fails when the tag, package.json and changelog don't agree
//   verify        checks the zips from `pnpm zip`, rebuilds the Firefox one from its sources, writes the checksums
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const { version } = JSON.parse(read("package.json"));
const REPO = "https://github.com/LordFren/strandsdeck";
const BROWSERS = ["chrome", "brave", "edge", "firefox"];
const zipName = (part) => `strandsdeck-${version}-${part}.zip`;

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function stamp() {
  const log = read("CHANGELOG.md");
  if (!/^## Unreleased\s*$/m.test(log)) fail('CHANGELOG.md has no "## Unreleased" section to release.');
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(join(root, "CHANGELOG.md"), log.replace(/^## Unreleased\s*$/m, `## ${version} — ${today}\n`));
}

function notes(tag = `v${version}`) {
  if (tag !== `v${version}`) fail(`Tag ${tag} doesn't match version ${version} in package.json.`);
  const section = read("CHANGELOG.md")
    .split(/^## /m)
    .find((s) => s.split(/\s/, 1)[0] === version);
  const changes = section?.slice(section.indexOf("\n")).trim();
  if (!changes) fail(`CHANGELOG.md has nothing about ${version}.`);
  // Links to files in the repo only work there, so point them at this version of it.
  const linked = changes.replace(/\]\((?!https?:|#)([^)]+)\)/g, `](${REPO}/blob/${tag}/$1)`);
  console.log(`${linked}

## Install by hand

| Browser | Download |
| --- | --- |
| Chrome | \`${zipName("chrome")}\` |
| Brave | \`${zipName("brave")}\` |
| Edge, Vivaldi, Opera, Arc | \`${zipName("edge")}\` |
| Firefox 147+ | \`${zipName("firefox")}\` |

[How to install and update](${REPO}/blob/${tag}/README.md#install). \`${zipName("sources")}\` is only for Mozilla's reviewers. To check that a file was built by this repo: \`gh attestation verify <file> --repo LordFren/strandsdeck\`.`);
}

async function verify() {
  const { unzipSync } = await import("fflate");
  const open = (part) => unzipSync(readFileSync(join(root, "builds", zipName(part))));
  const fingerprint = (bytes) => createHash("sha256").update(bytes).digest("hex");

  for (const browser of BROWSERS) {
    const files = open(browser);
    if (!files["manifest.json"]) fail(`${zipName(browser)}: manifest.json isn't at the top.`);
    const manifest = JSON.parse(new TextDecoder().decode(files["manifest.json"]));
    if (manifest.version !== version.split("-")[0]) fail(`${zipName(browser)}: says version ${manifest.version}, not ${version}.`);
    if (manifest.manifest_version !== (browser === "firefox" ? 2 : 3)) fail(`${zipName(browser)}: wrong manifest version.`);
    for (const f of ["newtab.html", "popup.html", "THIRD_PARTY_NOTICES.txt"]) if (!files[f]) fail(`${zipName(browser)}: ${f} is missing.`);
    const stray = Object.keys(files).find((f) => /\.map$|(^|\/)\.|\.(ts|svelte|pem|key)$/.test(f));
    if (stray) fail(`${zipName(browser)}: ${stray} shouldn't be in there.`);
    console.log(`✓ ${zipName(browser)}`);
  }

  // Mozilla rebuilds the extension from the sources and wants the very same files.
  const dir = mkdtempSync(join(tmpdir(), "strandsdeck-sources-"));
  try {
    for (const [name, bytes] of Object.entries(open("sources"))) {
      if (name.endsWith("/")) continue;
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), bytes);
    }
    execSync("pnpm install --frozen-lockfile --prefer-offline && pnpm exec wxt zip -b firefox", { cwd: dir, stdio: "pipe" });
    const [ours, theirs] = [open("firefox"), unzipSync(readFileSync(join(dir, "builds", zipName("firefox"))))];
    const differs = [...new Set([...Object.keys(ours), ...Object.keys(theirs)])].filter(
      (f) => !ours[f] || !theirs[f] || fingerprint(ours[f]) !== fingerprint(theirs[f]),
    );
    if (differs.length) fail(`${zipName("sources")}: rebuilding gives different files: ${differs.join(", ")}`);
    console.log(`✓ ${zipName("sources")} rebuilds to the same Firefox extension`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const sums = [...BROWSERS, "sources"].map((p) => `${fingerprint(readFileSync(join(root, "builds", zipName(p))))}  ${zipName(p)}\n`);
  writeFileSync(join(root, "builds", "SHA256SUMS.txt"), sums.join(""));
}

const commands = { stamp, notes, verify };
const [command, ...args] = process.argv.slice(2);
if (!commands[command]) fail(`Use one of: ${Object.keys(commands).join(", ")}`);
await commands[command](...args);
