// Entry point for `npm run dev`. A NODE_ENV from the shell or .env takes priority.
process.env.NODE_ENV ??= 'development';

await import('./server.js');
