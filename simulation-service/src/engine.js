import crypto from 'node:crypto';
import { ZONES, SCENARIOS, createInitialRoads, buildIntersections } from './mapData.js';

export function classifyTraffic(speedKmh, speedLimitKmh = 50) {
  const speed = Math.max(0, Number(speedKmh) || 0);
  const limit = Math.max(20, Number(speedLimitKmh) || 50);
  const ratio = speed / limit;

  if (speed <= 18 || ratio < 0.35) {
    return 'red';
  }
  if (speed <= 38 || ratio < 0.7) {
    return 'yellow';
  }
  return 'green';
}

function anonymizeSimToken(rawId, salt) {
  const digest = crypto
    .createHmac('sha256', String(salt || 'mock_sim_salt_local_only'))
    .update(String(rawId))
    .digest('hex');
  return `sim_${digest.slice(0, 12)}`;
}

const VEHICLE_TYPES = ['car', 'car', 'car', 'car', 'bus', 'truck'];

const MOCK_NOTES = {
  red: [
    'Heavy queue at signalized junction',
    'Bumper-to-bumper congestion wave',
    'Slow merge bottleneck',
  ],
  yellow: [
    'Steady moving commute flow',
    'Moderate lane density',
    'Rolling slowdown near intersection',
  ],
  green: [
    'Clear lanes, smooth free flow',
    'Open road ahead',
    'Cruising near posted speed limit',
  ],
};

export class SimulationEngine {
  constructor({
    tickIntervalMs = 1000,
    simHashSalt = 'mock_sim_salt_local_only',
    onTick = null,
  } = {}) {
    this.simHashSalt = simHashSalt;
    this.onTick = onTick;
    this.timer = null;
    this.running = false;
    this.tickCount = 0;
    this.nextVehicleSeq = 1;
    this.recentPings = [];

    this.config = {
      tickIntervalMs: Math.max(250, Math.min(10000, Number(tickIntervalMs) || 1000)),
      timeScale: 1,
      demandMultiplier: 1.0,
      scenario: 'normal',
      signalCycleTicks: 8,
    };

    this.reset('normal');
  }

  reset(scenarioId = 'normal') {
    const scenario = SCENARIOS[scenarioId] || SCENARIOS.normal;
    this.config.scenario = scenario.id;
    this.config.demandMultiplier = scenario.demandMultiplier;
    this.tickCount = 0;
    this.recentPings = [];

    this.zones = structuredClone(ZONES);
    this.roads = createInitialRoads();
    this.roadById = new Map(this.roads.map((r) => [r.id, r]));
    this.intersections = buildIntersections(this.roads);
    this.intersectionByCoord = new Map(
      this.intersections.map((node) => [`${node.x},${node.y}`, node])
    );

    // Apply scenario incidents
    for (const inc of scenario.incidents) {
      const road = this.roadById.get(inc.roadId);
      if (road) {
        road.incident = {
          active: true,
          type: inc.type,
          severity: inc.severity,
          description: inc.description,
        };
      }
    }

    // Seed vehicles
    this.vehicles = [];
    for (let i = 0; i < scenario.targetVehicles; i++) {
      this._spawnVehicle(true);
    }

    this._recomputeRoadMetrics(0);
    return this.getState();
  }

  start() {
    if (this.running) return false;
    this.running = true;
    this._scheduleLoop();
    return true;
  }

  pause() {
    if (!this.running) return false;
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    return true;
  }

  _scheduleLoop() {
    if (this.timer) {
      clearInterval(this.timer);
    }
    const interval = Math.max(200, Math.round(this.config.tickIntervalMs / this.config.timeScale));
    this.timer = setInterval(() => {
      this.step(1);
    }, interval);
  }

  setConfig(patch = {}) {
    let reschedule = false;
    if (patch.tickIntervalMs !== undefined) {
      const val = Number(patch.tickIntervalMs);
      if (Number.isFinite(val) && val >= 250 && val <= 10000) {
        this.config.tickIntervalMs = Math.round(val);
        reschedule = true;
      }
    }
    if (patch.timeScale !== undefined) {
      const val = Number(patch.timeScale);
      if (Number.isFinite(val) && val >= 0.5 && val <= 5) {
        this.config.timeScale = val;
        reschedule = true;
      }
    }
    if (patch.demandMultiplier !== undefined) {
      const val = Number(patch.demandMultiplier);
      if (Number.isFinite(val) && val >= 0.2 && val <= 2.5) {
        this.config.demandMultiplier = Number(val.toFixed(2));
      }
    }
    if (patch.scenario && SCENARIOS[patch.scenario] && patch.scenario !== this.config.scenario) {
      this.reset(patch.scenario);
      if (this.running) this._scheduleLoop();
      return this.config;
    }

    if (reschedule && this.running) {
      this._scheduleLoop();
    }
    return { ...this.config };
  }

  setRoadIncident(roadId, { active = true, type = 'accident', severity = 0.65, description = 'Reported lane blockage' } = {}) {
    const road = this.roadById.get(Number(roadId));
    if (!road) return null;

    if (!active) {
      road.incident = { active: false, type: null, severity: 0, description: null };
    } else {
      road.incident = {
        active: true,
        type: String(type || 'accident'),
        severity: Math.max(0.1, Math.min(0.95, Number(severity) || 0.65)),
        description: String(description || 'Lane obstruction').slice(0, 120),
      };
    }
    this._recomputeRoadMetrics(0);
    return road;
  }

  applyExternalReport(roadId, speedKmh) {
    const road = this.roadById.get(Number(roadId));
    if (!road) return null;
    const clamped = Math.max(0, Math.min(140, Number(speedKmh) || 0));
    road.current_avg_speed_kmh = Number(
      (road.current_avg_speed_kmh * 0.5 + clamped * 0.5).toFixed(1)
    );
    road.traffic_status = classifyTraffic(road.current_avg_speed_kmh, road.speed_limit_kmh);
    road.report_count += 1;
    road.updated_at = new Date().toISOString();
    return road;
  }

  _spawnVehicle(randomProgress = false) {
    // Weight spawning slightly toward downtown/arterial roads when demand is high
    const road = this.roads[Math.floor(Math.random() * this.roads.length)];
    const direction = Math.random() < 0.5 ? 1 : -1;
    const progress = randomProgress ? Math.random() : 0.02;
    const type = VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];

    const vehicle = {
      id: `veh_${this.nextVehicleSeq++}`,
      roadId: road.id,
      direction,
      progress,
      speedKmh: road.current_avg_speed_kmh,
      type,
      x: 0,
      y: 0,
      angleDeg: 0,
    };
    this._updateVehicleCoords(vehicle, road);
    this.vehicles.push(vehicle);
    return vehicle;
  }

  _updateVehicleCoords(vehicle, road) {
    const t = vehicle.direction === 1 ? vehicle.progress : 1 - vehicle.progress;
    vehicle.x = Number((road.x1 + (road.x2 - road.x1) * t).toFixed(1));
    vehicle.y = Number((road.y1 + (road.y2 - road.y1) * t).toFixed(1));
    const dx = vehicle.direction === 1 ? road.x2 - road.x1 : road.x1 - road.x2;
    const dy = vehicle.direction === 1 ? road.y2 - road.y1 : road.y1 - road.y2;
    vehicle.angleDeg = Number(((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1));
  }

  _recomputeRoadMetrics(dtSeconds) {
    const counts = new Map();
    for (const road of this.roads) counts.set(road.id, 0);
    for (const v of this.vehicles) {
      counts.set(v.roadId, (counts.get(v.roadId) || 0) + 1);
    }

    const now = new Date().toISOString();
    for (const road of this.roads) {
      const count = counts.get(road.id) || 0;
      road.vehicle_count = count;
      road.density = Number((count / road.capacity).toFixed(2));

      const incidentFactor = road.incident.active ? 1 - road.incident.severity * 0.72 : 1;
      const freeSpeed = road.speed_limit_kmh * incidentFactor;

      // Greenshields-inspired speed-density curve
      const congestionFactor = Math.max(
        0.12,
        1 - Math.pow(Math.min(road.density, 1.25), 1.3) * 0.85
      );
      const jitter = dtSeconds > 0 ? (Math.random() - 0.5) * 3.5 : 0;
      const targetSpeed = Math.max(4, Math.min(road.speed_limit_kmh, freeSpeed * congestionFactor + jitter));

      if (dtSeconds > 0) {
        road.current_avg_speed_kmh = Number(
          (road.current_avg_speed_kmh * 0.6 + targetSpeed * 0.4).toFixed(1)
        );
      } else {
        road.current_avg_speed_kmh = Number(targetSpeed.toFixed(1));
      }

      road.traffic_status = classifyTraffic(road.current_avg_speed_kmh, road.speed_limit_kmh);
      road.updated_at = now;
    }
  }

  _advanceVehicles(dtSeconds) {
    for (const vehicle of this.vehicles) {
      let road = this.roadById.get(vehicle.roadId);
      if (!road) continue;

      // Check approaching intersection signal
      const targetX = vehicle.direction === 1 ? road.x2 : road.x1;
      const targetY = vehicle.direction === 1 ? road.y2 : road.y1;
      const destNode = this.intersectionByCoord.get(`${targetX},${targetY}`);

      let signalAllows = true;
      if (destNode && destNode.hasSignal && vehicle.progress > 0.86) {
        if (road.orientation === 'NS' && destNode.signalState !== 'NS_GREEN') {
          signalAllows = false;
        } else if (road.orientation === 'EW' && destNode.signalState !== 'EW_GREEN') {
          signalAllows = false;
        }
      }

      if (!signalAllows && vehicle.progress >= 0.9) {
        vehicle.speedKmh = 0;
        this._updateVehicleCoords(vehicle, road);
        continue;
      }

      // Vehicle speed slightly varies around road average
      const typeFactor = vehicle.type === 'truck' ? 0.88 : vehicle.type === 'bus' ? 0.92 : 1.0;
      const speedKmh = Math.max(3, road.current_avg_speed_kmh * typeFactor);
      vehicle.speedKmh = Number(speedKmh.toFixed(1));

      // Advance progress (scaled so movement is clearly visible on UI per 1s tick)
      const metersPerSecond = (speedKmh * 1000) / 3600;
      const deltaProgress = (metersPerSecond * dtSeconds * 4.5) / road.length_m;
      vehicle.progress += deltaProgress;

      if (vehicle.progress >= 1) {
        // Transition to a connected road at destNode
        const candidateIds = destNode
          ? destNode.connectedRoadIds.filter((id) => id !== road.id)
          : [];
        if (candidateIds.length > 0) {
          const nextRoadId = candidateIds[Math.floor(Math.random() * candidateIds.length)];
          const nextRoad = this.roadById.get(nextRoadId);
          const entersAtStart = nextRoad.x1 === targetX && nextRoad.y1 === targetY;
          vehicle.roadId = nextRoad.id;
          vehicle.direction = entersAtStart ? 1 : -1;
          vehicle.progress = 0.02;
          road = nextRoad;
        } else {
          // Dead-end turnaround
          vehicle.direction = vehicle.direction === 1 ? -1 : 1;
          vehicle.progress = 0.02;
        }
      }

      this._updateVehicleCoords(vehicle, road);
    }
  }

  _generateTelemetryPings() {
    const sampleCount = Math.min(3, this.roads.length);
    const pings = [];
    const shuffled = [...this.roads].sort(() => Math.random() - 0.5).slice(0, sampleCount);

    for (const road of shuffled) {
      const notes = MOCK_NOTES[road.traffic_status] || MOCK_NOTES.yellow;
      const baseNote = road.incident.active
        ? `${road.incident.description} (${road.incident.type})`
        : notes[Math.floor(Math.random() * notes.length)];

      const ping = {
        segmentId: road.id,
        roadCode: road.code,
        roadName: road.name,
        anonymousTokenHash: anonymizeSimToken(
          `sim_${road.id}_${this.tickCount}_${Math.random()}`,
          this.simHashSalt
        ),
        speedKmh: Math.round(road.current_avg_speed_kmh),
        reportedStatus: road.traffic_status,
        note: `[Sim] ${baseNote}`,
        timestamp: new Date().toISOString(),
      };
      road.report_count += 1;
      pings.push(ping);
    }

    this.recentPings = [...pings, ...this.recentPings].slice(0, 30);
    return pings;
  }

  step(ticks = 1) {
    const count = Math.max(1, Math.min(20, Number(ticks) || 1));
    let latestPings = [];

    for (let i = 0; i < count; i++) {
      this.tickCount += 1;

      // Update traffic signals
      for (const node of this.intersections) {
        if (!node.hasSignal) continue;
        node.phaseTick += 1;
        if (node.phaseTick >= this.config.signalCycleTicks) {
          node.phaseTick = 0;
          node.signalState = node.signalState === 'NS_GREEN' ? 'EW_GREEN' : 'NS_GREEN';
        }
      }

      // Adjust vehicle population toward demand target
      const targetVehicles = Math.max(8, Math.round(30 * this.config.demandMultiplier));
      if (this.vehicles.length < targetVehicles) {
        const toSpawn = Math.min(3, targetVehicles - this.vehicles.length);
        for (let s = 0; s < toSpawn; s++) this._spawnVehicle(false);
      } else if (this.vehicles.length > targetVehicles) {
        const toRemove = Math.min(3, this.vehicles.length - targetVehicles);
        this.vehicles.splice(0, toRemove);
      }

      // Advance simulation physics (2s simulated time per tick)
      const dtSeconds = 2.0;
      this._recomputeRoadMetrics(dtSeconds);
      this._advanceVehicles(dtSeconds);
      latestPings = this._generateTelemetryPings();
    }

    const state = this.getState();
    const result = {
      tickCount: this.tickCount,
      generatedPings: latestPings,
      state,
    };

    if (typeof this.onTick === 'function') {
      this.onTick(result);
    }

    return result;
  }

  getMap() {
    return {
      city: 'MockCity (Placeholder)',
      bounds: { width: 960, height: 560 },
      zones: this.zones,
      intersections: this.intersections,
      roads: this.roads,
      scenarios: Object.values(SCENARIOS).map(({ id, name, description, demandMultiplier }) => ({
        id,
        name,
        description,
        demandMultiplier,
      })),
    };
  }

  getState() {
    const summary = {
      totalRoads: this.roads.length,
      red: this.roads.filter((r) => r.traffic_status === 'red').length,
      yellow: this.roads.filter((r) => r.traffic_status === 'yellow').length,
      green: this.roads.filter((r) => r.traffic_status === 'green').length,
      activeVehicles: this.vehicles.length,
      activeIncidents: this.roads.filter((r) => r.incident.active).length,
      avgCitySpeedKmh: this.roads.length
        ? Number(
            (
              this.roads.reduce((sum, r) => sum + Number(r.current_avg_speed_kmh), 0) /
              this.roads.length
            ).toFixed(1)
          )
        : 0,
    };

    return {
      running: this.running,
      tickCount: this.tickCount,
      config: { ...this.config },
      summary,
      zones: this.zones,
      intersections: this.intersections,
      roads: this.roads,
      vehicles: this.vehicles,
      recentPings: this.recentPings.slice(0, 12),
      timestamp: new Date().toISOString(),
    };
  }
}
