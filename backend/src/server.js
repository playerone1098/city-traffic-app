import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { pathToFileURL } from 'node:url';
import { db } from './db.js';
import { simulationClient } from './simulationClient.js';
import {
  anonymizeClientToken,
  classifyTraffic,
  defaultSpeedForStatus,
} from './trafficClassifier.js';

const PORT = Number(process.env.PORT || 4000);
const ANON_HASH_SALT = process.env.ANON_HASH_SALT || 'mock_anon_salt_local_only';

export function createBackendApp({ simClient = simulationClient, database = db } = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  async function persistSimPings(pings = []) {
    const saved = [];
    for (const ping of pings) {
      const resItem = await database.addAnonymousReport({
        segmentId: ping.segmentId,
        anonymousTokenHash: ping.anonymousTokenHash,
        speedKmh: ping.speedKmh,
        reportedStatus: ping.reportedStatus,
        note: ping.note,
      });
      if (resItem) saved.push(resItem);
    }
    return saved;
  }

  app.get('/api/health', async (_req, res) => {
    let simHealth = null;
    try {
      simHealth = await simClient.getHealth();
    } catch {
      simHealth = null;
    }

    res.json({
      ok: true,
      service: 'metropulse-traffic-api',
      dbMode: database.mode,
      offlineReady: true,
      simulationService: simHealth
        ? {
            connected: true,
            url: simClient.baseUrl,
            running: simHealth.running,
            tickCount: simHealth.tickCount,
            scenario: simHealth.scenario,
            activeVehicles: simHealth.activeVehicles,
          }
        : {
            connected: false,
            url: simClient.baseUrl,
          },
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/zones', async (_req, res, next) => {
    try {
      const zones = await database.getZones();
      res.json({ zones });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/roads', async (req, res, next) => {
    try {
      const { zone, status } = req.query;
      let roads = await database.getRoads({ zone });

      // Overlay live simulation metrics if simulation-service is reachable
      try {
        const simState = await simClient.getState();
        const simRoadById = new Map((simState.roads || []).map((r) => [r.id, r]));
        roads = roads.map((road) => {
          const simRoad = simRoadById.get(road.id);
          if (!simRoad) return road;
          return {
            ...road,
            current_avg_speed_kmh: simRoad.current_avg_speed_kmh,
            traffic_status: simRoad.traffic_status,
            vehicle_count: simRoad.vehicle_count,
            density: simRoad.density,
            incident: simRoad.incident,
            updated_at: simRoad.updated_at,
          };
        });
      } catch {
        // Simulation service offline: serve persisted/mock DB road state
      }

      if (status && status !== 'all') {
        roads = roads.filter((r) => r.traffic_status === status);
      }

      const summary = {
        total: roads.length,
        red: roads.filter((r) => r.traffic_status === 'red').length,
        yellow: roads.filter((r) => r.traffic_status === 'yellow').length,
        green: roads.filter((r) => r.traffic_status === 'green').length,
        avgCitySpeedKmh: roads.length
          ? Number(
              (
                roads.reduce((sum, r) => sum + Number(r.current_avg_speed_kmh), 0) /
                roads.length
              ).toFixed(1)
            )
          : 0,
        totalReports: roads.reduce((sum, r) => sum + Number(r.report_count), 0),
      };
      res.json({ roads, summary });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/roads/:id/reports', async (req, res, next) => {
    try {
      const segmentId = Number(req.params.id);
      if (!Number.isInteger(segmentId) || segmentId <= 0) {
        return res.status(400).json({ error: 'Invalid road segment id' });
      }
      const road = await database.getRoadById(segmentId);
      if (!road) {
        return res.status(404).json({ error: 'Road segment not found' });
      }
      const reports = await database.getReportsForRoad(segmentId);
      res.json({ road, reports });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/reports', async (req, res, next) => {
    try {
      const { segmentId, speedKmh, status, note, anonymousClientId } = req.body || {};
      const id = Number(segmentId);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid segmentId is required' });
      }

      const road = await database.getRoadById(id);
      if (!road) {
        return res.status(404).json({ error: 'Road segment not found' });
      }

      let finalSpeed = Number(speedKmh);
      if (!Number.isFinite(finalSpeed) || speedKmh === '' || speedKmh === undefined || speedKmh === null) {
        if (!['red', 'yellow', 'green'].includes(status)) {
          return res.status(400).json({ error: 'Provide either speedKmh or status (red, yellow, green)' });
        }
        finalSpeed = defaultSpeedForStatus(status, road.speed_limit_kmh);
      }

      finalSpeed = Math.max(0, Math.min(140, Math.round(finalSpeed)));
      const derivedStatus = ['red', 'yellow', 'green'].includes(status)
        ? status
        : classifyTraffic(finalSpeed, road.speed_limit_kmh);

      const anonymousTokenHash = anonymizeClientToken(anonymousClientId, ANON_HASH_SALT);
      const cleanNote = typeof note === 'string' ? note.trim().slice(0, 160) : null;

      const result = await database.addAnonymousReport({
        segmentId: id,
        anonymousTokenHash,
        speedKmh: finalSpeed,
        reportedStatus: derivedStatus,
        note: cleanNote,
      });

      // Best-effort nudge to the simulation microservice
      simClient.forwardTelemetryReport(id, finalSpeed).catch(() => {});

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  // Simulation microservice proxy & integration endpoints
  app.get('/api/simulation/map', async (_req, res) => {
    try {
      const data = await simClient.getMap();
      res.json(data);
    } catch (err) {
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.get('/api/simulation/state', async (_req, res) => {
    try {
      const data = await simClient.getState();
      res.json(data);
    } catch (err) {
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.post('/api/simulation/start', async (_req, res) => {
    try {
      const data = await simClient.start();
      res.json(data);
    } catch (err) {
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.post('/api/simulation/pause', async (_req, res) => {
    try {
      const data = await simClient.pause();
      res.json(data);
    } catch (err) {
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.post('/api/simulation/step', async (req, res, next) => {
    try {
      const ticks = Number(req.body?.ticks || 1);
      const simResult = await simClient.step(ticks);
      const saved = await persistSimPings(simResult.generatedPings || []);
      res.json({
        ...simResult,
        persistedCount: saved.length,
      });
    } catch (err) {
      if (err.status) return next(err);
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.post('/api/simulation/reset', async (req, res) => {
    try {
      const scenario = req.body?.scenario || 'normal';
      const data = await simClient.reset(scenario);
      res.json(data);
    } catch (err) {
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.patch('/api/simulation/config', async (req, res) => {
    try {
      const data = await simClient.updateConfig(req.body || {});
      res.json(data);
    } catch (err) {
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.post('/api/roads/:id/incident', async (req, res) => {
    try {
      const roadId = Number(req.params.id);
      if (!Number.isInteger(roadId) || roadId <= 0) {
        return res.status(400).json({ error: 'Invalid road segment id' });
      }
      const data = await simClient.setRoadIncident(roadId, req.body || {});
      res.json(data);
    } catch (err) {
      if (err.status === 404) {
        return res.status(404).json({ error: err.message });
      }
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  // Legacy /api/simulate endpoint delegates to the simulation microservice
  app.post('/api/simulate', async (_req, res, next) => {
    try {
      const simResult = await simClient.step(1);
      const updated = await persistSimPings(simResult.generatedPings || []);
      res.json({
        updatedCount: updated.length,
        updated,
        tickCount: simResult.tickCount,
      });
    } catch (err) {
      if (err.status) return next(err);
      res.status(503).json({ error: 'Simulation microservice unavailable', details: err.message });
    }
  });

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const app = createBackendApp();
  db.init()
    .then(() => {
      app.listen(PORT, '127.0.0.1', () => {
        console.log(
          `[MetroPulse Backend] API running at http://127.0.0.1:${PORT} (DB: ${db.mode}, Sim: ${simulationClient.baseUrl})`
        );
      });
    })
    .catch((err) => {
      console.error('[Startup Error]', err);
      process.exit(1);
    });
}
