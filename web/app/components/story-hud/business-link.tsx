import { text } from './text.ts';

/** 业务站点外链：新窗口打开，可访问名称带上业务名和新窗口提示。 */
export function BusinessLink(props: {
  url: string;
  label: string;
  name: string;
}) {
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

/** 业务简介卡的正文：角色、简介与外链。标题由外层浮层渲染。 */
export function BusinessCard(props: {
  role: string;
  description: string;
  url: string;
  name: string;
  linkLabel: string;
}) {
  return (
    <div className="story-business">
      <p className="story-business-role">{props.role}</p>
      <p className="story-business-desc">{props.description}</p>
      <BusinessLink url={props.url} name={props.name} label={props.linkLabel} />
    </div>
  );
}
