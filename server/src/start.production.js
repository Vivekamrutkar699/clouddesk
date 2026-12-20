// Entry point for `npm start`.
import { requireProductionMode } from './config/productionMode.js';

try {
  requireProductionMode(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

await import('./server.js');
