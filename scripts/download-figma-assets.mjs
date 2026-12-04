import { readFile, mkdir, stat, rename, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(await readFile(new URL('./figma-assets.json', import.meta.url), 'utf8'));
async function curl(url, target) {
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.download`;
  try {
    await new Promise((resolve, reject) => {
      const child = spawn('curl', ['-fL', '--retry', '1', '--connect-timeout', '10', '--max-time', '45', '-sS', '-A', 'Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36', url, '-o', temporary], { stdio: 'inherit' });
      child.on('error', reject);
      child.on('close', code => code === 0 ? resolve() : reject(new Error(`Download failed: ${new URL(url).hostname} (exit ${code})`)));
    });
    if (!(await stat(temporary)).size) throw new Error(`Empty download: ${target}`);
    await rename(temporary, target);
  } finally { await rm(temporary, { force: true }); }
}

const failures = [];
const geometry = {};
const pending = [...manifest];
await Promise.all(Array.from({ length: 6 }, async () => {
  while (pending.length) {
    const asset = pending.shift();
    const target = path.join(root, 'public/figma', asset.file);
    try {
      let content = await readFile(target, 'utf8').catch(() => '');
      if (!content.includes('<svg')) { await curl(asset.url, target); content = await readFile(target, 'utf8'); }
      const tag = content.match(/<svg\b[^>]*>/)?.[0];
      if (!tag) throw new Error(`Invalid SVG: ${asset.file}`);
      // Record only root metadata. Original SVG contents are never changed.
      geometry[asset.file] = { width: tag.match(/\bwidth="([^"]+)"/)?.[1], height: tag.match(/\bheight="([^"]+)"/)?.[1], viewBox: tag.match(/\bviewBox="([^"]+)"/)?.[1] };
    } catch (error) { failures.push(`${asset.file}: ${error.message}`); }
  }
}));

// Full variable font preserves all requested weights, rather than a static subset.
for (const [filename, source] of [
  ['inter.ttf', 'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf'],
  ['Inter-OFL.txt', 'https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt'],
]) {
  const target = path.join(root, 'public/fonts', filename);
  try {
    if (!(await stat(target).catch(() => null))?.size) await curl(source, target);
  } catch (error) { failures.push(`${filename}: ${error.message}`); }
}
await writeFile(path.join(root, 'public/figma/geometry.json'), JSON.stringify(geometry, null, 2) + '\n');
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log(`Saved ${manifest.length} original Figma SVGs and the local Inter font family. Run npm run assets:check.`);
