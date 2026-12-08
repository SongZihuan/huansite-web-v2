import type { ArticleBlock, PostSection } from '#/lib/post-model.ts';

function Blocks(props: { items: readonly ArticleBlock[] }) {
  return props.items.map((block) => {
    if (block.type === 'paragraph') {
      return (
        <p key={`p:${block.text}`} className="article-p">
          {block.text}
        </p>
      );
    }
    const Tag = block.ordered ? 'ol' : 'ul';
    return (
      <Tag key={`list:${block.items.join('\n')}`} className="article-list">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Tag>
    );
  });
}

function Section(props: { section: PostSection; level: 'h2' | 'h3' }) {
  const Heading = props.level;
  return (
    <>
      <Heading id={props.section.id} className={`article-${props.level}`}>
        {props.section.heading}
      </Heading>
      <Blocks items={props.section.blocks} />
    </>
  );
}

/** 正文：导语在第一个标题之前；每节一个 h2，小节是 h3。标题带 id，供目录跳转。 */
export function ArticleBody(props: {
  lead?: readonly ArticleBlock[];
  sections: readonly PostSection[];
}) {
  const lead = props.lead ?? [];
  return (
    <>
      {lead.length > 0 ? (
        <div className="article-lead">
          <Blocks items={lead} />
        </div>
      ) : null}
      {props.sections.map((section) => (
        <section key={section.id} className="article-section">
          <Section section={section} level="h2" />
          {(section.subsections ?? []).map((sub) => (
            <div key={sub.id}>
              <Section section={sub} level="h3" />
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
