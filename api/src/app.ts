import { Hono } from 'hono';
import { type ChatEnv, type ChatOptions, registerChat } from './chat/index.ts';
import { registerHealth } from './health/index.ts';
import {
  type PosthogProxyOptions,
  registerPosthogProxy,
} from './posthog/index.ts';

export type AppEnv = ChatEnv;

export function createApp(
  options: { chat?: ChatOptions; posthog?: PosthogProxyOptions } = {},
): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  registerHealth(app);
  registerChat(app, options.chat);
  registerPosthogProxy(app, options.posthog);
  return app;
}
