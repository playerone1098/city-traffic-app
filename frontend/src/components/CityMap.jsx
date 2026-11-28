import React from 'react';
import { getStatusColor, getStatusLabel } from '../utils/trafficUtils.js';

const FLOW_DURATION = {
  red: '9s',
  yellow: '4.5s',
  green: '2.2s',
};

const VEHICLE_STYLE = {
  car: { width: 10, height: 6, fill: '#f8fafc' },
  bus: { width: 14, height: 7, fill: '#38bdf8' },
  truck: { width: 13, height: 7, fill: '#fbbf24' },
};

export default function CityMap({
  roads,
  zones,
  intersections = [],
  vehicles = [],
  selectedRoadId,
  onSelectRoad,
}) {
  // Collect unique intersection points for street junctions
  const junctions = new Map();
  roads.forEach((r) => {
    junctions.set(`${r.x1},${r.y1}`, { x: r.x1, y: r.y1 });
    junctions.set(`${r.x2},${r.y2}`, { x: r.x2, y: r.y2 });
  });

  const visibleRoadIds = new Set(roads.map((r) => r.id));
  const visibleVehicles = vehicles.filter((v) => visibleRoadIds.has(v.roadId));

  return (
    <div className="map-container">
      <svg
        viewBox="0 0 960 560"
        className="city-svg"
        role="img"
        aria-label="Interactive offline traffic simulation map of fictional Metroville"
      >
        <defs>
          <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(148, 163, 184, 0.08)"
              strokeWidth="1"
            />
          </pattern>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Background & Grid */}
        <rect width="960" height="560" fill="#0b1120" rx="14" />
        <rect width="960" height="560" fill="url(#cityGrid)" rx="14" />

        {/* Fictional Metro Bay Water Feature */}
        <path
          d="M 620 560 Q 700 495 820 500 L 960 470 L 960 560 Z"
          fill="rgba(14, 116, 144, 0.22)"
          stroke="rgba(56, 189, 248, 0.25)"
          strokeWidth="1.5"
        />
        <text x="845" y="538" className="water-label">
          MOCK BAY (PLACEHOLDER)
        </text>

        {/* District Zone Labels */}
        {zones.map((z) => (
          <g key={z.id} className="zone-badge">
            <text x={z.center_x} y={z.center_y - 24} textAnchor="middle" className="zone-label">
              {z.name.toUpperCase()}
            </text>
          </g>
        ))}

        {/* Road Segments */}
        {roads.map((road) => {
          const color = getStatusColor(road.traffic_status);
          const statusLabel = getStatusLabel(road.traffic_status);
          const isSelected = road.id === selectedRoadId;
          const midX = (road.x1 + road.x2) / 2;
          const midY = (road.y1 + road.y2) / 2;
          const pathId = `road-path-${road.id}`;
          const pathD = `M ${road.x1} ${road.y1} L ${road.x2} ${road.y2}`;
          const hasIncident = Boolean(road.incident?.active);

          return (
            <g
              key={road.id}
              className={`road-group ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectRoad(road.id)}
            >
              {/* Outer casing */}
              <path
                id={pathId}
                d={pathD}
                stroke={isSelected ? '#ffffff' : '#1e293b'}
                strokeWidth={isSelected ? 18 : 14}
                strokeLinecap="round"
                fill="none"
              />

              {/* Status-colored traffic line */}
              <path
                d={pathD}
                stroke={color}
                strokeWidth={8}
                strokeLinecap="round"
                fill="none"
                filter={isSelected ? 'url(#glow)' : undefined}
              />

              {/* Animated directional traffic pulse (fallback when no live vehicles) */}
              {visibleVehicles.length === 0 && (
                <circle r="3.5" fill="#f8fafc" opacity="0.9">
                  <animateMotion
                    dur={FLOW_DURATION[road.traffic_status] || '3s'}
                    repeatCount="indefinite"
                    path={pathD}
                  />
                </circle>
              )}

              {/* Road code & speed pill */}
              <g transform={`translate(${midX}, ${midY})`}>
                <rect
                  x="-40"
                  y="-14"
                  width="80"
                  height="28"
                  rx="6"
                  fill="#0f172a"
                  stroke={hasIncident ? '#ef4444' : color}
                  strokeWidth={hasIncident ? '2' : '1.5'}
                />
                <text y="-1" textAnchor="middle" className="road-pill-code">
                  {road.code}{hasIncident ? ' ⚠' : ''}
                </text>
                <text y="9" textAnchor="middle" className="road-pill-speed" fill={color}>
                  {Math.round(road.current_avg_speed_kmh)} km/h • {statusLabel}
                </text>
              </g>
            </g>
          );
        })}

        {/* Live Simulated Vehicles */}
        <g className="vehicles-layer" pointerEvents="none">
          {visibleVehicles.map((v) => {
            const style = VEHICLE_STYLE[v.type] || VEHICLE_STYLE.car;
            return (
              <g
                key={v.id}
                className="sim-vehicle"
                style={{
                  transform: `translate(${v.x}px, ${v.y}px) rotate(${v.angleDeg}deg)`,
                }}
              >
                <rect
                  x={-style.width / 2}
                  y={-style.height / 2}
                  width={style.width}
                  height={style.height}
                  rx="2"
                  fill={style.fill}
                  stroke="#020617"
                  strokeWidth="1"
                />
                <circle cx={style.width / 2 - 1} cy={0} r="1.2" fill="#fef08a" />
              </g>
            );
          })}
        </g>

        {/* Intersection Nodes & Traffic Signals */}
        {intersections.length > 0
          ? intersections.map((node) => (
              <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                <circle
                  r={node.hasSignal ? 7 : 5}
                  fill="#0f172a"
                  stroke={node.hasSignal ? '#94a3b8' : '#64748b'}
                  strokeWidth="2"
                />
                {node.hasSignal && (
                  <>
                    <line
                      x1="-5"
                      y1="0"
                      x2="5"
                      y2="0"
                      stroke={node.signalState === 'EW_GREEN' ? '#22c55e' : '#ef4444'}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="0"
                      y1="-5"
                      x2="0"
                      y2="5"
                      stroke={node.signalState === 'NS_GREEN' ? '#22c55e' : '#ef4444'}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            ))
          : Array.from(junctions.values()).map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="5"
                fill="#0f172a"
                stroke="#64748b"
                strokeWidth="2"
              />
            ))}
      </svg>
    </div>
  );
}
