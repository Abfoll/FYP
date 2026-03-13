type TranslationValues = Record<string, string | number>;

function interpolate(template: string, values?: TranslationValues) {
  if (!values) {
    return template;
  }

  return Object.entries(values).reduce((result, [key, value]) => {
    return result.replace(new RegExp(`{{\\s*${key}\\s*}}`, 'g'), String(value));
  }, template);
}

const FALLBACK_LABELS: Record<string, string> = {
  welcome: 'Welcome',
  trackYourChildren: 'Track your children in real time',
  selectChild: 'Select a child',
  noLocationAvailable: 'Location is not available yet',
  myChildren: 'My Children',
  seeAll: 'See all',
  request: 'Request',
  rateDriver: 'Rate driver',
  schedule: 'Schedule',
  emergency: 'Emergency',
  cancel: 'Cancel',
  error: 'Error',
  view: 'View',
  dismiss: 'Dismiss'
};

export function useTranslation() {
  return {
    t: (key: string, values?: TranslationValues) => interpolate(FALLBACK_LABELS[key] ?? key, values)
  };
}