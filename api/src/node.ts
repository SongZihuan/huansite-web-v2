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
// 本地进程没有 Rate Limiting 和 D1 绑定，限流与每日上限自动跳过。密钥从环境变量读，不打印。
const env = {
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
  CHAT_PROVIDER: process.env.CHAT_PROVIDER,
};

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
  // 访客断开时中止请求，对话接口据此取消上游。
  const abort = new AbortController();
  res.on('close', () => abort.abort());
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const request = new Request(requestUrl(headers, req.url), {
    method: req.method,
    headers,
    body: hasBody ? (Readable.toWeb(req) as ReadableStream<Uint8Array>) : null,
    signal: abort.signal,
    duplex: 'half',
  } as RequestInit);
  const response = await app.fetch(request, env);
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
