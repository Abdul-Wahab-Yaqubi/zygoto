// Shrinks the copied static game files in dist/client after `vite build`.
// The readable sources in public/ stay untouched; only the uploaded copy is minified.
import { transform } from 'esbuild';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist/client');
const loaders = new Map([
  ['.js', 'js'],
  ['.css', 'css'],
]);
const skip = new Set(['zygoto-solver.worker.js']);

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
      continue;
    }
    const loader = loaders.get(path.extname(entry.name));
    if (!loader || skip.has(entry.name)) continue;
    const source = await readFile(full, 'utf8');
    if (source.length < 200) continue;
    const result = await transform(source, {
      loader,
      minify: true,
      legalComments: 'none',
      target: 'es2020',
    });
    const before = (await stat(full)).size;
    if (result.code.length >= before) continue;
    await writeFile(full, result.code);
    console.log(
      `${path.relative(root, full)}: ${(before / 1024).toFixed(1)} kB -> ${(result.code.length / 1024).toFixed(1)} kB`,
    );
  }
};

await walk(root);
