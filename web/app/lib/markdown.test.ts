import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { renderMarkdown } from './markdown.ts';

describe('文章 Markdown 渲染', () => {
  test('TypeScript 代码块输出 hljs 高亮标记', () => {
    const html = renderMarkdown('```ts\nconst n = 1;\n```', 'demo');
    assert.equal(html.includes('hljs'), true);
    assert.equal(html.includes('language-ts'), true);
  });

  test('代码块 pre 带 tabindex=0，键盘可以聚焦滚动', () => {
    const html = renderMarkdown('```c\nint n = 1;\n```', 'demo');
    assert.equal(html.includes('<pre class="article-pre" tabindex="0">'), true);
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

  test('高亮代码里的单引号显示为字符而不是 &#x27;', () => {
    const html = renderMarkdown("```js\nconst s = 'x';\n```", 'demo');
    assert.equal(html.includes("'x'"), true);
    assert.equal(html.includes('&#x27;'), false);
  });

  test('Markdown 表格渲染出表头和单元格', () => {
    const html = renderMarkdown(
      '| 名称 | 数量 |\n| --- | ---: |\n| 甲 | 2 |',
      'demo',
    );
    assert.equal(html.includes('<table>'), true);
    assert.equal(html.includes('<th>名称</th>'), true);
    assert.equal(html.includes('align="right"'), true);
    assert.equal(html.includes('<td align="right">2</td>'), true);
  });

  test('表格居中列输出 align=center', () => {
    const html = renderMarkdown('| 中 |\n| :-: |\n| 值 |', 'demo');
    assert.equal(html.includes('<th align="center">中</th>'), true);
    assert.equal(html.includes('<td align="center">值</td>'), true);
  });

  test('有序列表从 3 开始时 ol 带 start=3', () => {
    const html = renderMarkdown('3. 第三\n4. 第四', 'demo');
    assert.equal(html.includes('<ol start="3">'), true);
  });

  test('正文一级标题降为 h2，避免出现第二个 h1', () => {
    const html = renderMarkdown('# 不应成为页面标题', 'demo');
    assert.equal(html.includes('<h1>'), false);
    assert.equal(html.includes('<h2>不应成为页面标题</h2>'), true);
  });
});
