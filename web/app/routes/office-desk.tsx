import { pageMeta } from '#/lib/meta.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import config from '#config';
import { text } from './text.ts';

const page = staticPageByPath('/office');

export const meta = () =>
  pageMeta({
    title: page?.title ?? `3D 办公室 - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/office',
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

/** /office 开场。场景、委托信和钻屏都在布局路由里，这里只给出页面标题。 */
export default function OfficeDesk() {
  return <h1 className="story-caption">{text.officeHeading}</h1>;
}
