export const STATUS_COLORS = {
  red: '#ef4444',
  yellow: '#f59e0b',
  green: '#22c55e',
};

export const STATUS_LABELS = {
  red: 'Traffic',
  yellow: 'Moving',
  green: 'Clear',
};

export const STATUS_META = {
  red: { label: 'Traffic (Red)', short: 'Traffic', desc: 'Congested / Slow (< 18 km/h)' },
  yellow: { label: 'Moving (Yellow)', short: 'Moving', desc: 'Moderate flow (18–38 km/h)' },
  green: { label: 'Clear (Green)', short: 'Clear', desc: 'Free flow (> 38 km/h)' },
};

export function getStatusColor(status) {
  return STATUS_COLORS[status] || STATUS_COLORS.green;
}

export function getStatusLabel(status) {
  return STATUS_LABELS[status] || STATUS_LABELS.green;
}
