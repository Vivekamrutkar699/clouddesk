const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (value) => (value ? dateTime.format(new Date(value)) : '—');
