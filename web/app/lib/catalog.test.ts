import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import githubGenerated from '#github-stats' with { type: 'json' };
import projectsData from '#projects' with { type: 'json' };
import {
  buildCatalog,
  catalog,
  catalogCategories,
  filterCatalog,
  formatDate,
  githubData,
  languageSlug,
  latestCommitDate,
  projectItem,
} from './catalog.ts';
import { emptyGithubData } from './github-data.ts';

const entry = {
  repo: 'web-301',
  name: '域名跳转服务',
  summary: '一句话',
  category: '网络工具',
  language: 'Go',
};

describe('项目目录', () => {
  test('抓取到的语言覆盖白名单里的语言', () => {
    const item = projectItem('SongZihuan', entry, {
      ...emptyGithubData,
      repos: {
        'SongZihuan/web-301': {
          stars: 1,
          language: 'Rust',
          committedAt: null,
          description: null,
          url: 'https://github.com/SongZihuan/web-301',
        },
      },
    });
    assert.equal(item.language, 'Rust');
  });

  test('没有抓取数据时链接指向 GitHub 仓库地址', () => {
    const item = projectItem('SongZihuan', entry, emptyGithubData);
    assert.equal(item.url, 'https://github.com/SongZihuan/web-301');
  });

  test('有 summary 时简介用白名单里的中文，不用 GitHub 描述', () => {
    const item = projectItem('SongZihuan', entry, {
      ...emptyGithubData,
      repos: {
        'SongZihuan/web-301': {
          stars: 1,
          language: 'Go',
          committedAt: null,
          description: 'GitHub 上的仓库描述',
          url: 'https://github.com/SongZihuan/web-301',
        },
      },
    });
    assert.equal(item.description, '一句话');
  });

  test('没有 summary 时简介用 GitHub 描述', () => {
    const item = projectItem(
      'SongZihuan',
      { ...entry, summary: '  ' },
      {
        ...emptyGithubData,
        repos: {
          'SongZihuan/web-301': {
            stars: 1,
            language: 'Go',
            committedAt: null,
            description: 'GitHub 上的仓库描述',
            url: 'https://github.com/SongZihuan/web-301',
          },
        },
      },
    );
    assert.equal(item.description, 'GitHub 上的仓库描述');
  });

  test('没有抓取数据时 stars 是 null', () => {
    const item = projectItem('SongZihuan', entry, emptyGithubData);
    assert.equal(item.stars, null);
  });

  test('githubData.generatedAt 与同步后的 github.json 一致', () => {
    assert.equal(githubData.generatedAt, githubGenerated.generatedAt);
  });

  test('目录只含白名单里的开源项目', () => {
    assert.equal(catalog.length, projectsData.projects.length);
    assert.deepEqual(
      catalog.map((item) => item.kind),
      projectsData.projects.map(() => 'open-source'),
    );
  });

  test('按语言筛选只留下该语言', () => {
    const items = buildCatalog({
      owner: 'SongZihuan',
      projects: [entry, { ...entry, repo: 'HBlog', language: 'Python' }],
      github: emptyGithubData,
    });
    assert.deepEqual(
      filterCatalog(items, 'lang:Python').map((item) => item.id),
      ['SongZihuan/HBlog'],
    );
  });

  test('目录顺序与生成后 projects.json 的数组顺序一致', () => {
    assert.deepEqual(
      catalog.map((item) => item.id),
      projectsData.projects.map((item) => `${projectsData.owner}/${item.repo}`),
    );
  });

  test('C++ 的类名后缀是 c-plus-plus', () => {
    assert.equal(languageSlug('C++'), 'c-plus-plus');
  });

  test('catalogCategories 按首次出现顺序统计各分类数量与首个仓库', () => {
    const categories = catalogCategories(catalog);
    assert.equal(categories[0]?.category, catalog[0]?.category);
    assert.equal(categories[0]?.firstRepo, catalog[0]?.repo);
    assert.equal(
      categories.reduce((sum, item) => sum + item.count, 0),
      catalog.length,
    );
  });

  test('formatDate 按 Asia/Shanghai 时区格式化最后提交日期', () => {
    assert.equal(formatDate('2026-11-29T16:00:00Z'), '2026-11-30');
    assert.equal(formatDate('2026-11-29T15:59:59Z'), '2026-11-29');
    assert.equal(formatDate(null), null);
  });

  test('latestCommitDate 返回最新提交日期 YYYY-MM-DD', () => {
    const latest = latestCommitDate(catalog);
    assert.equal(latest === null || /^\d{4}-\d{2}-\d{2}$/.test(latest), true);
  });
});
