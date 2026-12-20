/**
 * 依赖输入：单页体验布局路由传入的文案、业务条目、路径与回调。
 * 目标输出：3D 场景之上的 2D 浮层：模态浮层（委托信、业务简介卡、咖啡机）、场景旁面板
 *   （对话、项目、文章）、右上角圆形图标组（镜头切换开关、导航菜单）、彩蛋轻提示，以及代替 3D 的静态入口。
 * 任务边界：纯界面，不持有路由或存储。框架文案与外链读取遵循 site-identity.ts 与 text.ts，其余文案由调用方传入。
 */
export { BusinessCard, BusinessLink } from './business-link.tsx';
export { CoffeeMachine } from './coffee-machine.tsx';
export { LetterBody } from './letter-body.tsx';
export {
  getCornerNavLinks,
  getCornerSocialLinks,
  StoryCornerMenu,
} from './story-corner-menu.ts';
export { StoryDialog } from './story-dialog.tsx';
export { StoryHud, StoryToast } from './story-hud.tsx';
export {
  isStoryPanelHidden,
  resolveStoryPanelLayerClass,
  StoryPanel,
  type StoryPanelLayerPhase,
} from './story-panel.tsx';
export {
  type StaticBusiness,
  type StaticLink,
  StoryStatic,
} from './story-static.tsx';
