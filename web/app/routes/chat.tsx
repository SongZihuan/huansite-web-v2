import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { posts } from '#/lib/posts.ts';
import { text } from './text.ts';

const page = pageByPath('/chat');
const article = posts[0];

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.chatTitle,
    description: page?.description ?? text.chatSummary,
    path: '/chat',
  });

export default function Chat() {
  return (
    <SiteChrome currentPath="/chat" variant="narrow">
      <section className="toy-panel">
        <h1>{text.chatTitle}</h1>
        <p>{text.chatSummary}</p>
        <p>
          <a className="toy-cta-link" href={`/writing/${article.slug}`}>
            {text.chatArticle}
          </a>
        </p>
      </section>
    </SiteChrome>
  );
}
