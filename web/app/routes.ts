import {
  index,
  layout,
  type RouteConfig,
  route,
} from '@react-router/dev/routes';

/** 体验内的地址共用 story 布局，3D 场景只挂载一次；未知路径走 404 页。 */
export default [
  layout('routes/story.tsx', [
    index('routes/home.tsx'),
    route('office', 'routes/office.tsx'),
    route('chat', 'routes/chat.tsx'),
    route('projects', 'routes/projects.tsx'),
    route('writing/:slug', 'routes/writing.tsx'),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
