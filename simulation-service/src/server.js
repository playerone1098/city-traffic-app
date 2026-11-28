import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { pathToFileURL } from 'node:url';
import { SimulationEngine } from './engine.js';

const PORT = Number(process.env.PORT || 4100);
const TICK_INTERVAL_MS = Number(process.env.TICK_INTERVAL_MS || 1000);
const AUTO_START = process.env.AUTO_START !== 'false';
const SIM_HASH_SALT = process.env.SIM_HASH_SALT || 'mock_sim_salt_local_only';

export function createSimulationApp(options = {}) {
  const engine =
    options.engine ||
    new SimulationEngine({
      tickIntervalMs: options.tickIntervalMs ?? TICK_INTERVAL_MS,
      simHashSalt: options.simHashSalt ?? SIM_HASH_SALT,
    });

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    const state = engine.getState();
    res.json({
      ok: true,
      service: 'metropulse-simulation-engine',
      running: state.running,
      tickCount: state.tickCount,
      scenario: state.config.scenario,
      activeVehicles: state.summary.activeVehicles,
      timestamp: state.timestamp,
    });
  });

  app.get('/api/map', (_req, res) => {
    res.json(engine.getMap());
  });

  app.get('/api/state', (_req, res) => {
    res.json(engine.getState());
  });

  app.get('/api/vehicles', (_req, res) => {
    const state = engine.getState();
    res.json({
      tickCount: state.tickCount,
      count: state.vehicles.length,
      vehicles: state.vehicles,
    });
  });

  app.post('/api/simulation/start', (_req, res) => {
    engine.start();
    res.json({ ok: true, running: engine.running, state: engine.getState() });
  });

  app.post('/api/simulation/pause', (_req, res) => {
    engine.pause();
    res.json({ ok: true, running: engine.running, state: engine.getState() });
  });

  app.post('/api/simulation/step', (req, res) => {
    const ticks = Number(req.body?.ticks || 1);
    const result = engine.step(ticks);
    res.json(result);
  });

  app.post('/api/simulation/reset', (req, res) => {
    const scenario = req.body?.scenario || 'normal';
    const state = engine.reset(scenario);
    res.json({ ok: true, state });
  });

  app.patch('/api/simulation/config', (req, res) => {
    const config = engine.setConfig(req.body || {});
    res.json({ ok: true, config, state: engine.getState() });
  });

  app.post('/api/roads/:id/incident', (req, res) => {
    const roadId = Number(req.params.id);
    if (!Number.isInteger(roadId) || roadId <= 0) {
      return res.status(400).json({ error: 'Invalid road segment id' });
    }
    const road = engine.setRoadIncident(roadId, req.body || {});
    if (!road) {
      return res.status(404).json({ error: 'Road segment not found' });
    }
    res.json({ ok: true, road, state: engine.getState() });
  });

  app.post('/api/telemetry/report', (req, res) => {
    const { segmentId, speedKmh } = req.body || {};
    const road = engine.applyExternalReport(segmentId, speedKmh);
    if (!road) {
      return res.status(404).json({ error: 'Road segment not found' });
    }
    res.json({ ok: true, road });
  });

  app.use((err, _req, res, _next) => {
    console.error('[Simulation API Error]', err);
    res.status(500).json({ error: 'Internal simulation error' });
  });

  return { app, engine };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const { app, engine } = createSimulationApp();
  if (AUTO_START) {
    engine.start();
  }
  app.listen(PORT, '127.0.0.1', () => {
    console.log(
      `[MetroPulse Simulation] Engine running at http://127.0.0.1:${PORT} (autoStart=${AUTO_START})`
    );
  });
}
