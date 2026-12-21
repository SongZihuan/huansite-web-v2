import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  isLocalServiceWorkerHost,
  registerServiceWorker,
  shouldRegisterServiceWorker,
} from './register-sw.ts';

describe('Service Worker 注册条件', () => {
  test('localhost 视为本地主机', () => {
    assert.equal(isLocalServiceWorkerHost('localhost'), true);
  });

  test('127.0.0.1 视为本地主机', () => {
    assert.equal(isLocalServiceWorkerHost('127.0.0.1'), true);
  });

  test('生产域名不是本地主机', () => {
    assert.equal(isLocalServiceWorkerHost('song-zh.com'), false);
  });

  test('没有 serviceWorker 时不注册', () => {
    assert.equal(shouldRegisterServiceWorker({}, 'song-zh.com'), false);
  });

  test('本地主机即使支持也不注册', () => {
    assert.equal(
      shouldRegisterServiceWorker(
        { serviceWorker: { register: async () => undefined } },
        'localhost',
      ),
      false,
    );
  });

  test('支持 Service Worker 的非本地主机允许注册', () => {
    assert.equal(
      shouldRegisterServiceWorker(
        { serviceWorker: { register: async () => undefined } },
        'song-zh.com',
      ),
      true,
    );
  });
});

describe('Service Worker 注册调用', () => {
  test('允许注册时请求 /sw.js', async () => {
    const calls: string[] = [];
    registerServiceWorker(
      {
        serviceWorker: {
          register: async (script) => {
            calls.push(script);
          },
        },
      },
      'song-zh.com',
    );
    await Promise.resolve();
    assert.deepEqual(calls, ['/sw.js']);
  });

  test('本地主机不调用 register', async () => {
    const calls: string[] = [];
    registerServiceWorker(
      {
        serviceWorker: {
          register: async (script) => {
            calls.push(script);
          },
        },
      },
      '127.0.0.1',
    );
    await Promise.resolve();
    assert.deepEqual(calls, []);
  });

  test('register 失败时不向外抛错', async () => {
    const result = registerServiceWorker(
      {
        serviceWorker: {
          register: async () => {
            throw new Error('denied');
          },
        },
      },
      'song-zh.com',
    );
    await Promise.resolve();
    assert.equal(result, undefined);
  });
});
