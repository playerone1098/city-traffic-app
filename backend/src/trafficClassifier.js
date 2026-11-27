import crypto from 'node:crypto';

/**
 * Classifies traffic status based on speed relative to the road's speed limit.
 * - red: Heavy traffic / jammed
 * - yellow: Moving traffic / moderate
 * - green: Clear / free flow
 */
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

/**
 * Maps a user-selected status ('red' | 'yellow' | 'green') to a representative
 * mock speed (km/h) if no explicit speed was provided.
 */
export function defaultSpeedForStatus(status, speedLimitKmh = 50) {
  const limit = Math.max(20, Number(speedLimitKmh) || 50);
  if (status === 'red') return Math.round(limit * 0.2);
  if (status === 'yellow') return Math.round(limit * 0.5);
  return Math.round(limit * 0.9);
}

/**
 * Produces an irreversible, non-PII anonymous token hash using a local mock salt.
 */
export function anonymizeClientToken(rawClientId, salt) {
  const safeInput = String(rawClientId || `anon_${Math.random()}`);
  const digest = crypto
    .createHmac('sha256', String(salt || 'mock_local_salt'))
    .update(safeInput)
    .digest('hex');
  return `anon_${digest.slice(0, 12)}`;
}
