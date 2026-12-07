import { pageMeta } from '#/lib/meta.ts';
import { pageByPath } from '#/lib/pages.ts';
import config from '#config';
import { text } from './text.ts';

const page = pageByPath('/office');

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${text.officeHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/office',
  });

/** 办公室。人偶、业务简介卡和操控都在布局路由里，这里只给出页面标题。 */
export default function Office() {
  return <h1 className="story-caption">{text.officeHeading}</h1>;
}
