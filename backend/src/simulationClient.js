const DEFAULT_SIM_URL = process.env.SIMULATION_SERVICE_URL || 'http://127.0.0.1:4100';

export class SimulationClient {
  constructor(baseUrl = DEFAULT_SIM_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async _request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || 2500);

    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.error || `Simulation service HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  getHealth() {
    return this._request('/health');
  }

  getMap() {
    return this._request('/api/map');
  }

  getState() {
    return this._request('/api/state');
  }

  start() {
    return this._request('/api/simulation/start', { method: 'POST' });
  }

  pause() {
    return this._request('/api/simulation/pause', { method: 'POST' });
  }

  step(ticks = 1) {
    return this._request('/api/simulation/step', {
      method: 'POST',
      body: { ticks },
    });
  }

  reset(scenario = 'normal') {
    return this._request('/api/simulation/reset', {
      method: 'POST',
      body: { scenario },
    });
  }

  updateConfig(patch) {
    return this._request('/api/simulation/config', {
      method: 'PATCH',
      body: patch,
    });
  }

  setRoadIncident(roadId, payload) {
    return this._request(`/api/roads/${roadId}/incident`, {
      method: 'POST',
      body: payload,
    });
  }

  forwardTelemetryReport(segmentId, speedKmh) {
    return this._request('/api/telemetry/report', {
      method: 'POST',
      body: { segmentId, speedKmh },
    });
  }
}

export const simulationClient = new SimulationClient();
