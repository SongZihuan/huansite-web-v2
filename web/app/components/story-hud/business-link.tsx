import type { Locale } from '#/lib/locale.ts';
import { storyHudCopy } from './copy.ts';

/** 业务站点外链：新窗口打开，可访问名称带上业务名和新窗口提示。 */
export function BusinessLink(props: {
  url: string;
  label: string;
  name: string;
  locale?: Locale;
}) {
  const text = storyHudCopy(props.locale ?? 'zh');
  return (
    <a
      className="story-business-link"
      href={props.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {props.label}
      <span className="sr-only">
        {props.name}
        {text.newWindow}
      </span>
      <span aria-hidden="true"> ↗</span>
    </a>
  );
}

/** 业务简介卡的正文：简介与靠右的外链。标题由外层浮层渲染。 */
export function BusinessCard(props: {
  description: string;
  url: string;
  name: string;
  linkLabel: string;
  locale?: Locale;
}) {
  return (
    <div className="story-business">
      <p className="story-business-desc">{props.description}</p>
      <BusinessLink
        url={props.url}
        name={props.name}
        label={props.linkLabel}
        locale={props.locale}
      />
    </div>
  );
}
