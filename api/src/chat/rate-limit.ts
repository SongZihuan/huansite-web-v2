/** Workers Rate Limiting 绑定里用到的部分。 */
export type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

/**
 * 按访客 IP 计数。绑定缺失（本地 node 入口、测试）或调用出错时放行，
 * 不让限流本身把接口弄挂。
 */
export async function allowRequest(
  limiter: RateLimiter | undefined,
  ip: string | undefined,
): Promise<boolean> {
  if (!limiter) return true;
  try {
    const result = await limiter.limit({ key: `chat:${ip || 'unknown'}` });
    return result.success;
  } catch {
    return true;
  }
}
