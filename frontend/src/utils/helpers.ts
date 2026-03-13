export function formatTime(value?: string | number | Date | null) {
  if (!value) {
    return '--';
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '--';
  }

  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatDistance(distance?: number | null) {
  if (distance === null || distance === undefined || Number.isNaN(distance)) {
    return '--';
  }

  if (distance < 1000) {
    return `${Math.round(distance)} m`;
  }

  return `${(distance / 1000).toFixed(1)} km`;
}