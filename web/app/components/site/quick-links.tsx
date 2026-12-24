import { RetroSiteLink } from './site-link.tsx';

export type QuickLinkItem = {
  readonly label: string;
  readonly url: string;
  readonly badge?: string;
};

/** 官网侧栏快捷入口。文案与链接由调用方传入。 */
export function RetroQuickLinks(props: {
  heading: string;
  headingId?: string;
  links: readonly QuickLinkItem[];
}) {
  const headingId = props.headingId ?? 'quick-h';
  if (props.links.length === 0) return null;
  return (
    <section
      className="retro-box"
      aria-labelledby={headingId}
      data-analytics-placement="quick_links"
    >
      <div id={headingId} className="retro-box-title">
        {props.heading}
      </div>
      <ul>
        {props.links.map((item) => (
          <li key={`${item.url}:${item.label}`}>
            <RetroSiteLink href={item.url}>{item.label}</RetroSiteLink>
            {item.badge ? (
              <span className="retro-badge">{item.badge}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
