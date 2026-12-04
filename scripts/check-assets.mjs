import { readFile, stat } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('scripts/figma-assets.json', root), 'utf8'));
const missing = [];
for (const asset of manifest) {
  const url = new URL(`public/figma/${asset.file}`, root);
  const text = await readFile(url, 'utf8').catch(() => '');
  const svg = text.match(/<svg\b[^>]*>/)?.[0];
  if (!svg || !/\bwidth=/.test(svg) || !/\bheight=/.test(svg)) missing.push(asset.file);
}
for (const font of ['inter.ttf', 'Inter-OFL.txt']) {
  const file = new URL(`public/fonts/${font}`, root);
  if (!(await stat(file).catch(() => null))?.size) missing.push(font);
}
if (missing.length) { console.error(`${missing.length} assets missing or invalid. Run npm run assets:download with network access.\n${missing.join('\n')}`); process.exitCode = 1; }
else console.log(`All ${manifest.length} Figma assets and the Inter font family are present; SVG root dimensions are preserved.`);
