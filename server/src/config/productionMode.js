// `npm start` must never run with development security settings.
// An unset NODE_ENV becomes production; any other value is refused.
export function requireProductionMode(source) {
  if (source.NODE_ENV !== undefined && source.NODE_ENV !== 'production') {
    throw new Error(
      `npm start runs in production, but NODE_ENV is "${source.NODE_ENV}" (from the shell or server/.env). ` +
        'Remove it or set it to production. For local development use npm run dev.',
    );
  }
  source.NODE_ENV = 'production';
}
