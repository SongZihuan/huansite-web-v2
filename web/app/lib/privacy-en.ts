/**
 * 依赖输入：无。英文隐私政策与 config/privacy.json 的中文事实一一对应。
 * 目标输出：英文隐私政策标题、更新日期与各节文案。
 * 任务边界：只提供英文合规声明，不插入联系邮箱，不渲染界面。
 */

export const privacyEn = {
  heading: 'Privacy Policy',
  updatedAt: '2026-12-10',
  updatedPrefix: 'Updated ',
  analytics: {
    heading: 'Analytics',
    body: 'This site uses Cloudflare Web Analytics and Google Analytics 4 to understand visits. The 3D office (/office) also uses PostHog to understand how visitors interact in the scene.',
  },
  collect: {
    heading: 'What GA4 collects',
    items: [
      'Pages visited and page titles, and in-site navigation',
      'Source (search engine, external link, or direct visit)',
      'Time spent on a page',
      'Device and browser type',
      'Approximate region',
    ],
    note: 'Google Analytics 4 uses cookies (for example _ga) to distinguish visitors and sessions. This site has no account system and does not collect names or other information that can directly identify a person.',
  },
  posthog: {
    heading: 'What PostHog collects',
    items: [
      'Which area of the 3D office was entered, and for how long',
      'Which interactive objects, projects, and menu links were clicked',
      'Whether AI chat was used, and the number of turns and characters asked',
      'Whether the 3D scene loaded successfully, and how long it took to load',
      'Touch, or keyboard and mouse',
    ],
    note: 'PostHog is used only on /office pages. Data is stored in PostHog Cloud US and forwarded through this site on the same domain. Visitor IP addresses are not stored, and country or city is not inferred from IP. The original AI chat text and any input content are not collected. PostHog writes a first-party cookie and a localStorage entry in the browser to distinguish visitors.',
  },
  purpose: {
    heading: 'Purpose',
    body: 'This data is used to understand where visitors come from, which content they view, how they move between pages, and how long they stay. It is also used to understand how visitors interact in the 3D office, in order to improve the site content.',
  },
  optOut: {
    heading: 'How to opt out',
    cookieItem: 'Block or delete cookies and site data in the browser settings',
    pluginPrefix: 'Install the ',
    pluginLink: 'Google Analytics opt-out browser add-on',
    pluginUrl: 'https://tools.google.com/dlpage/gaoptout',
  },
  contact: {
    heading: 'Contact',
    beforeEmail:
      'If you have questions about this privacy policy, please email ',
    afterEmail: '.',
  },
};
