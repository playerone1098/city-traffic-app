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


import http from 'node:http';
import { createBackendApp } from '../src/server.js';
import { SimulationClient } from '../src/simulationClient.js';
import { createSimulationApp } from '../../simulation-service/src/server.js';

test('backend integrates with simulation microservice and does not serve frontend', async () => {
  const { app: simApp, engine } = createSimulationApp({ tickIntervalMs: 1000 });
  const simServer = http.createServer(simApp);
  await new Promise((resolve) => simServer.listen(0, '127.0.0.1', resolve));
  const simPort = simServer.address().port;

  const simClient = new SimulationClient(`http://127.0.0.1:${simPort}`);
  const backendApp = createBackendApp({ simClient, database: db });
  const backendServer = http.createServer(backendApp);
  await new Promise((resolve) => backendServer.listen(0, '127.0.0.1', resolve));
  const backendUrl = `http://127.0.0.1:${backendServer.address().port}`;

  try {
    const health = await fetch(`${backendUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.simulationService.connected, true);

    const stepRes = await fetch(`${backendUrl}/api/simulation/step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticks: 1 }),
    }).then((r) => r.json());
    assert.equal(stepRes.tickCount, 1);
    assert.ok(stepRes.persistedCount >= 1);

    const incRes = await fetch(`${backendUrl}/api/roads/1/incident`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: true, type: 'accident', severity: 0.8 }),
    }).then((r) => r.json());
    assert.equal(incRes.ok, true);

    const roadsRes = await fetch(`${backendUrl}/api/roads`).then((r) => r.json());
    const road1 = roadsRes.roads.find((r) => r.id === 1);
    assert.equal(road1.incident.active, true);

    // Backend must be strictly separate from frontend (no index.html fallback)
    const rootRes = await fetch(`${backendUrl}/`);
    assert.equal(rootRes.status, 404);
  } finally {
    engine.pause();
    await new Promise((resolve) => backendServer.close(resolve));
    await new Promise((resolve) => simServer.close(resolve));
  }
});
