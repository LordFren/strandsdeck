// Downloads the bundled Unsplash wallpapers into public/wallpapers/ (full size + picker thumbnail).
// Credits for each photo live in src/lib/wallpapers.ts; keep the two lists matching.
// Re-run:  pnpm wallpapers
import { mkdirSync, writeFileSync } from "node:fs";

/** file slug → images.unsplash.com photo id */
const PHOTOS = {
  "aytac-metallic-curves": "photo-1780845973846-251dc55c6826",
  "wesfly-iridescent": "photo-1765019710750-c83f44556c46",
  "planet-volumes-blue-yellow": "photo-1685322554217-96fb597a163f",
  "fakurian-cd-disc": "photo-1725113114049-31121918636c",
  "codioful-purple-orange": "photo-1614850716190-2175f14cb696",
  "cohen-white-blue": "photo-1716643406202-f3a5f212f827",
  "kliatskyi-four-curves": "photo-1678366633411-fafa89580dea",
};

const OUT = new URL("../public/wallpapers/", import.meta.url);
mkdirSync(new URL("thumbs/", OUT), { recursive: true });

async function save(url, dest) {
  const res = await fetch(url);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/jpeg")) throw new Error(`${dest}: HTTP ${res.status} ${type}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(new URL(dest, OUT), buf);
  return buf.length;
}

let total = 0;
for (const [slug, photo] of Object.entries(PHOTOS)) {
  // Centre-cropped to 16:10, like `background-size: cover` would show them on a typical screen.
  const base = `https://images.unsplash.com/${photo}?fm=jpg&fit=crop&crop=center`;
  const full = await save(`${base}&w=2560&h=1600&q=80`, `${slug}.jpg`);
  const thumb = await save(`${base}&w=480&h=300&q=70`, `thumbs/${slug}.jpg`);
  total += full + thumb;
  console.log(`${slug.padEnd(28)} ${(full / 1024).toFixed(0).padStart(5)} KB  thumb ${(thumb / 1024).toFixed(0)} KB`);
}
console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB`);
