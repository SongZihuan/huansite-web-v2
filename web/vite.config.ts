import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { formatShanghaiIsoDate } from './app/lib/date.ts';

// 构建期固定当天日期（Asia/Shanghai），保证预渲染 HTML 与客户端水合一致。
const buildDate = formatShanghaiIsoDate(new Date()) ?? '2026-01-01';

// 构建前抓取的 GitHub 数据。还没生成时读仓库里提交的种子快照。
const generatedGithub = fileURLToPath(
  new URL('./data/generated/github.json', import.meta.url),
);
const snapshotGithub = fileURLToPath(
  new URL('./data/github-snapshot.json', import.meta.url),
);
const githubDataPath = existsSync(generatedGithub)
  ? generatedGithub
  : snapshotGithub;
const postsDataPath = fileURLToPath(
  new URL('./data/posts.json', import.meta.url),
);
const backgroundDataPath = fileURLToPath(
  new URL('./data/background.json', import.meta.url),
);

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function slimBackgroundText(text: string): string {
  let inIdentity = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const heading = /^##\s+([A-Z])\./.exec(line);
    if (heading?.[1]) {
      inIdentity = heading[1] === 'A';
      continue;
    }
    if (inIdentity && /^-\s*在.+/.test(line)) {
      return `## A. 身份\n${line}\n`;
    }
  }
  return '## A. 身份\n- 在广州。\n';
}

function loadPostSummaries(): string {
  const raw = readJson(postsDataPath);
  const list = Array.isArray(raw.posts) ? raw.posts : [];
  const summaries = list.map((item) => {
    const post = item as Record<string, unknown>;
    return {
      slug: post.slug,
      title: post.title,
      description: post.description,
      ...(post.publishedAt ? { publishedAt: post.publishedAt } : {}),
      ...(post.updatedAt ? { updatedAt: post.updatedAt } : {}),
    };
  });
  return `export default ${JSON.stringify({ posts: summaries })};`;
}

function loadGithubRepos(): string {
  const raw = readJson(githubDataPath);
  return `export default ${JSON.stringify({
    generatedAt: raw.generatedAt ?? null,
    repos: raw.repos ?? {},
    contributions: null,
  })};`;
}

function loadGithubContributions(): string {
  const raw = readJson(githubDataPath);
  return `export default ${JSON.stringify({
    generatedAt: raw.generatedAt ?? null,
    repos: {},
    contributions: raw.contributions ?? null,
  })};`;
}

function loadBackgroundLocation(): string {
  const raw = readJson(backgroundDataPath);
  const text = typeof raw.text === 'string' ? raw.text : '';
  return `export default ${JSON.stringify({ text: slimBackgroundText(text) })};`;
}

type SlimRule = {
  readonly specifier: string;
  readonly importerSuffix: string;
  readonly virtualId: string;
  readonly load: () => string;
};

const SLIM_RULES: readonly SlimRule[] = [
  {
    specifier: '#posts',
    importerSuffix: '/app/lib/post-summaries.ts',
    virtualId: '\0slim:posts-summaries',
    load: loadPostSummaries,
  },
  {
    specifier: '#github-data',
    importerSuffix: '/app/lib/github-repos.ts',
    virtualId: '\0slim:github-repos',
    load: loadGithubRepos,
  },
  {
    specifier: '#github-data',
    importerSuffix: '/app/lib/github-contributions.ts',
    virtualId: '\0slim:github-contributions',
    load: loadGithubContributions,
  },
  {
    specifier: '#background',
    importerSuffix: '/app/lib/background-location.ts',
    virtualId: '\0slim:background-location',
    load: loadBackgroundLocation,
  },
];

/**
 * 构建期把只读子集的轻量模块裁剪为最小 JSON 切片，避免文章正文、
 * GitHub 贡献日历或完整背景资料进入不需要它们的页面首包。
 */
function slimDataModules(): Plugin {
  return {
    name: 'huansite-slim-data-modules',
    enforce: 'pre',
    resolveId(id, importer) {
      if (importer) {
        const norm = importer.replaceAll('\\', '/');
        const rule = SLIM_RULES.find(
          (item) => item.specifier === id && norm.endsWith(item.importerSuffix),
        );
        if (rule) return rule.virtualId;
      }
      if (id === '#github-data') return githubDataPath;
      return null;
    },
    load(id) {
      const rule = SLIM_RULES.find((item) => item.virtualId === id);
      return rule ? rule.load() : null;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [slimDataModules(), reactRouter()],
    define: {
      __BUILD_DATE__: JSON.stringify(buildDate),
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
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
