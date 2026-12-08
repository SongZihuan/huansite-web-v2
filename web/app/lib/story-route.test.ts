import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { postPath, posts } from './posts.ts';
import {
  pathForStage,
  stageForPath,
  trimSlash,
  writingSlug,
} from './story-route.ts';

describe('单页体验的 URL 与场景', () => {
  test('/ 对应 desk', () => {
    assert.equal(stageForPath('/'), 'desk');
  });

  test('/office 与 /office/ 都对应 office', () => {
    assert.equal(stageForPath('/office'), 'office');
    assert.equal(stageForPath('/office/'), 'office');
  });

  test('/chat 对应 chat，/projects 对应 projects', () => {
    assert.equal(stageForPath('/chat'), 'chat');
    assert.equal(stageForPath('/projects'), 'projects');
  });

  test('已有长文的地址对应 chat', () => {
    for (const post of posts) {
      assert.equal(stageForPath(postPath(post)), 'chat', post.slug);
    }
  });

  test('未知长文与未知路径返回 null', () => {
    assert.equal(stageForPath('/writing/nope'), null);
    assert.equal(stageForPath('/nope'), null);
  });

  test('pathForStage 与 stageForPath 互逆', () => {
    for (const stage of ['desk', 'office', 'chat', 'projects'] as const) {
      assert.equal(stageForPath(pathForStage(stage)), stage);
    }
  });

  test('writingSlug 取出 /writing/indie-developer-agent 的 slug', () => {
    assert.equal(
      writingSlug('/writing/indie-developer-agent'),
      'indie-developer-agent',
    );
    assert.equal(writingSlug('/chat'), null);
  });

  test('trimSlash 去掉 /office/ 的尾斜杠，保留 /', () => {
    assert.equal(trimSlash('/office/'), '/office');
    assert.equal(trimSlash('/'), '/');
  });
});
