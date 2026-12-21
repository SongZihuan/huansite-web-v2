import { staticPageMeta } from '#/lib/meta.ts';
import { webPageStructuredData } from '#/lib/structured-data.ts';
import { text } from './office-text.ts';

export const meta = () =>
  staticPageMeta('/office', {
    structuredData: webPageStructuredData('/office'),
  });

/**
 * /office 开场。场景、委托信和钻屏都在布局路由里，这里只给出页面标题。
 * 画面里没有可见的标题文字，h1 视觉隐藏，但不在 aria-hidden 或 inert 容器里，读屏可见。
 */
export default function OfficeDesk() {
  return <h1 className="story-caption">{text.officeHeading}</h1>;
}
