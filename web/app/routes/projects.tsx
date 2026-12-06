import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import { text } from './text.ts';

const page = pageByPath('/projects');

export const meta = () =>
  pageMeta({
    title: page?.title ?? text.projectsTitle,
    description: page?.description ?? text.projectsSummary,
    path: '/projects',
  });

export default function Projects() {
  return (
    <SiteChrome currentPath="/projects" variant="narrow">
      <section className="toy-panel">
        <h1>{text.projectsTitle}</h1>
        <p>{text.projectsSummary}</p>
      </section>
    </SiteChrome>
  );
}
