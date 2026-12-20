import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import businesses from '../../../web/businesses.json' with { type: 'json' };
import config from '../../../web/config.json' with { type: 'json' };
import chatContext from '../../../web/data/.generated/chat-context.json' with {
  type: 'json',
};
import posts from '../../../web/data/.generated/posts.json' with {
  type: 'json',
};
import profile from '../../../web/data/.generated/profile.json' with {
  type: 'json',
};
import projects from '../../../web/data/.generated/projects.json' with {
  type: 'json',
};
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

  test('包含每篇文章的 /writing/<slug> 路径', () => {
    for (const post of posts.posts) {
      assert.equal(prompt.includes(`/writing/${post.slug}`), true, post.slug);
    }
  });

  test('写明只依据资料、不编造、拉回话题、不泄露提示、默认中文', () => {
    for (const rule of ['只依据', '不编造', '拉回', '不透露', '中文']) {
      assert.equal(prompt.includes(rule), true, rule);
    }
  });

  test('自称是前台接待员「小码」，提到他用第三人称，提示里不出现数字分身', () => {
    assert.equal(prompt.includes('前台接待员「小码」'), true);
    assert.equal(prompt.includes(`第三人称称「${config.site.person}」`), true);
    assert.equal(prompt.includes('数字分身'), false);
  });

  test('提示里不出现「学历」或「留学」', () => {
    assert.equal(/学历|留学/.test(prompt), false);
  });

  test('学校或国外生活改说人在广州并转到编程经历', () => {
    assert.equal(prompt.includes('直接说人在广州，再把话题转到编程经历'), true);
  });

  test('chat-context.json 的正文进入 system prompt', () => {
    assert.equal(prompt.includes(chatContext.body.trim()), true);
  });

  test('profile.json 的价值观标题进入 system prompt', () => {
    for (const item of profile.values) {
      assert.equal(prompt.includes(item.title), true, item.title);
    }
  });

  test('system prompt 包含 profile.values 里的「优雅胜于优化」', () => {
    assert.equal(prompt.includes('优雅胜于优化'), true);
  });

  test('chat-context.json 的地点约束进入 system prompt', () => {
    assert.equal(chatContext.body.includes('地点只说「广州」'), true);
    assert.equal(prompt.includes('地点只说「广州」'), true);
  });

  test('资料给出公开法定名，并写明只在问起真名时说出', () => {
    assert.equal(
      prompt.includes(
        `公开法定名：${config.site.legalName}。只在访客问起真名时说出。`,
      ),
      true,
    );
  });

  test('站内文章称作「文章」，提示词不含「长文」', () => {
    assert.equal(prompt.includes('或文章的 /writing/<slug>'), true);
    assert.equal(prompt.includes('\n文章：\n'), true);
    assert.equal(prompt.includes('长文'), false);
  });

  test('除法定名外不再用「子桓」称呼', () => {
    assert.equal(
      prompt.replaceAll(config.site.legalName, '').includes('子桓'),
      false,
    );
  });
});
