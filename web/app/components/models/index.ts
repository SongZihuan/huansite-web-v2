/**
 * 依赖输入：web/public/models/ 目录下的 CC0 精简 .glb 模型。
 * 目标输出：类型化家具与角色 3D 组件集合。
 * 任务边界：只由懒加载的 3D 场景组件引用，不进入首屏入口包。
 */
export { ToyCharacter } from './characters.tsx';
export {
  BookSet,
  CactusMedium,
  ChairA,
  ChairB,
  LampTable,
  RugStripes,
  ShelfDecorated,
  TableMedium,
} from './furniture.tsx';
