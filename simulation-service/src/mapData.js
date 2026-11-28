export const ZONES = [
  { id: 1, slug: 'zone_alpha', name: 'Zone Alpha (Mock)', center_x: 480, center_y: 300 },
  { id: 2, slug: 'zone_beta', name: 'Zone Beta (Mock)', center_x: 760, center_y: 470 },
  { id: 3, slug: 'zone_gamma', name: 'Zone Gamma (Mock)', center_x: 480, center_y: 110 },
  { id: 4, slug: 'zone_delta', name: 'Zone Delta (Mock)', center_x: 190, center_y: 300 },
  { id: 5, slug: 'zone_epsilon', name: 'Zone Epsilon (Mock)', center_x: 760, center_y: 150 },
];

const RAW_ROADS = [
  { id: 1, code: 'SIM-01', name: 'Placeholder Corridor A1', zone_id: 1, zone_slug: 'zone_alpha', zone_name: 'Zone Alpha (Mock)', x1: 280, y1: 300, x2: 680, y2: 300, speed_limit_kmh: 50, lanes: 4, initial_speed_kmh: 14 },
  { id: 2, code: 'SIM-02', name: 'Placeholder Corridor A2', zone_id: 1, zone_slug: 'zone_alpha', zone_name: 'Zone Alpha (Mock)', x1: 480, y1: 150, x2: 480, y2: 460, speed_limit_kmh: 50, lanes: 4, initial_speed_kmh: 16 },
  { id: 3, code: 'SIM-03', name: 'Placeholder Artery B1', zone_id: 3, zone_slug: 'zone_gamma', zone_name: 'Zone Gamma (Mock)', x1: 240, y1: 150, x2: 720, y2: 150, speed_limit_kmh: 70, lanes: 4, initial_speed_kmh: 58 },
  { id: 4, code: 'SIM-04', name: 'Placeholder Artery B2', zone_id: 3, zone_slug: 'zone_gamma', zone_name: 'Zone Gamma (Mock)', x1: 280, y1: 70, x2: 680, y2: 70, speed_limit_kmh: 60, lanes: 2, initial_speed_kmh: 50 },
  { id: 5, code: 'SIM-05', name: 'Placeholder Loop C1', zone_id: 4, zone_slug: 'zone_delta', zone_name: 'Zone Delta (Mock)', x1: 140, y1: 150, x2: 140, y2: 460, speed_limit_kmh: 60, lanes: 3, initial_speed_kmh: 30 },
  { id: 6, code: 'SIM-06', name: 'Placeholder Link C2', zone_id: 4, zone_slug: 'zone_delta', zone_name: 'Zone Delta (Mock)', x1: 140, y1: 300, x2: 280, y2: 300, speed_limit_kmh: 50, lanes: 2, initial_speed_kmh: 28 },
  { id: 7, code: 'SIM-07', name: 'Placeholder Causeway D1', zone_id: 2, zone_slug: 'zone_beta', zone_name: 'Zone Beta (Mock)', x1: 480, y1: 460, x2: 820, y2: 460, speed_limit_kmh: 60, lanes: 4, initial_speed_kmh: 15 },
  { id: 8, code: 'SIM-08', name: 'Placeholder Connector D2', zone_id: 2, zone_slug: 'zone_beta', zone_name: 'Zone Beta (Mock)', x1: 720, y1: 300, x2: 820, y2: 460, speed_limit_kmh: 40, lanes: 2, initial_speed_kmh: 24 },
  { id: 9, code: 'SIM-09', name: 'Placeholder Bypass E1', zone_id: 5, zone_slug: 'zone_epsilon', zone_name: 'Zone Epsilon (Mock)', x1: 720, y1: 150, x2: 820, y2: 300, speed_limit_kmh: 60, lanes: 3, initial_speed_kmh: 52 },
  { id: 10, code: 'SIM-10', name: 'Placeholder Tunnel E2', zone_id: 5, zone_slug: 'zone_epsilon', zone_name: 'Zone Epsilon (Mock)', x1: 680, y1: 300, x2: 820, y2: 300, speed_limit_kmh: 50, lanes: 2, initial_speed_kmh: 44 },
  { id: 11, code: 'SIM-11', name: 'Placeholder Cross A3', zone_id: 1, zone_slug: 'zone_alpha', zone_name: 'Zone Alpha (Mock)', x1: 280, y1: 150, x2: 280, y2: 460, speed_limit_kmh: 50, lanes: 2, initial_speed_kmh: 28 },
  { id: 12, code: 'SIM-12', name: 'Placeholder Bypass D3', zone_id: 2, zone_slug: 'zone_beta', zone_name: 'Zone Beta (Mock)', x1: 140, y1: 460, x2: 480, y2: 460, speed_limit_kmh: 70, lanes: 4, initial_speed_kmh: 60 },
  { id: 13, code: 'SIM-13', name: 'Placeholder Link B3', zone_id: 3, zone_slug: 'zone_gamma', zone_name: 'Zone Gamma (Mock)', x1: 280, y1: 70, x2: 280, y2: 150, speed_limit_kmh: 50, lanes: 2, initial_speed_kmh: 42 },
  { id: 14, code: 'SIM-14', name: 'Placeholder Access E3', zone_id: 5, zone_slug: 'zone_epsilon', zone_name: 'Zone Epsilon (Mock)', x1: 680, y1: 150, x2: 680, y2: 300, speed_limit_kmh: 45, lanes: 2, initial_speed_kmh: 22 },
];

export const SCENARIOS = {
  normal: {
    id: 'normal',
    name: 'Normal City Flow',
    description: 'Balanced urban traffic across all five Metroville districts.',
    demandMultiplier: 1.0,
    targetVehicles: 30,
    incidents: [],
  },
  rush_hour: {
    id: 'rush_hour',
    name: 'Morning Rush Hour',
    description: 'High commuter volume with heavy Downtown & Harbor bottlenecks.',
    demandMultiplier: 1.85,
    targetVehicles: 56,
    incidents: [],
  },
  incident: {
    id: 'incident',
    name: 'Major Corridor Incident',
    description: 'Active lane closures on Central Grand Ave & Harbor Causeway.',
    demandMultiplier: 1.3,
    targetVehicles: 38,
    incidents: [
      { roadId: 1, type: 'accident', severity: 0.75, description: 'Two-lane collision near Civic Plaza' },
      { roadId: 7, type: 'construction', severity: 0.55, description: 'Utility repair lane closure' },
    ],
  },
  free_flow: {
    id: 'free_flow',
    name: 'Off-Peak Free Flow',
    description: 'Light late-evening traffic with open lanes citywide.',
    demandMultiplier: 0.45,
    targetVehicles: 14,
    incidents: [],
  },
};

export function createInitialRoads() {
  return RAW_ROADS.map((road) => {
    const dx = road.x2 - road.x1;
    const dy = road.y2 - road.y1;
    const pixelLength = Math.hypot(dx, dy);
    const lengthMeters = Math.max(250, Math.round(pixelLength * 4.5));
    const capacity = Math.max(4, Math.round((lengthMeters / 220) * road.lanes));
    const orientation = Math.abs(dx) >= Math.abs(dy) ? 'EW' : 'NS';

    return {
      ...road,
      length_m: lengthMeters,
      capacity,
      orientation,
      vehicle_count: 0,
      density: 0,
      current_avg_speed_kmh: road.initial_speed_kmh,
      traffic_status: 'yellow',
      report_count: 0,
      incident: {
        active: false,
        type: null,
        severity: 0,
        description: null,
      },
      updated_at: new Date().toISOString(),
    };
  });
}

export function buildIntersections(roads) {
  const nodeMap = new Map();

  for (const road of roads) {
    const startKey = `${road.x1},${road.y1}`;
    const endKey = `${road.x2},${road.y2}`;

    if (!nodeMap.has(startKey)) {
      nodeMap.set(startKey, {
        id: `int_${road.x1}_${road.y1}`,
        x: road.x1,
        y: road.y1,
        connectedRoadIds: [],
      });
    }
    if (!nodeMap.has(endKey)) {
      nodeMap.set(endKey, {
        id: `int_${road.x2}_${road.y2}`,
        x: road.x2,
        y: road.y2,
        connectedRoadIds: [],
      });
    }

    nodeMap.get(startKey).connectedRoadIds.push(road.id);
    nodeMap.get(endKey).connectedRoadIds.push(road.id);
  }

  return Array.from(nodeMap.values()).map((node, index) => {
    const hasSignal = node.connectedRoadIds.length >= 3;
    return {
      ...node,
      hasSignal,
      signalState: hasSignal ? (index % 2 === 0 ? 'NS_GREEN' : 'EW_GREEN') : 'ALL_GREEN',
      phaseTick: index * 2,
    };
  });
}
