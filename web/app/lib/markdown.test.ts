import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { renderMarkdown } from './markdown.ts';

describe('文章 Markdown 渲染', () => {
  test('TypeScript 代码块输出 hljs 高亮标记', () => {
    const html = renderMarkdown('```ts\nconst n = 1;\n```', 'demo');
    assert.equal(html.includes('hljs'), true);
    assert.equal(html.includes('language-ts'), true);
  });

  test('相对配图映射到 /writing/<slug>/ 路径', () => {
    const html = renderMarkdown('![示意图](./cover.png)', 'demo-post');
    assert.equal(html.includes('src="/writing/demo-post/cover.png"'), true);
  });

  test('原始 script 标签不会进入 HTML', () => {
    const html = renderMarkdown(
      '前文<script>alert(1)</script>后文',
      'demo-post',
    );
    assert.equal(html.includes('<script>'), false);
    assert.equal(html.includes('</script>'), false);
  });

  test('javascript: 链接不会保留危险协议', () => {
    const html = renderMarkdown('[x](javascript:alert(1))', 'demo-post');
    assert.equal(html.includes('javascript:'), false);
  });

  test('标题后的 {#id} 写成稳定锚点且不出现在可见标题里', () => {
    const html = renderMarkdown('## 死扣代码边界 {#stable-anchor}', 'demo');
    assert.equal(html.includes('id="stable-anchor"'), true);
    assert.equal(html.includes('{#stable-anchor}'), false);
    assert.equal(html.includes('死扣代码边界'), true);
  });
});
