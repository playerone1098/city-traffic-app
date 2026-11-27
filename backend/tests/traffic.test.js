import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anonymizeClientToken,
  classifyTraffic,
  defaultSpeedForStatus,
} from '../src/trafficClassifier.js';
import { db } from '../src/db.js';

test('classifyTraffic returns red, yellow, or green accurately', () => {
  assert.equal(classifyTraffic(10, 50), 'red');
  assert.equal(classifyTraffic(18, 50), 'red');
  assert.equal(classifyTraffic(25, 50), 'yellow');
  assert.equal(classifyTraffic(38, 60), 'yellow');
  assert.equal(classifyTraffic(45, 50), 'green');
  assert.equal(classifyTraffic(60, 70), 'green');
});

test('defaultSpeedForStatus maps statuses to representative speeds', () => {
  assert.equal(defaultSpeedForStatus('red', 50), 10);
  assert.equal(defaultSpeedForStatus('yellow', 50), 25);
  assert.equal(defaultSpeedForStatus('green', 50), 45);
});

test('anonymizeClientToken hashes deterministically without exposing raw id', () => {
  const raw = 'my_local_device_123';
  const hash1 = anonymizeClientToken(raw, 'mock_salt');
  const hash2 = anonymizeClientToken(raw, 'mock_salt');
  assert.equal(hash1, hash2);
  assert.ok(hash1.startsWith('anon_'));
  assert.ok(!hash1.includes(raw));
});

test('database fallback loads mock roads and records anonymous reports', async () => {
  await db.init();
  const roads = await db.getRoads();
  assert.ok(roads.length >= 14);

  const result = await db.addAnonymousReport({
    segmentId: 3,
    anonymousTokenHash: 'anon_test_0001',
    speedKmh: 12,
    reportedStatus: 'red',
    note: 'Unit test congestion report',
  });

  assert.ok(result);
  assert.equal(result.report.reported_status, 'red');
  assert.equal(result.report.reported_speed_kmh, 12);

  const reports = await db.getReportsForRoad(3, 5);
  assert.ok(reports.some((r) => r.anonymous_token_hash === 'anon_test_0001'));
});
