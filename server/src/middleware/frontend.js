import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

// The folder `npm run build` writes the React app to.
export const clientDistPath = fileURLToPath(new URL('../../../client/dist', import.meta.url));

export function requireFrontendBuild(dir) {
  if (!existsSync(path.join(dir, 'index.html'))) {
    throw new Error('The React build was not found. Run "npm run build" first, then "npm start".');
  }
}

// Serves the built React app. Call it after the /api routes, so those always win.
export function serveFrontend(app, dir) {
  const indexFile = path.join(dir, 'index.html');

  // File names under /assets contain a hash of their content, so they can be cached for good.
  app.use('/assets', express.static(path.join(dir, 'assets'), { immutable: true, maxAge: '1y', redirect: false }));
  app.use(express.static(dir, { index: false, redirect: false }));

  // React Router paths such as /tickets/new have no file behind them: send the app and let
  // the browser route. A last segment with a dot (app.js, favicon.ico, .gitkeep) is a file
  // request, so a missing one stays a 404.
  app.use((req, res, next) => {
    const isPage =
      (req.method === 'GET' || req.method === 'HEAD') && !path.basename(req.path).includes('.');
    if (!isPage) return next();

    res.sendFile(indexFile, { headers: { 'Cache-Control': 'no-cache' } }, (error) => {
      if (error) next(error);
    });
  });
}
