/**
 * 依赖输入：PostHog 项目 token、待补发事件列表，以及由调用方注入的存储接口、Cookie 读取、
 *   navigator.sendBeacon 与 keepalive fetch 函数。
 * 目标输出：PostHog SDK 空闲加载完成前的跨页 sessionStorage 暂存队列、匿名 distinct_id
 *   解析与持久化、/hz/batch/ 兜底请求体构造，以及 sendBeacon + fetch keepalive 传输器。
 * 任务边界：纯逻辑模块，不直接访问浏览器全局对象，不 import posthog-js，不抛出存储或网络异常。
 */
import { POSTHOG_PROXY_PATH } from './office-analytics.ts';

export const POSTHOG_BEACON_PATH = `${POSTHOG_PROXY_PATH}/batch/`;
export const SITE_PENDING_STORAGE_KEY = 'huansite_ph_pending_v1';
export const POSTHOG_ANON_ID_STORAGE_KEY = 'huansite_ph_anon_id';
export const SITE_PENDING_TTL_MS = 5 * 60 * 1000;

export type StorageLike = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type PendingSiteEvent = {
  readonly id: string;
  readonly name: string;
  readonly properties: Record<string, unknown>;
  readonly at: Date;
};

export type BeaconTransport = (
  url: string,
  body: string,
) => boolean | Promise<boolean>;

export type BeaconNavigator = {
  readonly sendBeacon?: (url: string, data?: BodyInit | null) => boolean;
};

export type KeepaliveFetch = (
  input: string,
  init?: RequestInit,
) => Promise<{ readonly ok: boolean }>;

export type DistinctIdStore = {
  readonly localStorage?: StorageLike | null;
  readonly getCookie?: () => string;
  readonly randomId?: () => string;
};

type StoredPendingEvent = {
  readonly id: string;
  readonly name: string;
  readonly properties: Record<string, unknown>;
  readonly at: number;
};

/** 与 posthog-js 默认 persistence_name 保持一致的存储键名。 */
export function posthogPersistenceKey(token: string): string {
  const escaped = token
    .replace(/\+/g, 'PL')
    .replace(/\//g, 'SL')
    .replace(/=/g, 'EQ');
  return `ph_${escaped}_posthog`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractDistinctId(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed)) return null;
    const id = parsed.distinct_id;
    return typeof id === 'string' && id.trim().length > 0 ? id : null;
  } catch {
    return null;
  }
}

function readCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(prefix)) continue;
    const raw = trimmed.slice(prefix.length);
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

function safeGetItem(
  storage: StorageLike | null | undefined,
  key: string,
): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(
  storage: StorageLike | null | undefined,
  key: string,
  value: string,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(
  storage: StorageLike | null | undefined,
  key: string,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** 从 posthog-js 的 localStorage 或 cookie 中读取已有匿名 distinct_id。 */
export function readSdkDistinctId(
  token: string,
  store: DistinctIdStore,
): string | null {
  const key = posthogPersistenceKey(token);
  const fromStorage = extractDistinctId(safeGetItem(store.localStorage, key));
  if (fromStorage) return fromStorage;
  if (!store.getCookie) return null;
  try {
    const rawCookie = readCookieValue(store.getCookie(), key);
    return extractDistinctId(rawCookie);
  } catch {
    return null;
  }
}

/**
 * 仅在 SDK 尚未持久化 distinct_id 时返回兜底匿名 ID，
 * 供 posthog.init 通过 bootstrap.distinctID 衔接同一匿名访客。
 */
export function readBootstrapDistinctId(
  token: string,
  store: DistinctIdStore,
): string | null {
  if (readSdkDistinctId(token, store)) return null;
  const fallback = safeGetItem(store.localStorage, POSTHOG_ANON_ID_STORAGE_KEY);
  return fallback && fallback.trim().length > 0 ? fallback : null;
}

function generateAnonymousId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 12);
  return `anon-${time}-${rand}`;
}

/**
 * 解析用于兜底上报的匿名 distinct_id：
 * 优先复用 SDK 存储中的 ID，其次复用已持久化的兜底 ID，否则生成并持久化一个新 ID。
 */
export function createDistinctIdResolver(
  token: string,
  store: DistinctIdStore,
): () => string {
  let memoryId: string | null = null;
  return () => {
    const sdkId = readSdkDistinctId(token, store);
    if (sdkId) return sdkId;
    const saved = safeGetItem(store.localStorage, POSTHOG_ANON_ID_STORAGE_KEY);
    if (saved && saved.trim().length > 0) return saved;
    if (!memoryId) {
      memoryId = store.randomId ? store.randomId() : generateAnonymousId();
      safeSetItem(store.localStorage, POSTHOG_ANON_ID_STORAGE_KEY, memoryId);
    }
    return memoryId;
  };
}

function parseStoredItem(
  item: unknown,
  nowMs: number,
  ttlMs: number,
): PendingSiteEvent | null {
  if (!isPlainRecord(item)) return null;
  const { id, name, properties, at } = item;
  if (typeof id !== 'string' || !id) return null;
  if (typeof name !== 'string' || !name) return null;
  if (!isPlainRecord(properties)) return null;
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  if (nowMs - at > ttlMs) return null;
  return { id, name, properties, at: new Date(at) };
}

/** 从 sessionStorage 读取未过期且格式合法的待补发事件，按上限截断。 */
export function readPendingEvents(
  storage: StorageLike | null | undefined,
  nowMs: number,
  limit: number,
  ttlMs = SITE_PENDING_TTL_MS,
): PendingSiteEvent[] {
  const raw = safeGetItem(storage, SITE_PENDING_STORAGE_KEY);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(storage, SITE_PENDING_STORAGE_KEY);
    return [];
  }
  if (!Array.isArray(parsed)) {
    safeRemoveItem(storage, SITE_PENDING_STORAGE_KEY);
    return [];
  }
  const valid: PendingSiteEvent[] = [];
  for (const item of parsed) {
    const event = parseStoredItem(item, nowMs, ttlMs);
    if (event) valid.push(event);
  }
  return valid.slice(-limit);
}

/** 将待补发事件写入 sessionStorage；为空时清理存储键。 */
export function writePendingEvents(
  storage: StorageLike | null | undefined,
  events: readonly PendingSiteEvent[],
  limit: number,
): boolean {
  if (events.length === 0) {
    return safeRemoveItem(storage, SITE_PENDING_STORAGE_KEY);
  }
  const serialized: StoredPendingEvent[] = events.slice(-limit).map((e) => ({
    id: e.id,
    name: e.name,
    properties: e.properties,
    at: e.at.getTime(),
  }));
  try {
    return safeSetItem(
      storage,
      SITE_PENDING_STORAGE_KEY,
      JSON.stringify(serialized),
    );
  } catch {
    return false;
  }
}

/** 按顺序合并两批待补发事件并按 id 去重，超出上限时保留最新的条目。 */
export function mergePendingEvents(
  first: readonly PendingSiteEvent[],
  second: readonly PendingSiteEvent[],
  limit: number,
): PendingSiteEvent[] {
  const seen = new Set<string>();
  const merged: PendingSiteEvent[] = [];
  for (const event of [...first, ...second]) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    merged.push(event);
  }
  return merged.slice(-limit);
}

/** 从 sessionStorage 中删除指定 id 的事件，其余未过期条目保留。 */
export function removePendingEvents(
  storage: StorageLike | null | undefined,
  ids: ReadonlySet<string>,
  nowMs: number,
  limit: number,
  ttlMs = SITE_PENDING_TTL_MS,
): void {
  if (!storage || ids.size === 0) return;
  const remaining = readPendingEvents(storage, nowMs, limit, ttlMs).filter(
    (event) => !ids.has(event.id),
  );
  writePendingEvents(storage, remaining, limit);
}

/** 构造 PostHog /batch/ 兼容的批量采集请求体，保持 person_profiles: identified_only 语义。 */
export function buildPosthogBatchPayload(
  token: string,
  distinctId: string,
  events: readonly PendingSiteEvent[],
): string {
  return JSON.stringify({
    api_key: token,
    batch: events.map((event) => ({
      event: event.name,
      distinct_id: distinctId,
      timestamp: event.at.toISOString(),
      properties: {
        $process_person_profile: false,
        ...event.properties,
      },
    })),
  });
}

function trySendBeacon(
  nav: BeaconNavigator | null | undefined,
  url: string,
  body: string,
): boolean {
  if (typeof nav?.sendBeacon !== 'function') return false;
  try {
    const payload =
      typeof Blob === 'function'
        ? new Blob([body], { type: 'text/plain' })
        : body;
    return nav.sendBeacon(url, payload);
  } catch {
    return false;
  }
}

/** 优先使用 navigator.sendBeacon（text/plain 避免预检），不可用或返回 false 时降级 keepalive fetch。 */
export function createBeaconTransport(
  nav: BeaconNavigator | null | undefined,
  fetchImpl?: KeepaliveFetch,
): BeaconTransport {
  return (url, body) => {
    if (trySendBeacon(nav, url, body)) return true;
    if (typeof fetchImpl !== 'function') return false;
    try {
      return fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body,
        keepalive: true,
      }).then(
        (response) => Boolean(response?.ok),
        () => false,
      );
    } catch {
      return false;
    }
  };
}
