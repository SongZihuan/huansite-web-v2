import { useEffect, useState } from 'react';
import { type FinderView, FinderWindow } from '#/components/finder/index.ts';
import { SiteChrome } from '#/components/layout/site-chrome.tsx';
import { type CatalogFilter, catalog } from '#/lib/catalog.ts';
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
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<FinderView>('icons');
  // 预渲染与无 JS 时为 false：每项直接展示描述和链接。水合后切成访达交互。
  const [enhanced, setEnhanced] = useState(false);

  useEffect(() => setEnhanced(true), []);

  return (
    <SiteChrome currentPath="/projects">
      <FinderWindow
        title={text.projectsTitle}
        items={catalog}
        filter={filter}
        selectedId={selectedId}
        view={view}
        enhanced={enhanced}
        onFilter={setFilter}
        onSelect={setSelectedId}
        onView={setView}
      />
    </SiteChrome>
  );
}
