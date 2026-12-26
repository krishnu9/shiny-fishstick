// Bundles the game into one self-contained dist/index.html.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const { outputFiles } = await build({
  entryPoints: ['src/main.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8',
  minifySyntax: true, legalComments: 'inline', loader: { '.woff2': 'dataurl' },
});
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = await readFile('src/style.css', 'utf8');
const page = (await readFile('src/index.html', 'utf8'))
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => `\n${js}`);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', page);
console.log(`dist/index.html ${(page.length / 1024).toFixed(0)} KB`);
