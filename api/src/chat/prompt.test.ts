import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import businesses from '../../../web/businesses.json' with { type: 'json' };
import config from '../../../web/config.json' with { type: 'json' };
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

  test('自称人物的数字分身，提到他用对外称呼', () => {
    assert.equal(
      prompt.includes(`你是「${config.site.person}的数字分身」`),
      true,
    );
    assert.equal(prompt.includes(`一律称「${config.site.person}」`), true);
  });

  test('资料给出公开法定名，并写明只在问起真名时说出', () => {
    assert.equal(
      prompt.includes(
        `公开法定名：${config.site.legalName}。只在访客问起真名时说出。`,
      ),
      true,
    );
  });

  test('除法定名外不再用「子桓」称呼', () => {
    assert.equal(
      prompt.replaceAll(config.site.legalName, '').includes('子桓'),
      false,
    );
  });
});
