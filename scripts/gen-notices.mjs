// Writes public/THIRD_PARTY_NOTICES.txt, which ships inside the extension: `pnpm notices`.
// The licences of what we bundle (MIT, OFL, Apache) ask for their text to travel with every copy.
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

/**
 * Everything that ends up in the build. `via`: a dependency of one of ours, found through it.
 * `copyright`: for an MIT package published without its licence file, the notice from its repository.
 */
const PACKAGES = [
  { name: "svelte", use: "Interface" },
  { name: "gridstack", use: "Dragging and resizing widgets" },
  { name: "zod", use: "Validating stored data" },
  { name: "marked", use: "Markdown in notes" },
  { name: "dompurify", use: "Cleaning HTML", licence: "Apache-2.0 (chosen from: MPL-2.0 OR Apache-2.0)" },
  { name: "wxt", use: "Extension framework, including @wxt-dev/browser", copyright: "Copyright (c) 2023 Aaron" },
  { name: "@phosphor-icons/core", use: "Interface icons" },
  { name: "@fontsource-variable/lexend", use: "Lexend font" },
];

/** A package's folder, wherever pnpm put it (some don't export their package.json). */
function folder(name, from) {
  for (const base of createRequire(path.join(from, "package.json")).resolve.paths(name)) {
    if (existsSync(path.join(base, name, "package.json"))) return realpathSync(path.join(base, name));
  }
  throw new Error(`${name}: not installed`);
}

const own = readFileSync(path.join(root, "LICENSE"), "utf8").replace(/\r\n/g, "\n").trim();
const line = "=".repeat(78);
const parts = [
  "StrandsDeck is released under the MIT License:",
  own,
  `${line}\nIt includes the work of others, listed below with their licences.`,
];

for (const p of PACKAGES) {
  const dir = folder(p.name, p.via ? folder(p.via, root) : root);
  const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  const file = readdirSync(dir).find((f) => /^licen[sc]e(\.(md|txt))?$/i.test(f));
  if (!file && !(p.copyright && pkg.license === "MIT")) throw new Error(`${p.name}: no licence file`);
  const text = file ? readFileSync(path.join(dir, file), "utf8").trim() : own.replace(/^Copyright .*$/m, p.copyright);
  parts.push(`${line}\n${p.name} ${pkg.version}\n${p.use}\nLicence: ${p.licence ?? pkg.license}\n${line}\n\n${text}`);
}

parts.push(
  `${line}\nWallpapers\n${line}\n\nPhotos from Unsplash, used under the Unsplash License (https://unsplash.com/license).\nThey are not covered by the MIT License. Photographers: Veli Batuhan Aytaç, wesfly, Planet Volumes,\nMilad Fakurian, Codioful, Noam Cohen, Andrew Kliatskyi.`,
  `${line}\nSearch engine logos\n${line}\n\nThe logos in engines/ are trademarks of their owners, shown only to identify each search engine.\nThey are not covered by the MIT License, and no endorsement is implied.`,
);

writeFileSync(path.join(root, "public/THIRD_PARTY_NOTICES.txt"), parts.join("\n\n").replace(/\r\n/g, "\n") + "\n");
console.log(`${PACKAGES.length} packages`);
