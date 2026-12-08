import { Link } from 'react-router';

export type CrumbItem = {
  readonly label: string;
  readonly to?: string;
};

/** 官网内页面包屑。用普通容器避免增加多余 nav 地标。 */
export function RetroBreadcrumb(props: { items: readonly CrumbItem[] }) {
  return (
    <div className="retro-crumb">
      <ol>
        {props.items.map((item, index) => {
          const isLast = index === props.items.length - 1;
          return (
            <li key={item.label} aria-current={isLast ? 'page' : undefined}>
              {item.to && !isLast ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                item.label
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
