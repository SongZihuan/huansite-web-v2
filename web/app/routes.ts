import {
  index,
  layout,
  type RouteConfig,
  route,
} from '@react-router/dev/routes';

/**
 * 官网路由共用 site 布局，零 3D 依赖；
 * 3D 体验整体挂在 /office 前缀下共用 story 布局，3D 场景只挂载一次；
 * 未知路径走官网风格的 404 页。
 */
export default [
  layout('routes/site.tsx', [
    index('routes/site-home.tsx'),
    route('about', 'routes/site-about.tsx'),
    route('businesses', 'routes/site-businesses.tsx'),
    route('projects', 'routes/site-projects.tsx'),
    route('writing', 'routes/site-writing.tsx'),
    route('writing/:slug', 'routes/site-writing-post.tsx'),
    route('privacy', 'routes/site-privacy.tsx'),
    route('en', 'routes/en-home.tsx'),
    route('en/about', 'routes/en-about.tsx'),
    route('en/businesses', 'routes/en-businesses.tsx'),
    route('en/projects', 'routes/en-projects.tsx'),
    route('en/writing', 'routes/en-writing.tsx'),
    route('en/writing/:slug', 'routes/en-writing-post.tsx'),
    route('en/privacy', 'routes/en-privacy.tsx'),
  ]),
  layout('routes/story.tsx', [
    route('office', 'routes/office-desk.tsx'),
    route('office/floor', 'routes/office-floor.tsx'),
    route('office/chat', 'routes/office-chat.tsx'),
    route('office/projects', 'routes/office-projects.tsx'),
    route('office/writing/:slug', 'routes/office-writing.tsx'),
    route('en/office', 'routes/en-office-desk.tsx'),
    route('en/office/floor', 'routes/en-office-floor.tsx'),
    route('en/office/chat', 'routes/en-office-chat.tsx'),
    route('en/office/projects', 'routes/en-office-projects.tsx'),
    route('en/office/writing/:slug', 'routes/en-office-writing.tsx'),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
