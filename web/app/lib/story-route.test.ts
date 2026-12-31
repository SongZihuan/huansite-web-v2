import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { officePostPath, posts } from './posts.ts';
import {
  pathForStage,
  stageForPath,
  trimSlash,
  writingSlug,
} from './story-route.ts';

const knownPostSlugs = new Set(posts.map((post) => post.slug));

describe('3D 体验的 URL 与场景（/office 前缀）', () => {
  test('/office 对应 desk', () => {
    assert.equal(stageForPath('/office', knownPostSlugs), 'desk');
    assert.equal(stageForPath('/office/', knownPostSlugs), 'desk');
  });

  test('/office/floor 对应 office', () => {
    assert.equal(stageForPath('/office/floor', knownPostSlugs), 'office');
    assert.equal(stageForPath('/office/floor/', knownPostSlugs), 'office');
  });

  test('/office/chat 对应 chat，/office/projects 对应 projects', () => {
    assert.equal(stageForPath('/office/chat', knownPostSlugs), 'chat');
    assert.equal(stageForPath('/office/projects', knownPostSlugs), 'projects');
  });

  test('3D 体验内已有长文的地址对应 chat', () => {
    for (const post of posts) {
      assert.equal(
        stageForPath(officePostPath(post), knownPostSlugs),
        'chat',
        post.slug,
      );
    }
  });

  test('官网页面、未知长文与未知路径返回 null', () => {
    assert.equal(stageForPath('/', knownPostSlugs), null);
    assert.equal(stageForPath('/about', knownPostSlugs), null);
    assert.equal(stageForPath('/projects', knownPostSlugs), null);
    assert.equal(stageForPath('/writing', knownPostSlugs), null);
    const slug = posts[0]?.slug ?? 'missing-post';
    assert.equal(stageForPath(`/writing/${slug}`, knownPostSlugs), null);
    assert.equal(stageForPath('/office/writing/nope', knownPostSlugs), null);
    assert.equal(stageForPath('/nope', knownPostSlugs), null);
  });

  test('pathForStage 与 stageForPath 互逆', () => {
    for (const stage of ['desk', 'office', 'chat', 'projects'] as const) {
      assert.equal(stageForPath(pathForStage(stage), knownPostSlugs), stage);
    }
  });

  test('writingSlug 取出 /office/writing/<slug> 的 slug', () => {
    const slug = posts[0]?.slug ?? 'sample-article';
    assert.equal(writingSlug(`/office/writing/${slug}`), slug);
    assert.equal(writingSlug(`/writing/${slug}`), null);
    assert.equal(writingSlug('/office/chat'), null);
  });

  test('trimSlash 去掉 /office/ 的尾斜杠，保留 /', () => {
    assert.equal(trimSlash('/office/'), '/office');
    assert.equal(trimSlash('/'), '/');
  });

  test('/en/office 对应 desk', () => {
    assert.equal(stageForPath('/en/office', knownPostSlugs), 'desk');
  });

  test('/en/office/chat 对应 chat', () => {
    assert.equal(stageForPath('/en/office/chat', knownPostSlugs), 'chat');
  });

  test('pathForStage 在英文办公室路径上保留 /en 前缀', () => {
    assert.equal(pathForStage('chat', '/en/office/floor'), '/en/office/chat');
  });
});
