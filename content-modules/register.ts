/**
 * 依赖输入：内容别名与仓库根级 content-generated；缺失时改用 stubs 空壳 JSON。
 * 目标输出：让 Node 在 typegen、测试和本地入口里解析 #posts 等内容别名。
 * 任务边界：只注册模块解析钩子，不跑同步脚本。
 */
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

registerHooks({
  resolve(specifier, context, nextResolve) {
    const file = MODULES[specifier];
    if (!file) return nextResolve(specifier, context);
    const generated = join(GENERATED, file);
    if (existsSync(generated)) {
      return { url: pathToFileURL(generated).href, shortCircuit: true };
    }
    if (process.env.CONTENT_ALLOW_STUBS === '1') {
      return {
        url: pathToFileURL(join(STUBS, file)).href,
        shortCircuit: true,
      };
    }
    throw new Error(`缺少 ${generated}，请先同步内容`);
  },
});
