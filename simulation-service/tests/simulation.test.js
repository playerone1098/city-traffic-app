import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { SimulationEngine, classifyTraffic } from '../src/engine.js';
import { createSimulationApp } from '../src/server.js';

test('classifyTraffic categorizes speeds into red, yellow, and green', () => {
  assert.equal(classifyTraffic(12, 50), 'red');
  assert.equal(classifyTraffic(28, 50), 'yellow');
  assert.equal(classifyTraffic(48, 50), 'green');
});

test('SimulationEngine builds map graph, spawns vehicles, and advances ticks', () => {
  const engine = new SimulationEngine();
  const initialState = engine.getState();

  assert.equal(initialState.zones.length, 5);
  assert.equal(initialState.roads.length, 14);
  assert.ok(initialState.intersections.length >= 10);
  assert.equal(initialState.vehicles.length, 30);

  const beforePositions = initialState.vehicles.map((v) => `${v.x},${v.y}`);
  const stepRes = engine.step(2);

  assert.equal(stepRes.tickCount, 2);
  assert.ok(stepRes.generatedPings.length >= 1);
  const afterPositions = stepRes.state.vehicles.map((v) => `${v.x},${v.y}`);
  assert.notDeepEqual(beforePositions, afterPositions);
});

test('SimulationEngine incident slows down target road and reset restores scenario', () => {
  const engine = new SimulationEngine();
  engine.reset('free_flow');

  const road = engine.setRoadIncident(3, {
    active: true,
    type: 'accident',
    severity: 0.9,
    description: 'Test collision',
  });

  assert.equal(road.incident.active, true);
  assert.ok(road.current_avg_speed_kmh < road.speed_limit_kmh * 0.5);

  const resetState = engine.reset('rush_hour');
  assert.equal(resetState.config.scenario, 'rush_hour');
  assert.equal(resetState.vehicles.length, 56);
  assert.equal(resetState.summary.activeIncidents, 0);
});

test('Simulation HTTP API serves health, map, step, and incident endpoints', async () => {
  const { app, engine } = createSimulationApp({ tickIntervalMs: 1000 });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/health`).then((r) => r.json());
    assert.equal(healthRes.ok, true);
    assert.equal(healthRes.service, 'metropulse-simulation-engine');

    const mapRes = await fetch(`${baseUrl}/api/map`).then((r) => r.json());
    assert.equal(mapRes.city, 'MockCity (Placeholder)');
    assert.ok(Array.isArray(mapRes.scenarios));

    const stepRes = await fetch(`${baseUrl}/api/simulation/step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticks: 1 }),
    }).then((r) => r.json());
    assert.equal(stepRes.tickCount, 1);

    const incRes = await fetch(`${baseUrl}/api/roads/1/incident`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: true, type: 'roadwork', severity: 0.7 }),
    }).then((r) => r.json());
    assert.equal(incRes.ok, true);
    assert.equal(incRes.road.incident.active, true);
  } finally {
    engine.pause();
    await new Promise((resolve) => server.close(resolve));
  }
});
