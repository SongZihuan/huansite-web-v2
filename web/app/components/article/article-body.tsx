import type { PostSection } from '#/lib/post-model.ts';
import { MarkdownView } from './markdown-view.tsx';

function Section(props: {
  slug: string;
  section: PostSection;
  level: 'h2' | 'h3';
}) {
  const Heading = props.level;
  return (
    <>
      <Heading id={props.section.id} className={`article-${props.level}`}>
        {props.section.heading}
      </Heading>
      {props.section.markdown ? (
        <MarkdownView slug={props.slug} markdown={props.section.markdown} />
      ) : null}
    </>
  );
}

/** 正文：导语在第一个标题之前；每节一个 h2，小节是 h3。标题带 id，供目录跳转。 */
export function ArticleBody(props: {
  slug: string;
  lead?: string;
  sections: readonly PostSection[];
}) {
  return (
    <>
      {props.lead ? (
        <div className="article-lead">
          <MarkdownView slug={props.slug} markdown={props.lead} />
        </div>
      ) : null}
      {props.sections.map((section) => (
        <section key={section.id} className="article-section">
          <Section slug={props.slug} section={section} level="h2" />
          {(section.subsections ?? []).map((sub) => (
            <div key={sub.id}>
              <Section slug={props.slug} section={sub} level="h3" />
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
