/**
 * 依赖输入：阶段状态（intro / studio / portal）、性能档位、副屏遥测数据、过渡进度与点击屏幕回调。
 * 目标输出：深夜写代码工作室 3D 场景与可复用的工作室程序化道具、贴图生成函数。
 * 任务边界：仅供懒加载的 3D Canvas 场景（world-scene / office-world）引用，不持有页面路由或 HTML 覆盖层。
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
  createBeamFadeTexture,
  createDeskWoodTexture,
  createNightSkyTexture,
  type StudioTelemetry,
} from './screen-texture.ts';
export { StudioScene } from './studio-scene.tsx';
