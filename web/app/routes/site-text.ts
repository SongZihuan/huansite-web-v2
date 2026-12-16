/** 官网页面（/、/about、/projects、/writing、/writing/:slug、/privacy、404）的界面文案。 */
export const siteText = {
  // 首页 h1 跟在 config.site.legalName 后面：「宋子桓的开源项目与技术博客」。
  homeHeadingSuffix: '的开源项目与技术博客',
  // 首页办公室入口的手写原稿文字（含故意写的「肠粉！炒面！！」和「办工室」），视觉隐藏，作为横幅链接的可访问名称。
  heroHandwriting:
    '肠粉！炒面！！ 点进来坐坐，别逼我求你!!! 办工室可就交给你了，我要做勇敢的人去享受人生～ 小桓',
  heroSrSuffix: '（进入办公室）',

  introHeading: '简介',
  introParagraph1: '这是宋子桓（小桓）的数字空间——「代码小桓」。',
  introParagraph2:
    '小桓独立开源开发者。以前主要写 Go 后端，也做 Linux 运维和云服务部署；现在的开发栈偏 TypeScript，部署偏 Cloudflare。',
  introParagraph3:
    '小桓在 GitHub 上分享了许多有意思的开源项目，从网络工具、运维工具到几门自己设计的编程语言。另外还发布了若干经验分享文章，内容包括：如何让 Agent 拆模块、开发与部署的技术栈怎么选。',
  introParagraph4:
    '接待访客的前台员工叫小码，负责在网站回答关于小桓、业务和开源项目的问题。',

  factSpace: '数字空间',
  factLead: '负责人',
  factFrontdesk: '前台',
  factFrontdeskValue: '小码',
  factLeadValue: '宋子桓（小桓）',
  factLocation: '所在地',

  businessHeading: '业务',
  toolboxName: '小桓工具箱',
  toolboxTagline: '图片压缩、JSON 格式化等在浏览器本地完成的小工具，免登录',
  externalNewWindow: '（在新窗口打开）',

  latestWritingHeading: '最新文章',
  badgeNew: '新',
  allWritingMore: '全部文章 »',

  leftProjectsLabel: '项目目录',
  leftProjectsHeading: '开源项目',
  allProjectsMore: '全部项目 »',
  leftCategoryHeading: '按分类',

  rightAsideLabel: '公告与快捷链接',
  quickLinksHeading: '快捷入口',
  quickChat: '前台小码答疑',
  quickAbout: '认识负责人小桓',
  quickProjects: '浏览全部项目',
  quickWriting: '阅读文章',

  noticeHeading: '公告',
  noticeVacation: '负责人「小桓」近日外出休假。',

  contactHeading: '联系方式',
  contactEmail: '邮箱',
  contactGithub: 'GitHub',
  contactX: 'X',
  contactWechat: '公众号 / 知乎',
  contactWechatValue: '搜索「代码小桓」',
  contactNote: '合作、勘误和技术交流，请直接发邮件给宋子桓（小桓）。',

  recentHeading: '最近',
  recentFollowers: '粉丝',
  recentContributions: '贡献',
  recentEmpty: '暂无',
  recentHeatmapLabel: 'GitHub 贡献热图',
  recentHeatmapComma: '，',
  recentHeatmapTo: '至',

  crumbHome: '首页',
  crumbAbout: '关于',
  crumbProjects: '项目',
  crumbWriting: '文章',
  crumbPrivacy: '隐私政策',
  crumbNotFound: '找不到页面',

  aboutHeading: '关于',
  aboutTocLabel: '本页目录',
  aboutTocHeading: '本页目录',
  aboutSiteLinksHeading: '站内入口',
  aboutWhoHeading: '宋子桓',
  aboutWhoTocLabel: '负责人介绍',
  aboutWhoBody:
    '宋子桓是「代码小桓」的负责人——独立开发者兼开源程序员，也可以叫他「小桓」。现在，小桓的工作不只产出代码，同时关心产品运营、收入和用户反馈。',
  aboutDoesHeading: '业务与能力',
  aboutDoesP1: '在以前，小桓主要写 Go 后端，也做 Linux 运维和云服务部署。',
  aboutDoesP2:
    '现在更倾向于 TypeScript 开发、Cloudflare 部署以及 GitHub + Actions 的自动化流程。',
  aboutDoesP3:
    '在休闲的时候，小桓喜欢底层研究点编译器和操作系统内核，早期的学习阶段尝试过 GWARF、VirtualMath 两门编程语言。他也喜欢数学，早期用 Pygame 做数学和物理模型的可视化模拟。',
  aboutTimelineHeading: '个人经历',
  aboutValuesHeading: '技术信仰',
  aboutXiaomaHeading: '关于小码',
  aboutXiaomaP1:
    '小码是「代码小桓」的前台接待员，在网站上接待访客，介绍负责人小桓、网站里的业务和开源项目。',
  aboutXiaomaBeforeLink: '可以在 ',
  aboutXiaomaLink: '办公室',
  aboutXiaomaAfterLink: ' 找到小码。',

  siteLinkProjects: '开源项目',
  siteLinkOffice: '办公室',

  projectsHeading: '项目',
  projectsCaption: '开源项目列表',
  projectsSidebarLabel: '项目分类',
  projectsCategoryHeading: '分类目录',
  projectsGithubHeading: 'GitHub',
  projectsGithubAll: '全部仓库：',

  writingHeading: '文章',
  writingSidebarLabel: '站内入口',
  // 前导空格把署名与「发布于」隔开：「宋子桓 发布于 2026 年 11 月 30 日」。
  articlePublishedPrefix: ' 发布于 ',
  articleLicenseNote: '本文采用 CC BY 4.0 许可',
  articlePrevLabel: '上一篇：',
  articleNextLabel: '下一篇：',
  articleBackList: '« 返回文章列表',

  notFoundTitle: '找不到这个页面',
  notFoundSummary:
    '你访问的地址不存在，可能是链接写错了，或者页面已经换了位置。可以从下面的入口继续：',
  notFoundHome: '回首页',
  notFoundOffice: '办公室',

  privacyHeading: '隐私政策',
  privacyUpdatedAt: '2026-12-10',
  privacyUpdatedPrefix: '更新于 ',
  privacyAnalyticsHeading: '访问统计',
  privacyAnalyticsBody:
    '本站使用 Cloudflare Web Analytics 和 Google Analytics 4 了解访问情况。3D 办公室（/office）另外使用 PostHog 了解访客在场景里的互动。',
  privacyCollectHeading: 'GA4 收集什么',
  privacyCollectItems: [
    '访问的页面及页面标题、站内页面跳转',
    '来源（搜索引擎、外部链接或直接访问）',
    '页面停留时长',
    '设备与浏览器类型',
    '大致地区',
  ],
  privacyCollectCookieNote:
    'Google Analytics 4 通过 Cookie（例如 _ga）区分访客和会话。本站没有账号系统，不收集姓名等能够直接识别个人身份的信息。',
  privacyPostHogHeading: 'PostHog 收集什么',
  privacyPostHogItems: [
    '在 3D 办公室里进入了哪个区域、停留多久',
    '点了哪些可互动的物件、项目和菜单链接',
    '是否使用 AI 问答、提问的轮数和字数',
    '3D 场景是否加载成功、加载耗时',
    '触屏还是键鼠',
  ],
  privacyPostHogNote:
    'PostHog 只用于 /office 页面。数据存储在 PostHog Cloud US，经本站同域转发。不存访客的 IP 地址，也不根据 IP 推算国家或城市。不收集 AI 问答的原文和任何输入内容。PostHog 会在浏览器里写一个第一方 Cookie 和 localStorage 条目来区分访客。',
  privacyPurposeHeading: '用途',
  privacyPurposeBody:
    '这些数据用于了解访客从哪里来、看了哪些内容、怎么在页面间跳转以及停留多久，也用于了解访客在 3D 办公室里怎么互动，用来改进网站内容。',
  privacyOptOutHeading: '如何退出',
  privacyOptOutCookieItem: '在浏览器设置中阻止或删除 Cookie 和站点数据',
  privacyOptOutPluginPrefix: '安装 ',
  privacyOptOutPluginLink: 'Google Analytics 停用浏览器插件',
  privacyOptOutPluginUrl: 'https://tools.google.com/dlpage/gaoptout',
  privacyContactHeading: '联系',
  privacyContactBeforeEmail: '对本隐私政策有疑问，请发邮件至 ',
  privacyContactAfterEmail: '。',
} as const;
