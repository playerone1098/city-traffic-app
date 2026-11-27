import React, { useEffect, useState, useCallback } from 'react';
import CityMap from './components/CityMap.jsx';

const ANON_STORAGE_KEY = 'metropulse_local_anon_id';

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

const STATUS_META = {
  red: { label: 'Traffic (Red)', short: 'Traffic', desc: 'Congested / Slow (< 18 km/h)' },
  yellow: { label: 'Moving (Yellow)', short: 'Moving', desc: 'Moderate flow (18–38 km/h)' },
  green: { label: 'Clear (Green)', short: 'Clear', desc: 'Free flow (> 38 km/h)' },
};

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

  const [autoSim, setAutoSim] = useState(false);
  const [anonClientId] = useState(() => getOrCreateLocalAnonId());

  const fetchTrafficData = useCallback(async () => {
    const params = new URLSearchParams();
    if (zoneFilter !== 'all') params.set('zone', zoneFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);

    const [healthRes, zonesRes, roadsRes] = await Promise.all([
      fetch('/api/health').then((r) => r.json()),
      fetch('/api/zones').then((r) => r.json()),
      fetch(`/api/roads?${params.toString()}`).then((r) => r.json()),
    ]);

    setHealth(healthRes);
    setZones(zonesRes.zones || []);
    setRoads(roadsRes.roads || []);
    if (roadsRes.summary) setSummary(roadsRes.summary);
  }, [zoneFilter, statusFilter]);

  const fetchRoadReports = useCallback(async (roadId) => {
    if (!roadId) return;
    const res = await fetch(`/api/roads/${roadId}/reports`);
    if (res.ok) {
      const data = await res.json();
      setSelectedReports(data.reports || []);
    }
  }, []);

  useEffect(() => {
    fetchTrafficData().catch((err) => console.error('Failed to load traffic data:', err));
  }, [fetchTrafficData]);

  useEffect(() => {
    fetchRoadReports(selectedRoadId).catch(() => {});
  }, [selectedRoadId, fetchRoadReports]);

  useEffect(() => {
    if (!autoSim) return undefined;
    const timer = setInterval(async () => {
      await fetch('/api/simulate', { method: 'POST' });
      await fetchTrafficData();
      await fetchRoadReports(selectedRoadId);
    }, 4000);
    return () => clearInterval(timer);
  }, [autoSim, fetchTrafficData, fetchRoadReports, selectedRoadId]);

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/reports', {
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
      setFeedback('Local API unreachable.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateTick = async () => {
    await fetch('/api/simulate', { method: 'POST' });
    await fetchTrafficData();
    await fetchRoadReports(selectedRoadId);
  };

  const selectedRoad = roads.find((r) => r.id === selectedRoadId) || roads[0] || null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-dot" />
          <div>
            <h1>MetroPulse</h1>
            <p className="subtitle">
              Local Offline City Traffic • Anonymous Crowd Telemetry (100% Mock Data)
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className={`badge ${health?.dbMode === 'postgresql' ? 'badge-pg' : 'badge-mem'}`}>
            DB: {health?.dbMode || 'connecting...'}
          </span>
          <span className="badge badge-offline">Offline Ready</span>
          <button type="button" className="btn btn-secondary" onClick={handleSimulateTick}>
            Simulate Pings
          </button>
          <button
            type="button"
            className={`btn ${autoSim ? 'btn-active' : 'btn-secondary'}`}
            onClick={() => setAutoSim((v) => !v)}
          >
            {autoSim ? 'Auto-Sim: ON' : 'Auto-Sim: OFF'}
          </button>
        </div>
      </header>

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
          <span className="kpi-label">Avg City Speed</span>
          <strong className="kpi-value">{summary.avgCitySpeedKmh} km/h</strong>
          <span className="kpi-sub">{summary.totalReports} anonymous pings</span>
        </div>
      </section>

      <main className="main-grid">
        <section className="map-panel card">
          <div className="panel-header">
            <div>
              <h2>Metroville Live Road Network</h2>
              <p className="muted">Click any road segment to inspect or report traffic</p>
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
          </div>
        </section>

        <aside className="sidebar">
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

          <div className="card">
            <h2>
              {selectedRoad ? `${selectedRoad.code}: ${selectedRoad.name}` : 'Road Details'}
            </h2>
            {selectedRoad && (
              <div className="road-meta">
                <span>Zone: {selectedRoad.zone_name}</span>
                <span>Limit: {selectedRoad.speed_limit_kmh} km/h</span>
                <span>Avg: {selectedRoad.current_avg_speed_kmh} km/h</span>
                <span className={`pill pill-${selectedRoad.traffic_status}`}>
                  {STATUS_META[selectedRoad.traffic_status]?.short}
                </span>
              </div>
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
        </aside>
      </main>
    </div>
  );
}
