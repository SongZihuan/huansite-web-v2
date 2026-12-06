import type { ExecutionContext } from 'hono';
import { type AppEnv, createApp } from './app.ts';

const app = createApp();

export default {
  fetch(
    request: Request,
    env?: AppEnv['Bindings'],
    ctx?: ExecutionContext,
  ): Response | Promise<Response> {
    return app.fetch(request, env, ctx);
  },
};
