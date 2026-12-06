import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, loadEnv } from 'vite';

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
    plugins: [reactRouter()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: { '#github-data': githubData },
    },
    build: { assetsInlineLimit: 0 },
    server: {
      host: env.HOST || '127.0.0.1',
      port: Number(env.PORT || 5173),
      strictPort: true,
      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://127.0.0.1:8788',
          changeOrigin: false,
        },
      },
    },
  };
});
