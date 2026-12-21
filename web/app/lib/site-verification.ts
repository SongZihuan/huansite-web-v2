/**
 * 站长平台 HTML 标签验证（百度、Yandex）。
 * 依赖输入：config/config.json 的 site.baiduSiteVerification、site.yandexVerification。
 *   没配置、不是字符串或去掉首尾空白后为空时不输出对应的验证 meta。
 */

import config from '@huansite/config' with { type: 'json' };
import { createElement, Fragment } from 'react';

const site = config.site as {
  baiduSiteVerification?: unknown;
  yandexVerification?: unknown;
};

export function resolveSiteVerification(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/** 有验证码时渲染 <meta name content>，否则什么都不渲染。 */
export function SiteVerificationMeta({
  name,
  value,
}: {
  name: string;
  value: unknown;
}) {
  const content = resolveSiteVerification(value);
  return content ? createElement('meta', { name, content }) : null;
}

/** 按站点配置输出百度与 Yandex 的验证 meta；未配置的跳过。 */
export function SiteVerificationMetas(props: {
  baidu?: unknown;
  yandex?: unknown;
}) {
  const baidu = 'baidu' in props ? props.baidu : site.baiduSiteVerification;
  const yandex = 'yandex' in props ? props.yandex : site.yandexVerification;
  return createElement(
    Fragment,
    null,
    createElement(SiteVerificationMeta, {
      name: 'baidu-site-verification',
      value: baidu,
    }),
    createElement(SiteVerificationMeta, {
      name: 'yandex-verification',
      value: yandex,
    }),
  );
}
