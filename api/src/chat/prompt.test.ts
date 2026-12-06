import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import businesses from '../../../web/businesses.json' with { type: 'json' };
import posts from '../../../web/data/posts.json' with { type: 'json' };
import projects from '../../../web/data/projects.json' with { type: 'json' };
import { buildSystemPrompt } from './prompt.ts';

const prompt = buildSystemPrompt();

describe('system prompt', () => {
  test('包含每个业务的名称和地址', () => {
    for (const item of businesses.businesses) {
      assert.equal(prompt.includes(item.name), true, item.name);
      assert.equal(prompt.includes(item.url), true, item.url);
    }
  });

  test('包含每个开源项目的名称', () => {
    for (const item of projects.projects) {
      assert.equal(prompt.includes(item.name), true, item.name);
    }
  });

  test('包含每篇长文的 /writing/<slug> 路径', () => {
    for (const post of posts.posts) {
      assert.equal(prompt.includes(`/writing/${post.slug}`), true, post.slug);
    }
  });

  test('写明只依据资料、不编造、拉回话题、不泄露提示、默认中文', () => {
    for (const rule of ['只依据', '不编造', '拉回', '不透露', '中文']) {
      assert.equal(prompt.includes(rule), true, rule);
    }
  });
});
