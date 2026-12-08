import { pageMeta } from '#/lib/meta.ts';
import { staticPageByPath } from '#/lib/site-meta.ts';
import config from '#config';
import { text } from './text.ts';

const page = staticPageByPath('/office/floor');

export const meta = () =>
  pageMeta({
    title: page?.title ?? `${text.officeHeading} - ${config.site.name}`,
    description: page?.description ?? '',
    path: '/office/floor',
    canonicalPath: page?.canonicalPath,
    image: page?.ogImage,
    imageAlt: page?.ogImageAlt,
  });

/** 开放式办公室（/office/floor）。人偶、业务简介卡和操控都在布局路由里，这里只给出页面标题。 */
export default function OfficeFloor() {
  return <h1 className="story-caption">{text.officeHeading}</h1>;
}
