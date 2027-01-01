// ga/ is GrAte Apex's code, copied. A change made there by hand would be lost at the next copy.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('the copied files are as they were copied', async () => {
  const { files } = JSON.parse(await readFile('ga/copied.json', 'utf8'));
  for (const [file, was] of Object.entries(files)) assert.equal(createHash('sha256').update(await readFile(`ga/${file}`, 'utf8')).digest('hex').slice(0, 16), was, `ga/${file} was changed by hand. Change it in the main app and copy it again.`);
});
test('no page writes HTML into itself', async () => {
  for (const name of ['app', 'pieces', 'today', 'usage', 'health', 'inbox', 'team', 'worth', 'settings', 'shell', 'sign-in', 'theme', 'charts', 'field']) assert.doesNotMatch(await readFile(`src/${name}.jsx`, 'utf8'), /dangerouslySetInnerHTML|innerHTML/);
});
