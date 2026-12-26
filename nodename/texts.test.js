import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(import.meta.dirname, 'texts');
const read = file => JSON.parse(fs.readFileSync(path.join(dir, file)));

// Every text with its {placeholders}, so that a translation cannot miss any.
function list(texts, at = '') {
  if (typeof texts === 'string') return [`${at} ${[...new Set(texts.match(/\{\w+\}/g))].sort().join(' ')}`.trim()];
  return Object.entries(texts).flatMap(([key, value]) => list(value, `${at}.${key}`));
}

for (const file of fs.readdirSync(dir)) {
  test(`texts of ${file} are complete`, () => assert.deepEqual(list(read(file)).sort(), list(read('en.json')).sort()));
}
