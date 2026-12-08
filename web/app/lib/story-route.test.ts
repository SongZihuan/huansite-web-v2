import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { officePostPath, posts } from './posts.ts';
import {
  pathForStage,
  stageForPath,
  trimSlash,
  writingSlug,
} from './story-route.ts';

describe('3D 体验的 URL 与场景（/office 前缀）', () => {
  test('/office 对应 desk', () => {
    assert.equal(stageForPath('/office'), 'desk');
    assert.equal(stageForPath('/office/'), 'desk');
  });

  test('/office/floor 对应 office', () => {
    assert.equal(stageForPath('/office/floor'), 'office');
    assert.equal(stageForPath('/office/floor/'), 'office');
  });

  test('/office/chat 对应 chat，/office/projects 对应 projects', () => {
    assert.equal(stageForPath('/office/chat'), 'chat');
    assert.equal(stageForPath('/office/projects'), 'projects');
  });

  test('3D 体验内已有长文的地址对应 chat', () => {
    for (const post of posts) {
      assert.equal(stageForPath(officePostPath(post)), 'chat', post.slug);
    }
  });

  test('官网页面、未知长文与未知路径返回 null', () => {
    assert.equal(stageForPath('/'), null);
    assert.equal(stageForPath('/about'), null);
    assert.equal(stageForPath('/projects'), null);
    assert.equal(stageForPath('/writing'), null);
    assert.equal(stageForPath('/writing/indie-developer-agent'), null);
    assert.equal(stageForPath('/office/writing/nope'), null);
    assert.equal(stageForPath('/nope'), null);
  });

  test('pathForStage 与 stageForPath 互逆', () => {
    for (const stage of ['desk', 'office', 'chat', 'projects'] as const) {
      assert.equal(stageForPath(pathForStage(stage)), stage);
    }
  });

  test('writingSlug 取出 /office/writing/indie-developer-agent 的 slug', () => {
    assert.equal(
      writingSlug('/office/writing/indie-developer-agent'),
      'indie-developer-agent',
    );
    assert.equal(writingSlug('/writing/indie-developer-agent'), null);
    assert.equal(writingSlug('/office/chat'), null);
  });

  test('trimSlash 去掉 /office/ 的尾斜杠，保留 /', () => {
    assert.equal(trimSlash('/office/'), '/office');
    assert.equal(trimSlash('/'), '/');
  });
});
