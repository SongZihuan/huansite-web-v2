import { Link } from 'react-router';

export type CrumbItem = {
  readonly label: string;
  readonly to?: string;
};

/**
 * 官网内页面包屑。用普通容器避免增加多余 nav 地标。最后一级是当前页，即使传了 to 也只显示文字；
 * 路由用同一份数组生成 BreadcrumbList 结构化数据。
 */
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
