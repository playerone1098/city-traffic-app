import pg from 'pg';
import { classifyTraffic } from './trafficClassifier.js';

const { Pool } = pg;

const MOCK_ZONES = [
  { id: 1, slug: 'zone_alpha', name: 'Zone Alpha (Mock)', center_x: 480, center_y: 300 },
  { id: 2, slug: 'zone_beta', name: 'Zone Beta (Mock)', center_x: 760, center_y: 470 },
  { id: 3, slug: 'zone_gamma', name: 'Zone Gamma (Mock)', center_x: 480, center_y: 110 },
  { id: 4, slug: 'zone_delta', name: 'Zone Delta (Mock)', center_x: 190, center_y: 300 },
  { id: 5, slug: 'zone_epsilon', name: 'Zone Epsilon (Mock)', center_x: 760, center_y: 150 },
];

const MOCK_ROADS = [
  { id: 1, code: 'SIM-01', name: 'Placeholder Corridor A1', zone_id: 1, zone_slug: 'zone_alpha', zone_name: 'Zone Alpha (Mock)', x1: 280, y1: 300, x2: 680, y2: 300, speed_limit_kmh: 50, lanes: 4, current_avg_speed_kmh: 10.5, traffic_status: 'red', report_count: 4 },
  { id: 2, code: 'SIM-02', name: 'Placeholder Corridor A2', zone_id: 1, zone_slug: 'zone_alpha', zone_name: 'Zone Alpha (Mock)', x1: 480, y1: 150, x2: 480, y2: 460, speed_limit_kmh: 50, lanes: 4, current_avg_speed_kmh: 14.0, traffic_status: 'red', report_count: 3 },
  { id: 3, code: 'SIM-03', name: 'Placeholder Artery B1', zone_id: 3, zone_slug: 'zone_gamma', zone_name: 'Zone Gamma (Mock)', x1: 240, y1: 150, x2: 720, y2: 150, speed_limit_kmh: 70, lanes: 4, current_avg_speed_kmh: 56.0, traffic_status: 'green', report_count: 2 },
  { id: 4, code: 'SIM-04', name: 'Placeholder Artery B2', zone_id: 3, zone_slug: 'zone_gamma', zone_name: 'Zone Gamma (Mock)', x1: 280, y1: 70, x2: 680, y2: 70, speed_limit_kmh: 60, lanes: 2, current_avg_speed_kmh: 48.0, traffic_status: 'green', report_count: 2 },
  { id: 5, code: 'SIM-05', name: 'Placeholder Loop C1', zone_id: 4, zone_slug: 'zone_delta', zone_name: 'Zone Delta (Mock)', x1: 140, y1: 150, x2: 140, y2: 460, speed_limit_kmh: 60, lanes: 3, current_avg_speed_kmh: 27.5, traffic_status: 'yellow', report_count: 3 },
  { id: 6, code: 'SIM-06', name: 'Placeholder Link C2', zone_id: 4, zone_slug: 'zone_delta', zone_name: 'Zone Delta (Mock)', x1: 140, y1: 300, x2: 280, y2: 300, speed_limit_kmh: 50, lanes: 2, current_avg_speed_kmh: 24.0, traffic_status: 'yellow', report_count: 2 },
  { id: 7, code: 'SIM-07', name: 'Placeholder Causeway D1', zone_id: 2, zone_slug: 'zone_beta', zone_name: 'Zone Beta (Mock)', x1: 480, y1: 460, x2: 820, y2: 460, speed_limit_kmh: 60, lanes: 4, current_avg_speed_kmh: 13.5, traffic_status: 'red', report_count: 3 },
  { id: 8, code: 'SIM-08', name: 'Placeholder Connector D2', zone_id: 2, zone_slug: 'zone_beta', zone_name: 'Zone Beta (Mock)', x1: 720, y1: 300, x2: 820, y2: 460, speed_limit_kmh: 40, lanes: 2, current_avg_speed_kmh: 22.0, traffic_status: 'yellow', report_count: 2 },
  { id: 9, code: 'SIM-09', name: 'Placeholder Bypass E1', zone_id: 5, zone_slug: 'zone_epsilon', zone_name: 'Zone Epsilon (Mock)', x1: 720, y1: 150, x2: 820, y2: 300, speed_limit_kmh: 60, lanes: 3, current_avg_speed_kmh: 52.0, traffic_status: 'green', report_count: 2 },
  { id: 10, code: 'SIM-10', name: 'Placeholder Tunnel E2', zone_id: 5, zone_slug: 'zone_epsilon', zone_name: 'Zone Epsilon (Mock)', x1: 680, y1: 300, x2: 820, y2: 300, speed_limit_kmh: 50, lanes: 2, current_avg_speed_kmh: 43.0, traffic_status: 'green', report_count: 1 },
  { id: 11, code: 'SIM-11', name: 'Placeholder Cross A3', zone_id: 1, zone_slug: 'zone_alpha', zone_name: 'Zone Alpha (Mock)', x1: 280, y1: 150, x2: 280, y2: 460, speed_limit_kmh: 50, lanes: 2, current_avg_speed_kmh: 26.0, traffic_status: 'yellow', report_count: 2 },
  { id: 12, code: 'SIM-12', name: 'Placeholder Bypass D3', zone_id: 2, zone_slug: 'zone_beta', zone_name: 'Zone Beta (Mock)', x1: 140, y1: 460, x2: 480, y2: 460, speed_limit_kmh: 70, lanes: 4, current_avg_speed_kmh: 61.0, traffic_status: 'green', report_count: 2 },
  { id: 13, code: 'SIM-13', name: 'Placeholder Link B3', zone_id: 3, zone_slug: 'zone_gamma', zone_name: 'Zone Gamma (Mock)', x1: 280, y1: 70, x2: 280, y2: 150, speed_limit_kmh: 50, lanes: 2, current_avg_speed_kmh: 41.0, traffic_status: 'green', report_count: 1 },
  { id: 14, code: 'SIM-14', name: 'Placeholder Access E3', zone_id: 5, zone_slug: 'zone_epsilon', zone_name: 'Zone Epsilon (Mock)', x1: 680, y1: 150, x2: 680, y2: 300, speed_limit_kmh: 45, lanes: 2, current_avg_speed_kmh: 16.0, traffic_status: 'yellow', report_count: 2 },
];

const nowIso = () => new Date().toISOString();

class TrafficDatabase {
  constructor() {
    this.pool = null;
    this.mode = 'in-memory-fallback';
    this.memoryZones = structuredClone(MOCK_ZONES);
    this.memoryRoads = MOCK_ROADS.map((r) => ({ ...r, updated_at: nowIso() }));
    this.memoryReports = [
      { id: 1, segment_id: 1, anonymous_token_hash: 'anon_mock_a1b2c3d4', reported_speed_kmh: 10, reported_status: 'red', note: 'Simulated morning gridlock near intersection', created_at: new Date(Date.now() - 240000).toISOString() },
      { id: 2, segment_id: 1, anonymous_token_hash: 'anon_mock_e5f6a7b8', reported_speed_kmh: 12, reported_status: 'red', note: 'Slow queue at signal', created_at: new Date(Date.now() - 120000).toISOString() },
      { id: 3, segment_id: 5, anonymous_token_hash: 'anon_mock_9c8d7e6f', reported_speed_kmh: 26, reported_status: 'yellow', note: 'Steady moving traffic', created_at: new Date(Date.now() - 180000).toISOString() },
      { id: 4, segment_id: 3, anonymous_token_hash: 'anon_mock_11223344', reported_speed_kmh: 58, reported_status: 'green', note: 'Clear lanes, smooth flow', created_at: new Date(Date.now() - 300000).toISOString() },
    ];
    this.nextReportId = 5;
  }

  async init() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      this.mode = 'in-memory-fallback';
      return;
    }

    const candidatePool = new Pool({
      connectionString,
      connectionTimeoutMillis: 2000,
    });

    try {
      await candidatePool.query('SELECT 1');
      this.pool = candidatePool;
      this.mode = 'postgresql';
      console.log('[DB] Connected to local PostgreSQL.');
    } catch (err) {
      await candidatePool.end().catch(() => {});
      if (process.env.ALLOW_IN_MEMORY_FALLBACK === 'false') {
        throw err;
      }
      this.mode = 'in-memory-fallback';
      console.warn(`[DB] PostgreSQL unavailable (${err.message}). Running with local in-memory mock store.`);
    }
  }

  async getZones() {
    if (this.mode === 'postgresql') {
      const { rows } = await this.pool.query(
        'SELECT id, slug, name, center_x, center_y FROM city_zones ORDER BY id ASC'
      );
      return rows;
    }
    return this.memoryZones;
  }

  async getRoads({ zone, status } = {}) {
    if (this.mode === 'postgresql') {
      const conditions = [];
      const params = [];
      if (zone && zone !== 'all') {
        params.push(zone);
        conditions.push(`z.slug = $${params.length}`);
      }
      if (status && status !== 'all') {
        params.push(status);
        conditions.push(`r.traffic_status = $${params.length}`);
      }
      const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const { rows } = await this.pool.query(
        `SELECT r.id, r.code, r.name, r.zone_id, z.slug AS zone_slug, z.name AS zone_name,
                r.x1, r.y1, r.x2, r.y2, r.speed_limit_kmh, r.lanes,
                r.current_avg_speed_kmh::float8 AS current_avg_speed_kmh,
                r.traffic_status, r.report_count, r.updated_at
         FROM road_segments r
         JOIN city_zones z ON z.id = r.zone_id
         ${whereClause}
         ORDER BY r.id ASC`,
        params
      );
      return rows;
    }

    return this.memoryRoads.filter((r) => {
      if (zone && zone !== 'all' && r.zone_slug !== zone) return false;
      if (status && status !== 'all' && r.traffic_status !== status) return false;
      return true;
    });
  }

  async getRoadById(segmentId) {
    if (this.mode === 'postgresql') {
      const { rows } = await this.pool.query(
        `SELECT r.id, r.code, r.name, r.zone_id, z.slug AS zone_slug, z.name AS zone_name,
                r.x1, r.y1, r.x2, r.y2, r.speed_limit_kmh, r.lanes,
                r.current_avg_speed_kmh::float8 AS current_avg_speed_kmh,
                r.traffic_status, r.report_count, r.updated_at
         FROM road_segments r
         JOIN city_zones z ON z.id = r.zone_id
         WHERE r.id = $1`,
        [segmentId]
      );
      return rows[0] || null;
    }
    return this.memoryRoads.find((r) => r.id === Number(segmentId)) || null;
  }

  async getReportsForRoad(segmentId, limit = 12) {
    if (this.mode === 'postgresql') {
      const { rows } = await this.pool.query(
        `SELECT id, segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at
         FROM anonymous_traffic_reports
         WHERE segment_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [segmentId, limit]
      );
      return rows;
    }
    return this.memoryReports
      .filter((rep) => rep.segment_id === Number(segmentId))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit);
  }

  async addAnonymousReport({ segmentId, anonymousTokenHash, speedKmh, reportedStatus, note }) {
    if (this.mode === 'postgresql') {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const roadRes = await client.query(
          'SELECT id, speed_limit_kmh FROM road_segments WHERE id = $1',
          [segmentId]
        );
        if (!roadRes.rows[0]) {
          await client.query('ROLLBACK');
          return null;
        }
        const limit = roadRes.rows[0].speed_limit_kmh;

        const insertRes = await client.query(
          `INSERT INTO anonymous_traffic_reports
             (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at`,
          [segmentId, anonymousTokenHash, speedKmh, reportedStatus, note || null]
        );

        // Compute rolling average from the last 5 anonymous reports for responsiveness
        const recentRes = await client.query(
          `SELECT reported_speed_kmh
           FROM anonymous_traffic_reports
           WHERE segment_id = $1
           ORDER BY created_at DESC
           LIMIT 5`,
          [segmentId]
        );
        const avgSpeed =
          recentRes.rows.reduce((sum, row) => sum + Number(row.reported_speed_kmh), 0) /
          recentRes.rows.length;
        const newStatus = classifyTraffic(avgSpeed, limit);

        const updateRes = await client.query(
          `UPDATE road_segments
           SET current_avg_speed_kmh = $1,
               traffic_status = $2,
               report_count = report_count + 1,
               updated_at = NOW()
           WHERE id = $3
           RETURNING *`,
          [avgSpeed.toFixed(1), newStatus, segmentId]
        );

        await client.query('COMMIT');
        return {
          report: insertRes.rows[0],
          road: updateRes.rows[0],
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    const road = this.memoryRoads.find((r) => r.id === Number(segmentId));
    if (!road) return null;

    const report = {
      id: this.nextReportId++,
      segment_id: Number(segmentId),
      anonymous_token_hash: anonymousTokenHash,
      reported_speed_kmh: Number(speedKmh),
      reported_status: reportedStatus,
      note: note || null,
      created_at: nowIso(),
    };
    this.memoryReports.unshift(report);

    const recent = this.memoryReports
      .filter((r) => r.segment_id === Number(segmentId))
      .slice(0, 5);
    const avgSpeed =
      recent.reduce((sum, r) => sum + Number(r.reported_speed_kmh), 0) / recent.length;

    road.current_avg_speed_kmh = Number(avgSpeed.toFixed(1));
    road.traffic_status = classifyTraffic(road.current_avg_speed_kmh, road.speed_limit_kmh);
    road.report_count += 1;
    road.updated_at = nowIso();

    return { report, road };
  }
}

export const db = new TrafficDatabase();
