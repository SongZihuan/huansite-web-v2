import { Hono } from 'hono';
import { registerHealth } from './health/index.ts';

export function createApp(): Hono {
  const app = new Hono();
  registerHealth(app);
  return app;
}
