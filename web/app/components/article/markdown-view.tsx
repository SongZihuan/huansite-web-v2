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
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'table'
  | 'thead'
  | 'tbody'
  | 'tr'
  | 'th'
  | 'td';

function Element(props: { node: Extract<MdNode, { kind: 'el' }> }): ReactNode {
  const { node } = props;
  const children = <Nodes nodes={node.children} />;
  if (node.tag === 'img') {
    return (
      <img
        src={node.props.src}
        alt={node.props.alt ?? ''}
        title={node.props.title}
      />
    );
  }
  if (node.tag === 'a') {
    return (
      <a href={node.props.href} title={node.props.title}>
        {children}
      </a>
    );
  }
  if (node.tag === 'br') return <br />;
  if (node.tag === 'hr') return <hr />;
  if (node.tag === 'ol') {
    return (
      <ol start={node.props.start ? Number(node.props.start) : undefined}>
        {children}
      </ol>
    );
  }
  const Tag = node.tag as MdTag;
  return (
    <Tag
      id={node.props.id}
      className={node.props.class}
      tabIndex={node.props.tabindex ? Number(node.props.tabindex) : undefined}
      {...(node.props.align
        ? { align: node.props.align as 'left' | 'center' | 'right' }
        : {})}
    >
      {children}
    </Tag>
  );
}

function Nodes(props: { nodes: readonly MdNode[] }): ReactNode {
  return props.nodes.map((node) =>
    node.kind === 'text' ? node.text : <Element key={node.key} node={node} />,
  );
}

/** 把文章 Markdown 渲染成 React 节点，不插入未过滤 HTML。 */
export function MarkdownView(props: { slug: string; markdown: string }) {
  return <Nodes nodes={parseMarkdown(props.markdown, props.slug)} />;
}
