import { Hono } from 'hono';
import { type ChatEnv, type ChatOptions, registerChat } from './chat/index.ts';
import { registerHealth } from './health/index.ts';

export type AppEnv = ChatEnv;

export function createApp(options: { chat?: ChatOptions } = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  registerHealth(app);
  registerChat(app, options.chat);
  return app;
}
