/**
 * 依赖输入：副屏遥测数据（GitHub 贡献日历与总 Stars）与性能档位。
 * 目标输出：深夜工位的程序化桌面硬件道具（键盘、鼠标、声卡、咖啡杯、台灯、声学格栅、夜景）
 *   与贴图生成函数（副屏遥测、胡桃木桌面）。
 * 任务边界：只被懒加载的 story-scene Canvas 引用，不持有页面路由或 HTML 覆盖层。
 */
export {
  AcousticSlats,
  ArchitectDeskLamp,
  AudioDac,
  CoffeeMugWithSteam,
  type GlowRef,
  MechanicalKeyboard,
  NightCityBackdrop,
  type Vec3,
  WirelessMouse,
} from './desk-hardware.tsx';
export {
  isCompactSideScreen,
  type SideScreenLayoutSpec,
  sideScreenLayout,
} from './screen-layout.ts';
export {
  createDeskWoodTexture,
  createSideScreenTexture,
  type SideScreenOptions,
  type StudioTelemetry,
} from './screen-texture.ts';
