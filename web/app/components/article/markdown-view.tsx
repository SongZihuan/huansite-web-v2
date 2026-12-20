import type { ReactNode } from 'react';
import { type MdNode, parseMarkdown } from '#/lib/markdown.ts';

type MdTag =
  | 'p'
  | 'ul'
  | 'ol'
  | 'li'
  | 'blockquote'
  | 'pre'
  | 'code'
  | 'span'
  | 'strong'
  | 'em'
  | 'del'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6';

function Element(props: {
  node: Extract<MdNode, { kind: 'el' }>;
  id: string;
}): ReactNode {
  const { node, id } = props;
  const children = <Nodes nodes={node.children} />;
  if (node.tag === 'img') {
    return (
      <img
        key={id}
        src={node.props.src}
        alt={node.props.alt ?? ''}
        title={node.props.title}
      />
    );
  }
  if (node.tag === 'a') {
    return (
      <a key={id} href={node.props.href} title={node.props.title}>
        {children}
      </a>
    );
  }
  if (node.tag === 'br') return <br key={id} />;
  if (node.tag === 'hr') return <hr key={id} />;
  const Tag = node.tag as MdTag;
  return (
    <Tag key={id} id={node.props.id} className={node.props.class}>
      {children}
    </Tag>
  );
}

function Nodes(props: { nodes: readonly MdNode[] }): ReactNode {
  return props.nodes.map((node) =>
    node.kind === 'text' ? (
      node.text
    ) : (
      <Element
        key={JSON.stringify(node)}
        node={node}
        id={JSON.stringify(node)}
      />
    ),
  );
}

/** 把文章 Markdown 渲染成 React 节点，不插入未过滤 HTML。 */
export function MarkdownView(props: { slug: string; markdown: string }) {
  return <Nodes nodes={parseMarkdown(props.markdown, props.slug)} />;
}
