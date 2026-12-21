/**
 * 依赖输入：文章 Markdown 正文与 slug。
 * 目标输出：安全节点树与对应 HTML；代码块语法高亮；相对配图映射到 /writing/<slug>/。
 * 任务边界：只做 Markdown 解析与转义，不读数据文件、不渲染 React。原始 HTML 丢弃。
 */
import hljs from 'highlight.js/lib/common';
import { marked, type Token, type Tokens } from 'marked';

const HEADING_ID = /^(.*?)\s+\{#([A-Za-z0-9._:-]+)\}$/;
const BLOCK = new Set([
  'paragraph',
  'list',
  'blockquote',
  'code',
  'heading',
  'hr',
  'space',
  'html',
  'table',
]);
const NAMED_ENTITY: Record<string, string> = {
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  amp: '&',
};

export type MdNode =
  | { readonly kind: 'text'; readonly text: string; readonly key?: string }
  | {
      readonly kind: 'el';
      readonly tag: string;
      readonly props: Readonly<Record<string, string>>;
      readonly children: readonly MdNode[];
      readonly key?: string;
    };

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function decodeHtml(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#\d+|quot|apos|lt|gt|amp);/g,
    (entity, body: string) => {
      if (body[0] !== '#') return NAMED_ENTITY[body] ?? entity;
      const hex = body[1] === 'x';
      const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return entity;
      return String.fromCodePoint(code);
    },
  );
}

function assetUrl(href: string, slug: string): string | null {
  const src = href.trim();
  if (!src || src.split(/[\\/]/).includes('..')) return null;
  if (src.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(src)) return src;
  return `/writing/${slug}/${src.replace(/^\.\//, '')}`;
}

function safeHref(href: string): string | null {
  const value = href.trim();
  if (!value || /^(javascript|data|vbscript):/i.test(value)) return null;
  return value;
}

function highlightHtml(text: string, lang?: string): string {
  const language = lang?.trim().split(/\s+/)[0] ?? '';
  if (language && hljs.getLanguage(language)) {
    return hljs.highlight(text, { language, ignoreIllegals: true }).value;
  }
  return escapeHtml(text);
}

function highlightNodes(text: string, lang?: string): MdNode[] {
  const html = highlightHtml(text, lang);
  const root: MdNode[] = [];
  const stack: MdNode[][] = [root];
  const tags: string[] = [];
  for (const part of html.split(/(<span class="[^"]*">|<\/span>)/)) {
    if (!part) continue;
    const open = /^<span class="([^"]*)">$/.exec(part);
    if (open?.[1]) {
      const node: MdNode = {
        kind: 'el',
        tag: 'span',
        props: { class: open[1] },
        children: [],
      };
      stack[stack.length - 1]?.push(node);
      stack.push(node.children as MdNode[]);
      tags.push('span');
      continue;
    }
    if (part === '</span>' && tags.length) {
      stack.pop();
      tags.pop();
      continue;
    }
    stack[stack.length - 1]?.push({
      kind: 'text',
      text: decodeHtml(part),
      key: '',
    });
  }
  return root;
}

function inline(tokens: Token[] | undefined, slug: string): MdNode[] {
  return (tokens ?? []).flatMap((token) => inlineToken(token, slug));
}

function markedInline(
  token: Tokens.Strong | Tokens.Em | Tokens.Del,
  slug: string,
): MdNode[] {
  const tag =
    token.type === 'strong' ? 'strong' : token.type === 'em' ? 'em' : 'del';
  return [{ kind: 'el', tag, props: {}, children: inline(token.tokens, slug) }];
}

function fallbackInline(token: Token, slug: string): MdNode[] {
  if ('tokens' in token && token.tokens) return inline(token.tokens, slug);
  if ('text' in token && typeof token.text === 'string') {
    return [{ kind: 'text', text: token.text, key: '' }];
  }
  return [];
}

function knownInline(token: Token, slug: string): MdNode[] | null {
  if (token.type === 'image' && 'href' in token) {
    return [imageNode(token as Tokens.Image, slug)];
  }
  if (token.type === 'link' && 'href' in token) {
    return linkNode(token as Tokens.Link, slug);
  }
  if (
    (token.type === 'strong' || token.type === 'em' || token.type === 'del') &&
    'tokens' in token
  ) {
    return markedInline(token as Tokens.Strong | Tokens.Em | Tokens.Del, slug);
  }
  return null;
}

function inlineToken(token: Token, slug: string): MdNode[] {
  if (token.type === 'html') return [];
  if (token.type === 'br') {
    return [{ kind: 'el', tag: 'br', props: {}, children: [] }];
  }
  if (token.type === 'codespan' && 'text' in token) {
    return [
      {
        kind: 'el',
        tag: 'code',
        props: {},
        children: [{ kind: 'text', text: token.text, key: '' }],
      },
    ];
  }
  return knownInline(token, slug) ?? fallbackInline(token, slug);
}

function imageNode(token: Tokens.Image, slug: string): MdNode {
  const src = assetUrl(token.href, slug);
  if (!src) return { kind: 'text', text: token.text, key: '' };
  return {
    kind: 'el',
    tag: 'img',
    props: {
      src,
      alt: token.text,
      ...(token.title ? { title: token.title } : {}),
    },
    children: [],
  };
}

function linkNode(token: Tokens.Link, slug: string): MdNode[] {
  const href = safeHref(token.href);
  const children = inline(token.tokens, slug);
  if (!href) return children;
  return [
    {
      kind: 'el',
      tag: 'a',
      props: { href, ...(token.title ? { title: token.title } : {}) },
      children,
    },
  ];
}

function headingNode(token: Tokens.Heading, slug: string): MdNode {
  const match = HEADING_ID.exec(token.text.trim());
  const children = inline(token.tokens, slug).map((node) =>
    node.kind === 'text'
      ? {
          kind: 'text' as const,
          text: node.text.replace(/\s*\{#[A-Za-z0-9._:-]+\}\s*$/, ''),
        }
      : node,
  );
  return {
    kind: 'el',
    tag: `h${Math.min(6, Math.max(2, token.depth))}`,
    props: match?.[2] ? { id: match[2] } : {},
    children: match ? children : inline(token.tokens, slug),
  };
}

function listNode(token: Tokens.List, slug: string): MdNode {
  return {
    kind: 'el',
    tag: token.ordered ? 'ol' : 'ul',
    props:
      token.ordered && typeof token.start === 'number' && token.start !== 1
        ? { start: String(token.start) }
        : {},
    children: token.items.map((item) => ({
      kind: 'el' as const,
      tag: 'li',
      props: {},
      children: item.tokens.flatMap((child) =>
        BLOCK.has(child.type)
          ? blockNode(child, slug)
          : inlineToken(child, slug),
      ),
    })),
  };
}

function codeNode(token: Tokens.Code): MdNode {
  const language = token.lang?.trim().split(/\s+/)[0] ?? '';
  return {
    kind: 'el',
    tag: 'pre',
    // tabindex=0 让横向可滚动的代码块能被键盘聚焦并滚动。
    props: { class: 'article-pre', tabindex: '0' },
    children: [
      {
        kind: 'el',
        tag: 'code',
        props: { class: language ? `hljs language-${language}` : 'hljs' },
        children: highlightNodes(token.text, language),
      },
    ],
  };
}

function knownBlock(token: Token, slug: string): MdNode[] | null {
  if (token.type === 'code' && 'text' in token) {
    return [codeNode(token as Tokens.Code)];
  }
  if (token.type === 'heading' && 'depth' in token) {
    return [headingNode(token as Tokens.Heading, slug)];
  }
  if (token.type === 'list' && 'items' in token) {
    return [listNode(token as Tokens.List, slug)];
  }
  if (token.type === 'table' && 'header' in token) {
    return [tableNode(token as Tokens.Table, slug)];
  }
  return null;
}

function blockNode(token: Token, slug: string): MdNode[] {
  if (token.type === 'space' || token.type === 'html') return [];
  if (token.type === 'hr') {
    return [{ kind: 'el', tag: 'hr', props: {}, children: [] }];
  }
  if (token.type === 'paragraph') {
    return [
      {
        kind: 'el',
        tag: 'p',
        props: {},
        children: inline(token.tokens, slug),
      },
    ];
  }
  if (token.type === 'blockquote') {
    return [
      {
        kind: 'el',
        tag: 'blockquote',
        props: {},
        children: (token.tokens ?? []).flatMap((child) =>
          blockNode(child, slug),
        ),
      },
    ];
  }
  return knownBlock(token, slug) ?? inlineToken(token, slug);
}

function cellNode(
  tag: 'th' | 'td',
  cell: Tokens.TableCell,
  slug: string,
): MdNode {
  return {
    kind: 'el',
    tag,
    props: cell.align ? { align: cell.align } : {},
    children: inline(cell.tokens, slug),
    key: '',
  };
}

function tableNode(token: Tokens.Table, slug: string): MdNode {
  return {
    kind: 'el',
    tag: 'table',
    props: {},
    children: [
      {
        kind: 'el',
        tag: 'thead',
        props: {},
        children: [
          {
            kind: 'el',
            tag: 'tr',
            props: {},
            children: token.header.map((cell) => cellNode('th', cell, slug)),
            key: '',
          },
        ],
        key: '',
      },
      {
        kind: 'el',
        tag: 'tbody',
        props: {},
        children: token.rows.map((row) => ({
          kind: 'el' as const,
          tag: 'tr',
          props: {},
          children: row.map((cell) => cellNode('td', cell, slug)),
          key: '',
        })),
        key: '',
      },
    ],
    key: '',
  };
}

function stampKeys(nodes: readonly MdNode[], prefix: string): MdNode[] {
  return nodes.map((node, index) => {
    const key = `${prefix}${index}`;
    if (node.kind === 'text') return { ...node, key };
    return { ...node, key, children: stampKeys(node.children, `${key}.`) };
  });
}

/** 把 Markdown 解析成可渲染的安全节点。 */
export function parseMarkdown(markdown: string, slug: string): MdNode[] {
  return stampKeys(
    marked.lexer(markdown).flatMap((token) => blockNode(token, slug)),
    'n',
  );
}

function serialize(nodes: readonly MdNode[]): string {
  return nodes
    .map((node) => {
      if (node.kind === 'text') return escapeHtml(node.text);
      const props = Object.entries(node.props)
        .map(([key, value]) => ` ${key}="${escapeHtml(value)}"`)
        .join('');
      if (node.tag === 'img' || node.tag === 'br' || node.tag === 'hr') {
        return `<${node.tag}${props}>`;
      }
      return `<${node.tag}${props}>${serialize(node.children)}</${node.tag}>`;
    })
    .join('');
}

/** 把一段 Markdown 渲染成转义后的 HTML。slug 用于相对配图。 */
export function renderMarkdown(markdown: string, slug: string): string {
  return serialize(parseMarkdown(markdown, slug));
}
