/** 官网页面（/、/about、/businesses、/projects、/writing、/writing/:slug、/privacy、404）的界面文案。 */
import { siteIdentity } from '#/lib/site-identity.ts';

export const siteText = {
  // 首页 h1 跟在法定名后面：「宋子桓的开源项目与技术博客」。
  homeHeadingSuffix: '的开源项目与技术博客',
  // 首页办公室入口的手写原稿文字（含故意写的「肠粉！炒面！！」和「办工室」），视觉隐藏，作为横幅链接的可访问名称。
  heroHandwriting:
    '肠粉！炒面！！ 点进来坐坐，别逼我求你!!! 办工室可就交给你了，我要做勇敢的人去享受人生～ 小桓',
  heroSrSuffix: '（进入办公室）',

  introHeading: '简介',

  factSpace: '数字空间',
  factLead: '负责人',
  factFrontdesk: '前台',
  factLocation: '所在地',

  businessHeading: '业务',
  externalNewWindow: '（在新窗口打开）',

  latestWritingHeading: '最新文章',
  badgeNew: '新',
  allWritingMore: '全部文章 »',

  leftProjectsLabel: '业务、项目与文章',
  leftBusinessesHeading: '业务',
  allBusinessesMore: '全部业务 »',
  leftProjectsHeading: '项目',
  allProjectsMore: '全部项目 »',
  leftWritingHeading: '文章',

  rightAsideLabel: '公告与快捷链接',
  quickLinksHeading: '快捷入口',

  noticeHeading: '公告',

  contactHeading: '联系方式',

  recentHeading: '最近',
  recentStars: 'Stars',
  recentContributions: 'Contributions',
  recentEmpty: '暂无',
  recentHeatmapLabel: 'GitHub 贡献热图',
  recentHeatmapComma: '，',
  recentHeatmapTo: '至',

  crumbHome: '首页',
  crumbAbout: '关于',
  crumbBusinesses: '业务',
  crumbProjects: '项目',
  crumbWriting: '文章',
  crumbPrivacy: '隐私政策',
  privacyUpdatedPrefix: '更新于 ',
  crumbNotFound: '找不到页面',

  aboutHeading: '关于',
  aboutTocLabel: '本页目录',
  aboutTocHeading: '本页目录',
  aboutWhoHeading: siteIdentity.legalName,
  aboutWhoTocLabel: '负责人介绍',
  aboutDoesHeading: '业务与能力',
  aboutTimelineHeading: '个人经历',
  aboutValuesHeading: '技术信仰',
  aboutXiaomaHeading: '关于小码',
  aboutXiaomaBeforeLink: '可以在 ',
  aboutXiaomaLink: '办公室',
  aboutXiaomaAfterLink: ' 找到小码。',
  aboutLicensingHeading: '内容授权',
  aboutLicensingArticles: '文章：',
  aboutLicensingCode: '代码：',

  siteLinkProjects: '开源项目',

  businessesHeading: '业务',
  businessesSidebarLabel: '业务分类',
  businessesTagHeading: '分类目录',
  businessesTagJumpLabel: '按标签跳转：',
  businessesPricingPrefix: '定价：',
  businessesNotePrefix: '备注：',

  projectsHeading: '项目',
  projectsCaption: '开源项目列表',
  projectsSidebarLabel: '项目分类',
  projectsCategoryHeading: '分类目录',
  projectsGithubHeading: 'GitHub',
  projectsGithubAll: '全部仓库：',

  writingHeading: '文章',
  writingSidebarLabel: '快捷入口',
  writingCategoryHeading: '分类目录',
  writingCategoryAll: '全部',
  chineseOnly: '',
  // 前导空格把署名与「发布于」隔开：「宋子桓 发布于 2026 年 11 月 30 日」。
  articlePublishedPrefix: ' 发布于 ',
  articleLicensePrefix: '本文采用 ',
  articleLicenseSuffix: ' 许可',
  articlePrevLabel: '上一篇：',
  articleNextLabel: '下一篇：',
  articleBackList: '« 返回文章列表',

  notFoundTitle: '找不到这个页面',
  notFoundSummary:
    '你访问的地址不存在，可能是链接写错了，或者页面已经换了位置。可以从下面的入口继续：',
  notFoundHome: '回首页',
  notFoundOffice: '办公室',
} as const;
