export const formatNumber = (value: number): string => {
  if (!Number.isFinite(value)) {
    return '0';
  }

  return new Intl.NumberFormat('en-US').format(value);
};

export const formatPercentage = (value: number, digits = 1): string => {
  if (!Number.isFinite(value)) {
    return '0%';
  }

  return `${value.toFixed(digits)}%`;
};
