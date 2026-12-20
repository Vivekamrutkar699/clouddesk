const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (value) => (value ? dateTime.format(new Date(value)) : '—');

// Chart days are UTC calendar days, so they must not be shifted into local time.
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const formatDay = (date) => day.format(new Date(`${date}T00:00:00Z`));
