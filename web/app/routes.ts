import { index, type RouteConfig, route } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('office', 'routes/office.tsx'),
  route('chat', 'routes/chat.tsx'),
  route('projects', 'routes/projects.tsx'),
  route('writing/:slug', 'routes/writing.tsx'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
