/**
 * 依赖输入：仓库根级 content-generated 下的内容 JSON；缺失时按命令决定是否改用空壳占位。
 * 目标输出：把 #posts 等内容别名解析到生成物或类型检查用的空壳 JSON。
 * 任务边界：只做 Vite 解析，不跑同步脚本，不改 JSON 内容。
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

type ContentPlugin = {
  readonly name: string;
  readonly enforce: 'pre';
  configResolved(config: { readonly command: string }): void;
  resolveId(
    this: { error(message: string): never },
    id: string,
  ): string | undefined;
};

const MODULES: Readonly<Record<string, string>> = {
  '#projects': 'projects.json',
  '#social': 'x.json',
  '#posts': 'posts.json',
  '#background': 'profile.json',
  '#profile': 'profile.json',
  '#codehuan': 'codehuan.json',
  '#business': 'business.json',
  '#website': 'website.json',
  '#github-stats': 'github.json',
  '#x-stats': 'x.json',
  '#chat-context': 'chat-context.json',
  '#chat-persona': 'chat-persona.json',
};

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const GENERATED = join(ROOT, 'content-generated');
const STUBS = join(ROOT, 'content-modules/stubs');

export function contentModulesPlugin(): ContentPlugin {
  let allowStubs = true;
  return {
    name: 'content-modules',
    enforce: 'pre',
    configResolved(config) {
      allowStubs = config.command !== 'build';
    },
    resolveId(id) {
      const file = MODULES[id];
      if (!file) return;
      const generated = join(GENERATED, file);
      if (existsSync(generated)) return generated;
      if (!allowStubs) {
        this.error(`缺少 ${generated}，请先运行内容同步`);
      }
      return join(STUBS, file);
    },
  };
}
