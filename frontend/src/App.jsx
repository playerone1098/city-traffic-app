import React, { useEffect, useState, useCallback } from 'react';
import CityMap from './components/CityMap.jsx';
import { STATUS_META } from './utils/trafficUtils.js';

const ANON_STORAGE_KEY = 'metropulse_local_anon_id';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const apiUrl = (path) => `${API_BASE}${path}`;

function getOrCreateLocalAnonId() {
  try {
    let id = localStorage.getItem(ANON_STORAGE_KEY);
    if (!id) {
      id = `local_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      localStorage.setItem(ANON_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `ephemeral_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [zones, setZones] = useState([]);
  const [roads, setRoads] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    red: 0,
    yellow: 0,
    green: 0,
    avgCitySpeedKmh: 0,
    totalReports: 0,
  });

  // Simulation microservice state
  const [simState, setSimState] = useState(null);
  const [scenarios, setScenarios] = useState([
    { id: 'normal', name: 'Normal City Flow' },
    { id: 'rush_hour', name: 'Morning Rush Hour' },
    { id: 'incident', name: 'Major Corridor Incident' },
    { id: 'free_flow', name: 'Off-Peak Free Flow' },
  ]);

  const [zoneFilter, setZoneFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedRoadId, setSelectedRoadId] = useState(1);
  const [selectedReports, setSelectedReports] = useState([]);

  // Anonymous report form state
  const [reportStatus, setReportStatus] = useState('red');
  const [reportSpeed, setReportSpeed] = useState('');
  const [reportNote, setReportNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [anonClientId] = useState(() => getOrCreateLocalAnonId());

  const fetchTrafficData = useCallback(async () => {
    const params = new URLSearchParams();
    if (zoneFilter !== 'all') params.set('zone', zoneFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);

    const [healthRes, zonesRes, roadsRes, simRes] = await Promise.all([
      fetch(apiUrl('/api/health')).then((r) => r.json()),
      fetch(apiUrl('/api/zones')).then((r) => r.json()),
      fetch(apiUrl(`/api/roads?${params.toString()}`)).then((r) => r.json()),
      fetch(apiUrl('/api/simulation/state'))
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    setHealth(healthRes);
    setZones(zonesRes.zones || []);
    setRoads(roadsRes.roads || []);
    if (roadsRes.summary) setSummary(roadsRes.summary);
    if (simRes) setSimState(simRes);
  }, [zoneFilter, statusFilter]);

  const fetchSimulationMap = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/simulation/map'));
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.scenarios)) setScenarios(data.scenarios);
      }
    } catch {
      // Simulation microservice offline
    }
  }, []);

  const fetchRoadReports = useCallback(async (roadId) => {
    if (!roadId) return;
    const res = await fetch(apiUrl(`/api/roads/${roadId}/reports`));
    if (res.ok) {
      const data = await res.json();
      setSelectedReports(data.reports || []);
    }
  }, []);

  useEffect(() => {
    fetchTrafficData().catch((err) => console.error('Failed to load traffic data:', err));
    fetchSimulationMap();
  }, [fetchTrafficData, fetchSimulationMap]);

  useEffect(() => {
    fetchRoadReports(selectedRoadId).catch(() => {});
  }, [selectedRoadId, fetchRoadReports]);

  // Poll live simulation & road state periodically
  useEffect(() => {
    const intervalMs = simState?.running ? 1100 : 4000;
    const timer = setInterval(() => {
      fetchTrafficData().catch(() => {});
    }, intervalMs);
    return () => clearInterval(timer);
  }, [simState?.running, fetchTrafficData]);

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch(apiUrl('/api/reports'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segmentId: selectedRoadId,
          status: reportStatus,
          speedKmh: reportSpeed === '' ? undefined : Number(reportSpeed),
          note: reportNote,
          anonymousClientId: anonClientId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Could not submit report.');
      } else {
        setFeedback('Anonymous ping recorded. City map updated.');
        setReportNote('');
        setReportSpeed('');
        await fetchTrafficData();
        await fetchRoadReports(selectedRoadId);
      }
    } catch {
      setFeedback('Backend API unreachable.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSim = async () => {
    const endpoint = simState?.running ? '/api/simulation/pause' : '/api/simulation/start';
    await fetch(apiUrl(endpoint), { method: 'POST' });
    await fetchTrafficData();
  };

  const handleStepTick = async () => {
    await fetch(apiUrl('/api/simulation/step'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticks: 1 }),
    });
    await fetchTrafficData();
    await fetchRoadReports(selectedRoadId);
  };

  const handleScenarioChange = async (scenario) => {
    await fetch(apiUrl('/api/simulation/reset'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario }),
    });
    await fetchTrafficData();
  };

  const handleConfigChange = async (patch) => {
    await fetch(apiUrl('/api/simulation/config'), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    await fetchTrafficData();
  };

  const handleToggleIncident = async (road) => {
    if (!road) return;
    const nextActive = !road.incident?.active;
    await fetch(apiUrl(`/api/roads/${road.id}/incident`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        nextActive
          ? {
              active: true,
              type: 'accident',
              severity: 0.75,
              description: `Simulated lane blockage on ${road.code}`,
            }
          : { active: false }
      ),
    });
    await fetchTrafficData();
  };

  const selectedRoad = roads.find((r) => r.id === selectedRoadId) || roads[0] || null;
  const simConnected = Boolean(health?.simulationService?.connected && simState);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-dot" />
          <div>
            <h1>MetroPulse</h1>
            <p className="subtitle">
              100% Mock &amp; Placeholder Data • Local-Only Decoupled Map &amp; Traffic Simulation
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className={`badge ${health?.dbMode === 'postgresql' ? 'badge-pg' : 'badge-mem'}`}>
            DB: {health?.dbMode || 'connecting...'}
          </span>
          <span className={`badge ${simConnected ? 'badge-pg' : 'badge-mem'}`}>
            {simConnected
              ? `Sim Engine: ${simState.running ? 'Running' : 'Paused'} (#${simState.tickCount})`
              : 'Sim Engine: Offline'}
          </span>
          <span className="badge badge-offline">Offline Ready</span>
        </div>
      </header>

      <section className="sim-toolbar card">
        <div className="sim-controls-group">
          <button
            type="button"
            className={`btn ${simState?.running ? 'btn-active' : 'btn-primary'}`}
            onClick={handleToggleSim}
            disabled={!simConnected}
          >
            {simState?.running ? 'Pause Simulation' : 'Start Simulation'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleStepTick}
            disabled={!simConnected}
          >
            Step +1 Tick
          </button>
        </div>

        <div className="sim-controls-group">
          <label className="inline-control">
            <span>Scenario</span>
            <select
              value={simState?.config?.scenario || 'normal'}
              onChange={(e) => handleScenarioChange(e.target.value)}
              disabled={!simConnected}
            >
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-control">
            <span>Speed</span>
            <select
              value={simState?.config?.timeScale || 1}
              onChange={(e) => handleConfigChange({ timeScale: Number(e.target.value) })}
              disabled={!simConnected}
            >
              <option value={1}>1x</option>
              <option value={2}>2x</option>
              <option value={4}>4x</option>
            </select>
          </label>

          <label className="inline-control">
            <span>Demand</span>
            <select
              value={simState?.config?.demandMultiplier || 1}
              onChange={(e) =>
                handleConfigChange({ demandMultiplier: Number(e.target.value) })
              }
              disabled={!simConnected}
            >
              <option value={0.45}>Light (0.45x)</option>
              <option value={1}>Normal (1.0x)</option>
              <option value={1.45}>Busy (1.45x)</option>
              <option value={1.85}>Rush Hour (1.85x)</option>
            </select>
          </label>
        </div>
      </section>

      <section className="kpi-grid">
        <div className="kpi-card kpi-red">
          <span className="kpi-label">Traffic (Red)</span>
          <strong className="kpi-value">{summary.red}</strong>
          <span className="kpi-sub">Congested corridors</span>
        </div>
        <div className="kpi-card kpi-yellow">
          <span className="kpi-label">Moving (Yellow)</span>
          <strong className="kpi-value">{summary.yellow}</strong>
          <span className="kpi-sub">Moderate flow</span>
        </div>
        <div className="kpi-card kpi-green">
          <span className="kpi-label">Clear (Green)</span>
          <strong className="kpi-value">{summary.green}</strong>
          <span className="kpi-sub">Free-flowing roads</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Active Vehicles</span>
          <strong className="kpi-value">{simState?.summary?.activeVehicles ?? 0}</strong>
          <span className="kpi-sub">
            {simState?.summary?.activeIncidents ?? 0} active incidents
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Avg City Speed</span>
          <strong className="kpi-value">{summary.avgCitySpeedKmh} km/h</strong>
          <span className="kpi-sub">{summary.totalReports} recorded pings</span>
        </div>
      </section>

      <main className="main-grid">
        <section className="map-panel card">
          <div className="panel-header">
            <div>
              <h2>Metroville Live Road Network</h2>
              <p className="muted">
                Live vehicles, signalized intersections, and real-time congestion
              </p>
            </div>
            <div className="filters">
              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value)}
                aria-label="Filter by city zone"
              >
                <option value="all">All Districts</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.slug}>
                    {z.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by traffic status"
              >
                <option value="all">All Statuses</option>
                <option value="red">Red — Traffic</option>
                <option value="yellow">Yellow — Moving</option>
                <option value="green">Green — Clear</option>
              </select>
            </div>
          </div>

          <CityMap
            roads={roads}
            zones={zones}
            intersections={simState?.intersections || []}
            vehicles={simState?.vehicles || []}
            selectedRoadId={selectedRoadId}
            onSelectRoad={setSelectedRoadId}
          />

          <div className="legend">
            <span className="legend-item">
              <i className="dot dot-red" /> Red: Heavy Traffic / Jammed
            </span>
            <span className="legend-item">
              <i className="dot dot-yellow" /> Yellow: Moving Traffic
            </span>
            <span className="legend-item">
              <i className="dot dot-green" /> Green: Clear / Free Flow
            </span>
            <span className="legend-item">
              <i className="dot dot-vehicle" /> White/Cyan/Amber: Simulated Vehicles
            </span>
          </div>
        </section>

        <aside className="sidebar">
          <div className="card">
            <h2>
              {selectedRoad ? `${selectedRoad.code}: ${selectedRoad.name}` : 'Road Details'}
            </h2>
            {selectedRoad && (
              <>
                <div className="road-meta">
                  <span>Zone: {selectedRoad.zone_name}</span>
                  <span>Limit: {selectedRoad.speed_limit_kmh} km/h</span>
                  <span>Avg: {selectedRoad.current_avg_speed_kmh} km/h</span>
                  <span>Vehicles: {selectedRoad.vehicle_count ?? 0}</span>
                  <span className={`pill pill-${selectedRoad.traffic_status}`}>
                    {STATUS_META[selectedRoad.traffic_status]?.short}
                  </span>
                </div>
                <div className="incident-box">
                  {selectedRoad.incident?.active ? (
                    <p className="incident-alert">
                      ⚠ {selectedRoad.incident.description}
                    </p>
                  ) : (
                    <p className="muted">No active incidents on this corridor.</p>
                  )}
                  <button
                    type="button"
                    className={`btn ${selectedRoad.incident?.active ? 'btn-secondary' : 'btn-danger'}`}
                    onClick={() => handleToggleIncident(selectedRoad)}
                    disabled={!simConnected}
                  >
                    {selectedRoad.incident?.active ? 'Clear Incident' : 'Simulate Incident'}
                  </button>
                </div>
              </>
            )}

            <h3>Recent Anonymous Pings</h3>
            <ul className="feed-list">
              {selectedReports.length === 0 ? (
                <li className="muted">No anonymous pings recorded for this road yet.</li>
              ) : (
                selectedReports.map((rep) => (
                  <li key={rep.id} className="feed-item">
                    <div className="feed-top">
                      <code>{rep.anonymous_token_hash}</code>
                      <span className={`pill pill-${rep.reported_status}`}>
                        {rep.reported_speed_kmh} km/h
                      </span>
                    </div>
                    {rep.note && <p className="feed-note">{rep.note}</p>}
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="card">
            <h2>Submit Anonymous Report</h2>
            <p className="muted">
              No account, no IP stored. Local session ID:{' '}
              <code>{anonClientId.slice(0, 14)}...</code>
            </p>

            <form onSubmit={handleSubmitReport} className="report-form">
              <label>
                Road Segment
                <select
                  value={selectedRoadId}
                  onChange={(e) => setSelectedRoadId(Number(e.target.value))}
                >
                  {roads.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.name} ({r.zone_name})
                    </option>
                  ))}
                </select>
              </label>

              <div className="status-picker">
                {(['red', 'yellow', 'green']).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`status-btn status-${st} ${reportStatus === st ? 'active' : ''}`}
                    onClick={() => setReportStatus(st)}
                  >
                    {STATUS_META[st].short}
                  </button>
                ))}
              </div>
              <small className="muted">{STATUS_META[reportStatus].desc}</small>

              <label>
                Observed Speed (km/h, optional)
                <input
                  type="number"
                  min="0"
                  max="140"
                  placeholder="Auto-filled from status if blank"
                  value={reportSpeed}
                  onChange={(e) => setReportSpeed(e.target.value)}
                />
              </label>

              <label>
                Anonymous Note (optional)
                <input
                  type="text"
                  maxLength={120}
                  placeholder="e.g. Lane blocked near plaza"
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                />
              </label>

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send Anonymous Ping'}
              </button>

              {feedback && <p className="feedback">{feedback}</p>}
            </form>
          </div>
        </aside>
      </main>
    </div>
  );
}
