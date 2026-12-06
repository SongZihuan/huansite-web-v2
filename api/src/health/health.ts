import type { Env, Hono } from 'hono';

export function registerHealth<E extends Env>(app: Hono<E>): void {
  app.get('/api/health', (c) => c.json({ status: 'ok' }));
}
