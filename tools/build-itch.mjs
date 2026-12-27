// Turns dist/index.html into dist/runaway-snacks-itch.zip, the file to upload to itch.io as a browser game.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

/** Every edit must find its target, so a change to the page can't quietly ship prototype leftovers. */
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`The page no longer contains: ${from}`);
  return text.replace(from, () => to);
}

const out = 'dist/itch';
await rm(out, { recursive: true, force: true });
await rm('dist/runaway-snacks-itch.zip', { force: true });
await mkdir(out, { recursive: true });

let page = await readFile('dist/index.html', 'utf8');
page = swap(page, '<title>Runaway Snacks prototype</title>', '<title>Runaway Snacks</title>');
page = swap(page, page.match(/<meta name="claude:search"[^>]*>\n/)?.[0] ?? '<meta name="claude:search"', '');
page = swap(page, 'id="notes-open">', 'id="notes-open" hidden>');
await writeFile(`${out}/index.html`, page);
await copyFile('src/fonts/gochi-hand-LICENSE.txt', `${out}/LICENSE-gochi-hand.txt`);
await copyFile('node_modules/matter-js/LICENSE', `${out}/LICENSE-matter-js.txt`);

execFileSync('zip', ['-q', '-X', '../runaway-snacks-itch.zip', 'index.html', 'LICENSE-gochi-hand.txt', 'LICENSE-matter-js.txt'], { cwd: out });
console.log('dist/runaway-snacks-itch.zip');
