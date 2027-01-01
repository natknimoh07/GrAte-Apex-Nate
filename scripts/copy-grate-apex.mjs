// Copies the look of GrAte Apex into ga/, file by file and unchanged, so Nate is drawn by the same code.
//   node scripts/copy-grate-apex.mjs <path to the-grate-apex-hub-1>
// It starts from the pieces Nate uses and follows what each of them needs. Anything in stand-ins/ is not
// copied: those are the parts that belong to a learner's account. Never edit ga/ by hand: change the main app.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const from = process.argv[2];
if (!from) throw new Error('Say where the main app is: node scripts/copy-grate-apex.mjs ../the-grate-apex-hub-1');

const ui = ['text', 'web', 'ui-css', 'screen', 'button', 'interactive', 'pill', 'tile-grid', 'card-grid', 'glass', 'segmented-control', 'progress-bar', 'progress-ring', 'list', 'icon', 'icon-button', 'enter', 'disclosure', 'state-views', 'animated-number', 'sheet'];
const START = [...ui.map((name) => `components/ui/${name}`), 'components/logo-mark', 'components/atmosphere/palettes', 'data/theme-catalog', 'data/theme-colors', 'data/theme-portrayal', 'hooks/use-theme', 'constants/motion', 'constants/originate', 'constants/theme'];
const ENDINGS = ['.web.tsx', '.web.ts', '.tsx', '.ts'];

const find = (root, name) => ENDINGS.map((ending) => name + ending).find((file) => existsSync(join(root, file)));
const done = new Set();
const copied = {};
await rm('ga', { recursive: true, force: true });
const queue = [...START];
while (queue.length) {
  const name = queue.pop();
  if (done.has(name) || find('stand-ins', name) || existsSync(join('stand-ins', `${name}.js`))) continue;
  done.add(name);
  const file = find(join(from, 'src'), name);
  if (!file) throw new Error(`${name} is not in the main app any more.`);
  const text = await readFile(join(from, 'src', file), 'utf8');
  await mkdir(dirname(join('ga', file)), { recursive: true });
  await writeFile(join('ga', file), text);
  copied[file] = createHash('sha256').update(text).digest('hex').slice(0, 16);
  // `import type` and comments bring nothing in.
  for (const [, type, path] of text.matchAll(/^import\s+(type\s)?[^;]*?from\s+'@\/([^']+)';/gms)) if (!type) queue.push(path);
  for (const [, picture] of text.matchAll(/require\('@\/assets\/([^']+)'\)/g)) {
    await mkdir(dirname(join('ga/assets', picture)), { recursive: true });
    await cp(join(from, 'assets', picture), join('ga/assets', picture));
  }
}
// Which version they came from, and what each file was: tests/copied.test.mjs fails if one is changed by hand.
const version = execFileSync('git', ['-C', from, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim();
await writeFile('ga/copied.json', `${JSON.stringify({ version, files: Object.fromEntries(Object.entries(copied).sort()) }, null, 1)}\n`);
console.log(`${done.size} files copied:\n${[...done].sort().join('\n')}`);
