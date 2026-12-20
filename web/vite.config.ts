import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, loadEnv } from 'vite';
import { contentModulesPlugin } from '../content-modules/vite-plugin.ts';
import { formatShanghaiIsoDate } from './app/lib/date.ts';
import { siteNoindex, siteUrl } from './app/lib/site-url.ts';

// 构建期固定当天日期（Asia/Shanghai），保证预渲染 HTML 与客户端水合一致。
const buildDate = formatShanghaiIsoDate(new Date()) ?? '2026-01-01';

// 构建前抓取的 GitHub 数据。还没生成时读仓库里提交的种子快照。
const generatedGithub = fileURLToPath(
  new URL('./data/generated/github.json', import.meta.url),
);
const snapshotGithub = fileURLToPath(
  new URL('./data/github-snapshot.json', import.meta.url),
);
const githubData = existsSync(generatedGithub)
  ? generatedGithub
  : snapshotGithub;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [contentModulesPlugin(), reactRouter()],
    define: {
      __BUILD_DATE__: JSON.stringify(buildDate),
      // 导入 site-url.ts 时已按 SITE_URL、SITE_NOINDEX 解析（不合法时构建失败），
      // 注入后预渲染与客户端包拿到同一份值。
      __SITE_URL__: JSON.stringify(siteUrl),
      __SITE_NOINDEX__: JSON.stringify(siteNoindex),
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: { '#github-data': githubData },
    },
    build: { assetsInlineLimit: 0 },
    server: {
      host: env.HOST || '127.0.0.1',
      port: Number(env.PORT || 5173),
      strictPort: true,
      fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://127.0.0.1:8788',
          changeOrigin: false,
        },
      },
    },
  };
});
