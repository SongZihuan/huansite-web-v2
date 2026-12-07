/**
 * 工位屏幕贴图上的示意内容。业务名、一句话和域名取自 businesses.json，
 * 这里只放屏幕上的示意数字与界面标签。
 */
export const text = {
  invest: {
    badge: '● 复利推演',
    kpis: [
      { label: '初始本金', value: '¥120,000' },
      { label: '每月投入', value: '¥5,000' },
      { label: '预期年化', value: '7.5%' },
      { label: '目标达成', value: '11.4 年' },
    ],
    target: 'TARGET ¥1,000,000',
    ledgerTitle: 'COMPOUND LEDGER',
    milestones: [
      { yr: 'Y03', amt: '¥334K', ratio: 0.32 },
      { yr: 'Y06', amt: '¥568K', ratio: 0.56 },
      { yr: 'Y09', amt: '¥824K', ratio: 0.78 },
      { yr: 'Y12', amt: '¥1.09M', ratio: 0.96 },
    ],
    delta: 'GOAL DELTA  +¥90,420',
  },
  launch: {
    badge: '● 实时预览',
    pasteUrl: 'https://apps.apple.com/cn/app/id6742109840',
    generate: '生成官网预览',
    previewTitle: 'iOS App 官网',
    previewLines: ['自动拉取图标、截图与介绍', '同步生成中英文支持与隐私页'],
    storeButton: 'APP STORE ↗',
    langButton: 'ZH / EN',
    outputs: [
      { tag: 'PAGE 01', name: '应用官网首页', status: 'READY' },
      { tag: 'PAGE 02', name: '隐私政策页面', status: 'READY' },
      { tag: 'PAGE 03', name: '用户支持中心', status: 'READY' },
    ],
    pipelineTitle: 'BUILD PIPELINE',
    routes: [
      { path: '/index.html', state: 'ZH / EN' },
      { path: '/privacy', state: 'COMPLIANT' },
      { path: '/support', state: 'ACTIVE' },
      { path: '/og-card.png', state: 'GENERATED' },
    ],
    deploy: 'DEPLOY READY  0.8s',
  },
  generic: {
    header: 'STATION TERMINAL',
    badge: '● ONLINE',
  },
} as const;
