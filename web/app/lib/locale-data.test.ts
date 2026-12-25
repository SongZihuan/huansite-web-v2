import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  findPostFor,
  homeLatestPostSummariesFor,
  localeFromRequest,
  mergeEnglishPosts,
  pickLocalized,
  postsFor,
  profileFor,
} from './locale-data.ts';
import {
  HOME_LATEST_POSTS_LIMIT,
  type Post,
  selectHomeLatestPosts,
} from './post-model.ts';
import { posts } from './posts.ts';
import { profile } from './profile.ts';

const zhPost: Post = {
  slug: 'hello',
  title: '中文标题',
  description: '中文摘要',
  metaDescription: '中文长描述，足够长一些。',
  shortDescription: '中文短描述',
  featured: true,
  sections: [{ id: 'a', heading: '甲', markdown: '正文' }],
};

const enPost: Post = {
  ...zhPost,
  title: 'English title',
  description: 'English summary',
  featured: false,
};

describe('localeFromRequest', () => {
  test('/en.data 的 locale 是 en', () => {
    assert.equal(
      localeFromRequest(new Request('https://song-zh.com/en.data')),
      'en',
    );
  });

  test('/en/about.data 的 locale 是 en', () => {
    assert.equal(
      localeFromRequest(new Request('https://song-zh.com/en/about.data')),
      'en',
    );
  });

  test('/en/writing.data 的 locale 是 en', () => {
    assert.equal(
      localeFromRequest(new Request('https://song-zh.com/en/writing.data')),
      'en',
    );
  });

  test('/_.data 的 locale 是 zh', () => {
    assert.equal(
      localeFromRequest(new Request('https://song-zh.com/_.data')),
      'zh',
    );
  });
});

describe('pickLocalized', () => {
  test('英文数据缺失时回退中文', () => {
    assert.equal(pickLocalized('en', null, '中文'), '中文');
  });

  test('locale 为 zh 时即使有英文也用中文', () => {
    assert.equal(pickLocalized('zh', 'English', '中文'), '中文');
  });
});

describe('profileFor', () => {
  test('zh 时 legalName 与中文档案一致', () => {
    assert.equal(profileFor('zh').person.legalName, profile.person.legalName);
  });
});

describe('mergeEnglishPosts', () => {
  test('有英文稿时标题换成英文', () => {
    assert.equal(
      mergeEnglishPosts([zhPost], [enPost])[0]?.title,
      'English title',
    );
  });

  test('有英文稿时 featured 仍取中文稿', () => {
    assert.equal(mergeEnglishPosts([zhPost], [enPost])[0]?.featured, true);
  });

  test('缺少英文稿时 enAvailable 是 false', () => {
    assert.equal(mergeEnglishPosts([zhPost], [])[0]?.enAvailable, false);
  });

  test('缺少英文稿时仍保留中文标题', () => {
    assert.equal(mergeEnglishPosts([zhPost], [])[0]?.title, '中文标题');
  });
});

describe('postsFor', () => {
  test('zh 时第一篇文章标题与中文 posts 一致', () => {
    assert.equal(postsFor('zh')[0]?.title, posts[0]?.title);
  });

  test('en 时每篇文章都有非空标题', () => {
    for (const post of postsFor('en')) {
      assert.equal(post.title.length > 0, true, post.slug);
    }
  });

  test('en 时缺少英文稿的文章 enAvailable 是 false', () => {
    for (const post of postsFor('en')) {
      if (post.enAvailable === false) {
        assert.equal(
          findPostFor(post.slug, 'zh')?.title,
          post.title,
          post.slug,
        );
      }
    }
  });
});

describe('homeLatestPostSummariesFor', () => {
  test('zh 首页最新文章数量不超过 HOME_LATEST_POSTS_LIMIT', () => {
    assert.equal(
      homeLatestPostSummariesFor('zh').length <= HOME_LATEST_POSTS_LIMIT,
      true,
    );
  });

  test('en 首页最新文章数量不超过 HOME_LATEST_POSTS_LIMIT', () => {
    assert.equal(
      homeLatestPostSummariesFor('en').length <= HOME_LATEST_POSTS_LIMIT,
      true,
    );
  });

  test('zh 与 en 首页最新文章的 slug 顺序一致', () => {
    assert.deepEqual(
      homeLatestPostSummariesFor('en').map((post) => post.slug),
      homeLatestPostSummariesFor('zh').map((post) => post.slug),
    );
  });

  test('超过上限时中英文合并结果使用同一上限且 slug 顺序一致', () => {
    const zhList: Post[] = [1, 2, 3, 4, 5].map((n) => ({
      ...zhPost,
      slug: `post-${n}`,
      title: `中文 ${n}`,
      publishedAt: `2026-0${n}-01`,
    }));
    const enList: Post[] = [2, 4, 5].map((n) => ({
      ...enPost,
      slug: `post-${n}`,
      title: `English ${n}`,
      publishedAt: `2026-0${n}-01`,
    }));
    const zhLatest = selectHomeLatestPosts(zhList);
    const enLatest = selectHomeLatestPosts(mergeEnglishPosts(zhList, enList));
    assert.deepEqual(
      enLatest.map((post) => post.slug),
      ['post-5', 'post-4', 'post-3'],
    );
    assert.deepEqual(
      enLatest.map((post) => post.slug),
      zhLatest.map((post) => post.slug),
    );
  });
});
