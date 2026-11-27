import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getStatusColor, getStatusLabel, STATUS_META } from '../src/utils/trafficUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('traffic status helpers map red, yellow, and green correctly', () => {
  assert.equal(getStatusColor('red'), '#ef4444');
  assert.equal(getStatusColor('yellow'), '#f59e0b');
  assert.equal(getStatusColor('green'), '#22c55e');

  assert.equal(getStatusLabel('red'), 'Traffic');
  assert.equal(getStatusLabel('yellow'), 'Moving');
  assert.equal(getStatusLabel('green'), 'Clear');

  assert.ok(STATUS_META.red.desc.includes('18'));
  assert.ok(STATUS_META.yellow.desc.includes('18–38'));
  assert.ok(STATUS_META.green.desc.includes('38'));
});

test('frontend index.html has no external internet CDN dependencies', () => {
  const htmlPath = path.resolve(__dirname, '../index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.equal(/https?:\/\//i.test(html), false);
});
