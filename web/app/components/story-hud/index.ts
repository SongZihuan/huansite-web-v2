/**
 * 依赖输入：单页体验布局路由传入的文案、业务条目、计数与回调。
 * 目标输出：3D 场景之上的 2D 浮层：模态浮层（委托信、业务简介卡、咖啡机）、场景旁面板
 *   （对话、项目、文章）、「已发现」计数与固定镜头开关、彩蛋轻提示，以及代替 3D 的静态入口。
 * 任务边界：纯界面，不读数据文件、不持有路由或存储。框架文案（关闭、新窗口、已发现）在 text.ts，
 *   其余文案由调用方传入。
 */
export { BusinessCard, BusinessLink } from './business-link.tsx';
export { CoffeeMachine } from './coffee-machine.tsx';
export { LetterBody } from './letter-body.tsx';
export { StoryDialog } from './story-dialog.tsx';
export { StoryHud, StoryToast } from './story-hud.tsx';
export { StoryPanel } from './story-panel.tsx';
export {
  type StaticBusiness,
  type StaticLink,
  StoryStatic,
} from './story-static.tsx';
