import { createDeepSeekProvider } from './deepseek.ts';
import type { ChatProvider, UpstreamFetch } from './provider.ts';

export const DEFAULT_PROVIDER = 'deepseek';

/** 选提供商要读的环境。各家的 key 都是 Worker secret，不进仓库。 */
export type ProviderEnv = {
  /** 提供商 id，缺省是 deepseek。 */
  CHAT_PROVIDER?: string;
  DEEPSEEK_API_KEY?: string;
};

type Factory = (
  env: ProviderEnv,
  fetch: UpstreamFetch,
) => ChatProvider | undefined;

/** 新增提供商只在这里加一项。 */
const factories: Readonly<Record<string, Factory>> = {
  deepseek: (env, fetch) => {
    const apiKey = env.DEEPSEEK_API_KEY?.trim();
    return apiKey ? createDeepSeekProvider({ apiKey, fetch }) : undefined;
  },
};

/** 按 CHAT_PROVIDER 选提供商。id 未知或缺 key 时返回 undefined，接口回 503。 */
export function selectProvider(
  env: ProviderEnv | undefined,
  fetch: UpstreamFetch,
): ChatProvider | undefined {
  const id = env?.CHAT_PROVIDER?.trim() || DEFAULT_PROVIDER;
  return Object.hasOwn(factories, id)
    ? factories[id]?.(env ?? {}, fetch)
    : undefined;
}
