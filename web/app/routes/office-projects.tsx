import { useEffect, useState } from 'react';
import { type FinderView, FinderWindow } from '#/components/finder/index.ts';
import { StoryPanel } from '#/components/story-hud/story-panel.tsx';
import { catalog } from '#/lib/catalog.ts';
import type { CatalogFilter } from '#/lib/catalog-utils.ts';
import { pageMeta } from '#/lib/meta.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import config from '#config';
import type { Route } from './+types/office-projects';
import { useStoryContext } from './story-context.ts';
import { text } from './text.ts';

const page = staticPageByPath('/office/projects');

export function loader() {
  return { catalog };
}

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${text.projectsTitle} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/office/projects',
    canonicalPath: page?.canonicalPath ?? '/projects',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

/** 3D 办公室前台旁的项目电脑：访达窗口。关闭回到办公室大厅。 */
export default function OfficeProjects({ loaderData }: Route.ComponentProps) {
  const { go, panelAutoFocus } = useStoryContext();
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<FinderView>('icons');
  const [enhanced, setEnhanced] = useState(false);

  useEffect(() => setEnhanced(true), []);

  return (
    <StoryPanel
      variant="projects"
      labelledBy="finder-title"
      autoFocus={panelAutoFocus}
      onClose={() => go('/office/floor')}
    >
      <FinderWindow
        title={text.projectsTitle}
        titleId="finder-title"
        items={loaderData.catalog}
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
