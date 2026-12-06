/**
 * 依赖输入：无。
 * 目标输出：GET /api/health 返回 {"status":"ok"}。
 * 任务边界：只报告进程可响应，不检查外部服务，也不读取密钥。
 */
export { registerHealth } from './health.ts';
