import { BusinessLink } from './business-link.tsx';
import { LetterBody } from './letter-body.tsx';

export type StaticBusiness = {
  id: string;
  name: string;
  role: string;
  description: string;
  url: string;
};

export type StaticLink = { href: string; label: string; summary: string };

/**
 * 静态入口：预渲染 HTML、减少动态效果、无 WebGL 或上下文丢失时代替 3D 场景。
 * 委托信全文、业务列表与外链、站内入口（办公室、对话、项目、文章）都是普通 HTML。
 */
export function StoryStatic(props: {
  letterTitle: string;
  letter: string;
  businessesTitle: string;
  businesses: readonly StaticBusiness[];
  visitLabel: string;
  linksTitle: string;
  links: readonly StaticLink[];
}) {
  return (
    <div className="story-static">
      <div className="story-static-grid" aria-hidden="true" />
      <div className="story-static-inner">
        <section
          className="story-static-letter"
          aria-labelledby="story-static-letter"
        >
          <h2 id="story-static-letter">{props.letterTitle}</h2>
          <LetterBody body={props.letter} lazy />
        </section>
        <section aria-labelledby="story-static-businesses">
          <h2 id="story-static-businesses">{props.businessesTitle}</h2>
          <ul className="story-static-cards">
            {props.businesses.map((biz) => (
              <li key={biz.id} className="story-static-card">
                <h3>{biz.name}</h3>
                <p className="story-business-role">{biz.role}</p>
                <p>{biz.description}</p>
                <BusinessLink
                  url={biz.url}
                  name={biz.name}
                  label={props.visitLabel}
                />
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="story-static-links">
          <h2 id="story-static-links">{props.linksTitle}</h2>
          <ul className="story-static-links">
            {props.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
                <p>{link.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
