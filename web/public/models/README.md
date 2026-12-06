# 3D 模型清单与许可

本目录存放站点 3D 场景用到的精简 `.glb` 模型与两张共享调色板贴图，所有素材均为
**CC0 1.0** 公共领域许可，可在个人与商业项目中自由使用，无需署名，此处保留来源
与处理命令以便追溯。

## 角色模型（Kenney Mini Characters 2.0）

- 来源：<https://kenney.nl/assets/mini-characters>
- 作者：Kenney
- 许可：CC0 1.0 Universal (<https://creativecommons.org/publicdomain/zero/1.0/>)
- 文件：
  - `kenney-colormap.png`（共享调色板贴图，源自 `glb/Textures/colormap.png`）
  - `character-worker.glb`（源自 `character-worker.glb`）
  - `character-robot.glb`（源自 `character-robot.glb`）
- 处理流程：
  1. 仅保留 `idle`、`sit`、`interact-right`、`emote-yes` 四段自带动画，剔除其余
     28 段动画；移除模型内嵌的重复贴图引用，运行时复用 `kenney-colormap.png`
     （避免多份重复内嵌贴图及 `GLTFLoader` 触发 `blob:` fetch）。
  2. 依次执行 `@gltf-transform/cli` 精简（不使用 Draco 或 Meshopt，避免运行时
     wasm/worker，且保留 `TEXCOORD_0` 原始 UV）：

```shell
pnpm dlx @gltf-transform/cli copy <in.glb> s1.glb
# 过滤 animations 与贴图引用 -> s2.glb
pnpm dlx @gltf-transform/cli prune s2.glb s3.glb --keep-attributes true
pnpm dlx @gltf-transform/cli dedup s3.glb s4.glb
pnpm dlx @gltf-transform/cli weld s4.glb s5.glb
pnpm dlx @gltf-transform/cli resample s5.glb s6.glb
pnpm dlx @gltf-transform/cli quantize s6.glb <out.glb> --pattern "!(TEXCOORD_*)"
```

## 家具模型（KayKit Furniture Bits 1.0 FREE）

- 来源：<https://kaylousberg.itch.io/furniture-bits>
- 作者：Kay Lousberg
- 许可：CC0 1.0 Universal (<https://creativecommons.org/publicdomain/zero/1.0/>)
- 文件：
  - `kaykit-furniture.png`（共享调色板贴图，源自
    `gltf/furniturebits_texture.png`）
  - `table-medium.glb`（源自 `table_medium.gltf`）
  - `chair-a.glb`（源自 `chair_A.gltf`）
  - `chair-b.glb`（源自 `chair_B.gltf`）
  - `lamp-table.glb`（源自 `lamp_table.gltf`）
  - `book-set.glb`（源自 `book_set.gltf`）
  - `cactus-medium.glb`（源自 `cactus_medium_A.gltf`）
  - `rug-stripes.glb`（源自 `rug_rectangle_stripes_A.gltf`）
  - `shelf-decorated.glb`（源自 `shelf_B_small_decorated.gltf`）
- 处理流程（移除内嵌贴图引用，8 件家具共享 `kaykit-furniture.png`）：

```shell
pnpm dlx @gltf-transform/cli copy <in.gltf> s1.glb
# 移除贴图引用 -> s2.glb
pnpm dlx @gltf-transform/cli prune s2.glb s3.glb --keep-attributes true
pnpm dlx @gltf-transform/cli dedup s3.glb s4.glb
pnpm dlx @gltf-transform/cli weld s4.glb s5.glb
pnpm dlx @gltf-transform/cli quantize s5.glb <out.glb> --pattern "!(TEXCOORD_*)"
```

## 组件生成

上述模型均通过 `pnpm dlx gltfjsx <model.glb> --types` 生成类型化几何与骨骼结构，
整理后存放于 `web/app/components/models/`。
