/**
 * 依赖输入：浏览器 navigator.serviceWorker 与 location.hostname。
 * 目标输出：在支持 Service Worker 且非本地主机时注册 `/sw.js`。
 * 任务边界：不写内联脚本，不在 localhost / 127.0.0.1 / ::1 注册；
 *   注册失败静默忽略，不影响页面功能。
 */

export type ServiceWorkerRegister = {
  register: (script: string) => Promise<unknown>;
};

export type ServiceWorkerNavigator = {
  readonly serviceWorker?: ServiceWorkerRegister;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isLocalServiceWorkerHost(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname);
}

export function shouldRegisterServiceWorker(
  nav: ServiceWorkerNavigator | undefined,
  hostname: string,
): boolean {
  if (!nav?.serviceWorker) return false;
  return !isLocalServiceWorkerHost(hostname);
}

export function registerServiceWorker(
  nav: ServiceWorkerNavigator | undefined = globalThis.navigator,
  hostname: string = globalThis.location?.hostname ?? '',
): void {
  if (!shouldRegisterServiceWorker(nav, hostname) || !nav?.serviceWorker) {
    return;
  }
  void nav.serviceWorker.register('/sw.js').catch(() => {});
}
