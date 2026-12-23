import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  clipDisplayWidth,
  fitEnglishArticleTitle,
  seoDisplayWidth,
} from './seo-text.ts';

describe('clipDisplayWidth', () => {
  test('未超宽时保持原文', () => {
    assert.equal(clipDisplayWidth('Short title', 60), 'Short title');
  });

  test('超宽时结果含省略号且不超过上限', () => {
    const clipped = clipDisplayWidth(
      'Huan shares the tools he uses in development and daily life, covering deployment, everyday coding, testing and checks, and task management.',
      160,
    );
    assert.equal(seoDisplayWidth(clipped) <= 160, true);
  });

  test('超宽描述以省略号结尾', () => {
    const clipped = clipDisplayWidth(
      'Huan shares the tools he uses in development and daily life, covering deployment, everyday coding, testing and checks, and task management.',
      40,
    );
    assert.equal(clipped.endsWith('…'), true);
  });
});

describe('fitEnglishArticleTitle', () => {
  test('完整标题未超宽时保留站名后缀', () => {
    assert.equal(
      fitEnglishArticleTitle('A Look at My Tech Stack', 'CodeHuan'),
      'A Look at My Tech Stack - CodeHuan',
    );
  });

  test('加上站名后超宽但标题本身未超宽时省略站名后缀', () => {
    assert.equal(
      fitEnglishArticleTitle(
        'Dynamically Loading Shared Libraries in C with dlfcn',
        'CodeHuan',
      ),
      'Dynamically Loading Shared Libraries in C with dlfcn',
    );
  });

  test('文章标题本身超宽时裁到不超过 60', () => {
    const title = fitEnglishArticleTitle(
      'How Should a New Indie Developer Adapt to Agent-Assisted Development?',
      'CodeHuan',
    );
    assert.equal(seoDisplayWidth(title) <= 60, true);
  });

  test('文章标题本身超宽时以省略号结尾', () => {
    const title = fitEnglishArticleTitle(
      'How Should a New Indie Developer Adapt to Agent-Assisted Development?',
      'CodeHuan',
    );
    assert.equal(title.endsWith('…'), true);
  });
});
