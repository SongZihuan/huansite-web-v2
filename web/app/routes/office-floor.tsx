import type { Route } from './+types/office-floor';
import { officeStaticMeta } from './office-meta.ts';
import { text } from './office-text.ts';

export function meta({ location }: Route.MetaArgs) {
  return officeStaticMeta(location.pathname);
}

/** 开放式办公室（/office/floor）。人偶、业务简介卡和操控都在布局路由里，这里只给出页面标题。 */
export default function OfficeFloor() {
  return <h1 className="story-caption">{text.officeHeading}</h1>;
}
