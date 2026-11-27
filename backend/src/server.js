import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import {
  anonymizeClientToken,
  classifyTraffic,
  defaultSpeedForStatus,
} from './trafficClassifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 4000);
const ANON_HASH_SALT = process.env.ANON_HASH_SALT || 'mock_anon_salt_local_only';

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'metropulse-traffic-api',
    dbMode: db.mode,
    offlineReady: true,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/zones', async (_req, res, next) => {
  try {
    const zones = await db.getZones();
    res.json({ zones });
  } catch (err) {
    next(err);
  }
});

app.get('/api/roads', async (req, res, next) => {
  try {
    const { zone, status } = req.query;
    const roads = await db.getRoads({ zone, status });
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
    const road = await db.getRoadById(segmentId);
    if (!road) {
      return res.status(404).json({ error: 'Road segment not found' });
    }
    const reports = await db.getReportsForRoad(segmentId);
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

    const road = await db.getRoadById(id);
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

    const result = await db.addAnonymousReport({
      segmentId: id,
      anonymousTokenHash,
      speedKmh: finalSpeed,
      reportedStatus: derivedStatus,
      note: cleanNote,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

app.post('/api/simulate', async (_req, res, next) => {
  try {
    const roads = await db.getRoads();
    if (!roads.length) {
      return res.json({ updated: [] });
    }

    const pickCount = Math.min(3, roads.length);
    const updated = [];
    const mockNotes = {
      red: ['Heavy queue at signal', 'Bumper-to-bumper congestion', 'Slow merge bottleneck'],
      yellow: ['Steady moving traffic', 'Moderate commute flow', 'Rolling slowdown'],
      green: ['Clear lanes', 'Smooth free-flowing traffic', 'Open road ahead'],
    };

    for (let i = 0; i < pickCount; i++) {
      const road = roads[Math.floor(Math.random() * roads.length)];
      const randSpeed = Math.floor(Math.random() * (road.speed_limit_kmh + 5));
      const status = classifyTraffic(randSpeed, road.speed_limit_kmh);
      const notesForStatus = mockNotes[status];
      const note = notesForStatus[Math.floor(Math.random() * notesForStatus.length)];
      const anonHash = anonymizeClientToken(`sim_${Date.now()}_${Math.random()}`, ANON_HASH_SALT);

      const resItem = await db.addAnonymousReport({
        segmentId: road.id,
        anonymousTokenHash: anonHash,
        speedKmh: randSpeed,
        reportedStatus: status,
        note: `[Sim] ${note}`,
      });
      if (resItem) updated.push(resItem);
    }

    res.json({ updatedCount: updated.length, updated });
  } catch (err) {
    next(err);
  }
});

// Serve built frontend locally for zero-internet single-server mode
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

db.init()
  .then(() => {
    app.listen(PORT, '127.0.0.1', () => {
      console.log(`[MetroPulse] Local API running at http://localhost:${PORT} (DB mode: ${db.mode})`);
    });
  })
  .catch((err) => {
    console.error('[Startup Error]', err);
    process.exit(1);
  });
