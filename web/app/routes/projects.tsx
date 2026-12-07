import { useEffect, useState } from 'react';
import { type FinderView, FinderWindow } from '#/components/finder/index.ts';
import { StoryPanel } from '#/components/story-hud/index.ts';
import { type CatalogFilter, catalog } from '#/lib/catalog.ts';
import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import config from '#config';
import { useStoryContext } from './story-context.ts';
import { text } from './text.ts';

const page = pageByPath('/projects');

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${text.projectsTitle} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/projects',
  });

/** 前台旁的项目电脑：访达窗口。关闭回到办公室。 */
export default function Projects() {
  const { go } = useStoryContext();
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<FinderView>('icons');
  // 预渲染与无 JS 时为 false：每项直接展示描述和链接。水合后切成访达交互。
  const [enhanced, setEnhanced] = useState(false);

  useEffect(() => setEnhanced(true), []);

  return (
    <StoryPanel
      variant="projects"
      labelledBy="finder-title"
      onClose={() => go('/office')}
    >
      <FinderWindow
        title={text.projectsTitle}
        titleId="finder-title"
        items={catalog}
        filter={filter}
        selectedId={selectedId}
        view={view}
        enhanced={enhanced}
        onFilter={setFilter}
        onSelect={setSelectedId}
        onView={setView}
      />
    </StoryPanel>
  );
}
