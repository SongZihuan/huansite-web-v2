/**
 * 依赖输入：React Router 匹配的路由列表（matches，含可选 handle）。
 * 目标输出：根文档表面类型（site / office）、color-scheme 与 theme-color 元信息，
 *   供 root.tsx 同步 html 属性和移动端 Safari 浏览器栏着色。
 * 任务边界：纯函数与常量，不访问 DOM 或运行时路由状态；不引入大体积站点数据。
 */

export type DocumentSurface = 'site' | 'office';

export type RouteSurfaceHandle = {
  readonly surface?: DocumentSurface;
};

/** 与 web/app/app.css 中 :root 的 --bg 保持一致，供 /office* 页面的 theme-color 使用。 */
export const OFFICE_THEME_COLOR = '#04070f';

export type DocumentSurfaceMeta = {
  readonly surface: DocumentSurface;
  readonly colorScheme: 'light dark' | 'dark';
  readonly themeColor: string | null;
};

function isSurfaceHandle(handle: unknown): handle is RouteSurfaceHandle {
  return typeof handle === 'object' && handle !== null && 'surface' in handle;
}

export function resolveDocumentSurface(
  matches: readonly { readonly handle?: unknown }[],
): DocumentSurface {
  for (let i = matches.length - 1; i >= 0; i--) {
    const handle = matches[i]?.handle;
    if (!isSurfaceHandle(handle)) continue;
    if (handle.surface === 'office' || handle.surface === 'site') {
      return handle.surface;
    }
  }
  return 'site';
}

export function documentSurfaceMeta(
  surface: DocumentSurface,
): DocumentSurfaceMeta {
  if (surface === 'office') {
    return {
      surface: 'office',
      colorScheme: 'dark',
      themeColor: OFFICE_THEME_COLOR,
    };
  }
  return {
    surface: 'site',
    colorScheme: 'light dark',
    themeColor: null,
  };
}
