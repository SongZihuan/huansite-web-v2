/**
 * 依赖输入：无外部依赖。
 * 目标输出：story-scene 模块使用的全部中文界面与 3D 贴图文案（不含中点分隔符）。
 * 任务边界：只存放静态只读文案常量，不包含逻辑。
 */
export const text = {
  sceneLabel: '深夜数字工位与悬浮剖面三维办公室沉浸体验',
  loadingLabel: '正在进入办公室',
  introSkip: '跳过',
  introSkipAria: '跳过开场动画',

  deskLiveBadge: 'LIVE  OFFICE CAM',
  deskEnterPrompt: '点击屏幕进入办公室',
  deskEnterPromptTouch: '轻点屏幕进入办公室',
  deskEnterAction: '进入办公室',
  deskLetterAction: '阅读委托信',
  deskPortalLabel: '正在钻进办公室',
  deskLetterTitle: '委托信',
  deskLetterFrom: '小桓',

  officeSignBrand: '代码小桓',
  officeSignSub: 'TECH STUDIO',
  comingSoonTitle: '即将开张',
  comingSoonSub: 'NEW SLOT',
  projectsScreenTitle: 'PROJECTS',
  projectsScreenSub: '开源项目访达',
  projectsScreenRows: [
    'huansite-web-v2',
    'invest-path-sim',
    'app-launch-kit',
    'mcp-toolkit',
  ],
  githubWallTitle: 'GITHUB 活跃记录',
  githubWallUnit: '次贡献',
  githubWallEmpty: '暂无贡献数据',
  whiteboardTitle: 'Q4 路线图',
  whiteboardNotes: ['上线新业务', '开放式办公', 'AI 前台小码', '保持简洁'],

  interactLabels: {
    letter: '委托信',
    frontdesk: '前台小码',
    computer: '项目电脑',
    coffee: '咖啡机',
    'easter:github-wall': 'GitHub 贡献墙',
    'easter:window-plant': '窗边龟背竹',
    'easter:whiteboard': '战术白板',
    'easter:trophy-shelf': '工作室陈列架',
  },

  interactActionPrefix: '互动',

  gestureRotate: '拖动旋转视角',
  gestureWalkDesktop: '点击地面走动',
  gestureWalkTouch: '轻点地面走动',
  gestureInteractDesktop: '点击物品互动',
  gestureInteractTouch: '轻点物品互动',

  joystickLabel: '办公室移动摇杆',
  joystickTag: '移动',

  cameraPresets: {
    overview: '全景视角',
    desks: '工位区',
    reception: '前台与咖啡角',
  },
  cameraPresetsGroupLabel: '切换固定机位',
} as const;
