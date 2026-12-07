/**
 * 依赖输入：无外部依赖。
 * 目标输出：story-scene 模块使用的全部中文界面与 3D 贴图文案（不含中点分隔符）。
 * 任务边界：只存放静态只读文案常量，不包含逻辑。
 */
export const text = {
  sceneLabel: '深夜数字工位与开放式三维办公室沉浸体验',
  title: '欢迎来到子桓的公司',
  introKicker: 'CEO 休假交接',
  introSkip: '跳过开场',
  introHint: '点击画面或按任意键跳过',
  introHintTouch: '轻点画面跳过',
  introEnterLite: '进入工位',
  introHintLite: '点击画面或按任意键进入',
  introHintLiteTouch: '轻点画面进入',

  deskLiveBadge: 'LIVE  OFFICE CAM',
  deskEnterPrompt: '点击屏幕进入办公室',
  deskEnterPromptTouch: '轻点屏幕进入办公室',
  deskPortalLabel: '正在钻进办公室',
  deskLetterTo: '致：我的朋友',
  deskLetterTitle: '休假委托信',
  deskLetterFrom: '子桓',
  deskLetterHint: '点击阅读委托信',

  officeSignBrand: 'SONG-ZH',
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
  whiteboardNotes: ['上线新业务', '开放式办公', 'AI 前台分身', '保持简洁'],
  coffeeBarSign: 'COFFEE BAR',

  interactLabels: {
    letter: '委托信',
    frontdesk: '前台数字分身',
    computer: '项目电脑',
    coffee: '咖啡机',
    'easter:github-wall': 'GitHub 贡献墙',
    'easter:window-plant': '窗边龟背竹',
    'easter:whiteboard': '战术白板',
    'easter:trophy-shelf': '工作室陈列架',
  },

  promptKeyPrefix: '按 E 互动',
  promptTouchPrefix: '轻点互动',
  escHint: '按 Esc 返回办公室',

  controlsDesktop: 'WASD 或方向键走动   鼠标拖拽转视角   点击或靠近按 E 互动',
  controlsTouch: '拖动摇杆走动   轻点地面自动前往   点击物品互动',
  controlsFixedDesktop: '固定机位模式   点击工位、前台、电脑或彩蛋互动',
  controlsFixedTouch: '固定机位模式   轻点工位、前台、电脑或彩蛋互动',
  joystickLabel: '办公室移动摇杆',
  joystickTag: '移动',

  cameraPresets: {
    overview: '全景视角',
    desks: '工位区',
    reception: '前台与咖啡角',
  },
  cameraPresetsGroupLabel: '切换固定机位',

  fallback: {
    kicker: '静态模式',
    title: '子桓的公司',
    enterOffice: '进入办公室',
    openLetter: '阅读委托信',
    openChat: '与前台数字分身对话',
    openProjects: '打开项目访达',
  },
} as const;
