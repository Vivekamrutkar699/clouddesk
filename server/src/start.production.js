// Entry point for `npm start`. A NODE_ENV from the shell or .env takes priority.
process.env.NODE_ENV ??= 'production';

await import('./server.js');
