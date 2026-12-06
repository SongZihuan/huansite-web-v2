import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createApp } from './app.ts';

const host = process.env.HOST || '127.0.0.1';
const parsedPort = Number(process.env.PORT);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8788;
const app = createApp();

const server = createServer((req, res) => {
  respond(req, res).catch(() => sendError(res));
});

server.listen(port, host, () => {
  console.log(`huansite API 已启动：http://${host}:${port}/api/health`);
});

async function respond(req: IncomingMessage, res: ServerResponse) {
  const headers = new Headers();
  for (let index = 0; index < req.rawHeaders.length; index += 2) {
    headers.append(
      req.rawHeaders[index] ?? '',
      req.rawHeaders[index + 1] ?? '',
    );
  }
  const request = new Request(requestUrl(headers, req.url), {
    method: req.method,
    headers,
  });
  const response = await app.fetch(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (!response.body) {
    res.end();
    return;
  }
  await pipeline(Readable.fromWeb(response.body), res);
}

function requestUrl(headers: Headers, url: string | undefined): string {
  const host = headers.get('host') ?? 'localhost';
  return `http://${host}${url ?? '/'}`;
}

function sendError(res: ServerResponse): void {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(500, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error: { code: 'internal_error' } }));
}
