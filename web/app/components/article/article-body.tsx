import type { PostSection } from '#/lib/posts.ts';

function Paragraphs(props: { items: readonly string[] }) {
  return props.items.map((paragraph) => (
    <p key={paragraph} className="article-p">
      {paragraph}
    </p>
  ));
}

/** 正文：每节一个 h2，小节是 h3。标题带 id，供目录跳转。 */
export function ArticleBody(props: { sections: readonly PostSection[] }) {
  return props.sections.map((section) => (
    <section key={section.id} className="article-section">
      <h2 id={section.id} className="article-h2">
        {section.heading}
      </h2>
      <Paragraphs items={section.paragraphs} />
      {(section.subsections ?? []).map((sub) => (
        <div key={sub.id}>
          <h3 id={sub.id} className="article-h3">
            {sub.heading}
          </h3>
          <Paragraphs items={sub.paragraphs} />
        </div>
      ))}
    </section>
  ));
}
