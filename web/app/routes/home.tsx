import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import config from '#config';
import { text } from './text.ts';

const page = pageByPath('/');

export const meta = () =>
  pageMeta({
    title:
      page?.title ?? `${config.site.name} - ${config.site.person}的数字空间`,
    description: page?.description ?? '',
    path: '/',
  });

/** 深夜工位。场景、委托信和钻屏都在布局路由里，这里只给出页面标题。 */
export default function Home() {
  return <h1 className="story-caption">{text.homeHeading}</h1>;
}
