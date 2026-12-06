import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import projectsData from '#projects' with { type: 'json' };
import {
  buildCatalog,
  catalog,
  featuredProjects,
  filterCatalog,
  languageSlug,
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
          pushedAt: null,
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

  test('没有抓取数据时 stars 是 null', () => {
    const item = projectItem('SongZihuan', entry, emptyGithubData);
    assert.equal(item.stars, null);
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

  test('精选项目是 3 个开源项目', () => {
    const featured = featuredProjects(catalog);
    assert.deepEqual(
      featured.map((item) => item.kind),
      ['open-source', 'open-source', 'open-source'],
    );
  });

  test('C++ 的类名后缀是 c-plus-plus', () => {
    assert.equal(languageSlug('C++'), 'c-plus-plus');
  });
});
